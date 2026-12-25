// bun qa/fill-depth.ts
// Waiting with the mouthfill pays. Taken too early it runs out well short of
// a deep target, taken where the button lights up it lasts to the plate, and
// the player is told both during the dive and on the card.
import assert from 'node:assert/strict'
import { diveMoment } from '../src/debrief.ts'
import { Dive } from '../src/engine.ts'
import { eliteProfile } from '../src/training.ts'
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
console.log('PASS · Mouthfill for 80 m · a charge at ' + report.join(' and at ') + ' with automatic EQ')
