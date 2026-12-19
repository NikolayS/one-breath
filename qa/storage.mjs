import { fresh, buy } from '../docs/equipment.js'
import { restoreProfile, saveProfile, key } from '../docs/profile.js'
import assert from 'node:assert/strict'
const make = () => {
  const p = fresh()
  buy(p, '0-1')
  p.logs = Array.from({ length: 145 }, (_, n) => ({
    time: n,
    film: [[0, 1, 2]],
    trace: [[3, 4, 5]],
    card: 'white',
  }))
  return p
}
for (const quota of [30, 8, 4, 1, 0]) {
  const p = make(),
    balance = p.credits
  let data = null
  assert(
    saveProfile(p, (id, value) => {
      assert.equal(id, key)
      const obj = JSON.parse(value)
      if (obj.logs.filter((l) => l.film).length > quota)
        throw Object.assign(new Error(), { name: 'QuotaExceededError' })
      data = obj
    }),
  )
  assert.equal(data.logs.filter((l) => l.film).length, Math.min(15, quota))
  assert(data.logs.filter((l) => l.trace.length).length <= 100)
  assert.equal(data.credits, balance)
  assert.equal(data.equipped[0], '0-1')
  assert.equal(data.logs[144].time, 144)
}
const session = make()
assert.equal(fresh().rate, 1)
const oldSave = { ...session, rate: 2 }
const upgraded = restoreProfile(fresh(), oldSave)
assert.equal(upgraded.rate, 1)
assert.deepEqual(upgraded.logs, session.logs)
assert.deepEqual(upgraded.equipped, session.equipped)
for (const rate of [1, 3, 4]) assert.equal(restoreProfile(fresh(), { rate }).rate, rate)
upgraded.rate = 2
upgraded.rateChosen = true
let stored
assert(
  saveProfile(upgraded, (_, json) => {
    stored = JSON.parse(json)
  }),
)
assert.equal(restoreProfile(fresh(), stored).rate, 2)
console.log('PASS · Real-time default, legacy saves and explicit speed preferences')
assert.equal(
  saveProfile(session, () => {
    throw new Error('denied')
  }),
  false,
)
assert(session.logs[144].film)
console.log('PASS · Purchase persistence, five storage capacities and blocked storage')
