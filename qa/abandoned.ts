// A dive the player leaves is in the logbook, with its depth and its cost.
// A reload in the middle leaves the same line. Coming back to the page and
// finishing the dive leaves only the finished one.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive, range } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { fresh } from '../src/equipment.ts'
import { goalFor, settleTraining, trainingProfile } from '../src/training.ts'
import { restoreProfile } from '../src/profile.ts'
import { diveMoment } from '../src/debrief.ts'
import { trainingResult } from '../src/training-view.ts'
const m = await import('../src/abandoned.ts').catch(() => null) as any
const src = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const part = (what: RegExp) => { const found = src.match(what); assert(found, String(what)); return found[0] }
const code = new Bun.Transpiler({ loader: 'ts' }).transformSync([
  part(/^function logAbandoned\([\s\S]*?^\}/m), part(/^function leave\([\s\S]*?^\}/m), part(/^function saveRecovery\([\s\S]*?^\}/m), part(/^watchRest\(\{[\s\S]*?^\}\)/m),
].join('\n'))

const kept = new Map<string, string>()
const storage = { getItem: k => kept.get(k) ?? null, setItem: (k, v) => void kept.set(k, v), removeItem: k => void kept.delete(k) }
// The part of the page that leaves a dive, as it stands.
function page(dive, scoreSaved = false) {
  const nothing: any = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : nothing, set: () => true, apply: () => nothing })
  const state = restoreProfile(fresh(), {}) as any
  let watch, recorded = 0
  const known: any = { ...m, unfinished: m && new m.Unfinished(() => storage), state, dive, scoreSaved, inplay: true, save: () => {}, watchRest: w => { watch = w }, syncTabs: () => {},
    moreTired: (a, b) => b ?? a, afterDive: () => null, recordDive: () => { known.scoreSaved = true; recorded++ }, key: 'k' }
  const env = new Proxy(known, { has: (_, k) => typeof k === 'string' && (Object.hasOwn(known, k) || !(k in globalThis)),
    get: (_, k) => k === Symbol.unscopables ? undefined : Object.hasOwn(known, k) ? known[k as string] : nothing, set: (_, k, v) => (known[k as string] = v, true) })
  const leave = new Function('env', 'with (env) {' + code + '\nreturn leave }')(env)
  return { state, leave, watch, get recorded() { return recorded } }
}
function under(code: string, target: number, seconds: number) {
  const d = new Dive({ code, target, site: sites[code === 'DYN' || code === 'STA' ? 4 : 0], training: trainingProfile() } as any)
  d.start()
  for (let i = 0; i < 60 * 20 && d.phase === 'count'; i++) d.tick(1 / 60, false)
  for (let i = 0; i < 60 * seconds; i++) { if (d.ears > .7) d.equalize(); d.tick(1 / 60, d.sta ? d.focus < .5 : true) }
  return d
}
for (const [code, target, seconds, mark] of [['CWTB', 20, 8, /\d m/], ['DYN', 50, 12, /\d m/], ['STA', 60, 20, /00:(19|20)/]] as const) {
  const d = under(code, target, seconds), p = page(d)
  assert(!d.finished)
  p.leave(true)
  const [log] = p.state.logs
  assert(log, code + ' left after ' + seconds + ' s is nowhere in the logbook')
  assert(log.abandoned && log.card === 'red' && !log.credits && !log.points && log.code === code && log.site === d.site.id)
  assert.equal(log.result, d.sta ? Math.floor(d.t) : Math.floor(d.progress * 10) / 10)
  assert.equal(log.energy, Math.round(d.energy))
  assert.match(log.reason, mark)
  assert(log.reason.includes(Math.round(d.entryReserve - d.energy) + '%'), 'The cost: ' + log.reason)
  assert(log.trace.length > 1 && !log.film)
  assert.equal(p.state.training.xp, 0)
  p.leave(true)
  assert.equal(p.state.logs.length, 1, 'Logged twice')
  // It opens and survives a save like any other.
  diveMoment([log], log); trainingResult(log, false, () => '')
  assert.deepEqual(restoreProfile(fresh(), JSON.parse(JSON.stringify(p.state))).logs[0].reason, log.reason)
}
// Leaving is not missing. The next step on offer stays, whether the dive was
// ended, started again, lost in a reload or only looked away from.
for (const [code, best, step] of [['CWT', 40, 5], ['FIM', 40, 5], ['DYN', 100, 25], ['STA', 180, 15]] as const) {
  const limits = range(code, sites[0].limit), target = best + step
  const known = () => trainingProfile({ xp: 800, practice: { [code]: 300 }, best: { [code]: best }, spare: { [code]: 40 } })
  assert.equal(goalFor(known(), code, limits), target)
  for (const how of ['ended', 'looked away', 'reloaded']) {
    const p = page(under(code, target, 8))
    p.state.training = known()
    if (how === 'ended') p.leave(true)
    else p.watch.keep(how === 'reloaded')
    assert.equal(goalFor(p.state.training, code, limits), target, code + ' ' + target + ' was taken away, ' + how)
    p.watch.read()
  }
  // Diving it and missing it still goes back to the best.
  const missed = known()
  settleTraining(missed, { code, target, result: best, card: 'red' }, limits)
  assert.equal(goalFor(missed, code, limits), best)
}
// Not under way: at the buoy, in the countdown, in the first moments, or scored.
const count = new Dive({ code: 'CWTB', target: 10, site: sites[0], training: trainingProfile() } as any)
for (const d of [count, under('CWTB', 20, 1)]) { const p = page(d); p.leave(true); assert.equal(p.state.logs.length, 0) }
{ const p = page(under('CWTB', 20, 8), true); p.leave(true); assert.equal(p.state.logs.length, 0, 'A scored dive was logged again') }

// Reload: the page goes away and a new one starts.
{
  const p = page(under('CWTB', 20, 8))
  p.watch.keep()
  assert.equal(p.state.logs.length, 0, 'Looking away does not end a dive')
  const next = new m.Unfinished(() => storage).take()
  assert(next?.abandoned && next.result > 3, 'A reload erased the dive')
  assert.equal(new m.Unfinished(() => storage).take(), null, 'Taken once')
  // Back in the page: the dive goes on, and nothing is left behind.
  p.watch.keep(); p.watch.read(); assert.equal(kept.size, 0)
  p.watch.keep(); p.leave(true)
  assert.equal(p.state.logs.length, 1); assert.equal(kept.size, 0, 'The next reload would log it again')
}
// A blackout is a result. Leaving in the middle of its scene records it.
{
  const d = under('CWTB', 20, 8)
  d.energy = 0; d.tick(1 / 60, true)
  assert(d.finished)
  const p = page(d); p.watch.keep(); assert.equal(p.recorded, 1, 'A reload erased the failed dive')
  const q = page(d); q.leave(true); assert.equal(q.recorded, 1)
}
assert(/unfinished\.take\(\)/.test(src))
console.log('PASS · Abandoned dives stay in the logbook with their depth and cost')
