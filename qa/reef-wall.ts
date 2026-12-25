// bun qa/reef-wall.ts
// The walls of the Blue Hole at Dahab from the line, measured on the picture.
// Twenty metres off they must still show broken rock, not smooth combed folds.
import assert from 'node:assert/strict'
import { luma, pictures, type Shot } from './picture.ts'

// Depth, yaw, and the least detail at High and at Low. The smooth folds had
// 5.4, 4.6 and 2.4 at High, 3.2, 3.2 and 1.6 at Low. Low draws fewer pixels.
const size = [480, 300], views = [[8, 1.4, 6.6, 4.7], [12, 5.9, 6, 4.6], [20, 1.1, 3.3, 2.4]]
const shots: Shot[] = []
for (const quality of ['High', 'Low'] as const)
  for (const [depth, yaw] of views) shots.push({ site: 1, target: 80, quality, depth, yaw, pitch: -.12 })
const taken = await pictures(shots, size)
if (!taken) console.log('NOT RENDERED · Dahab walls · no Chromium, see CHROME_BIN')
else {
  const faults: string[] = []
  taken.forEach((picture, n) => {
    const { w, h, pixels } = picture
    const light = (x: number, y: number) => luma([...pixels.subarray(4 * (y * w + x), 4 * (y * w + x) + 3)])
    // Curvature over three pixels, so that a smooth slope counts for nothing.
    let across = 0, down = 0, total = 0, count = 0
    for (let y = Math.floor(.12 * h); y < .5 * h; y++) for (let x = Math.floor(.45 * w); x < .95 * w; x++, count++) {
      const here = light(x, y)
      across += Math.abs(2 * here - light(x - 2, y) - light(x + 2, y))
      down += Math.abs(2 * here - light(x, y - 2) - light(x, y + 2))
      total += here
    }
    // Not a share of the brightness: lit water between the lens and the wall
    // adds light without taking away any rock.
    const mean = total / count, fine = (across + down) / count, { depth, quality } = shots[n]
    const least = views[n % views.length][quality === 'High' ? 2 : 3]
    const report = `${quality} at ${depth} m: detail ${fine.toFixed(1)} of ${least} · across to down ${(across / down).toFixed(2)} · light ${mean.toFixed(0)}`
    console.log('  ' + report)
    if (!(fine > least && across / down > .5 && across / down < 1.6)) faults.push(report)
  })
  assert(!faults.length, 'Smooth or combed rock\n' + faults.join('\n'))
  console.log('PASS · Dahab walls · broken rock at twenty metres at both qualities')
}
