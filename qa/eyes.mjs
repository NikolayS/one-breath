// Drive the live scene graph without a GL context. Only GPU draws, the
// background and the second swimmer are omitted from this camera regression.
import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial, PerspectiveCamera, Quaternion } from '../docs/assets/three.module.min.js'
import { V } from '../docs/ocean.js'
import { DiveScene } from '../docs/scene.js'
import { demo, timeline } from '../docs/film.js'
import { Dive, events } from '../docs/engine.js'
import { Athlete } from '../docs/diver.js'
import { sites } from '../docs/world.js'

const noop = () => {}
const dummy = { render: noop }
const material = new MeshBasicMaterial()
const actor = new Athlete(new Group(), { mat: () => material })
const scene = Object.assign(Object.create(DiveScene.prototype), {
  camera: new PerspectiveCamera(52, 16 / 9, 0.022, 160),
  w: 1280,
  h: 720,
  host: { clientWidth: 1280, clientHeight: 720 },
  player: actor,
  state: { view: 2, motion: true },
  sea: { update: noop, u: { laneA: { value: V() } } },
  ring: new Group(),
  buoy: new Group(),
  cord: new Group(),
  lineGroup: new Group(),
  labels: [],
  watch: V(),
  palm: V(),
  tag: {},
  returnTag: new Group(),
  plate: {},
  particles: {},
  safety: { root: new Group(), animate: noop },
  bubbles: noop,
  spray: noop,
  renderer: dummy,
  horizon: dummy,
  budget: { sample: noop },
})
scene.lineGroup.position.z = -0.49
scene.lineGroup.add(scene.buoy)
scene.reset()
const cam = scene.camera
let frames = 0,
  gapMin = Infinity,
  gapMax = -Infinity,
  peak = 0,
  stamp = ''
for (const [code, event] of Object.entries(events)) {
  const site = sites[event.pool ? 4 : 0],
    target = event.pool ? (event.speedEvent || 2) * 50 : 25
  const d = (scene.dive = new Dive({ site, code, target }))
  const movie = timeline(demo(code, site.id, target))
  const from = -3,
    to = movie.finish
  const previous = new Quaternion()
  for (let i = 0; i < Math.round((to - from) * 60); i++) {
    const t = from + i / 60
    movie.sample(d, t)
    scene.time = t + 3
    scene.render(0)
    const id = code + ' at ' + t.toFixed(3)
    assert(Number.isFinite(cam.position.length() + cam.quaternion.length()), id)
    assert(
      cam.position.distanceTo(actor.head.localToWorld(V(0, 0.096, 0.155))) < 0.0001,
      id + ' detached camera',
    )
    if (i > 0) {
      const speed = (previous.angleTo(cam.quaternion) * 180) / Math.PI
      if (speed > peak) {
        peak = speed
        stamp = id
      }
    }
    previous.copy(cam.quaternion)
    if (t < 0) {
      assert(cam.position.y > 0.11, id + ' camera submerged')
      assert(actor.head.localToWorld(V(0, 0.029, 0.146)).y > 0.085, id + ' lip submerged')
      if (!event.pool) {
        for (const f of actor.arms[0].fingers) {
          const tip = scene.buoy.worldToLocal(actor.root.localToWorld(f.at(-1).to.clone()))
          const gap = Math.hypot(Math.hypot(tip.x, tip.z) - 0.465, tip.y - 0.014) - 0.154
          gapMin = Math.min(gapMin, gap)
          gapMax = Math.max(gapMax, gap)
          assert(gap > -0.003 && gap < 0.024, id + ' missed buoy ' + gap)
        }
      }
    }
    if (t > 1.05 && t < 1.84 && !event.pool) assert(cam.getWorldDirection(V()).y < -0.68, id + ' lost line')
    frames++
  }
  movie.sample(d, movie.finish + 0.01)
  scene.render(0)
  assert(cam.position.y > 0.1 && actor.head.visible, code + ' missing judge shot')
}
console.log(
  frames,
  'first-person frames · fingertip centres',
  Math.round(gapMin * 1000),
  'to',
  Math.round(gapMax * 1000),
  'mm above float · peak degrees per frame',
  peak.toFixed(2),
  stamp,
)
assert(peak < 9, 'Unexpected camera rotation at ' + stamp)
