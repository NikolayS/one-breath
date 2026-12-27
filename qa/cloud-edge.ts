// bun qa/cloud-edge.ts
// Angelita's cloud on real pictures. Inside it the light of the head torch
// fades without steps, and from above its rim thins into the wall.
import assert from 'node:assert/strict'
import { luma, pictures, type Picture, type Shot } from './picture.ts'

const dive = { site: 2, code: 'CWT', target: 40, quality: 'Low' } as const
const inside = [29.9, 30.3, 30.8].flatMap(depth => [0, 2.1].map((yaw): Shot => ({ ...dive, depth, yaw, pitch: -.1 })))
const taken = await pictures([{ ...dive, depth: 10, pitch: -1.35 }, ...inside,
  { ...dive, depth: 27.2, yaw: -1.45, pitch: -.29 }, { ...dive, depth: 34, yaw: -1.45, pitch: .65 }], [480, 300])
if (!taken) console.log('NOT RENDERED · Cloud edge · no Chromium, see CHROME_BIN')
else {
  // The strongest bend between neighbouring rows of the middle of the frame,
  // as a share of its brightest row. Fins cover the top of the frame.
  const bend = (view: Picture) => {
    const rows = Array.from({ length: 50 }, (_, i) => luma(view.mean([.42, i / 60, .58, (i + 1) / 60])))
    return Math.max(...rows.slice(1, -1).map((v, i) => Math.abs(rows[i] - 2 * v + rows[i + 2]))) / Math.max(...rows)
  }
  const steps = taken.slice(1, 1 + inside.length).map(bend)
  // Walk outwards from the middle of the cloud to where the last tenth of its
  // light is left, and see how much there was a fortieth of the frame before.
  // The marbling further in has edges of its own.
  const [above] = taken, { w, h, pixels } = above
  const at = (x: number, y: number) => { const i = 4 * ((y | 0) * w + (x | 0)); return luma([pixels[i], pixels[i + 1], pixels[i + 2]]) }
  let sum = 0, cx = 0, cy = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (at(x, y) > 88) { sum++; cx += x; cy += y }
  cx /= sum; cy /= sum
  const falls: number[] = []
  // Away from the arms, the line and the island: between north-east and north.
  for (let a = 0; a < 40; a++) {
    const angle = (30 + 1.4 * a) * Math.PI / 180, way: number[] = []
    for (let r = .22 * h; r < .62 * h; r++) {
      const x = cx + r * Math.cos(angle), y = cy + r * Math.sin(angle)
      if (x < 1 || y < 1 || x > w - 2 || y > h - 2) break
      way.push((at(x, y) + at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) / 5)
    }
    const near = way.slice(0, 40).sort((a, b) => a - b)[20], far = Math.min(...way), span = Math.round(h / 40)
    const out = way.findLastIndex(v => v > far + .1 * (near - far))
    falls.push((way[out - span] - way[out]) / (near - far))
  }
  const rim = falls.sort((a, b) => a - b)[falls.length >> 1]
  // In front of the bank and looking back up at the underside. Compare
  // neighbouring patches clear of wood and rope, large enough to average
  // out the dither. A featureless gradient barely changes over this span.
  function folds(view: Picture, left: number, bottom: number) {
    let squares = 0
    for (let j = 0; j < 12; j++) {
      let previous = 0
      for (let i = 0; i < 24; i++) {
        const x = left + i / 50, y = bottom + j / 30
        const value = luma(view.mean([x, y, x + .02, y + 1 / 30]))
        if (i) squares += (value - previous) ** 2
        previous = value
      }
    }
    return Math.sqrt(squares / (12 * 23))
  }
  const top = folds(taken.at(-2), .16, .04), base = folds(taken.at(-1), .12, .46)
  const report = `steps ${steps.map(v => (100 * v).toFixed(1)).join(' ')} % · rim ${(100 * rim).toFixed(0)} % of the light at once` +
    ` · folds above / below ${top.toFixed(1)} / ${base.toFixed(1)} of 255`
  assert(Math.max(...steps) < .035, 'Steps in the cloud · ' + report)
  assert(rim < .25, 'A hard rim round the cloud · ' + report)
  assert(top > 4 && base > .75 && base < top, 'Lost upper or lower folds · ' + report)
  console.log('PASS · Cloud edge · ' + report)
}
