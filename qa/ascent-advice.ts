// The way up gives one instruction for each part of the water. It stays long
// enough to read and never takes back what the last one said.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { clock, Dive, events, pretty, snorkelLead, turnAge } from '../src/engine.ts'
import { pullReadout } from '../src/pull-timing.ts'
import { strokeControl } from '../src/glide.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { eliteProfile, trainingProfile } from '../src/training.ts'
import { sites } from '../src/world.ts'
const { AscentAdvice } = await import('../src/ascent-advice.ts').catch(() => ({} as any))

// The part of the game that chooses the line on screen, run as it stands.
const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
const block = app.match(/^  let title = '',\n    hint = ''[\s\S]*?(?=^  const skip = coach)/m)![0]
const names = ['d', 'e', 'phase', 'pool', 'sta', 'wall', 'plate', 'ready', 'count', 'protocol', 'held', 'stroking', 'lift',
  'rising', 'turning', 'ears', 'eqWarn', 'highEffort', 'touchHints', 'simRate', 'platePivot', 'advice', 'performance',
  'stopSwim', 'turnWarning', 'locked', 'gauge', 'cue', 'braced', 'level', 'away', 'turnAge', 'pretty', 'clock', 'snorkelLead', 'learning', 'state', 'pull', 'launching', 'guidedRun']
const say = new Function(...names, new Bun.Transpiler({ loader: 'ts' }).transformSync(
  'function line() {' + block + '\nreturn { title, hint }}').replace(/^\s*function line\(\) \{/, '').replace(/\}\s*$/, ''))

type Hand = 'held' | 'pairs' | 'short'
function ascent(code: string, target: number, hand: Hand, rate = 1, mode = 'Training', touch = true) {
  const training = trainingProfile({ xp: 700, practice: { [code]: 300 }, best: { [code]: target } })
  const d = new Dive({ code, target, site: sites[2], mode, training, perks: loadout(fresh(), events[code], sites[2]).perks }) as any
  const control = strokeControl(d), advice = AscentAdvice && new AscentAdvice()
  const lines: { title: string, hint: string, from: number, to: number, d: number }[] = []
  d.start()
  let real = 0
  for (const hz = 60; !d.finished && d.phase !== 'protocol' && real < 400; real += 1 / hz) {
    if (d.ears > .72) d.equalize()
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate') d.turn()
    const [on, off] = hand === 'pairs' ? [1.3, .7] : [.5, 1.1]
    const held = !d.up || hand === 'held' || real % (on + off) < on
    d.playRate = rate
    for (let i = 0; i < rate; i++) control ? control.tick(d, 1 / hz, held) : d.tick(1 / hz, held)
    if (!d.up) continue
    const lift = Math.round(d.buoyancy * 10) / 10, turning = d.tag && !d.sled && turnAge(d) < 1.68 && !d.sinking && !d.atBottomStop
    const { title, hint } = say(d, d.e, d.phase, false, false, false, false, false, false, false, held,
      d.strokes && d.cycle < d.strokes.until && d.phase === d.strokes.leg, lift,
      !turning && lift > 0 && (d.lineReleased || d.drive < .18) && d.v < -.05, turning, false, false,
      d.fitness?.sustained > 0 && d.load > .72, { matches: touch }, rate, () => turning, advice, { now: () => real * 1000 },
      0, false, false, null, null, false, 0, null, turnAge, pretty, clock, snorkelLead, () => false, {},
      control?.training && d.code === 'FIM' ? pullReadout(d, control) : undefined, false, false)
    const last = lines.at(-1)
    if (last?.title === title && last.hint === hint) last.to = real
    else lines.push({ title, hint, from: real, to: real, d: d.d })
  }
  assert(d.phase === 'protocol', code + ' never came up')
  return lines
}
for (const [code, target] of [['CWTB', 15], ['CWTB', 10], ['CWT', 40], ['FIM', 25], ['CNF', 25], ['VWT', 40], ['NLT', 40]] as const)
  for (const hand of ['pairs', 'held', 'short'] as const) for (const rate of [1, 2]) for (const mode of ['Training', 'Competition']) {
    const lines = ascent(code, target, hand, rate, mode)
    const name = [code, target + ' m', hand, rate + '×', mode].join(' ')
    const all = name + '\n' + lines.map(l => l.from.toFixed(1) + ' ' + l.d.toFixed(1) + ' m · ' + l.title + ' · ' + l.hint).join('\n')
    if (process.argv.includes('--all') && rate === 1) console.log(all)
    if (code === 'NLT') {
      assert(!all.includes('Swim to the surface'), all)
      assert(lines.some(l => l.title === 'Lift bag' && l.hint === 'Hold Lift for a faster ascent.'), all)
    }
    const spoken = lines.filter(l => l.title)
    for (const l of lines.slice(0, -1)) assert(!l.title || l.to - l.from > 1.9, 'Too short to read: "' + l.title + '" ' + (l.to - l.from).toFixed(1) + ' s\n' + all)
    assert(spoken.length <= 5, spoken.length + ' messages\n' + all)
    assert.equal(new Set(spoken.map(l => l.title)).size, spoken.length, 'A message comes back\n' + all)
    const eased = spoken.findIndex(l => /release|let go/i.test(l.title + l.hint))
    if (eased >= 0) for (const l of spoken.slice(eased + 1))
      assert(!/\b(hold|tap|kick|pull|stroke)\b/i.test(l.title + l.hint), 'Asks for effort after a glide\n' + all)
    for (const l of spoken) if (/final ascent|surfacing|get ready/i.test(l.title + l.hint)) assert(l.d <= 5, 'Too early at ' + l.d.toFixed(1) + ' m\n' + all)
    if (mode === 'Training' && rate === 1) assert(spoken.some(l => /final ascent/i.test(l.title)), 'Nothing about the finish\n' + all)
  }
