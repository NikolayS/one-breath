import assert from 'node:assert/strict'
import { Dive, events, range } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { goalFor, settleTraining, trainingProfile, trainingRules } from '../src/training.ts'
import { sites } from '../src/world.ts'
import { play, tuned } from './attempt.ts'
import { Film } from '../src/film.ts'
import { readTrack, shownPrompt } from '../src/film-track.ts'
import { titleOf } from '../src/warnings.ts'

// Turning on the low reserve warning must bring the diver home, even with
// the button held all the way. Going on regardless must stay a gamble.
const depth = Object.keys(events).filter(code => !events[code].pool)
type Swim = 'held' | 'coast' | 'tap' | 'pace'
type Attempt = {
  code: string, target: number, site?: number, training?: ReturnType<typeof trainingProfile>
  energy?: number, down?: Swim, up?: Swim, react?: number, hz?: number, rate?: number, watch?: boolean
}
function dive({ code, target, site = 0, training = trainingProfile(), energy = 100, down = 'held', up = 'held',
  react = Infinity, hz = 30, rate = 1, watch = true }: Attempt) {
  const d = new Dive({ code, target, site: sites[site], training, perks: loadout(fresh(), events[code], sites[site]).perks })
  const control = strokeControl(d)
  d.start(energy < 100 ? { energy, remaining: 60 } : undefined)
  // A beginner turns at the urge to breathe unless Kick is pressed again. These
  // divers press on, so what they do about the warning is theirs alone.
  d.pushedOn = true
  let warned: { t: number, d: number, energy: number, cost: number }, turned: number, tapped = -9
  for (let i = 0; i < hz * 600 && !d.finished; i++) {
    d.playRate = rate
    if (d.ears > .72) d.equalize()
    if (d.fillDue) d.chargeFill()
    if (watch && !warned && d.lowDescentReserve) warned = { t: d.t, d: d.d, energy: d.energy, cost: d.returnCost }
    if (warned && d.phase === 'down' && !d.braking && d.t - warned.t >= react * rate) d.requestTurn()
    if (d.phase === 'plate') d.turn()
    if (d.up) turned ??= d.energy
    if (d.phase === 'protocol') d.signal(d.protocol)
    const style = d.up ? up : down
    if (style === 'tap' && d.t - tapped > d.e.period + .55) {
      tapped = d.t
      control?.press(d)
    }
    const held = style === 'held' || (style === 'coast' &&
      (d.up ? !d.liftedHome : d.phase === 'down' && !(d.b > .14 && d.v > .45))) ||
      // Short bursts with a rest between them, once clear of the turn
      (style === 'pace' && !d.liftedHome && (d.t - d.turnAt < 3 || (d.t - d.turnAt - 3) % 1.9 < 1))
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
  // The number on screen is what this diver then spends.
  const { d, warned } = dive({ code, target, react: 1.6 })
  assert(Math.abs(warned.energy - d.energy - warned.cost) < 1.5, code + ' forecast ' + warned.cost)
  // Ignoring it still ends the dive. No reserve is added anywhere.
  const pushed = dive({ code, target })
  assert(pushed.d.blackout && !pushed.d.coins, code + ' got away with ' + target)
  const alone = dive({ code, target, watch: false })
  for (const key of ['trace', 't', 'energy', 'load', 'cycle', 'rangeCost', 'bpm', 'events'] as const)
    assert.deepEqual(pushed.d[key], alone.d[key], code + ' forecast changed the dive: ' + key)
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
// Sample the transition at single reserve points. At 75 and 76 a revised
// bifins kick put a 1.5 s reply just inside the automatic tag window.
for (const hz of [30,60,90,120]) for (let energy = 68; energy <= 82; energy++) {
  const { d, warned } = dive({ code:'CWTB', target:10, energy, react:1.5, hz })
  assert(d.card !== 'red', [energy,hz,warned?.d,d.reason].join(' '))
}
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
  assert(missed < 2, code + ' was sent into the same failure ' + missed + ' times')
}
// The step opens again once the best leaves clearly more than the usual 10%.
for (const form of [0, -5]) for (const code of ['CWT', 'CWTB']) {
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
    for (const energy of [6, 15]) assert.equal(settleTraining(training, { ...card, card: 'white', target: best, result: best, energy }, limits).next, best)
    assert.equal(settleTraining(training, { ...card, card: 'white', target: best, result: best, energy: 21 }, limits).next, next)
  }
}
// A race is a fixed distance. Its best is a time and never a depth to go back to.
const racer = trainingProfile({ xp: 1100, practice: { '2×50': 300 }, best: { '2×50': 62 } }), before = structuredClone(racer)
settleTraining(racer, { code: '2×50', card: 'red', target: 100, result: 50, blackout: true }, range('2×50'))
assert.deepEqual(racer, before)
console.log('PASS · missed steps return to the best and open again once it is repeated')

// 6. The gauge can turn gold right after the first warning. Equalize goes
// first for a moment, but never over the call to turn, and the diver who then
// turns still gets home. Keeping all that for the replay changes nothing.
for (const [code, target, site] of [['CWT', 40, 1], ['FIM', 40, 1], ['DYN', 100, 4]] as const) for (const react of [.5, Infinity]) {
  const run = (filmed: boolean) => {
    const d = new Dive({ code, target, site: sites[site], training: trainingProfile(), perks: loadout(fresh(), events[code], sites[site]).perks })
    const control = strokeControl(d), film = new Film(), shown: { t: number, title: string }[] = []
    d.start()
    d.pushedOn = true
    for (let i = 0; i < 60 * 300 && !d.finished; i++) {
      if (d.ears > (d.t < 3 ? .45 : .7)) d.equalize()
      const called = shown.find(o => ['Turn now', 'Surface now'].includes(o.title))
      if (d.phase === 'plate' || d.phase === 'wall' || (called && d.t - called.t >= react && ['down', 'swim'].includes(d.phase) && !d.braking)) d.turn()
      if (d.phase === 'protocol') d.signal(d.protocol)
      control.tick(d, 1 / 60, true)
      const title = titleOf(shownPrompt(d))
      if (title !== (shown.at(-1)?.title ?? '')) shown.push({ t: d.t, title })
      if (d.lowDescentReserve && !d.eqLocked) assert(['Turn now', 'Blackout ahead'].includes(title), code + ' covered the call to turn with ' + title)
      if (filmed) film.take(d, d.cycle, { state: { view: 2 }, yaw: Math.sin(d.t), pitch: 0 })
    }
    assert(d.finished)
    return { d, film, titles: shown.map(o => o.title).filter(Boolean) }
  }
  const { d, film, titles } = run(true), alone = run(false).d, what = code + ' ' + titles.join(' › ')
  for (const key of ['trace', 't', 'energy', 'card', 'cycle', 'turned', 'reason'] as const) assert.deepEqual(d[key], alone[key], what + ' · ' + key)
  assert.equal(d.card !== 'red', react < 1, what + ' · ' + d.reason)
  if (!events[code].pool) assert(titles.join().includes('Urge to breathe,Equalize,Urge to breathe,Turn now'), what)
  // The list of warnings stays what it was: three steps up, never the gauge.
  assert.deepEqual(d.warned.map(w => titleOf(w[2])), titles.filter((x, i) => x !== 'Equalize' && titles.indexOf(x) === i), what)
  const track = readTrack(film.frames)
  for (const [t, , message] of d.warned) assert(track.prompt(t + .005) === message || d.turned.at - d.progress < .1, what)
}
console.log('PASS · Equalize gives way to the call to turn, and a kept replay changes no dive')
