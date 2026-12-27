import assert from 'node:assert/strict'
import { eliteProfile } from '../src/training.ts'
import { Dive, events, range, turnAge } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { loadout, fresh } from '../src/equipment.ts'
import { strokeControl } from '../src/glide.ts'
import { strokePose } from '../src/diver.ts'
import { strokeSound } from '../src/sound.ts'
import { Film, inspect, ascentDemo, demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { cameraScene } from './camera-scene.ts'

const site = sites[0]
const rig = fresh()
function atTurn(code, hz = 90, target = 90) {
  const d = new Dive({ code, site, target, assist: true, training: eliteProfile(code),
    perks: loadout(rig, events[code], site).perks })
  d.start()
  for (let i = 0; i < hz * 200 && d.phase !== 'plate' && !d.finished; i++) {
    if (d.fillDue) assert(d.chargeFill())
    d.tick(1 / hz, d.d < 21 || d.v < .36)
  }
  assert.equal(d.phase, 'plate')
  assert.equal(d.kickAccent, 0)
  for (let i = 0; i < hz / 2; i++) d.tick(1 / hz, false)
  d.turn()
  return d
}

for (const code of ['CWT', 'CWTB', 'CNF', 'FIM', 'VWT']) {
  for (const place of sites.filter(s => !s.pool)) {
    const target = range(code, place.limit)[1]
    const preview = ascentDemo({ code, site: place.id, target, system: 'AIDA' })
    assert(preview.ascentPreview && preview.breath && preview.film.some(row => row[6] === 2 && row[10]))
    assert.equal(preview.film.at(-1)[6], 6, code + ' preview at ' + place.name)
  }
}
for (const code of ['CWT', 'CWTB', 'VWT']) {
  const delay = ascentDemo({ code, site: 1, target: 90, system: 'AIDA', delay: 7 })
  assert(delay.film.some(f => f[1] > 9000 && f[2] > 40))
  assert(delay.film.some(f => f[1] > 9170 && f[2] === 0))
  assert(delay.film.every(f => f[11] <= 9000))
  assert.equal(delay.film.at(-1)[6], 6)
  for (const hz of [30, 60, 90, 120]) {
    const slipping = atTurn(code, hz)
    for (let i = 0; i < 4 * hz; i++) slipping.tick(1 / hz, false)
    assert(slipping.sinking && slipping.d > 90 && !slipping.atBottomStop)
    for (let i = 0; i < 6 * hz; i++) slipping.tick(1 / hz, true)
    assert(slipping.d < 89 && slipping.v < 0 && slipping.best === 90)
    for (const wait of [0, 7]) {
      const tap = atTurn(code, hz)
      const control = strokeControl(tap)
      for (let i = 0; i < wait * hz; i++) control.tick(tap, 1 / hz, false)
      const before = tap.cycle
      const from = tap.d
      if (wait) {
        assert(tap.d > tap.target && tap.atBottomStop && tap.drive < 1e-8, 'Missing passive sink to the stopper')
        assert(tap.kickAccent > .97, 'Waiting used the first kick')
      }
      control.press(tap)
      for (let i = 0; i < 4 * hz; i++) control.tick(tap, 1 / hz, false)
      assert.equal(tap.cycle - before, 1, code + ' tap must complete exactly one cycle')
      assert(tap.settled && tap.d < from - .4 && tap.strokeCost > 0, code + ' first kick from ' + from)
    }
  }
  const d = atTurn(code)
  // Same avatar, conditions and pressure with the former constant tempo.
  const even = atTurn(code)
  Object.defineProperty(even, 'kickLoad', { value: 0 })
  const film = new Film()
  const turn = d.t
  const atPivot = d.cycle
  let first, rate, cruise, sample, firstComplete
  // A calm turn takes longer. Follow the same strokes after it.
  const later = Math.round(2.2 * (d.turnPace - 1) * 90)
  for (let i = 1; i <= 15 * 90 + later; i++) {
    d.tick(1 / 90, true)
    even.tick(1 / 90, true)
    film.take(d, d.cycle)
    if (d.cycle >= atPivot + 1) firstComplete ??= turnAge(d)
    if (i === 90) assert(d.kickAccent < .12)
    if (i === 180 + later) first = d.cycle
    if (i === 270 + later) {
      rate = d.cycle - first
      assert(rate * d.e.period > 1.58)
      assert(d.kickAccent > .97)
      sample = strokePose(d, d.cycle, d.t)
      assert(sample.kick > .97)
      const steady = strokeSound({ cycle: d.cycle, drive: d.drive, e: d.e })
      assert(strokeSound(d).gain > steady.gain)
    }
    if (i === 540 + later) {
      assert(d.d < even.d - .4, 'The opening strokes must actually accelerate the diver')
      assert(d.strokeCost > even.strokeCost && d.energy < even.energy && d.urge > even.urge)
    }
    if (i === 1260 + later) cruise = d.cycle
  }
  assert(d.cycle - cruise < rate && d.cycle - cruise > 1 / d.e.period)
  const replay = new Dive({ code, site, target: 90, perks: d.gear, breath: d.breath })
  for (const second of [10, 3, 1, 3]) {
    inspect(replay, film.frames, turn + second + later / 90)
    if (second === 3) {
      assert(Math.abs(replay.cycle - sample.cycle) < .02)
      assert(Math.abs(replay.kickAccent - sample.kick) < .01)
    }
  }
  d.d = 8
  assert.equal(d.kickAccent, 0)
  assert(firstComplete > 1.7 && firstComplete < 2.45, 'First kick mistimed relative to the pivot')
  console.log(code, '· turn through first cycle', firstComplete.toFixed(2), 's · opening cadence', (1 / rate).toFixed(2), 's/cycle')
}

// Check the actual thigh and shin angles. At a tagged turn the heels
// should trail the thighs, without a second kick while still inverted.
for (const hz of [30, 60, 90, 120]) {
  const w = cameraScene(0)
  const d = w.dive = atTurn('CWT', hz)
  const b = w.player
  let peak = 0, folded = 0, hipAt, kneeAt, prior, wristSpeed = 0
  for (let i = 0; i < 1.9 * hz; i++) {
    const t = i / hz
    w.time = d.t
    w.render(0)
    const world = v => b.root.localToWorld(v.clone())
    const head = world(b.head.position)
    assert(Math.hypot(head.x, head.z + .49) > .54, 'Head too close to edge of plate')
    const hands = b.arms.map(a => world(a.c))
    if (prior && t > .72)
      hands.forEach((v, j) => { wristSpeed = Math.max(wristSpeed, hz * v.distanceTo(prior[j])) })
    prior = hands
    const {a, b: joint, c} = b.legs[0]
    const thigh = joint.clone().sub(a)
    const flexion = thigh.angleTo(c.clone().sub(joint))
    const hip = Math.atan2(thigh.z, -thigh.y)
    if (hip > peak) { peak = hip; hipAt = t }
    if (flexion > folded) { folded = flexion; kneeAt = t }
    if (t > .18 && t < .72) assert.equal(b.mono.force, 0, 'Kicking during tuck')
    d.tick(1 / hz, true)
  }
  assert(peak > 1 && folded > 1.28 && folded < 1.72, 'Missing compression at turn')
  assert(kneeAt - hipAt >= .03 && kneeAt - hipAt < .18, 'Knees locked to hips')
  assert(wristSpeed < 4.05, 'Wrist whipped overhead in the turn')
}

// Measure the actual flexed mesh near the line, including the pivot.
const scene = cameraScene(0), point = V()
let minimum = Infinity, railGap = Infinity, frames = 0
for (const code of ['CWT', 'CWTB', 'VWT']) for (const depth of [20, 90]) {
  const d = scene.dive = atTurn(code, 90, depth)
  const { player } = scene
  let low = Infinity, high = -Infinity
  for (let i = 1; i <= 360; i++) {
    d.tick(1 / 90, true)
    scene.time = d.t
    scene.render(0)
    const meshes = code === 'CWT' ? [player.mono.object] : player.legs.map(l => l.blade.object)
    for (const mesh of meshes) {
      mesh.updateWorldMatrix(true, false)
      const pos = mesh.geometry.attributes.position
      for (let j = 0; j < pos.count; j++) {
        point.fromBufferAttribute(pos, j).applyMatrix4(mesh.matrixWorld)
        const radius = Math.hypot(point.x, point.z + .49)
        minimum = Math.min(minimum, radius - .033)
        assert(radius > .31 || Math.abs(point.y + depth + .94) > .05, 'Blade hit the plate')
      }
    }
    if (code !== 'CWT') {
      for (const leg of player.legs) for (const rail of leg.blade.stripes) {
        rail.updateWorldMatrix(true, false)
        const local = player.root.matrixWorld.clone().invert().multiply(rail.matrixWorld)
        const pos = rail.geometry.attributes.position
        for (let j = 0; j < pos.count; j++) {
          point.fromBufferAttribute(pos, j).applyMatrix4(local)
          railGap = Math.min(railGap, leg.side * point.x)
        }
      }
    }
    if (i > 155) {
      low = Math.min(low, player.legs[0].c.z)
      high = Math.max(high, player.legs[0].c.z)
    }
    frames++
  }
  if (depth === 90) assert(high - low > .46, 'Ankle sweep too small')
}
assert(railGap > .003, 'Alternating blades crossed the centre plane')
assert(minimum > 0, 'Fin crossed the rope')
// Keep the stopper and the bottom of the blade between the replay
// header and the controls at full extension, in both orientations.
for (const [width, height] of [[393, 682], [1280, 720]]) {
  const test = cameraScene(0)
  test.lineGroup.add(test.ring)
  test.w = test.host.clientWidth = width
  test.h = test.host.clientHeight = height
  test.camera.aspect = width / height
  test.camera.updateProjectionMatrix()
  const d = test.dive = atTurn('CWT')
  for (let i = 0; i < 90 * 7; i++) d.tick(1 / 90, false)
  assert(d.atBottomStop)
  test.time = d.t
  test.render(0)
  test.camera.updateMatrixWorld()
  const clipY = (1 - test.ring.getWorldPosition(point).project(test.camera).y) * height / 2
  assert(clipY > 90 && clipY < height / 2)
  const mesh = test.player.mono.object
  const pos = mesh.geometry.attributes.position
  for (let j = 0; j < pos.count; j++) {
    point.fromBufferAttribute(pos, j).applyMatrix4(mesh.matrixWorld).project(test.camera)
    assert((1 - point.y) * height / 2 < height - 165, 'Blade behind replay controls')
  }
}
console.log('PASS ·', frames, 'turn and ascent frames · minimum fin clearance', (minimum * 1000).toFixed(1), 'mm')

// Check the actual flexing blades against both edges of phone screens.
// The long bifins swept 21% past the right edge at La Jolla Shores.
const portrait = cameraScene(0)
const { camera, player } = portrait
let edge = 0, poses = 0, gap = Infinity
for (const code of ['CWT', 'CWTB']) for (const [id, target] of [[1, 90], [2, 40], [31, 10], [37, 35]]) {
  // Zapote's wall puts the lens close to the foot. Follow the tip
  // until the last 5 m, when the camera moves in for the finish.
  const live = portrait.instruments = id === 37
  const d = portrait.dive = new Dive({ site: sites[id], code, target })
  const tape = demo(code, id, target, {}, 'AIDA')
  const movie = timeline(tape)
  const turn = tape.film.find(row => row[6] === 2)[0] / 1000
  for (const [width, height] of [[390, 812], [320, 568], [375, 600], [428, 925], [720, 940]]) {
    if (live && width > 600) continue
    portrait.w = portrait.host.clientWidth = width
    portrait.h = portrait.host.clientHeight = height
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    const end = live ? (movie.finish - turn) * 60 : 110
    for (let f = -25; f < end; f += live ? 8 : 1) {
      movie.sample(d, turn + f / 60)
      if (live && d.d < 5) break
      portrait.time = d.t
      portrait.render(0)
      camera.updateMatrixWorld()
      poses++
      const blades = code === 'CWT' ? [player.mono.object] : player.legs.map(l => l.blade.object)
      for (const m of blades) {
        const p = m.geometry.attributes.position
        for (let i = 0; i < p.count; i++) {
          point.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).project(camera)
          edge = Math.max(edge, Math.abs(point.x))
          if (live) gap = Math.min(gap, .94 * height - 52 - (1 - point.y) * height / 2)
        }
      }
    }
  }
}
assert(edge < .94, 'Fin clipped by the tracking camera')
assert(Number.isFinite(gap) && gap > 0, 'Fin behind ascent controls at Zapote')
console.log('PASS ·', poses, 'portrait frames · edge clearance', (50 * (1 - edge)).toFixed(1) + '% of width',
  '· Zapote controls', gap.toFixed(1), 'px')

