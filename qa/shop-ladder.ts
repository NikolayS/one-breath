// bun qa/shop-ladder.ts
// In the shop, more money buys more. The strongest gear also asks for a
// level that takes tens of dives, and a beginner cannot start near the top.
// Whoever bought something under the old numbers keeps it as good as it was.
import assert from 'node:assert/strict'
import * as shop from '../src/equipment.ts'
import { events } from '../src/engine.ts'
import { key, restoreProfile } from '../src/profile.ts'
import { SharedSave } from '../src/tabs.ts'
import { fitness } from '../src/training.ts'

const { fresh, gear, loadout, slots } = shop
const { needs, gain } = shop as any
const faults: string[] = []
const say = (ok: boolean, text: string) => { if (!ok) faults.push(text) }
for (const [s, [slot, , , most]] of slots.entries()) {
  const items = gear.filter(g => g.s === s && g.price).sort((a, b) => a.price - b.price), wrong = items.filter((g, i) => i && g.val < items[i - 1].val)
  say(!wrong.length, `${slot}: ${wrong.length} of ${items.length} cost more and give less, such as ${wrong[0]?.name}`)
  say(items.at(-1)!.val === most && items[0].val <= .7 * most, slot + ': the cheapest is as good as the best')
}
assert(!faults.length, faults.join('\n'))
// XP 100 is one level. Every dive a white card makes level 12 about dive 22.
const atLevel = (level: number) => ({ ...fresh(), credits: 9999, training: { ...fresh().training, xp: 100 * (level - 1) } })
for (const [s, [slot, , , most]] of slots.entries()) {
  const items = gear.filter(g => g.s === s && g.price).sort((a, b) => a.price - b.price)
  for (const [i, g] of items.entries()) {
    assert(!i || needs(g) >= needs(items[i - 1]), g.name + ' is open before a weaker one')
    assert(needs(g) > 1 || g.val <= Math.max(1, .34 * most), slot + ': a beginner can have +' + g.val + '% at once')
    assert(needs(g) <= 12, g.name + ' stays out of reach')
  }
  assert.equal(needs(items.at(-1)!), 12, slot)
}
// The button of the shop holds to it, with any number of credits.
const app = await Bun.file(new URL('../src/app.ts', import.meta.url)).text()
const handler = app.match(/  if \(a === 'buy'\) \{\n[\s\S]*?\n  \}\n/)![0]
function press(state: any, id: string) {
  const said: string[] = []
  const names = { a: 'buy', b: id, state, page: {}, saved: { read() {} }, save() {}, close() {}, returnToPage() {}, shop() {}, shopSlot: 0, shopQuery: '', shopFilter: '', shopBrand: '',
    notify: (text: string) => said.push(text), gear, buy: shop.buy, needs, fitness }
  new Function(...Object.keys(names), new Bun.Transpiler({ loader: 'ts' }).transformSync('function run(){' + handler + '}') + '\nrun()')(...Object.values(names))
  return said.join()
}
const top = gear.filter(g => g.s === 0).sort((a, b) => b.val - a.val)[0], low = atLevel(needs(top) - 1), high = atLevel(needs(top))
assert(/level 12/i.test(press(low, top.id)) && !low.owned.includes(top.id) && low.credits === 9999, 'The best fins sold to level 11')
press(high, top.id)
assert(high.owned.includes(top.id) && high.credits === 9999 - top.price)

// The old Wettie fins gave 11% for 200 credits. An owner keeps that.
const wettie = gear.find(g => g.id === '0-24')!, event = events.CWTB
const old: any = { ...fresh(), credits: 321, owned: [...fresh().owned, wettie.id], equipped: fresh().equipped.with(0, wettie.id) }
delete old.earlier
const propulsion = (state: any) => Math.round(100 * loadout(state, event).perks.speed!)
let kept = restoreProfile(fresh(), JSON.parse(JSON.stringify(old)))
assert.equal(propulsion(kept), 11, 'An owner lost propulsion')
assert.equal(kept.credits, 321)
kept = restoreProfile(fresh(), JSON.parse(JSON.stringify(kept)))
assert.equal(propulsion(kept), 11, 'Lost at the second start')
assert.equal(gain(kept, wettie), 11)
const today = { ...fresh(), credits: 2000 }
shop.buy(today, wettie.id)
assert(propulsion(today) === wettie.val && wettie.val < 4)
assert.equal(propulsion(restoreProfile(fresh(), JSON.parse(JSON.stringify(today)))), wettie.val, 'Bought today, and better after a restart')
// The same with two tabs, one of them from the version before.
const disk = new Map<string, string>([[key, JSON.stringify(old)]])
const store = { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, text: string) => { disk.set(k, text) } }
const mine = restoreProfile(fresh(), JSON.parse(disk.get(key)!)), tab = new SharedSave(mine, disk.get(key)!, () => store as any)
mine.credits += 900
const euros = gear.find(g => g.id === '0-9')!
assert(shop.buy(mine, euros.id))
tab.write(mine)
assert.equal(propulsion(mine), euros.val)
// It writes all it knows, and it knows nothing of today's fins.
disk.set(key, JSON.stringify(old))
tab.read(mine)
assert(mine.owned.includes(euros.id) && mine.owned.includes(wettie.id))
assert.deepEqual([gain(mine, wettie), gain(mine, euros)], [11, euros.val], 'After an older tab saved')
// It restores a backup while a sheet is open here, which waits for the sheet.
// A dive finished here meanwhile joins, and the restored fins stay as good.
const sheet = restoreProfile(fresh(), {}), waiting = new SharedSave(sheet, disk.get(key)!, () => store as any)
sheet.logs = [{ code: 'CWTB', site: 0, card: 'white', target: 10, result: 10, time: 60, when: 2000, credits: 20, points: 10, trace: [], reason: '' }] as any
disk.set(key, JSON.stringify({ ...old, restored: 1000 }))
assert(waiting.write(sheet, true))
const waited = restoreProfile(fresh(), JSON.parse(disk.get(key)!))
assert.deepEqual([waited.logs.length, waited.credits, gain(waited, wettie)], [1, 341, 11], 'After an older tab restored a backup')
console.log('PASS · Shop ladder ·', slots.length, 'categories, the best fins at level', needs(top), 'for', top.price, 'credits, earlier gear as good as before')
