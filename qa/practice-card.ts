// Follow the card with the avatar, site and kit that earned it. All times
// and settings here are for the game, including the simulated user inputs.
import assert from 'node:assert/strict'
import { AscentAdvice } from '../src/ascent-advice.ts'
import { Dive, events, range, saveReserve, turnAge } from '../src/engine.ts'
import { fresh, loadout, type PlayerState } from '../src/equipment.ts'
import { strokeControl } from '../src/glide.ts'
import { goalFor, maxXP, practiceCap, settleTraining, trainingProfile } from '../src/training.ts'
import { nextDive, nextLine } from '../src/training-view.ts'
import { sites } from '../src/world.ts'

const tick = 1 / 90
type Style = 'held' | 'rhythm' | 'lift'
function play(code: string, profile: ReturnType<typeof trainingProfile>, style: Style, index = 0, tune?: PlayerState['tune']) {
  const site = sites[index], limits = range(code, site.limit), target = goalFor(profile, code, limits)
  const kit = loadout({ ...fresh(), tune }, events[code], site).perks
  const d = new Dive({ code, site, target, training: structuredClone(profile), perks: kit, mode: 'Training', assist: true })
  const control = strokeControl(d), advice = new AscentAdvice()
  let was = false, release = Infinity
  d.start()
  for (let i = 0; i < 400 / tick && !d.finished; i++) {
    if (d.phase === 'protocol') { d.signal(d.protocol); continue }
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate' && d.atPlateTime > (target === 10 ? .2 : .3)) d.turn()
    if (d.up && style === 'lift' && release === Infinity) {
      // Wait for the turn prompt to give way to the glide cue, then
      // allow 300 ms to lift the finger or stop tapping.
      const line = turnAge(d) < 1.68 ? { title: 'Turning', hint: '' } : advice.next(d)
      if (advice.hold(d, line, d.t * 1000).title === 'Release to glide') release = d.t + .3
    }
    const press = style === 'held' || (style === 'rhythm'
      ? d.up ? (d.t - d.turnAt) % 3 < 2 : d.b <= .08
      : d.t < release && (code !== 'FIM' || d.t % 2 < .1))
    if (press && !was) control.press(d)
    was = press
    control.tick(d, tick, press)
  }
  assert.equal(d.card, 'white', code + ' at ' + site.name + ' · ' + style + ' · ' + d.reason)
  if (style === 'lift') assert(d.t > release, code + ' never gave the cue')
  const log = { code, target, result: target, site: index, kit, breath: d.breath, trace: d.trace, mode: 'Training', assist: d.assist,
    entryReserve: d.entryReserve, entryLoad: d.entryLoad, card: d.card, time: d.t, energy: Math.round(d.energy) }
  return { ...log, training: settleTraining(profile, log, limits) }
}

for (const code of ['CNF', 'FIM', 'CWTB', 'CWT']) {
  for (const site of [0, 1, 2, 31, 46]) {
    const p = trainingProfile()
    const first = play(code, p, 'held', site), line = nextLine(first)
    assert(first.trace.every(r => r[9] > 0), 'The starter rig changed')
    assert.match(line, /Work toward 36% left/)
    assert.match(line, code === 'FIM' ? /tap Pull every 2 s/ : code === 'CNF' ? /Hold Stroke/ : /Hold Kick/)
    assert(line.includes('Release to glide') && !line.includes('sink'))
    assert(!nextLine({ ...first, mode: 'Competition' }).includes('Release to glide'))
    assert(nextLine({ ...first, entryReserve: 80 }).endsWith('Rest longer first.'))
    assert(nextLine({ ...first, trace: [[0, 0, 100]] }).endsWith(saveReserve(code)))
    assert.equal(nextLine(first, false), '')
    const old = play(code, structuredClone(p), 'rhythm', site)
    const now = play(code, p, 'lift', site)
    assert(now.energy > old.energy, code + ' at ' + sites[site].name)
    if (code === 'CNF') assert(old.energy < 36)
    if (now.energy < 36) {
      assert.equal(code, 'CNF')
      assert(nextLine(now).includes('Work toward 36% left'))
      assert.equal(nextDive(now)[0], 'restart')
      assert(play(code, p, 'lift', site).energy >= 36)
    }
    console.log(code, sites[site].name, '·', old.energy + '% → ' + now.energy + '%')
  }
}

// A different avatar setup can already sink before that very same tag.
// Depth alone cannot select the tip.
const sinking = play('CNF', trainingProfile(), 'held', 0, { saltKg: 4.5 })
assert(sinking.target === 10 && sinking.trace.some(r => r[9] < 0))
assert(nextLine(sinking).endsWith(saveReserve('CNF')))

// At full technique and XP the same rhythm can spend exactly the same reserve
// forever. One free change in the game's Tune kit can open the next step.
for (const [code, target] of [['CNF', 90], ['FIM', 110], ['CWTB', 100], ['CWT', 105]] as const) {
  const p = trainingProfile({ xp: maxXP, practice: { [code]: practiceCap }, best: { [code]: target } })
  const history = Array.from({ length: 5 }, () => play(code, p, 'rhythm')).reverse()
  const [now, prior, older] = history
  assert(history.every(l => l.energy === now.energy && l.energy < 10 && l.training.next === target))
  assert(now.trace.some(r => r[9] < 0))
  const usual = nextLine(now)
  assert(usual.endsWith(saveReserve(code)), 'Keep the freefall advice where the avatar sinks')
  assert.equal(nextLine(now, true, [now, prior]), usual)
  assert.equal(nextLine(history[3], true, history), usual, 'A later dive changed an earlier tip')
  assert.equal(nextLine(now, false, history), '')
  const tip = nextLine(now, true, history)
  assert.equal(nextLine(now, true, [now, prior, older]), tip)
  assert.equal(nextLine(older, true, history), tip)
  assert.match(tip, /10% left.*free.*Gear shop → Tune kit/)
  assert(!tip.includes('or try'))
  assert.equal(nextDive(now)[0], 'restart')
  for (const change of [{ entryReserve: 99 }, { entryLoad: 1 }, { code: 'DNF' }, { site: 1 }, { card: 'yellow' },
    { target: target - 5 }, { energy: now.energy - 1 }, { kit: { ...prior.kit, suitMm: 2 } }, { breath: { start: 5 } },
    { training: { ...prior.training, xp: 900 } }, { training: { ...prior.training, practice: 90 } }]) {
    assert.equal(nextLine(now, true, [now, { ...prior, ...change }, older]), usual)
  }
  const tired = { ...now, entryReserve: 99 }
  assert(!nextLine(tired, true, [tired, prior, older]).includes('Tune kit'))
  const tune = code === 'CNF' ? { saltKg: 2.5 } : { suitMm: 2 }
  const different = play(code, p, 'rhythm', 0, tune)
  assert(different.energy >= 10 && different.training.next === target + 5)
  assert.equal(nextDive(different)[0], 'trainNext')
  assert.equal(play(code, p, 'rhythm', 0, tune).target, target + 5)
  console.log(code, target + ' m ·', now.energy + '% × 5 → ' + different.energy + '% · white at ' + (target + 5) + ' m')
}
