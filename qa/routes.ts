import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { GameHistory, route, address, shopAddress } from '../src/routes.ts'
import { cameraName, replayCamera } from '../src/replay-camera.ts'
import { sites, tour } from '../src/world.ts'
import { communities } from '../src/communities.ts'
import { slots } from '../src/equipment.ts'
import { records } from '../src/records.ts'
import { resultId, seriesId } from '../src/progression.ts'
for (const option of [undefined, 'buoy', '2d']) {
  assert.deepEqual(route(address('first-dive', option), 0, sites), { page: 'first-dive', option })
}
for (const r of records) {
  for (const option of [resultId(r), seriesId(r)])
    assert.deepEqual(route(address('progress', option), 0, sites), { page: 'progress', option })
}
for (const hash of ['#progress/aida-cwt-m/../records', '#progress/aida-cwt', '#progress/cmas-cwt-f?site=3'])
  assert.equal(route(hash, 0, sites), null)
for (const hash of [
  '#records',
  '#records/history',
  '#records/athletes',
  '#records/portraits',
  '#shop',
  '#shop/equipped',
  '#logbook',
  '#logbook/cups',
  '#logbook/training',
  '#guide',
  '#guide/pools',
  '#guide/communities',
  '#explore',
  '#explore/album',
  '#explore/journal',
  '#sites',
  '#setup',
  '#arch',
  '#monofin',
]) {
  const { page, option } = route(hash, 0, sites)
  assert.equal(address(page, option), hash)
}
for (const site of [3, 9, 8, 31, 39]) {
  assert.deepEqual(route('#swim-' + site, 0, sites), { page: 'swim', option: site })
  for (const subject of [0, 1, 2]) {
    const option = {site, subject}
    assert.deepEqual(route(address('swim', option), 0, sites), {page:'swim', option})
  }
}
for (const invalid of ['-1','3','a','1.5',''])
  assert.equal(route('#swim-8?subject=' + invalid, 0, sites), null)
// The Coral garden's lionfish and two morays, and no fourth resident.
for (const subject of [0, 1, 2, 3, 4, 5]) {
  const option = {site: 9, subject}
  assert.deepEqual(route(address('swim', option), 0, sites), {page:'swim', option})
}
for (const invalid of ['-1','6','35','a','1.5',''])
  assert.equal(route('#swim-9?subject=' + invalid, 0, sites), null)
for (const [i] of slots.entries()) assert.equal(route(address('shop', i), 0, sites).option, i)
for (const place of sites)
  for (const page of ['site', 'surface', 'float', 'broadcast', 'info', 'preview', 'finish', 'conditions']) {
    const hash = address(page, place.id)
    assert.deepEqual(route(hash, 0, sites), { page, option: place.id })
  }
