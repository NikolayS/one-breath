import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.ts'
import { Dive } from '../src/engine.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'

const w = cameraScene(0),
  body = w.player,
  dt = 1 / 90
function run(code, at) {
  const d = (w.dive = new Dive({ code, site: sites[31], target: 15, assist: true }))
  Object.assign(d, { phase: 'down', v: 1.15 } satisfies Pick<Dive, 'phase' | 'v'>)
  let before,
    turnAt,
    clearance = Infinity,
    angular = 0,
    step = 0,
    ankle = 0
  for (let i = 0; i < 2000; i++) {
    if ((at === 'plate' ? d.phase === 'plate' : d.t >= at) && !turnAt) {
      d.turn()
      turnAt = d.t
    }
    d.tick(dt, true)
    if (!turnAt && (at === 'plate' ? d.d < 14 : d.t < at - 0.1)) continue
    if (d.phase === 'protocol' || (d.t > d.turnAt + 1.9 && d.up)) break
    w.time = d.t
    w.render(0)
    const pose = body.arms.map((arm, i) => [
      arm.lo.q.clone(),
      arm.fingers[2][0].pos.clone(),
      body.legs[i].lo.pos.clone(),
    ])
    if (before) {
      for (let j = 0; j < 2; j++) {
        angular = Math.max(angular, (pose[j][0].angleTo(before[j][0]) * 180) / Math.PI)
        step = Math.max(step, pose[j][1].distanceTo(before[j][1]))
        ankle = Math.max(ankle, pose[j][2].distanceTo(before[j][2]))
      }
    }
    before = pose
    if (code !== 'CWT') continue
    const blade = body.mono.object,
      pos = blade.geometry.attributes.position
    const transform = w.buoy.matrixWorld.clone().invert().multiply(blade.matrixWorld)
    const point = V()
    for (let j = 0; j < pos.count; j += 2) {
      const { x, y, z } = point.fromBufferAttribute(pos, j).applyMatrix4(transform)
      clearance = Math.min(clearance, Math.hypot(Math.hypot(x, z) - 0.465, y - 0.014) - 0.154)
    }
  }
  assert(d.turnAt >= 2.34 && d.turnAt <= Math.max(2.34, turnAt) + dt + 0.001)
  assert(clearance > 0.07, 'Monofin in buoy at ' + at)
  if (code === 'FIM' && at === 'plate') assert(step < .06, 'Tag hand whipped up before the shoulder rolled')
  assert(angular < 29 && step < 0.075 && ankle < 0.045, JSON.stringify({ code, at, angular, step, ankle }))
  return [clearance, angular, step, ankle]
}
const cases = []
for (const at of [0.675, 1.35, 1.4, 1.425, 1.45, 1.525, 2.32, 2.37]) cases.push(run('CWT', at))
for (const at of [6.47, 6.49, 6.55, 7.52, 11.8, 11.87, 'plate']) cases.push(run('FIM', at))
console.log(
  cases.length,
  'entry, grip and plate turn interruptions · minimum float clearance',
  Math.min(...cases.map((c) => c[0])).toFixed(3),
  'm',
)
