import assert from 'node:assert/strict'
import { Dive, events, range } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { goalFor, settleTraining, trainingProfile, trainingRules } from '../src/training.ts'
import { sites } from '../src/world.ts'
import { play, tuned } from './attempt.ts'

// Turning on the last warning must bring the diver home, even with the
// button held all the way. Going on regardless must stay a gamble.
const depth = Object.keys(events).filter(code => !events[code].pool)
type Swim = 'held' | 'coast' | 'tap' | 'pace'
type Attempt = {
  code: string, target: number, site?: number, training?: ReturnType<typeof trainingProfile>
  energy?: number, down?: Swim, up?: Swim, react?: number, hz?: number, rate?: number, watch?: boolean, insist?: boolean
}
function dive({ code, target, site = 0, training = trainingProfile(), energy = 100, down = 'held', up = 'held',
  react = Infinity, hz = 30, rate = 1, watch = true, insist = false }: Attempt) {
  const d = new Dive({ code, target, site: sites[site], training, perks: loadout(fresh(), events[code], sites[site]).perks })
  const control = strokeControl(d)
  d.start(energy < 100 ? { energy, remaining: 60 } : undefined)
  let warned: { t: number, d: number, energy: number }, turned: { energy: number, cost: number }, tapped = -9
  for (let i = 0; i < hz * 600 && !d.finished; i++) {
    d.playRate = rate
    if (d.ears > .72) d.equalize()
    if (d.fillDue) d.chargeFill()
    if (watch && !warned && d.lowDescentReserve) warned = { t: d.t, d: d.d, energy: d.energy }
    if (warned && d.phase === 'down' && !d.braking && d.t - warned.t >= react * rate) d.requestTurn()
    if (d.phase === 'plate') d.turn()
    if (d.up) turned ??= { energy: d.energy, cost: d.returnCost() }
    if (d.phase === 'protocol') d.signal(d.protocol)
    const style = d.up ? up : down
    if (style === 'tap' && d.t - tapped > d.e.period + .55) {
      tapped = d.t
      control?.press(d)
    }
    // Going on past the warning is a decision: let go and press again.
    const wait = insist && warned && d.phase === 'down' ? (d.t - warned.t) / rate : 0
    if (wait >= .9 && wait < .9 + 1 / hz) control?.press(d)
    const held = !(wait > .8 && wait < .9) && (style === 'held' || (style === 'coast' &&
      (d.up ? !d.liftedHome : d.phase === 'down' && !(d.b > .14 && d.v > .45))) ||
      // Short bursts with a rest between them, once clear of the turn
      (style === 'pace' && !d.liftedHome && (d.t - d.turnAt < 3 || (d.t - d.turnAt - 3) % 1.9 < 1)))
    if (control) control.tick(d, 1 / hz, held)
    else d.tick(1 / hz, held)
  }
  assert(d.finished, code)
  return { d, warned, turned }
}
const say = (o: object) => JSON.stringify(o, (key, value) => key === 'training' ? value.best : value)

// 1. The dive from the report: 20 m on day one, T half a second after the
// warning, then Kick held to the surface. Same for every event and control.
for (const code of depth) {
  // A lift bag and a hauled line take a held button only.
  const hauled = ['NLT', 'SKA'].includes(code), target = hauled ? 30 : 20
  const safe = dive({ code, target: 10 })
  assert(safe.d.card === 'white' && !safe.warned, code + ' warned on a first dive')
  for (const hz of [30, 90, 120]) for (const up of hauled ? ['held'] as const : ['held', 'coast', 'tap'] as const) {
    const { d, warned } = dive({ code, target, react: .5, up, hz })
    assert(d.card === 'yellow' && d.energy > (up === 'held' ? 8 : 3), code + ' ' + up + ' ' + d.reason)
    assert(warned.d > 8 && warned.energy > 35, code + ' warned too early at ' + warned.d)
  }
  // What the game reckons for the way up is what this diver then spends. It
  // may ask for a little more, and "Blackout ahead" is never a false alarm
  // by more than the points that a warning leaves in hand.
  const { d, turned } = dive({ code, target, react: 1.6 }), over = turned.cost - (turned.energy - d.energy)
  assert(over > -2 && over < 6, code + ' forecast off by ' + over)
  // Kick held on past it: the urge to breathe turns a beginner. A sled goes
  // on until the way up is out of reach, and insisting does the same for the
  // others. That still ends the dive. No reserve is added anywhere.
  const yielded = dive({ code, target })
  assert(yielded.d.card !== 'white' && !yielded.d.tag, code + ' got away with ' + target)
  if (yielded.d.sled) assert(yielded.d.blackout && yielded.d.failurePhase === 'up', code + ' ' + yielded.d.reason)
  else assert(yielded.d.gaveInAt != null && yielded.d.card === 'yellow', code + ' never gave in')
  const pushed = dive({ code, target: target + 20, insist: true })
  assert(pushed.d.blackout && !pushed.d.coins, code + ' got away with ' + (target + 20) + ' ' + pushed.d.reason)
  const alone = dive({ code, target, watch: false })
  for (const key of ['trace', 't', 'energy', 'load', 'cycle', 'rangeCost', 'bpm', 'events'] as const)
    assert.deepEqual(yielded.d[key], alone.d[key], code + ' forecast changed the dive: ' + key)
}

