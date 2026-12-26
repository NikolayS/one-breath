// Night is a named choice with places and a goal of its own. A link made at
// night opens at night, and a search for the word finds the four places.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { address, route, setupAddress } from '../src/routes.ts'
import { sites } from '../src/world.ts'
import { matchesSite, shortcuts } from '../src/destinations.ts'
import { nightSites, outAtNight } from '../src/night-plan.ts'
const tour = await import('../src/night-dives.ts').catch(() => null) as any
const src = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')

assert.match(src, /select\('light', \[[^\n]*'Night'\]\]/, 'Dive setup has no choice called Night')
for (const query of ['night', 'Night dive', 'night california'])
  assert.deepEqual(sites.filter(s => matchesSite(s, query)).map(s => s.id), nightSites, 'A search for ' + query)
assert(shortcuts.includes('Night'))

// The buoy, the first person view and Dive setup.
const night = 'Low light'
for (const site of nightSites) for (const option of [
  { site, lighting: night }, { site, firstPerson: true, lighting: night },
  { site, code: 'CWTB', target: 10, lighting: night }, { site, code: 'FIM', target: 10, firstPerson: true, lighting: 'Dusk' },
]) {
  const link = address('surface', option)
  assert.deepEqual(route(link, 0, sites), { page: 'surface', option }, link)
  assert(!/Low/.test(link), 'The link still speaks of low light: ' + link)
}
assert.equal(address('surface', { site: 30, lighting: 'Daylight' }), '#surface-30')
assert.deepEqual(route('#surface-30?code=CWTB&target=10', 0, sites), { page: 'surface', option: { site: 30, code: 'CWTB', target: 10 } })
const plan = { site: 30, code: 'CWTB', target: 10, system: 'AIDA', mode: 'Training', lighting: night, assist: false }
for (const link of [setupAddress(plan), '#setup?site=30&code=CWTB&target=10&system=AIDA&light=Low+light'])
  assert.equal((route(link, 0, sites) as any).option.lighting, night, 'An old or new setup link: ' + link)
for (const bad of ['#surface-30?light=Noon', '#surface-999?light=Night']) assert.equal(route(bad, 0, sites), null)
assert.match(src, /function shareBuoy[\s\S]*?lighting[\s\S]*?^\}/m)

// Four nights to dive, each paid once, with a little more for the last.
assert(tour, 'No goal for the night')
const logs = []
let paid = 0
for (const [i, site] of nightSites.entries()) {
  assert(outAtNight(site, 0), 'The card promises company on the first night')
  assert.equal(tour.nightAward(logs, sites[site], true, 'Daylight'), 0)
  assert.equal(tour.nightAward(logs, sites[site], false, night), 0)
  const pay = tour.nightAward(logs, sites[site], true, night)
  assert(pay >= 40 && pay <= 300 && (i < 3 || pay > 60), 'Pay ' + pay)
  paid += pay
  logs.unshift({ site, card: 'red', lighting: night }, { site, card: 'white', lighting: 'Daylight' })
  assert.equal(tour.nightStamps(logs).size, i)
  logs.unshift({ site, card: 'white', lighting: night })
  assert.equal(tour.nightStamps(logs).size, i + 1)
  assert.equal(tour.nightAward(logs, sites[site], true, night), 0, 'A place paid twice')
}
assert(paid < 1125, 'The nights pay more than all indoor pools')
assert.equal(tour.nightAward([], sites[1], true, night), 0)
for (const done of [[], logs]) {
  const html = tour.nightCard(done, (go: string, text: string) => '<button data-do="' + go + '">' + text + '</button>', (name: string) => '<i>' + name + '</i>', '')
  for (const id of nightSites) assert(html.includes('data-do="night.' + id + '"') && html.includes(sites[id].name.split(' ')[0]))
  assert(html.includes((done.length ? 4 : 0) + ' / 4'))
}
console.log('PASS · Night at', nightSites.length, 'places,', paid, 'credits for all of them, in links and in the search')
