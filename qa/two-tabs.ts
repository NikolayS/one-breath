// Two open tabs share one save. Whatever is earned or bought in either stays,
// also when a sleeping tab never heard of the other's dive. The save, the
// purchase and the dive record run as they stand in app.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive, range, rulesFor } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { key, restoreProfile, saveProfile } from '../src/profile.ts'
import { fresh, extendKit, gear, buy } from '../src/equipment.ts'
import { payShare, settleTraining, trainingProfile } from '../src/training.ts'
import { moreTired, recoveryAt } from '../src/recovery.ts'
import { watchRest } from '../src/play-focus.ts'
import { learned } from '../src/first-dive.ts'
import { discoverArch } from '../src/arch-swim.ts'
import { recordSighting } from '../src/encounters.ts'
import { cupReward } from '../src/cups.ts'
import { Unfinished } from '../src/abandoned.ts'
const shared = await import('../src/tabs.ts').catch(() => ({}))

const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const part = (what: RegExp) => { const found = app.match(what); assert(found, String(what)); return found }
const code = new Bun.Transpiler({ loader: 'ts' }).transformSync([
  part(/^const state = fresh\(\)[\s\S]*?(?=^function notify)/m)[0],
  part(/^watchRest\(\{[\s\S]*?^\}\)/m)[0],
  part(/^function recordDive\(\) \{[\s\S]*?^\}/m)[0],
  // The home page redraws itself and may write, as menuView does at its end.
  part(/^function menuView\(.*\{$/m)[0] + 'drawn.count++\n' + part(/^function menuView[\s\S]*?(^ +[^\n]*save\(\)\n\}$)/m)[1],
  'function press(a, b) {\n' + part(/^  if \(a === 'buy'\) \{[\s\S]*?^  \}/m)[0] + '\n}',
  'const finish = d => { dive = d; inplay = true; recordDive(); inplay = false; }',
  'globalThis.__tab = { state, save, press, finish, go: to => { screen = to } }',
].join('\n').replaceAll('import.meta.env', '({})'))

class Browser {
  data = new Map<string, string>()
  tabs: { window: any, awake: boolean }[] = []
  writes = 0
  queue: (() => void)[] = []
  open() {
    const document = Object.assign(new EventTarget(), { hidden: false })
    const window = Object.assign(new EventTarget(), { document }), me = { window, awake: true }
    this.tabs.push(me)
    const localStorage = {
      getItem: (k: string) => this.data.get(k) ?? null,
      setItem: (k: string, text: string) => {
        if (this.data.get(k) === text) return
        this.data.set(k, text)
        this.writes++
        for (const other of this.tabs) if (other !== me)
          this.queue.push(() => { if (other.awake) other.window.dispatchEvent(Object.assign(new Event('storage'), { key: k })) })
      },
    }
    const nothing: any = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : nothing, set: () => true, apply: () => nothing })
    const known: any = {
      ...shared, key, restoreProfile, saveProfile, fresh, extendKit, gear, buy, payShare, settleTraining, moreTired, learned, cupReward, range, rulesFor, Unfinished,
      sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
      watchRest: (o: any) => watchRest(o, window), window, document, localStorage, sheet: { open: false }, reviewing: false,
      tour: [], film: { frames: [[0, 0]] }, drawn: { count: 0 }, passport: () => new Set(), poolAward: () => 0, legTimes: () => null,
      notify: (text: string) => { me['said'] = text }, page: { scrollTop: 0 },
    }
    const env = new Proxy(known, {
      has: (_, k) => typeof k === 'string' && (Object.hasOwn(known, k) || !(k in globalThis)),
      get: (_, k) => k === Symbol.unscopables ? undefined : Object.hasOwn(known, k) ? known[k as string] : nothing,
      set: (_, k, v) => (known[k as string] = v, true),
    })
    new Function('env', 'with (env) {' + code + '}')(env)
    const tab = (globalThis as any).__tab
    return Object.assign(tab, { me, drawn: known.drawn, sheet: known.sheet, wake: () => { me.awake = true; document.dispatchEvent(new Event('visibilitychange')) } })
  }
  settle() {
    for (let i = 0; this.queue.length; i++) {
      assert(i < 40, 'Two idle tabs keep waking each other')
      this.queue.shift()!()
    }
  }
  get saved() { return JSON.parse(this.data.get(key)!) }
}
let clock = Date.now()
Date.now = () => (clock += 7)
function dived(tab, code = 'CWTB', target = 10) {
  const d = new Dive({ code, target, site: sites[code === 'DYN' ? 4 : 0], system: 'AIDA', training: tab.state.training } as any)
  d.start()
  for (let i = 0; i < 60 * 200 && !d.finished; i++) {
    if (d.ears > .7) d.equalize()
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    d.tick(1 / 60, true)
  }
  return d
}
const fins = gear.find(g => g.s === 5 && g.price > 100 && g.price < 1000)!

