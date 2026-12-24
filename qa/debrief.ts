import assert from 'node:assert/strict'
import { diveMoment } from '../src/debrief.ts'
import { ascentDemo, demo, timeline } from '../src/film.ts'
import { replayLead } from '../src/engine.ts'
import { legTimes, legStart, paceAt, previousDive, splitCard, splitClock, splitTime } from '../src/pace.ts'

const attempt = { code: 'CWTB', card: 'white', site: 0, time: 20, mode: 'Training', target: 10,
  assist: true, system: 'AIDA', film: [[0]], kit: { suitMm: 3, finModel: 2, beltKg: 3 },
  entryReserve: 90, legs: { ms: [10630, 120, 9250], spent: [387, 5, 208] } }
const last = { ...attempt, entryReserve: 100, legs: { ...attempt.legs, spent: [380, 5, 283] } }
for (const [ms, text, seconds] of [[21990, '0:22.0', '22.0'], [59950, '1:00.0', '60.0'],
  [59949, '0:59.9', '59.9'], [128530, '2:08.5', '128.5']] as const) {
  const log = { ...attempt, time: ms / 1000, legs: { ...attempt.legs, ms: [10630, 120, ms - 10750] } }
  assert.equal(splitClock(log), text)
  assert(splitCard([log], log, '').includes('<b>' + seconds + ' s</b>'))
}
assert.equal(splitClock({ code: 'FIM' }), null)
const rematch = diveMoment([attempt, last], attempt)
assert.match(rematch.title, /6.8 fewer points/)
assert.match(rematch.note, /ascent used 7.5 fewer/)
assert(Math.abs(rematch.at - 10.35) < .01)
assert.match(diveMoment([last, attempt], last).title, /6.8 more/)
assert.match(diveMoment([attempt, attempt], attempt).title, /Same reserve cost/)
assert.equal(diveMoment([last], { ...attempt, film: [] }), undefined)
const first = diveMoment([attempt], attempt)
assert.match(first.title, /60.0 reserve points/)
for (const variant of [{ mode: 'Competition' }, { system: 'CMAS' }, { card: 'red' }, { site: 2 },
  { kit: { ...last.kit, beltKg: 4 } }, { code: 'FIM' }, { assist: false }, { target: 20 },
  { weather: { water: 24 } }, { kit: { ...last.kit, clip: 1234 } }]) {
  assert.deepEqual(diveMoment([attempt, { ...last, ...variant }], attempt), first)
}
assert.deepEqual(diveMoment([attempt, { ...last, kit: { ...last.kit, suit: 4, pace: .1 } }], attempt), rematch)

// Straight 1 m/s legs. The comparison swims lose an extra two points
// between the ninth and fourteenth metre of travel, or during the turn.
function recording(extra: 'down' | 'up' | 'plate' | 'none', entryReserve = 100) {
  const film = Array.from({ length: 42 }, (_, t) => {
    const phase = t < 20 ? 0 : t === 20 ? 1 : t < 41 ? 2 : 6
    const distance = t <= 20 ? t : 41 - t
    const over = extra === 'none' ? 0 : extra === 'plate' ? (t > 20 ? 20 : 0)
      : 4 * Math.max(0, Math.min(5, t - (extra === 'up' ? 30 : 9)))
    return [t * 1000, distance * 100, 0, entryReserve * 10 - t * 10 - over, 0, 0, phase, 0, 0, 2100, +(t >= 21)]
  })
  return { ...attempt, film, entryReserve, time: 41, target: 20, legs: undefined }
}
const current = recording('none', 84)
const down = recording('down')
const up = recording('up')
const plate = recording('plate')
const compare = (a, b) => diveMoment([last, a, failBetween, b], a)
const failBetween = { ...current, card: 'yellow' }
const match = compare(current, down)
assert.equal(match.pair.index, 3)
assert.equal(match.at, 7.75)
assert.equal(match.pair.label, 'Descent · 9 → 14 m')
assert.deepEqual(match.pair.current, { at: 7.75, end: 14, seconds: 5, points: 5 })
assert.equal(match.pair.previous.points, 7)
const loss = compare(up, current)
assert.equal(loss.pair.label, 'Ascent · 11 → 6 m')
assert.equal(loss.pair.previous.at, 28.75)
assert.equal(loss.pair.current.points, 7)
assert.match(loss.title, /2.0 more points/)
assert.deepEqual(compare(current, plate).pair.previous, { at: 18.3, end: 21, seconds: 1, points: 3 })
assert.equal(compare(current, { ...down, film: undefined, legs: legTimes(down) }).pair, undefined)
// Dropping alternate frames still recovers the same metre crossings.
const sparse = { ...current, film: current.film.filter(row => row[6] !== 0 || row[0] % 2000 === 0) }
assert.deepEqual(compare(sparse, down), match)
// A slip back from the ninth metre must stay in the measured interval.
const stall = recording('down')
for (const row of stall.film.slice(10)) {
  row[0] += 2000
  row[9] += 200
}
stall.film.splice(10, 0, [10000, 850, 0, 910, 0, 0, 0], [11000, 900, 0, 910, 0, 0, 0])
assert.deepEqual(compare(current, stall).pair.previous, { at: 7.75, end: 16, seconds: 7, points: 7 })
const small = { ...current, legs: { ...legTimes(current), spent: [203, 10, 200] } }
const cueFor = (start: number) => compare({ ...current, coast: { metres: 2, start } }, small)
assert.match(cueFor(35).note, /descent used 0.3 fewer/)
assert.equal(cueFor(35).at, 0)
assert.equal(cueFor(10).at, 8.75)
const fail = { ...attempt, card: 'red', fillStop: 'missed', film: [Array(18).fill(0)] }
fail.film[0][0] = 18000
fail.film[0][1] = 2930
fail.film[0][17] = 1
assert.equal(diveMoment([fail], fail).at, 14)
assert.match(diveMoment([fail], fail).title, /29.3/)
assert.match(diveMoment([], { ...fail, blackout: true }).title, /intervention/)
assert.match(diveMoment([], { ...fail, fillStop: undefined, surface: {} }).title, /surface/)
assert.match(diveMoment([], { ...attempt, card: 'yellow', film: [[5000, 429, 0, 0, 0, 0, 2]] }).title, /4.3/)
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF']) {
  const film = demo(code, 2, 10).film
  const legs = legTimes({ code, film })
  const d = { ...attempt, code, site: 2, film, legs }
  const moment = diveMoment([d], d)
  for (const opts of [{ mode: 'Training' }, { mode: 'Competition' }, { mode: 'Training', snorkel: 1 }]) {
    const log = { ...d, ...opts }
    assert.equal(moment.at + replayLead(log), moment.at - timeline(log).start)
  }
  assert(moment.at > 0 && moment.at < legs.ms[0] / 1000)
  assert.equal(diveMoment([], { ...d, coast: { metres: 2.3, start: 3 } }).at, 1.75)
}
console.log('Dive review · four disciplines, reserve deltas, gear changes, incomplete dives and replay cues')

