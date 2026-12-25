// bun qa/dusk-rock.ts
// The dusk paints an evening over the sky of a photograph taken by day. The
// limestone at Dean's is as pale as its clouds. It must not count as sky,
// or the sunset shines through holes in the cliff.
import assert from 'node:assert/strict'
import { luma, pictures } from './picture.ts'

// The face of the cliff from both ends, between the branches and the water, in shares of the picture.
const faces = [{ yaw: 1.45, pitch: .05, left: .02, right: .38, top: .43, bottom: .52 }, { yaw: .6, pitch: .12, left: .55, right: .85, top: .48, bottom: .54 }]
const taken = await pictures(faces.map(({ yaw, pitch }) => ({ site: 0, quality: 'High' as const, light: 'Dusk', yaw, pitch })), [640, 400])
if (!taken) console.log('NOT RENDERED · Rock at dusk · no Chromium, see CHROME_BIN')
else {
  const holes = taken.map(({ w, h, pixels }, n) => {
    const { left, right, top, bottom } = faces[n]
    let bright = 0, all = 0
    for (let y = Math.round(top * h); y < bottom * h; y++) for (let x = Math.round(left * w); x < right * w; x++) {
      const i = 4 * (y * w + x)
      if (luma([pixels[i], pixels[i + 1], pixels[i + 2]]) > 125) bright++
      all++
    }
    return 100 * bright / all
  })
  const text = holes.map(share => share.toFixed(1) + ' %').join(' and ')
  assert(holes.every(share => share < 2), 'The evening sky shows through the cliff at Dean\'s · ' + text)
  console.log('PASS · Rock at dusk · bright spots on the cliff at Dean\'s · ' + text)
}
