import assert from 'node:assert/strict'
import { competitionPace, paceLibrary, calibrationTimes, comparisonTimes } from '../src/competition-times.ts'
import { events } from '../src/engine.ts'
import { eliteProfile, fitness, trainingRules } from '../src/training.ts'
import { play, tuned } from './attempt.ts'

// One input pattern per discipline. No per-athlete tuning, target times
// or gear changes based on the observation. At a shared distance the
// simulation must produce the same time for both published performances.
const library = paceLibrary()
function checkTimes(performances: typeof calibrationTimes) {
  const errors = new Map<string, number[]>()
  for (const { code, metres, seconds, source, athlete } of performances) {
    const d = play(code, metres, events[code].pool ? { pace: .60 } : tuned[code])
    assert.equal(d.card, 'white', code + ' ' + metres)
    assert.equal(d.target, metres)
    assert(Math.abs(d.progress - metres) < .01)
    const error = Math.abs(d.t - seconds) / seconds
    if (!errors.has(code)) errors.set(code, [])
    errors.get(code).push(error)
    console.log(code, metres, athlete, 'game', d.t.toFixed(1), 'published', seconds, 's')
    assert(library.includes(source) && library.includes(athlete))
    assert(competitionPace({ code, card: 'white', result: metres, time: d.t }).includes(athlete))
  }
  return errors
}
const errors = checkTimes(calibrationTimes)
// These are regression tolerances for a small convenience sample.
// Keep slow performances in the comparison, including the 284 m tie.
for (const [code, list] of errors) {
  const mean = list.reduce((a, b) => a + b) / list.length
  assert(list.length >= 2 && mean < .12 && Math.max(...list) < .28, code + ' pace drift ' + mean)
}
const all = [...errors.values()].flat()
const average = all.reduce((a, b) => a + b) / all.length
console.log(all.length, 'performances · mean absolute time error', (average * 100).toFixed(2) + '%')
assert(errors.size >= 6 && all.length >= 16 && average < .08)
const independent = [...checkTimes(comparisonTimes).values()].flat()
const mean = independent.reduce((a, b) => a + b) / independent.length
assert(independent.length >= 6 && mean < .1 && Math.max(...independent) < .24)
console.log(independent.length, 'additional performances · mean absolute time error', (mean * 100).toFixed(2) + '%')
const log = { code: 'CWT', result: 130, time: 217, card: 'white' }
assert(competitionPace(log).includes('1.20 m/s'))
assert(!competitionPace(log).includes('Arnaud Jerald'))
for (const change of [{ time: NaN }, { result: 10 }, { code: 'STA' }, { card: 'red' }])
  assert.equal(competitionPace({ ...log, ...change }), '')
const tie = competitionPace({ ...log, code: 'DYN', result: 284, time: 284 })
assert(tie.includes('1.00 m/s') && tie.includes('Mirela') && tie.includes('Julia') && !tie.includes('Mateusz'))

for (const hz of [30, 90, 120]) {
  const pace = play('CWT', 130, { ...tuned.CWT, hz })
  const coast = play('CWT', 130, { ...tuned.CWT, hz, bursts: [1.3, 1.4] })
  const drive = play('CWT', 130, { tune: tuned.CWT.tune, hz })
  assert(pace.meanReturnEffort > .30 && pace.meanReturnEffort < .55)
  assert(coast.meanReturnEffort < pace.meanReturnEffort && drive.meanReturnEffort > pace.meanReturnEffort)
  assert(coast.strokeCost < pace.strokeCost && coast.timeCost > pace.timeCost)
  assert(pace.energy > drive.energy && pace.energy < 17)
  console.log(hz, 'Hz · tuned 130 m · mean effort', pace.meanReturnEffort.toFixed(3), 'reserve', pace.energy.toFixed(2))
  for (const code of ['DYN', 'DYNB', 'DNF']) {
    const { limit, step } = trainingRules[code]
    const d = play(code, limit, { ...tuned[code], best: limit - step, lungs: 6.2, hz })
    assert(d.card === 'white' && d.energy > 0 && d.energy < 10)
  }
}
for (const [code, rule] of Object.entries(trainingRules)) {
  if (!rule.specialist) continue
  const p = eliteProfile(code)
  let last = 0
  for (let pb = rule.form; pb < rule.limit; pb += rule.step) {
    p.best[code] = pb
    const f = fitness(p, code)
    assert(f.technique === 1 && f.capacity > last, code + ' endurance plateau at ' + pb)
    last = f.capacity
  }
  assert.equal(fitness(p, code).endurance, 100)
}
console.log('PASS · elapsed time comparisons, full taps, glide tradeoff and specialist endurance')

// Can the same avatar actually vary pace? Keep this sweep separate from
// the fixed-input accuracy score. Never cherry-pick a run for that score.
for (const {code, metres} of comparisonTimes) {
  const swims = events[code].pool
    ? [.30, .45, .60, .75, .90, .975].map(pace => play(code, metres, { ...tuned[code], pace }))
    : [.5, 1, 1.75, 2.5, 3.25, 4].map(gap =>
        play(code, metres, { ...tuned[code], bursts: [2.2, gap] }))
  const times = swims.filter(d => d.card === 'white').map(d => d.t)
  console.log(code, metres, 'successful game times', times.map(n => n.toFixed(1)).join(' / '))
  assert(times.length >= 3 && Math.max(...times) > Math.min(...times) * 1.08)
}
