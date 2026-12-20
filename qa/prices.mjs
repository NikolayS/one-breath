import assert from 'node:assert/strict'
import { buy, fresh, gear } from '../docs/equipment.js'
import { restoreProfile } from '../docs/profile.js'

// Keep the four Molchanovs listings on the same scale, rounded to five credits.
for (const [id, name, usd] of [
  ['1-7', 'PRO Monofin 4X Carbon', 1050],
  ['0-6', 'PRO Bifins 3 Carbon', 800],
  ['10-2', 'CORE Buoy', 190],
  ['7-5', 'CORE Silicone', 45],
]) {
  const item = gear.find(g => g.id === id)
  assert.equal(item.brand, 'Molchanovs')
  assert.equal(item.name, name)
  assert.equal(item.price, Math.round(usd * 2000 / 1050 / 5) * 5, name)
}

const starter = fresh()
const accessories = ['Buoys', 'Lanyards', 'Snorkels', 'Nose clips', 'Belts']
for (const item of gear) {
  const { id, price, slot } = item
  assert(Number.isSafeInteger(price) && price >= 0 && price % 5 === 0, id)
  assert.equal(price === 0, starter.owned.includes(id), id)
  if (!price) continue
  if (accessories.includes(slot)) assert(price < starter.credits / 2, item.name)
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