// A blade can stay entirely on screen and still look like a wire.
// Sum projected triangle areas on one skin of the deforming wing.
// This measures foreshortening, independently of light or occlusion.
function bladeView(id: number, depth: number, code: 'CWT' | 'CWTB' = 'CWT') {
  const tape = ascentDemo({ code, site: id, target: depth, system: 'AIDA' })
  const movie = timeline(tape)
  const world = cameraScene(0, tape.kit)
  const dive = world.dive = new Dive({ code, site: sites[id], target: depth, perks: tape.kit })
  const lens = world.camera
  world.w = world.host.clientWidth = 390
  world.h = world.host.clientHeight = 764
  lens.aspect = world.w / world.h
  lens.updateProjectionMatrix()
  world.render(0) // Attach the selected fin.
  const meshes = code === 'CWT' ? [world.player.mono.object] : world.player.legs.map(leg => leg.blade.object)
  const xy = Array.from({ length: meshes[0].geometry.attributes.position.count }, () => V())
  const scale = V(world.w / 2, world.h / 2, 0)
  return (start: number, duration: number) => {
    let min = Infinity, sum = 0, count = 0
    for (let f = 0; f < duration * 24; f++) {
      const t = start + f / 24
      movie.sample(dive, t)
      world.time = t - movie.start
      world.render(0)
      lens.updateMatrixWorld()
      for (const mesh of meshes) {
        const { index, attributes: { position } } = mesh.geometry
        xy.forEach((p, i) => p.fromBufferAttribute(position, i).applyMatrix4(mesh.matrixWorld).project(lens).multiply(scale))
        let area = 0
        for (let i = 0; i < index.count; i += 3) {
          const a = xy[index.array[i]], b = xy[index.array[i+1]], c = xy[index.array[i+2]]
          area += Math.abs((b.x-a.x) * (c.y-a.y) - (b.y-a.y) * (c.x-a.x)) / 2
        }
        min = Math.min(min, area)
        sum += area
        count++
      }
    }
    return { min, mean: sum / count }
  }
}
const angelita = bladeView(2, 40), dahab = bladeView(1, 80)
const fold = angelita(.55, .49), tag = dahab(93.4, .51), climb = dahab(96.1, 2.36)
console.log('Projected wing in px²', { fold, tag, climb })
assert(fold.min > 300 && tag.min > 950 && climb.mean > 800, 'Monofin turned edge-on for a sustained shot')
for (const [id, depth, turn] of [[1, 80, 96.53], [2, 40, 59.94]]) {
  const check = bladeView(id, depth, 'CWTB')
  const approach = check(turn - .6, .59)
  // The pivot and the first kicks after it, on the turn's own clock.
  const pace = atTurn('CWTB').turnPace
  const pivot = check(turn + .38 * pace, .82 * pace)
  const flutter = check(turn + 1.85 * pace, 2.5)
  console.log('Bifins in px²', sites[id].name, { approach, pivot, flutter })
  assert(approach.min > 450 && pivot.mean > 650 && flutter.min > 900, 'Lost a blade on the turn')
}
