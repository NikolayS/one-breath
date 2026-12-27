// bun qa/discipline-study.ts > times.tsv
// Every observation is reported, including attempts outside the pace sweep.
// No observations go into Dive, gear selection, or control decisions.
import { comparisonTimes, calibrationTimes, fieldTimes } from '../src/competition-times.ts'
import { play, tuned, type Attempt } from './attempt.ts'
import { events } from '../src/engine.ts'

function settings(code: string) {
  const {pool, speedEvent} = events[code]
  const assist = code === 'NLT' || code === 'SKA'
  const tune = {poolMm:1, poolBeltKg:.5, neckKg:4, flex:1}
  const reference: Attempt = speedEvent ? { rest:65 } : pool ? { pace:.60 } :
    assist ? { hold:true } : tuned[code]
  // Show timing spread with a single loadout per discipline. The
  // reference remains the fixed simulation, even if it misses badly.
  const sweep: Attempt[] = speedEvent ? [32,45,65,80,95].map(rest => ({ rest, tune })) :
    pool ? [.28,.30,.45,.50,.60,.75,.80,.90,.975].map(pace => ({ ...tuned[code], pace })) :
    assist ? [] : [.5,1,1.75,2.5,3.25,4].map(gap => ({ ...tuned[code], bursts:[2.2,gap] }))
  return { reference, sweep }
}
function comparisons() {
  const rows: string[] = []
  function row(...values: (string | number)[]) {
    rows.push(values.join('\t'))
  }
  row('sample','code','athlete','m','published_s','fixed_s','signed_pct','card','swims_s','source')
  for (const r of [...calibrationTimes, ...comparisonTimes, ...fieldTimes]) {
    const {code, metres, seconds, source, athlete} = r
    const { reference, sweep } = settings(code)
    const d = play(code, metres, reference)
    const input = sweep.map(set => {
      const option = play(code, metres, set)
      return option.card === 'white' ? option.t.toFixed(2) : option.card
    })
    const group = calibrationTimes.includes(r) ? 'original' : comparisonTimes.includes(r) ? 'later' :
      events[code].speedEvent ? 'race' : ['VWT','NLT','SKA'].includes(code) ? 'historical' : 'extra'
    row(group,code,athlete,metres,seconds,d.t.toFixed(2),
      d.card === 'white' ? (100 * (d.t / seconds - 1)).toFixed(2) : '',d.card,input.join(' / '),source)
  }
  return rows.join('\n')
}
if (import.meta.main) console.log(comparisons())