// 2. Every venue, lung size and start, taking a second and a half to respond.
let warnings = 0, least = 100
const venues = sites.map((site, i) => ({ site, i })).filter(({ site }) => !site.pool)
for (const [n, { site, i }] of venues.entries()) {
  const code = depth[n % depth.length]
  for (const lungs of [5.4, 7]) for (const energy of [100, 60]) for (const target of [15, 20, 40]) {
    if (target > range(code, site.limit)[1]) continue
    const o: Attempt = { code, target, site: i, energy, react: 1.5, training: trainingProfile({ lungs }) }
    const { d, warned } = dive(o)
    if (!warned) {
      assert.equal(d.card, 'white', 'No warning before ' + d.reason + ' ' + say(o))
      continue
    }
    // With the plate already in reach, T can still take the tag.
    assert(d.card === 'yellow' || (d.card === 'white' && d.tag), d.reason + ' ' + say(o))
    least = Math.min(least, d.energy)
    warnings++
  }
}
assert(warnings > 300 && least > 3, 'Too little left · ' + least)
// A second dive too soon, on the 10 m line that a rested beginner finishes.
// Close to the plate T takes the tag first, which costs more than turning.
let tired = 0
for (const code of ['CWTB', 'CWT', 'FIM', 'CNF']) for (let energy = 30; energy <= 85; energy += 5)
  for (const react of [.5, 1, 1.5]) for (const hz of [30, 90]) {
    const o: Attempt = { code, target: 10, energy, react, hz }
    const { d, warned } = dive(o)
    assert(d.card !== 'red', d.reason + ' ' + say(o))
    if (warned) tired++
  }
assert(tired > 150)
console.log('PASS ·', warnings, 'beginner warnings at', venues.length, 'venues, at least', least.toFixed(1) + '% left, and', tired, 'when tired')

// 3. Practised divers, tired or reaching past their best.
let practised = 0
for (const code of depth) for (const best of [30, 75]) for (const extra of [0, 15, 40]) for (const energy of [100, 60]) {
  const target = best + extra
  if (target > trainingRules[code].limit) continue
  for (const down of ['held', 'coast'] as const) {
    const o: Attempt = { code, target, energy, down, react: 1.5,
      training: trainingProfile({ xp: Math.min(1100, best * 12), practice: { [code]: best * 4 }, best: { [code]: best } }) }
    const { d, warned } = dive(o)
    // Coasting down earns silence only while a paced return still finishes it.
    if (!warned) assert(!d.blackout || (down === 'coast' && dive({ ...o, up: 'pace' }).d.card === 'white'), 'No warning · ' + say(o))
    else assert(d.card === 'yellow' || (d.card === 'white' && d.tag), d.reason + ' ' + say(o))
    if (warned) practised++
  }
}
assert(practised > 100)
// A faster game leaves less time to read, so it has to speak up sooner.
const [normal, fast] = [1, 2].map(rate => dive({ code: 'CWTB', target: 20, react: 1.5, rate }))
assert(fast.warned.d < normal.warned.d - .5 && fast.d.card === 'yellow')

