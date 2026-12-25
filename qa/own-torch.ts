// bun qa/own-torch.ts
// At night the diver's own torch finds the reef it points at. The same view
// with and without it, on the picture: rocks and sand at Casino Point, the
// slabs off the Children's Pool, a kelp plant at the Cove.
import assert from 'node:assert/strict'
import { luma, pictures, type Shot } from './picture.ts'

type Area = [number, number, number, number]
const views: [name: string, site: number, yaw: number, pitch: number, area: Area, gain: number][] = [
  ['the sand and rocks', 39, .8, -.9, [.30, .30, .50, .60], 18], ['the slabs', 70, .8, -.9, [.36, .34, .50, .54], 7], ['the kelp', 30, -1.2, -.35, [.43, .35, .53, .75], 9],
]
const shots = (quality: Shot['quality']): Shot[] => views.flatMap(([, site, yaw, pitch]) => [false, true].map(torch =>
  ({ site, light: 'Low light' as const, code: 'CWT', target: 10, depth: 7, torch, quality, yaw, pitch })))
const taken = await pictures([...shots('High'), ...shots('Low')], [480, 300])
if (!taken) console.log('NOT RENDERED · Own torch · no Chromium, see CHROME_BIN')
else {
  const faults: string[] = [], report: string[] = []
  views.forEach(([name, , , , area, gain], i) => ['High', 'Low'].forEach((quality, q) => {
    const [off, on] = [0, 1].map(k => luma(taken[2 * (q * views.length + i) + k].mean(area)))
    report.push(`${name} ${quality} ${off.toFixed(0)} to ${on.toFixed(0)}`)
    if (on - off < gain) faults.push(`The torch adds ${(on - off).toFixed(1)} to ${name}, ${quality}`)
  }))
  assert(!faults.length, faults.join('\n') + '\n' + report.join(' · '))
  console.log('PASS · Own torch · ' + report.join(' · '))
}
