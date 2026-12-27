import assert from 'node:assert/strict'
import { events, range } from '../src/engine.ts'
import { trainingRules } from '../src/training.ts'
import { sites } from '../src/world.ts'
import { play, tuned } from './attempt.ts'

for (const hz of [30, 90, 120]) {
  const repeat = play('CWT', 130, { hz })
  const next = play('CWT', 130, { hz, best: 125 })
  const forced = play('CWT', 130, { hz, hold: true })
  assert(repeat.card === 'white' && repeat.energy > 2 && repeat.energy < 8)
  assert(next.card === 'white' && !next.rangeCost)
  assert(repeat.energy > next.energy && repeat.energy - next.energy < 2)
  assert(forced.blackout && forced.failurePhase === 'up' && forced.sustainedCost > repeat.sustainedCost)
  console.log(hz, 'Hz · 130 m CWT', repeat.energy.toFixed(2) + '% · held', forced.card)
}

// Full technique still leaves a discipline-specific range. The same
// inputs that succeed at an earned PB must fail on an oversized jump.
// At full mastery, a continuous pull-kick cycle must still load the
// swimmer. Keep the same practiced profile, equipment and starting reserve.
for (const tune of [tuned.CNF.tune, { suitMm: 1, saltKg: .5 }, { suitMm: 1, saltKg: 1 }]) {
  for (const lungs of [5.4, 6.2, 7]) {
    const setup = { best: 105, tune, lungs }
    const forced = play('CNF', 110, { ...setup, hold:true })
    const paced = play('CNF', 110, { ...tuned.CNF, ...setup })
    assert(forced.card === 'red' && forced.sustainedCost > paced.sustainedCost)
    assert.equal(paced.card, 'white')
    assert(paced.energy > 0 && paced.energy < 15 && paced.sustainedCost > 0)
  }
}
const attempts = { CWT: 130, CWTB: 125, CNF: 100, FIM: 125, NLT: 200, SKA: 90, VWT: 150,
  DYN: 300, DYNB: 275, DNF: 225, STA: 600 }
for (const [code, target] of Object.entries(attempts)) {
  const best = code === 'SKA' ? 40 : trainingRules[code].form
  const jump = play(code, target, { best })
  assert(jump.blackout && jump.rangeCost > (events[code].pool ? 12 : 20) && jump.card === 'red', code + ' skipped training')
  if (events[code].pool) assert(jump.progress < target, code + ' exceeded trained range')
  const own = play(code, target)
  assert(own.card === 'white' && !own.rangeCost && own.energy < 26, code + ' elite reserve')
  const forced = play(code, target, { hold: true })
  if (['NLT', 'SKA'].includes(code)) assert(forced.energy < 10)
  else assert(forced.energy < own.energy, code + ' pacing should matter')
}
// The stock trim can hide excess reserve with a well-balanced kit.
// Exercise efficient configurations and the last PB step separately
// from the default setup. Race swimmers recover between lengths.
for (const [code, setup] of Object.entries(tuned)) {
  const [, target, step] = range(code, sites[0].limit)
  const results = [30, 90, 120].map(hz => {
    const d = play(code, target, { ...setup, best: target - step, hz })
    assert(d.card === 'white' && !d.rangeCost && d.energy > 0 && d.energy < 15,
      code + ' tuned maximum at ' + hz + ' Hz · ' + d.card + ' · ' + d.energy)
    return d.energy
  })
  assert(Math.max(...results) - Math.min(...results) < .5, code + ' timing changed reserve')
}
for (const code of Object.keys(events).filter(c => events[c].speedEvent)) {
  const target = range(code)[1]
  const rush = play(code, target, { rest: 0 })
  const rested = play(code, target)
  assert(rested.card === 'white' && rested.wallCredit > 0 && rested.rangeCost === 0)
  assert(rush.energy < rested.energy && rush.t < rested.t)
  assert(target === 100 ? rush.card === 'white' : rush.blackout)
}
console.log('PASS · all 15 disciplines, long jumps, pacing, race recovery and reserve accounting')
