import assert from 'node:assert/strict'
import { Group, Box3, MeshBasicMaterial, Vector3 } from 'three'
import { SurfacePlan, depthChoices, buoyControls } from '../src/at-buoy.ts'
import { Dive, events, range } from '../src/engine.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { stowFins } from '../src/diver.ts'
import { SurfaceSwim } from '../src/drift.ts'

function prepare(site, state = fresh()) {
  const code = site.pool ? 'DYNB' : 'CWTB'
  return new Dive({ site, code, target: range(code, site.limit)[3], system: 'CMAS',
    assist: true, mode: state.mode, perks: loadout(state, events[code], site).perks })
}
let trials = 0
for (const site of sites) {
  const state = fresh()
  const d = prepare(site, state)
  const snapshot = structuredClone(state)
  const plan = new SurfacePlan(d, state)
  assert.equal(plan.build(), null)
  for (const [code, event] of Object.entries(events)) {
    const old = plan.code
    plan.discipline(code)
    if (!!event.pool !== d.pool) {
      assert.equal(plan.code, old)
      continue
    }
    assert.equal(plan.code, code)
    const [lo, hi, step] = range(code, site.limit)
    for (const v of [lo - 20, (hi + lo) / 2, hi + 20]) {
      plan.aim(v)
      assert.equal((plan.target - lo) % step, 0)
      assert.ok(plan.target >= lo && plan.target <= hi)
      if (v < lo) assert.equal(plan.target, lo)
      if (v > hi) assert.equal(plan.target, hi)
      const result = plan.build()
      if (!result) {
        assert.equal(code, d.code)
        assert.equal(plan.target, d.target)
        continue
      }
      const { next } = result
      assert.equal(next.code, code)
      assert.equal(next.site, site)
      assert.equal(next.target, plan.target)
      assert.equal(next.rules.name, 'CMAS')
      assert.equal(next.assist, true)
      assert.equal(next.phase, 'ready')
      assert.equal(!!next.strokes, !(next.sprint || (next.sled && code !== 'VWT') || next.sta))
      assert.equal(next.gear.stowed?.id, event.style === 'bi' ? undefined : '0-0')
      trials++
    }
  }
  assert.deepEqual(state, snapshot, 'editing a draft must not change the profile')
}

