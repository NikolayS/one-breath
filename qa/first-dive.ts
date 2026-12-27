import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { restoreProfile, saveProfile } from '../src/profile.ts'
import { sites } from '../src/world.ts'

// A new player who knows nothing and does only what the current line says,
// one line at a time, comes back with a white card. Then the lines stop.
const { lesson, learning, learned } = await import('../src/first-dive.ts' as string).catch(() => ({})) as any
assert(lesson, 'Nothing teaches a new player during the first dive')
const actions: [RegExp, string][] = [
  [/^Take one breath/, 'start'], [/Hold (Kick|Stroke|Pull|Space)/, 'hold'], [/Equalize|press E\b/i, 'eq'],
  [/Tag & turn|press T\b/i, 'turn'], [/mask|press 1\b/i, 'signal'], [/OK/, 'signal'], [/Let go/, 'release'],
]
for (const code of ['CWTB', 'CWT', 'CNF', 'FIM']) for (const touch of [true, false]) {
  const state = fresh()
  assert(learning(state), 'A new player is not guided')
  const d = new Dive({ code, target: 10, site: sites[0], training: state.training, perks: loadout(state, events[code], sites[0]).perks })
  const controls = strokeControl(d)
  const said: string[] = []
  let holding = false, since = 0, line = ''
  for (let i = 0; i < 60 * 200 && !d.finished; i++) {
    const now = lesson(d, touch)
    const text = now ? now.title + ' · ' + now.hint : ''
    if (text && text !== line) {
      said.push(text)
      assert(text.length <= 110, code + ' says too much at once: ' + text)
      if (touch) assert(!/Space|[Pp]ress|\b[ETQ]\b/.test(text), 'Keys on a touch screen: ' + text)
      since = i
    }
    line = text || line
    // Half a second to read the line, then do what it says. Nothing else.
    const act = text && i - since > 30 ? actions.find(([words]) => words.test(text))?.[1] : ''
    if (d.phase === 'ready') { if (act === 'start') d.start() }
    if (act === 'hold' && !holding) { controls.press(d); holding = true }
    if (act === 'release') holding = false
    if (act === 'eq') d.equalize()
    if (act === 'turn') d.requestTurn()
    if (act === 'signal' && d.phase === 'protocol') d.signal(d.protocol)
    if (d.phase === 'protocol') holding = false
    controls.tick(d, 1 / 60, holding)
  }
  assert.equal(d.card, 'white', code + ' by the book: ' + d.reason + '\n' + said.join('\n'))
  assert(said.length >= 6 && said.length <= 14, code + ' gave ' + said.length + ' instructions\n' + said.join('\n'))
  assert(/tag/i.test(said.join()), 'The tag is never introduced')
  if (code === 'CWTB') console.log((touch ? 'Touch' : 'Keys') + ' · ' + said.join('\n       '))
  // Success ends it for good, through a save and a reload.
  learned(state)
  assert(!learning(state))
  let raw = ''
  saveProfile(state, (_, text) => { raw = text })
  assert(!learning(restoreProfile(fresh(), JSON.parse(raw))), 'The lesson came back after a reload')
}
// Do not assume a fresh-water player with different weights will coast
// home at the same depth. Cross that threshold using the actual lesson.
for (const touch of [true, false]) for (const assist of [true, false]) for (const heavy of [true, false]) {
  const state = fresh(), site = sites[2]
  const setup = heavy ? { ...state, tune: { suitMm: 1, freshKg: 4, saltKg: 4 } } : state
  const d = new Dive({ code: 'CWTB', target: 10, site, assist, mode: 'Training',
    training: state.training, perks: loadout(setup, events.CWTB, site).perks })
  const controls = strokeControl(d)
  let praised = false, release = Infinity, through = false
  d.start()
  for (let i = 0; i < 90 * 90 && !d.finished; i++) {
    const tip = lesson(d, touch)
    if (tip?.title === 'Well done') praised = true
    if (assist) assert(!/Equalize|gauge turns gold|gauge is gold/i.test(tip?.hint ?? ''))
    if (d.up && d.d <= 4.5 && d.d >= 4) through = true
    if (tip?.title.startsWith('Let go') && !Number.isFinite(release)) {
      assert(d.liftedHome, 'Told to float while the swimmer still needs propulsion')
      release = d.t + .3
    }
    if (!assist && d.ears > .7) d.equalize()
    if (d.phase === 'plate' && d.atPlateTime > .2) d.turn()
    if (d.phase === 'protocol') { d.signal(d.protocol); continue }
    controls.tick(d, 1 / 90, d.t < release)
  }
  assert(through && d.card === 'white', 'The Angelita lesson failed: ' + d.reason)
  assert.equal(praised, !assist, 'Equalization feedback needs to follow player input')
  if (!heavy) assert(Number.isFinite(release), 'The stock swimmer missed the final glide')
}
// Skipping is the same as knowing. Anyone with a white card already knows.
const veteran = restoreProfile(fresh(), { logs: [{ code: 'CWT', card: 'white', result: 10 }] })
assert(!learning(veteran), 'A player with a white card is taught again')
const failed = restoreProfile(fresh(), { logs: [{ code: 'CWT', card: 'red', result: 4 }] })
assert(learning(failed), 'One failed dive ended the lesson')
// Warnings and stops keep their own words.
const stopped = new Dive({ code: 'CWTB', target: 10, site: sites[0], training: fresh().training })
stopped.start()
for (let i = 0; i < 60 * 12 && stopped.stress < 1; i++) stopped.tick(1 / 60, true)
assert.equal(lesson(stopped, true), null, 'The lesson hides the pressure stop')
console.log('PASS · A first dive, one instruction at a time')
