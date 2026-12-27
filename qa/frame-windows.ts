import assert from 'node:assert/strict'
import { splitDive, tagWindow } from './dive-intervals.ts'

const run = (lostAt = -1) => Array.from({ length: 980 }, (_, i) => ({
  t: i * 10, count: i < 150, air: i >= 150 && i < 205,
  depth: Math.max(0, (i - 150) / 80), width: 335, height: 725, lag: 1,
})).filter((_, i) => i < lostAt || i >= lostAt + 8)

const normal = splitDive(run(), 6000)
for (const section of Object.values(normal)) {
  assert.equal(section.max, 10)
  assert.equal(section.overBudget, 0)
}
const crossing = splitDive(run(205), 6000)
assert.equal(crossing.entry.max, 90)
assert.equal(crossing.crossing.overBudget, 1)
assert.equal(crossing.crossing.worst.afterImmersion, -90)
assert.equal(crossing.descent.max, 10)
const late = splitDive(run(305), 6000)
assert.equal(late.entry.max, 90)
assert.equal(late.crossing.max, 10)
const approach = splitDive(run(580), 6000)
assert.equal(approach.turn.max, 90)
assert.equal(approach.descent.overBudget, 0)
// A stall beginning in descent and ending inside the turn must not
// disappear from both windows.
const boundary = splitDive(run(458), 6000)
assert.equal(boundary.descent.max, 90)
assert.equal(boundary.turn.max, 90)
const resized = run()
resized[400].height++
assert.throws(() => splitDive(resized, 6000), /buffer/)
assert.throws(() => splitDive(run().slice(150), 6000), /countdown/)
assert.throws(() => splitDive(run().map(f => ({ ...f, air: false })), 6000), /waterline/)
assert.throws(() => splitDive(run().slice(0, 900), 6000), /Incomplete/)

// A delayed callback and a later gap in animation timestamps may fall on
// different rows. Neither the rounded depth nor a paint is the tag cue.
const tag = [
  [8500, 8501, 8], [9390, 9391, 9.1], [9400, 9402, 9.2], [9410, 9471, 9.2],
  [9480, 9481, 9.3], [9555, 9556, 9.4], [10000, 10001, 10], [13500, 13501, 8],
].map(([t, callback, depth]) => ({ t, callback, depth, phase: 'Descent', cue: t >= 9410 }))
const trace = { markUs: 2000000, mark: 9402, paintsUs: [2055000, 1960000, 1959999, 2220000] }
const timing = tagWindow(tag, 10000, trace)
assert.equal(timing.intervals.length, 5)
assert.equal(timing.cueMs, -590)
assert.equal(timing.markMs, -598)
assert.deepEqual(timing.intervals.slice(0, 4).map(r => r.delayed), [false, true, true, true])
assert.deepEqual(timing.paintMs, [-638, -543])
const [, cue, first, second] = timing.intervals
assert.deepEqual([cue.ms, cue.callbackGap, cue.callbackLag, cue.afterCueMs], [10, 69, 61, 0])
assert.deepEqual([first.ms, first.callbackGap, first.afterCueMs, first.to], [70, 10, 70, 9.3])
assert.deepEqual([second.ms, second.endMs, second.afterCueMs, second.to], [75, -445, 145, 9.4])
const absent = tagWindow(tag.map(r => ({ ...r, cue: false })), 10000)
assert.equal(absent.cueMs, null)
assert.equal(absent.paintMs, null)
assert.equal(absent.markMs, null)
assert(absent.intervals.every(r => r.afterCueMs === null))
assert.throws(() => tagWindow(tag.slice().reverse(), 10000), /clocks/)

// Both clocks use the same strict 16.8 ms threshold. A valid paint trace
// with no matching events is different from an unavailable trace.
const edge = [1000, 1016.8, 1033.7].map(t => ({ ...tag[0], t, callback: t + 1 }))
const tested = tagWindow(edge, 1016.8, { markUs: 50000, mark: 1017.8, paintsUs: [] })
assert.deepEqual(tested.intervals.map(r => r.delayed), [false, true])
assert.deepEqual(tested.paintMs, [])