// The glide meter asks for one pull at a time, so no line asks to hold the button.
// That goes for both modes, for keys and touch, and after a turn on the way down.
for (const touch of [true, false]) {
  const tap = touch ? 'Tap Pull' : 'Tap Space to pull'
  for (const mode of ['Training', 'Competition']) for (const hand of ['pairs', 'held', 'short'] as const) {
    const lines = ascent('FIM', 25, hand, 1, mode, touch), all = lines.map(l => l.title + ' · ' + l.hint).join('\n')
    assert(!/\bhold\b/i.test(all), 'Asks to hold the line · ' + mode + '\n' + all)
    if (mode === 'Training') assert(lines.some(l => l.hint === tap + ', glide, then tap again.'), 'The rhythm is not explained\n' + all)
  }
  const line = (code: string, mode: string, extra: object) => {
    const d = new Dive({ code, target: 40, site: sites[2], mode, training: trainingProfile() }) as any
    d.strokes = strokeControl(d)
    Object.assign(d, { phase: 'up', d: 20, t: 40, v: 0, turnAt: 38, energy: 60 }, extra)
    return say(d, d.e, d.phase, false, false, false, false, false, false, false, false, false, 0, false, false, false, false, false,
      { matches: touch }, 1, () => false, new AscentAdvice(), { now: () => 0 }, 0, false, false, null, null, false, 0, null,
      turnAge, pretty, clock, snorkelLead, () => false, {})
  }
  for (const mode of ['Training', 'Competition'])
    assert.equal(line('NLT', mode, {}).hint, touch ? 'Hold Lift for a faster ascent.' : 'Hold Space to lift faster.')
  for (const mode of ['Training', 'Competition']) for (const extra of [{ gaveInAt: 38 }, { fillStop: 'empty', tag: false }]) {
    assert.equal(line('FIM', mode, extra).hint, tap + ', glide, then tap again.', JSON.stringify(extra))
    assert(line('CWT', mode, extra).hint.startsWith(touch ? 'Hold Kick ' : 'Hold Space to kick '), 'Fins lost their prompt')
  }
  assert.equal(line('FIM', 'Competition', { turnAt: 20 }).title, tap)
  assert.equal(line('CWT', 'Competition', { turnAt: 20 }).title, touch ? 'Hold Kick' : 'Hold Space to kick')
}
// In the Cove dive a distance goal flashed between a timed catch and
// the next pull request. Follow four requests, then ignore one to coast.
{
  const site = sites[30], code = 'FIM'
  const d = new Dive({code, site, target: 15, training: eliteProfile(code), mode: 'Training', assist: true,
    perks: loadout(fresh(), events.FIM, site).perks})
  const control = d.strokes = strokeControl(d)
  d.start()
  let taps = 0, due = 0, heldTo = 0, coast = false
  for (let i = 0; i < 90 * 20 && !d.finished; i++) {
    const held = d.t < heldTo
    control.tick(d, 1/90, held)
    if (d.phase !== 'down' || d.t < 2.2) continue
    const reading = pullReadout(d, control)
    const {title, hint} = say(d, d.e, d.phase, false, false, false, false, false, false, false,
      held, d.cycle < control.until, d.buoyancy, false, false, true, false, false, {matches:true}, 1,
      () => false, null, {now: () => d.t*1000}, 0, false, false, null, null, false, 0, null,
      turnAge, pretty, clock, snorkelLead, () => false, {}, reading)
    if (hint.startsWith('Next glide mark')) {
      assert.equal(taps, 5, 'glide goal interrupted the pull sequence')
      coast = true
      break
    }
    if (!taps || (due && d.t >= due)) {
      control.press(d)
      taps++
      due = 0
      heldTo = d.t + .13
    } else if (reading?.due && !due && taps < 5) {
      assert.equal(title, 'Pull now')
      due = d.t + .28
    }
  }
  assert(coast, 'bring the goal back on a sustained glide')
}
console.log('PASS · One readable instruction for each part of the way up')
