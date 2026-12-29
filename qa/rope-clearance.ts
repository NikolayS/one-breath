// Sweep the actual deformed gear past the vertical line. A depth test
// against the inflatable alone misses blades passing through the rope.
import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { tubeClearance } from './buoy-contact.ts'
import { SurfaceSwim } from '../src/drift.ts'
import { Dive } from '../src/engine.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'

const p = V()
const lineRadius = 0.033 // include the metal collar and all tape
function clearance(blade, line) {
  blade.updateWorldMatrix(true, false)
  const pos = blade.geometry.attributes.position
  let gap = Infinity
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i).applyMatrix4(blade.matrixWorld)
    const x = p.x - line.x,
      z = p.z - line.z
    gap = Math.min(gap, x * x + z * z)
  }
  return Math.sqrt(gap) - lineRadius
}

const routes: [number, number, (seconds: number) => number][] = Array.from({ length: 12 }, (_, i) => [60, 4.5, () => (i * Math.PI) / 6])
// Interrupted launches, sharp reversals, a tight circle and a long
// return around the float after a release almost opposite the handle.
routes.push(
  [30, 0.75, () => 2.1],
  [120, 1.08, () => 2.1],
  [30, 2.62, (t) => 1.834 + Math.PI * Math.sin(t * 3.14)],
  [60, 4.78, (t) => 2.97 * Math.floor(t / 1.29)],
  [60, 3.51, (t) => -0.78 + 2.46 * t],
  [60, 2.03, () => -0.457],
  [60, 9.35, (t) => 1.5 * Math.PI - 1.68 * t],
  [60, 9.35, (t) => 0.5 * Math.PI + 1.68 * t],
)
for (const [id, code, prone, buoyModel] of [
  [31, 'CWT', false, 0],
  [70, 'CWTB', false, 0],
  [31, 'CWT', true, 0],
  [70, 'CWTB', true, 0],
  [31, 'CWT', true, 2],
  [70, 'CWTB', true, 2],
] as const) {
  const perks = { buoyModel }
  const gapToFloat = tubeClearance(perks)
  const w = cameraScene(0, perks)
  const d = (w.dive = new Dive({ code, site: sites[id], target: 10, perks }))
  w.render(0)
  if (prone) {
    d.snorkeling = true
    d.snorkel = 1
    w.render(0)
  }
  const { root, mono, legs } = w.player
  const blades = code === 'CWT' ? [mono.object] : legs.map((l) => l.blade.object)
  let minOut = Infinity,
    minBack = Infinity,
    minHand = Infinity,
    maxPitch = 0,
    maxBody = 0,
    maxCam = 0
  for (const [hz, turn, yaw] of routes) {
    const dt = 1 / hz
    d.drift = null
    w.time = 3
    w.render(0)
    const swim = (d.drift = new SurfaceSwim(d, w))
    const body = root.quaternion.clone(),
      camera = w.camera.quaternion.clone()
    for (let frame = 0; frame < hz * 18 && !swim.done; frame++) {
      const trim = swim.trim
      if (frame === Math.floor(turn * hz)) swim.returnHome()
      swim.step(dt, !swim.returning, yaw(frame * dt))
      w.render(dt)
      if (!swim.done) maxPitch = Math.max(maxPitch, Math.abs(swim.trim - trim) * hz)
      maxBody = Math.max(maxBody, body.angleTo(root.quaternion) * hz)
      maxCam = Math.max(maxCam, camera.angleTo(w.camera.quaternion) * hz)
      body.copy(root.quaternion)
      camera.copy(w.camera.quaternion)
      // An extended hand can cut into the tube during a tight circle,
      // even if the swimmer's head and both shoulders clear it.
      if (swim.away === 1 && Math.hypot(swim.x, swim.z + 0.49) < 1.85) {
        for (const arm of w.player.arms) {
          for (const finger of arm.fingers) {
            const tip = w.buoy.worldToLocal(root.localToWorld(p.copy(finger[2].to)))
            minHand = Math.min(minHand, gapToFloat(tip))
          }
        }
      }
      for (const blade of blades) {
        const gap = clearance(blade, w.lineGroup.position)
        if (swim.returning) minBack = Math.min(minBack, gap)
        else minOut = Math.min(minOut, gap)
      }
    }
    assert(swim.done && swim.distance < 1e-4, code + ' failed to return')
  }
  console.log(
    code, prone ? 'snorkel' : 'upright', 'float', buoyModel,
    routes.length,
    'routes, clearance (m) blade out/back and fingers, peak trim/body/camera rates',
    ...[minOut, minBack, minHand, maxPitch, maxBody, maxCam].map((v) => v.toFixed(3)),
  )
  // Require room for the spaces between consecutive blade vertices.
  assert(Math.min(minOut, minBack) > 0.05, code + ' swept across the line')
  assert(Number.isFinite(minHand) && minHand > 0.018, code + ' hand intersected the float')
  assert(maxPitch < 2.5 && maxBody < 7 && maxCam < 8, code + ' discontinuous response')
}
