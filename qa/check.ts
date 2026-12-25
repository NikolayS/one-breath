import assert from 'node:assert/strict'
import { events, Dive, range } from '../src/engine.ts'
import { gear, slots, loadout, buy, fresh, extendKit, applies } from '../src/equipment.ts'
import { sites, tour } from '../src/world.ts'
import { records } from '../src/records.ts'
import { brands } from '../src/brands.ts'
import { athletes } from '../src/athletes.ts'
import { packaged } from './packaged.ts'
const base = fresh(),
  pro = fresh()
pro.credits = 200000
pro.completed = tour.map((x) => x.id)
for (const item of gear) {
  const money = pro.credits
  assert(buy(pro, item.id))
  assert.equal(pro.credits, money - item.price)
  assert(buy(pro, item.id))
  assert.equal(pro.credits, money - item.price)
  assert.equal(pro.equipped[item.s], item.id)
  if (item.brand !== 'One Breath') assert(item.ref, item.brand)
}
const older = fresh()
older.equipped.length = older.owned.length = 9
assert.deepEqual(extendKit(older).equipped, base.equipped)
for (const brand of brands)
  assert(
    gear.some((g) => g.brand === brand.name),
    'Missing ' + brand.name,
  )
for (let s = 0; s < slots.length; s++) {
  const best = gear.filter((g) => g.s === s).sort((a, b) => b.val - a.val)[0]
  buy(pro, best.id)
  assert(Object.values(events).some((e) => applies(s, e)))
}
for (const e of Object.values(events))
  assert(Object.values(loadout(pro, e).perks).every((x) => x === null || Number.isFinite(x)))
const poor = { ...fresh(), credits: 0 }
assert.equal(buy(poor, '0-2'), false)
for (const s of sites)
  for (const file of [s.water, s.hero])
    assert(packaged(file), file)
assert.equal(new Set(gear.map((g) => g.id)).size, gear.length)
assert.equal(slots.length, pro.equipped.length)
for (const collection of [records, athletes, brands])
  for (const row of collection) {
    assert(row.name.length > 1)
    assert.match(row.source, /^https?:\/\//)
  }
export function run(
  code,
  target,
  kit = base,
  coast = 18,
  site = sites[0],
  assist = false,
  scenario = '',
  hz = 90,
) {
  const opts = { code, target, site, perks: loadout(kit, events[code], site).perks, mode: 'Competition', assist }
  const d = new Dive(opts)
  d.start()
  for (let i = 0; i < 1250 * hz && !d.finished; i++) {
    if (d.fillDue && scenario !== 'miss') d.chargeFill()
    if ((d.ears > 0.73 || d.check > 0) && scenario !== 'miss') d.equalize()
    if (
      d.phase === 'plate' ||
      (d.phase === 'wall' && (!d.sprint || d.energy > 66)) ||
      (scenario === 'early' && d.phase === 'down' && d.d > 5)
    )
      d.turn()
    if (d.phase === 'protocol' && scenario !== 'timeout') d.signal(scenario === 'wrong' ? 2 : d.protocol)
    const held = d.sta
      ? d.focus < 0.5
      : d.pool
        ? d.sprint || d.v < d.maxSpeed * 0.89
        : d.up
          ? d.d > 6 || d.v > -0.38
          : d.d < coast || d.v < 0.36
    d.tick(1 / hz, Boolean(held))
    assert(Number.isFinite(d.energy + d.t + d.d + d.v))
    assert(d.d >= 0 && d.d <= d.target + 0.01)
  }
  return d
}
// Taupō mixes in winter at 11 °C, four degrees below this line's surface.
for (const [site, delta] of [
  [20, -4],
  [19, -8],
  [12, -1],
  [21, 6],
  [15, 0],
]) {
  const d = new Dive({ site: sites[site], code: 'CWTB', target: 20 })
  const top = d.temperature
  d.d = 20
  assert.equal(d.temperature - top, delta)
}
let count = 0
for (const [id, e] of Object.entries(events)) {
  const [min, max, step, normal] = range(id, 150)
  for (const val of [min, normal])
    for (let assist of [true, false]) {
      const d = run(id, val, base, 18, sites[e.pool ? 4 : 0], assist)
      assert.equal(d.card, 'white', id + ' default ' + val + ' ' + d.reason)
      assert(d.coins > 0)
      count++
    }
  const d = run(id, min, base, 18, sites[e.pool ? 4 : 0], false, '', 30)
  const other = run(id, min, base, 18, sites[e.pool ? 4 : 0], false, '', 120)
  assert(Math.abs(other.t - d.t) < 1.5, id + ' dt drift')
  const highest = range(id, sites[0].limit)[1]
  const choices = [13, 19, 28, 300].map((p) => run(id, highest, pro, p, sites[e.pool ? 4 : 0], true))
  assert(
    choices.some((d) => d.card === 'white'),
    id + ' inaccessible maximum ' + highest,
  )
  count++
  if (process.argv.includes('--matrix')) {
    const stage = e.pool ? sites[4] : sites[0]
    const row = []
    for (const kit of [base, pro]) {
      for (let goal of [e.pool ? normal : 60, max]) {
        const runs = [13, 19, 28, 300].map((p) => run(id, goal, kit, p, stage, true))
        const winner = runs.sort((a, b) => b.energy - a.energy)[0]
        row.push([goal, winner.card, Math.round(winner.energy) + '%', Math.round(winner.t) + 's'].join(' '))
      }
    }
    console.log(id, row.join(' | '))
  }
}
for (let s of tour) {
  const d = run(s.code, s.target, pro, 19, sites[s.site], false)
  assert.equal(d.card, 'white', 'Tour ' + s.title + ' ' + d.reason)
  count++
}
for (let s of sites)
  for (let [code, e] of Object.entries(events)) {
    if (!!e.pool !== s.pool) continue
    const d = run(code, range(code, s.limit)[3], base, 20, s, true)
    assert.equal(d.card, 'white', s.name + ' ' + code + ' ' + d.reason)
    count++
  }
for (const [scenario, card] of [
  ['wrong', 'red'],
  ['timeout', 'red'],
  ['early', 'yellow'],
  ['miss', 'yellow'],
]) {
  const d = run('CWTB', 30, base, 19, sites[0], false, scenario)
  assert.equal(d.card, card)
  count++
}
console.log(
  'PASS · ' +
    count +
    ' outcomes, ' +
    sites.length +
    ' sites, ' +
    gear.length +
    ' items, ' +
    athletes.length +
    ' athletes, ' +
    records.length +
    ' marks, ' +
    brands.length +
    ' brands',
)
