// A tab of the version before this one may stay open for weeks. It never reads
// the save again and writes all it knows over it. Whatever is clicked, swum,
// bought, photographed or closed, and in whichever order, nothing may be lost
// or paid twice.
import assert from 'node:assert/strict'
import { SharedSave } from '../src/tabs.ts'
import { key, keptKey, olderKey, replaysKey, restoreProfile, saveProfile } from '../src/profile.ts'
import { photoKey, readPhoto, savePhoto } from '../src/photos.ts'
import { buy, extendKit, fresh, gear } from '../src/equipment.ts'
import { settleTraining } from '../src/training.ts'
import { range } from '../src/engine.ts'
import { cupReward } from '../src/cups.ts'
import { recordSighting } from '../src/encounters.ts'
import { discoverArch } from '../src/arch-swim.ts'
import { keepPhoto } from '../src/survey.ts'
import { sites, tour } from '../src/world.ts'

let clock = 1.8e12
const names = () => [key, olderKey, keptKey]
class Disk {
  data = new Map<string, string>()
  room = Infinity
  getItem = (k: string) => this.data.get(k) ?? null
  setItem = (k: string, text: string) => {
    const used = [...this.data].reduce((sum, [name, value]) => sum + (name === k ? 0 : value.length), 0)
    if (used + text.length > this.room) throw Object.assign(Error('full'), { name: 'QuotaExceededError' })
    this.data.set(k, text)
  }
  removeItem = (k: string) => void this.data.delete(k)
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
  const s = load(disk), all = deeds(s)
  // Only the current version notes when gear was bought.
  const bought = (id: string) => { const noted = s.bought, done = buy(s, id); s.bought = noted; return done }
  return { s, ...all, buy: bought, save: () => saveProfile(s, disk.setItem) }
}
// The version before this one also writes its own copy, and knows nothing of
// a restore, of refused gear or of the other copies.
function liveTab(disk: Disk) {
  const tab = oldTab(disk)
  delete tab.s.restored
  return { ...tab, save: () => {
    tab.save()
    disk.setItem(olderKey, JSON.stringify({ ...tab.s, logs: tab.s.logs.map(l => ({ ...l, film: undefined, trace: [] })) }))
  } }
}
function newTab(disk: Disk) {
  const s = load(disk), shared = new SharedSave(s, disk.getItem(key), () => disk as any)
  shared.read(s)
  const all = deeds(s, true) as any
  // The game reads before it pays or sells anything.
  for (const [name, run] of Object.entries(all)) all[name] = (...a) => { shared.read(s); return (run as any)(...a) }
  return { s, shared, ...all, look: (hold = false) => shared.read(s, hold), save: (hold = false) => shared.write(s, hold) }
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
// Both spend the same credits. The one that the credits still covered stays,
// the other goes back, and no later save of the old tab brings it in unpaid.
const other = gear.find(g => g.s !== dear.s && g.price > 700 && g.price <= 1000)!
for (const open of [oldTab, liveTab]) for (const closed of [false, true]) {
  const disk = start(1010), old = open(disk)
  let a = newTab(disk)
  const has = (id: string) => [a.s, disk.saved].map(s => s.owned.includes(id) && s.equipped.includes(id))
  assert(a.buy(dear.id)); a.save()
  assert(old.buy(other.id)); old.save()
  if (closed) a = newTab(disk)
  a.look(); a.save()
  same(disk, a, 1010 - dear.price, 0, 'The same credits twice')
  assert.deepEqual([...has(dear.id), ...has(other.id)], [true, true, false, false])
  if (!closed) assert.deepEqual(a.shared.returned, [other.id], 'The player is told once')
  old.save(); a.look(); a.dive(500); a.save(); old.save(); a.look(); a.save()
  same(disk, a, 1510 - dear.price, 1, 'It was not bought later without a word')
  assert.deepEqual(has(other.id), [false, false])
  // Bought again with new credits it stays, also against tabs that refused it.
  const b = newTab(disk)
  a.dive(500); assert(a.buy(other.id)); a.save(); b.look(); b.save(); old.save(); b.look(); b.save()
  const last = newTab(disk)
  last.save()
  same(disk, last, 2010 - dear.price - other.price, 2, 'Bought again')
  assert.deepEqual(has(other.id), [true, true])
}
// The version before saved such a debt. Now the last purchase goes back.
{
  const disk = start(1010), live = liveTab(disk), left = 1010 - dear.price - other.price
  assert(left < 0)
  live.s.owned.push(dear.id, other.id); live.s.credits = left; live.save()
  const a = newTab(disk)
  a.save()
  same(disk, a, 1010 - dear.price, 0, 'An old debt')
  assert(a.s.owned.includes(dear.id) && !a.s.owned.includes(other.id))
  live.save(); a.look(); a.save()
  same(disk, a, 1010 - dear.price, 0, 'An old debt that an old tab saves again')
}
// An older tab saves when no new one is open. Dives keep replay and profile.
for (const open of [oldTab, liveTab]) {
  const disk = start(), old = open(disk), a = newTab(disk)
  for (let i = 0; i < 4; i++) { const log = a.dive(20 + i); log.film = [[i, 1, 2, 3]]; log.trace = [[i, 5, 6]]; a.save() }
  const swum = a.s.logs.map(l => [l.when, l.film, l.trace])
  old.dive(50, { code: 'FIM' }); old.save()
  assert.equal(disk.saved.logs.filter(l => l.film).length, 1, 'The older tab wrote over them')
  for (let visit = 0; visit < 2; visit++) {
    const next = newTab(disk)
    assert.deepEqual(next.s.logs.slice(1).map(l => [l.when, l.film, l.trace]), swum, 'Replays after an older tab saved last')
    assert(next.s.logs[0].film?.length)
    next.save()
    assert.equal(disk.saved.logs.filter(l => l.film?.length && l.trace.length).length, 5)
    old.save()
  }
}
// A restore stays, whichever older tab saves afterwards and whoever is open.
// Dives that tab finishes later are new progress and count.
for (const open of [oldTab, liveTab]) for (const closed of [false, true]) {
  const disk = start(5000), old = open(disk)
  old.dive(100, { target: 30 }); old.save()
  let a = newTab(disk)
  const backup = newTab(start(77))
  backup.dive(0, { target: 12 })
  for (const k of ['credits', 'owned', 'equipped', 'completed', 'logs', 'training']) a.s[k] = structuredClone(backup.s[k])
  a.s.restored = clock += 1000
  a.shared.restart(a.s); a.save()
  same(disk, a, 77, 1, 'Restored')
  for (let i = 0; i < 2; i++) {
    old.save()
    if (closed) a = newTab(disk)
    else { a.look(); assert(a.shared.behind, 'An idle tab has to save it once more'); a.save(); a.look(); assert(!a.shared.behind) }
    assert.deepEqual([a.s.credits, a.s.logs.map(l => l.target), a.s.restored], [77, [12], clock], 'The restore was undone')
  }
  const { xp } = a.s.training, late = old.dive(40, { code: 'FIM' })
  old.save()
  if (closed) a = newTab(disk)
  for (let i = 0; i < 2; i++) { a.look(); a.save(); old.save() }
  a.look(); a.save()
  same(disk, a, 117, 2, 'A dive after the restore')
  assert.equal(a.s.logs[0].when, late.when)
  assert.deepEqual([a.s.training.xp - xp, a.s.training.best], [late.training.gain, { CWTB: 12, FIM: 10 }])
}
// A tab that slept through both the restore and the older tab's save follows
// the restore, and knows that the save has lost it.
{
  const disk = start(5000), old = liveTab(disk), a = newTab(disk), slept = newTab(disk)
  Object.assign(a.s, { credits: 77, restored: clock += 1000 })
  a.shared.restart(a.s); a.save(); old.save()
  slept.look()
  assert.equal(slept.s.credits, 77)
  assert(slept.shared.behind)
  slept.save()
  same(disk, slept, 77, 0, 'Asleep during the restore')
}
// A dive that ends while a restore waits behind its scorecard counts too,
// even if the tab is then closed.
{
  const disk = start(500), a = newTab(disk), b = newTab(disk)
  b.dive(10); b.save()
  a.look()
  Object.assign(a.s, { credits: 77, logs: [], restored: clock += 1000 })
  a.shared.restart(a.s); a.save()
  b.look(true)
  deeds(b.s).dive(30, { code: 'FIM' }); b.save(true)
  assert.equal(b.s.logs.length, 2, 'The scorecard keeps its list')
  const next = newTab(disk)
  same(disk, next, 107, 1, 'The dive under the scorecard')
  b.look(); b.save(); a.look()
  same(disk, a, 107, 1, 'After the scorecard')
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
// The same with little money and three versions at once: what is owned is paid
// for, no dive is lost, and no credits appear or vanish.
let refusals = 0
for (let round = 0; round < 150; round++) {
  // Either one older tab, and new tabs that notice nothing until they are used.
  // Or two that write over each other, while a new tab hears of every save.
  const heard = round % 3 === 2, disk = start(900), said: string[] = []
  const olds = heard ? [oldTab(disk), liveTab(disk)] : [round % 3 ? oldTab(disk) : liveTab(disk)]
  let tabs = [newTab(disk)], earned = 900, dives = 0
  const shop = gear.filter(g => g.price > 250 && g.price < 900).slice(0, 14)
  const paidFor = (s) => earned - s.owned.reduce((sum, id) => sum + (gear.find(g => g.id === id)?.price || 0), 0)
  for (let step = 0; step < 14; step++, steps++) {
    const which = heard ? pick(5) : pick(5) < 2 ? 0 : 2, tab: any = olds[which] ?? tabs[pick(tabs.length)] ?? (tabs.push(newTab(disk)), tabs[0]), what = pick(7)
    said.push((which < 2 ? 'old ' + which : 'new') + ' ' + ['dive', 'buy', 'buy', 'click', 'open', 'close', 'look'][what])
    if (what === 0) { const pay = 20 + pick(200); earned += pay; dives++; tab.dive(pay); tab.save() }
    else if (what < 3) { tab.buy(shop[pick(shop.length)].id); tab.save() }
    else if (what === 3) tab.save()
    else if (what === 4 && tabs.length < 3) tabs.push(newTab(disk))
    else if (what === 5 && which > 1 && (!heard || tabs.length > 1)) tabs = tabs.filter(t => t !== tab)
    else if (which > 1) tab.look()
    // As syncTabs does in app.ts.
    if (heard && which < 2) for (const t of tabs) { t.look(); if (t.shared.behind) t.save() }
    if ((which > 1 || heard) && what < 4) assert(disk.saved.credits >= 0, 'Below zero after\n' + said.join(', '))
  }
  const last = newTab(disk), how = '\n' + said.join(', ')
  refusals += Object.keys(last.s.refused || {}).length
  assert(last.s.credits >= 0, 'Below zero after' + how)
  assert.equal(last.s.credits, paidFor(last.s), 'Credits and gear do not add up after' + how)
  assert.equal(last.s.logs.length, dives, 'Dives after' + how)
  assert(last.s.equipped.every(id => last.s.owned.includes(id)), 'Wears what it does not own after' + how)
  last.save()
  const again = newTab(disk)
  assert.deepEqual([again.s.credits, again.s.owned.toSorted()], [last.s.credits, last.s.owned.toSorted()], 'Another visit differs after' + how)
}
assert(refusals > 50, 'Hardly any purchase was contested: ' + refusals)
// A later version may ask another price. What was paid stays paid.
{
  const disk = start(), a = newTab(disk), item = gear.find(g => g.id === dear.id)!, { price } = item
  a.buy(dear.id); a.dive(80); a.save()
  for (const now of [price - 200, price + 200]) try {
    item.price = now
    assert.equal(newTab(disk).s.credits, 3080 - price, 'A new price changed the balance')
  } finally { item.price = price }
}
// Versions with two prices for the same gear, and a purchase in each. What was
// paid counts, whether the older tab noted the price or not, and whether or
// not a new tab was open. The balance and what is worn agree in every tab.
const at = <T>(item: typeof dear, now: number, work: () => T) => { const { price } = item; item.price = now; try { return work() } finally { item.price = price } }
function versions(open: (disk: Disk) => any, was: number, credits: number, closed: boolean, oldFirst: boolean) {
  const how = [open.name, was, credits, closed, oldFirst].join(' '), disk = start(credits), old = open(disk)
  let a = newTab(disk)
  const sell = () => {
    // The tab reads nothing before it sells, as if it had slept.
    assert(at(dear, was, () => open === newTab ? buy(old.s, dear.id) : old.buy(dear.id))); if (open !== newTab) delete old.s.spent }
  // The game notes the time, which decides whose purchase stands.
  const real = Date.now
  let now = real()
  Date.now = () => now += 1000
  try {
    if (oldFirst) sell()
    assert(a.buy(other.id)); a.save()
    if (!oldFirst) sell()
  } finally { Date.now = real }
  at(dear, was, () => saveProfile(old.s, disk.setItem))
  if (closed) a = newTab(disk)
  a.look(); a.save()
  const check = (s: any, when: string) => {
    const bill = (s.owned.includes(dear.id) ? was : 0) + (s.owned.includes(other.id) ? other.price : 0)
    assert.equal(s.credits, credits - bill, when + ' ' + how)
    assert(s.credits >= 0 && s.equipped.every((id: string) => s.owned.includes(id)), 'Wears gear that went back ' + how)
    assert.equal(s.owned.includes(dear.id) && s.owned.includes(other.id), credits >= was + other.price, 'What the credits cover ' + how)
    return bill
  }
  assert(check(a.s, 'After both bought') > 0)
  // The older tab comes back and saves all it knows once more, twice.
  for (let i = 0; i < 2; i++) {
    at(dear, was, () => saveProfile(old.s, disk.setItem))
    a.look(); a.save()
    check(a.s, 'The older tab again'); check(disk.saved, 'In the save')
    check(newTab(disk).s, 'At the next visit')
  }
  if (open === newTab) {
    at(dear, was, () => { old.look(); old.save() })
    check(old.s, 'In the older tab')
    a.look()
    assert.deepEqual([a.s.owned.toSorted(), a.s.equipped, a.s.credits], [old.s.owned.toSorted(), old.s.equipped, old.s.credits], 'Both tabs agree ' + how)
  }
}
for (const open of [newTab, oldTab, liveTab]) for (const by of [-200, -80, 200]) for (const credits of [1250, 4000])
  for (const closed of [false, true]) for (const oldFirst of [false, true]) versions(open, dear.price + by, credits, closed, oldFirst)
// Any order in two tabs with two price lists. What was earned is there, as
// credits or as gear at the price of the purchase that stands.
// The clock moves on, as two purchases of one item in the same millisecond
// would count as one.
let given = 0
const systemClock = Date.now
let instant = systemClock()
Date.now = () => ++instant
for (const by of [-150, 150]) for (let round = 0; round < 100; round++) {
  const disk = start(1500), tabs = [newTab(disk), newTab(disk)], paid: Record<string, number> = {}, said: string[] = []
  const shop = gear.filter(g => g.price > 250 && g.price < 900).slice(0, 14)
  let earned = 1500, dives = 0
  for (let step = 0; step < 16; step++, steps++) {
    const later = pick(2), tab = tabs[later], what = pick(5), g = shop[pick(shop.length)], { price } = g, list = shop.map(x => x.price)
    said.push(later + ['dive', 'buy', 'buy', 'save', 'look'][what])
    if (later) for (const [i, x] of shop.entries()) if (i % 3) x.price += by
    try {
      if (what === 0) { const pay = 20 + pick(200); earned += pay; dives++; tab.dive(pay); tab.save() }
      else if (what < 3) {
        const had = tab.s.owned.includes(g.id)
        if (buy(tab.s, g.id) && !had) paid[g.id + tab.s.bought[g.id]] = g.price
        tab.save()
      } else if (what === 3) tab.save()
      else tab.look()
      assert(tab.s.credits >= 0, 'Below zero after ' + said)
    } finally { shop.forEach((x, i) => x.price = list[i]) }
    assert.equal(g.price, price)
  }
  const { s } = tabs[0]
  tabs[0].look(); tabs[0].save()
  given += Object.keys(s.refused || {}).length
  assert.equal(s.credits + s.owned.reduce((sum, id) => sum + (paid[id + s.bought?.[id]] || 0), 0), earned, 'Two price lists, after ' + said)
  assert.equal(s.logs.length, dives)
  assert(s.equipped.every((id: string) => s.owned.includes(id)))
}
Date.now = systemClock
assert(given > 10, 'Hardly any purchase went back: ' + given)
// The same gear in both, at two prices. One of them was paid, not both.
for (const by of [-200, 200]) {
  const disk = start(), a = newTab(disk), old = newTab(disk)
  assert(a.buy(dear.id)); a.save()
  // It never read the save again before it sold.
  assert(at(dear, dear.price + by, () => buy(old.s, dear.id)))
  at(dear, dear.price + by, () => old.save())
  for (let i = 0; i < 2; i++) { a.look(); a.save(); old.look(); old.save() }
  assert.equal(a.s.credits + a.s.spent[dear.id], 3000, 'Paid once')
  assert([dear.price, dear.price + by].includes(a.s.spent[dear.id]))
  assert.deepEqual([old.s.credits, disk.saved.credits], [a.s.credits, a.s.credits])
}
// Gear from before prices were noted gets today's price once. No later price
// changes the balance, also when an old tab writes over the save.
{
  const disk = start(3000 - dear.price), item = dear
  disk.setItem(key, JSON.stringify({ ...disk.saved, owned: [item.id] }))
  const old = liveTab(disk), a = newTab(disk)
  a.save()
  assert.deepEqual(disk.saved.spent, { [item.id]: item.price })
  for (const now of [item.price - 300, item.price + 300, 0]) at(item, now, () => {
    old.save()
    const b = newTab(disk)
    b.dive(10); b.save(); b.look()
    assert.equal(b.s.credits + b.s.spent[item.id], 3000 + 10 * b.s.logs.length, 'A new price for old gear: ' + now)
  })
}
// More days of sightings in one tab are no other price.
{
  const disk = start(), old = oldTab(disk), a = newTab(disk)
  for (const day of [9000, 9001, 9002]) a.spot('0-1', day)
  a.save(); old.spot('0-1', 9002); assert(old.buy(dear.id)); old.save(); a.look(); a.save()
  same(disk, a, 3000 + 40 + 3 * 80 - dear.price, 0, 'Days of sightings')
  assert.equal(a.s.spent[dear.id], dear.price)
}
// No tab of this version is open, and two older ones save different dives.
// Each writes only what it knows. What the last one lacks is still there if
// this version had seen it, or if the other left its own copy. Otherwise it is
// written over for good, unless that tab is still open and saves again.
for (const [first, second, left] of [[oldTab, oldTab, 1], [oldTab, liveTab, 1], [liveTab, oldTab, 2], [liveTab, liveTab, 1]] as const) for (const swap of [false, true]) {
  const how = [first.name, second.name, swap].join(' '), disk = start(), before = newTab(disk)
  before.dive(100, { code: 'CNF' }); before.save()
  const pair = [first(disk), second(disk)], order = swap ? pair.toReversed() : pair
  const [one, two] = [pair[0], pair[1]].map((tab, i) => tab.dive(10 + i, { code: 'FIM', target: 11 + i }))
  for (const tab of order) tab.save()
  const there = names().map(name => JSON.parse(disk.getItem(name) || '{"logs":[]}').logs.map(l => l.when)).flat()
  const next = newTab(disk), whens = next.s.logs.map(l => l.when)
  assert.deepEqual(whens.toSorted(), [...new Set(there)].toSorted(), 'A record that was still there is missing: ' + how)
  // Whoever saved last is there, and so is the dive of this version.
  assert(whens.includes((order[1] === pair[0] ? one : two).when) && whens.includes(before.s.logs[0].when), how)
  // The dive of the first is there only by its own copy.
  const copied = [first, second][swap ? 1 : 0] === liveTab && [first, second][swap ? 0 : 1] === oldTab
  assert.equal(whens.length, copied ? 3 : 2, how)
  if (!swap) assert.equal(whens.length, 1 + left)
  assert.equal(next.s.credits, 3100 + (whens.includes(one.when) ? 10 : 0) + (whens.includes(two.when) ? 11 : 0), 'Credits follow the dives: ' + how)
  // The first tab was still open after all, and a click there brings it back.
  next.save(); order[0].save(); next.look(); next.save()
  same(disk, next, 3121, 3, 'Both older tabs saved again: ' + how)
  assert.equal(newTab(disk).s.logs.length, 3)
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
// The copy of the replays leaves room for tabs that cannot clear it, and goes
// first when a save or a photo needs the space.
{
  const disk = start(), a = newTab(disk), used = () => [...disk.data.values()].reduce((sum, text) => sum + text.length, 0)
  a.dive(10).film = Array(20000).fill([1, 2, 3, 4]); a.save()
  const whole = disk.data.get(replaysKey).length
  assert(whole > 180000)
  for (const [free, copied] of [[whole + 510000, true], [whole + 400000, false], [2000, false]] as const) {
    disk.data.delete(replaysKey)
    disk.room = used() + free
    const tab = newTab(disk)
    tab.save()
    assert.equal(!!disk.data.get(replaysKey), copied, free + ' free')
    assert.equal(disk.saved.logs[0].film.length, 20000, 'The copy cost a replay')
    if (copied) assert(disk.room - used() >= 500000, 'Too little left for an older tab')
    disk.room = Infinity
  }
  newTab(disk).save()
  globalThis.localStorage = disk as any
  disk.room = used() + 1000
  const picture = 'data:image/jpeg;base64,' + 'A'.repeat(5000)
  assert(savePhoto('0-1', picture) && disk.getItem(photoKey('0-1')) === picture && readPhoto('0-1') === picture, 'The copy cost a photo')
  assert.equal(disk.getItem(replaysKey), null)
  assert(disk.getItem(keptKey) && disk.saved.logs[0].film.length === 20000)
  // A save that grows takes the room of the copies before it drops a replay.
  disk.room = Infinity
  const b = newTab(disk)
  b.save()
  disk.room = used() + 1000
  b.dive(10).film = Array(5000).fill([1, 2, 3, 4]); b.save()
  assert.deepEqual(disk.saved.logs.map(l => l.film.length), [5000, 20000])
}
console.log('PASS · An old tab, new tabs, ' + steps + ' steps in any order: nothing lost, nothing paid twice')
