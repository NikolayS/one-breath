import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { stock, tuning, thickness, weights } from '../src/balance.ts'
import { liftProfile, balanceReport } from '../src/balance-panel.ts'
import { SurfacePlan } from '../src/at-buoy.ts'
import { fresh, loadout, buy } from '../src/equipment.ts'
import { restoreProfile, saveProfile } from '../src/profile.ts'
import { strokeControl } from '../src/glide.ts'
import { sites } from '../src/world.ts'
import { trial } from '../src/studio.ts'
import { cameraScene } from './camera-scene.ts'

const state = fresh()
function diver(code, id, tune = {}, target = 40) {
  const site = sites[id]
  const { perks } = loadout({ ...state, tune }, events[code], site)
  return new Dive({ site, code, perks, target, assist: true, mode: 'World tour' })
}
const near = (x, y) => assert(Math.abs(x - y) < 1e-6, x + ' vs ' + y)
assert.deepEqual(tuning({ suitMm: NaN, freshKg: '0', neckKg: -1, poolMm: 30, saltKg: 22 }), stock)
assert.deepEqual(tuning({ trim: -1, neoprene: 1 }), { ...stock, suitMm: 4, poolMm: 2, saltKg: 2.5, freshKg: .5 })
for (const id of [0, 2, 20, 31]) {
  const d = diver('CWTB', id)
  near(d.buoyancyAt(15), 0)
  const thick = diver('CWTB', id, { suitMm: 5 })
  const extra = depth => thick.buoyancyAt(depth) - d.buoyancyAt(depth)
  assert(extra(0) > extra(15) && extra(15) > extra(25) && extra(25) > 0)
  const heavy = diver('CWTB', id, { saltKg: 4, freshKg: 2 })
  assert(heavy.buoyancyAt(15) < -8)
  near(d.buoyancyAt(25) - heavy.buoyancyAt(25), d.buoyancyAt(0) - heavy.buoyancyAt(0))
}
const layers = diver('CWT', 2, { freshKg: 0 })
const profile = liftProfile(layers)
assert.equal(profile.roots.length, 2, 'first neutral and reversal through the halocline')
for (const x of profile.roots) assert(Math.abs(layers.buoyancyAt(x)) < .04)
assert.deepEqual(liftProfile(diver('CWT', 0, { saltKg: 0, suitMm: 7 })).roots, [])
assert.equal(trial(state, { suitMm: 7, saltKg: 0 }, 'CNF', 0).complete, false)
assert.equal(trial(state, { freshKg: 0, saltKg: 4 }, 'CWT', 2).kit.perks.beltKg, 0)
assert.equal(trial(state, { freshKg: 0, saltKg: 4 }, 'CWT', 0).kit.perks.beltKg, 4)
for (const site of [0, 2, 20]) {
  const pair = trial(state, {}, 'VWT', site)
  const mono = trial(state, { vwtMono: 1 }, 'VWT', site)
  assert(pair.complete && mono.complete)
  assert(pair.style === 'bi' && mono.style === 'mono')
  near(pair.dive.rideSeconds, mono.dive.rideSeconds)
  assert.deepEqual(pair.lift, mono.lift)
  assert(mono.time < pair.time)
}

