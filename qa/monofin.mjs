import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial, Box3, Vector3 } from '../docs/assets/three.module.min.js'
import { Monofin, ankleY, ankleZ, planform } from '../docs/monofin.js'
import { Athlete } from '../docs/diver.js'
import { gear, fresh, buy, loadout } from '../docs/equipment.js'
import { events } from '../docs/engine.js'
// Use distinct finishes as in the water and the shop.
const paint = new Map()
const materials = { mat(...rgb) {
  const key = rgb.join('-')
  if (!paint.has(key)) paint.set(key, new MeshBasicMaterial())
  return paint.get(key)
} }
const near = (a, b, eps = 0.0001) => assert(Math.abs(a - b) < eps, a + ' vs ' + b)
const all = gear.filter((g) => g.s === 1)
for (const item of all) {
  const state = fresh()
  state.credits = item.price
  assert(buy(state, item.id))
  const { perks } = loadout(state, events.CWT)
  const fin = new Monofin(new Group(), materials, perks, false)
  const pos = fin.object.geometry.attributes.position
  assert(fin.root.children.length <= 10, item.name + ' has too many draw calls')
  assert(fin.flexible.length <= 5)
  for (const m of fin.root.children) {
    const { attributes, index } = m.geometry
    assert(index.array.every(i => i < attributes.position.count))
    assert.equal(attributes.normal.count, attributes.uv.count)
    assert.equal(attributes.uv.count, attributes.position.count)
  }
  if (item.id === '1-5') {
    const size = new Box3().setFromObject(fin.root, true).getSize(new Vector3())
    near(size.x, .72)
    near(size.y, .68)
    // Measure the centre of two transverse sections before tapering at the toe.
    // The first rigid patch is the right upper, followed by the left.
    const upper = fin.root.children.find(m => m.frustumCulled)
    const p = upper.geometry.attributes.position
    const section = (row, get) => (get(row * 33 + 8) + get(row * 33 + 24)) / 2
    const delta = get => section(11, get) - section(3, get)
    near(Math.atan2(delta(i => p.getZ(i)), delta(i => p.getY(i))) * 180 / Math.PI, 22, .01)
  }
  if (item.id === '1-7') {
    const size = new Box3().setFromObject(fin.root, true).getSize(new Vector3())
    near(size.y, 0.73)
    near(size.x, 0.7)
    near(pos.getY(pos.count - 19), 0.7115)
    near(planform(1, 0.4)[0], 0.29, 0.007)
    near(planform(1, 0.88)[0], 0.35)
    // Successive samples along each half should flare symmetrically.
    for (let row = 0; row <= 50; row++) {
      const left = row * 37,
        right = left + 36
      near(pos.getX(left), -pos.getX(right))
      near(pos.getY(left), pos.getY(right))
      if (row) assert(pos.getY(left) > pos.getY(left - 37))
    }
  }
  for (let i = 0; i <= 24; i++) {
    fin.flex((i * Math.PI) / 12, 1, i === 24 ? 1 : 0)
    for (const { geometry, rest } of fin.flexible) {
      const p = geometry.attributes.position.array
      assert(p.every(Number.isFinite) && geometry.attributes.normal.array.every(Number.isFinite), item.name)
      for (let j = 0; j < p.length; j += 3)
        if (rest[j + 1] <= 0.34) {
          assert.equal(p[j + 1], rest[j + 1])
          assert.equal(p[j + 2], rest[j + 2])
        }
    }
    // Inextensible centerline, including a turn and both halves of a kick.
    const back = fin.reverse.geometry.attributes.position
    // The outside skin stretches slightly in a bend. Measure the neutral plane.
    const midY = (k) => (pos.getY(k) + back.getY(k)) * 0.5,
      midZ = (k) => (pos.getZ(k) + back.getZ(k)) * 0.5
    let arc = 0
    for (let row = 1; row <= 50; row++) {
      const ix = row * 37 + 18
      arc += Math.hypot(midY(ix) - midY(ix - 37), midZ(ix) - midZ(ix - 37))
    }
    near(arc, fin.flexible[0].rest[(pos.count - 19) * 3 + 1] - pos.getY(18), 0.001)
  }
  fin.flex(0, 0)
  for (const { geometry, rest } of fin.flexible)
    geometry.attributes.position.array.forEach((x, i) => near(x, rest[i], 1e-6))
  fin.root.traverse((m) => m.geometry?.dispose())
}

const state = fresh()
state.credits = 2000
assert(buy(state, '1-7'))
for (const code of ['CWT', 'DYN', '2×50']) {
  const actor = new Athlete(new Group(), materials, loadout(state, events[code]).perks)
  for (let i = 0; i <= 75; i++) {
    actor.animate({
      style: events[code].style,
      cycle: i / 75,
      power: 1,
      turn: Math.sin((i / 75) * Math.PI),
      pool: events[code].pool,
    })
    assert(actor.monoRoot.visible && actor.mono.model === 7)
    for (const leg of actor.legs) {
      const heel = actor.mono.root.localToWorld(new Vector3(-leg.side * 0.067, ankleY, ankleZ))
      near(heel.distanceTo(leg.c), 0)
      assert(!leg.end.visible)
    }
  }
  actor.animate({ style: 'bi', cycle: 0.2, power: 1 })
  assert(!actor.monoRoot.visible && actor.legs.every((l) => l.end.visible && l.blade.object.visible))
}
console.log(
  'PASS · ' +
    all.length +
    ' monofins, 4X and Hyper Carbon geometry, blade arc length, dual ankle alignment, replay reset and bifin switch',
)
