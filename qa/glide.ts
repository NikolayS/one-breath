import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { sites } from '../src/world.ts'
import { Film, timeline } from '../src/film.ts'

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

// Steady taps while cruising. A swimmer who taps a little before the stroke
// has run out gets the next one, so a faster rhythm does not slow the diver.
{
  const cruise = (code, every, shift) => {
    const pool = code === 'DNF', [from, to] = pool ? [5, 46] : [5, 14]
    const d = new Dive({ code, target: pool ? 75 : 30, site: sites[pool ? 4 : 1], assist: true })
    const control = strokeControl(d)
    d.start()
    for (let i = 0, next = 3 + shift, off = 0, began = 0; i < 60 * 150; i++) {
      const t = i / 60, at = pool ? d.progress : d.d
      if (!began && at >= from) began = t
      if (at >= to) return (to - from) / (t - began)
      if (t >= next) { control.press(d); off = t + .1; next += every }
      control.tick(d, 1 / 60, t < off)
    }
    assert.fail(code + ' never got there')
  }
  for (const code of ['DNF', 'CNF', 'FIM']) {
    // Where in the stroke the first tap falls is chance, so take a few.
    const speeds = [1, 1.5, 1.75, 2, 2.25, 2.5].map(every => [0, 1, 2, 3].reduce((sum, k) => sum + cruise(code, every, every * k / 4) / 4, 0))
    speeds.forEach((v, i) => assert(v > .95 * Math.max(...speeds.slice(i)), code + ' · a faster rhythm is slower: ' + speeds.map(v => v.toFixed(3))))
  }
}
console.log('PASS · A faster rhythm of taps never slows the diver')

// One early tap is kept, for the last 0.7 s of a stroke, and only for that leg.
{
  const hz = 60, tap = .1
  // Swim to a quiet moment, then tap once.
  const started = (code, quiet = (d) => d.t > 6 && d.d > 4) => {
    const pool = code[0] === 'D'
    const d: any = new Dive({ code, target: pool ? 75 : 50, site: sites[pool ? 4 : 31], assist: true })
    const control = strokeControl(d)
    d.start()
    for (let i = 0; i < 90 * hz && !(quiet(d) && d.settled); i++) {
      // Leave the stroke out once the moment is near.
      if (!quiet(d) && d.phase !== 'count' && d.cycle >= control.until && Math.abs(d.v) < .8) control.press(d)
      control.tick(d, 1 / hz, false)
    }
    assert(d.settled && quiet(d), code + ' never came to rest')
    return { d, control }
  }
  const run = ({ d, control }, seconds, each?) => {
    for (let i = 0; i < Math.round(seconds * hz); i++) { control.tick(d, 1 / hz, i < tap * hz); each?.() }
  }
  const length = (code, quiet?) => {
    const s = started(code, quiet)
    s.control.press(s.d)
    let n = 0
    for (; s.d.cycle < s.control.until; n++) s.control.tick(s.d, 1 / hz, n < tap * hz)
    return n / hz
  }
  for (const code of ['DNF', 'CNF', 'FIM']) {
    const one = code === 'FIM' ? .5 : 1, stroke = length(code)
    assert(stroke > .9, code + ' ' + stroke)
    // Seconds before the end of the first stroke, and strokes in all.
    for (const [taps, strokes] of [[[], 1], [[stroke - .15], 1], [[.85], 1], [[.6], 2], [[.1], 2], [[.6, .4, .2], 2]] as const) {
      const s = started(code), from = s.d.cycle
      s.control.press(s.d)
      let left = stroke
      for (const before of taps) { run(s, left - before); s.control.press(s.d); left = before }
      run(s, 9)
      assert(Math.abs(s.d.cycle - from - strokes * one) < .02,
        code + ' · taps ' + taps + ' s before the end gave ' + ((s.d.cycle - from) / one).toFixed(2) + ' strokes')
    }
    // It belongs to this leg. A turn, a wall, a slipped line or the last
    // warning in between, and it is gone.
    const late = () => {
      const s = started(code)
      s.control.press(s.d)
      run(s, stroke - .3)
      s.control.press(s.d)
      assert(s.control.tapped != null)
      return s
    }
    const warned = late()
    warned.d.watchReserve = () => { warned.d.returnCue = 2 }
    run(warned, 1 / hz)
    assert.equal(warned.control.tapped, null, code + ' · the last warning')
    const turned = late()
    if (turned.d.pool) turned.d.phase = 'wall'
    else turned.d.turn()
    run(turned, 1 / hz)
    if (turned.d.pool) turned.d.phase = 'swim'
    const at = turned.control.until
    run(turned, .6)
    assert(turned.control.until <= (turned.d.pool ? 0 : at), code + ' · a stroke came through the turn')
    if (!turned.d.pool) {
      // Nor does it wait for the way up.
      while (turned.d.phase === 'down') run(turned, 1 / hz)
      run(turned, 1 / hz)
      assert(turned.d.up && !turned.control.until && turned.control.tapped == null && !turned.control.queued, code + ' · on the way up')
    }
  }
  const slipped = started('FIM')
  slipped.control.press(slipped.d)
  run(slipped, .8)
  slipped.control.press(slipped.d)
  Object.defineProperty(slipped.d, 'lineReleased', { value: true })
  run(slipped, 1 / hz)
  assert(!slipped.control.until && slipped.control.tapped == null, 'The line is out of reach')

  // Hands at the hips in freefall. Short taps stay short kicks, however close
  // they come: the arms never leave for the front.
  const fall = (d) => d.freefall >= .99 && d.v > .5 && d.d < 34
  const kick = length('CNF', fall)
  for (const before of [.6, .35, .1, .03]) {
    const s = started('CNF', fall), from = s.d.cycle
    s.control.press(s.d)
    run(s, kick - before)
    s.control.press(s.d)
    let folded = 1, kicks = 0, was = s.d.trimKick
    run(s, 4, () => { folded = Math.min(folded, s.d.freefall); if (s.d.trimKick && !was) kicks++; was = s.d.trimKick })
    assert(folded > .94, 'CNF · a tap ' + before + ' s early brought the arms forward: ' + folded)
    assert.equal(kicks, 1, 'CNF · one more short kick')
    assert(Math.abs(s.d.cycle - from - 2) < .02, 'CNF · ' + (s.d.cycle - from))
  }
  // Fins are as they were: two kicks in a row would reach forward. An early
  // second tap leaves the very same swim as none.
  for (const code of ['CWT', 'CWTB', 'DYN', 'DYNB']) {
    const [once, twice] = [false, true].map(again => {
      const s = started(code)
      s.control.press(s.d)
      const end = s.control.until
      while (s.d.cycle < end - .1) run(s, 1 / hz)
      if (again) s.control.press(s.d)
      run(s, 3)
      return [s.d.cycle, s.d.d, s.d.freefall, s.d.energy]
    })
    assert.deepEqual(twice, once, code)
  }
}
console.log('PASS · One early tap waits for the end of the stroke, never through a turn')
