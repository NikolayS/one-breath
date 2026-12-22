import { cameraScene } from './camera-scene.ts'
import assert from 'node:assert/strict'
import { Group, Quaternion } from 'three'
import { markerStrip } from '../src/tags.ts'
import { V } from '../src/ocean.ts'
import { demo, timeline } from '../src/film.ts'
import { Dive, events } from '../src/engine.ts'
import { sites } from '../src/world.ts'

const scene = cameraScene(2)
scene.eyeShare = { value: 0 }
const actor = scene.player
const cam = scene.camera
const marker = markerStrip()
marker.computeBoundingBox()
let nearestMarker = Infinity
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
  for (const flag of scene.labels) flag.removeFromParent()
  scene.labels = []
  if (!event.pool) for (let station = 5; station < target; station += 5) {
    const flag = new Group()
    flag.position.y = -station
    scene.labels.push(flag)
    scene.lineGroup.add(flag)
  }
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
    for (const flag of scene.labels) {
      if (!flag.visible || Math.abs(cam.position.y - flag.position.y) > .4) continue
      const eye = flag.worldToLocal(cam.position.clone())
      const gap = marker.boundingBox!.distanceToPoint(eye)
      nearestMarker = Math.min(gap, nearestMarker)
      assert(gap > .055, id + ' depth marker across the lens')
    }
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
  if (code === 'CWT') {
    movie.sample(d, 9)
    for (const view of [2, 3, 2, 0, 2]) {
      scene.state.view = view
      scene.render(0)
      assert.equal(scene.eyeShare.value > 0, view === 2)
    }
    scene.state.motion = false
    scene.render(0)
    assert.equal(scene.eyeShare.value, 0)
    scene.state.motion = true
  }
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
assert(Number.isFinite(nearestMarker))
console.log('Closest depth marker', Math.round(nearestMarker * 1000), 'mm from lens')
