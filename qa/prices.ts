import assert from 'node:assert/strict'
import { buy, creditPrice, fresh, gear, slots } from '../src/equipment.ts'
import { restoreProfile } from '../src/profile.ts'

// Keep the four Molchanovs listings on the same scale, rounded to five credits.
for (const [id, name, usd] of [
  ['1-7', 'PRO Monofin 4X Carbon', 1050],
  ['0-6', 'PRO Bifins 3 Carbon', 800],
  ['10-2', 'CORE Buoy', 190],
  ['7-5', 'CORE Silicone', 45],
] as const) {
  const item = gear.find(g => g.id === id)
  assert.equal(item.brand, 'Molchanovs')
  assert.equal(item.name, name)
  assert.equal(item.price, Math.round(usd * 2000 / 1050 / 5) * 5, name)
}

const starter = fresh()
// Simple independent cross-checks on currency direction and rounding.
for (const [currency, amount, credits] of [
  ['EUR', 109, 220], ['GBP', 229.99, 560], ['AUD', 669.99, 825],
  ['NZD', 198, 200], ['CAD', 1300, 1715], ['JPY', 9900, 115],
  ['TWD', 1050, 60], ['BRL', 260, 85],
] as const) assert.equal(creditPrice({ currency, amount }), credits, currency)
const estimates = new Set(['0-11', '0-16', '0-21', '0-22', '6-1', '7-1', '7-2', '7-3'])
const models = new Set()
for (const [slot, last] of [24, 11, 29, 15, 21, 3, 2, 5, 2, 2, 2, 2].entries()) {
  const items = gear.filter(g => g.s === slot)
  for (let i = 0; i <= last; i++) assert(items.some(g => g.id === slot + '-' + i), 'Missing saved product')
  assert(items.length > last + 1, 'No expansion in ' + slots[slot][0])
}
const accessories = ['Lanyards', 'Snorkels', 'Nose clips', 'Belts']
for (const item of gear) {
  const { id, price, slot } = item
  const key = item.brand + ' ' + item.name
  assert(!models.has(key), key)
  models.add(key)
  assert.equal(slot, slots[item.s][0])
  assert(item.val >= 0 && item.val <= slots[item.s][3], id)
  assert(item.art >= 0 && item.art <= 8, id)
  assert(Number.isSafeInteger(price) && price >= 0 && price % 5 === 0, id)
  assert.equal(price === 0, starter.owned.includes(id), id)
  if (!price) continue
  const { amount, source, currency, note, estimated } = item.listing
  assert(amount > 0 && Number.isFinite(amount) && /^[A-Z]{3}$/.test(currency), id)
  assert.equal(new URL(source).protocol, 'https:', id)
  assert.equal(estimated, estimates.has(id), id)
  if (estimated) assert(note.length > 10)
  assert.equal(price, creditPrice(item.listing))
  if (accessories.includes(slot)) assert(price < starter.credits / 2, item.name)
  if (slot === 'Buoys') assert(price < starter.credits, item.name)
  const state = { ...fresh(), credits: price - 1 }
  const before = structuredClone(state)
  assert.equal(buy(state, id), false, id)
  assert.deepEqual(state, before)
  state.credits++
  assert(buy(state, id))
  assert.equal(state.credits, 0)
  assert.equal(state.equipped[item.s], id)
}

// A player who already has the buoy keeps it, even with no money for a new one.
const saved = { ...starter, credits: 17, owned: [...starter.owned, '10-2'] }
const restored = restoreProfile(fresh(), saved)
assert(buy(restored, '10-2'))
assert.equal(restored.credits, 17)
assert.equal(restored.owned.filter(id => id === '10-2').length, 1)
assert.equal(restored.equipped[10], '10-2')
console.log('Shop prices, exact budgets and saved ownership passed for ' + gear.length + ' items.')
