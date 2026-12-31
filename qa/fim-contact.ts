// The last pull can close on either side of the stopper. Check the
// actual mesh through catch and recovery, even when thrust is zero.
import assert from 'node:assert/strict'
import { Quaternion } from 'three'
import { cameraScene } from './camera-scene.ts'
import { turnRig } from './turn-rig.ts'
import { V } from '../src/ocean.ts'
import { Dive, events, linePull } from '../src/engine.ts'
import { lineDraw } from '../src/immersion.ts'
import { reachSpeed } from '../src/plate-turn.ts'
import { Film, inspect } from '../src/film.ts'
import { strokeControl } from '../src/glide.ts'
import { eliteProfile, trainingProfile } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { sites } from '../src/world.ts'

const w = cameraScene(0), rig = turnRig(w, { right: /^RightHand/, left: /^LeftHand/ })
const hz = 90
const trials: [number, number, boolean, 'hold' | 'restart' | number, boolean | null, number?, number?][] = [
  [3, 40, true, 2.2, false], [2, 40, false, 1.8, false],
  [31, 35, false, 2.2, true], [0, 10, true, 'hold', true],
  [0, 20, true, 'restart', true],
  // Under lift a coast can run out before the support hand arrives.
  // Take a grip above the stopper, then leave enough drive to reach it.
  [31, 10, true, 'hold', false, 3, 1.5],
  // At Angelita a manual EQ just before the final short grip used
  // to keep the support hand by the mask during the next draw.
  [2, 20, false, 2.2, true, 4, 1.25],
  [0, 10, true, 'hold', false, 3, 1.25],
  [64, 5, true, 'hold', true, 5, 1],
  // Fast recovery can throw the unloaded wrist across the next grip.
  [64, 5, true, 'hold', false, 7, 2],
  [0, 10, true, 'hold', false, 4, 1],
  [2, 10, true, 'hold', false, 7, 1.75],
  [70, 10, true, 'hold', false, 5, 4.75],
  // Here the last tap lands after the arm has started braking.
  [1, 40, true, 2.6, null],
]
for (const [site, target, assist, style, below, suitMm, kg] of trials) {
  const training = target <= 10 ? trainingProfile() : target === 20 && style === 'restart'
    ? trainingProfile({ xp: 500, practice: { FIM: 150 }, best: { FIM: 40 } }) : eliteProfile('FIM')
  const kit = fresh()
  if (suitMm && kg != null) kit.tune = { ...kit.tune, suitMm, saltKg: kg, freshKg: kg }
  const d = new Dive({ code: 'FIM', target, site: sites[site], mode: 'Training', assist, training,
    perks: loadout(kit, events.FIM, sites[site]).perks })
  const label = sites[site].name + ' ' + target + ' m, ' + style + (suitMm ? ' ' + suitMm + ' mm ' + kg + ' kg' : '')
  const control = strokeControl(d), film = new Film()
  const centre = V(), ball = V(0, .056 - target, 0)
  const frames: { time: number, station: number, tips: ReturnType<typeof rig.draw>['tips'] }[] = []
  let last = -99, coast = 0, loaded = 0, live = 0, braking = 0
  let previous: ReturnType<typeof rig.draw>
  let previousHands: Quaternion[]
  d.start()
  for (let frame = 0; frame < hz * 90 && !d.finished && !d.up; frame++) {
    if (!assist && d.ears > .68) d.equalize()
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate' && d.atPlateTime > .22) { d.turn(); break }
    let held = style === 'hold'
    if (style === 'restart') {
      if (!coast && target - d.d > 2.6) held = true
      else if (!coast) coast = d.t
      else if ((d.v < .12 || d.t - coast > 2.4) && d.t - last > 2.3) { control.press(d); last = d.t }
    } else if (typeof style === 'number') {
      if (d.t - last > style) { control.press(d); last = d.t }
      held = d.t - last < .1
    }
    control.tick(d, 1 / hz, held)
    film.take(d, d.cycle)
    const room = target - d.d
    if (d.phase !== 'down' || room > 2) continue
    const pose = rig.draw(d, d.t)
    const hands = w.player.arms.map(arm => arm.end.getWorldQuaternion(new Quaternion()))
    if (previous) for (const i of [0, 1]) {
      assert(pose.wrists[i].distanceTo(previous.wrists[i]) * hz < 4.5, label + ' wrist jumped')
      assert(hands[i].angleTo(previousHands[i]) * hz < 4 * Math.PI, label + ' wrist spun faster than 720°/s')
    }
    previousHands = hands
    previous = pose
    const station = w.diveLine.station
    const hand = station > target ? 1 : Math.floor(2 * d.cycle) % 2
    const gaps = [Infinity, Infinity]
    for (const i of [0, 1]) for (const point of rig.skinOf(i ? 'left' : 'right')) {
      gaps[i] = Math.min(gaps[i], point.distanceTo(w.diveLine.sample(-point.y, centre)))
      assert(point.distanceTo(ball) > .061, label + ' touched the stopper')
    }
    assert(Math.min(...gaps) > .008, label + ' fingers through the rope')
    const draw = d.drive * lineDraw(d)
    const active = linePull(d.cycle) > .75 && d.drive > .75
    const pulling = active && room < 1.6 && room > .2
    if (active && room < .18 && d.v > .8 * reachSpeed(room)) {
      assert.equal(draw, 0, label + ' resisted and pulled with the same hand')
      braking++
    }
    if (draw || pulling) assert(gaps[hand] < .025, label + ' pulled without contact')
    if (!pulling) continue
    live++
    if (draw > .32 && (station > target) === below) {
      assert(Math.abs(pose.wrists[hand].y - w.lineGroup.position.y + station) < .045, label + ' slid off the grip')
      loaded++
    }
    frames.push({ time: d.t, station, tips: pose.tips })
  }
  assert(d.tag, label + ' missed the tag')
  if (below == null) assert(braking > 6, label + ' missed the late command')
  else assert(live > 15 && loaded > 6, label + ' missed the last catch')
  const replay = new Dive(d.opts)
  for (const { time, station, tips } of frames.reverse()) {
    inspect(replay, film.frames, time)
    const pose = rig.draw(replay, time)
    assert(Math.abs(w.diveLine.station - station) < .001, label + ' changed grips on replay')
    assert(pose.tips.every((p, i) => p.distanceTo(tips[i]) < .03), label + ' replay lost a finger')
  }
}
console.log('PASS · FIM short catches, support grip, interrupted approach and reverse seeks')