// 4. No nagging. Successful maximum dives stay quiet, and so does every goal
// the game itself offers to a diver who coasts.
let quiet = 0
const flagged = new WeakSet<Dive>(), tick = Dive.prototype.tick
Dive.prototype.tick = function (...args) {
  if (this.phase === 'down' && this.energy < 1000 && this.lowDescentReserve) flagged.add(this)
  return tick.apply(this, args)
}
for (const [code, setup] of Object.entries(tuned)) {
  if (events[code].pool) continue
  const [, max, step] = range(code, sites[0].limit)
  const d = play(code, max, { ...setup, best: max - step, hz: 30 })
  assert(d.card === 'white' && !flagged.has(d), code + ' warned on a planned ' + max + ' m dive')
  quiet++
}
Dive.prototype.tick = tick
for (const code of depth) {
  const training = trainingProfile(), limits = range(code, sites[0].limit)
  for (let i = 0; i < 30; i++) {
    const target = goalFor(training, code, limits)
    const { d, warned } = dive({ code, target, training: structuredClone(training), down: 'coast', up: 'coast' })
    assert(d.card === 'white' && !warned, code + ' warned on its own goal · ' + target)
    settleTraining(training, { code, card: d.card, target, result: target, energy: d.energy }, limits)
    quiet++
  }
}
console.log('PASS ·', practised, 'practised warnings and', quiet, 'dives with nothing to warn about')

// 5. A diver who never lets go of Kick stalls near 80 m. The goal has to give
// a passable dive back instead of the same failure for the rest of the career.
for (const code of ['CWT', 'CWTB']) for (const obey of [true, false]) {
  const limits = range(code, sites[0].limit), { form } = trainingRules[code]
  const training = trainingProfile({ xp: 1100, practice: { [code]: 300 }, best: { [code]: form - 5 }, spare: { [code]: 3 } })
  let missed = 0, last = false
  for (let i = 0; i < 10; i++) {
    const target = goalFor(training, code, limits)
    const { d, warned } = dive({ code, target, training: structuredClone(training), react: obey ? 1 : Infinity })
    const miss = d.card !== 'white'
    assert(!(miss && last), code + ' offered ' + target + ' again after a miss')
    // A passable goal is no place for a warning, a hopeless one is.
    assert.equal(!!warned, miss, code + ' warning on ' + target + ' · ' + d.reason)
    assert(!(miss && obey && d.blackout), code + ' obeyed and blacked out at ' + target)
    settleTraining(training, { code, card: d.card, target, result: miss ? d.best : target, energy: d.energy, blackout: d.blackout }, limits)
    if (miss) missed++
    last = miss
  }
  assert(missed > 2, code + ' no longer stalls. Find a harder career for this check.')
}
for (const [form, reopens] of [[0, 12], [-5, 3]]) for (const code of ['CWT', 'CWTB']) {
  const limits = range(code, sites[0].limit), best = trainingRules[code].form + form
  const training = trainingProfile({ xp: 1100, practice: { [code]: 300 }, best: { [code]: best }, spare: { [code]: 14 } })
  const next = best + limits[2]
  const card = { code, target: next, result: next, energy: 0 }
  assert.equal(goalFor(training, code, limits), next)
  // Fumbling the signals after a completed dive proves nothing about depth.
  settleTraining(training, { ...card, card: 'red', energy: 20 }, limits)
  // Neither does a gamble far past the goal.
  settleTraining(training, { ...card, card: 'red', target: next + 30, result: next, blackout: true }, limits)
  assert.equal(goalFor(training, code, limits), next)
  // An old white card without a recorded reserve is no miss either.
  if (form) assert.equal(goalFor({ ...training, spare: { [code]: 0 } }, code, limits), next)
  const { xp, practice } = structuredClone(training)
  for (const miss of [{ card: 'red', blackout: true }, { card: 'yellow', result: best }]) {
    assert.equal(settleTraining(training, { ...card, ...miss }, limits).next, best)
    assert.deepEqual([training.xp, training.practice, training.best[code]], [xp, practice, best])
    assert.equal(goalFor(trainingProfile(JSON.parse(JSON.stringify(training))), code, limits), best, 'Lost on reload')
    if (!form) assert.equal(settleTraining(training, { ...card, card: 'white', target: best, result: best, energy: 6 }, limits).next, best)
    assert.equal(settleTraining(training, { ...card, card: 'white', target: best, result: best, energy: reopens }, limits).next, next)
  }
}
// A race is a fixed distance. Its best is a time and never a depth to go back to.
const racer = trainingProfile({ xp: 1100, practice: { '2×50': 300 }, best: { '2×50': 62 } }), before = structuredClone(racer)
settleTraining(racer, { code: '2×50', card: 'red', target: 100, result: 50, blackout: true }, range('2×50'))
assert.deepEqual(racer, before)
console.log('PASS · missed steps return to the best and open again once it is repeated')
