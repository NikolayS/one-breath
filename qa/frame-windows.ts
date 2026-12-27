import assert from 'node:assert/strict'
import { splitDive } from './dive-intervals.ts'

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
