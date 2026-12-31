// Turn early at the very end of a pull. Test the exact instant of the
// command too: a dropped pose can look smooth from the next tick on.
import assert from 'node:assert/strict'
import { Quaternion } from 'three'
import { cameraScene } from './camera-scene.ts'
import { turnRig } from './turn-rig.ts'
import { V } from '../src/ocean.ts'
import { Dive, events } from '../src/engine.ts'
import { Film, inspect } from '../src/film.ts'
import { strokeControl } from '../src/glide.ts'
import { eliteProfile, trainingProfile } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { sites } from '../src/world.ts'

const w = cameraScene(0), rig = turnRig(w, { right: /^RightHand/, left: /^LeftHand/ })
function sample(d: Dive) {
  const { wrists, elbows } = rig.draw(d, d.t)
  const hands = w.player.arms.map(arm => arm.end.getWorldQuaternion(new Quaternion()))
  return { t: d.t, wrists, elbows, hands }
}
const hz = 90
const trials = [[31, 10], [64, 5, 7, 2], [0, 10], [64, 5, 5, 1],
  [2, 10, 7, 1.75], [1, 40], [70, 10, 5, 4.75], [31, 10, 3, 1.5]]
const gaps = [.1, .15, .2, .28, .35, .4, .5, .55, .65, .7, .75, .8, .9, 1, 1.25, 1.5, 1.64,
  1.66, 1.8, 1.95, 2.1, 2.25, 2.45, 2.8, 3.4]
function trial(settings: number[], margin: number) {
  const [site, target, suitMm, kg] = settings
  const kit = fresh()
  if (suitMm) kit.tune = { ...kit.tune, suitMm, saltKg: kg, freshKg: kg }
  const training = target === 40 ? eliteProfile('FIM') : trainingProfile()
  const d = new Dive({ code: 'FIM', target, site: sites[site], mode: 'Training', assist: true, training,
    perks: loadout(kit, events.FIM, sites[site]).perks })
  const control = strokeControl(d), film = new Film()
  const centre = V(), ball = V(0, .056 - target, 0)
  d.start()
  const advance = () => {
    if (d.fillDue) d.chargeFill()
    control.tick(d, 1 / hz, true)
    film.take(d, d.cycle)
  }
  while (d.d < target - margin && !d.finished && d.t < 95) advance()
  assert(d.phase === 'down' && d.d >= target - margin)
  let prev = sample(d)
  const keyframes: ReturnType<typeof sample>[] = []
  let jump = 0, spin = 0, wrist = 0, elbow = 0, roll = 0, line = 1, stopper = 1
  d.requestTurn()
  // Rendering records the first pose after a turn on the following tick.
  for (let i = 0; i <= 2.7 * hz; i++) {
    if (i) advance()
    const now = sample(d)
    if (i % 11 === 1) keyframes.push(now)
    for (const k of [0, 1]) {
      const step = prev.wrists[k].distanceTo(now.wrists[k])
      const angle = prev.hands[k].angleTo(now.hands[k]) * 180 / Math.PI
      if (!i) {
        jump = Math.max(jump, step)
        spin = Math.max(spin, angle)
      } else if (i < 105) {
        wrist = Math.max(wrist, step * hz)
        elbow = Math.max(elbow, now.elbows[k].distanceTo(prev.elbows[k]) * hz)
        roll = Math.max(roll, angle * hz)
      }
      for (const p of rig.skinOf(k ? 'left' : 'right')) {
        stopper = Math.min(stopper, p.distanceTo(ball))
        line = Math.min(line, p.distanceTo(w.diveLine.sample(-p.y, centre)))
      }
    }
    prev = now
  }
  assert(d.up && !d.tag && d.best < target)
  // Give the last seek a recorded sample on both sides.
  for (let j = 0; j < 10; ++j) advance()
  const copy = new Dive(d.opts)
  let replay = 0, when = 0
  for (const frame of keyframes.reverse()) {
    inspect(copy, film.frames, frame.t)
    const pose = sample(copy)
    const error = Math.max(...pose.wrists.map((p, j) => p.distanceTo(frame.wrists[j])))
    if (error > replay) { replay = error; when = frame.t - d.turnAt }
  }
  return { jump, spin, wrist, elbow, roll, line, stopper, replay, when }
}
const cases = []
for (const kit of trials) for (const gap of gaps) {
  const turn = trial(kit, gap)
  const report = JSON.stringify({ kit, gap, turn })
  assert(turn.jump < .0005 && turn.spin < 1, 'Grip changed on input ' + report)
  assert(turn.wrist < 5.2 && turn.elbow < 5.2 && turn.roll < 780, 'Joint snap ' + report)
  assert(turn.line > .008 && turn.stopper > .061, 'Hand crossed hardware ' + report)
  assert(turn.replay < .015, 'Rewind drift ' + report)
  cases.push(turn)
}
console.log(cases.length, 'late reversals, max wrist jump (mm)',
  (1000 * Math.max(...cases.map(c => c.jump))).toFixed(3), 'max replay delta (mm)',
  (1000 * Math.max(...cases.map(c => c.replay))).toFixed(2))
