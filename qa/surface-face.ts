// bun qa/surface-face.ts [-v]
// The face in the first seconds of air, on the live rig. The eyes rest on the person
// who answers, from the first breath on, and are never still for long. The lids are
// at ease, the jaw moves while the ribs fill, and what the hood throws up leans the
// way the diver is going. A seek shows the same face again.
import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial, type Mesh, type ShaderMaterial, Texture, TextureLoader, Vector4 } from 'three'
import { cameraScene } from './camera-scene.ts'
import { shader } from './shader.ts'
import { breach } from '../src/breach.ts'
import { drainCount } from '../src/drainage.ts'
import { Athlete } from '../src/diver.ts'
import { surfaceSpray } from '../src/effects.ts'
import { Dive } from '../src/engine.ts'
import { FLUID } from '../src/eyewear.ts'
import { demo, timeline } from '../src/film.ts'
import { V } from '../src/ocean.ts'
import { Officials } from '../src/observer.ts'
import { globe } from '../src/face.ts'
import { sites } from '../src/world.ts'

TextureLoader.prototype.load = () => new Texture()
const verbose = process.argv.includes('-v'), failed: string[] = [], hz = 60, deg = 180 / Math.PI
const expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }
const mean = (all: number[]) => all.reduce((s, v) => s + v, 0) / Math.max(1, all.length)
const material = new MeshBasicMaterial()

for (const [code, id, target, system, goggles] of [
  ['CWTB', 0, 10, 'AIDA', false], ['FIM', 30, 10, 'AIDA', true],
  ['FIM', 30, 10, 'CMAS', false], ['CNF', 1, 25, 'AIDA', false],
] as const) for (const mode of ['Training', 'Competition']) {
  const perks = goggles ? { optic: FLUID, clip: 0x48e0e0 } : {}
  const name = [code, target, system, goggles ? 'goggles' : 'mask', mode].join(' ')
  const w = cameraScene(0, perks)
  w.safety = new Athlete(new Group(), { mat: () => material }, {}, true)
  const d = w.dive = new Dive({ code, site: sites[id], target, perks, system, mode })
  const film = timeline(demo(code, id, target, perks, system))
  if (mode === 'Competition') w.officials = new Officials(new Group(), { ...w.sea, mat: () => material }, d)
  const iris = shader((w.player.suit.mesh.material as ShaderMaterial).fragmentShader)
  const at = (time: number) => {
    film.sample(d, film.finish + time)
    w.time = film.finish + time + 3
    w.render(0)
    const { player, answering } = w, { expression, focus, mouth } = player.suit.uniforms
    // Where the irises point, against the line to the middle of the other face.
    const eye = player.root.localToWorld(player.suit.bones.Head.point(V(0, globe.y, globe.z)))
    const there = answering.root.localToWorld(answering.suit.bones.Head.point(V(0, globe.y - .02, globe.z))).sub(eye)
    const gaze = V().fromArray(iris(player.suit.uniforms).irisAxis(0)).transformDirection(player.head.matrixWorld)
    return { time, x: expression.value.y, y: focus.value.x, convergence: focus.value.z,
      shut: expression.value.x, mouth: mouth.value, off: gaze.angleTo(there) * deg }
  }
  const seen = Array.from({ length: Math.floor((film.end - film.finish + .5) * hz) }, (_, i) => at(i / hz - .5))
  const air = seen.filter(f => f.time >= 0), first = air.filter(f => f.time > .2 && f.time < 1.25 && f.shut < .5)
  const step = Math.max(...seen.slice(1).map((f, i) => Math.hypot(f.x - seen[i].x, f.y - seen[i].y)))
  // A blink can start on the way up, before the dive clock stops. It
  // takes .16 s to reopen even when the protocol starts halfway through.
  const opening = Math.max(...seen.slice(1).map((f, i) => seen[i].shut - f.shut))
  expect(opening < .18, `${name}: the lids opened by ${opening.toFixed(2)} in one frame`)
  // The longest time in which the eyes stay within a tenth of a degree or so.
  let still = 0
  for (let i = 0, from = 0; i < air.length; i++) {
    if (Math.hypot(air[i].x - air[from].x, air[i].y - air[from].y) > .006) from = i
    still = Math.max(still, (i - from) / hz)
  }
  let closed = 0, longest = 0
  for (const f of air) longest = Math.max(longest, closed = f.shut > .6 ? closed + 1 / hz : 0)
  const filling = air.filter(f => f.time > .3 && f.time < 1).map(f => f.mouth), jaw = Math.max(...filling) - Math.min(...filling)
  const watched = air.filter(f => f.shut < .5 && f.off < 10).length / air.filter(f => f.shut < .5).length
  if (verbose) console.log(name, 'peak step', step.toFixed(2), 'peak reopening', opening.toFixed(2))
  console.log(`${name} · first breath ${mean(first.map(f => f.off)).toFixed(1)}° from the responder · on them for ${(100 * watched).toFixed(0)}% of the time · still for ${still.toFixed(2)} s · jaw moves ${jaw.toFixed(2)} · step ${step.toFixed(2)}`)
  expect(first.length > .6 * hz, name + ' eyes shut for most of the first breath')
  expect(mean(first.map(f => f.off)) < 5, `${name}: the first breath looks ${mean(first.map(f => f.off)).toFixed(1)}° past the responder`)
  expect(watched > .6, `${name}: with the responder for only ${(100 * watched).toFixed(0)}% of the time`)
  expect(still < .5, `${name}: a stare of ${still.toFixed(2)} s`)
  expect(step < .9, `${name}: the eyes jump by ${step.toFixed(2)} in one frame`)
  expect(Math.min(...air.map(f => f.shut)) > .05 && longest < .3, `${name}: lids wide open, or shut for ${longest.toFixed(2)} s`)
  expect(jaw > .3, `${name}: the mouth stands still while the air rushes in (${jaw.toFixed(2)})`)
  for (const time of [.04, .7, 2.6, 3.85]) {
    const there = at(time)
    at(4)
    at(-.4)
    assert.deepEqual(at(time), there, name + ': a seek moved the eyes')
  }
}

