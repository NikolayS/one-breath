// bun qa/blue-hole.ts
// Dahab's Blue Hole from the buoy, measured on the picture: dark water around
// the line, a pale reef flat all round it, and the deep blue Gulf beyond.
import assert from 'node:assert/strict'
import { dahabShore } from '../src/reef-light.ts'
import { luma, pictures, type Shot } from './picture.ts'

const turns = 8, zoom = 5, size = [320, 200]
// Seen from .28 m, the flat is drawn as from 2.7 times that height.
const eye = .76
const view = (light: Shot['light'], quality: Shot['quality'], i: number): Shot =>
  ({ site: 1, light, quality, zoom, pitch: 0, yaw: dahabShore + i * 2 * Math.PI / turns })
const shots: Shot[] = []
for (const quality of ['High', 'Low'] as const) for (let i = 0; i < turns; i++) shots.push(view('Daylight', quality, i))
for (const light of ['Dusk', 'Low light'] as const) shots.push(view(light, 'High', 1), view(light, 'High', 3))
const taken = await pictures(shots, size)
if (!taken) console.log('NOT RENDERED · Blue Hole · no Chromium, see CHROME_BIN')
else {
  // The part of the frame that shows the water between two distances.
  const scale = zoom / (2 * Math.tan(taken[0].fov * Math.PI / 360))
  const water = (n: number, near: number, far: number) => taken[n].mean([.02, .5 - eye / near * scale, .98, .5 - eye / far * scale])
  // Sage and tan over coral, where the open water is blue and the mountains
  // reflect brown.
  const green = ([r, g, b]: number[]) => g - (r + b) / 2
  const text = (c: number[]) => c.map(Math.round).join()
  for (const [q, quality] of ['High', 'Low'].entries()) {
    let pale = 0
    for (let i = 0; i < turns; i++) {
      const n = q * turns + i, hole = water(n, 11, 14), reef = water(n, 23, 27)
      // Bearings 3 to 5 look out to sea.
      const gulf = i > 2 && i < 6 ? water(n, 48, 80) : undefined
      const report = `${quality} ${i * 360 / turns}° from the shore: hole ${text(hole)} · reef ${text(reef)}` + (gulf ? ' · Gulf ' + text(gulf) : '')
      const shows = luma(reef) > luma(hole) + 15 && green(reef) > green(hole) + 10 &&
        (!gulf || luma(reef) > luma(gulf) + 15 && green(reef) > green(gulf) + 10)
      if (shows) pale++
      else console.log('  no reef · ' + report)
      if (i === 0 || i === 4) console.log('  ' + report)
    }
    // The saddle is a deeper gap and may take one of the eight sides.
    assert(pale >= turns - 1, `${quality}: a reef on ${pale} of ${turns} sides of the hole`)
  }
  const [day, dusk, , night] = [1, 2 * turns, 0, 2 * turns + 2].map(n => luma(water(n, 23, 27)))
  assert(night < 45 && dusk < .8 * day, `The reef glows in the dark: day ${day.toFixed(0)}, dusk ${dusk.toFixed(0)}, night ${night.toFixed(0)}`)
  console.log(`PASS · Blue Hole · a pale reef round the dark water at both qualities · day ${day.toFixed(0)}, dusk ${dusk.toFixed(0)}, night ${night.toFixed(0)}`)
}
