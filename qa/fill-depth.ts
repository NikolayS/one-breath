// bun qa/fill-depth.ts
// Waiting with the mouthfill pays. Taken too early it runs out well short of
// a deep target, taken where the button lights up it lasts to the plate, and
// the player is told both during the dive and on the card.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { diveMoment } from '../src/debrief.ts'
import { Dive } from '../src/engine.ts'
import { chargedHint, chargeLine } from '../src/equalize-hint.ts'
import { eliteProfile, trainingProfile } from '../src/training.ts'
import { sites } from '../src/world.ts'

function descend(code: string, target: number, from: number, assist: boolean, site = 0) {
  const d = new Dive({ code, target, assist, site: sites[site], training: eliteProfile(code) })
  d.start()
  for (let i = 0; i < 90 * 260 && d.phase !== 'plate' && !d.eqLocked; i++) {
    if (d.canFill && d.d >= Math.min(from, d.fillLockDepth - 3)) assert(d.chargeFill())
    if (!assist && d.ears >= .72) d.equalize()
    d.tick(1 / 90, true)
  }
  return d
}
const report: string[] = []
for (const assist of [false, true]) {
  const early = descend('CWT', 80, 7, assist)
  assert(early.fillEmpty && early.best < 75 && early.best > 55, `A charge at ${early.fillDepth.toFixed(0)} m ${early.phase === 'plate' ? 'reached the plate at 80 m' : 'ended at ' + early.best.toFixed(0) + ' m'}`)
  report.push(`${early.fillDepth.toFixed(0)} m lasts to ${early.best.toFixed(0)} m`)
  // It still serves a shorter line.
  assert.equal(descend('CWT', 60, 7, assist).phase, 'plate')
  // Where the button lights up it reaches every target, and later is better.
  for (const target of [40, 60, 80, 100, 120]) {
    const due = descend('CWT', target, descend('CWT', target, 999, assist).fillFrom!, assist), later = descend('CWT', target, due.fillDepth + 6, assist)
    assert(due.phase === 'plate' && later.phase === 'plate' && later.mouthfill > due.mouthfill && due.mouthfill > .05,
      `${target} m from ${due.fillDepth.toFixed(0)} m: ${due.phase} ${due.fillPercent}%, later ${later.phase} ${later.fillPercent}%`)
  }
}
// The dive says how far an early charge lasts, and the card why it ended.
const early = descend('CWT', 80, 7, false), due = descend('CWT', 80, 15, false)
assert(Math.abs(early.fillLasts! - early.best) < 9, `Said to last to ${early.fillLasts} m, ended at ${early.best.toFixed(0)} m`)
assert.equal(due.fillLasts, undefined)
const frame: any[] = Array(18).fill(0)
frame[0] = 1000 * early.t; frame[1] = 100 * early.d; frame[17] = 1
const note = diveMoment([], { code: 'CWT', site: 0, target: 80, card: 'yellow', fillStop: 'empty', fillFrom: early.fillFrom, fillDepth: early.fillDepth, film: [frame] } as any)!.note!
assert(/charged at 7 m/.test(note) && note.includes('from about ' + early.fillFrom + ' m'), 'The card does not name the early charge: ' + note)

