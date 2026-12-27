// Compare actual race and relaxed previews, never a replay retimed to the event.
import assert from 'node:assert/strict'
import { publicDemo } from '../src/film.ts'
import { bifinSwims, type BifinSwim } from './bifin-field.ts'

export function pairedReturns(samples:BifinSwim[]) {
  console.log(['meet','athlete','game_site','m','pace','down_min_s','down_max_s',
    'back_min_s','back_max_s','total_s','game_down_s','game_back_s','game_s','finished',
    'down_error_pct','back_error_pct','total_error_pct','source'].join('\t'))
  for (const r of samples) {
    if (r.outcome !== 'plate') continue
    const [lo, hi] = r.down, mid = (lo + hi) / 2
    let first:number[][]
    for (const relaxed of [false,true]) {
      const log = publicDemo({ code:'CWTB', site:r.site, target:r.m, system:'AIDA', relaxed })
      const end = log.film.at(-1)
      const success = end[6] === 6 && !log.blackout && !log.intervention
      const plate = log.film.findIndex(f=>f[6]===1)
      if (!relaxed) first = log.film.slice(0,plate+1)
      else assert.deepEqual(log.film.slice(0,plate+1),first)
      const down = plate > 0 ? log.film[plate][0]/1000 : undefined
      const back = success && down ? log.time-down : undefined
      const diff = (a:number,b:number)=>a ? 100*(a/b-1) : ''
      const row = [r.meet,r.athlete,r.site,r.m,relaxed ? 'relaxed' : 'race',lo,hi,
        r.total-hi,r.total-lo,r.total,down,back,log.time,success,
        diff(down,mid),diff(back,r.total-mid),success ? diff(log.time,r.total) : '',r.source]
      console.log(row.map(x=>typeof x==='number'? +x.toFixed(2):x).join('\t'))
    }
  }
}
if (import.meta.main) pairedReturns(bifinSwims)
