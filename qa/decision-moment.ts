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
import { shownWarning, titleOf } from '../src/warnings.ts'
import { equalizeHint } from '../src/equalize-hint.ts'
import { most, shownPrompt } from '../src/film-track.ts'
import { urgeLabel } from '../src/breath.ts'
import { lesson } from '../src/first-dive.ts'

// What the live view puts on screen, in the order of its own list and kept
// apart from the recorder. Prompts that never meet a warning are left out.
function screen(d: Dive) {
  const eqWarn = d.ears > .61, gauge = equalizeHint(d, false), under = !['protocol', 'done'].includes(d.phase)
  if (!under || d.tagQueued || (d.canQueueTag && !eqWarn) || ['plate', 'wall'].includes(d.phase)) return ''
  if (d.phase === 'swim' && d.pushTime < .86) return ''
  if (d.up || d.braking) return ''
  if (d.sta && d.check > 0) return 'Judge check'
  if (d.phase === 'swim' || d.sta) return ['', 'Strong urge to breathe', 'Surface now'][d.returnCue]
  if (d.eqLocked) return ''
  if (d.lowDescentReserve) return d.energy < d.returnCost ? 'Blackout ahead' : 'Turn now'
  if (gauge) return gauge.title.replace(/ at [\d.]+ m$/, '')
  return !d.returnCue ? '' : d.target > d.fitness.familiar ? 'Urge to breathe' : 'Turn soon'
}

