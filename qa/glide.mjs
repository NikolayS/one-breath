import assert from 'node:assert/strict'
import { Dive, events } from '../docs/engine.js'
import { strokeControl } from '../docs/glide.js'
import { sites } from '../docs/world.js'
import { Film, timeline } from '../docs/film.js'

for (const hz of [5, 24, 30, 60, 120]) {
  for (const mode of ['Training', 'Competition']) {
    const dive = new Dive({ site: sites[1], code: 'CWT', target: 20, mode })
    const plan = strokeControl(dive)
    dive.start()
    plan.press(dive)
    const seconds = mode === 'Training' ? 3 : 5
    for (let i = 0; i < hz * seconds; i++) {
      assert.equal(dive.phase, 'count')
      plan.tick(dive, Math.min(dive.count, 1 / hz), false)
    }
    assert.equal(dive.phase, 'down')
    assert.equal(dive.count, 0)
    assert.equal(dive.t, 0)
    assert(plan.until > 0)
  }
}
console.log('PASS · Real-time countdown and queued stroke at 5–120 FPS')

function attempt(code, target, mode = 'Training', hz = 90, fail = false) {
  const site = sites[events[code].pool ? 4 : 1]
  const d = new Dive({ code, target, site, mode, assist: true })
  const plan = strokeControl(d),
    tape = new Film()
  d.start()
  for (let frame = 0; frame < 320 * hz && !d.finished; frame++) {
    if (d.phase === 'protocol') {
      d.signal(fail ? 1 : d.protocol)
      continue
    }
    if (d.fillDue) assert(d.chargeFill())
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    const press = d.pool
      ? d.v < 0.29
      : d.up
        ? d.d > 7.5 || d.v > -0.35
        : d.d < Math.min(15, 0.68 * target) || d.v < 0.32
    if (press && d.cycle >= plan.until) plan.press(d)
    plan.tick(d, 1 / hz, false)
    tape.take(d, d.cycle)
  }
  const coast = plan.result(d)
  assert.equal(d.card, fail ? 'red' : 'white', code + ' ' + target + ' ' + d.reason)
  assert.equal(coast.level, 3, code + ' ' + target + ' ' + coast.metres)
  assert.equal(coast.bonus, fail || mode !== 'Training' ? 0 : 45)
  assert(coast.start > 0 && coast.end <= d.t && coast.start < coast.end)
  assert(coast.metres <= (d.pool ? 50 : target))
  assert.deepEqual(
    d.events.filter((e) => e.startsWith('glide')),
    mode !== 'Training' ? [] : ['glide1', 'glide2', 'glide3'],
  )
  const movie = timeline({ code, site: site.id, target, mode, film: tape.frames, coast })
  const s = new Dive(d.opts)
  movie.sample(s, coast.start)
  const from = s.d
  movie.sample(s, coast.end)
  assert(Math.abs(Math.abs(from - s.d) - coast.metres) < 0.06, 'Incorrect highlight time')
}
for (const code of Object.keys(events)) {
  const d = new Dive({ code, target: 30 })
  if (code === 'VWT') {
    const plan = strokeControl(d)
    d.start()
    plan.press(d)
    assert(!plan.queued && !plan.until, 'A sled descent has no kick input')
    assert.equal(plan.result(d), undefined, 'No glide credits from a sled')
    continue
  }
  if (d.sled || d.sta || d.sprint) {
    assert.equal(strokeControl(d), null)
    continue
  }
  for (const target of d.pool ? [25, 75] : [10, 15, 20, 25, 30, 50]) {
    for (const fps of [30, 90, 120]) attempt(code, target, 'Training', fps)
  }
  attempt(code, d.pool ? 50 : 20, 'Competition')
  attempt(code, d.pool ? 50 : 20, 'Training', 90, true)
}
const d = new Dive({ code: 'DYN', site: sites[4], target: 100 })
const stroke = strokeControl(d)
d.start()
for (let i = 0; i < 450; i++) stroke.tick(d, 1 / 90, false)
assert.equal(stroke.best, 0, 'Free entry speed cannot earn marks')
stroke.press(d)
const at = d.cycle
for (let i = 0; i < 90; i++) stroke.tick(d, 1 / 90, false)
assert(d.drive > 0.9, 'A short tap must continue through the stroke')
for (let i = 0; i < 180; i++) stroke.tick(d, 1 / 90, false)
assert(d.drive < 0.07 && d.cycle - at > 1 && d.cycle - at < 1.5, 'A tap should lead into a glide')
assert(stroke.distance > 0)
stroke.press(d)
stroke.tick(d, 1 / 90, false)
assert.equal(stroke.distance, 0)
d.phase = 'wall'
stroke.tick(d, 1 / 90, false)
assert.equal(stroke.until, 0, 'A wall turn cancels pending effort')
console.log('PASS · stroke taps, 30/90/120 Hz glides, highlights, credits and event exclusions')

// Taps during the transition from a partially completed stroke to the
// parked pose must still deliver thrust, including with the hands low.
let restarts = 0
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF']) {
  const hz = 90
  for (let hold = 10; hold <= 18; hold += 0.25) {
    for (let gap = 130; gap <= 195; gap += 5) {
      const d = new Dive({ code, target: 35, site: sites[31], assist: true })
      const control = strokeControl(d)
      d.phase = 'down'
      d.v = 1.15
      control.press(d)
      for (let i = 0; i < Math.round((hold + gap / 100) * hz); i++) control.tick(d, 1 / hz, i < hold * hz)
      control.press(d)
      let peak = 0
      for (let i = 0; i < 3 * hz; i++) {
        control.tick(d, 1 / hz, i === 0)
        peak = Math.max(peak, d.drive)
      }
      assert(peak > 0.94, code + ' lost tap after ' + hold + 's + ' + gap / 100 + 's')
      restarts++
    }
  }
}
console.log('PASS · ' + restarts + ' queued single taps during freefall recovery')
