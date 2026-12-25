// bun qa/evening-sky.ts
// Dusk away from California, measured on pictures from the buoy. The sun
// goes down on one side of the sky, the land in front of it lies in cool
// shade, and a cave keeps only a dim skylight.
import assert from 'node:assert/strict'
import { sites } from '../src/world.ts'
import { luma, pictures, type Shot } from './picture.ts'

// Where the sun sets as seen from the line: behind the land on a coast that
// faces east, over open water where it faces west, along a shore between.
const sunset: Record<number, 'land' | 'sea' | 'shore'> = { 1: 'land', 5: 'sea', 19: 'shore', 25: 'sea', 28: 'land' }
const turns = 6
const shots: Shot[] = [], ids = Object.keys(sunset).map(Number)
const around = (shot: Shot) => { for (let i = 0; i < turns; i++) shots.push({ ...shot, pitch: .33, yaw: i * 2 * Math.PI / turns }) }
for (const site of ids) around({ site, light: 'Dusk' })
for (const light of ['Daylight', 'Dusk', 'Low light'] as const) shots.push({ site: 1, light, pitch: .1 }, { site: 33, light, pitch: .5, yaw: 1 })
const taken = await pictures(shots)
if (!taken) console.log('NOT RENDERED · evening sky · no Chromium, see CHROME_BIN')
else {
  const linear = (c: number[]) => luma(c.map(v => 255 * (v / 255) ** 2.2))
  ids.forEach((id, n) => {
    const { name } = sites[id], views = taken.slice(n * turns, (n + 1) * turns)
    // The horizon lies in the bottom fifth of the frame. The lower
    // band clears the ridges, which reach .32.
    const high = views.map(view => view.mean([0, .82, 1, 1])), low = views.map(view => view.mean([0, .50, 1, .66]))
    const warm = low.map(c => c[0] - c[2])
    const best = warm.indexOf(Math.max(...warm)), away = (best + turns / 2) % turns
    const report = `${name}: overhead ${high[away].map(Math.round)} · towards the sun ${low[best].map(Math.round)} · behind ${low[away].map(Math.round)}`
    assert(high[away][2] > high[away][0] + 30, 'No blue left overhead · ' + report)
    assert(warm[best] > warm[away] + 30, 'The same light on every side · ' + report)
    assert(luma(low[best]) > luma(low[away]) + 10, 'No bright side · ' + report)
    const turned = Math.min(best, turns - best)
    assert(sunset[id] === 'land' ? turned <= 1 : sunset[id] === 'sea' ? turned >= 2 : turned === 1 || turned === 2,
      'The sun sets on the wrong side · ' + report)
    console.log('  ' + report)
  })
  const [day, cave, dusk, caveDusk, , caveNight] = taken.slice(-6)
  // The middle of the Sinai ridge, with the sun behind it.
  const ridge = [.40, .45, .62, .53] as [number, number, number, number]
  const [sunny, shaded] = [day.mean(ridge), dusk.mean(ridge)]
  const stops = Math.log2(linear(sunny) / linear(shaded))
  assert(stops > 1.7 && stops < 3.5, `The mountains of Dahab lie ${stops.toFixed(1)} stops below daylight`)
  assert(shaded[0] / shaded[2] < .8 * sunny[0] / sunny[2], 'Orange rock in the shade ' + shaded.map(Math.round))
  const [noon, evening, night] = [cave, caveDusk, caveNight].map(view => view.mean())
  assert(evening[2] >= evening[0], 'A red cave ' + evening.map(Math.round))
  assert(luma(evening) < .75 * luma(noon) && luma(evening) > luma(night), 'Daylight in the cave after sunset')
  console.log(`PASS · Evening sky · ${ids.length} coasts · shade ${stops.toFixed(1)} stops down · cave ${evening.map(Math.round)}`)
}
