// A tab of the version before this one may stay open for weeks. It never reads
// the save again and writes all it knows over it. Whatever is clicked, swum,
// bought, photographed or closed, and in whichever order, nothing may be lost
// or paid twice.
import assert from 'node:assert/strict'
import { SharedSave } from '../src/tabs.ts'
import { key, restoreProfile, saveProfile } from '../src/profile.ts'
import { buy, extendKit, fresh, gear } from '../src/equipment.ts'
import { settleTraining } from '../src/training.ts'
import { range } from '../src/engine.ts'
import { cupReward } from '../src/cups.ts'
import { recordSighting } from '../src/encounters.ts'
import { discoverArch } from '../src/arch-swim.ts'
import { keepPhoto } from '../src/survey.ts'
import { sites, tour } from '../src/world.ts'

let clock = 1.8e12
class Disk {
  data = new Map<string, string>()
  room = Infinity
  getItem = (k: string) => this.data.get(k) ?? null
  setItem = (k: string, text: string) => {
    const used = [...this.data].reduce((sum, [name, value]) => sum + (name === k ? 0 : value.length), 0)
    if (used + text.length > this.room) throw Object.assign(Error('full'), { name: 'QuotaExceededError' })
    this.data.set(k, text)
  }
  get saved() { return JSON.parse(this.data.get(key) ?? '{}') }
}
// What a tab does with its own profile. Only photos pay less than they did.
const deeds = (s: any, isNew = false) => ({
  dive(credits: number, { code = 'CWTB', target = 10, site = 0, mode = 'Training', stage = -1, points = target, card = 'white', firstPool = 0 } = {}) {
    const done = tour.find(t => t.id === stage), bonus = done && !s.completed.includes(stage) ? done.bonus : 0
    if (bonus) s.completed.push(stage)
    s.credits += credits + bonus + firstPool
    const log: any = { code, target, site, card, mode, points, credits: credits + bonus + firstPool, bonus, firstPool, result: target, time: 60, energy: 50, when: clock += 1000,
      trace: Array(60).fill([1, 2, 3]), film: Array(200).fill([1, 2, 3, 4]) }
    log.training = settleTraining(s.training, log, range(code, sites[site].limit))
    s.logs.unshift(log)
    cupReward(s, log)
    return log
  },
  buy: (id: string) => buy(s, id),
  spot(subject: string, day = 0) {
    const old = s.sightings?.[subject]
    s.credits += old ? 0 : 40
    s.sightings = { ...s.sightings, [subject]: old ?? { when: clock, stars: 2 } }
    if (day && !(s.surveyDay >= day)) { s.surveyDay = day; s.credits += 80 }
  },
  photo(id: string, stars: number) {
    s.surveys ??= {}
    if (isNew) return void keepPhoto(s, id, stars)
    const had = s.surveys[id]?.stars || 0
    s.credits += 90 * Math.max(0, stars - had)
    s.surveys[id] = { stars: Math.max(stars, had), when: clock }
  },
  arch: () => discoverArch(s),
})
function load(disk: Disk) {
  const s = fresh() as any
  try { restoreProfile(s, JSON.parse(disk.getItem(key) || '{}')) } catch {}
  return extendKit(s)
}
function oldTab(disk: Disk) {
  const s = load(disk)
  return { s, ...deeds(s), save: () => saveProfile(s, disk.setItem) }
}
function newTab(disk: Disk) {
  const s = load(disk), shared = new SharedSave(s, disk.getItem(key), () => disk as any)
  shared.read(s)
  const all = deeds(s, true) as any
  // The game reads before it pays or sells anything.
  for (const [name, run] of Object.entries(all)) all[name] = (...a) => { shared.read(s); return (run as any)(...a) }
  return { s, ...all, look: (hold = false) => shared.read(s, hold), save: (hold = false) => shared.write(s, hold) }
}
const same = (disk: Disk, tab, credits: number, logs: number, how: string) => {
  assert.equal(tab.s.credits, credits, how + ': credits in the tab')
  assert.equal(disk.saved.credits, credits, how + ': credits in the save')
  assert.equal(disk.saved.logs.length, logs, how + ': dives')
}
const [cheap, dear] = [300, 900].map(price => gear.find(g => g.s === (price > 500 ? 1 : 3) && g.price >= price)!)
const start = (credits = 3000) => { const disk = new Disk(); disk.setItem(key, JSON.stringify({ credits, logs: [] })); return disk }

