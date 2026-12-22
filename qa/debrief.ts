import assert from 'node:assert/strict'
import { diveMoment } from '../src/debrief.ts'
import { demo, timeline } from '../src/film.ts'
import { replayLead } from '../src/engine.ts'
import { legTimes, splitCard, splitClock } from '../src/pace.ts'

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
  { kit: { ...last.kit, beltKg: 4 } }, { code: 'FIM' }, { assist: false }, { target: 20 }]) {
  assert.deepEqual(diveMoment([attempt, { ...last, ...variant }], attempt), first)
}
assert.deepEqual(diveMoment([attempt, { ...last, kit: { ...last.kit, suit: 4 } }], attempt), rematch)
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
