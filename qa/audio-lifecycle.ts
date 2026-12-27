// Leave the game in every way the phone model knows and check that sound comes
// back: by itself where the phone allows it, otherwise with a visible label and
// a tap or two. No audio device, browser or network is involved.
import assert from 'node:assert/strict'
import { AudioPlayback } from '../src/audio-playback.ts'
import { AudioSea } from '../src/sound.ts'
import { Game, type Kind, Phone, type Quirks } from './audio-phone.ts'

const flags = ['quiet', 'late', 'lies', 'relock', 'deaf', 'unsettled', 'abrupt'] as const
const trips: Record<string, (phone: Phone) => Promise<void>> = {
  async 'a glance away'(phone) { await phone.leave(false, .15); await phone.back(undefined, false) },
  async 'another tab'(phone) { await phone.leave(false, 4); await phone.back(undefined, false) },
  async 'another app'(phone) { await phone.leave(); await phone.back() },
  async 'another app, no events'(phone) { await phone.leave(); await phone.back([]); await phone.tap() },
  async 'a call on screen'(phone) { phone.ring(); await phone.pass(5); phone.hangUp() },
  async 'another app during a call'(phone) { phone.ring(); await phone.leave(); await phone.back(); await phone.pass(3); phone.hangUp() },
}
const heard = (game: Game) => game.phone.audible && !!game.playback.mixer
// The mixer must match the player's switches, whichever output it ended up on.
function checkMix(game: Game, about: string) {
  const { sea } = game.playback as any
  for (const name of ['heartbeat', 'voice', 'music', 'effects'])
    assert(Math.abs(sea.channels[name].gain.level - Number(game.mix[name] !== false)) < .02, name + ' · ' + about)
}

// A small seeded generator keeps a failure repeatable.
let state = 1
const random = () => (state = (state * 48271) % 2147483647) / 2147483647
const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]

let cases = 0, alone = 0, most = 0, longest = 0
for (const [trip, go] of Object.entries(trips)) for (const kind of ['swim', 'dive', 'replay'] as Kind[])
  for (let bits = 0; bits < 1 << flags.length; bits++) for (const lost of [undefined, 'stuck', 'all stuck', 'closed'] as const) {
    // A replay shares the swim's path through the player. Sample it.
    if (kind === 'replay' && bits % 5) continue
    const quirks: Quirks = { lost, refuse: pick([0, 1, 2]) }
    flags.forEach((flag, i) => { quirks[flag] = !!(bits & 1 << i) })
    const about = [trip, kind, JSON.stringify(quirks)].join(' · ')
    const phone = new Phone(quirks), game = new Game(phone, kind)
    await game.start()
    await phone.pass(1)
    assert(heard(game), about)
    game.toggle('music')
    await go(phone)
    if (game.sheet) await game.resume()

    // Sound may take a moment. Silence without the label may not last. The
    // clock can stop just after one check, and the label takes two more.
    let silent = 0, gap = 0
    const listen = async (seconds: number, least = 0) => {
      for (let t = 0; t < seconds && (t < least || !heard(game)); t += .05) {
        await phone.pass(.05)
        silent = game.label || heard(game) ? 0 : silent + .05
        gap = Math.max(gap, silent)
        longest = Math.max(longest, silent)
        assert(silent < 2.3, 'Silent without a word · ' + about)
        assert(phone.open.length < 2, 'A second open output · ' + about)
      }
      return heard(game)
    }
    let taps = 0
    // A late interruption can stop the sound again just after the return.
    if (await listen(6, 1)) alone++
    while (!heard(game)) {
      assert(++taps < 3, 'Still silent after two taps · ' + about)
      await (random() < .5 ? phone.tap() : game.speaker())
      await listen(2.4)
    }
    most = Math.max(most, taps)
    // A phone may insist on a tap, or ruin an output it caught running. The
    // game stops its own before the page sleeps. Otherwise ask nothing of the player.
    const caught = /call/.test(trip) || quirks.late || quirks.abrupt
    const ruined = /app|call/.test(trip) && (lost === 'stuck' ? caught : lost)
    if (!ruined && !(quirks.relock && /app/.test(trip))) assert.equal(taps, 0, 'Needed a tap · ' + about)
    if (!/app|call/.test(trip)) assert(gap < .4, 'Slow to return · ' + about)
    assert(!game.label && game.sound, about)

    // Rejoin the pulse at its own pace. Nothing that was missed may pile up.
    await phone.pass(.3)
    const output = phone.open[0], since = output.currentTime
    checkMix(game, about)
    await phone.pass(5)
    const pulse = output.tones.filter(t => t.at > since && t.name === 'heartbeat')
    assert(pulse.length >= 10 && pulse.length <= 14, pulse.length + ' heart sounds in five seconds · ' + about)
    for (const { tones } of phone.outputs) {
      const beats = tones.filter(t => t.name === 'heartbeat').map(t => t.at).sort((a, b) => a - b)
      assert(beats.every((at, i) => !i || at - beats[i - 1] > .1), 'Two heartbeats at once · ' + about)
    }

    // In the menus the device stops, stays silent and is never asked for.
    game.pause(true)
    await phone.pass(5)
    assert(!output.running, 'Output left running · ' + about)
    const { asked } = phone
    await phone.leave()
    await phone.back()
    await phone.tap()
    await phone.pass(3)
    assert(!phone.audible && !game.label && phone.asked === asked, 'A paused game reached for the speaker · ' + about)
    cases++
  }
