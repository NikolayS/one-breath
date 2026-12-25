// Breath fogs a cold lens during a long wait at the surface. It is a look
// and nothing else: the edges only, not on every dive, the same in a replay.
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { SurfacePlan } from '../src/at-buoy.ts'
import { Athlete } from '../src/diver.ts'
import { Dive, events } from '../src/engine.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { FLUID, MASK, MEMBRANE, SPHERA, SWIM } from '../src/eyewear.ts'
import { Film, demo, timeline } from '../src/film.ts'
import { Sea, V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

assert(existsSync(new URL('../src/mist.ts', import.meta.url)), 'A lens never fogs, however long and cold the wait')
const { breathe, mist } = await import('../src/mist.ts')
const { EyeMist, clearance } = await import('../src/eye-mist.ts')

const california = sites.find(s => s.id === 31), dahab = sites.find(s => s.id === 9)
assert(california.temp < 20 && dahab.temp > 23)
const wear = (id: string, code = 'CWT') => {
  const state = fresh()
  state.owned.push(id)
  state.equipped[2] = id
  return loadout(state, events[code]).perks
}
const waiting = (site, seconds: number, luck = .97, perks = wear('2-0'), code = 'CWT') => {
  const d = new Dive({ site, target: 20, code, perks, mode: 'Training' })
  for (let t = 0; t < seconds; t += .1) breathe(d, .1)
  if (d.lens) d.lens.luck = luck
  return d
}
const after = (...args: Parameters<typeof waiting>) => mist(waiting(...args))

// It takes a while, creeps, and comes sooner over cold water.
assert.equal(mist(new Dive({ site: california, target: 20, code: 'CWT' })), 0)
assert(after(california, 6) < .03, 'A quick start keeps a clear lens')
let last = 0
for (let s = 0; s <= 240; s += 5) {
  const cold = after(california, s), warm = after(dahab, s)
  assert(cold >= last && cold <= 1 && cold - last < .2, 'Fog creeps in')
  assert(warm <= cold)
  last = cold
}
console.log('Cold', [15, 30, 60, 120].map(s => after(california, s).toFixed(2)).join(' '), '· warm',
  [15, 30, 60, 120].map(s => after(dahab, s).toFixed(2)).join(' '))
assert(after(california, 30) > .25 && after(california, 60) > .7)
assert(after(dahab, 30) < .1 && after(dahab, 120) > .3)
assert(after(dahab, 120) < .8 * after(california, 120))

// Now and then, not on every dive.
const fogged = Array.from({ length: 100 }, (_, i) => after(california, 60, i / 100) > .1).filter(Boolean).length
console.log('Fogged after a cold minute:', fogged, 'of 100 dives')
assert(fogged > 35 && fogged < 75)

// A treated lens fogs less and one with water behind it never.
for (const id of ['2-37', '2-27']) {
  const treated = after(california, 60, .97, wear(id))
  assert(treated > 0 && treated < .5 * after(california, 60), id + ' is sold as anti-fog')
}
for (const id of ['2-6', '2-29']) assert.equal(after(california, 600, .97, wear(id)), 0, 'Fluid goggles fogged')
assert(!wear('2-0').antifog && !wear('2-37', 'DYN').antifog)

// Changing the plan at the buoy keeps the lens as it is, and a fresh mask is clear.
{
  const d = waiting(california, 60), state = fresh()
  state.owned.push('2-37')
  const plan = new SurfacePlan(d, { ...state, code: 'CWT', target: 20 })
  plan.target = 18
  const change = plan.build()
  assert(change && mist(change.next) === mist(d), 'A new target wiped the lens')
}

// Breathing fogs, the dive itself hardly does.
{
  const d = waiting(california, 40)
  const top = mist(d)
  d.phase = 'down'
  d.t = 150
  assert(mist(d) >= top && mist(d) - top < .06)
}

// Nothing about the dive depends on it.
{
  const run = (fog: boolean) => {
    const d = new Dive({ site: california, target: 20, code: 'CWT', perks: wear('2-0'), system: 'AIDA' })
    if (fog) d.lens = { waited: 300, luck: .97 }
    d.start()
    for (let i = 0; i < 9000 && d.phase !== 'protocol' && !d.finished; i++) {
      if (d.ears > .71 || d.check > 1) d.equalize()
      if (d.phase === 'plate') d.turn()
      d.tick(1 / 90, d.up || d.d < 17)
    }
    return [d.phase, d.t, d.energy, d.d, d.eqCount, d.bpm, d.quality, d.points, d.form]
  }
  assert.deepEqual(run(true), run(false))
}

// The film shows the lens as it was, at every moment and after any seek.
{
  const kit = wear('2-0'), log: any = { ...demo('CWT', california.id, 20, kit, 'AIDA'), kit, surface: null }
  const live = new Dive({ site: california, target: 20, code: 'CWT', perks: kit, system: 'AIDA', mode: 'Training' })
  for (let i = 0; i < 400; i++) breathe(live, .1)
  live.lens.luck = .8
  live.start()
  const seen: [number, number][] = [], film = new Film()
  for (let i = 0; i < 1800; i++) {
    if (live.phase === 'count') breathe(live, Math.min(live.count, 1 / 90))
    live.tick(1 / 90, live.d < 17)
    film.take(live, live.cycle)
    if (i % 45 === 0) seen.push([live.phase === 'count' ? -live.count : live.t, mist(live)])
  }
  log.lens = JSON.parse(JSON.stringify(live.lens))
  const replay = new Dive({ site: california, target: 20, code: 'CWT', perks: kit, system: 'AIDA' })
  const track = timeline(log)
  for (const [t, amount] of seen.reverse()) {
    track.sample(replay, t)
    assert(amount > .05 && Math.abs(mist(replay) - amount) < .01, 'The replay shows another lens at ' + t)
  }
  delete log.lens
  timeline(log).sample(replay, 5)
  assert.equal(mist(replay), 0, 'Old recordings stay clear')
}

// On the face: the fog hangs in the rim and the upper part of each lens. The
// athlete and the people around each have their own.
for (const kit of [{}, { maskModel: SPHERA }, { optic: SWIM, clip: 0x48e0e0 }, { optic: MEMBRANE, clip: 0x48e0e0 }] as any[]) {
  const sea = Object.assign(Object.create(Sea.prototype), { mats: new Map(), u: {} })
  const actor = new Athlete(new Group(), sea, kit)
  assert.equal(actor.mist?.value, 0)
  let edge = 0, middle = 1, panes = 0
  actor.facegear.traverse((o: any) => {
    const surface = o.geometry?.attributes.surface
    for (let i = 0; surface && i < surface.count; i++) {
      const z = surface.getZ(i)
      if (z < 2.5 || z > 9) continue
      panes++
      edge = Math.max(edge, z - 3)
      middle = Math.min(middle, z - 3)
    }
  })
  assert(panes > 20 && middle === 0 && Math.abs(edge - .4) < 1e-6, 'The lens does not know its rim')
}

// Through the athlete's eyes: only the border of the view, clear of the line
// and of every instrument, one small mesh and none at Low quality.
const inside = new Scene(), above = new Scene()
const eyes = new EyeMist(inside, above)
const { position } = eyes.geometry.attributes
let triangles = 0
for (let i = 0; i < eyes.geometry.index.count; i += 3) {
  const at = [0, 1, 2].map(k => eyes.geometry.index.getX(i + k))
  const xs = at.map(k => position.getX(k)), ys = at.map(k => position.getY(k))
  const hits = (half: number) => Math.min(...xs) < half && Math.max(...xs) > -half && Math.min(...ys) < half && Math.max(...ys) > -half
  assert(!hits(.55), 'Fog in the middle of the view')
  assert(Math.max(...ys) > -.75, 'Fog over the buttons')
  triangles++
}
console.log('First person:', triangles, 'triangles')
assert(triangles < 1200)
{
  const world: any = cameraScene(2, wear('2-0'))
  const d = world.dive = waiting(california, 90)
  Object.assign(world, { scene: inside, low: false, sea: { ...world.sea, u: { dusk: { value: 0 } } } })
  world.player.suit.uniforms.masked.value = 1
  const show = (split = false) => {
    eyes.update(world, 1 / 60, split)
    return [eyes.wet.visible, eyes.dry.visible]
  }
  assert.deepEqual(show(), [true, false])
  assert.deepEqual(show(true), [false, true])
  world.low = true
  assert.deepEqual(show(), [false, false], 'Low quality draws no fog')
  world.low = false
  for (const view of [0, 1, 3]) {
    world.state.view = view
    assert.deepEqual(show(true), [false, false])
  }
  world.state.view = 2
  world.player.suit.uniforms.masked.value = 0
  assert.deepEqual(show(true), [false, false], 'Lifting the mask off clears the fog')
  world.player.suit.uniforms.masked.value = 1
  d.lens.waited = 0
  assert.deepEqual(show(true), [false, false])

  // The line on the screen lies inside the strip that stays clear.
  d.lens.waited = 90
  const cam = world.camera = new PerspectiveCamera(72, .462, .02, 160)
  for (const [pitch, side] of [[-1.35, .2], [-.4, .3], [0, -.5], [1.2, .15]]) {
    cam.position.set(side, -6, .5)
    cam.rotation.set(pitch, 0, 0)
    cam.updateMatrixWorld()
    world.lineGroup.position.set(0, 0, 0)
    eyes.update(world, 1 / 60, false)
    const { x, y, z, w } = eyes.line, a = V(x, y, 0), ab = V(z - x, w - y, 0)
    for (let depth = .5; depth < 20; depth += .25) {
      const p = new Vector3(0, -depth, 0).applyMatrix4(cam.matrixWorldInverse)
      if (p.z > -.1) continue
      p.applyMatrix4(cam.projectionMatrix).setZ(0)
      if (Math.abs(p.x) > 1 || Math.abs(p.y) > 1) continue
      p.x *= cam.aspect
      const t = Math.max(0, Math.min(1, V().subVectors(p, a).dot(ab) / Math.max(1e-9, ab.lengthSq())))
      assert(a.clone().addScaledVector(ab, t).distanceTo(p) < .03, 'Fog on the line')
    }
  }
}
// A pool has neither a line nor a wrist to keep clear of.
{
  const world: any = cameraScene(2, wear('2-0', 'DYN')), pool = sites.find(s => s.id === 4)
  world.dive = waiting({ ...pool, temp: 20 }, 120, .97, wear('2-0', 'DYN'), 'DYN')
  world.player.suit.uniforms.masked.value = 1
  world.lineGroup = world.watch = undefined
  eyes.update(world, 1 / 60, true)
  assert(eyes.dry.visible && eyes.line.x === 9, 'The pool looks for a line')
}
// Depth, times and buttons keep a margin. Away from them the fog is whole.
const boxes = [{ left: 51, top: 186, right: 184, bottom: 274 }]
assert.equal(clearance(60, 200, boxes), 0)
assert.equal(clearance(44, 230, boxes), 0)
assert.equal(clearance(100, 390, boxes), 1)
assert(MASK === 0 && FLUID === 2)
console.log('PASS · fog on the lens')
