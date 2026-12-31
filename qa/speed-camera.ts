// The floating lane line must not pass across the face at the pad.
// Check both directions including the first metre after pushing off.
import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { eliteProfile } from '../src/training.ts'
import { V } from '../src/ocean.ts'
import { cameraScene } from './camera-scene.ts'

for (const view of [0, 1]) for (const [width, height] of [[320, 568], [390, 844], [360, 820], [430, 932], [768, 1024], [844, 390], [1280, 720]]) {
  const d = new Dive({ code: '4×50', target: 200, site: sites[4],
    training: eliteProfile('4×50'), system: 'CMAS', mode: 'Competition' })
  const w = cameraScene(view, d.gear)
  w.dive = d
  w.host.clientWidth = w.w = width
  w.host.clientHeight = w.h = height
  w.camera.aspect = width / height
  w.camera.updateProjectionMatrix()
  d.start()
  let last, time = -1, clearance = Infinity, lens = Infinity, peak = 0, worst = '', faces = 0, ratio = 0
  const ends = new Set<number>()
  for (let i = 0; i < 140 * 90 && !d.finished && d.d < 107; ++i) {
    if (d.recover && d.wallTime >= 1.25 && d.energy >= 85) d.turn()
    d.tick(1 / 90, true)
    if (d.d < 40 || (d.d > 56 && d.d < 90) || d.wallTime > 1.25) continue
    w.time = d.t
    w.render(0)
    const camera = w.camera
    const eye = camera.position
    camera.updateMatrixWorld()
    const face = w.player.head.localToWorld(V(0, .02, .14))
    if (last && d.t - time < .02) {
      const velocity = camera.quaternion.angleTo(last) * 90 * 180 / Math.PI
      if (velocity > peak) { peak = velocity; worst = [d.d, d.wallTime, d.pushTime].map(x => x.toFixed(2)).join('/') }
    }
    last = camera.quaternion.clone()
    time = d.t
    if (d.recover) {
      ends.add(Math.sign(face.z))
      faces++
      const screen = face.clone().project(camera)
      ratio = Math.max(ratio, Math.abs(screen.x), Math.abs(screen.y))
    }
    const x = Math.sign(eye.x) * 1.25
    const t = (x - face.x) / (eye.x - face.x)
    if (t > 0 && t < 1) clearance = Math.min(clearance, Math.abs(face.y + t * (eye.y - face.y)))
    lens = Math.min(lens, Math.hypot(x - eye.x, eye.y), Math.hypot(Math.abs(eye.x) - 3.75, eye.y))
  }
  const name = width + '×' + height + ' view ' + view
  console.log(name, faces, 'frames, clearance', clearance.toFixed(3), 'lens', lens.toFixed(3), 'peak', peak.toFixed(1))
  assert.equal(ends.size, 2)
  assert(clearance > .17, name + ' face behind a divider')
  assert(lens > .15, name + ' lens went through the floats')
  assert(ratio < .75, name + ' swimmer left the frame at the wall')
  assert(peak < 100, name + ' abrupt swing at ' + worst)
}