const original = diver('DYNB', 4, {}, 75)
const plan = new SurfacePlan(original, state)
Object.assign(plan.tune, { poolBeltKg: 1.25, neckKg: 2.5 })
assert.equal(state.tune, undefined)
assert.equal(original.gear.neckKg, stock.neckKg)
assert(plan.changed && !plan.leaveTour)
const { changes, next } = plan.build()
assert.equal(next.opts.mode, 'World tour')
near(next.buoyancy, original.buoyancy)
near(plan.preview().lane.pitch, next.lane.pitch)
assert(next.lane.pitch < -.1 && next.lane.penalty > original.lane.penalty)
let saved
saveProfile({ ...state, ...changes }, (_, value) => { saved = value })
const restored = restoreProfile(fresh(), JSON.parse(saved))
for (const code of ['DYN', 'DYNB', 'DNF', '2×50', '16×50', 'STA', 'CNF']) {
  const e = events[code]
  const { perks } = loadout(restored, e, sites[e.pool ? 4 : 0])
  const lane = e.pool && code !== 'STA'
  assert.equal(perks.neckKg, lane ? 2.5 : 0)
  assert.equal(perks.beltKg, lane ? 1.25 : e.pool ? 0 : stock.saltKg)
  assert.equal(!!perks.collar, !!lane)
}
plan.discipline('STA')
assert.equal(plan.preview().lane, null)
assert.equal(plan.preview().gear.neckKg, 0)
plan.discipline('DYN')
assert.equal(plan.preview().gear.neckKg, 2.5)
original.start()
assert.equal(plan.build(), null)
const pro = { ...fresh(), credits: 10000, tune: { poolBeltKg: 0, neckKg: 0 } }
assert(buy(pro,'7-1') && buy(pro,'8-1'))
const zero = loadout(pro, events.DYN).perks
assert(!zero.eff && !zero.glide && !zero.collar, 'no bonuses from removed weights')
pro.tune = { neckKg: 2, poolBeltKg: 1 }
const weighted = loadout(pro, events.DYN).perks
assert(weighted.eff && weighted.glide && weighted.collar)

// Move the same mass along the body. The applied torques should change
// coasting and reserve but cannot propel a stationary swimmer forward.
function glide(tune) {
  const d = diver('DYNB', 4, tune, 75)
  const w = cameraScene(0, d.gear)
  w.dive = d
  d.start()
  d.tick(3, false)
  d.v = 0
  d.motion(1/90, 0)
  near(d.v, 0)
  d.v = 2
  for (let i = 0; i < 450; i++) d.tick(1 / 90, false)
  w.time = 5
  w.render(0)
  const p = w.player
  near(p.root.rotation.x, Math.PI / 2 + d.lane.pitch)
  near(p.root.position.y, -1.23 + d.lane.offset)
  assert.equal(p.waist.children.length > 0, d.gear.beltKg > 0)
  assert.equal(p.neck.children.length > 0, d.gear.neckKg > 0)
  near(p.suit.uniforms.foamOffset.value, (d.gear.suitMm / (1 + .6 * (d.pressure - 1)) - 3) / 1000)
  return d
}
const level = glide({})
const legs = glide({ neckKg: 0, poolBeltKg: 3.75 })
const head = glide({ neckKg: 5 })
assert(level.d > legs.d && level.energy > legs.energy)
assert(head.lane.pitch > 0 && head.lane.offset < 0)
assert(glide({ neckKg: 0 }).lane.offset > 0)
assert(glide({ poolMm: 5 }).buoyancy > 0)
for (const code of ['DYNB', 'DYN', 'DNF']) {
  const standard = trial(state, {}, code, 4)
  const split = trial(state, changes.tune, code, 4)
  assert(standard.complete && split.complete && standard.time < split.time && standard.reserve > split.reserve)
}
let fits = 0
for (const poolMm of thickness) for (const neckKg of weights) for (const poolBeltKg of weights) {
  const d = diver('DYNB', 4, { poolMm, neckKg, poolBeltKg })
  assert(Number.isFinite(d.buoyancy + d.lane.offset + d.lane.pitch + d.lane.penalty))
  assert(Math.abs(d.lane.pitch) < .29 && Math.abs(d.lane.offset) < .38)
  fits++
}

for (const id of [2, 20]) for (const hz of [30, 90, 120]) {
  const d = diver('CNF', id, { suitMm: 1, freshKg: 5 })
  assert.match(balanceReport(d), /stall on ascent/)
  const control = strokeControl(d)
  d.start()
  for (let i = 0; i < 90 * hz && !d.finished; i++) {
    if (d.fillDue) assert(d.chargeFill())
    if (d.phase === 'plate') d.turn()
    control.tick(d, 1 / hz, true)
  }
  assert(d.intervention && !d.blackout && d.energy > 0 && d.card === 'red')
  assert.equal(d.failurePhase, 'up')
}
console.log('PASS · ' + fits + ' pool fits, animated trim, venue weights, gear swaps, lift curves and stalled returns')
