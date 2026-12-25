// bun qa/water-seam.ts
// Close to the lens the colour of the water comes from below it. The land on
// the horizon may be mirrored by a wave, but its outline draws no upright
// line through the water, as the end of the cliff at Dean's once did.
import assert from 'node:assert/strict'
import { luma, pictures, type Shot } from './picture.ts'

const coasts = [['Dean\'s, cliff', 0, 1.45], ['Dean\'s, beach', 0, 2], ['Kalamata', 5, 1.45], ['Camotes', 10, 1.45]] as const
const pitch = -.4, taken = await pictures(coasts.map(([, site, yaw]): Shot => ({ site, quality: 'High', pitch, yaw, zoom: 1.5 })), [480, 300])
if (!taken) console.log('NOT RENDERED · Water seam · no Chromium, see CHROME_BIN')
else {
  // Columns that converge on the point below the lens keep one bearing.
  // Compare the bearings, each averaged from nine to twenty-five
  // degrees below the horizon, and find the largest change in three degrees.
  const deg = Math.PI / 180
  const report = taken.map((view, n) => {
    const { w, h, fov, pixels } = view, scale = h / 2 / Math.tan(fov * deg / 2)
    const at = (bearing: number, down: number) => {
      // The ray in the frame of a lens tipped by the pitch.
      const x = Math.sin(bearing) * Math.cos(down), y = -Math.sin(down), z = Math.cos(bearing) * Math.cos(down)
      const forward = z * Math.cos(pitch) + y * Math.sin(pitch), up = y * Math.cos(pitch) - z * Math.sin(pitch)
      const i = 4 * (Math.round(h / 2 + scale * up / forward) * w + Math.round(w / 2 + scale * x / forward))
      return luma([pixels[i], pixels[i + 1], pixels[i + 2]])
    }
    const bearings = Array.from({ length: 41 }, (_, i) => {
      let sum = 0
      for (let j = 0; j < 40; j++) sum += at((i - 20) * deg, (9 + .4 * j) * deg) / 40
      return sum
    })
    const step = Math.max(...bearings.slice(3).map((v, i) => Math.abs(v - bearings[i])))
    return { name: coasts[n][0], step, bearings }
  })
  const text = report.map(({ name, step }) => `${name} ${step.toFixed(1)}`).join(', ')
  if (process.argv.includes('--list')) for (const { name, bearings } of report) console.log(name, bearings.map(v => v.toFixed(0)).join(' '))
  assert(report.every(({ step }) => step < 5), 'An upright seam in the water, change of light within three degrees · ' + text)
  console.log('PASS · Water seam · largest change within three degrees · ' + text)
}
