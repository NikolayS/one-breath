import assert from 'node:assert/strict'
import { fresh, loadout } from '../src/equipment.ts'
import { events } from '../src/engine.ts'
import { trial } from '../src/studio.ts'
import { Swim, photoValue, scorePicture } from '../src/survey.ts'
import { bottom } from '../src/habitat.ts'
import { animalAt, reserves } from '../src/wildlife.ts'
import { cups, standings, cupReward } from '../src/cups.ts'
import { Athlete } from '../src/diver.ts'
import { Mesh, Group, MeshBasicMaterial } from 'three'

const state = fresh()
const mat = new MeshBasicMaterial()
let tested = 0
for (const code of ['CWTB', 'CWT']) {
  for (const site of [0, 2, 20]) {
    const check = (settings) => trial(state, settings, code, site)
    const normal = check({})
    assert.deepEqual(normal.lift.map((reading) => reading.depth), [5, 10, 15, 20])
    assert(Math.abs(normal.lift[2].force) < 0.01)
    assert(check({ trim: 1 }).lift[2].force < 0 && check({ neoprene: 1 }).lift[2].force > 0)
    assert(check({ flex: 1 }).time < normal.time)
    assert(check({ flex: -1 }).reserve > normal.reserve)
    assert(check({ neoprene: 1 }).reserve > normal.reserve === (site === 20))
    for (const flex of [-1, 0, 1])
      for (const trim of [-1, 0, 1])
        for (const neoprene of [-1, 0, 1]) {
          const result = check({ flex, trim, neoprene, color: 2 })
          assert(result.complete && result.time > 0 && result.reserve > 0)
          assert.equal(result.kit.perks.livery, 0xff774a)
          assert.equal(result.kit.perks.flex, flex)
          const actor = new Athlete(new Group(), { mat: () => mat }, result.kit.perks)
          actor.animate({ style: result.style, cycle: 0.3, power: 1, pool: true, time: 2 })
          actor.root.traverse((m) => m instanceof Mesh && m.geometry.dispose())
          tested++
        }
  }
}
const modified = { ...state, tune: { flex: -1, trim: -1, neoprene: 1, color: 4 } }
assert.equal(loadout(modified, events.CNF).perks.flex, 0)
assert.equal(loadout(modified, events.DYNB).perks.trim, 0)
console.log('PASS · ' + tested + ' kit trials, animated blades and event restrictions')

const point = { x: 0.05, y: 0.1, z: 0.9 }
assert.equal(scorePicture(point, 8, 0.31, 0.93), 3)
assert.equal(scorePicture(point, 8, 0.31, 0.3), 2)
assert.equal(scorePicture(point, 8, 0.11, 0.22), 1)
assert.equal(scorePicture(point, 8, .98, .93), 1)
assert.equal(scorePicture(point, 8, 1.12, .93, true, .52), 3)
for (const bad of [
  scorePicture(point, 8, 0.31, 0.9, false),
  scorePicture({ ...point, z: 1.5 }, 8, 0.31, 0.9),
  scorePicture(point, 1, 0.2, 0.91),
])
  assert.equal(bad, 0)
assert.equal(photoValue(undefined, 3), 270)
assert.equal(photoValue({ stars: 1 }, 3), 180)
assert.equal(photoValue({ stars: 3 }, 3), 0)
let visits = 0
for (let z = 0; z < reserves.length; z++) {
  const s = new Swim(z, loadout(state, events.CWTB).perks)
  let recoveredAt = 0
  for (let i = 0; i < 12000; i++) {
    const subject = Math.floor(i / 1000) % 3
    const target = animalAt(z, subject, s.t)
    assert(target.y < 0 && target.y > -bottom(target.x, target.z, z))
    if (i === 5000) s.energy = 0
    const from = s.pos.clone()
    s.tick(1 / 45, {
      swim: i < 4900 || i > 6000,
      back: 0,
      left: 0,
      right: i % 70 < 20,
      up: 0,
      down: i % 120 < 50,
      lookUp: 0,
      lookDown: 0,
      track: i < 7000,
      subject,
    })
    assert(Math.hypot(s.pos.x, s.pos.z) <= 24.00001)
    assert(Math.abs(s.speed - s.pos.distanceTo(from) * 45) < 1e-6)
    assert(s.pos.y >= -bottom(s.pos.x, s.pos.z, z) + 1.819 && s.pos.y < 0)
    assert(s.energy >= 0 && s.energy <= 100)
    assert(Math.abs(s.forward.length() - 1) < 1e-7)
    if (i > 5000 && s.surface && s.energy > 40) recoveredAt = i
    if (i === 5700) assert(recoveredAt > 5000)
    visits++
  }
}
console.log('PASS · ' + visits + ' reef positions, surfacing, photography and incremental rewards')

for (const cup of cups) {
  const s = fresh()
  const speed = cup.unit === 'time'
  function enter(i, score, card = 'white', mode = 'Competition') {
    const l = { card, mode, code: cup.codes[i], points: score, time: score, credits: 0 }
    s.logs.unshift(l)
    cupReward(s, l)
    return l
  }
  for (let i = 0; i < 4; i++) {
    enter(i, speed ? 2 : 995, 'red')
    enter(i, speed ? 2 : 995, 'white', 'Training')
  }
  assert.equal(standings(cup, s.logs).rank, 0)
  for (let i = 0; i < 4; i++) enter(i, cup.goals[0] / 4)
  assert.equal(standings(cup, s.logs).rank, 1)
  assert.equal(s.credits, 1650)
  assert.equal(enter(0, cup.goals[0] / 4).credits, 0)
  for (let i = 0; i < 4; i++) enter(i, cup.goals[2] / 4, 'white', 'World tour')
  assert.equal(standings(cup, s.logs).rank, 3)
  assert.equal(s.credits, 3600)
  assert.equal(enter(0, cup.goals[1] / 4).credits, 0)
}
console.log('PASS · 3 cups, 12 events, medals, repeated results and excluded cards')
