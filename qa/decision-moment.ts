import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { Film, demo, timeline } from '../src/film.ts'
import { diveMoment } from '../src/debrief.ts'
import { profileChart } from '../src/dive-profile.ts'
import { trainingProfile } from '../src/training.ts'
import { extendKit, fresh, loadout } from '../src/equipment.ts'
import { sites } from '../src/world.ts'
import { readBackup, writeBackup } from '../src/backup.ts'
import { abandonedLog } from '../src/abandoned.ts'
import { joinBackup } from '../src/bring.ts'
import { readSave, restoreProfile } from '../src/profile.ts'
import { shownWarning, titleOf, warningAt } from '../src/warnings.ts'

// A new diver goes on for a while after the first warning and then turns. The
// card has to say how late that was, and the replay has to show the warning.
function dive(code: string, target: number, delay: number, { site = events[code].pool ? 4 : 1, practised = false } = {}) {
  const training = trainingProfile(practised ? { xp: 900, practice: { [code]: 200 }, best: { [code]: 40 } } : {})
  const d = new Dive({ code, target, site: sites[site], training, perks: loadout(fresh(), events[code], sites[site]).perks })
  const film = new Film(), seen: { at: number, mark: number, title: string }[] = []
  let atTurn = '', stopped = Infinity
  d.start()
  for (let i = 0; i < 60 * 300 && !d.finished; i++) {
    if (d.check || d.ears > .72) d.equalize()
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    if (seen.length && d.t - seen[0].at >= delay && ['down', 'swim', 'static'].includes(d.phase) && !d.braking) {
      stopped = d.t
      atTurn = titleOf(shownWarning(d))
      d.turn()
    }
    d.tick(1 / 60, d.sta ? d.focus < .5 : true)
    film.take(d, d.cycle)
    const title = titleOf(shownWarning(d))
    if (title && title !== seen.at(-1)?.title) seen.push({ at: d.t, mark: d.progress, title })
  }
  assert(d.finished)
  const log = { code, site, target, card: d.card, time: d.t, energy: Math.round(d.energy), mode: 'Training', system: d.rules.name,
    film: film.frames, trace: d.trace, blackout: d.blackout, intervention: d.intervention, entryReserve: 100, reason: d.reason,
    kit: d.gear, breath: d.breath, surface: film.frames.at(-1)[6] === 6 ? { mask: d.maskAt, hand: d.signalAt, voice: d.deadline, end: d.deadline } : null,
    training: { next: events[code].pool ? 25 : 10 }, turned: d.turned, warned: d.warned, result: Math.floor(d.progress * 10) / 10 }
  // What the logbook gives back after a reload.
  return { d, seen, atTurn, stopped, log: JSON.parse(JSON.stringify(log)) as typeof log }
}
// The same dive after a backup, restored in an empty browser, saved and opened
// again there, and after joining the progress of someone who already plays.
const player = (saved: object) => extendKit(restoreProfile(fresh(), saved))
function brought(log) {
  const backup = readBackup(writeBackup(player({ logs: [{ ...log, when: 500 }] }), () => ''))
  assert.equal(backup.skipped, 0)
  const restored = player(readSave(JSON.stringify(player(backup.profile))).saved)
  const joined = joinBackup(player({ logs: [{ ...log, when: 900, warned: undefined, turned: undefined }] }), backup, () => '').profile
  assert.deepEqual(joined.logs.map(l => l.when), [900, 500])
  return [restored.logs[0], joined.logs[1]] as any[]
}
const card = (log) => {
  const m = diveMoment([log], log)
  return { ...m, text: m.title + ' · ' + m.note }
}
function checkReplay({ d, seen, stopped, log }: ReturnType<typeof dive>, what: string) {
  assert(seen.length, what)
  assert(card(log).at < seen[0].at - 1.5, what + ' replay starts after the first warning')
  const track = timeline(log), s = new Dive({ code: log.code, target: log.target, site: sites[log.site], perks: log.kit, breath: log.breath }) as any
  const at = (t: number) => {
    track.sample(s, t)
    return s.returnCue ? titleOf(warningAt(track.warned, t)[2]) : ''
  }
  // Forwards, and then again from the end, as after seeking back.
  for (const list of [seen, [...seen].reverse()]) for (const w of list) {
    assert.equal(at(w.at + .1), w.title, what + ' · ' + w.title + ' is late in the replay')
    assert.notEqual(at(w.at - .1), w.title, what + ' · ' + w.title + ' is early in the replay')
  }
  assert.equal(at(1), '', what)
  if (Number.isFinite(stopped)) assert.equal(at(stopped + 1.3), '', what + ' still warns after the turn')
  for (const back of brought(log)) {
    assert.deepEqual([back.warned, back.turned], [log.warned, log.turned], what + ' came back different')
    // The goals here are made up, and a backup only keeps complete ones.
    assert.deepEqual(card({ ...back, training: log.training }), card(log), what)
    assert.deepEqual(timeline(back).warned, track.warned, what)
  }
  assert(log.warned.length <= 3 && JSON.stringify(log.warned).length < 90, 'A warning record should stay small')
  const first = profileChart(log as any).match(/data-seek="([\d.]+)">Warning</)
  assert(Math.abs(Number(first[1]) - seen[0].at) < .1, what + ' has no mark in the profile')
}

