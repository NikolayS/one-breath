import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.mjs'
import { Dive } from '../docs/engine.js'
import { sites } from '../docs/world.js'
import { V } from '../docs/ocean.js'
for (const [view, aspect] of [
  [0, 16 / 9],
  [0, 390 / 679],
  [3, 16 / 9],
  [3, 390 / 679],
]) {
  const w = cameraScene(view)
  w.host.clientWidth = w.w = aspect * 720
  w.camera.aspect = aspect
  w.camera.updateProjectionMatrix()
  const d = (w.dive = new Dive({ code: 'CWT', target: 30, site: sites[31] }))
  d.phase = 'down'
  d.v = 1.15
  const body = w.player,
    v = V()
  let clearance = 100,
    peak = -100,
    breach = 0,
    frame = 0,
    maxTime = 0,
    kick = 0,
    ankle = -1,
    head = -100,
    prev,
    topSpeed = 0
  for (let i = 0; i < 360; i++) {
    w.time = d.t
    w.render(0)
    w.camera.updateMatrixWorld()
    if (d.t > .17 && d.t < .75 && view === 0) {
      for (const arm of body.arms) for (const finger of arm.fingers) {
        const q = body.root.localToWorld(finger.at(-1).to.clone()).project(w.camera)
        assert(Math.max(Math.abs(q.x), Math.abs(q.y)) < .98, 'Fingertip cropped at ' + d.t)
      }
    }
    if (d.t > 0.6 && d.t < 1.15 && view === 0) {
      for (const p of [body.head.position, body.arms[0].c, body.arms[1].c]) {
        const q = body.root.localToWorld(p.clone()).project(w.camera)
        assert(Math.max(Math.abs(q.x), Math.abs(q.y)) < 0.95, 'Wrist cropped during waterline crossing')
      }
      if (d.t > 0.66) assert(w.camera.position.y < -0.08, 'Lens looking through the boundary')
    }
    const blade = body.mono.object,
      verts = blade.geometry.attributes.position
    let highest = -10
    for (let j = 0; j < verts.count; j += 3) {
      v.fromBufferAttribute(verts, j).applyMatrix4(blade.matrixWorld)
      highest = Math.max(highest, v.y)
      if (v.y > -0.18 || (d.t > 1.28 && d.t < 2.35)) {
        const { x, y } = v.clone().project(w.camera)
        if (Math.max(Math.abs(x), Math.abs(y)) > frame) {
          frame = Math.max(Math.abs(x), Math.abs(y))
          maxTime = d.t
        }
      }
      const { x, y, z } = w.buoy.worldToLocal(v)
      clearance = Math.min(clearance, Math.hypot(Math.hypot(x, z) - 0.465, y - 0.014) - 0.154)
    }
    if (highest > 0) breach += 1 / 120
    peak = Math.max(peak, highest)
    ankle = Math.max(ankle, body.root.localToWorld(body.legs[0].c.clone()).y)
    const tip = body.monoRoot.localToWorld(V(0, 0.79, 0))
    if (prev) topSpeed = Math.max(topSpeed, prev.distanceTo(tip) * 120)
    prev = tip
    if (d.cycle > 0 && !kick) kick = d.t
    if (d.t > 1.38 && d.t < 1.45) head = Math.max(head, body.root.localToWorld(body.head.position.clone()).y)
    d.tick(1 / 120, true)
  }
  console.log(
    'Entry',
    view,
    aspect.toFixed(2),
    'blade',
    peak.toFixed(2),
    'clearance',
    clearance.toFixed(2),
    'frame',
    frame.toFixed(2),
    'at',
    maxTime.toFixed(2),
  )
  assert(clearance > 0.09, 'Blade must clear the float')
  assert(peak > 0.45 && peak < 0.9 && ankle > 0 && head < -0.9, 'Legs should rise after the head goes under')
  assert(breach > 0.45 && breach < 1 && kick > 1.7 && topSpeed < 7, 'Pivot first, then drive')
  assert(frame < 0.95, 'Blade cropped at ' + maxTime)
}