for (const asleep of [false, true]) {
  const how = asleep ? ' (tab 2 slept)' : ''
  // The reviewer's order: the shop in tab 2, a white card in tab 1, fins in tab 2.
  const b = new Browser(), one = b.open()
  one.save(); b.settle()
  one.finish(dived(one)); b.settle()
  const two = b.open()
  assert.equal(one.state.logs[0].card, 'white', one.state.logs[0].reason)
  const first = structuredClone(one.state.training), credits = one.state.credits
  two.go('shop')
  two.me.awake = !asleep
  one.finish(dived(one)); b.settle()
  const earned = one.state.credits - credits, xp = one.state.training.xp
  assert(earned > 0 && xp > first.xp)
  two.press('buy', fins.id); b.settle()
  assert.equal(b.saved.logs.length, 2, 'A purchase in tab 2 erased the dive of tab 1' + how)
  assert.equal(b.saved.training.xp, xp, 'Experience' + how)
  assert.equal(b.saved.credits, credits + earned - fins.price, 'Credits' + how)
  assert(b.saved.owned.includes(fins.id) && b.saved.equipped[fins.s] === fins.id, 'The new gear' + how)
  assert.equal(b.saved.logs.filter(l => l.film?.length).length, 2, 'Films' + how)
  one.save(); b.settle()
  assert(b.saved.owned.includes(fins.id) && b.saved.equipped[fins.s] === fins.id, 'Tab 1 took the fins off again' + how)
  assert.equal(one.state.credits, b.saved.credits)

  // A dive in each, a sighting and the arch.
  two.finish(dived(two, 'DYN', 25))
  assert.equal(two.state.logs.length, 3, 'The scorecard counts every dive' + how)
  recordSighting(one.state, '0-1', { distance: 3, stars: 2 }, 4)
  one.state.surveys = { '0-1': { stars: 2, when: clock, depth: 4 } }
  one.save(); b.settle()
  recordSighting(two.state, '1-2', { distance: 3, stars: 2 }, 4)
  two.state.surveys = { ...two.state.surveys, '1-2': { stars: 1, when: clock, depth: 4 } }
  two.save(); b.settle()
  const before = b.saved
  assert.deepEqual(before.logs.map(l => l.code), ['DYN', 'CWTB', 'CWTB'], 'Newest first' + how)
  assert.deepEqual(Object.keys(before.sightings).sort(), ['0-1', '1-2'], 'Journal' + how)
  assert.deepEqual(Object.keys(before.surveys).sort(), ['0-1', '1-2'], 'Photos' + how)
  assert(before.training.best.DYN >= 25 && before.training.best.CWTB >= 10, 'Both personal bests' + how)
  assert.equal(before.credits, credits + earned - fins.price + before.logs[0].credits + 2 * 40 + (before.surveyDay ? 80 : 0), 'All credits' + how)
  two.wake(); b.settle()
  const bonus = discoverArch(one.state)
  one.save(); b.settle()
  discoverArch(two.state); two.save(); b.settle()
  assert.equal(b.saved.credits, before.credits + bonus, 'The arch pays once')
  // The next visit finds what both tabs show.
  const next = b.open()
  assert.equal(next.state.logs.length, 3)
  assert.equal(next.state.credits, b.saved.credits)
}
{
  // Tired in one tab is tired in the other, and idle pages stay quiet.
  const b = new Browser(), one = b.open(), two = b.open()
  one.state.site = 0; two.state.site = 4
  one.save(); two.save(); b.settle()
  const writes = b.writes
  one.finish(dived(one)); b.settle()
  assert(b.writes - writes <= 2, (b.writes - writes) + ' writes for one dive')
  assert(two.drawn.count > 0, 'The other home page still shows the old goal')
  assert.equal(two.state.site, 4, 'Each tab keeps the place it is looking at')
  two.state.recovery = { energy: 40, at: clock, energyDuration: 200000, balance: 100 } as any
  assert(recoveryAt(two.state.recovery).energy <= 100)
  // A scorecard names its own dive while another tab adds one.
  one.sheet.open = true
  const mine = one.state.logs[0]
  two.finish(dived(two, 'FIM', 10)); b.settle()
  one.save(); b.settle()
  assert.equal(one.state.logs[0].when, mine.when, 'The open scorecard changed to another dive')
  assert.equal(b.saved.logs.length, 2, 'A save under an open scorecard lost the dive of tab 2')
  one.sheet.open = false
  one.save()
  assert.equal(one.state.logs.length, 2)
}
{
  // Both spend the same credits before either hears of it.
  const b = new Browser(), one = b.open(), two = b.open()
  one.save(); b.settle()
  two.me.awake = false
  const dear = gear.filter(g => g.price > 700 && g.price <= 1250).slice(0, 2)
  assert.equal(dear.length, 2)
  one.press('buy', dear[0].id); b.settle()
  two.press('buy', dear[1].id); b.settle()
  assert(b.saved.credits >= 0 && b.saved.owned.includes(dear[0].id))
  assert(!b.saved.owned.includes(dear[1].id), 'The same credits bought two things')
}
{
  // An unreadable save is put aside before the first write over it.
  const b = new Browser()
  b.data.set(key, '{"credits":9000,"logs":[')
  const one = b.open()
  one.save()
  assert.equal(b.data.get(key + '.damaged'), '{"credits":9000,"logs":[', 'A damaged save was written over')
  assert.equal(b.saved.credits, 1250)
  // Saves from before the training career merge as well.
  b.data.set(key, JSON.stringify({ credits: 77, logs: [{ code: 'CWT', card: 'white', target: 20, result: 20 }] }))
  const old = b.open()
  old.state.credits += 5
  old.save()
  assert.equal(b.saved.credits, 82)
  assert.equal(b.saved.logs.length, 1)
  assert.deepEqual(b.saved.training, trainingProfile())
}
console.log('Two tabs keep the dives, credits, gear, photos and records of both')
