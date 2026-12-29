import assert from 'node:assert/strict'
import { Mesh, Group, MeshBasicMaterial, Box3, Vector3 } from 'three'
import { Monofin, ankleY, ankleZ, planform } from '../src/monofin.ts'
import { Athlete, Bifin } from '../src/diver.ts'
import { gear, fresh, buy, loadout, studioTiles, extraTiles, studioKit } from '../src/equipment.ts'
import { sphera } from '../src/eyewear.ts'
import { frameHeight } from '../src/fin-view.ts'
import { readFileSync } from 'node:fs'
import { events } from '../src/engine.ts'
// Use distinct finishes as in the water and the shop.
const paint = new Map()
const materials = { mat(...rgb) {
  const key = rgb.join('-')
  if (!paint.has(key)) paint.set(key, new MeshBasicMaterial())
  return paint.get(key)
} }
const near = (a, b, eps = 0.0001) => assert(Math.abs(a - b) < eps, a + ' vs ' + b)
const all = gear.filter((g) => g.s === 1)
const rendered = gear.filter(g => g.s <= 2 || g.s === 6 || (g.s === 10 && g.model >= 2))
assert.deepEqual([...studioTiles, ...extraTiles, sphera].sort(), rendered.map(g => g.id).sort())
for (const [file, tiles, columns, size] of [
  ['kit-studio-2', studioTiles, 4, 400], ['kit-pairs-masks', extraTiles, 6, 288],
] as const) {
  const studio = readFileSync(new URL('../docs/assets/' + file + '.webp', import.meta.url))
  assert.match(studio.toString('ascii', 8, 16), /^WEBPVP8[ X]$/)
  const extended = studio[15] === 88
  assert.equal(extended ? studio.readUIntLE(24, 3) + 1 : studio.readUInt16LE(26), columns * size)
  assert.equal(extended ? studio.readUIntLE(27, 3) + 1 : studio.readUInt16LE(28), tiles.length / columns * size)
  assert(studio.length < 550000)
}
// Verify identities after real equipment selection, including every color
// override, pool race and both VWT ascent styles. Replays store this kit.
let combinations = 0
for (const g of gear.filter(g => g.s < 2)) {
  const state = fresh(), preview = studioKit(g)
  state.credits = g.price
  assert(buy(state, g.id) && 'showPair' in preview)
  assert.equal(preview.showPair, g.s === 0)
  const variant = Number(g.id.split('-')[1])
  for (const ev of Object.values(events)) {
    if (ev !== events.VWT && ev.style !== (g.s ? 'mono' : 'bi')) continue
    for (let color = 0; color <= 5; color++) {
      state.tune = { color, vwtMono: g.s }
      const { perks } = loadout(state, ev)
      assert.equal(perks.finVariant, g.s ? variant : null)
      assert.equal(perks.bifinVariant, g.s ? null : variant)
      assert.equal(perks.finVariant, preview.finVariant)
      assert.equal(perks.bifinVariant, preview.bifinVariant)
      assert.equal(perks.finModel, preview.finModel)
      assert.equal(perks.fin, color ? perks.livery : preview.fin)
      combinations++
    }
  }
}
console.log(combinations + ' fin, accent and discipline combinations')
for (const finModel of [6, 7]) {
  const legacy = new Monofin(new Group(), { ...materials,
    laminate(ink, accent, stripes, taras) {
      assert(!stripes && !taras && ink === accent, 'Unidentified blade borrowed a print')
      return materials.mat(ink)
    },
  }, { finModel, livery: 0xf6da56 })
  legacy.root.traverse(m => m instanceof Mesh && m.geometry.dispose())
}
const outlines = new Set()
let framingChecks = 0
for (const item of all) {
  const state = fresh()
  state.credits = item.price
  assert(buy(state, item.id))
  const { perks } = loadout(state, events.CWT)
  const fin = new Monofin(new Group(), materials, perks, false)
  const pos = fin.object.geometry.attributes.position
  const size = new Box3().setFromObject(fin.root, true).getSize(new Vector3())
  // A yellow suit should never copy a different manufacturer's blade graphics.
  const fourX = ['1-7', '1-14'].includes(item.id)
  let printed = false
  const worn = new Monofin(new Group(), { ...materials,
    laminate(ink: number, accent: number, stripes: boolean, taras: boolean) {
      assert.equal(stripes, fourX, item.name)
      assert.equal(taras, item.id === '1-6', item.name)
      assert.equal(accent, fourX ? 0xf6da56 : ink, item.name)
      printed = stripes || taras
      return materials.mat(ink)
    }
  }, { ...perks, livery: 0xf6da56 })
  assert.equal(printed, fourX || item.id === '1-6', item.name)
  const wornSize = new Box3().setFromObject(worn.root, true).getSize(new Vector3())
  near(size.x, wornSize.x, .0003)
  near(size.y, wornSize.y, .0003)
  assert(worn.root.children.reduce((sum, m) => {
    assert(m instanceof Mesh)
    return sum + m.geometry.index.count / 3
  }, 0) < 14000)
  assert(worn.flexible.reduce((sum, piece) => sum + piece.rest.length / 3, 0) < 4900)
  worn.root.traverse(m => m instanceof Mesh && m.geometry.dispose())
  // Compare scale-independent outlines so scaling the 4X cannot masquerade
  // as another model. Sample both the flare and the taper at the tip.
  const signature = [7, 15, 22, 30, 40, 48, 50].map(row =>
    Math.round(pos.getX(row * 37 + 36) / size.x * 100)).join(',')
  assert(!outlines.has(signature), 'Repeated blade outline for ' + item.name)
  outlines.add(signature)
  if (item.id === '1-2') near(size.x, .71)
  if (item.id === '1-12') { near(size.x, .50); near(size.y, .54) }
  if (item.id === '1-13') { near(size.x, .70); near(size.y, .625) }
  if (item.id === '1-14') { near(size.x, .68); near(size.y, .71) }
  if (item.id === '1-6') {
    near(size.x, .70)
    near(size.y, .70)
  }
  assert(fin.root.children.length <= 10, item.name + ' has too many draw calls')
  assert(fin.flexible.length <= 5)
  for (const m of fin.root.children) {
    assert(m instanceof Mesh)
    const { attributes, index } = m.geometry
    assert(index.array.every(i => i < attributes.position.count))
    assert.equal(attributes.normal.count, attributes.uv.count)
    assert.equal(attributes.uv.count, attributes.position.count)
  }
  if (item.id === '1-5' || item.id === '1-8') {
    if (item.id === '1-5') {
      near(size.x, .72)
      near(size.y, .68)
    }
    // Measure the centre of two transverse sections before tapering at the toe.
    // The first rigid patch is the right upper, followed by the left.
    const upper = fin.root.children.find(m => m.frustumCulled)
    assert(upper instanceof Mesh)
    const p = upper.geometry.attributes.position
    const section = (row, get) => (get(row * 33 + 8) + get(row * 33 + 24)) / 2
    const delta = get => section(11, get) - section(3, get)
    near(Math.atan2(delta(i => p.getZ(i)), delta(i => p.getY(i))) * 180 / Math.PI,
      item.id === '1-5' ? 22 : 24, .01)
  }
  if (item.id === '1-7') {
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
  // Reproduce the clipped diagonal found during the phone review.
  for (const phase of [null, 0, 1.6, 3.2, 4.8]) {
    fin.flex(phase ?? 0, phase == null ? 0 : .97)
    for (const pitch of [-1.44, -.71, 0, .71, 1.44]) for (const yaw of [-.79, .79, 1.48]) {
      for (const aspect of [.8, 1, 310 / 293]) {
        const h = frameHeight(aspect, yaw, pitch, phase != null)
        for (let i = pos.count - 37; i < pos.count; i++) {
          const y = size.y / 2 - pos.getY(i), z = pos.getZ(i)
          const x = -pos.getX(i) * Math.cos(yaw) +
            Math.sin(yaw) * (Math.sin(pitch) * y + Math.cos(pitch) * z)
          assert(Math.abs(x) < h * aspect && Math.abs(Math.cos(pitch) * y - Math.sin(pitch) * z) < h)
          framingChecks++
        }
      }
    }
  }
  fin.root.traverse((m) => m instanceof Mesh && m.geometry.dispose())
}

// Check the actual deformed fins worn by the athlete. Match the distance
// between the outer rails and verify the short training fin fits its listing.
for (const item of gear.filter(g => g.s === 0)) {
  const saved = fresh()
  saved.credits = item.price
  assert(buy(saved, item.id))
  const { perks: kit } = loadout(saved, events.CWTB)
  const blade = new Bifin({ kit, sea: materials, finTrim: materials.mat(kit.fin) }, new Group())
  const tinted = new Bifin({ kit: { ...kit, livery: 0xf6da56 }, sea: materials,
    finTrim: materials.mat(0xf6da56) }, new Group())
  assert.equal(blade.fullHeel, item.brand !== 'Molchanovs')
  blade.flex(0, 0, 0)
  const p = blade.geo.attributes.position
  const width = p.getX(p.count - 1) - p.getX(p.count - 17)
  if (item.brand === 'Molchanovs') near(width, ['0-25', '0-28'].includes(item.id) ? .20 : .19)
  if (item.id === '0-7' || item.id === '0-43') {
    near(width, .195)
    near(blade.length, item.id === '0-7' ? .80 : .57)
  }
  if (item.id === '0-25') near(p.getY(p.count - 1), .58, .005)
  if (item.id === '0-28') near(blade.length, .57)
  for (let i = 0; i < 12; i++) {
    blade.flex(i * Math.PI / 6, 1, 0)
    tinted.flex(i * Math.PI / 6, 1, 0)
    for (const j of [0, 1]) assert.deepEqual(blade.stripes[j].geometry.attributes.position.array,
      tinted.stripes[j].geometry.attributes.position.array, item.id + ' changed shape with color')
    assert(p.array.every(Number.isFinite))
    near(p.getX(p.count - 1) - p.getX(p.count - 17), width)
  }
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
    ' different blade outlines, ' + framingChecks +
    ' tip projections, arc length, ankle alignment, replay reset and bifin switch',
)