console.log('PASS ·', cases, 'returns ·', alone, 'without a tap · the rest within', most, '· longest unexplained silence', longest.toFixed(2), 's')

// The speaker keeps keyboard focus after a click. Playing on with other keys
// must still resume the sound, and Enter must not both resume and mute.
for (const [code, resumes] of [['KeyW', true], ['Space', false], ['Enter', false], ['KeyM', false]] as const) {
  const phone = new Phone({ quiet: true, relock: true }), game = new Game(phone, 'swim')
  await game.start()
  await phone.pass(1)
  await phone.leave()
  await phone.back()
  await phone.pass(2.5)
  assert(game.label && !heard(game))
  phone.tapping = true
  phone.document.send('keydown', { code, target: { closest: (rule: string) => /playSound|diveHead/.test(rule) } })
  phone.tapping = false
  await phone.pass(.3)
  assert.equal(phone.audible, resumes, code)
}
// Sound can return by itself as a finger comes down on "Resume sound", or
// between two impatient taps on it.
for (const impatient of [false, true]) {
  const phone = new Phone({ quiet: impatient }), game = new Game(phone, 'swim')
  await game.start()
  await phone.pass(1)
  phone.ring()
  await phone.pass(4)
  assert(game.label)
  phone.hangUp()
  if (impatient) await game.speaker()
  while (!heard(game)) await phone.pass(.05)
  await game.speaker()
  assert(game.sound && heard(game), 'The tap muted the sound it was meant to bring back')
  await phone.pass(1)
  await game.speaker()
  assert(!game.sound, 'A later tap still mutes')
}
// Pausing clears the label too, but no sound came back. The speaker mutes.
{
  const phone = new Phone(), game = new Game(phone, 'replay')
  await game.start()
  await phone.pass(1)
  phone.ring()
  await phone.pass(4)
  assert(game.label)
  game.pause(true)
  await game.speaker()
  assert(!game.sound)
}

// A link can open in a hidden tab and come to the foreground while
// the scene is still loading, before its own visibility handlers exist.
for (const event of ['visibilitychange', 'pageshow', 'focus', 'none', 'cancel']) {
  const phone = new Phone()
  const playback = new AudioPlayback(() => new AudioSea(), () => {}, phone.window)
  phone.document.hidden = true
  playback.wake()
  await phone.pass(1)
  assert.equal(phone.outputs.length, 0, 'No audio device before the page is visible')
  if (event === 'cancel') playback.mute()
  await phone.back(event === 'none' ? [] : [event === 'cancel' ? 'pageshow' : event], false)
  await phone.pass(2.4)
  assert.equal(playback.waiting, event !== 'cancel', 'No recovery prompt after ' + event)
  await phone.tap()
  await phone.pass(.3)
  assert.equal(phone.audible, event !== 'cancel', 'Lost the first tap after ' + event)
  assert.equal(phone.open.length, Number(event !== 'cancel'))
  playback.mute()
}

