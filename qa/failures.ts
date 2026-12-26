import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { Film } from '../src/film.ts'
import { diveMoment } from '../src/debrief.ts'
import { trainingProfile } from '../src/training.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { sites } from '../src/world.ts'

// The scorecard names the usual beginner mistakes and gives one tip each,
// the way it already does for a missed mouthfill.
type Slip = { eq?: boolean, signals?: 'late' | 'wrong', turnAt?: number, ignore?: boolean, obey?: boolean, system?: string, letGo?: number, charge?: boolean, training?: object }
function dive(code: string, target: number, { eq = true, signals, turnAt, ignore, obey, system, letGo, charge, training }: Slip = {}) {
  const site = sites[events[code].pool ? 4 : 0]
  const d = new Dive({ code, target, site, system, training: trainingProfile(training), perks: loadout(fresh(), events[code], site).perks })
  const controls = strokeControl(d), film = new Film()
  let pressed = false
  d.start()
  for (let i = 0; i < 60 * 300 && !d.finished; i++) {
    if (eq && d.ears > .72) d.equalize()
    if (charge && d.fillDue) d.chargeFill()
    if (d.phase === 'plate' || d.phase === 'wall' || (d.phase === 'down' && (d.d > turnAt || (obey && d.returnCue)))) d.turn()
    if (d.phase === 'protocol' && signals !== 'late') d.signal(signals === 'wrong' ? 1 : d.protocol)
    const again = ignore && d.cueAt != null && (d.phase === 'down' || d.pool) && d.t - d.cueAt > .8 && d.t - d.cueAt < .9
    const swim = !again && !(d.d > letGo && d.t > 1.5)
    if (swim && !pressed) controls.press(d)
    pressed = swim
    controls.tick(d, 1 / 60, swim)
    film.take(d, d.cycle)
  }
  assert(d.finished)
  const log = { code, site: site.id, target, card: d.card, time: d.t, mode: 'Training', system: d.rules.name, film: film.frames,
    blackout: d.blackout, intervention: d.intervention, fillStop: d.fillStop, fillFrom: (d as any).fillFrom, entryReserve: 100, reason: d.reason,
    surface: film.frames.at(-1)?.[6] === 6 ? { mask: d.maskAt, hand: d.signalAt, voice: null, end: d.deadline } : null,
    training: { next: events[code].pool ? 25 : 10 }, turned: (d as any).turned, result: Math.floor(d.progress * 10) / 10 }
  const moment = diveMoment([log] as any, log as any)
  assert(moment, code + ' has no debrief · ' + d.reason)
  for (const [, metres] of (moment.title + ' ' + d.reason).matchAll(/(\d+(?:\.\d)?) m\b(?! is beyond| range)/g))
    assert.equal(+metres, log.result, 'One card gives two depths for one turn: ' + moment.title + ' · ' + d.reason)
  return { d, moment, text: moment.title + ' · ' + moment.note, reason: d.reason }
}
const shown = []
const says = (what: string, run: ReturnType<typeof dive>, ...patterns: RegExp[]) => {
  for (const p of patterns) assert.match(run.text, p, what + ' is not named: ' + run.text + ' (' + run.reason + ')')
  assert(run.text.length < 170, 'More than one tip: ' + run.text)
  assert(run.moment.at >= 0 && run.moment.at <= run.d.t)
  shown.push(what + ' → ' + run.text)
}
// Never equalized. The gauge filled, the descent stopped, the diver turned.
const deaf = dive('CWTB', 10, { eq: false })
says('Missed equalization', deaf, /[Ee]qualiz\w+ missed at \d\.\d m/, /gold/)
assert.match(deaf.reason, /missed the equalization at \d\.\d m, so the diver turned/i)
// The first cause comes first, even when the signals also ran out.
says('Missed equalization and signals', dive('CWTB', 10, { eq: false, signals: 'late' }), /[Ee]qualiz\w+ missed/)
says('Signals too late', dive('CWTB', 10, { signals: 'late' }), /[Ss]ignals.*out of time/, /15 s/)
says('Signals too late, CMAS', dive('CWTB', 10, { signals: 'late', system: 'CMAS' }), /[Ss]ignals.*out of time/, /20 s/)
says('Signals in the wrong order', dive('CWTB', 10, { signals: 'wrong' }), /order/, /[Mm]ask.*OK/)
for (const code of ['CWTB', 'CNF']) {
  says('Turned too late', dive(code, 30, { ignore: true }), /Turned too late at 1\d\.\d m/, /first warning/)
  // The very depth, to the tenth. A whole number of metres has no decimal.
  const urged = dive(code, 30), depth = Math.floor(urged.d.best * 10) / 10
  assert(depth > 10 && depth < 13, code + ' turned at ' + depth)
  says('Turned by the urge to breathe', urged, new RegExp('had to breathe at ' + String(depth).replace('.', '\\.') + ' m\\b'), /10 m/)
  says('Turned on the warning', dive(code, 30, { obey: true }), /Turned in time at \d+\.\d m/, /10 m/)
}
says('Turned by choice', dive('CWTB', 10, { turnAt: 6 }), /Turned early at 6\.\d m/, /plate/)
says('Swam on too long', dive('DYN', 100, { ignore: true }), /[Tt]oo late|too long/, /first warning/)
says('Surfaced early', dive('DYN', 100), /had to breathe at \d+\.\d m/, /25 m/)
// Kick let go in the first metres. The water carries the diver back up, and
// that comes first, whatever happened to the signals.
for (const [code, action] of [['CWTB', 'Kick'], ['FIM', 'Pull'], ['CNF', 'Stroke']] as const) for (const signals of [undefined, 'late', 'wrong'] as const) {
  const run = dive(code, 10, { letGo: 1.2, signals })
  assert.match(run.reason, new RegExp('^You did not hold ' + action + ', so your diver floated back from \\d\\.\\d m\\.'), 'The card starts with: ' + run.reason)
  says(code + ' let go' + (signals ? ', signals ' + signals : ''), run, /Floated back up from \d\.\d m/, /first metres/)
}
// No mouthfill at 80 m. The remedy names the button, the key and the depth.
for (const [code, target] of [['CWT', 80], ['FIM', 60]] as const) {
  const training = { xp: 1100, practice: { [code]: 300 }, best: { [code]: target } }
  const run = dive(code, target, { training }), opened = +run.text.match(/from about (\d+) m/)?.[1]
  says(code + ' ' + target + ' m without a charge', run, /window closed/, /Mouthfill \(Q\).*lights up, from about \d+ m/)
  const full = dive(code, target, { training, charge: true, obey: true }).d
  assert(Math.abs(full.fillDepth - opened) < 1.5, 'The button lit up at ' + full.fillDepth.toFixed(1) + ' m, the card says ' + opened)
}
// Logs from before this field still open, with the words they had.
const old = { ...(deaf as any).d, code: 'CWTB', site: 0, target: 10, card: 'yellow', time: 20, mode: 'Training', system: 'AIDA',
  film: [[0, 0, 0, 1000, 0, 0, 0], [5000, 460, 0, 800, 0, 0, 0], [9000, 455, 0, 700, 0, 0, 2]] }
assert.match(diveMoment([old], { ...old, turned: undefined }).title, /[Ee]arly turn at 4\.6 m|Turned early at 4\.5 m|Early turn at 4\.5 m/)
console.log('PASS · The scorecard names what went wrong\n' + shown.join('\n'))
