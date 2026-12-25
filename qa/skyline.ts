// bun qa/skyline.ts
// Cliffs and trees that rise out of the top of their photograph, measured on
// the picture. Detail just under the skyline must be as fine from top to
// bottom as it is further down, not combed upward, and end in a clear edge.
import assert from 'node:assert/strict'
import { pictures, type Shot } from './picture.ts'

const size = [320, 200], coasts: [string, number, number][] = [
  ['Lake Garda', 19, -1], ['Tenerife', 26, -1], ['Manta Point', 43, -.9], ['Apoyo', 12, -1], ['Kalamata', 7, .8], ['Amed', 28, .9],
]
const shots: Shot[] = []
for (const quality of ['High', 'Low'] as const)
  for (const [, site, yaw] of coasts) shots.push({ site, quality, yaw, pitch: .17, zoom: 2.2 })
const taken = await pictures(shots, size)
if (!taken) console.log('NOT RENDERED · Skylines · no Chromium, see CHROME_BIN')
else {
  const faults: string[] = []
  taken.forEach(({ w, h, pixels }, n) => {
    // Rows from the top of the frame.
    const at = (x: number, y: number) => 4 * ((h - 1 - y) * w + x)
    const light = (x: number, y: number) => { const i = at(x, y); return .21 * pixels[i] + .72 * pixels[i + 1] + .07 * pixels[i + 2] }
    const sky = (x: number, y: number) => pixels[at(x, y) + 2] > pixels[at(x, y)] + 18 || light(x, y) > 200
    const edge = Array.from({ length: w }, (_, x) => {
      let y = 0
      while (y < .72 * h && (sky(x, y) || sky(x, y + 1) || sky(x, y + 2) || sky(x, y + 3))) y++
      return y
    })
    // How much changes from row to row against how much from column to column.
    const upright = (from: number, to: number) => {
      let rows = 0, columns = 0
      for (let x = 0; x < w - 1; x++) for (let y = edge[x] + from; y < edge[x] + to; y++) {
        rows += Math.abs(light(x, y + 1) - light(x, y))
        columns += Math.abs(light(x + 1, y) - light(x, y))
      }
      return rows / columns
    }
    const kept = upright(2, 9) / upright(22, 36)
    const steps = edge.map((y, x) => Math.abs(light(x, Math.max(0, y - 2)) - light(x, y + 1))).sort((a, b) => a - b)
    const step = steps[w >> 1], [name, site] = coasts[n % coasts.length], quality = shots[n].quality
    const report = `${quality} ${name}: detail kept ${(100 * kept).toFixed(0)}% · edge ${step.toFixed(0)}`
    console.log('  ' + report)
    // The palms of Amed stand apart. Only their crowns meet the sky.
    if (!(kept > .83 && step > (site === 28 ? 75 : 27))) faults.push(report)
  })
  assert(!faults.length, 'Smeared skyline\n' + faults.join('\n'))
  console.log('PASS · Skylines · six coasts end in clear shapes at both qualities')
}
