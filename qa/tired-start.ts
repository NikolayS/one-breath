// bun qa/tired-start.ts
// Far too tired for the target, the buoy offers rest first and the breath
// second. A card after such a start says so before anything else, the wait
// has something to do in it, and a photo swim feels the last dive as well.
import assert from 'node:assert/strict'
import * as recovery from '../src/recovery.ts'
import * as debrief from '../src/debrief.ts'
import { Swim } from '../src/survey.ts'

const { recoveryAt, reserveNeeded, restUntil } = recovery, { restAdvice, swimReserve } = recovery as any, { tiredStart } = debrief as any
const now = 1_800_000_000_000, after = (seconds: number, energy: number) => ({ since: now, seconds, deficit: 100 - energy, load: .3 })
const white = [{ code: 'CWT', target: 80, card: 'white', entryReserve: 100, energy: 28 }]
assert.equal(reserveNeeded(white, 'CWT', 80), 80)
const tired = restAdvice(after(348, 2), white, 'CWT', 80, now)
assert(tired, 'At 2% the bright button still says Take one breath')
assert.equal(tired.wait, restUntil(after(348, 2), 80, now))
assert(/2%/.test(tired.start) && /^Rest · \d\d:\d\d$/.test(tired.rest) && /80%/.test(tired.hint) && /photo swim/i.test(tired.hint), JSON.stringify(tired))
// Screen readers announce the hint, so the countdown stays on the button.
assert.doesNotMatch(tired.hint, /\d:\d/)
// Not for a diver who is nearly there, nor on a beginner's second dive.
assert.equal(restAdvice(after(348, 60), white, 'CWT', 80, now), null)
assert.equal(restAdvice(after(60, 58), [], 'CWTB', 10, now), null)
assert.equal(restAdvice(undefined, [], 'CWTB', 10, now), null)

// The headline of the card. A white card needs no excuse.
const card = { code: 'CWT', target: 80, card: 'yellow', entryReserve: 9, reason: 'Turned in time at 4.6 m.' }
assert.match(tiredStart(card), /^You started tired, with 9% reserve\./)
assert.equal(tiredStart({ ...card, card: 'white' }), '')
assert.equal(tiredStart({ ...card, entryReserve: 88 }), '')
assert.equal(tiredStart({ ...card, reason: 'The dive started with 9% reserve.' }), '')
const app = await Bun.file(new URL('../src/app.ts', import.meta.url)).text()
assert(/'<p>' \+\n\s+tiredStart\(l\) \+ l\.reason/.test(app), 'The card does not begin with the tired start')
assert(/restAdvice\(state\.recovery/.test(app) && /btn\('restSwim'/.test(app), 'The buoy or the result screen does not use it')

// In a photo swim the reserve starts and ends where the diver has got to. It
// never falls below half, so that the wait can be spent there.
assert.equal(swimReserve(after(348, 2), now), 50)
assert.equal(swimReserve(after(348, 70), now), 70)
assert.equal(swimReserve(undefined, now), 100)
const survey = await Bun.file(new URL('../src/survey.ts', import.meta.url)).text()
assert(/swimmer\.rested = \(\) => swimReserve\(state\.recovery\)/.test(survey), 'A photo swim ignores the last dive')
const idle = { subject: 0, swim: 0, back: 0, left: 0, right: 0, up: 0, down: 0, lookUp: 0, lookDown: 0, track: false, zoom: 1 }
const swim: any = new Swim(0, {} as never)
swim.rested = () => 62
swim.energy = 40
swim.pos.y = -.4
for (let i = 0; i < 600; i++) { swim.pos.y = Math.max(swim.pos.y, -.4); swim.tick(1 / 60, idle) }
assert(swim.energy <= 62 && swim.energy > 55, 'Rested to ' + swim.energy.toFixed(0) + '% at the surface')
console.log('PASS · Tired start ·', tired.start, '·', tired.rest, '·', tired.hint)
