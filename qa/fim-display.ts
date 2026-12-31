// bun qa/fim-display.ts [--sweep [Hz]]
// The last two metres of successful training dives, including the frames
// between ticks. Keep the grip on its own half of the pull, and check
// the free wrist even after the other hand has reached for the brace.
import assert from 'node:assert/strict'
import { Quaternion } from 'three'
import { cameraScene } from './camera-scene.ts'
import { turnRig } from './turn-rig.ts'
import { V } from '../src/ocean.ts'
import { Dive, events } from '../src/engine.ts'
import { EvenClock, tick } from '../src/even-clock.ts'
import { lineDraw } from '../src/immersion.ts'
import { strokeControl } from '../src/glide.ts'
import { trainingProfile } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { sites } from '../src/world.ts'

type Fit = [site: number, target: number, mm: number, kg: number]
const few: Fit[] = [[0, 10, 1, .25], [0, 10, 2.5, .25], [31, 10, 3, 1.5], [64, 5, 4, 1]]

// Reproduce the white-card rows in the gear table from issues #52–53.
// Keep the original bounds even if the simulation changes which dives pass.
function sweep() {
  const suits = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7]
  const out: Fit[] = []
  // Omitted limits default to the full 0–5 kg in quarter-kilo increments.
  function add(site: number, target: number, low: Record<number, number>, high: Record<number, number> = {}) {
    for (const mm of suits)
      for (let kg = low[mm] ?? 0; kg <= (high[mm] ?? 5); kg += .25) out.push([site, target, mm, kg])
  }
  add(0, 10, { 5: 1.25, 6: 2.25, 7: 3.25 })
  add(2, 10, { 7: 1.25 }, { 1: 3.75, 1.5: 4.25, 2: 4.5 })
  add(31, 10, { 4: .25, 5: 1.25, 6: 2.25, 7: 3.25 })
  add(64, 5, { 7: .25 }, { 1: 4, 1.5: 4.25, 2: 4.75 })
  add(3, 10, { 4: .25, 5: 1.5, 6: 2.5, 7: 3.75 })
  add(70, 10, { 5: 1, 6: 2.25, 7: 3.25 })
  assert.equal(out.length, 1123)
  return out
}

const w = cameraScene(0), rig = turnRig(w, { right: /^RightHand/, left: /^LeftHand/ })
const fits = process.argv[2] === '--sweep' ? sweep() : few
for (const hz of process.argv[3] ? [Number(process.argv[3])] : [60, 72, 90, 120, 144]) {
  assert(Number.isInteger(hz) && hz > 0)
  let frames = 0, grips = 0, peak = 0, fastest = 0, line = 1, stop = 1
  for (const [site, target, suitMm, kg] of fits) {
    const kit = fresh()
    kit.tune = { ...kit.tune, suitMm, saltKg: kg, freshKg: kg }
    const d = new Dive({ code: 'FIM', target, site: sites[site], mode: 'Training', assist: true,
      training: trainingProfile(), perks: loadout(kit, events.FIM, sites[site]).perks })
    const control = strokeControl(d), clock = new EvenClock(), centre = V(), ball = V(0, .056 - target, 0)
    let left = 0, last: ReturnType<typeof rig.draw>, prior: Quaternion[]
    d.start()
    while (!d.finished && d.t < 130) {
      if (d.phase === 'count') control.tick(d, Math.min(d.count, 1 / hz), true)
      else left += 1 / hz
      while (left >= tick && !d.finished) {
        clock.note(d)
        control.tick(d, tick, true)
        left -= tick
      }
      if (d.phase === 'plate') d.turn()
      if (d.phase === 'protocol') d.signal(d.protocol)
      if (d.phase !== 'down' || target - d.d > 2.02) continue
      clock.draw(d, left, () => {
        if (target - d.d > 2) return
        const pose = rig.draw(d, d.t)
        const hands = w.player.arms.map(a => a.end.getWorldQuaternion(new Quaternion()))
        const chosen = w.diveLine.station > target ? 1 : Math.floor(2 * d.cycle) % 2
        const draw = d.drive * lineDraw(d) > 0
        frames++
        if (draw) grips++
        for (const i of [0, 1]) {
          if (last) {
            fastest = Math.max(fastest, pose.wrists[i].distanceTo(last.wrists[i]) * hz)
            peak = Math.max(peak, hands[i].angleTo(prior[i]) * hz * 180 / Math.PI)
          }
          let gap = 1
          for (const v of rig.skinOf(i ? 'left' : 'right')) {
            gap = Math.min(gap, v.distanceTo(w.diveLine.sample(-v.y, centre)))
            stop = Math.min(stop, v.distanceTo(ball))
          }
          line = Math.min(line, gap)
          if (draw && i === chosen) assert(gap <= .024, 'No purchase at ' + d.d)
        }
        last = pose
        prior = hands
      })
    }
    const label = [hz, site, target, suitMm, kg].join(' / ')
    assert.equal(d.card, 'white', label)
    assert(peak <= 720 && fastest <= 4.5, label + ' wrist ' + peak + '°/s, ' + fastest + ' m/s')
    assert(line >= .008 && stop >= .06, label + ' line ' + line + ', stopper ' + stop)
  }
  assert(grips > 0)
  console.log({ hz, dives: fits.length, frames, grips, peak, fastest, line, stop })
}