const shown: string[] = []
for (const code of ['CWT', 'FIM']) {
  const verdicts = new Set<string>()
  for (const delay of [0, 1, 2, 3, 3.5, 4, 4.5, 6]) {
    const run = dive(code, 40, delay), { log, d, atTurn } = run, what = code + ' turned ' + delay + ' s after the warning'
    const { text, title } = card(log)
    checkReplay(run, what)
    // The card never contradicts what was on screen at the turn.
    const verdict = d.blackout ? 'too late' : atTurn === 'Blackout ahead' ? 'late' : 'in time'
    verdicts.add(verdict)
    assert(title.startsWith('Turned ' + verdict + ' at ' + log.result + ' m'), what + ' · ' + atTurn + ' · ' + text)
    assert.equal(/Good call/.test(text), verdict === 'in time', what + ' · ' + text)
    if (verdict === 'late') {
      const now = run.seen.find(s => s.title === 'Turn now')
      assert(text.includes('“Turn now” came at ' + Math.floor(now.mark * 10) / 10 + ' m. You surfaced with ' + log.energy + '%.'), text)
    }
    if (d.blackout) assert(text.includes('It came at ' + Math.floor(run.seen[0].mark * 10) / 10 + ' m.'), text)
    if (delay <= 2) assert.equal(verdict, 'in time', what)
    if (delay === 4) assert.equal(verdict, 'late', what)
    if (code === 'CWT' && [3, 4.5].includes(delay)) assert.equal(verdict, delay === 3 ? 'late' : 'too late', what)
    assert(text.length < 170, text)
    shown.push(what + ' · ' + log.energy + '% → ' + text)
  }
  assert.equal(verdicts.size, 3)
}
// No way back to pay for in a pool. Late is when half of the last call is gone.
for (const [code, target] of [['DYN', 100], ['STA', 180]] as const) for (const delay of [0, 2, 3, 4, 5, 5.5, 6, 9]) {
  const run = dive(code, target, delay), { log, d } = run, { text } = card(log)
  const what = code + ' stopped ' + delay + ' s after the warning'
  checkReplay(run, what)
  if (d.blackout) assert.match(text, /Went on too long.*It came at/, what)
  else if (d.turned.by === 'urge') assert.match(text, /had to breathe/, what)
  else {
    const call = log.warned.find(w => titleOf(w[2]) === 'Surface now')
    const late = !!call && log.turned.reserve < call[3] / 2
    assert.match(text, late ? /Stopped late at .*“Surface now” came at .* You surfaced with \d+%/ : /Stopped in time at .*Good call/, what)
  }
  shown.push(what + ' · ' + log.energy + '% → ' + text)
}
for (const pattern of [/^DYN.*Stopped in time/, /^DYN.*Stopped late/, /^DYN.*Went on too long/])
  assert(shown.some(line => pattern.test(line)), 'Never happened: ' + pattern)

// A dive saved before this opens as before: no warning, no praise, no blame.
for (const [code, delay] of [['CWT', 0], ['CWT', 4], ['CWT', 4.5], ['DYN', 3]] as const) {
  const { log } = dive(code, code === 'DYN' ? 100 : 40, delay)
  const old = { ...log, warned: undefined, turned: { by: log.turned?.by, at: log.turned?.at } as typeof log.turned }
  const { text } = card(old)
  assert.doesNotMatch(text, /Good call|in time|came at|Blackout ahead/, text)
  if (!old.blackout) assert.match(text, /^(Turned|Stopped) at .* after a warning\./, text)
  const track = timeline(old), s = new Dive({ code, target: old.target, site: sites[old.site] }) as any
  for (let t = 0; t < old.time; t += .25) {
    track.sample(s, t)
    assert.equal(s.returnCue, 0, 'An old dive shows a warning that was never saved')
  }
  assert(!/Warning/.test(profileChart(old as any)))
  // A damaged list doesn't stop the replay either.
  for (const warned of [{}, [null], [[1, 2]], [['7', 8, 3, 50]], [[7, 8, 99, 50]]])
    assert.equal(timeline({ ...old, warned }).warned, undefined)
}
// A dive with nothing to warn about has none, and neither has a demonstration.
const calm = dive('CWT', 10, 0)
assert.deepEqual([calm.log.card, calm.log.warned], ['white', []])
assert.equal(timeline(demo('CWT', 1, 20)).warned, undefined)
for (const back of brought(calm.log)) assert.deepEqual(back.warned, [], 'No warning is not the same as not known')
// A dive that the player left has them as well.
{
  const d = new Dive({ code: 'CWT', target: 40, site: sites[1], training: trainingProfile(), perks: loadout(fresh(), events.CWT, sites[1]).perks })
  const film = new Film()
  d.start()
  for (let i = 0; i < 60 * 120 && !d.warned.length; i++) {
    if (d.check || d.ears > .72) d.equalize()
    d.tick(1 / 60, true)
    film.take(d, d.cycle)
  }
  const left = JSON.parse(JSON.stringify(abandonedLog(d, fresh())))
  assert.equal(left.warned.length, 1)
  for (const back of brought(left)) assert.deepEqual([back.abandoned, back.warned], [true, left.warned])
}
// A blackout after a turn with enough in hand was not a late turn.
const { log: slow } = dive('CWT', 40, 4.5)
assert.doesNotMatch(card({ ...slow, turned: { ...slow.turned, reserve: 60, cost: 35 } }).text, /too late|first warning/)
assert.doesNotMatch(card({ ...slow, warned: [] }).text, /first warning/)
console.log('PASS · The card and the replay agree on the warning\n' + shown.join('\n'))
