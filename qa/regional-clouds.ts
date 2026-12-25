// bun qa/regional-clouds.ts
// No two coasts share a sky, and each sky suits its climate: next to nothing
// over the desert, trade cumulus with shaded bases over Hawaii and the
// Caribbean. Measured high above any land, two headings per coast.
import assert from 'node:assert/strict'
import { sites } from '../src/world.ts'
import { luma, pictures, type Picture, type Shot } from './picture.ts'

// Halls, caves and closed forest have no sky of their own.
const closed = new Set([2, 33, 35, 36, 37, 38])
const ids = sites.filter(site => !site.pool && !site.indoor && !closed.has(site.id)).map(site => site.id)
const desert = [1, 9, 24, 45], trade = [0, 3, 13, 25, 40, 41, 42]
const taken = await pictures(ids.flatMap(site => [2.6, -1.2].map((yaw): Shot => ({ site, quality: 'Low', yaw, pitch: .95 }))), [240, 150])
if (!taken) console.log('NOT RENDERED · Regional clouds · no Chromium, see CHROME_BIN')
else {
  const views = new Map(ids.map((id, n) => [id, taken.slice(2 * n, 2 * n + 2)]))
  const grid = (p: Picture) => Array.from({ length: 24 * 8 }, (_, i) =>
    luma(p.mean([(i % 24) / 24, .5 + (i / 24 | 0) / 16, (i % 24 + 1) / 24, .5 + ((i / 24 | 0) + 1) / 16])))
  const skies = ids.map(id => views.get(id)!.flatMap(grid))
  let least = Infinity, pair = ''
  for (let a = 0; a < ids.length; a++) for (let b = a + 1; b < ids.length; b++) {
    const apart = skies[a].reduce((sum, v, i) => sum + Math.abs(v - skies[b][i]), 0) / skies[a].length
    if (apart < least) { least = apart; pair = sites[ids[a]].name + ' and ' + sites[ids[b]].name }
  }
  // Cloud is far less blue than the sky behind it. A base in its own shade
  // is grey rather than white.
  const share = (id: number) => {
    let cloud = 0, shaded = 0, all = 0
    for (const { w, h, pixels } of views.get(id)!) for (let i = w * (h >> 1); i < w * h; i++) {
      const [r, g, b] = pixels.subarray(4 * i, 4 * i + 3)
      all++
      if (r < .72 * b) continue
      cloud++
      if (luma([r, g, b]) < 212) shaded++
    }
    return [cloud / all, shaded / Math.max(1, cloud)]
  }
  const list = (group: number[]) => group.map(id => { const [cloud, shaded] = share(id); return `${sites[id].name} ${(100 * cloud).toFixed(0)}/${(100 * shaded).toFixed(0)}` }).join(', ')
  const report = `closest ${least.toFixed(1)} of 255 (${pair}) · desert ${list(desert)} · trades ${list(trade)} (% cloud / % of it shaded)`
  assert(least > 8, 'Two coasts share the same clouds · ' + report)
  assert(desert.every(id => share(id)[0] < .12), 'A cloudy desert · ' + report)
  assert(trade.every(id => share(id)[0] > .12 && share(id)[0] < .6 && share(id)[1] > .15), 'No trade cumulus · ' + report)
  console.log(`PASS · Regional clouds · ${ids.length} coasts · ` + report)
}
