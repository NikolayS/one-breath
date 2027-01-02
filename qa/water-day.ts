// bun qa/water-day.ts
import assert from 'node:assert/strict'
import * as T from 'three'
import { diveTeams } from '../src/dive-teams.ts'
import { Dive } from '../src/engine.ts'
import { tarpon } from '../src/tarpon.ts'
import { actor, berth, crewMember, cycle, lineTeam, photographer } from '../src/team-plan.ts'
import { nextVisit } from '../src/visit.ts'
import { prepareWater, waterClock, waterDay } from '../src/water-day.ts'
import { sites } from '../src/world.ts'

const create = (id = 0, mode = 'Training') => new Dive({ site: sites[id], code: 'CWT', target: 10, mode })
const logs = [{site: 0}, {site: 1, company: { visit: 0 }}, {site: 0, company: { visit: 0 }}]
assert.equal(nextVisit(0, logs), 1)
for (const site of sites) {
  const day = waterDay(site, 0)
  if (![0, 1, 2, 8, 9, 21, 28, 29, 30, 31, 35, 39, 42, 43, 44, 45, 46, 47, 70].includes(site.id)) {
    assert.equal(day, undefined)
    const d = create(site.id)
    assert.equal(prepareWater(d), undefined)
    assert(!d.company)
    continue
  }
  assert.equal(day.visibility, site.vis)
  assert.deepEqual(waterDay(site, -1), day)
  const days = Array.from({length: 64}, (_, visit) => waterDay(site, visit))
  assert(new Set(days.map(d => d.visibility)).size >= 5)
  for (const d of days) {
    assert.deepEqual(d, waterDay(site, d.visit))
    assert(d.sun > 0 && d.sun <= 1 && d.load >= 0 && d.load <= 1)
    if (site.id === 0) assert(d.visibility >= 10 && d.visibility <= 50)
    const own = waterDay({...site, weather: { vis: 3, cover: 100 }}, d.visit)
    assert.equal(own.visibility, 3)
    assert(own.sun < .17)
  }
}
const live = create()
const first = prepareWater(live, logs)
assert.equal(first.visit, 1)
assert.deepEqual(prepareWater(create(), [], live), first)
assert.equal(prepareWater(create(1), [], live).visit, 0)
assert.equal(waterClock(live, 11), 11)
live.phase = 'count'
live.count = 1
assert.equal(waterClock(live, 12), 12)
live.phase = 'down'
live.t = 5
assert.equal(waterClock(live, 18), 18)
assert.equal(live.company.lead, 13)
const replay = create()
replay.company = {...live.company}
assert.deepEqual(prepareWater(replay), first)
replay.phase = 'down'
replay.t = 5
assert.equal(waterClock(replay, 100), 18)
replay.phase = 'count'
replay.count = 1
assert.equal(waterClock(replay, 0), 12)

const team = lineTeam(0, () => 60), plan = cycle(team)
const flat = () => 0
const lens = actor(), partner = actor()
for (let t=0; t<plan.whole*2; t+=.125) {
  photographer(team, t, 12 + 12*Math.cos(t*.18), flat, lens)
  assert(Math.hypot(team.x-lens.root.x, team.z-lens.root.z) < berth(team).r-.6)
  const sight = new T.Vector3(0,0,1).applyQuaternion(lens.turn).setY(0).normalize()
  assert(sight.dot(lens.root.clone().setY(0).normalize()) < -.99)
  for (let i=0; i<team.crew; i++) {
    crewMember(team, plan, i, t, flat, partner)
    assert(partner.root.distanceTo(lens.root) > 1.3)
  }
}
function neighbours(visit: number, mode: string, low = false, dusk = 0) {
  const dive = create(0, mode)
  dive.company = { visit }
  const sea = {u: {dusk: {value: dusk}}}
  return diveTeams({dive, sea, scene: new T.Scene(), waterDay: prepareWater(dive), low})
}
assert(!neighbours(0,'Training'))
assert(!neighbours(0,'Competition',false,1))
assert.equal(neighbours(2,'Training').crew.looks.length, 3)
assert.equal(neighbours(0,'Competition',true).crew.looks.length, 3)
const meet = neighbours(0,'Competition')
assert.equal(meet.crew.looks.length, 4)
assert.equal(meet.crew.looks.filter(l => l.camera).length, 1)
assert(!meet.scuba)

for (const low of [false, true]) for (let visit=0; visit<7; visit++) {
  const scene = new T.Scene(), sea = {u: {dusk: {value: 0}}}
  const swim = tarpon({scene, low, sea}, waterDay(sites[0], visit))
  const fish = scene.children[0] as T.InstancedMesh
  assert.equal(scene.children.length, 1)
  assert.equal(fish.count, low ? 7 : 13)
  const matrix = new T.Matrix4()
  const shoal = Array.from({length:fish.count}, () => new T.Vector3())
  swim(35, 20)
  const pose = fish.instanceMatrix.array.slice()
  for (let t=0; t<220; t+=.5) {
    swim(t, 19)
    assert(fish.visible)
    for (const [i,p] of shoal.entries()) {
      fish.getMatrixAt(i,matrix)
      p.setFromMatrixPosition(matrix)
      assert(fish.boundingSphere.distanceToPoint(p) < -.8)
      assert(p.y < -17 && p.y > -22 && Math.hypot(p.x, p.z)>6)
      assert(Math.hypot(p.x-team.x,p.z-team.z) > .8)
      for (let j=0; j<i; j++) assert(p.distanceTo(shoal[j])>.8)
    }
  }
  swim(35,20)
  assert.deepEqual(fish.instanceMatrix.array, pose)
  swim(36,50)
  assert(!fish.visible)
  sea.u.dusk.value = 1
  swim(37,10)
  assert(!fish.visible)
}
console.log('Simulated water, visits, daylight warm-ups and tarpon school passed')