for (const site of [0, 4]) {
  const option = { site, firstPerson: true }
  assert.deepEqual(route(address('surface', option), 1, sites), { page: 'surface', option })
}
for (const code of ['CWT', 'CWTB', 'CNF', 'FIM', 'VWT']) {
  const option = { site: 0, code, target: 90, system: 'AIDA' }
  const first = { ...option, camera: 'first' }
  assert(address('ascent', first).endsWith('&view=first'))
  assert.deepEqual(route(address('ascent', first), 2, sites), { page: 'ascent', option: first })
  for (const cueAt of [0, 52, 58.25, 168.22]) {
    const glance = { ...first, cueAt }
    assert.deepEqual(route(address('ascent', glance), 2, sites), { page: 'ascent', option: glance })
    const still = { ...glance, paused: true }
    assert.deepEqual(route(address('ascent', still), 2, sites), { page: 'ascent', option: still })
  }
  const buoy = { site: 0, code, target: 90, firstPerson: true }
  assert.deepEqual(route(address('surface', buoy), 2, sites), { page: 'surface', option: buoy })
  const link = '#ascent?site=0&code=' + code + '&target=90'
  assert.deepEqual(route(link, 2, sites), { page: 'ascent', option })
  assert.deepEqual(route(address('ascent', option), 2, sites), route(link, 2, sites))
  const early = { ...option, early: 12 }
  assert.deepEqual(route(address('ascent', early), 2, sites), { page: 'ascent', option: early })
  const delayed = { ...option, delay: 7 }
  assert.deepEqual(route(address('ascent', delayed), 2, sites), { page: 'ascent', option: delayed })
  const hold = { ...option, site: 1, hold: 10 }
  assert.deepEqual(route(address('ascent', hold), 2, sites), { page: 'ascent', option: hold })
}
for (const code of ['DYN', 'DYNB', 'DNF', 'STA']) {
  for (const system of ['AIDA', 'CMAS']) {
    const target = code === 'STA' ? 90 : 100
    const dive = { site: 4, code, target, system }
    for (const option of [dive, { ...dive, camera: 'first', cueAt: 87.9, paused: true }])
      assert.deepEqual(route(address('finish', option), 2, sites), { page: 'finish', option })
  }
}
for (const camera of ['first','side','chase','broadcast','orbit','fin','fin-orbit'] as const) {
  const { view, orbit, fin } = replayCamera(camera)
  assert.equal(cameraName(view, orbit, fin), camera)
  for (const [page, site, code, target] of [['ascent',1,'CWT',80], ['finish',4,'DYN',100]] as const) {
    const option = { site, code, target, system: 'AIDA', camera, cueAt: 6.58, paused: true }
    assert.deepEqual(route(address(page, option), 2, sites), { page, option })
    for (const graph of ['speed', '10s']) {
      const chart = { ...option, graph }
      assert.deepEqual(route(address(page, chart), 2, sites), { page, option: chart })
    }
  }
}
assert.equal(route('#ascent?site=1&code=FIM&target=40&view=fin', 2, sites), null)
assert.equal(route('#ascent?site=1&code=FIM&target=40&graph=weight', 2, sites), null)
for (const code of ['CWT','CWTB','FIM','VWT']) {
  const option = { site:0, code, target:60, system:'AIDA', relaxed:true, camera:'first', cueAt:68, paused:true }
  assert.deepEqual(route(address('ascent',option), 1, sites), { page:'ascent', option })
}
assert.equal(route('#ascent?site=1&code=CNF&target=40&pace=relaxed', 2, sites), null)
assert.equal(route('#ascent?site=1&code=FIM&target=20&pace=relaxed', 2, sites), null)
assert.equal(route('#finish?site=4&code=DYN&target=100&pace=relaxed', 2, sites), null)
assert.equal(route('#finish?site=4&code=STA&target=90&graph=speed', 2, sites), null)
assert.equal(route('#finish?site=4&code=DYNB&target=100&view=fin-orbit', 2, sites), null)
for (const extra of ['&early=15', '&delay=1', '&hold=5', '&pause=1', '&at=-7', '&view=unknown'])
  assert.equal(route('#finish?site=4&code=DYN&target=50' + extra, 2, sites), null)
