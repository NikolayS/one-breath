// Copy this directory to qa/hand-evidence in the game checkout.
// Run with Bun. First argument is a display rate or 0 for fixed ticks.
// Optional second argument is a key from gear.tsv, "edge" or "all".
import { Quaternion } from 'three'
import { cameraScene } from '../camera-scene.ts'
import { turnRig } from '../turn-rig.ts'
import { V } from '../../src/ocean.ts'
import { Dive, events, linePull } from '../../src/engine.ts'
import { EvenClock, tick } from '../../src/even-clock.ts'
import { strokeControl } from '../../src/glide.ts'
import * as immersion from '../../src/immersion.ts'
import { trainingProfile } from '../../src/training.ts'
import { fresh, loadout } from '../../src/equipment.ts'
import { sites } from '../../src/world.ts'

const hz = +Bun.argv[2] || 0, pick = Bun.argv[3] || 'edge'
const lines = (await Bun.file(import.meta.dir + '/gear.tsv').text()).trim().split('\n').slice(1)
const scene = cameraScene(0), rig = turnRig(scene, { right: /^RightHand/, left: /^LeftHand/ })
const centre = V()
const lineDraw = 'lineDraw' in immersion ? immersion.lineDraw as (d: Dive) => number : (d: Dive) => linePull(d.cycle)
for (const line of lines) {
  const [key, site, , goal, thickness, mass, edge] = line.split('\t')
  if (pick !== 'all' && pick !== key && !(pick === 'edge' && +edge)) continue
  const kit = fresh(), venue = sites[+site], target = +goal
  kit.tune = { ...kit.tune, suitMm: +thickness, saltKg: +mass, freshKg: +mass }
  const d = new Dive({ code: 'FIM', site: venue, target, assist: true, mode: 'Training',
    training: trainingProfile(), perks: loadout(kit, events.FIM, venue).perks })
  const control = strokeControl(d), clock = new EvenClock(), ball = V(0, .056 - target, 0)
  const stats = { key, frames: 0, high: 0, highMiss: 0, draw: 0, drawMiss: 0, selectedMiss: 0,
    lineMin: Infinity, stopperMin: Infinity, deep: 0, stop: 0, spin: 0, speed: 0, fast: 0, spinning: 0 }
  let acc = 0, previous: { hands: Quaternion[], wrists: ReturnType<typeof rig.draw>['wrists'] } | undefined
  if (hz) d.strokes = control
  d.start()
  if (hz) { scene.dive = d; scene.reset() }
  function picture(time: number) {
    const room = target - d.d
    if (room > 2) return
    const { wrists } = rig.draw(d, time)
    const hands = scene.player.arms.map(arm => arm.end.getWorldQuaternion(new Quaternion()))
    const gap = [Infinity, Infinity]
    let stopper = Infinity, spin = 0, speed = 0
    for (const i of [0, 1]) {
      if (previous) {
        spin = Math.max(spin, hands[i].angleTo(previous.hands[i]) * (hz || 90) * 180 / Math.PI)
        speed = Math.max(speed, wrists[i].distanceTo(previous.wrists[i]) * (hz || 90))
      }
      for (const point of rig.skinOf(i ? 'left' : 'right')) {
        gap[i] = Math.min(gap[i], point.distanceTo(scene.diveLine.sample(-point.y, centre)) * 1000)
        stopper = Math.min(stopper, point.distanceTo(ball) * 1000)
      }
    }
    previous = { hands, wrists }
    const nearest = Math.min(...gap), applied = d.drive * lineDraw(d)
    const arm = immersion.haul(d, d.cycle).plateGrip ? 1 : Math.floor(2 * d.cycle) % 2
    const high = linePull(d.cycle) > .75 && d.drive > .75 && room > .2 && room < 1.6
    stats.frames++
    stats.high += +high
    stats.highMiss += +(high && nearest > 25)
    stats.draw += +(applied > 0)
    stats.drawMiss += +(applied > 0 && nearest > 25)
    stats.selectedMiss += +(applied > 0 && gap[arm] > 25)
    stats.lineMin = Math.min(stats.lineMin, nearest)
    stats.stopperMin = Math.min(stats.stopperMin, stopper)
    stats.spin = Math.max(stats.spin, spin)
    stats.speed = Math.max(stats.speed, speed)
    stats.spinning += +(spin > 720)
    stats.fast += +(speed > 4.5)
    stats.deep += +(nearest < 8)
    stats.stop += +(stopper < 60)
    if (Bun.env.TRACE && (spin > 720 || speed > 4.5 || nearest < 8 || stopper < 60 || applied > 0 && gap[arm] > 25))
      console.error([key, d.t, room, d.cycle, applied, arm, ...gap, stopper, speed, spin].join('\t'))
  }
  for (let n = 0; n < 210 * (hz || 90) && !d.finished; n++) {
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate' && d.atPlateTime > .22) d.turn()
    if (d.phase === 'protocol') { d.signal(d.protocol); continue }
    if (!hz) control.tick(d, tick, true)
    else {
      if (d.phase === 'count') { control.tick(d, Math.min(d.count, 1 / hz), true); acc = 0 }
      else acc += 1 / hz
      while (acc >= tick && !d.finished) {
        const phase = d.phase
        clock.note(d)
        d.playRate = 1
        control.tick(d, tick, true)
        acc -= tick
        if ((d as Dive).phase === 'protocol' && phase !== d.phase) acc = 0
      }
    }
    if (d.phase !== 'down' || d.t < 2.1 || target - d.d > 2.04) continue
    if (hz) clock.draw(d, acc, () => picture((n + 1) / hz))
    else picture(d.t)
  }
  console.log(JSON.stringify({ ...stats, card: d.card }))
}
