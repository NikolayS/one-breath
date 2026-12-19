// node qa/restart.mjs [--strict]
// Interrupt a powered descent, then restart during the arm recovery or
// after a full coast. Demo films rarely exercise a partially unloaded arm.
import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.mjs'
import { Dive } from '../docs/engine.js'
import { strokeControl } from '../docs/glide.js'
import { sites } from '../docs/world.js'

const hz = 90
const strict = process.argv.includes('--strict')
const failures = []
const w = cameraScene(0)
function run(code, hold, pause, checkPark = false) {
  const d = (w.dive = new Dive({ code, site: sites[31], target: 35, assist: true }))
  w.reset()
  d.phase = 'down'
  d.v = 1.15
  const controller = strokeControl(d)
  const restart = Math.round((hold + pause) * hz)
  let prev, last, delta = 0, velocity = 0, angular = 0, at = 0
  for (let i = 0; i < restart + hz * (hold > 9 ? 1.55 : 1.1); i++) {
    if (i === 0 || i === restart) controller.press(d)
    controller.tick(d, 1 / hz, i < hold * hz || i >= restart)
    w.time = i / hz
    w.render(0)
    const hands = w.player.arms.map((arm) => ({
      point: w.player.root.localToWorld(arm.fingers[2][0].pos.clone()),
      rotation: arm.lo.q.clone(),
    }))
    // The controller parks a low-power partial breaststroke in extension.
    // Sample the end of that glide as well as the new stroke.
    if (i >= restart || (checkPark && i >= restart - hz / 2)) {
      hands.forEach(({ point, rotation }, j) => {
        const step = point.clone().sub(prev[j].point)
        velocity = Math.max(velocity, step.length() * hz)
        angular = Math.max(angular, rotation.angleTo(prev[j].rotation) * 180 / Math.PI)
        const change = step.distanceTo(prev[j].point.clone().sub(last[j].point))
        if (change > delta) {
          delta = change
          at = d.t
        }
      })
    }
    last = prev
    prev = hands
  }
  assert(d.phase === 'down' && d.drive > 0.9 && velocity > 0, 'Missing re-press ' + code)
  const line = `${code} ${hold}s hold + ${pause}s coast · ${(1000 * delta).toFixed(1)} mm at ${at.toFixed(3)} s · ${velocity.toFixed(2)} m/s · ${angular.toFixed(1)}°/frame`
  console.log(line)
  // Use the rig-audit displacement-change ceiling and a separate bound
  // on peak hand travel. A slow reversal can still have excessive speed.
  if (delta > 0.04 || velocity / hz > 0.075) failures.push(line)
}
for (const code of ['FIM', 'CNF', 'CWT', 'CWTB'])
  for (const pause of [0.5, 2])
    for (const hold of [4, 4.5, 5]) run(code, hold, pause)
run('CNF', 4.5, 2, true)
// Start the next stroke midway through folding the arms down and
// at the end of that recovery. The latter used to whip the FIM hand.
run('CWT', 11, 1.7)
run('CWTB', 12, 1.8)
run('CNF', 13.75, 1.35)
run('FIM', 13, 1.4)
run('FIM', 13, 2.4)
if (strict) assert.equal(failures.length, 0, failures.join('\n'))
