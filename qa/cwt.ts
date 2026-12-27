import assert from 'node:assert/strict'
import { eliteProfile } from '../src/training.ts'
import { cameraScene } from './camera-scene.ts'
import { Dive, turnAge, distanceText } from '../src/engine.ts'
import { Film, inspect } from '../src/film.ts'
import { strokeControl } from '../src/glide.ts'
import { sites } from '../src/world.ts'

const rates = [30, 60, 90, 120]
const setup = { code: 'CWT', target: 60, site: sites[0], assist: true }
let samples = 0, turns = 0, peak = 0
// A tap can keep a stroke powered after release. Exercise the real button
// path, including overlapping taps and two separately completed strokes.
const corrections: [string, number, number?][] = [
  ['CWT', 0], ['CWT', 4],
  ['CWTB', .12], ['CWTB', .12, .36], ['CWTB', .12, 1.4], ['CWTB', .78, 1.4], ['CWTB', 4],
]
for (const hz of rates) for (const [code, duration, repeat] of corrections) {
  const config = { ...setup, code }
  const held = duration === 4, bifins = code === 'CWTB'
  const secondPress = repeat ? Math.round(repeat * hz) : Infinity
  const scene = cameraScene(0)
  const d = scene.dive = new Dive(config)
  Object.assign(d, { t: 21, d: 22, best: 22, v: .85, phase: 'down', freefall: 1,
    equalized: Math.log(d.pressureAt(22)) })
  const c = strokeControl(d), film = new Film()
  let split = 0
  const check = (second) => {
    scene.time = second
    scene.render(0)
    for (const arm of scene.player.arms) {
      if (!held || second < 21 + (bifins ? d.e.period : .9))
        assert(arm.c.y < .05, code + ' correction raised a wrist')
      if (held && second > 21 + (bifins ? 3.12 : 2.6))
        assert(arm.c.y > .95, code + ' sustained swim never streamlined')
    }
    samples++
  }
  for (let frame = 0; frame < (repeat ? 5 : 4) * hz; frame++) {
    if (frame === 0 || frame === secondPress) c.press(d)
    const before = d.freefall
    const age = frame < secondPress ? frame : frame - secondPress
    c.tick(d, 1 / hz, age < duration * hz)
    if (frame + 1 === Math.round(.2 * hz)) assert(d.drive > .53, 'Kick waited for arms')
    if (frame + 1 === Math.round(.68 * hz)) assert(d.drive > .9 && d.v > 1.1)
    assert(Math.abs(d.freefall - before) * hz < .75, 'Hand recovery jumped')
    check(d.t)
    const [left, right] = scene.player.legs
    split = Math.max(split, Math.abs(left.c.z - right.c.z))
    film.take(d, d.cycle)
  }
  if (bifins) assert(split > .4, 'Bifin ankles never separated')
  if (!held) assert.equal(d.cycle, repeat > 1 ? 2 : 1)
  const copy = scene.dive = new Dive(config)
  for (let i = 39; i >= 1; i--) {
    inspect(copy, film.frames, 21 + i / 10)
    check(copy.t)
  }
}

// Two longer pulses can coast past the two-cycle boundary. Only crossing
// it under power should bring the arms back up.
for (const hz of rates) for (const train of [false, true]) {
  const d = new Dive({ ...setup, code: 'CWTB' })
  Object.assign(d, { t: 21, d: 22, best: 22, v: .85, phase: 'down', freefall: 1,
    equalized: Math.log(d.pressureAt(22)) })
  const c = strokeControl(d)
  const interval = Math.round(hz * (train ? 1.35 : 2))
  const framesDown = Math.round(hz * (train ? .13 : 1.35))
  let lowest = 1
  for (let i = 0; i < 6 * hz; i++) {
    const pressing = i < interval * (train ? 4 : 2)
    if (pressing && i % interval === 0) c.press(d)
    c.tick(d, 1 / hz, pressing && i % interval < framesDown)
    lowest = Math.min(lowest, d.freefall)
  }
  if (train) assert(lowest < .2, 'Repeated strokes never returned to streamline')
  else assert.equal(lowest, 1, 'Fin inertia after a second kick moved the hands')
}

// Queue only once, including high-refresh frames in the braking envelope.
// A tag must require contact, with no automatic thrust before the grip.
for (const code of ['CWT', 'CWTB']) for (const hz of rates)
  for (const target of [10, 15, 20, 25, 30, 40, 55, 70, 90]) {
    const d = new Dive({ code, target, site: sites[1], assist: true,
      training: eliteProfile(code) })
    const control = strokeControl(d)
    d.start()
    let queued = false, touched = false
    const label = [code, hz, target].join('/')
    for (let i = 0; i < 180 * hz && !d.finished; i++) {
      if (d.fillDue) assert(d.chargeFill())
      if (!queued && d.canQueueTag) {
        queued = true
        d.requestTurn()
        assert(!d.tag && d.tagQueued && d.d < target, label)
      }
      const speed = d.v
      control.tick(d, 1 / hz, true)
      if (queued) peak = Math.max(peak, Math.abs(speed - d.v))
      if (d.phase === 'plate') {
        assert(d.d === target && d.v === 0 && !d.tag, label)
        touched = true
      }
      if (queued && !d.up) assert(d.tagQueued, label + ' lost its queued turn')
      if (d.up && turnAge(d) >= .5) break
    }
    assert(touched && queued && d.up && d.tag && d.v < -.32 / d.turnPace, label)
    assert(d.atPlateTime >= .11 && d.atPlateTime < .16, label)
    turns++
  }
assert(peak < .15, 'Speed discontinuity at the plate ' + peak)
const blocked = new Dive({ ...setup, assist: false })
Object.assign(blocked, { t: 40, phase: 'down', d: 59.8, v: .5, fillTime: 26, mouthfill: .000001,
  fillPeak: Math.log(blocked.pressureAt(59.8)), equalized: Math.log(blocked.pressureAt(59.8)) })
blocked.requestTurn()
assert(blocked.tagQueued)
blocked.tick(1 / 60, true)
assert(blocked.eqLocked && !blocked.tag && !blocked.tagQueued && blocked.phase === 'down')
console.log(samples, 'freefall poses and reverse seeks ·', turns, 'queued turns · maximum speed step', peak.toFixed(3))

// A second thumb acting on the first target reading must find the plate.
// A deliberate early turn before it stays short, even while braking.
let reads = 0
for (const hz of rates) for (const code of ['CWT', 'CWTB', 'FIM', 'CNF']) {
  for (const target of [10, 25, 45]) for (const early of [false, true]) {
    const d = new Dive({ ...setup, code, target, training: eliteProfile(code), mode: 'Training' })
    d.start()
    let requested = false, close = false
    for (let i = 0; i < 150 * hz && !d.finished; i++) {
      if (d.fillDue) d.chargeFill()
      const value = Number(distanceText(d))
      if (d.phase === 'down' && d.d > target - .05) {
        close = true
        assert(value < target)
        if (early && !requested) {
          d.turn()
          requested = true
        }
      }
      if (early && requested) assert(value < target && !d.tag)
      if (!early && !requested && value === target) {
        assert(d.phase === 'plate')
        d.requestTurn()
        requested = true
      }
      if (d.up && turnAge(d) > .7) break
      d.tick(1 / hz, true)
    }
    assert(close && requested && d.up && !!d.tag === !early, [hz, code, target, early, d.phase, d.d].join(' '))
    reads++
  }
}
console.log(reads, 'plate readings and intentional early turns')
