// Two open tabs share one save. Whatever is earned or bought in either stays,
// also when a sleeping tab never heard of the other's dive. The save, the
// purchase and the dive record run as they stand in app.ts.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive, range, rulesFor } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { key, keepCopy, keptKey, olderKey, replaysKey, readSave, restoreProfile, saveProfile } from '../src/profile.ts'
import { fresh, extendKit, gear, buy } from '../src/equipment.ts'
import { goalFor, payShare, settleTraining, trainingProfile } from '../src/training.ts'
import { moreTired, recoveryAt } from '../src/recovery.ts'
import { watchRest } from '../src/play-focus.ts'
import { learned } from '../src/first-dive.ts'
import { discoverArch } from '../src/arch-swim.ts'
import { recordSighting } from '../src/encounters.ts'
import { photoValue } from '../src/survey.ts'
import { cupReward } from '../src/cups.ts'
import { Unfinished, abandonedLog, underWay } from '../src/abandoned.ts'
import { afterDive } from '../src/recovery.ts'
const shared = await import('../src/tabs.ts').catch(() => ({}))

const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const part = (what: RegExp) => { const found = app.match(what); assert(found, String(what)); return found }
const code = new Bun.Transpiler({ loader: 'ts' }).transformSync([
  part(/^const state = fresh\(\)[\s\S]*?(?=^function notify)/m)[0],
  part(/^let charge\b[\s\S]*?^function saveRecovery\([\s\S]*?^\}/m)[0],
  part(/^function logAbandoned\([\s\S]*?^\}/m)[0],
  part(/^watchRest\(\{[\s\S]*?^\}\)/m)[0],
  part(/^function recordDive\(\) \{[\s\S]*?^\}/m)[0],
  // The home page redraws itself and may write, as menuView does at its end.
  part(/^function menuView\(.*\{$/m)[0] + 'drawn.count++\n' + part(/^function menuView[\s\S]*?(^ +[^\n]*save\(\)\n\}$)/m)[1],
  'function press(a, b) {\n' + part(/^  if \(a === 'buy'\) \{[\s\S]*?^  \}/m)[0] + '\n}',
  'const finish = d => { dive = d; inplay = true; recordDive(); inplay = false; }',
  'const swim = d => { dive = d; inplay = true; scoreSaved = false }',
  'globalThis.__tab = { state, save, press, finish, swim, go: to => { screen = to } }',
].join('\n').replaceAll('import.meta.env', '({})'))

class Browser {
  data = new Map<string, string>()
  tabs: { window: any, awake: boolean }[] = []
  writes = 0
  perKey: Record<string, number> = {}
  queue: (() => void)[] = []
  open() {
    const document = Object.assign(new EventTarget(), {
      hidden: false, documentElement: { classList: { toggle() {} } },
    })
    const window = Object.assign(new EventTarget(), { document }), me = { window, awake: true }
    this.tabs.push(me)
    const localStorage = {
      getItem: (k: string) => this.data.get(k) ?? null,
      setItem: (k: string, text: string) => {
        if (this.data.get(k) === text) return
        this.data.set(k, text)
        this.writes++
        this.perKey[k] = (this.perKey[k] || 0) + 1
        for (const other of this.tabs) if (other !== me)
          this.queue.push(() => { if (other.awake) other.window.dispatchEvent(Object.assign(new Event('storage'), { key: k })) })
      },
    }
    const nothing: any = new Proxy(function () {}, { get: (_, k) => k === Symbol.toPrimitive ? () => 0 : nothing, set: () => true, apply: () => nothing })
    const known: any = {
      ...shared, key, keepCopy, readSave, restoreProfile, saveProfile, fresh, extendKit, gear, buy, payShare, settleTraining, moreTired, learned, cupReward, range, rulesFor, Unfinished, abandonedLog, underWay, afterDive,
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
    const look = (visible: boolean) => { document.hidden = !visible; document.dispatchEvent(new Event('visibilitychange')) }
    const close = (persisted = false) => {
      window.dispatchEvent(Object.assign(new Event('pagehide'), { persisted }))
      if (!document.hidden) look(false)
      if (!persisted) this.tabs.splice(this.tabs.indexOf(me), 1)
    }
    return Object.assign(tab, { me, look, close, drawn: known.drawn, sheet: known.sheet, wake: () => { me.awake = true; document.dispatchEvent(new Event('visibilitychange')) } })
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
  return ended(d)
}
function ended(d) {
  for (let i = 0; i < 60 * 200 && !d.finished; i++) {
    if (d.ears > .7) d.equalize()
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    d.tick(1 / 60, true)
  }
  return d
}
// A dive left open in tab A, a white card in tab B, a look at A and away
// again. Whichever tab closes first, both dives and the credits stay.
for (const order of ['A first', 'B first', 'A finishes', 'A comes back']) {
  const b = new Browser(), A = b.open()
  A.save(); b.settle()
  const B = b.open(), open = new Dive({ code: 'CWTB', target: 20, site: sites[0], system: 'AIDA', training: A.state.training } as any)
  open.start()
  for (let i = 0; i < 60 * 14; i++) { if (open.ears > .7) open.equalize(); open.tick(1 / 60, true) }
  assert(underWay(open) && !open.finished)
  const credits = A.state.credits, abandoned = () => b.saved.logs.filter(l => l.abandoned).length
  A.swim(open)
  A.look(false); b.settle()
  B.finish(dived(B)); b.settle()
  const earned = B.state.logs[0].credits
  const whole = (logs: number) => {
    assert.equal(b.saved.logs.filter(l => l.card === 'white').length, 1, 'The dive of tab B is gone, ' + order)
    assert.equal(b.saved.credits, credits + earned, 'Its credits, ' + order)
    assert.equal(b.saved.training.xp, B.state.training.xp)
    assert.equal(b.saved.logs.length, logs, 'Dives in the logbook, ' + order)
  }
  whole(1)
  B.look(false); A.sheet.open = true; A.look(true); A.look(false); B.look(true); b.settle()
  whole(1)
  if (order === 'A finishes') {
    A.look(true); A.sheet.open = false
    A.finish(ended(open)); b.settle()
    whole(2)
    assert.equal(abandoned(), 0)
    continue
  }
  if (order === 'A comes back') {
    // Browser history can keep the page and bring the same dive back.
    A.close(true); b.settle()
    whole(1)
    A.look(true); b.settle()
    whole(1)
    continue
  }
  for (const tab of order === 'A first' ? [A, B] : [B, A]) { tab.close(); b.settle() }
  whole(2)
  assert.equal(abandoned(), 1, 'The dive left open in tab A is nowhere, ' + order)
  assert(b.saved.recovery, 'It still costs its rest')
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
  one.state.surveys = { '0-1': { stars: 2, when: clock, depth: 4, paid: photoValue(null, 2) } }
  one.state.credits += photoValue(null, 2)
  one.save(); b.settle()
  recordSighting(two.state, '1-2', { distance: 3, stars: 2 }, 4)
  two.state.surveys = { ...two.state.surveys, '1-2': { stars: 1, when: clock, depth: 4, paid: photoValue(null, 1) } }
  two.state.credits += photoValue(null, 1)
  two.save(); b.settle()
  const before = b.saved
  assert.deepEqual(before.logs.map(l => l.code), ['DYN', 'CWTB', 'CWTB'], 'Newest first' + how)
  assert.deepEqual(Object.keys(before.sightings).sort(), ['0-1', '1-2'], 'Journal' + how)
  assert.deepEqual(Object.keys(before.surveys).sort(), ['0-1', '1-2'], 'Photos' + how)
  assert(before.training.best.DYN >= 25 && before.training.best.CWTB >= 10, 'Both personal bests' + how)
  assert.equal(before.credits, credits + earned - fins.price + before.logs[0].credits + photoValue(null, 2) + photoValue(null, 1) + 2 * 40 + (before.surveyDay ? 80 : 0), 'All credits' + how)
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
  b.perKey = {}
  one.finish(dived(one)); b.settle()
  // Tabs answer to the save alone. The copy of the replays is written with
  // room to spare first, and then without.
  assert.deepEqual(b.perKey, { [key]: 1, [keptKey]: 1, [replaysKey]: 2 }, 'Writes for one dive')
  const { writes } = b
  for (const tab of [one, two, one]) { tab.look(false); tab.look(true); b.settle() }
  one.state.showFPS = true; one.save(); b.settle()
  assert.equal(b.writes - writes, 2, 'A setting needs no new copy of the replays')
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
  // Now both write in the same moment, before the browser shows either the
  // other's save. The first purchase stands in both tabs, whoever hears first.
  for (const last of [0, 1]) {
    const b = new Browser(), tabs = [b.open(), b.open()]
    tabs[0].save(); b.settle()
    const before = new Map(b.data), saves = tabs.map((tab, i) => {
      b.data = new Map(before)
      tab.press('buy', dear[i].id)
      return b.data
    })
    b.data = saves[last]
    b.settle()
    for (const tab of tabs) tab.save()
    b.settle()
    for (const { credits, owned } of [b.saved, tabs[0].state, tabs[1].state, b.open().state]) {
      assert.equal(credits, 1250 - dear[0].price, 'Credits after both bought')
      assert.deepEqual(dear.map(g => owned.includes(g.id)), [true, false], 'The second purchase has no credits')
    }
    assert.match(tabs[1].me.said, /returned/, 'The player is told')
    assert(tabs.every(tab => tab.state.equipped.every(id => tab.state.owned.includes(id))))
  }
}
{
  // The tabs come from two versions that ask different prices, and each buys
  // before it hears of the other. What was paid counts in both of them.
  const first = gear.find(g => g.price > 700 && g.price <= 1000), second = gear.find(g => g.s !== first.s && g.price > 700 && g.price <= 1000)
  const dear = [first, second], today = first.price
  for (const by of [-200, 200]) for (const credits of [1250, 4000]) {
    const b = new Browser(), one = b.open(), at = (price: number, work: () => void) => { first.price = price; try { work() } finally { first.price = today } }
    one.state.credits = credits; one.save(); b.settle()
    const two = b.open()
    two.me.awake = false
    at(today + by, () => one.press('buy', first.id))
    // The second one sold before the first save reached it.
    const late = b.data
    b.data = new Map([...late].map(([k, v]) => [k, k === key ? JSON.stringify({ ...JSON.parse(v), credits, owned: fresh().owned, equipped: fresh().equipped, bought: {}, spent: {} }) : v]))
    b.data.delete(keptKey)
    two.press('buy', second.id)
    b.data.set(keptKey, late.get(keptKey))
    two.wake(); b.settle(); two.save(); b.settle(); one.save(); b.settle()
    const both = credits > 2000, right = credits - today - by - (both ? second.price : 0)
    for (const s of [b.saved, one.state, two.state, b.open().state]) {
      assert.equal(s.credits, right, 'Paid ' + (today + by) + ' for what costs ' + today)
      assert.deepEqual(dear.map(g => s.owned.includes(g.id)), [true, both])
      assert.deepEqual(dear.map(g => s.equipped[g.s] === g.id), [true, both], 'What went back is still worn')
    }
    if (!both) assert.match(two.me.said + one.me.said, /returned/, 'The player is told')
  }
}
{
  // A tab of the live version writes over a restore, both the save and its
  // copy, while an idle new tab watches. The tab puts it back by itself.
  const b = new Browser(), live = b.open()
  live.finish(dived(live)); b.settle()
  const old = JSON.stringify(live.state)
  live.close(); b.settle()
  const one = b.open(), two = b.open()
  Object.assign(one.state, { credits: 77, logs: [], restored: clock += 7, training: trainingProfile() })
  one.save(); b.settle()
  assert.deepEqual([two.state.credits, two.state.logs.length], [77, 0])
  for (let i = 0; i < 3; i++) {
    b.data.set(key, old); b.data.set(olderKey, old)
    for (const tab of b.tabs) b.queue.push(() => tab.window.dispatchEvent(Object.assign(new Event('storage'), { key })))
    b.settle()
    assert.deepEqual([b.saved.credits, b.saved.logs.length, b.saved.restored], [77, 0, one.state.restored], 'The restore was undone')
  }
}
{
  // The last dive says what the best leaves now, in whichever tab it was made.
  for (const [before, left, goal] of [[40, 3, 80], [3, 40, 85]]) for (const asleep of [false, true]) {
    const b = new Browser(), one = b.open(), limits = range('CWT', 200)
    one.state.training = trainingProfile({ xp: 1100, practice: { CWT: 300 }, best: { CWT: 80 }, spare: { CWT: before } })
    one.save(); b.settle()
    const two = b.open()
    assert.equal(goalFor(two.state.training, 'CWT', limits), before === 40 ? 85 : 80)
    two.me.awake = !asleep
    const log = { code: 'CWT', site: 0, target: 80, result: 80, card: 'white', energy: left, entryReserve: 100, time: 150,
      when: Date.now(), credits: 0, reason: '', mode: 'Training', system: 'AIDA', trace: [] } as any
    log.training = settleTraining(one.state.training, log, limits)
    one.state.logs.unshift(log)
    one.save(); b.settle()
    two.state.credits++
    two.wake(); two.save(); b.settle()
    for (const training of [one.state.training, two.state.training, trainingProfile(b.saved.training)])
      assert.equal(goalFor(training, 'CWT', limits), goal, before + '% and then ' + left + '% left' + (asleep ? ', asleep' : ''))
  }
}
{
  // A step that failed in one tab is not offered again by the other.
  for (const asleep of [false, true]) {
    const b = new Browser(), one = b.open(), limits = range('DYN', 200)
    one.state.training = trainingProfile({ xp: 1100, practice: { DYN: 300 }, best: { DYN: 200 }, spare: { DYN: 20 } })
    one.save(); b.settle()
    const two = b.open()
    assert.equal(goalFor(two.state.training, 'DYN', limits), 225)
    two.me.awake = !asleep
    settleTraining(one.state.training, { code: 'DYN', card: 'red', blackout: true, target: 225, result: 215 }, limits)
    one.save(); b.settle()
    two.state.credits++
    two.wake(); two.save(); b.settle()
    for (const training of [one.state.training, two.state.training, trainingProfile(b.saved.training)])
      assert.equal(goalFor(training, 'DYN', limits), 200, 'The failed step is offered again')
  }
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
  b.data.clear()
  b.data.set(key, JSON.stringify({ credits: 77, logs: [{ code: 'CWT', site: 0, card: 'white', target: 20, result: 20 }] }))
  const old = b.open()
  old.state.credits += 5
  old.save()
  assert.equal(b.saved.credits, 82)
  assert.equal(b.saved.logs.length, 1)
  assert.deepEqual(b.saved.training, trainingProfile())
}
console.log('Two tabs keep the dives, credits, gear, photos and records of both')
