import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive, events } from '../docs/engine.js'
import { fresh, loadout } from '../docs/equipment.js'
import { sites } from '../docs/world.js'
import { trainingProfile, fitness } from '../docs/training.js'
import { lungSizes, urgeLabel } from '../docs/breath.js'
import { strokePose } from '../docs/diver.js'
import { SurfacePlan } from '../docs/at-buoy.js'
import { saveProfile, restoreProfile } from '../docs/profile.js'
import { Race } from '../docs/race.js'
import { Film } from '../docs/film.js'
const dt = 1 / 90
const close = (a,b) => assert(Math.abs(a - b) < 1e-8)
const active = (lungs, xp = 0, code = 'CWTB', target = 10, site = events[code].pool ? 4 : 0) => {
  const training = trainingProfile({ lungs, xp })
  return new Dive({ training, code, target, site: sites[site], assist: true,
    perks: loadout(fresh(), events[code], sites[site]).perks })
}

assert.equal(trainingProfile({ lungs: 10 }).lungs, 6.2)
assert.equal(trainingProfile({ xp: 137 }).lungs, 6.2)
const src = readFileSync(new URL('../docs/app.js',import.meta.url),'utf8')
for (const id of ['inhale','inhaleVolume']) assert.equal(src.split('id="' + id + '"').length, 2)
const old = new Dive({ code: 'CWT', site: sites[0], target: 40 })
assert.equal(old.startLitres, 7.8)
assert.equal(old.breath, undefined)
close(active(6.2).buoyancyAt(15), 0)
for (const lungs of lungSizes) {
  const s = fresh()
  s.training = trainingProfile({ xp: 450, practice: { CWTB: 80 }, lungs })
  let data
  saveProfile(s, (_, json) => { data = JSON.parse(json) })
  assert.deepEqual(restoreProfile(fresh(), data).training, s.training)
  const first = active(lungs)
  const experienced = active(lungs, 1100)
  assert.equal(first.breath.capacity, lungs)
  assert.equal(experienced.breath.capacity, lungs)
  assert(first.startLitres < experienced.startLitres)
  close(experienced.startLitres, lungs)
  const plan = new SurfacePlan(first, { ...s, training: first.opts.training })
  plan.discipline('CNF')
  assert.equal(plan.build().next.breath.capacity, lungs)
  assert.deepEqual(first.breath, plan.preview().breath)
  first.start()
  let prior = 0
  while (first.phase === 'count') {
    assert(first.lungVolume >= prior)
    prior = first.lungVolume
    first.tick(dt,false)
  }
  for (let i=0; i < 2000 && first.phase === 'down'; i++) first.tick(dt,true)
  assert.equal(first.phase,'plate')
  close(first.lungVolume, first.startLitres / 2)
  const bottom = first.lungVolume, left = first.energy
  const pose = strokePose(first, first.cycle, first.t)
  assert(Number.isFinite(pose.chest))
  first.turn()
  for (let i=0;i<2000 && first.up;i++) first.tick(dt,true)
  assert.equal(first.phase, 'protocol')
  assert(first.lungVolume > bottom && first.energy < left && first.energy > 0)
  assert(first.urge > 0)
  const peak = first.peakUrge
  first.tick(1, false)
  assert(first.urge < peak && first.peakUrge === peak)

  // Both the salt transition and the depth sensor use integrated pressure.
  const deep = active(lungs,1100,'CWT',45,2)
  deep.phase='down'
  deep.t=20
  deep.d=35
  close(deep.lungVolume * deep.pressure,deep.startLitres)
  assert(strokePose(deep,0,20).chest < pose.chest)
  deep.fillTime = 15
  deep.mouthfill = 0
  assert(deep.eqLocked && !deep.equalize())

  // The race uses the saved swimmer even when the player changes lung presets.
  const swimmer = active(lungs,100,'DYN',25)
  const film = new Film()
  swimmer.start()
  for(let i=0; i<4000 && swimmer.phase!=='protocol' && !swimmer.finished;i++) {
    swimmer.tick(dt,true)
    film.take(swimmer,swimmer.cycle)
  }
  assert.equal(swimmer.phase,'protocol')
  const entry = { code:'DYN', target:25, card:'white', time:swimmer.t, kit:swimmer.gear,
    breath:swimmer.breath, film:film.frames }
  const replay = new Race(active(6.2,800,'DYN',25), 'My fastest replay', [entry])
  close(replay.ghost.lane.offset, swimmer.lane.offset)
  close(replay.ghost.startLitres, swimmer.startLitres)
}
const small = active(5.4), large = active(7)
assert(large.reserveScale < small.reserveScale)
assert(large.buoyancyAt(0) > small.buoyancyAt(0))
assert(large.buoyancyAt(10) > small.buoyancyAt(10))
assert(large.eqLimit > small.eqLimit && large.breath.eqCost < small.breath.eqCost)
const idle = active(6.2), swim = active(6.2), trained = active(6.2,1100)
for(const d of [idle,swim,trained]) {
  d.phase='down'
  d.d=3
  d.t=3
  for(let i=0;i<120;i++) d.tick(dt,d!==idle)
}
assert(swim.urge > idle.urge && swim.urge > trained.urge)
assert.equal(urgeLabel(0),'Low')
assert.equal(urgeLabel(1),'Strong')
assert(fitness(trainingProfile({lungs:7}),'STA').cost < fitness(trainingProfile({lungs:5.4}),'STA').cost)
console.log('PASS · Three lung sizes, final inhale, chest compression, lift, reserve, urge, EQ, career saves and recorded race trim')
