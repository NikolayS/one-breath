// bun qa/cenote-light.ts
// Angelita through the diver's eyes, measured on the picture. From ten metres
// the cloud is a pale floor. In the dark below it the torch finds the rock.
import assert from 'node:assert/strict'
import { luma, pictures, type Shot } from './picture.ts'

const site = 2, target = 40, down = { site, target, yaw: .6, pitch: -1.45 }
const depths = [10, 14, 18, 22, 28], shots: Shot[] = []
for (const quality of ['High', 'Low'] as const) {
  for (const depth of depths) shots.push({ ...down, quality, depth })
  // The bank of the debris cone lies to one side of the line, open water to
  // the other.
  shots.push({ site, target, quality, depth: 36, yaw: 5.3 }, { site, target, quality, depth: 36, yaw: 2.1 },
    { site, target, quality, depth: 34, yaw: 0, pitch: 1.2 })
}
shots.push({ ...down, light: 'Low light', depth: 10 })
const taken = await pictures(shots, [320, 200])
if (!taken) console.log('NOT RENDERED · Angelita · no Chromium, see CHROME_BIN')
else {
  const text = (c: number[]) => c.map(Math.round).join()
  // A part of the cloud that no arm, rope or branch crosses at any depth.
  const cloud = (n: number) => taken[n].mean([.45, .62, .53, .83])
  const faults: string[] = []
  for (const [q, quality] of ['High', 'Low'].entries()) {
    const first = q * 8, floor = depths.map((_, i) => cloud(first + i)), light = floor.map(luma)
    const rock = taken[first + 5].mean([.36, .36, .55, .64]), open = taken[first + 6].mean([.1, .3, .9, .7])
    const above = taken[first + 7].mean([.2, .3, .5, .7])
    console.log(`  ${quality} · cloud from ${depths.join(', ')} m: ${floor.map(text).join(' · ')}`)
    console.log(`  ${quality} · below it: rock by torch ${text(rock)} · open water ${text(open)} · overhead ${text(above)}`)
    if (!(light[0] > 84 && floor[0][1] > floor[0][0] + 15)) faults.push(quality + ': no pale floor from ten metres')
    // It grows on the way down and never seems to switch on.
    if (!light.every((v, i) => !i || v > light[i - 1] - 2 && v < light[i - 1] + 38)) faults.push(quality + ': the cloud does not brighten steadily')
    if (!(light[4] > 145 && light[4] < 185)) faults.push(quality + ': the cloud from 28 m has changed')
    if (!(luma(rock) > 45 && luma(rock) < 100 && rock[0] > rock[2] + 8)) faults.push(quality + ': no warm rock in the torch light')
    if (!(luma(open) < 6)) faults.push(quality + ': light in the open water below the cloud')
    if (!(luma(above) > 6 && luma(above) < 22)) faults.push(quality + ': wrong glow under the cloud')
  }
  const night = luma(cloud(16))
  if (night > 22) faults.push('The cloud glows at night: ' + night.toFixed(0))
  assert(!faults.length, faults.join('\n'))
  console.log('PASS · Angelita · pale cloud from ten metres, warm rock below it, night ' + night.toFixed(0))
}
