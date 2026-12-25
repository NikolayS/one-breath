// bun qa/cave-night.ts
// Devil's Den under its small opening, measured on the picture. By day the
// opening lights the walls. At night only the torch does.
import assert from 'node:assert/strict'
import { luma, pictures, type Shot } from './picture.ts'

const depths = [4, 8, 11], shots: Shot[] = []
for (const quality of ['High', 'Low'] as const) for (const light of ['Daylight', 'Dusk', 'Low light'] as const)
  for (const depth of depths) shots.push({ site: 33, target: 15, quality, light, depth, yaw: -.35 })
const taken = await pictures(shots, [320, 200])
if (!taken) console.log('NOT RENDERED · Devil\'s Den · no Chromium, see CHROME_BIN')
else {
  const faults: string[] = []
  for (const [q, quality] of ['High', 'Low'].entries()) {
    const light = (hour: number, part: number[]) => depths.map((_, i) => luma(taken[q * 9 + hour * 3 + i].mean(part as [number, number, number, number])))
    // The middle of the frame, where the torch points, and two parts of the
    // wall far outside its beam, clear of the line and the lanyard.
    const middle = [.42, .4, .58, .6], left = [.01, .5, .09, .72], under = [.42, .01, .62, .08]
    const day = light(0, left), dusk = light(1, left), night = light(2, left), below = light(2, under), beam = light(2, middle)
    const text = (v: number[]) => v.map(x => x.toFixed(0)).join('/')
    console.log(`  ${quality} at ${depths.join('/')} m · wall by day ${text(day)} · dusk ${text(dusk)} · night ${text(night)}, below the beam ${text(below)}, in the beam ${text(beam)}`)
    if (!night.every(v => v < 5) || !below.every(v => v < 5)) faults.push(quality + ': walls lit at night outside the beam')
    if (!beam.every((v, i) => v > 18 && v > 4 * night[i])) faults.push(quality + ': the torch finds no wall at night')
    if (!day.every((v, i) => v > [74, 62, 50][i] && dusk[i] < .7 * v && dusk[i] > night[i] + 3)) faults.push(quality + ': no daylight on the walls by day')
  }
  assert(!faults.length, faults.join('\n'))
  console.log('PASS · Devil\'s Den · lit by its opening by day, by the torch alone at night')
}
