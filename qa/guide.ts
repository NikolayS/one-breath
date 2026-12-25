import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { data, mountGuide } from '../src/guide/content.ts'
import { records, recordNotes } from '../src/records.ts'
import { lookupResult } from '../src/progression.ts'
import { gear } from '../src/equipment.ts'

// Inline the same page and data served on Pages so the guide also works on file://.
const playable = data['All sites'].map((site) => site.venue)
const listed = data.Brands.flatMap(b => b.more)
assert.equal(listed.length, gear.filter(g => g.brand !== 'One Breath').length)
assert(listed.every(([, description, source]) => description.includes(' credits') && source.startsWith('https://')))
assert.equal(new Set(playable).size, 71)
assert(playable.every((i) => Number.isInteger(i) && i >= 0 && i <= 71 && i !== 4))
assert(data['Deep pools'].every((s) => playable.includes(s.venue)))
const bay = data['All sites'].find(s => s.venue === 9)
assert.equal(bay.details, '40 m game line')
assert(bay.stories.some(([name]) => name === 'Sand below the plate'))
const root = new URL('../docs/guide/', import.meta.url)
const read = (name) => readFileSync(new URL(name, root), 'utf8')
const json = (value) => JSON.stringify(value).replaceAll('<', '\\u003c')
const styles = read('style.css').replace(/\.\.\/assets\/[\w.-]+/g, (path) => {
  const mime = path.endsWith('.woff2') ? 'font/woff2' : 'image/webp'
  return 'data:' + mime + ';base64,' + readFileSync(new URL(path, root)).toString('base64')
})
const photos = {}
for (const { portrait } of data.Athletes) {
  if (!portrait || photos[portrait.file]) continue
  const bytes = readFileSync(new URL('../assets/' + portrait.file, root))
  photos[portrait.file] = 'data:image/webp;base64,' + bytes.toString('base64')
}
assert(data.Records.some((r) => r.portrait))
assert.equal(new Set(data.Records.map((r) => r.result)).size, records.length)
assert(data.Records.every((r) => lookupResult(r.result)?.name === r.name))
assert(data.Records.every((r) => !r.portrait || photos[r.portrait.file]))
const memorial = data.Athletes.find(a => a.name === 'Andrey Matveenko')
assert.equal(memorial.stories[0][0], 'In memoriam · 1980–2025')
assert(memorial.stories[0][2].startsWith('https://freediving.ru/'))
assert(data.Records.some(r => r.name === memorial.name && r.tag === 'Historical' && r.details.includes('134 m')))
const script = '(' + mountGuide.toString() + ')(' + [data, recordNotes, photos].map(json).join(',') + ')'
const html = read('index.html')
  .replace('<head>', () => '<head>\n<!-- Original One Breath work\n' + read('../../LICENSE') + '\n-->')
  .replace(/<link rel="stylesheet"[^>]*>/, () => '<style>' + styles + '</style>')
  .replace(/<link rel="icon"[^>]*>/, '')
  .replace(/<a class="play"[^>]*>[\s\S]*?<\/a>/, '')
  .replace(/<script type="module" src="[^"]+"><\/script>/, () => '<script>' + script + '</script>')
assert(html.includes('MITNC-1.0') && !html.includes('src="../build/guide.js'))
assert(!html.includes('../assets/') && !html.includes('type="module"') && !html.includes('class="play"'))
assert(
  html.includes('data:font/woff2') &&
    html.includes('data:image/webp') &&
    html.includes(mountGuide.toString()),
)
writeFileSync(process.argv[2] || new URL('../One-Breath-Field-Guide.html', import.meta.url), html)
console.log(
  'Standalone field guide · ' +
    Object.entries(data)
      .map(([name, v]) => name + ' ' + v.length)
      .join(' · '),
)
