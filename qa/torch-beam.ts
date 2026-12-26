// bun qa/torch-beam.ts
// The torch of another diver at night is light in water, not a rod. It is
// brightest on its axis and dies out to the sides, it fades with distance
// instead of filling up with white, and a white lamp does not look like mint.
import assert from 'node:assert/strict'
import { luma, pictures, type Shot } from './picture.ts'

// The pair searches the reef, well below the athlete. At Casino Point they are
// seen on the way up, with the beam beside the pale sand rather than on it.
// At the Cove the line and its label hang in front of the beam. The athlete's
// own torch is off there, or it would light them up and be measured as well.
const shots: Shot[] = [
  { site: 39, light: 'Low light', code: 'CWT', target: 20, depth: 14, up: true, yaw: -.3, pitch: -1, zoom: 1.8, quality: 'High' },
  { site: 30, light: 'Low light', code: 'CWT', target: 15, depth: 8, yaw: .11, pitch: -1.02, zoom: 2.2, quality: 'High', torch: false }]
const taken = await pictures(shots, [640, 400])
if (!taken) console.log('NOT RENDERED · Torch beam · no Chromium, see CHROME_BIN')
else {
  const report: string[] = []
  let solid = 0, filled = 0, mint = 0
  for (const view of taken) {
    const { w, h, pixels } = view
    const at = (x: number, y: number) => { const i = 4 * (y * w + x); return [pixels[i], pixels[i + 1], pixels[i + 2]] }
    // The lamp stands on top of the brightest upright streak left of the
    // middle. The line leans, and a tank or a bubble is only a spot.
    let lamp = [0, 0], best = 0
    for (let y = h >> 2; y < h; y++) for (let x = w / 6 | 0; x < w * .45; x++) {
      let v = 0
      for (let i = 4; i < 44; i += 4) v += luma(at(x, y - i)) / 10
      if (v > best) { best = v; lamp = [x, y] }
    }
    assert(best > 60, 'No torch in the picture')
    // The beam points down. Follow its brightest column, row by row.
    const widths: number[] = [], along: number[] = [], greens: number[] = []
    let [x] = lamp
    for (let y = lamp[1] - 8; y > Math.max(2, lamp[1] - h * .34); y--) {
      const row = Array.from({ length: 121 }, (_, i) => { const p = Math.min(w - 1, Math.max(0, x - 60 + i)); return (luma(at(p, y)) + luma(at(p, y - 1)) + luma(at(p, y + 1))) / 3 })
      const dark = Math.min(...row), peak = Math.max(...row.slice(48, 73))
      const over = (share: number) => row.filter(v => v > dark + share * (peak - dark)).length
      if (peak - dark < 12) break
      widths.push(over(.75) / over(.2))
      along.push(peak)
      x += row.indexOf(peak) - 60
      const [r, g, b] = at(x, y)
      greens.push((g - (r + b) / 2) / Math.max(1, g))
    }
    const middle = (list: number[]) => list.slice().sort((a, b) => a - b)[list.length >> 1]
    assert(along.length > 40, 'The beam ends after ' + along.length + ' rows')
    const share = along.filter(v => v > 200).length / along.length
    solid = Math.max(solid, middle(widths)); filled = Math.max(filled, share); mint = Math.max(mint, middle(greens))
    report.push(`flat over ${(100 * middle(widths)).toFixed(0)} % of its width, white over ${(100 * share).toFixed(0)} % of its length, ${(100 * middle(greens)).toFixed(0)} % green, ${along.filter((_, i) => i % 12 === 0).map(v => v.toFixed(0)).join(' ')}`)
  }
  assert(solid < .4 && filled < .05 && mint < .08, 'A solid beam · ' + report.join(' · '))
  console.log('PASS · Torch beam · ' + report.join(' · '))
}