// The whole window, from the first metre it opens to the card, for a diver
// who just knows the depth and for a master. A later charge never leaves less.
// An early one costs what the dive said, give or take one equalization.
type Fill = number | 'due'
function whole(target: number, from: Fill, assist: boolean, training, at = .72) {
  const d = new Dive({ code: 'CWT', target, assist, site: sites[0], training: structuredClone(training) })
  let said: ReturnType<typeof chargedHint>, pressed = 0
  d.start()
  for (let i = 0; i < 60 * 400 && !d.finished; i++) {
    if (d.canFill && (from === 'due' ? d.fillDue : d.d >= from) && d.chargeFill()) said = chargedHint(d)
    // Once locked, neither key opens anything again, however often it is hit.
    if (d.fillStop || d.eqLocked) {
      const { mouthfill, eqCount } = d
      assert(!d.canFill && !d.fillDue && !d.chargeFill() && !d.equalize(), 'The lock opened at ' + d.d.toFixed(1) + ' m')
      assert.deepEqual([d.mouthfill, d.eqCount], [mouthfill, eqCount])
      pressed++
    } else if (!assist && d.ears >= at) d.equalize()
    if (d.phase === 'plate') d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    d.tick(1 / 60, d.up ? !d.liftedHome : d.b <= .1 || d.v < .5)
  }
  return Object.assign(d, { said, pressed })
}
const knows = (best: number) => trainingProfile({ xp: 1100, practice: { CWT: 300 }, best: { CWT: best } })
const table: string[] = []
for (const target of [80, 100]) for (const training of [knows(target), eliteProfile('CWT')]) for (const assist of [false, true]) {
  const prompt = whole(target, 'due', assist, training), row: string[] = []
  assert(prompt.card === 'white' && prompt.fillPercent >= 20 && prompt.said.title === 'Mouthfill charged')
  let last = { best: 0, left: 0 }
  for (const from of [7, 8, 9, 10, 11, 12, 13, 'due', 24] as Fill[]) {
    const d = whole(target, from, assist, training), left = d.fillPercent, cost = prompt.fillPercent - left
    const name = target + ' m from ' + d.fillDepth.toFixed(1) + ' m, ' + (assist ? 'automatic' : 'manual') + ' · ' + d.card + ' at ' + d.best.toFixed(1) + ' m with ' + left + '%'
    assert(d.best >= last.best - .5 && left >= last.left, 'Waiting made it worse · ' + name)
    last = { best: d.best, left }
    if (d.fillStop) {
      // Out of the charge: a yellow card near the depth that was announced.
      assert(d.card === 'yellow' && d.fillStop === 'empty' && d.pressed > 60, name)
      assert(Math.abs(d.fillLasts! - d.best) < 3 && d.said.hint.includes(d.fillLasts + ' m, short'), name + ' · ' + d.said.hint)
    } else {
      assert(d.card === 'white' && !d.pressed, name)
      if (d.fillDepth < d.fillFrom! - .5) assert(Math.abs(d.fillShort - cost) <= 6, name + ' · said ' + d.fillShort + '% less, was ' + cost)
      if (d.fillShort > 1) assert.equal(d.said.title, 'Mouthfill charged early', name)
    }
    if (from === 10) assert(target === 80 ? cost >= .4 * prompt.fillPercent && /^Barely enough/.test(d.said.hint) : d.best < 90, name)
    if (from === 12) assert(target === 80 ? cost >= 3 && d.said.hint.includes(d.fillShort + '% less') : d.best < 97, name)
    row.push(d.fillDepth.toFixed(0) + ' m ' + (d.fillStop ? 'ends at ' + d.best.toFixed(0) + ' m' : left + '%'))
  }
  table.push(target + ' m, ' + (assist ? 'automatic' : 'manual') + ' · ' + row.join(' · '))
  // Without a charge the descent ends at the cutoff, and the keys stay dead.
  const none = whole(target, 999, assist, training)
  assert(none.card === 'yellow' && none.fillStop === 'missed' && none.fillTime == null && none.pressed > 60)
}
// What is left over is what a diver with quick hands lives on. At 10 m there
// is not enough of it, where the button lights up there is.
assert.equal(whole(80, 10, false, knows(80), .4).fillStop, 'empty')
assert.equal(whole(80, 'due', false, knows(80), .4).card, 'white')
// The card gives what was left, and what an early charge cost.
const line = (from: Fill) => { const d = whole(80, from, false, knows(80)); return chargeLine({ target: 80, result: d.progress, fillStop: d.fillStop, fillFrom: d.fillFrom, fillShort: d.fillShort, fillLeft: d.fillPercent }) }
assert.match(line(10), /^ · \d+% left at the plate\. Charged from 14 m, about 12% more$/)
assert.match(line('due'), /^ · 2\d% left at the plate$/)
assert.equal(line(7), ' · Depleted')
assert.equal(chargeLine({ target: 80, result: 80 }), '', 'An older dive has no number to give')
const app = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
assert(app.includes('= chargedHint(d))') && app.includes('+ chargeLine(l) +') && /fillLeft: .*d\.fillPercent/.test(app))
console.log(table.join('\n'))
console.log('PASS · Mouthfill for 80 m · a charge at ' + report.join(' and at ') + ' with automatic EQ')