const dynamic = (code: string, target: number, hold: number) => ({
  ...ascentDemo({ code, target, hold, site: 4, system: 'AIDA' }), mode: 'Training', card: 'white',
})
for (const code of ['DYN', 'DYNB', 'DNF']) {
  for (const distance of [25, 50, 75, 125, 200]) {
    const swim = dynamic(code, distance, .15)
    const frames = swim.film
    const legs = legTimes(swim)
    const walls = frames.filter((r, i) => r[6] === 4 && frames[i-1]?.[6] !== 4)
    assert.equal(legs.ms.length, Math.ceil(distance / 50))
    assert.equal(legs.wait.length, walls.length + 1)
    assert.equal(legs.spent.reduce((a,b) => a + b), 1000 - frames.at(-1)[3])
    assert.equal(splitTime(legs, legs.ms.length), frames.at(-1)[0] / 1000)
    for (const [i, row] of walls.entries()) {
      const contact = row[0] / 1000
      assert.equal(legStart(legs, i + 1), contact - 1.5)
      assert(Math.abs(legs.wait[i + 1] - 150) < 18)
      assert.deepEqual(paceAt(swim, contact + .05), {depth: (i + 1) * 50, label: 'Wall'})
    }
    assert.deepEqual(paceAt(swim, swim.time + 1), {depth: distance, label: 'Finished'})
    const saved = { ...swim, film: undefined, legs }
    assert.deepEqual(legTimes(saved), legs)
    assert.equal(previousDive([saved, swim], swim, -1, true), swim)
    assert.doesNotMatch(splitCard([saved], saved, ''), /legReplay/)
    assert.equal(splitCard([swim], swim, '').match(/legReplay/g).length, legs.ms.length)
    assert.equal(legTimes({ ...swim, target: distance + 25 }), null)
    assert.equal(legTimes({ ...swim, film: frames.slice(0,-1) }), null)
  }
  const fast = dynamic(code, 125, .15), slow = dynamic(code, 125, 3.35)
  const pair = diveMoment([fast, slow], fast)
  assert.match(pair.note, /0\.1\d s after touching the wall, compared with 3\.3\d s/)
  assert.equal(pair.pair.label, pair.length === 1 ? '50–100 m' : '100–125 m')
  assert.equal(pair.pair.previous.at, legStart(legTimes(slow), pair.length))
  assert.equal(pair.pair.current.end, splitTime(legTimes(fast), pair.length + 1))
  assert.equal(diveMoment([fast, { ...slow, kit: { ...slow.kit, neckKg: 7 } }], fast).pair, undefined)
  assert.equal(diveMoment([fast, { ...slow, film: undefined, legs: legTimes(slow) }], fast).pair, undefined)
  assert.equal(previousDive([{ ...slow, card: 'red' }], fast), null)
  const same = diveMoment([fast, fast], fast)
  assert.match(same.note, /same time and used the same reserve/)
}
// No stationary frame between reaching the wall and tapping Turn.
const instant = { code: 'DYN', target: 75, entryReserve: 88, film: [
  [39000, 4900, 120, 740, 0, 0, 3, 0],
  [40010, 5000, 0, 730, 0, 0, 3, 1, 0, 4000, 0, 0, 0, 0, 0, 0, 0, 0, 40000],
  [61000, 7500, 0, 660, 0, 0, 6, 1],
] }
assert.deepEqual(legTimes(instant), { ms: [40000, 21000], spent: [150,70], wait: [null, 0] })
for (const code of ['STA', '2×50', '8×50']) assert.equal(legTimes({ ...instant, code }), null)
console.log('Pool review · three disciplines, partial lengths, wall waits, replays and compressed logs')
