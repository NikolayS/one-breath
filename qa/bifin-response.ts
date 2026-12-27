// A good finish can hide an overshoot followed by a slow coast.
import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { eliteProfile } from '../src/training.ts'
import { sites } from '../src/world.ts'
import { strokeControl } from '../src/glide.ts'
import { profiles, trial } from './bifin-trials.ts'
import { validation, sampleDepth } from './bifin-validation.ts'

for (const [profile, firstBound, allBound] of [
  ['combined', 2.2, 6.1], ['club', 2, 10.6], ['shop', 2.3, 6.7],
] as const) {
  let first = 0, all = 0, count = 0
  for (const r of validation) {
    const { d } = trial(r, profiles[profile])
    assert.equal(d.card, 'white')
    for (const [i, [t,z]] of r.samples.entries()) {
      const error = Math.abs(sampleDepth(d,t) - z)
      if (i===0) first += error
      all += error
      count++
    }
  }
  assert.equal(count,103)
  first /= validation.length
  all /= count
  console.log(profile, 'first and overall depth MAE (m)', first.toFixed(2), all.toFixed(2))
  assert(first < firstBound && all < allBound)
}

// Exercise the real one-stroke input, a sustained press, the transition to
// freefall and a reversal. Inputs and pressure checks use the simulation clock.
function run(hz:number, action:'tap'|'held'|'coast') {
  const code = 'CWTB', site = sites[8]
  const d = new Dive({ code, site, target:55, assist:true, training:eliteProfile(code),
    perks:loadout(fresh(),events[code],site).perks })
  const controls = strokeControl(d)
  let was = false, last = -10, depth = 0, glide = 0, speed = 0
  d.start()
  for (let i=0; i<190*hz && !d.finished; i++) {
    if (d.phase==='protocol') d.signal(d.protocol)
    if (d.fillDue) d.chargeFill()
    if (d.phase==='down' && d.d>=39 && !d.braking) d.requestTurn()
    const push = d.up || (d.phase==='down' && !d.braking &&
      (action==='held' || d.d<17 && (action==='coast' || d.t-last>1.35)))
    if (push && !was) { controls.press(d); last=d.t }
    controls.tick(d,1/hz,push)
    was=push
    if (d.phase==='down' && !d.braking) {
      if (!depth && d.t>=12) depth=d.d
      if (d.d>=26 && d.d<34 && d.drive<.01) {
        assert(d.v>0 && d.freefall>.98)
        glide+=1/hz
      }
      speed = Math.max(speed,d.v)
    }
  }
  assert(d.finished && d.card==='yellow' && !d.tag && d.peakDepth>=39 && d.peakDepth<41)
  assert(speed>1 && speed<1.8)
  return { depth, glide, turn:d.turnAt, time:d.t, spent:d.strokeCost }
}
for (const hz of [30,60,90,120]) {
  const held=run(hz,'held'), coast=run(hz,'coast'), tap=run(hz,'tap')
  console.log(hz, 'Hz · depth at 12s, held / tapped · glide s', held.depth.toFixed(2), tap.depth.toFixed(2), coast.glide.toFixed(2))
  assert(held.depth>tap.depth && held.turn<coast.turn && held.spent>coast.spent)
  assert(coast.glide>5 && tap.glide>5 && held.glide===0)
}