const state = fresh()
const ready = prepare(sites[2], state)
Object.assign(ready, { rest: .91, reclining: true, surfaceWork: .31, bpm: 76, breathOffset: .5, heartPhase: .44 })
const plan = new SurfacePlan(ready, state)
plan.wear(-1)
assert.equal(plan.code, 'CNF')
plan.aim(25)
plan.wear(1)
assert.equal(plan.code, 'CWT')
assert.equal(plan.target, 25)
plan.equip('1-7')
assert.equal(plan.fins.id, '1-0', 'locked model')
plan.discipline('FIM')
assert.equal(plan.slot, -1)
const { next: bare } = plan.build()
for (const key of ['rest','reclining','surfaceWork','bpm','breathOffset','heartPhase']) assert.equal(bare[key], ready[key])
assert.equal(bare.gear.stowed.id, '0-0')
const again = new SurfacePlan(bare, state)
assert.equal(bare.e.lanyard, 'ankle')
assert.equal(bare.target, 25)
assert.match(depthChoices('FIM'), /data-style="FIM" aria-pressed="true"/)
for (const code of ['CWTB','CWT','CNF','FIM']) {
  const row = buoyControls(code, 'Depth & gear')
  assert.equal(row.match(/data-do="buoyDiscipline\./g).length, 4)
  assert.equal(row.match(/aria-pressed="true"/g).length, 1)
  assert(row.includes('data-do="buoyDiscipline.' + code + '" data-style="' + code + '" aria-pressed="true"'))
  assert(row.includes('FIM · Free immersion') && row.includes('Depth & gear'))
}
assert(!depthChoices('CWT').includes('data-do='), 'Draft changes must wait for Apply')
assert.equal(bare.e.action, 'Pull')
again.wear(-1)
assert.equal(again.code, 'CNF')
assert.equal(again.build().next.e.lanyard, 'waist')
assert.equal(again.target, 25)
again.wear(0)
assert.equal(again.build().next.gear.stowed, undefined)
state.owned.push('1-7')
const elite = new SurfacePlan(bare, state)
elite.wear(1)
elite.equip('1-7')
const change = elite.build()
Object.assign(state, change.changes)
assert.equal(change.next.gear.finVariant, 7)
assert.equal(change.next.gear.stowed.id, '0-0')
const remove = new SurfacePlan(change.next, state)
remove.wear(-1)
const off = remove.build().next
assert.equal(off.gear.stowed.id, '1-7')
assert.equal(off.gear.stowed.finVariant, 7)
const deeper = new SurfacePlan(off, state)
deeper.aim(40)
assert.deepEqual(deeper.build().next.gear.stowed, off.gear.stowed)
off.drift = new SurfaceSwim(off)
assert.equal(deeper.build(), null)
off.drift = null
off.start()
assert.equal(deeper.build(), null, 'cannot change setup during countdown')

// In VWT the blade changes the return, not the event or plate position.
// An upgrade in the other slot must neither contribute nor be discarded.
{
  const saved = fresh()
  saved.owned.push('1-7')
  saved.tune = { freshKg: 1.5, saltKg: 3.5 }
  const original = new Dive({ code: 'VWT', target: 60, site: sites[1],
    perks: loadout(saved, events.VWT, sites[1]).perks })
  const ascent = new SurfacePlan(original, saved)
  const snapshot = structuredClone(saved)
  ascent.wear(-1)
  assert.equal(ascent.build(), null)
  ascent.wear(1)
  assert.equal(ascent.fins.id, '1-0')
  assert.equal(ascent.preview().e.style, 'mono')
  assert.equal(ascent.preview().gear.beltKg, 3.5)
  ascent.equip('1-7')
  assert.equal(ascent.preview().gear.finVariant, 7)
  assert.equal(ascent.preview().gear.bifinVariant, null)
  assert.deepEqual(saved, snapshot)
  const mono = ascent.build()
  Object.assign(saved, mono.changes)
  assert(mono.next.sled && mono.next.gear.speed > 0)
  assert.equal(mono.next.e.lanyard, 'wrist')
  assert.equal(mono.next.gear.stowed.id, '0-0')
  assert.equal(mono.next.target, 60)
  assert.equal(saved.tune.vwtMono, 1)
  assert.equal(loadout(saved, events.CWTB, sites[1]).perks.finVariant, null)
  const swap = new SurfacePlan(mono.next, saved)
  swap.wear(0)
  const pair = swap.build()
  assert.equal(pair.next.code, 'VWT')
  assert.equal(pair.next.e, events.VWT)
  assert.equal(pair.next.gear.stowed.id, '1-7')
  assert.equal(pair.next.gear.stowed.mono, true)
  assert.equal(pair.next.gear.speed, original.gear.speed)
  assert.equal(pair.changes.equipped[1], '1-7')
  // A preview of the other blade followed by a switch to FIM must
  // leave the VWT preference alone, even if the suit changes too.
  swap.discipline('FIM')
  assert(!swap.retuned && !swap.build().changes.tune)
  swap.tune.suitMm = 2
  assert.equal(swap.build().changes.tune.vwtMono, 1)
  swap.discipline('VWT')
  assert.equal(swap.build().changes.tune.vwtMono, 0)
}

const tour = { ...fresh(), mode: 'World tour', tour: 1, owned: [...fresh().owned, '0-1'] }
const stage = new SurfacePlan(prepare(sites[0], tour), tour)
stage.equip('0-1')
assert.equal(stage.build().next.opts.mode, 'World tour')
stage.wear(1)
assert.equal(stage.leaveTour, true)
assert.equal(stage.build().changes.tour, -1)
assert.equal(stage.build().next.opts.mode, 'Training')
stage.wear(0)
stage.aim(45)
assert.equal(stage.leaveTour, true)

const pool = new SurfacePlan(prepare(sites[4]), fresh())
pool.aim(350)
pool.wear(-1)
assert.equal(pool.target, 275)
pool.discipline('STA')
assert.equal(pool.target, 120)
const sta = pool.build().next
for (const code of ['STA','2×50','4×50','8×50','16×50']) {
  pool.discipline(code)
  assert(!pool.hasFinShortcuts)
  for (const slot of [-1,0,1]) {
    pool.wear(slot)
    assert.equal(pool.code,code)
    assert.equal(pool.target,code === 'STA' ? 120 : parseInt(code)*50)
  }
}
pool.discipline('DYNB')
assert(pool.hasFinShortcuts)
assert.equal(pool.target, 350)

const material = new MeshBasicMaterial()
const shores = new SurfacePlan(prepare(sites[31]), fresh())
shores.wear(1)
shores.aim(15)
for (const d of [bare, change.next, remove.build().next, shores.build().next, sta]) {
  const world = cameraScene(0, d.gear)
  world.dive = d
  world.time = 0
  world.scene = new Group()
  world.sea.mat = () => material
  const anchor = d.pool ? world.scene : world.buoy
  world.parked = stowFins(world)
  const parked = anchor.children.at(-1)
  world.render(0)
  assert.equal(world.player.monoRoot.visible, d.e.style === 'mono')
  for (const leg of world.player.legs) assert.equal(leg.blade.object.visible, d.e.style === 'bi')
  const box = new Box3().setFromObject(parked, true)
  const size = box.getSize(new Vector3())
  assert.ok(size.y > .55 && size.y < 1.3)
  assert.ok(box.min.y < -.35 && box.max.y > 0, 'heels at surface, blades underwater')
  if (!d.pool) {
    // Both the resting face and the keeper should be on screen after
    // the lens settles, even on a narrow phone.
    for (const [width, height] of [[390,760], [972,615], [1024,768], [800,760]]) {
      world.w = world.host.clientWidth = width
      world.h = world.host.clientHeight = height
      world.camera.aspect = width / height
      for (const rest of [0, 1]) {
        d.rest = rest
        world.render(1.5)
        world.camera.updateMatrixWorld()
        const head = world.player.root.localToWorld(new Vector3(0,.648,.11))
        const clip = parked.localToWorld(new Vector3())
        for (const point of [head,clip]) {
          point.project(world.camera)
          assert.ok(Math.abs(point.x) < .94 && Math.abs(point.y) < .9)
        }
      }
    }
  } else {
    const swim = new SurfaceSwim(d, world)
    // The hand rests on the gutter. The free-swim steering origin
    // is one fin length farther down the lane, clear of the end wall.
    const hips = world.player.root.position.z
    assert.equal(hips, -24.631)
    assert.ok(swim.homeZ > hips + 1.4 && swim.homeZ < hips + 1.6)
    assert.ok(Math.abs(parked.position.z - hips) < 2)
  }
  world.parked(3, 20)
  assert.equal(parked.visible, false)
  world.parked(4, 1)
  assert.equal(parked.visible, true)
}
console.log('Surface plans passed across ' + sites.length + ' venues, ' + trials + ' changes, tour, stowed geometry and pool wall')