// A new diver goes on for a while after the first warning and then turns. The
// card has to say how late that was, and the replay has to show the warning.
function dive(code: string, target: number, delay: number, { site = events[code].pool ? 4 : 1, practised = false,
  eqAt = .72, early = 0, tap = false, look = null as null | ((t: number) => { view: number, yaw: number, pitch: number }) } = {}) {
  const training = trainingProfile(practised ? { xp: 900, practice: { [code]: 200 }, best: { [code]: 40 } } : {})
  const d = new Dive({ code, target, site: sites[site], training, perks: loadout(fresh(), events[code], sites[site]).perks })
  const film = new Film(), seen: { at: number, mark: number, title: string }[] = []
  const ticks: { t: number, title: string, held: boolean, urge: string, look: { view: number, yaw: number, pitch: number } }[] = []
  let atTurn = '', stopped = Infinity, held = false, surfaced = false
  d.start()
  for (let i = 0; i < 60 * 300 && !d.finished; i++) {
    if (d.check || d.ears > (d.t < early ? .45 : eqAt)) d.equalize()
    if (d.fillDue) d.chargeFill()
    if (d.phase === 'plate' || d.phase === 'wall') d.turn()
    const press = d.sta ? d.focus < (held ? .53 : .47) : !tap || (d.up ? d.t % 1.4 < .9 : d.t % 1.3 < .5)
    if (press !== held) film.hold(d, held = press)
    if (d.phase === 'protocol') d.signal(d.protocol)
    if (seen.length && d.t - seen[0].at >= delay && ['down', 'swim', 'static'].includes(d.phase) && !d.braking) {
      stopped = d.t
      atTurn = titleOf(shownWarning(d))
      d.turn()
    }
    d.tick(1 / 60, held)
    const lens = look?.(d.t)
    film.take(d, d.cycle, lens && { state: { view: lens.view }, ...lens })
    if (d.t && d.phase !== 'done' && (d.phase !== 'protocol' || !surfaced))
      ticks.push({ t: d.t, title: screen(d), held, urge: urgeLabel(d.urge), look: lens })
    surfaced ||= d.phase === 'protocol'
    const title = titleOf(shownWarning(d))
    if (title && title !== seen.at(-1)?.title) seen.push({ at: d.t, mark: d.progress, title })
  }
  assert(d.finished)
  const log = { code, site, target, card: d.card, time: d.t, energy: Math.round(d.energy), mode: 'Training', system: d.rules.name,
    film: film.frames, trace: d.trace, blackout: d.blackout, intervention: d.intervention, entryReserve: 100, reason: d.reason,
    kit: d.gear, breath: d.breath, surface: film.frames.at(-1)[6] === 6 ? { mask: d.maskAt, hand: d.signalAt, voice: d.deadline, end: d.deadline } : null,
    training: { next: events[code].pool ? 25 : 10 }, turned: d.turned, warned: d.warned, result: Math.floor(d.progress * 10) / 10 }
  // What the logbook gives back after a reload.
  return { d, seen, ticks, atTurn, stopped, log: JSON.parse(JSON.stringify(log)) as typeof log }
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
const covers = new Set(['Equalize', 'Descent paused', 'Mouthfill ready', 'Mouthfill closes', 'Judge check', 'Too early'])
// Halfway between two steps the replay has to show what the first one left on
// screen: every prompt, button and glance, forwards and then backwards.
function checkScreen(ticks: ReturnType<typeof dive>['ticks'], log, what: string) {
  const track = timeline(log), s = new Dive({ code: log.code, target: log.target, site: sites[log.site] }) as any
  const steps = ticks.slice(0, -1).map((o, i) => ({ ...o, t: (o.t + ticks[i + 1].t) / 2,
    // The button acts on the step that follows. A tap stays on for a moment.
    held: ticks[i + 1].held, tapped: ticks.slice(Math.max(0, i - 18), i + 2).some(x => x.held),
    still: [-12, 12].every(n => Math.abs((ticks[i + n]?.look?.pitch ?? 9) - o.look?.pitch) < .002) })).filter(o => o.t < track.finish - .005)
  // A blackout can end up to a fifth of a second after the last film frame.
  assert(steps.length > ticks.length - 14, what)
  for (const list of [steps, steps.toReversed()]) for (const o of list) {
    track.sample(s, o.t)
    const { prompt, input, look } = track.seen, when = what + ' at ' + o.t.toFixed(2) + ' s'
    assert.equal(titleOf(prompt), o.title, when)
    assert(input, when + ' has no input before ' + track.finish)
    assert.equal(input.urge, o.urge, when)
    if (o.held || !o.tapped) assert.equal(input.held, o.held, when)
    if (!o.look || o.look.view !== 2) assert.equal(look, null, when)
    // Within a few degrees in a quick glance, and within one once it rests.
    else assert(Math.hypot(look.yaw - o.look.yaw, look.pitch - o.look.pitch) < (o.still ? .015 : .09), when + ' looks ' + JSON.stringify([look, o.look]))
  }
}
const card = (log) => {
  const m = diveMoment([log], log)
  return { ...m, text: m.title + ' · ' + m.note }
}
function checkReplay({ d, seen, ticks, stopped, log }: ReturnType<typeof dive>, what: string) {
  assert(seen.length, what)
  assert(card(log).at < seen[0].at - 1.5, what + ' replay starts after the first warning')
  const track = timeline(log), s = new Dive({ code: log.code, target: log.target, site: sites[log.site], perks: log.kit, breath: log.breath }) as any
  const at = (t: number) => {
    track.sample(s, t)
    assert.equal(!!s.returnCue, !!track.seen.prompt && !covers.has(titleOf(track.seen.prompt)), what)
    return s.returnCue ? titleOf(track.seen.prompt) : ''
  }
  checkScreen(ticks, log, what)
  // Forwards, and then again from the end, as after seeking back.
  for (const list of [seen, [...seen].reverse()]) for (const w of list) {
    // Gone again before anyone could read it, as after turning at once. Then
    // the replay must not pretend it stayed, and says so in its own place.
    const until = ticks.find(o => o.t >= w.at && o.title !== w.title)?.t ?? Infinity
    if (until > w.at + .1) assert.equal(at(w.at + .1), w.title, what + ' · ' + w.title + ' is late in the replay')
    else {
      assert.equal(at(w.at + .1), '', what + ' · ' + w.title + ' stays too long in the replay')
      assert(track.seen.missed.startsWith(w.title + ' · shown for 0.1 s'), what + ' · ' + w.title + ' is lost in the replay')
    }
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

// 18: the gauge can fill up right on top of the first warning. The replay has
// to give way to Equalize and take the warning back, as the screen did, with
// each tap of the button and a look up through the mask. A pool finish too.
const glance = (t: number) => {
  const u = Math.max(0, Math.min(1, (t % 12 - 4) / .4)) * Math.exp(-4.3 * Math.max(0, t % 12 - 5))
  return { view: t < 3 ? 0 : 2, yaw: .3 * u, pitch: -.9 * u }
}
const bytes = (value: unknown) => JSON.stringify(value).length
for (const [code, target, delay] of [['CWT', 40, 4.5], ['FIM', 40, 4.5], ['DYN', 100, 3], ['DYN', 50, 0], ['STA', 180, 9]] as const) {
  let overlaps = 0, brief = 0, most = 0, share = 0, taps = 0
  for (const [eqAt, early] of [[.72, 0], [.7, 3], [.8, 3], [.96, 0], [1.01, 0]]) for (const tap of [false, true]) {
    const run = dive(code, target, delay, { eqAt, early, tap, look: glance }), what = code + ' overlap, EQ at ' + eqAt + (tap ? ', tapping' : '')
    const { log, ticks, d } = run, titles = ticks.map(o => o.title).filter((x, i, all) => x !== all[i - 1])
    if (run.seen.length) checkReplay(run, what)
    else checkScreen(ticks, log, what)
    // The same from a backup.
    if (eqAt === .7) for (const back of brought(log)) {
      assert.deepEqual([back.film, back.warned, back.turned], [log.film, log.warned, log.turned], what)
      checkScreen(ticks, back, what + ' from a backup')
    }
    const i = titles.findIndex((x, i) => covers.has(x) && titles[i - 1] && titles[i - 1] === titles[i + 1] && !covers.has(titles[i - 1]))
    if (i > 0) overlaps++
    const track = timeline(log), s = new Dive({ code, target, site: sites[log.site] }) as any
    for (let t = 0, was = ''; t < log.time; t += .05) {
      track.sample(s, t)
      const { missed, prompt } = track.seen
      if (missed && missed !== was) brief++
      if (missed) assert(!s.returnCue, what + ' repeats a warning that is still on screen')
      assert(!missed || log.warned.some(w => missed.startsWith(titleOf(w[2])) && t - w[0] < 8), what + ' · ' + missed + ' · ' + prompt)
      was = missed
    }
    if (tap && !d.sta) taps += ticks.filter((o, i) => o.held && !ticks[i - 1]?.held).length
    const plain = bytes([log.film[0].slice(0, 13), ...log.film.slice(1)]), extra = bytes(log.film) - plain
    most = Math.max(most, extra)
    share = Math.max(share, extra / plain)
  }
  if (['CWT', 'FIM'].includes(code)) assert(overlaps && brief && taps > 50, code + ' never covered the first warning')
  // A small part of a replay that is already kept, so far fewer go before it.
  assert(most < 2600 && share < .15, code + ' takes ' + most + ' more, ' + share)
  shown.push([code, target, 'overlaps', overlaps, 'brief', brief, 'taps', taps, 'at most', most, 'bytes more,', (100 * share).toFixed(1) + '%'].join(' '))
}
// Someone who never stops looking around, or a stuck button, fills no save.
// What wasn't kept is unknown after that, and the warnings still come up.
{
  const spin = dive('CWT', 40, 4.5, { look: t => ({ view: 2, yaw: Math.sin(t * 5), pitch: 0 }) }).log
  assert(spin.film[0].length < 2 * most[2] + 400)
  const d = new Dive({ code: 'CWT', target: 40, site: sites[1], training: trainingProfile() }), film = new Film()
  d.start()
  for (let i = 0; i < 60 * 40; i++) {
    if (d.ears > .6) d.equalize()
    d.tick(1 / 60, true)
    for (let n = 0; n < 6; n++) film.hold(d, n % 2 > 0)
    film.take(d, d.cycle)
    if (d.phase !== 'down' && d.phase !== 'count') break
  }
  assert(film.frames[0].length > 2 * most[1] && film.frames[0].length < 2 * most[1] + 200)
  const track = timeline({ code: 'CWT', site: 1, target: 40, film: film.frames, warned: [[9, 9, 1, 60]] })
  const s = new Dive({ code: 'CWT', target: 40, site: sites[1] }) as any
  track.sample(s, film.frames.at(-1)[0] / 1000 - .5)
  assert.deepEqual([track.seen.input.held, track.seen.look, s.returnCue], [null, null, 2], 'A stuck button lost the warning')
}

// A dive saved before this opens as before: no warning, no praise, no blame.
for (const [code, delay] of [['CWT', 0], ['CWT', 4], ['CWT', 4.5], ['DYN', 3]] as const) {
  const { log } = dive(code, code === 'DYN' ? 100 : 40, delay)
  const old = { ...log, warned: undefined, turned: { by: log.turned?.by, at: log.turned?.at } as typeof log.turned }
  const { text } = card(old)
  assert.doesNotMatch(text, /Good call|in time|came at|Blackout ahead/, text)
  if (!old.blackout) assert.match(text, /^(Turned|Stopped) at .* after a warning\./, text)
  // Nor does the film say what was on screen or pressed. Neither may a replay.
  old.film = log.film.map((row, i) => i ? row : row.slice(0, 13))
  const track = timeline(old), s = new Dive({ code, target: old.target, site: sites[old.site] }) as any
  // The last release kept warnings alone. They come up as they did there.
  const last = timeline({ ...log, film: old.film })
  for (let t = 0; t < old.time; t += .25) {
    last.sample(s, t)
    assert.deepEqual([last.seen.missed, last.seen.input, last.seen.look], ['', null, null])
    if (log.warned.length && t > log.warned[0][0] && t < log.warned[0][0] + 1.2 && t < last.finish) assert(s.returnCue, 'A saved warning is gone')
    track.sample(s, t)
    assert.deepEqual(track.seen, { prompt: 0, missed: '', input: null, look: null }, 'An old dive shows more than was saved')
    assert.equal(s.returnCue, 0, 'An old dive shows a warning that was never saved')
  }
  assert(!/Warning/.test(profileChart(old as any)))
  // A damaged list doesn't stop the replay either.
  for (const tail of [[1, 5], [1, 5, null], [1, -5, 10], [1, 5, 10.5], [2, 5, 10], ['1', 5, 10]]) {
    const film = [[...log.film[0].slice(0, 13), ...Array(8).fill(null), ...tail], ...log.film.slice(1)]
    const broken = timeline({ ...old, film })
    broken.sample(s, 5)
    assert.deepEqual([broken.seen.input, broken.seen.prompt], [null, 0], 'Made something of ' + tail)
  }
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
// 18: a new player can start tired, and then the call to turn comes within the
// first seconds, while the lesson is still on. It gives way in the same frame,
// stays away for the rest of the descent, and the replay shows the same.
{
  const calls = new Set(['Turn now', 'Blackout ahead', 'Turn soon', 'Urge to breathe'])
  let early = 0, called = 0
  for (const code of ['CWTB', 'CWT', 'CNF', 'FIM']) for (const energy of [25, 30, 35, 40, 45, 50, 60, 100])
    for (const rate of [1, 2]) for (const tap of [false, true]) {
      const what = [code, energy + '%', rate + '×', tap ? 'tapping' : 'holding'].join(' ')
      const run = (learning: boolean) => {
        const d = new Dive({ code, target: 10, site: sites[0], training: trainingProfile(), perks: loadout(fresh(), events[code], sites[0]).perks })
        const film = new Film(), ticks: { t: number, title: string }[] = []
        let first = Infinity, taught = 0
        film.track.learning = () => learning
        d.start(energy < 100 ? { energy, remaining: 60 } : undefined)
        d.playRate = rate
        for (let i = 0; i < 60 * 300 && !d.finished; i++) {
          if (d.ears > .72) d.equalize()
          if (d.phase === 'plate') d.turn()
          if (d.phase === 'protocol') d.signal(d.protocol)
          d.tick(1 / 60, !tap || d.t % 1.3 < .8)
          film.take(d, d.cycle)
          if (d.phase !== 'down' || !d.t) continue
          const title = screen(d), line = lesson(d, false)
          ticks.push({ t: d.t, title: titleOf(shownPrompt(d, learning)) })
          if (calls.has(title)) {
            first = Math.min(first, d.t)
            for (const touch of [false, true]) assert.equal(lesson(d, touch)?.title, undefined, what + ' covers ' + title + ' at ' + d.t.toFixed(2) + ' s')
            assert.equal(ticks.at(-1).title, title, what)
          } else if (line && !d.canQueueTag) {
            assert(first === Infinity, what + ' goes on with the lesson after a warning, at ' + d.t.toFixed(2) + ' s')
            taught++
          }
        }
        assert(d.finished, what)
        return { d, film, ticks, first, taught }
      }
      const { d, film, ticks, first, taught } = run(true), plain = run(false).d
      // A lesson is only words. The dive under it stays the same.
      for (const key of ['trace', 't', 'energy', 'card', 'cycle', 'warned', 'turned', 'reason'] as const) assert.deepEqual(d[key], plain[key], what + ' · ' + key)
      assert(taught > 30, what + ' teaches nothing')
      if (energy === 100) assert.equal(first, Infinity, what + ' warned on a rested first dive')
      const track = timeline(JSON.parse(JSON.stringify({ code, site: 0, target: 10, film: film.frames, warned: d.warned })))
      const s = new Dive({ code, target: 10, site: sites[0] }) as any
      for (const [i, { t, title }] of ticks.slice(0, -1).entries()) {
        const now = (t + ticks[i + 1].t) / 2
        if (now > track.finish - .005) break
        track.sample(s, now)
        assert.equal(titleOf(track.seen.prompt), title, what + ' in the replay at ' + now.toFixed(2) + ' s')
      }
      if (first < Infinity) called++
      // Before three seconds only the rehearsal of the way back can speak up.
      if (first < 3) early++
    }
  assert(early > 40 && called > early, 'Too few early calls: ' + early + ' of ' + called)
  shown.push('First lesson after a tired start · ' + called + ' warnings, ' + early + ' in the first 3 s, none covered')
}
// A blackout after a turn with enough in hand was not a late turn.
const { log: slow } = dive('CWT', 40, 4.5)
assert.doesNotMatch(card({ ...slow, turned: { ...slow.turned, reserve: 60, cost: 35 } }).text, /too late|first warning/)
assert.doesNotMatch(card({ ...slow, warned: [] }).text, /first warning/)
console.log('PASS · The card and the replay agree on the warning\n' + shown.join('\n'))
