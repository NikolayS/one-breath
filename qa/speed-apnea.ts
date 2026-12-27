import assert from 'node:assert/strict'
import { Dive, raceClock } from '../src/engine.ts'
import { Film, timeline, inspect } from '../src/film.ts'
import { raceLengths, raceCard } from '../src/speed-apnea.ts'
import { eliteProfile, trainingProfile } from '../src/training.ts'
import { sites } from '../src/world.ts'
import { competitionPace, calibrationTimes, comparisonTimes, fieldTimes, paceLibrary } from '../src/competition-times.ts'
import { play } from './attempt.ts'

const all = [...calibrationTimes, ...comparisonTimes, ...fieldTimes]
const library = paceLibrary()
assert.equal(all.length, 66)
assert.equal(new Set(all.map(r => r.code)).size, 14)
for (const r of fieldTimes) {
  assert(library.includes(r.athlete) && library.includes(r.source))
  const card = competitionPace({ code:r.code, result:r.metres, time:r.seconds, card:'white' })
  assert(card.includes(r.athlete))
  if (r.code.includes('×')) assert(card.includes(raceClock(r.seconds)))
}
function log(d: Dive) {
  return {
    code:d.code, target:d.target, result:d.progress, time:+d.t.toFixed(2), card:d.card,
    splits:d.splits, touches:d.raceEffort?.touches
  }
}
const kit = { poolMm:1, poolBeltKg:.5, neckKg:4, flex:1 }
const fastest = [30.74, 79.54, 205.10, 577.61]
for (const [i, n] of [2, 4, 8, 16].entries()) {
  const target = n * 50, code = n + '×50'
  const runs = [30, 90, 120].map(hz => play(code, target, { hz, rest:65 }))
  const d = runs[1]
  assert(runs.every(x => x.card === 'white' && Math.abs(x.t - d.t) < 1))
  const saved = log(d)
  const rows = raceLengths(saved)
  assert.equal(rows.length, n)
  assert(rows[n - 1].swim > rows[0].swim)
  assert(Math.abs(rows.reduce((t, row) => t + row.swim + row.wait, 0) - saved.time) < .001)
  assert.equal(rows.at(-1).wait, 0)
  assert.equal(raceCard({ ...saved, touches: undefined }), '')
  assert.equal(raceCard({ ...saved, touches: saved.splits.map(t => t + 1) }), '')
  assert(raceCard(saved).includes('Race splits'))
  const short = play(code, target, { rest:32, tune:kit })
  const longer = play(code, target, { rest:95, tune:kit })
  assert.equal(short.card, 'white')
  assert.equal(longer.card, 'white')
  assert(short.energy < longer.energy && short.t < longer.t)
  assert(Math.abs(short.t / fastest[i] - 1) < .085, code + ' specialist time ' + short.t)
  if (n === 2) {
    assert.equal(rows[0].wait, 0)
    assert.equal(d.wallCredit, 0)
  }
  console.log(code, 'reference', d.t.toFixed(2), 'tuned', short.t.toFixed(2), longer.t.toFixed(2))
}

function start(n: number, system = 'CMAS', mode = 'Competition', beginner = false) {
  const code = n + '×50'
  const d = new Dive({ code, target: n * 50, site:sites[4], system, mode,
    training: beginner ? trainingProfile() : eliteProfile(code) })
  d.start()
  d.tick(d.count, true)
  return d
}
for (const [n, limit] of [[2,120], [4,300], [8,600]]) {
  const d = start(n), film = new Film()
  assert.equal(d.raceLimit, limit)
  while (!d.finished && d.t < limit + 1) {
    if (d.recover && d.energy >= 90) d.turn()
    d.tick(1/90, true)
    assert.notEqual(d.phase, 'protocol')
    film.take(d, d.cycle)
  }
  assert.equal(d.card,'white')
  assert.equal(d.protocol,0)
  assert.equal(film.frames.at(-1)[0], Math.round(d.t * 1000))
  const l = { ...log(d), site:4, system:'CMAS', film:film.frames, trace:d.trace }
  const replay = timeline(l)
  assert(replay.hasSurface && replay.end - replay.finish < 1)
  const sample = start(n)
  replay.sample(sample, replay.end)
  assert(!sample.protocol && sample.signalAt == null)
  const push = d.splits[0], contact = d.raceEffort.touches[0]
  inspect(sample, film.frames, push + .7)
  assert(Math.abs(sample.wallTouch - contact) < .01)
  const slow = start(n, 'CMAS', 'Competition', true)
  while (!slow.recover && !slow.finished) slow.tick(1/90, true)
  assert(slow.recover && slow.energy > 0)
  while (!slow.finished && slow.t <= limit) slow.tick(.07, false)
  assert(Math.abs(slow.t - limit) < .001 && slow.card === 'red' && slow.points === 0 && !slow.blackout)
  assert.match(slow.reason, /Late Finish/)
  console.log(n, 'lengths · pad finish', d.t.toFixed(2), 'late', slow.t.toFixed(2))
}
const early = start(2)
early.tick(.2,true)
early.turn()
assert.equal(early.card, 'red')
assert.equal(early.points, 0)
for (const sample of [start(2,'AIDA'), start(4,'CMAS','Training'), start(16)]) {
  assert(!sample.raceLimit)
  sample.turn()
  assert.equal(sample.phase,'protocol')
}