// The review's cases, with dives and gear in place of bare numbers.
{
  const disk = start(1000), old = oldTab(disk), a = newTab(disk)
  a.dive(180); a.save()
  old.save(); a.look(); a.save()
  same(disk, a, 1180, 1, 'One click in the old tab')
  old.dive(50, { code: 'FIM' }); old.save(); a.look(); a.save()
  same(disk, a, 1230, 2, 'A dive in the old tab')
  for (let i = 0; i < 2; i++) { old.save(); a.look(); a.save() }
  same(disk, a, 1230, 2, 'Two more clicks')
  assert(a.buy(cheap.id)); a.save(); old.save(); a.look(); a.save()
  same(disk, a, 1230 - cheap.price, 2, 'A purchase in the new tab')
  assert(a.s.owned.includes(cheap.id) && a.s.equipped[cheap.s] === cheap.id, 'The new gear was taken off again')
  const b = newTab(disk)
  b.dive(100, { code: 'CNF' }); b.save(); a.look(); a.dive(10); a.save(); b.look()
  same(disk, a, 1340 - cheap.price, 4, 'Two new tabs')
  assert.equal(b.s.credits, a.s.credits)
}
// A purchase in each tab.
for (const [first, second] of [[cheap, dear], [dear, cheap], [cheap, cheap]]) {
  const disk = start(), old = oldTab(disk), a = newTab(disk)
  assert(a.buy(first.id)); a.save(); assert(old.buy(second.id)); old.save(); a.look(); a.save()
  const paid = first === second ? first.price : first.price + second.price
  same(disk, a, 3000 - paid, 0, 'A purchase in each tab')
  assert([first, second].every(g => disk.saved.owned.includes(g.id)))
  assert.equal(a.s.equipped[second.s], second.id, 'What was bought last elsewhere is worn')
}
// The old tab saves after the last new one is gone. The next visit has it all.
for (const reopened of [false, true]) {
  const disk = start(), old = oldTab(disk)
  let a = newTab(disk)
  a.dive(180); a.buy(dear.id); a.save()
  if (reopened) { a = newTab(disk); a.dive(70, { code: 'CNF' }); a.save() }
  old.dive(40, { code: 'FIM' }); old.save(); old.save()
  const next = newTab(disk)
  assert.equal(next.s.credits, 3220 - dear.price + (reopened ? 70 : 0), 'The old tab saved last: credits')
  assert.equal(next.s.logs.length, reopened ? 3 : 2, 'The old tab saved last: dives')
  assert(next.s.owned.includes(dear.id) && next.s.equipped[dear.s] === dear.id)
  assert.equal(next.s.training.xp, reopened ? 150 : 100)
  assert.deepEqual(next.s.training.best, { CWTB: 10, FIM: 10, ...reopened && { CNF: 10 } })
}
// What pays once pays once: a stage, a medal, a first pool, the arch, a subject, a photo, the day.
{
  const disk = start(), old = oldTab(disk), a = newTab(disk), before = 3000
  for (const tab of [a, old]) {
    tab.dive(100, { mode: 'World tour', stage: 0, target: 25 })
    tab.dive(100, { code: 'DYN', target: 25, site: 4, firstPool: 125 })
    tab.arch(); tab.spot('0-1', 9000); tab.spot('0-2'); tab.photo('0-1', 2)
    for (const code of ['CWTB', 'CWT', 'FIM', 'CNF']) tab.dive(10, { code, target: 25, mode: 'Competition', points: 25 })
    tab.save()
  }
  old.photo('0-1', 3); old.save(); a.look(); a.save()
  assert.equal(old.s.podium.depth, 1)
  same(disk, a, before + 2 * 240 + tour[0].bonus + 125 + 120 + 80 + 2 * 40 + 3 * 90 + 400, 12, 'Paid once')
  // Days in turn, each seen by the other or not.
  old.spot('0-1', 9001); old.save(); a.look(); a.spot('0-1', 9002); a.save(); old.spot('0-1', 9003); old.save(); a.look(); a.save()
  same(disk, a, before + 480 + tour[0].bonus + 125 + 120 + 4 * 80 + 80 + 270 + 400, 12, 'Daily sightings')
}
// Both spend the same credits. The gear is there, and so is the debt.
{
  const disk = start(1010), old = oldTab(disk), a = newTab(disk)
  assert(a.buy(dear.id)); a.save()
  const other = gear.find(g => g.s !== dear.s && g.price > 700 && g.price <= 1000)!
  assert(old.buy(other.id)); old.save(); a.look(); a.save()
  same(disk, a, 1010 - dear.price - other.price, 0, 'The same credits twice')
  a.dive(500); a.save()
  same(disk, a, 1510 - dear.price - other.price, 1, 'The next dive pays it back')
}
// An open scorecard keeps its list, and nothing is counted twice when it closes.
{
  const disk = start(), old = oldTab(disk), a = newTab(disk)
  a.dive(180); a.save(true)
  const [card] = a.s.logs
  old.dive(50); old.save(); a.look(true); a.save(true); old.save(); a.look(true)
  assert(a.s.logs[0] === card || a.s.logs[0].when === card.when, 'The open scorecard changed to another dive')
  assert.equal(a.s.credits, 3230)
  a.look(); a.save()
  same(disk, a, 3230, 2, 'After the scorecard')
}
// Any order at all, against a plain list of what was done.
let seed = 7
const pick = (count: number) => (seed = (seed * 48271) % 2147483647) % count
let steps = 0
for (let round = 0; round < 150; round++) {
  const disk = start(4000), old = oldTab(disk)
  let tabs = [newTab(disk)], credits = 4000, dives = 0
  const bought = new Set<string>(), seen = new Set<string>(), said: string[] = []
  const shop = gear.filter(g => g.price > 0 && g.price < 260 && g.id !== '2-29' && !g.id.endsWith('-0')).slice(0, 12), codes = ['CWTB', 'CWT', 'FIM', 'CNF']
  let xp = 0
  for (let step = 0; step < 14; step++, steps++) {
    const isOld = pick(5) < 2, tab: any = isOld ? old : tabs[pick(tabs.length)] ?? (tabs.push(newTab(disk)), tabs[0]), what = pick(8)
    said.push((isOld ? 'old ' : 'new ' + tabs.indexOf(tab) + ' ') + ['dive', 'dive', 'buy', 'spot', 'click', 'open', 'close', 'look'][what])
    if (what < 2) { const pay = 20 + pick(90); credits += pay; dives++; xp += tab.dive(pay, { code: codes[pick(4)] }).training.gain; tab.save() }
    else if (what === 2) { const g = shop[pick(shop.length)]; if (tab.buy(g.id) && !bought.has(g.id)) { bought.add(g.id); credits -= g.price } tab.save() }
    else if (what === 3) { const id = '0-' + pick(4); tab.spot(id); if (!seen.has(id)) { seen.add(id); credits += 40 } tab.save() }
    else if (what === 4) tab.save()
    else if (what === 5 && tabs.length < 3) tabs.push(newTab(disk))
    else if (what === 6 && !isOld) tabs = tabs.filter(t => t !== tab)
    else if (!isOld) tab.look()
  }
  const last = newTab(disk), how = '\n' + said.join(', ')
  assert.equal(last.s.credits, credits, 'Credits after' + how)
  assert.equal(last.s.logs.length, dives, 'Dives after' + how)
  assert.equal(last.s.training.xp, Math.min(1100, xp), 'Experience after' + how)
  assert([...bought].every(id => last.s.owned.includes(id)), 'Gear after' + how)
  last.save()
  assert.equal(newTab(disk).s.credits, credits)
}
// A later version may ask another price. What was paid stays paid.
{
  const disk = start(), a = newTab(disk), item = gear.find(g => g.id === dear.id)!, { price } = item
  a.buy(dear.id); a.dive(80); a.save()
  for (const now of [price - 200, price + 200]) try {
    item.price = now
    assert.equal(newTab(disk).s.credits, 3080 - price, 'A new price changed the balance')
  } finally { item.price = price }
}
// Little room: the copy goes before a replay does, and never adds credits.
{
  const disk = start(), a = newTab(disk)
  for (let i = 0; i < 30; i++) { a.dive(10); a.save() }
  const old = oldTab(disk)
  disk.room = disk.data.get(key).length + 9000
  for (let i = 0; i < 4; i++) { a.dive(10); a.save() }
  assert.equal(disk.saved.logs.filter(l => l.film).length, 15, 'The copy cost a replay')
  old.save()
  const next = newTab(disk)
  assert(next.s.credits <= 3340 && next.s.credits >= 3300, 'Credits from nowhere: ' + next.s.credits)
  a.look(); a.save()
  same(disk, a, 3340, 34, 'Little room')
}
console.log('PASS · An old tab, new tabs, ' + steps + ' steps in any order: nothing lost, nothing paid twice')
