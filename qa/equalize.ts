// Equalizing far too early is wasted and costs a little. Doing it on the gold
// gauge costs nothing extra. Near the fill, one line names both choices.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { eliteProfile, trainingProfile } from '../src/training.ts'
const club = trainingProfile({ xp: 450, practice: { CWT: 180, CWTB: 180, FIM: 180 }, best: { CWT: 30, CWTB: 30, FIM: 30 } })
const deep = trainingProfile({ xp: 1100, practice: { CWT: 300 }, best: { CWT: 80 } })

const swim = (target: number, code: string, press: (d: Dive) => boolean, profile = club) => {
  const d = new Dive({ code, target, site: sites[0], training: profile })
  d.start()
  let presses = 0
  for (let i = 0; i < 60 * 400 && !d.finished; i++) {
    if (d.phase === 'plate') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    if (d.phase === 'down' && press(d)) { presses++; d.equalize() }
    if (d.fillDue) d.chargeFill()
    d.tick(1 / 60, d.phase === 'down' || (d.up && d.d > 4))
  }
  return { d, presses }
}
let next = 0
const mash = (d: Dive) => d.t >= next && (next = d.t + .5) > 0
for (const [code, target] of [['CWTB', 10], ['CWT', 25], ['FIM', 20]] as const) {
  const good = swim(target, code, d => d.ears > .7)
  next = 0
  const poor = swim(target, code, mash)
  const cost = good.d.energy - poor.d.energy
  console.log(code, target + ' m · on gold', good.presses, 'presses,', good.d.energy.toFixed(1) + '% left · mashing',
    poor.presses, 'presses,', poor.d.eqCount, 'worked,', poor.d.energy.toFixed(1) + '% left')
  assert.equal(good.d.card, 'white', good.d.reason)
  assert(good.presses < poor.presses / 2)
  assert(cost >= 2, code + ' · mashing Equalize costs only ' + cost.toFixed(1) + ' points of reserve')
  assert(cost <= 12, code + ' · a small cost, not ' + cost.toFixed(1))
  assert(poor.d.eqCount < poor.presses, 'Every wasted press was counted as an equalization')
  assert.equal(poor.d.card, 'white', 'Mashing alone must not end the dive')
}
console.log('PASS · Far too early is wasted, with a small cost')

// Just before gold still works and is free, as before.
for (const at of [.3, .45, .62, .9]) {
  const d = new Dive({ code: 'CWTB', target: 20, site: sites[0], training: club })
  d.start()
  while (d.ears < at) d.tick(1 / 60, true)
  const before = d.energy
  assert(d.equalize() && d.ears === 0 && d.energy === before && d.eqCount === 1, 'At ' + at)
}
console.log('PASS · A little early still works')

const { equalizeHint } = await import('../src/equalize-hint.ts' as string).catch(() => ({})) as any
assert(equalizeHint, 'Near the fill the game says only Q, then a moment later only E')
for (const touch of [true, false]) {
  const d = new Dive({ code: 'CWT', target: 80, site: sites[0], training: deep })
  d.start()
  const said: string[] = []
  let both = 0
  for (let i = 0; i < 60 * 120 && !d.up && !d.eqLocked && d.stress < 1; i++) {
    // The reviewer's dive: equalize on gold only until the fill is offered, then wait.
    if (d.ears > .62 && !d.fillDue) d.equalize()
    d.tick(1 / 60, true)
    const now = equalizeHint(d, touch, 1)
    const text = now ? now.title + ' · ' + now.hint : ''
    if (text && said.at(-1) !== text && !/Automatic turn/.test(said.at(-1) ?? '')) said.push(text)
    if (!d.fillDue || d.ears <= .61 || d.ears >= 1) continue
    both++
    assert(touch ? /Charge/.test(text) && /Equalize/.test(text) : /\bQ\b/.test(text) && /\bE\b/.test(text),
      'Both ways out while the gauge fills: ' + text)
  }
  assert(both > 10, 'The gauge never filled near the charge')
  const paused = said.at(-1)
  assert(/paused/.test(paused) && (touch ? /Equalize.*[Cc]harge/ : /\bE\b.*\bQ\b/).test(paused), 'A full gauge: first one, then the other: ' + paused)
  if (touch) assert(!/Press|\b[QET]\b/.test(said.join()), 'Keys on a touch screen: ' + said.join())
  console.log(said.join('\n'))
}
const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
assert(/equalizeHint\(d, touchHints\.matches, simRate\)/.test(app) && !/to clear the gauge/.test(app), 'The prompt in the water')
console.log('PASS · One line names both choices near the fill')

// After two EQs, wait until the next pressure stop. Between ticks the
// controls must see the pressure at the new depth. One tick earlier Q
// still works. Right at the stop E must come first, unlike the final
// mouthfill lock where neither key can help.
let crossings = 0
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF', 'VWT', 'NLT', 'SKA']) for (const hz of [30, 90, 120]) {
  const start = () => {
    const d = new Dive({ code, target: 80, site: sites[0], training: eliteProfile(code) })
    d.start()
    return d
  }
  const advance = (d: Dive) => {
    if (d.eqProgress < 2 && d.ears > .72) assert(d.equalize())
    d.tick(1 / hz, true)
  }
  const d = start(), name = code + ' at ' + hz + ' Hz'
  let ticks = 0
  while (ticks < 45 * hz && (d.eqProgress < 2 || d.pressureLoad(Math.log(d.pressure)) < 1)) {
    advance(d)
    ticks++
  }
  assert(d.phase === 'down' && d.eqProgress === 2 && !d.eqLocked, name)
  assert(!d.chargeFill(), name + ' charged through an ordinary pressure stop')
  assert(d.ears >= 1 && d.v === 0 && !d.fillCue, name)
  assert.match(equalizeHint(d, false).hint, /Press E.*then Q/, name)
  assert(d.equalize() && d.chargeFill() && !d.chargeFill(), name + ' must allow one charge after E')

  const prior = start()
  for (let i = 0; i < ticks - 1; i++) advance(prior)
  assert(prior.pressureLoad(Math.log(prior.pressure)) < 1 && prior.chargeFill(), name + ' blocked a timely charge')
  crossings++
}
console.log('PASS ·', crossings, 'ordinary pressure stops, with charging just before and after EQ')
