import assert from 'node:assert/strict'
import { cameraScene } from './camera-scene.mjs'
import { Dive } from '../docs/engine.js'
import { Film, inspect } from '../docs/film.js'
import { strokeControl } from '../docs/glide.js'
import { sites } from '../docs/world.js'

const rates = [30, 60, 90, 120]
const setup = { code: 'CWT', target: 60, site: sites[0], assist: true }
let samples = 0, turns = 0, peak = 0
for (const hz of rates) for (const held of [false, true]) {
  const scene = cameraScene(0)
  const d = scene.dive = new Dive(setup)
  Object.assign(d, { t: 21, d: 22, best: 22, v: .85, phase: 'down', freefall: 1,
    equalized: Math.log(d.pressureAt(22)) })
  const c = strokeControl(d), film = new Film()
  const check = (second) => {
    scene.time = second
    scene.render(0)
    for (const arm of scene.player.arms) {
      if (!held || second < 21.9) assert(arm.c.y < .05, 'One corrective kick raised a wrist')
      if (held && second > 23.6) assert(arm.c.y > .95, 'Sustained swim never streamlined')
    }
    samples++
  }
  c.press(d)
  for (let frame = 1; frame <= 4 * hz; frame++) {
    const before = d.freefall
    c.tick(d, 1 / hz, held)
    if (frame === Math.round(.68 * hz)) assert(d.drive > .9 && d.v > 1.1)
    assert(Math.abs(d.freefall - before) * hz < .75, 'Hand recovery jumped')
    check(d.t)
    film.take(d, d.cycle)
  }
  if (!held) assert.equal(d.cycle, 1)
  const copy = scene.dive = new Dive(setup)
  for (let i = 39; i >= 1; i--) {
    inspect(copy, film.frames, 21 + i / 10)
    check(copy.t)
  }
}

// Queue only once, including high-refresh frames in the braking envelope.
// A tag must require contact, with no automatic thrust before the grip.
for (const code of ['CWT', 'CWTB']) for (const hz of rates)
  for (const target of [10, 15, 20, 25, 30, 40, 55, 70, 90]) {
    const d = new Dive({ code, target, site: sites[1], assist: true,
      training: { xp: 1100, practice: { [code]: 300 } } })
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
      if (d.up && d.t - d.turnAt >= .5) break
    }
    assert(touched && queued && d.up && d.tag && d.v < -.32, label)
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
