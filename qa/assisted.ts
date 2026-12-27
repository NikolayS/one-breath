// Follow the stone and both sled disciplines through a descent, turn and return.
import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { eliteProfile } from '../src/training.ts'
import { sites } from '../src/world.ts'
import { play } from './attempt.ts'
import { AscentAdvice } from '../src/ascent-advice.ts'
import { cleanLog } from '../src/backup.ts'

function trace(code: string, beltKg = 3, pause = false, site = sites[0]) {
  const d = new Dive({ code, target: 60, site, training: eliteProfile(code),
    mode: 'Training', assist: true, perks: { beltKg } })
  const rise: number[] = [], fall: number[] = [], strokes = strokeControl(d)
  let pressing = false
  d.start()
  while (!d.finished && d.t < 200) {
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const age = d.t - d.turnAt
    if (d.automatic) fall[Math.floor(d.d)] = d.v
    if (d.up) rise.push(-d.v)
    const held = d.up && !(pause && age >= 9 && age < 10)
    if (held && !pressing) strokes?.press(d)
    pressing = held
    if (strokes) strokes.tick(d, 1 / 90, held)
    else d.tick(1 / 90, held)
  }
  assert.equal(d.card, 'white', code)
  assert(Math.abs(d.rideSeconds-d.plateAt) < .025)
  if (d.hauled) {
    assert.equal(d.glide,0)
    assert(Math.abs(d.assistedSeconds-(d.t-d.turnAt)) < .025)
  } else {
    assert.equal(d.assistedSeconds,0)
    assert(d.glide <= d.t-d.plateAt+.025)
  }
  return { down: d.turnAt, up: d.t - d.turnAt, rise, fall, cost: d.timeCost }
}

// Low ballast and a short line can carry a swimmer home without a kick.
// Only the powered-off return is a glide. The descent belongs to the rig.
{
  const d = new Dive({ code:'VWT', site:sites[0], target:10, assist:true, perks:{ beltKg:0 } })
  const advice = new AscentAdvice()
  let lift = false
  d.start()
  while (!d.finished && d.t<50) {
    if (d.phase==='plate') d.turn()
    if (d.phase==='protocol') d.signal(d.protocol)
    if (d.up) {
      const line = advice.next(d,false)
      assert(!line.title.includes('Release'))
      if (line.title==='Gliding up') lift = true
    }
    d.tick(1/90,false)
  }
  assert(lift && d.card==='white' && d.glide>2 && d.rideSeconds>4)
  assert(d.rideSeconds+d.glide <= d.t+.001)
  const copy = cleanLog({ code:d.code, target:10, result:10, time:d.t, site:0, card:d.card,
    glide:d.glide, rideSeconds:d.rideSeconds, assistedSeconds:d.assistedSeconds })
  assert.equal(copy.rideSeconds,d.rideSeconds)
  assert.equal(copy.assistedSeconds,0)
}

const stone = trace('SKA'), bag = trace('NLT')
assert(stone.down > bag.down + 3 && bag.down > 35, 'Stone and sled still fall at launch speed')
assert(bag.rise[90] < .65 && bag.rise[180] > 1, 'Lift arrived before the bag inflated')
for (let t = 8; t < 16; t += 2) {
  const swing = (v: number[]) => {
    const heave = v.slice(t * 90, (t + 2) * 90)
    return Math.max(...heave) - Math.min(...heave)
  }
  assert(swing(stone.rise) > .12 && swing(bag.rise) < .05, 'Expected a pulsed haul and steady lift')
}
for (const [code, base] of [['SKA', stone], ['NLT', bag]] as const) {
  const heavy = trace(code, 4), paused = trace(code, 3, true)
  assert(heavy.down < base.down && heavy.up > base.up, code + ' ignored ballast')
  assert(paused.up > base.up && paused.cost > base.cost, code + ' free pause under load')
  const maximum = code === 'SKA' ? 90 : 200
  const result = play(code, maximum, { hold: true })
  assert(result.card === 'white' && result.energy < 10, code + ' changed reserve at full depth')
  console.log(code, '60 m split', base.down.toFixed(2), base.up.toFixed(2),
    'paused return', paused.up.toFixed(2), 'full-depth reserve', result.energy.toFixed(2))
}

// VWT releases the sled and swims home. Extra load helps only on the ride.
const ride = trace('VWT'), loaded = trace('VWT', 4)
const current = trace('VWT', 3, false, { ...sites[0], current: sites[3].current })
assert(ride.fall[2] > ride.fall[9] + .2, 'Sled retained its launch speed')
assert(ride.fall[45] > ride.fall[9] + .02, 'Compression has no effect on the ride')
assert(current.down > ride.down, 'Crossflow did not slow the sled')
assert(loaded.down < ride.down && loaded.up > ride.up, 'Belt has no tradeoff after release')
const fast = play('VWT', 145, { hold: true, tune: { saltKg: 0, suitMm: 1, flex: 1 } })
const soft = play('VWT', 145, { hold: true, tune: { saltKg: 0, suitMm: 1, flex: -1 } })
assert.equal(fast.card, 'white')
assert.equal(soft.card, 'white')
assert.equal(fast.turnAt, soft.turnAt, 'An idle blade powered the sled')
assert(fast.t < soft.t && fast.strokeCost > soft.strokeCost, 'Faster return should require more effort')
console.log('VWT 60 m split', ride.down.toFixed(2), ride.up.toFixed(2), 'loaded',
  loaded.down.toFixed(2), loaded.up.toFixed(2), '145 m held', fast.t.toFixed(2), soft.t.toFixed(2))

// Same site, ballast and held input. There is no propulsive stroke on
// the ride. Only the leg back to the surface should change.
for (const equipment of ['club', 'upgraded'] as const) {
  const base = { hold: true, siteId: 24, equipment }
  const pair = play('VWT', 60, base)
  const mono = play('VWT', 60, { ...base, tune: { vwtMono: 1 } })
  assert(mono.card === 'white' && pair.card === 'white')
  assert.equal(mono.turnAt, pair.turnAt)
  assert.equal(mono.rideSeconds, pair.rideSeconds)
  assert.equal(mono.e.period, events.CWT.period)
  assert(mono.e.style === 'mono' && pair.e.style === 'bi')
  assert(mono.t < pair.t && mono.strokeCost > 0)
  const early = play('VWT', 60, { ...base, earlyAt: 18, tune: { vwtMono: 1 } })
  assert(!early.tag && early.turnAt < mono.turnAt && early.strokeCost > 0)
}
