// bun qa/day-horizon.ts [--part=0/3]
// By day no coast keeps an evening along its horizon. The sky is followed
// down from the top of the frame, all the way round, until it meets land or
// water, so that red rock and painted houses are not taken for a sunset.
import assert from 'node:assert/strict'
import { sites } from '../src/world.ts'
import { pictures, type Picture, type Shot } from './picture.ts'

const [part, parts] = (process.argv.find(a => a.startsWith('--part='))?.slice(7) ?? '0/1').split('/').map(Number)
// Halls, caves and closed forest have no horizon.
const closed = new Set([2, 33, 35, 36, 37, 38])
const ids = sites.filter(site => !site.pool && !site.indoor && !closed.has(site.id)).map(site => site.id).filter((_, i) => i % parts === part)
const turns = 6

// The share of the frame that is sky and redder than it is blue. A sky at noon
// is bright and changes little from one pixel to the next. Land does not.
function evening({ w, h, pixels }: Picture) {
  const seen = new Uint8Array(w * h), open: number[] = []
  for (let x = 0; x < w; x++) { const at = (h - 1) * w + x; if (pixels[4 * at + 2] > pixels[4 * at]) { seen[at] = 1; open.push(at) } }
  let warm = 0
  for (let at; (at = open.pop()) !== undefined;) {
    if (pixels[4 * at] > pixels[4 * at + 2] + 6) warm++
    const x = at % w
    for (const to of [at - w, at + w, x ? at - 1 : -1, x < w - 1 ? at + 1 : -1]) {
      if (to < 0 || to >= w * h || seen[to]) continue
      let step = Math.max(pixels[4 * to], pixels[4 * to + 2]) < 160 ? 255 : 0
      for (let c = 0; c < 3; c++) step = Math.max(step, Math.abs(pixels[4 * to + c] - pixels[4 * at + c]))
      if (step < 13) { seen[to] = 1; open.push(to) }
    }
  }
  return warm / (w * h)
}

const taken = await pictures(ids.flatMap(site => Array.from({ length: turns }, (_, i): Shot =>
  ({ site, quality: 'Low', pitch: .12, yaw: i * 2 * Math.PI / turns }))), [264, 104])
if (!taken) console.log('NOT RENDERED · Day horizon · no Chromium, see CHROME_BIN')
else {
  const found = ids.map((id, n) => ({ name: sites[id].name, share: Math.max(...taken.slice(n * turns, (n + 1) * turns).map(evening)) }))
  found.sort((a, b) => b.share - a.share)
  const report = found.slice(0, 4).map(({ name, share }) => `${name} ${(100 * share).toFixed(1)}%`).join(', ')
  assert(found[0].share < .01, 'An evening sky by day · ' + report)
  console.log(`PASS · Day horizon · ${ids.length} coasts all the way round · warmest ${report}`)
}
