import assert from 'node:assert/strict'
import { sites } from '../src/world.ts'
import { matchesSite, shortcuts } from '../src/destinations.ts'
import { shoreRadius, shoreViews } from '../src/horizon.ts'

// The card says Molokini Crater. A player who thinks of Maui needs a way in
// that does not depend on knowing the name of the islet.
assert(shortcuts.includes('Maui'), 'No shortcut to Maui above the sites')
assert.deepEqual(sites.filter(s => matchesSite(s, 'Maui')).map(s => s.id), [40])

// From outside the rim the islet stands alone on the horizon. It is not a
// shore that runs on past both edges of the picture.
assert.equal(shoreRadius(sites[40]), 0, 'Molokini has an endless shoreline')
assert.equal(shoreViews(40).length, 0, 'Molokini still names a photographed shore')
const { islets } = await import('../src/islets.ts')
const { skyline } = await import('../src/islet-paint.ts')
const { rim, haleakala, rimRange } = await import('../src/molokini.ts')
assert(islets[40])
const top = (outline: typeof rim) => outline.reduce((a, b) => b[1] > a[1] ? b : a)
assert.equal(rim[0][1] + rim.at(-1)[1], 0, 'The rim floats')
// 161 feet at the highest point, and two unequal humps with a saddle between.
assert(Math.abs(top(rim)[1] - 49) < 1)
const left = skyline(rim, -140), saddle = skyline(rim, 5), right = skyline(rim, 135)
assert(left > right && right > saddle + 6 && saddle > 20)
assert(rim.at(-1)[0] - rim[0][0] < 700)

// Haleakalā, 3055 m high and 27 km away, rises behind it in the first view.
const [bearing, height] = top(haleakala)
assert(Math.abs(height - 3055 / 26800) < .004)
assert(height > 2.5 * 49 / rimRange && bearing > -.4 && bearing < .1)
for (const low of [true, false]) {
  const { width, height: rows, colour } = islets[40].picture(low)
  assert.equal(colour.length, width * rows * 4)
  assert(colour.some((v, i) => i % 4 === 3 && v === 255) && colour.some((v, i) => i % 4 === 3 && v === 0))
}
console.log('Maui · shortcut, the rim of Molokini and Haleakalā behind it')
