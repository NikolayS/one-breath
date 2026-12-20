// Optional network check. Fetch the linked public pages, never embedded
// players or streams. Inspect dates and playback separately before release.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sites } from '../docs/world.js'
import { studies, pierViz } from '../docs/field-study.js'
import { stories } from '../docs/research.js'
import { communityLinks } from '../docs/reports.js'
import { decode, endpoints, isLocal, outdoor, regions } from '../docs/conditions.js'

const origin = 'https://nikolays.github.io'
const checks = []
const pages = new Set([pierViz])
const panel = readFileSync(new URL('../docs/weather-panel.js', import.meta.url), 'utf8')
for (const [, page] of panel.matchAll(/'(https:\/\/[^']+)'/g)) pages.add(page)
for (const site of sites.filter(outdoor)) {
  for (const [, url] of communityLinks(site)) {
    // One search-page check covers the shared Reddit search provider.
    if (new URL(url).hostname !== 'www.reddit.com' || site.id === 31) pages.add(url)
  }
  if (isLocal(site.id)) {
    pages.add(site.source)
    if (stories[site.id]) pages.add(stories[site.id][2])
    for (const [,, url] of studies[site.id]) pages.add(url)
  }
}
for (const url of pages) checks.push([url, async () => {
  const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(18000) })
  assert(response.ok, 'HTTP ' + response.status)
  const html = await response.text()
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1].trim()
  assert(title && !/just a moment|attention required|page not found|access denied/i.test(title), title || 'Missing title')
  if (url === pierViz) {
    assert.equal(response.url, pierViz)
    assert.match(html, /pierdistances\//i)
    assert.match(html, /<iframe\b[^>]*underwater/i)
  }
  if (url.includes('justgetwet.com/')) assert.match(html, /San Diego Dive Reports/i)
  return title.slice(0, 78)
}])

// Batch the model locations. Test the same parsers, origin and freshness
// window as the game, including the buoy's quality flags.
for (const [key, endpoint] of Object.entries(endpoints(sites[31]))) {
  const model = key === 'sea' || key === 'air'
  const places = model ? sites.filter(s => endpoints(s)[key]) : [sites[31]]
  const coords = i => places.map(s => regions[s.id][i]).join(',')
  const url = model ? endpoint.replace(/latitude=[^&]+&longitude=[^&]+/,
    'latitude=' + coords(0) + '&longitude=' + coords(1)) : endpoint
  checks.push([key, async () => {
    const response = await fetch(url, { headers: { Origin: origin }, signal: AbortSignal.timeout(18000) })
    assert(response.ok, 'HTTP ' + response.status)
    assert(['*', origin].includes(response.headers.get('access-control-allow-origin')), 'Browser access unavailable')
    const data = await response.json()
    const rows = model ? data : [data]
    assert.equal(rows.length, places.length)
    const missing = places.filter((_, i) => !decode(key, rows[i]))
    assert(!missing.length, 'No fresh reading for ' + missing.map(s => s.name).join(', '))
    return places.length + ' valid readings'
  }])
}
console.log('Checking ' + pages.size + ' public pages and 5 data feeds. Stream playback is unverified.')
async function worker() {
  while (checks.length) {
    const [name, run] = checks.shift()
    try {
      console.log('OK', name, await run())
    } catch (e) {
      process.exitCode = 1
      console.warn('Review', name, e.cause?.message || e.message)
    }
  }
}
await Promise.all([worker(), worker(), worker()])