assert.equal(route('#finish?site=0&code=CWT&target=40', 2, sites), null)
for (const system of ['AIDA','CMAS']) for (const lighting of ['Daylight','Dusk','Low light']) {
  const meet = {site: 0, code: 'CWT', target: 20, mode: 'Competition', system, firstPerson: true, lighting}
  assert.deepEqual(route(address('surface', meet), 1, sites), {page:'surface',option:meet})
}
assert.deepEqual(route('#surface-0?code=CWT&target=20', 1, sites).option, {site:0, code:'CWT', target:20})
for (const page of ['setup', 'ascent']) {
  const url = '#' + page + '?site=9&code=CWT&system=CMAS&target='
  const active = route(url + 40, 0, sites)
  assert.equal(active.page, page)
  assert.equal(active.option.target, 40)
  for (const old of [45, 50]) {
    const link = route(url + old, 0, sites)
    assert.equal(link.page, 'setup')
    assert.equal(link.previousTarget, old)
    assert.equal(link.option.target, 40)
    assert.equal(link.option.site, 9)
    assert.equal(link.option.system, 'CMAS')
  }
  for (const target of [41, 55, 90]) assert.equal(route(url + target, 0, sites), null)
}
for (const invalid of [
  '#ascent?site=1&code=CWT&target=90&hold=10&delay=7',
  '#ascent?site=1&code=CWT&target=90&hold=20',
  '#ascent?site=1&code=CWT&target=90&hold=infinite',
  '#ascent?site=1&code=CWT&target=90&delay=8',
  '#ascent?site=1&code=CWT&target=90&at=-2',
  '#ascent?site=1&code=CWT&target=90&at=Infinity',
  '#ascent?site=1&code=CWT&target=90&pause=1',
  '#ascent?site=1&code=CWT&target=90&at=32&pause=no',
  '#ascent?site=1&code=CWT&target=90&delay=-1',
  '#ascent?site=1&code=CWT&target=90&early=90',
  '#ascent?site=1&code=CWT&target=90&early=0',
  '#ascent?site=1&code=CWT&target=90&early=25&hold=5',
  '#ascent?site=0&code=CWT&target=990',
  '#ascent?site=0&code=SKA&target=90',
  '#ascent?site=4&code=DYN&target=25',
  '#site-999',
  '#records/__proto__',
  '#shop/not-real',
  '#guide/sites/more',
  '#foo',
  '#foo/bar',
  '#logbook/1',
  '#surface--1',
  '#surface-2?code=FIM&target=45',
  '#surface-2?code=FIM&target=22',
  '#surface-2?code=FIM',
  '#surface-2?code=DYN&target=50',
  '#surface-4?code=FIM&target=10',
  '#surface-4?code=DYN&target=60',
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

// Redrawing a page on exit can run before the browser resolves Back.
// Model that delay and ensure duplicate entries do not build up.
for (const [home, child] of [
  ['#site-2', '#surface-2'],
  ['#site-31', '#preview-31'],
  ['#site-30', '#settings'],
  ['#explore', '#arch'],
  ['#explore', '#swim-31'],
  ['#setup?site=2&target=10&code=CWT', '#conditions-2'],
  ['#records/athletes?q=alex', '#athlete/alex'],
]) {
  const location = new URL('https://example.com/play/?test=1' + home)
  const entries = [home]
  let pending = false
  const history = {
    state: null,
    pushState(state, title, hash) {
      this.state = state
      entries.push(hash)
      location.hash = hash
    },
    replaceState(state, title, hash) {
      entries[entries.length - 1] = location.hash = hash
    },
    back() {
      assert(!pending)
      pending = true
    },
  }
  const nav = new GameHistory({ history, location })
  for (let i = 0; i < 4; i++) {
    nav.write(child)
    if (child === '#surface-2') {
      nav.write('#float-2', true)
      nav.write(child, true)
    }
    assert.equal(nav.url, 'https://example.com/play/?test=1' + child)
    nav.dismiss(home)
    nav.write(home)
    assert(pending)
    pending = false
    entries.pop()
    location.hash = entries.at(-1)
    assert.equal(nav.changed(), false)
    assert.deepEqual(entries, [home])
  }
  history.state = null
  nav.dismiss('#site-0')
  assert(!pending && location.hash === '#site-0')
}
const offline = new GameHistory({ location: new URL('file:///One-Breath.html'), history: {} })
offline.write('#records')
assert.equal(offline.url, 'https://freediver.dev/#records')
console.log('PASS · Repeated exits, delayed browser Back, direct entry and read-only offline sharing')
import { recordAddress, athleteSlug } from '../src/routes.ts'
import { roster } from '../src/archive.ts'
import { gear } from '../src/equipment.ts'
for (const brand of new Set(gear.map(g => g.brand))) {
  for (const slot of [-2, 0, 1, 10]) {
    const query = 'Gara & 4X #1'
    assert.deepEqual(route(shopAddress(slot, brand, query), 0, sites),
      { page: 'shop', option: slot, brand, query })
  }
}
assert.equal(shopAddress(1, 'Molchanovs', ''), '#shop/monofins?brand=Molchanovs')
assert.equal(route('#shop?brand=unknown', 0, sites), null)
assert.equal(route('#shop/equipped?brand=Molchanovs', 0, sites), null)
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
for (const group of ['Leaders', 'Recent']) {
  assert.deepEqual(route(recordAddress('Athletes', { group }), 0, sites), {
    page: 'records',
    option: 'Athletes',
    filters: { group },
  })
}
assert.deepEqual(route(recordAddress('Portraits', { q: 'Néry', discipline: 'CWT' }), 0, sites), {
  page: 'records',
  option: 'Portraits',
  filters: { q: 'Néry', discipline: 'CWT' },
})
assert.equal(route('#records?__proto__=test&section=bad', 0, sites).filters.q, undefined)
for (const invalid of ['#gear/__proto__', '#athlete/a?b', '#athlete/../records', '#gear/1-9-9'])
  assert.equal(route(invalid, 0, sites), null)
console.log('PASS ·', slugs.size, 'unique athlete profiles,', gear.length, 'items and filtered results')

import { setupAddress } from '../src/routes.ts'
import { events, range } from '../src/engine.ts'
let setups = 0
for (const site of sites) {
  for (const [code, event] of Object.entries(events)) {
    if (!!event.pool !== !!site.pool) continue
    for (const target of range(code, site.limit).slice(0, 2)) {
      const config = {
        code,
        target,
        site: site.id,
        system: 'CMAS',
        mode: 'Competition',
        lighting: 'Low light',
        headTorch: !!event.pool || target === range(code, site.limit)[0],
        assist: !event.pool,
        race: event.pool ? 'Pro pace' : 'Solo',
      }
      assert.deepEqual(route(setupAddress(config), 0, sites), { page: 'setup', option: config })
      if (!event.pool) {
        const option = { site: site.id, code, target }
        assert.deepEqual(route(address('surface', option), 0, sites), { page: 'surface', option })
      }
      setups++
    }
  }
}
for (const invalid of [
  'site=70&code=CWT&target=90',
  'site=1&code=DYN&target=75',
  'site=2&code=CWT&target=22',
  'site=4&code=FOO&target=25',
  'site=1&code=CWT&target=NaN',
])
  assert.equal(route('#setup?' + invalid, 0, sites), null)
console.log('PASS · ' + setups + ' shared setup limits and public settings')

// The gallery, handbook and graphics review link into the game. Check the hash
// the browser sees, including query parameters in HTML image links.
for (const file of ['README.md', 'HANDBOOK.md', 'ROADMAP.md']) {
  const doc = readFileSync(new URL('../' + file, import.meta.url), 'utf8')
  const examples = [...doc.matchAll(/https:\/\/freediver\.dev\/(#[^\s)"]+)/g)]
  assert(examples.length, file)
  for (const [, hash] of examples)
    assert(route(hash.replaceAll('&amp;', '&'), 0, sites), file + ' · invalid deep link ' + hash)
  console.log(file, examples.length, 'playable links')
}
// A reload opens the address its own dive wrote. A stage of the World tour, a
// cup or competition dive and a night dive go on as what they were.
{
  const src = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8')
  const find = (what: RegExp) => { const found = src.match(what); assert(found, String(what)); return found[0] }
  const code = new Bun.Transpiler({ loader: 'ts' }).transformSync(find(/^function selectSite\([\s\S]*?^\}/m) +
    '\n' + find(/^function fitReturn\([\s\S]*?^\}/m) +
    '\nfunction follow(page, option) {\n' + find(/^    if \(page === 'surface' \|\| page === 'float'\) \{[\s\S]*?^    \}/m) + '\n}')
  const follow = (state, hash: string) => {
    const { page, option } = route(hash, state.site, sites) as any
    let started = 0
    new Function('state', 'sites', 'events', 'range', 'trainingGoal', 'previewTarget', 'close', 'menuView', 'start', code + '\nreturn follow')(
      state, sites, events, range, () => 10, () => 15, () => {}, () => {}, () => started++)(page, option)
    assert.equal(started, 1)
    return state
  }
  const dives = [
    ...tour.map((t, i) => ({ site: t.site, code: t.code, target: t.target, tour: i, mode: 'World tour', lighting: 'Daylight' })),
    { site: 0, code: 'CWT', target: 40, tour: -1, mode: 'Competition', lighting: 'Daylight' },
    { site: 4, code: 'DYN', target: 100, tour: -1, mode: 'Competition', lighting: 'Daylight' },
    { site: 30, code: 'CWTB', target: 15, tour: -1, mode: 'Training', lighting: 'Low light' },
    { site: 30, code: 'CWTB', target: 15, tour: -1, mode: 'Competition', lighting: 'Dusk' },
  ]
  for (const dive of dives) for (const firstPerson of [false, true])
    assert.deepEqual(follow({ ...dive }, address('surface', { ...dive, firstPerson })), dive, 'A reload changed the dive')
  const kit = { vwtMono: 1, saltKg: 1.5, flex: 1 }
  const sled = { site: 0, code: 'VWT', target: 30 }
  const mono = { ...sled, vwtMono: 1 }
  const setup = { ...mono, system: 'AIDA', mode: 'Training', lighting: 'Daylight', headTorch: true, assist: false, race: 'Solo' }
  assert.deepEqual(route(setupAddress(setup), 0, sites), { page: 'setup', option: setup })
  const player = { ...sled, tune: { ...kit, vwtMono: 0 } }
  assert.deepEqual(follow(player, address('surface', mono)).tune, kit)
  // Old links, and the same player returning to bifins, still use the pair.
  assert.deepEqual(follow(player, address('surface', sled)).tune, { ...kit, vwtMono: 0 })
  const film = { ...mono, system: 'CMAS', camera: 'fin', relaxed: true, paused: true, cueAt: 22.5 }
  assert.deepEqual(route(address('ascent', film), 0, sites), { page: 'ascent', option: film })
  for (const bad of ['#surface-0?code=VWT&target=30&fin=rope', '#ascent?site=0&code=VWT&target=30&view=fin',
    '#setup?site=0&code=CWTB&target=30&fin=mono']) assert.equal(route(bad, 0, sites), null)
  // Another dive ends the stage, as choosing it on the page does.
  const other = follow({ ...dives[0] }, '#surface-0?code=FIM&target=20')
  assert.deepEqual([other.site, other.code, other.target, other.tour, other.mode], [0, 'FIM', 20, -1, 'Training'])
}
// iOS 16.4 has no URLSearchParams.size. The links are the same there.
{
  const links = () => [
    address('surface', { site: 0, code: 'CWT', target: 45 }), address('surface', { site: 30, lighting: 'Low light' }),
    address('surface', { site: 1, firstPerson: true }), address('surface', { site: 1 }),
    shopAddress(5, 'Molchanovs', ''), shopAddress(5, '', ''), recordAddress('Leading marks', { q: 'Ana' }), recordAddress('Leading marks', {}),
  ]
  const open = () => ['#surface-0?code=CWT&target=45', '#surface-1?light=Night', '#surface-1?view=first', '#surface-1?light=Night&view=first',
    '#surface-1?', '#surface-1?nothing=1'].map(hash => route(hash, 0, sites))
  const here = [links(), open()], Now = URLSearchParams
  ;(globalThis as any).URLSearchParams = class extends Now { override get size() { return undefined } }
  try {
    assert.equal(new URLSearchParams('a=1').size, undefined)
    assert.deepEqual([links(), open()], here, 'A link lost its dive without URLSearchParams.size')
  } finally { globalThis.URLSearchParams = Now }
  assert.equal(here[0][0], '#surface-0?code=CWT&target=45')
  assert.deepEqual(here[1][1], { page: 'surface', option: { site: 1, lighting: 'Low light' } })
  assert.deepEqual(here[1][2], { page: 'surface', option: { site: 1, firstPerson: true } })
}
