// Standalone stress test for continuous input at the game ceiling.
// bun qa/cnf-load.ts > cnf.tsv
import assert from 'node:assert/strict'
import { thickness, weights } from '../src/balance.ts'
import { play, tuned } from './attempt.ts'

const sample = (values: unknown[]) => console.log(values.join('\t'))
sample(['lung_preset','suit','belt','hz','action','game_m','card','seconds','reserve','loaded_work'])
let unexpected = 0
for (const lungs of [5.4, 6.2, 7]) {
  function attempt(target: number, tune: {saltKg:number,suitMm:number}, hz: number, held: boolean) {
    const d = play('CNF',target,{tune, best:target - 5, hz, lungs, hold:held,
      bursts: held ? undefined : tuned.CNF.bursts})
    sample([lungs, tune.suitMm, tune.saltKg, hz, held ? 'hold' : 'pace', target, d.card,
      d.t.toFixed(2), d.energy.toFixed(2), d.sustainedCost.toFixed(2)])
    if (held === (d.card === 'white')) unexpected++
  }
  for (const suitMm of thickness) for (const saltKg of weights) attempt(110,{suitMm,saltKg},90,true)
  for (const hz of [30,90,120]) for (const t of [65,85,105,110])
    attempt(t,{suitMm:1.5,saltKg:2.25},hz,false)
}
assert.equal(unexpected,0,'Inspect individual gear and form outcomes')
