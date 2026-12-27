// bun qa/seal-room.ts
// A shared demo at the Children's Pool shows the harbour seal and the scuba
// pair on one dive. Neither passes through the other or through anybody else,
// whatever is announced and on whatever screen.
import assert from 'node:assert/strict'
import { dive } from './coast-visits.ts'

let dives = 0, least = Infinity, met = 0
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF', 'VWT', 'NLT']) for (const target of [5, 8, 10]) for (const screen of [[1280, 720], [390, 844]]) {
  const { touch, met: seen } = dive(70, code, target, { visit: 0, night: -1, tour: true }, 0, 0, screen as [number, number])
  assert(touch.gap > .5, `${code} ${target} m on ${screen.join('x')}: ${touch.gap.toFixed(2)} m between ${touch.who}`)
  if (seen.scuba && seen['harbour seal']) met++
  least = Math.min(least, touch.gap); dives++
}
assert(met > dives / 2, `the seal and the pair share only ${met} of ${dives} demos`)
console.log(`PASS · ${dives} shared demos, ${met} with both the seal and the scuba pair in view, nobody closer than ${least.toFixed(2)} m`)
