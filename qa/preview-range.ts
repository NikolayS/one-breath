import assert from 'node:assert/strict'
import { publicDemo } from '../src/film.ts'
import { events, range } from '../src/engine.ts'
import { sites } from '../src/world.ts'

// Increasing the announced depth used to select a new athlete partway
// through the range. Cover both sides of each reported reversal. The
// extended run visits every allowed depth at every line.
const all = process.argv.includes('--all-depths')
for (const code in events) {
  const pool = !!events[code].pool
  for (const site of sites.filter(s => pool ? s.id === 4 : !s.pool && (all || s.id === 0))) {
    const [min,max,step] = range(code,site.limit)
    const targets = Array.from({length: 1 + (max - min) / step}, (_,i) => min + step*i)
    let last = 0
    let kit: ReturnType<typeof publicDemo>['kit'] | undefined
    for (const target of targets) {
      const r = publicDemo({ site:site.id, code, target, system:events[code].speedEvent ? 'CMAS' : 'AIDA' })
      const label = [code, site.name, target, r.time.toFixed(2)].join('\t')
      console.log(label)
      kit ??= r.kit
      assert.deepEqual(r.kit, kit, label)
      assert(!r.blackout && !r.intervention && r.film.at(-1)?.[6] === 6, label)
      assert(r.time > last, label)
      last = r.time
    }
  }
}