// The torn film, by the game's own shader: close to the hood at first, then higher
// on the side the swimmer is going to than on the other.
const eye = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]
for (const [code, id, target, ahead] of [['CWTB', 0, 10, 1], ['FIM', 30, 10, 1], ['DYN', 4, 50, 1], ['DYN', 4, 100, -1]] as const) {
  const w = cameraScene(0)
  Object.assign(w, { scene: new Group() })
  w.horizon.uniforms = { drips: { value: Array.from({ length: drainCount }, () => new Vector4()) } }
  w.sea.u.dusk = { value: 0 }
  w.renderer.domElement = { height: 720 }
  const d = w.dive = new Dive({ code, site: sites[id], target, system: 'AIDA' }), film = timeline(demo(code, id, target, undefined, 'AIDA'))
  w.spray = surfaceSpray(w)
  const sheet = w.scene.children.find(o => o.name === 'crown of water') as Mesh<any, ShaderMaterial>, fly = shader(sheet.material.vertexShader)
  const all = sheet.geometry.attributes.position.array, uniforms = sheet.material.uniforms
  let wide = 0, front = 0, back = 0, shown = 0
  for (let time = -1; time < .6; time += 1 / 30) {
    film.sample(d, film.finish + time)
    w.time = film.finish + time - film.start
    w.render(0)
    const age = breach(d)?.age ?? -1
    if (!sheet.visible || age < .02) continue
    shown++
    for (let i = 0; i < all.length; i += 9) {
      const [x, y, z] = fly(uniforms, { position: [...all.slice(i, i + 3)], modelViewMatrix: eye, projectionMatrix: eye }).vertex().gl_Position
      if (age < .05) wide = Math.max(wide, Math.hypot(x, z))
      if (z * ahead > .05) front = Math.max(front, y)
      if (z * ahead < -.05) back = Math.max(back, y)
    }
  }
  console.log(`${code} ${target} m · film ${wide ? (100 * wide).toFixed(1) + ' cm from the axis' : 'under the lens'} at first · ${(100 * front).toFixed(0)} cm high ahead, ${(100 * back).toFixed(0)} cm behind`)
  expect(shown > 8, `${code}: no water comes up with the hood`)
  expect(wide < .15, `${code}: a shell ${(200 * wide).toFixed(0)} cm across round the head`)
  expect(front > 1.15 * back, `${code} ${target}: the splash does not lean with the swimmer (${front.toFixed(2)} ahead, ${back.toFixed(2)} behind)`)
}
assert.deepEqual(failed, [])
