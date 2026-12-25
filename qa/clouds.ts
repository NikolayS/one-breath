// bun qa/clouds.ts
// Two coasts do not share one sky. Measured on the picture, high above any
// land, with every other thing about the view the same.
import assert from 'node:assert/strict'
import { luma, pictures, type Shot } from './picture.ts'

const coasts: [string, number][] = [['Dean\'s', 0], ['Kalamata', 5], ['Lake Garda', 19], ['Amed', 28], ['Manta Point', 43]]
const taken = await pictures(coasts.map(([, site]): Shot => ({ site, quality: 'Low', yaw: 2.6, pitch: .95 })), [240, 150])
if (!taken) console.log('NOT RENDERED · Clouds · no Chromium, see CHROME_BIN')
else {
  // The upper half is free of heads and floats at every coast.
  const skies = taken.map(p => Array.from({ length: 24 * 8 }, (_, i) =>
    luma(p.mean([(i % 24) / 24, .5 + (i / 24 | 0) / 16, (i % 24 + 1) / 24, .5 + ((i / 24 | 0) + 1) / 16]))))
  let least = Infinity, pair = ''
  for (let a = 0; a < skies.length; a++) for (let b = a + 1; b < skies.length; b++) {
    const apart = skies[a].reduce((sum, v, i) => sum + Math.abs(v - skies[b][i]), 0) / skies[a].length
    if (apart < least) { least = apart; pair = coasts[a][0] + ' and ' + coasts[b][0] }
  }
  assert(least > 8, `${pair} share the same clouds, ${least.toFixed(1)} of 255 apart`)
  console.log(`PASS · Clouds · five coasts, the closest two ${least.toFixed(0)} of 255 apart (${pair})`)
}
