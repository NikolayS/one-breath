// bun qa/safety-room.ts
// The safety diver keeps their place at the float while the athlete swims at
// the surface. Neither the lens nor the swimmer goes through them, on the way
// out, around or home, with the face up or in the water.
import assert from 'node:assert/strict'
import type { Object3D, Vector3 } from 'three'
import { cameraScene } from './camera-scene.ts'
import { Dive } from '../src/engine.ts'
import { V } from '../src/ocean.ts'
import { dahabAxis } from '../src/reef-light.ts'
import { SurfaceSwim } from '../src/drift.ts'
import { advanceRest } from '../src/surface.ts'
import { sites } from '../src/world.ts'

const { PI, atan2, sin, cos, max, min } = Math
// From the shins to the crown, and how far a point is from that line.
const foot = V(), crown = V(), at = V()
function away(root: Object3D, point: Vector3) {
  foot.set(0, -1.15, 0).applyQuaternion(root.quaternion).add(root.position)
  crown.set(0, .75, 0).applyQuaternion(root.quaternion).add(root.position).sub(foot)
  const u = max(0, min(1, at.copy(point).sub(foot).dot(crown) / crown.lengthSq()))
  return at.copy(foot).addScaledVector(crown, u).distanceTo(point)
}
const dt = 1 / 24, limit = 1.68 * dt
let swims = 0, lens = Infinity, body = Infinity
for (const site of [1, 24, 30]) for (const view of [0, 1, 2]) for (const [w, h] of [[1280, 720], [390, 844]]) for (let turn = 0; turn < 9; turn++) {
  // Eight ways out, and the open channel that a player at the Blue Hole takes.
  const goal = turn < 8 ? turn * PI / 4 : dahabAxis + PI / 2, prone = turn % 2 === 0
  const world: any = cameraScene(view), name = `${sites[site].name}, view ${view}, ${w}x${h}, heading ${goal.toFixed(2)}`
  Object.assign(world, { w, h, host: { clientWidth: w, clientHeight: h }, time: 5 })
  world.camera.aspect = w / h
  const d: any = world.dive = new Dive({ site: sites[site], code: 'CWT', target: 15 })
  world.render(0)
  const swim = d.drift = new SurfaceSwim(d, world), guard = world.safety.root, chest = world.player.root
  let yaw = 0, near = Infinity, close = Infinity
  for (let i = 0; i < 900 && !swim.done; i++) {
    d.snorkeling = prone && i > 12
    if (i === 170) swim.returnHome()
    world.time += dt
    advanceRest(d, dt)
    if (!swim.returning) yaw = swim.gaze + max(-limit, min(limit, atan2(sin(goal - swim.gaze), cos(goal - swim.gaze))))
    yaw = swim.advance(dt, i < 170, yaw)
    world.render(0)
    assert(guard.visible)
    near = min(near, away(guard, world.camera.position))
    for (const y of [-.8, -.4, 0, .4, .7]) close = min(close, away(guard, V(0, y, 0).applyQuaternion(chest.quaternion).add(chest.position)))
  }
  assert(swim.done, name + ': never came home')
  assert(near > .5, `${name}: the lens passes ${near.toFixed(2)} m from the middle of the safety diver`)
  assert(close > .5, `${name}: the swimmer passes ${close.toFixed(2)} m from the middle of the safety diver`)
  lens = min(lens, near); body = min(body, close); swims++
}
console.log(`PASS · ${swims} surface swims out and home, lens at least ${lens.toFixed(2)} m and swimmer ${body.toFixed(2)} m from the safety diver`)
