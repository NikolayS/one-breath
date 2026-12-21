import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { address, route } from '../src/routes.ts'
import { trainingProfile, fitness } from '../src/training.ts'
import { techniqueDemo, timeline } from '../src/film.ts'
import { cameraScene } from './camera-scene.ts'

const w = cameraScene(0)
const { arms, legs, suit } = w.player
const measure = () => [...arms, ...legs].flatMap(l => [l.a, l.b, l.c].map(v => v.clone()))
let frames = 0
for (const code of Object.keys(events)) {
  const link = address('technique', code)
  assert.deepEqual(route(link, 0, sites), { page:'technique', option:code })
  const profile = trainingProfile({xp: 900, practice:{[code]: 135}})
  const saved = structuredClone(profile)
  const log = techniqueDemo(code, profile)
  const { start, end, form } = log.study
  assert.deepEqual(profile, saved)
  assert(form > 0 && form < 1 && form === fitness(profile, code).technique)
  assert(Number.isFinite(end) && end > start + 4)
  const movie = timeline(log)
  const d = w.dive = new Dive({ site: sites[log.site], target:log.target, code, perks:log.kit })
  let movement = 0
  for (let t = start; t < end; t += 1/15) {
    movie.sample(d,t)
    w.time = t
    d.form = 0
    w.render(0)
    const first = measure()
    for (const level of [form, 1]) {
      d.form = level
      w.render(0)
      const delta = Math.max(...measure().map((p,i) => p.distanceTo(first[i])))
      assert(Number.isFinite(delta) && delta < .48, code + ' unstable posture')
      movement = Math.max(delta,movement)
      for (const joint of [suit.bones.Spine2, suit.bones.Hips]) assert(Number.isFinite(joint.q.w))
      frames++
    }
  }
  assert(movement > .03, code + ' form is indistinguishable')
  // Replaying a white card must use the entry form, never the reward
  // from that dive or the current form on the device.
  const replay = timeline({...log, training:{initial:form,practice:100}})
  for (const t of [start, end, start]) {
    d.form = .98
    replay.sample(d,t)
    assert.equal(d.form,form)
  }
  timeline({...log,form:undefined}).sample(d,start)
  assert.equal(d.form,1)
}
assert.equal(route('#technique/nonsense',0,sites),null)
console.log('Technique ·',frames,'posed comparisons across all events, saved form and deep links')
