// Compare actual films at 1x. Keep the exact training depth even when
// it falls between two targets on the five-metre setup dial.
import assert from 'node:assert/strict'
import { publicDemo } from '../src/film.ts'
import { sites } from '../src/world.ts'
import { range } from '../src/engine.ts'

console.log('site\tcode\tm\tdown_s\trace_up_s\trelaxed_up_s\treal_down_s\treal_up_s\tsample')
function compare(site:number, code:string, target:number, down = 0, up = 0, sample = 'range') {
  const plan = {site,code,target,system:'AIDA'}
  const fast = publicDemo(plan)
  const easy = publicDemo({...plan,relaxed:true})
  const where = [sites[site].name,code,target].join('\t')
  assert.deepEqual(fast.kit, easy.kit)
  const plate = fast.film.findIndex(row => row[6] === 1)
  assert(plate > 0, where)
  const t = fast.film[plate][0]/1000
  assert.deepEqual(easy.film.slice(0,plate+1),fast.film.slice(0,plate+1),where)
  for (const log of [fast,easy]) assert(!log.blackout && !log.intervention && log.film.at(-1)[6] === 6, where)
  console.log([where,t.toFixed(2),(fast.time-t).toFixed(2),(easy.time-t).toFixed(2),down||'-',up||'-',sample].join('\t'))
  if (target < 30) assert.equal(easy.time,fast.time,where)
  if (target >= 30) assert(easy.time > fast.time,where)
}

// These first three observations informed the choice of cadence.
compare(1,'CWT',55.9,59,54,'known')
compare(1,'CWT',58.6,60,51,'known')
compare(1,'FIM',56.6,74,75,'known')
// Two different days from the same athlete. See competition-study.md.
compare(1,'FIM',56.9,72,76,'later')
compare(1,'CWT',55.6,62,57,'disputed')
for (const code of ['CWT','CWTB','FIM','VWT']) {
  for (const site of sites.filter(s=>!s.pool && (s.id === 0 || process.argv.includes('--venues')))) {
    const max = range(code,site.limit)[1]
    for (const target of new Set([20,30,35,40,60,80,100,max].filter(m=>m<=max))) compare(site.id,code,target)
  }
}
