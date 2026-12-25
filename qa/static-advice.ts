// There is no gliding in static. Its advice speaks of focus and short presses.
import assert from 'node:assert/strict'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { trainingProfile } from '../src/training.ts'
import { diveMoment, repeatNote } from '../src/debrief.ts'
const pool = sites.find(s => s.pool)!
const about = /focus/i, how = /short presses/i
let found = 0
for (const [xp, best, target] of [[0, 0, 45], [0, 0, 60], [300, 90, 120], [1100, 240, 300]]) for (const hold of [true, false]) {
  const training = trainingProfile({ xp, practice: { STA: Math.min(300, xp) }, best: best ? { STA: best } : {} })
  const d = new Dive({ code: 'STA', target, site: pool, training } as any)
  d.start()
  const film = []
  for (let i = 0; i < 60 * 400 && !d.finished; i++) {
    if (d.check > 0) d.equalize()
    if (d.phase === 'protocol') d.signal(d.protocol)
    d.tick(1 / 60, hold)
    if (i % 6 === 0) film.push([Math.round(d.t * 1000), 0, 0, Math.round(d.energy * 10), 0, 0, 7])
  }
  assert.notEqual(d.card, 'white', 'Losing focus went unpunished')
  const log = { code: 'STA', site: 4, target, card: d.card, time: d.t, result: Math.floor(d.t), mode: 'Training', system: 'AIDA', film,
    blackout: d.blackout, intervention: d.intervention, turned: d.turned, entryReserve: 100, training: { next: target, range: target } }
  const said = [d.reason, repeatNote(log, target), (diveMoment as any)([log], log)?.note ?? ''].filter(Boolean)
  for (const text of said) assert(!/glide|kick/i.test(text), 'Static advice: ' + text)
  assert(said.some(text => about.test(text) && how.test(text)), 'Nothing about focus: ' + said.join(' | '))
  found++
}
console.log('PASS ·', found, 'static dives that lost focus hear about focus')