// A finished dive leaves its result cue and water playing for 1.4 s.
// The page may go away during that tail, when no scene owns the mixer.
{
  const phone = new Phone()
  const playback = new AudioPlayback(() => new AudioSea(), () => {}, phone.window)
  await phone.tap('water', () => playback.wake(true))
  await phone.pass(2)
  playback.mute(1.4)
  await phone.pass(.05)
  assert(phone.audible, 'The scorecard should allow the result cue to finish')
  await phone.leave(false, .4)
  assert(!phone.audible, 'The result cue continued after leaving the page')
  await phone.pass(1)
  await phone.back(undefined, false)
  await phone.tap()
  assert(!phone.audible && !phone.open[0].running, 'Returning to the scorecard restarted the output')
}

// The mix can change while the original output is stopped. A restore
// updates the settings in place and may remove a previous switch entirely.
for (const restore of [false, true]) {
  const phone = new Phone(), game = new Game(phone, 'swim')
  await game.start()
  game.toggle('music')
  await phone.pass(1)
  game.pause(true)
  await phone.pass(5)
  const output = phone.open[0], stopped = output.currentTime
  assert(!output.running)
  if (restore) {
    delete game.mix.music
    Object.assign(game.mix, { heartbeat: false, effects: false })
  } else game.toggle('effects')
  game.pause(false)
  assert.equal(output.currentTime, stopped)
  checkMix(game, 'before the first sample on return')
  await phone.pass(.5)
  assert(heard(game) && phone.outputs.length === 1)
  checkMix(game, 'after the device restarts')
}
console.log('PASS · Hidden launches, scorecard fades and channel settings before the first resumed sample')

// Now in any order.
let steps = 0
for (let seed = 1; seed <= 240; seed++) {
  state = seed * 7919
  const quirks: Quirks = { lost: pick([undefined, undefined, 'stuck', 'all stuck', 'closed'] as const), refuse: pick([0, 0, 1, 3]) }
  for (const flag of flags) quirks[flag] = random() < .4
  const phone = new Phone(quirks), game = new Game(phone, pick(['swim', 'dive', 'replay'] as const))
  const past: string[] = []
  await game.start()
  for (let i = 0; i < 24; i++, steps++) {
    const { hidden } = phone.document
    const act = hidden ? pick(['back', 'back', 'wait', 'hang up'])
      : pick(['leave', 'leave', 'flick', 'tab', 'ring', 'hang up', 'tap', 'tap', 'speaker', 'pause', 'resume', 'heartbeat', 'effects', 'blur', 'wait'])
    past.push(act)
    const about = JSON.stringify({ seed, quirks, past })
    if (act === 'leave') await phone.leave(true, random() * 3)
    if (act === 'tab') await phone.leave(false, random() * 3)
    if (act === 'flick') { await phone.leave(false, random() * .3); await phone.back(undefined, false) }
    if (act === 'back') await phone.back(pick([['visibilitychange'], ['pageshow', 'visibilitychange', 'focus'], ['focus', 'visibilitychange'], ['focus'], []]))
    if (act === 'ring' && !phone.call) phone.ring()
    if (act === 'hang up' && phone.call) phone.hangUp()
    if (act === 'tap') await phone.tap()
    if (act === 'speaker' && !game.sheet) await game.speaker()
    if (act === 'pause' && !game.paused) game.pause(true)
    if (act === 'resume' && game.sheet) await game.resume()
    if (act === 'heartbeat' || act === 'effects') game.toggle(act)
    if (act === 'blur') { phone.window.send('blur'); phone.window.send('focus') }
    await phone.pass(random() * 2.5)
    assert(phone.open.length < 2, 'A second open output · ' + about)
    if (!game.wanted) {
      await phone.pass(.6)
      assert(!phone.audible, 'Audible while muted, paused or hidden · ' + about)
      assert(!game.label)
    }
  }
  // However it got here, put the phone down on the table, then play on.
  const about = JSON.stringify({ seed, quirks, past })
  if (phone.document.hidden) await phone.back()
  if (phone.call) phone.hangUp()
  if (!game.sound) await game.speaker()
  if (game.sheet) await game.resume()
  else if (game.paused) await phone.tap()
  await phone.pass(6)
  for (let tap = 0; tap < 2 && !heard(game); tap++) { assert(game.label, about); await game.speaker(); await phone.pass(2.4) }
  assert(heard(game) && !game.label, 'Lost for good · ' + about)
  await phone.pass(.3)
  checkMix(game, about)
}
console.log('PASS ·', steps, 'random switches, calls, taps, mutes and channel changes, never lost, doubled or heard while muted')
