import assert from 'node:assert/strict'
import { route, address } from '../docs/routes.js'
import { sites } from '../docs/world.js'
import { communities } from '../docs/communities.js'
import { slots } from '../docs/equipment.js'
for (const hash of [
  '#records',
  '#records/history',
  '#records/athletes',
  '#shop',
  '#shop/equipped',
  '#logbook',
  '#logbook/cups',
  '#guide',
  '#guide/pools',
  '#guide/communities',
  '#explore',
  '#explore/album',
  '#sites',
  '#setup',
  '#arch',
  '#monofin',
]) {
  const { page, option } = route(hash, 0, sites)
  assert.equal(address(page, option), hash)
}
for (const [i] of slots.entries()) assert.equal(route(address('shop', i), 0, sites).option, i)
for (const place of sites)
  for (const page of ['site', 'surface', 'float', 'broadcast', 'info', 'preview', 'conditions']) {
    const hash = address(page, place.id)
    assert.deepEqual(route(hash, 0, sites), { page, option: place.id })
  }
for (const invalid of [
  '#site-999',
  '#records/__proto__',
  '#shop/not-real',
  '#guide/sites/more',
  '#foo',
  '#foo/bar',
  '#logbook/1',
  '#surface--1',
  '#constructor',
  '#toString',
])
  assert.equal(route(invalid, 0, sites), null)
assert(communities.filter((g) => g[2].includes('Shop')).length >= 5)
for (const [name, location, kind, id, desc, url] of communities) {
  assert(name && location && kind && sites[id] && desc)
  assert.equal(new URL(url).protocol, 'https:')
}
console.log('PASS · shareable pages, all gear slots and venue links, unknown URLs and community references')
import { recordAddress, athleteSlug } from '../docs/routes.js'
import { roster } from '../docs/archive.js'
import { gear } from '../docs/equipment.js'
const slugs = new Set()
for (const a of roster) {
  const slug = athleteSlug(a.name)
  assert.equal(route(address('athlete', slug), 0, sites)?.option, slug)
  assert.equal(roster[a.idx].name, a.name)
  slugs.add(slug)
}
assert.equal(slugs.size, roster.length)
for (const g of gear) assert.equal(route(address('gear', g.id), 0, sites).option, g.id)
const filters = { q: 'Nata / Ø + &', discipline: 'CWT', federation: 'AIDA', division: 'F' }
assert.deepEqual(route(recordAddress('Record history', filters), 0, sites), {
  page: 'records',
  option: 'Record history',
  filters,
})
assert.equal(recordAddress('Leading marks', {}), '#records')
assert.equal(route('#records?__proto__=test&section=bad', 0, sites).filters.q, undefined)
for (const invalid of ['#gear/__proto__', '#athlete/a?b', '#athlete/../records', '#gear/1-9-9'])
  assert.equal(route(invalid, 0, sites), null)
console.log('PASS ·', slugs.size, 'unique athlete profiles,', gear.length, 'items and filtered results')
