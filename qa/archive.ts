import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { sites } from '../src/world.ts'
import {
  roster,
  fieldNote,
  deepPools,
  lineLimit,
  profileOf,
  recordHolders,
  poolAward,
  localResults,
  nearby,
  relatedPeople,
} from '../src/archive.ts'
import { records } from '../src/records.ts'
import { changeFromEarlier, lookupResult, progression, resultId, seriesId } from '../src/progression.ts'
import { brandDetails } from '../src/research.ts'
import { brands } from '../src/brands.ts'
import { gear } from '../src/equipment.ts'
import { atlas, likeness } from '../src/atlas.ts'
import { portraits } from '../src/portraits.ts'
import { guests, watchlist } from '../src/pools.ts'
import { range } from '../src/engine.ts'
import { matchesSite } from '../src/destinations.ts'
const urls = new Set()
function check(url) {
  assert(!/undefined|\s/.test(url))
  const u = new URL(url)
  assert.equal(u.protocol, 'https:')
  assert(u.hostname.includes('.'))
  urls.add(url)
}
assert.equal(roster.length, 571)
assert.equal(new Set(roster.map((a) => a.name)).size, roster.length)
assert.equal(deepPools.length, 26)
assert.equal(new Set(deepPools.map((p) => p.design.style)).size, 26)
assert.equal(new Set(deepPools.filter((p) => p.launch).map((p) => p.id)).size, 4)
assert.equal(deepPools.filter((p) => p.max >= 40).length, 6)
assert.equal(deepPools.filter((s) => matchesSite(s, 'just diving')).length, 2)
assert.deepEqual(
  relatedPeople(sites[48]).map((p) => p.name),
  guests,
)
assert.equal(sites.filter((s) => matchesSite(s, 'A30'))[0].id, 67)
assert.equal(sites.filter((s) => matchesSite(s, '北京'))[0].id, 68)
assert.equal(sites.filter((s) => matchesSite(s, '重庆'))[0].id, 69)
assert.equal(sites.filter((s) => matchesSite(s, '深圳'))[0].id, 66)
for (const plan of watchlist) {
  check(plan.at(-1))
  assert(!sites.some((s) => s.name === plan[0]))
}
let html = ''
const view = atlas({
  $: () => null,
  show: (_, t, body) => {
    html = t + ' ' + body
  },
  select: () => '',
  passport: () => new Map(),
  btn: (a, t) => '[' + a + '] ' + t,
  link: (s, title = '') => title + ' ' + s,
  esc: (s) => s,
  label: (s) => s,
  copyAction: () => 'Copy link',
  bg: () => '',
})
let near = 0
for (const s of sites) {
  view.info(s.id)
  assert(html.includes(s.name) && html.includes('locationFilm.' + s.id))
  check(s.source)
  if (!s.pool) {
    const [title, story, ref] = fieldNote(s)
    assert(story.length >= 50 && title && html.includes(story), s.name)
    check(ref)
    for (const r of localResults(s)) {
      assert.equal(nearby(r), s)
      near++
    }
  }
}
assert.equal(portraits.size, 41)
const sadurska = profileOf('Kateryna Sadurska')
assert.equal(sadurska.portrait.source, 'https://kharkivoda.gov.ua/news/126658')
assert.equal(sadurska.portrait.terms, 'https://creativecommons.org/licenses/by/4.0/')
assert(sadurska.marks.length > 1 && sadurska.marks.every(r => profileOf(r.name).portrait === sadurska.portrait))
assert(profileOf('Maria Bobela Klovar').portrait)
const andrey = profileOf('Andrey Matveenko')
view.person(andrey.idx)
assert(html.includes('In memoriam · 1980–2025') && html.includes(andrey.memorial.source))
assert(html.includes(andrey.memorial.note) && html.includes(andrey.portrait.file))
assert(!html.includes('Try a discipline'))
check(andrey.memorial.source)
assert(andrey.marks.some(r => r.history && r.mark === '134 m' && r.date === '2023-08-21'))
for (const scope of ['Leaders', 'Recent']) {
  const set = recordHolders(scope)
  const rows = records.filter(r => scope === 'Leaders' ? !r.history : r.date >= '2025-01-01')
  assert.equal(set.size, new Set(rows.map(r => profileOf(r.name))).size)
  for (const p of set.keys()) {
    assert(p.portrait || p.photoProfile || p.illustratedStory, 'Missing photo source for ' + p.name)
  }
  assert.equal([...set.values()].flat().length, rows.length)
  for (const r of rows) {
    assert(set.get(profileOf(r.name)).includes(r))
    assert(recordHolders(scope, r.disc).get(profileOf(r.name)).includes(r))
  }
}
assert.equal(roster.filter((p) => p.portrait).length, portraits.size)
assert.equal(profileOf('Alenka Artnik').portrait, portraits.get('Alenka Artnik Burghardt'))
for (const p of roster) {
  view.person(p.idx)
  assert(html.includes('Copy link'))
  if (p.photoProfile) {
    check(p.photoProfile.url)
    assert(html.includes(p.photoProfile.url) && html.includes(p.photoProfile.publisher))
  }
  if (p.illustratedStory) assert(html.includes(p.story[1]))
  const thumbnail = likeness(p, String)
  assert.equal(thumbnail.includes('<svg'), !!(p.photoProfile || p.illustratedStory))
  if (p.portrait) {
    const { file, author, title, source, terms, license, frame } = p.portrait
    check(source)
    check(terms)
    assert(author && title && license && frame)
    assert(html.includes(source) && html.includes(terms) && html.includes(file), p.name)
    assert(thumbnail.includes(file) && thumbnail.includes('loading="lazy"'))
    const bytes = readFileSync(new URL('../docs/assets/' + file, import.meta.url))
    assert.equal(bytes.subarray(8, 12).toString(), 'WEBP')
  } else {
    assert(thumbnail.includes('initials') && !thumbnail.includes('<img'))
  }
  assert(p.story[0].length > 25 && html.includes(p.story[0]) && html.includes(p.note), p.name)
  check(p.source)
  check(p.story[1])
}
for (const m of records) {
  assert(profileOf(m.name).marks.includes(m))
  check(m.source)
  assert.equal(lookupResult(resultId(m)), m)
  const group = progression(m)
  assert.equal(lookupResult(seriesId(m)), group[0])
  assert(group.includes(m))
  assert(group.every((r, i) => r.org === m.org && r.disc === m.disc && r.sex === m.sex &&
    (i === 0 || r.date <= group[i - 1].date)))
  assert.equal(changeFromEarlier(m).includes('NaN'), false)
}
const delta = (slug) => changeFromEarlier(lookupResult(slug))
assert.equal(delta('aida-sta-f'), '+17 s')
assert.equal(delta('cmas-sta-f/2025-11-15-heike-schwerdtner'), '+36.85 s')
assert.equal(delta('cmas-4x50-f'), '0.29 s faster')
assert.equal(delta('cmas-dyn-f/2025-05-24-mirela-kardasevic'), '+2 m')
assert.equal(delta('cmas-dyn-f/2025-05-24-julia-kozerska'), '+2 m')
assert.equal(delta('aida-fim-f/2026-07-21-enchante-gallardo'), 'Matched')
assert.equal(delta('cmas-ice-dynb-no-suit-m'), '+24 m')
assert.equal(lookupResult('cmas-ice-dnf-no-suit-f').name, 'Johanna Nordblad')
assert.equal(lookupResult('cmas-lake-cwt-f').name, 'Chiara Obino')
assert.equal(lookupResult('cmas-lake-cwt-f/2025-07-20-davide-carrera'), undefined)
assert.equal(lookupResult('aida-cwt-f/2025-07-20-chiara-obino'), undefined)
for (const b of brands) {
  const [story, url] = brandDetails[b.name]
  assert(story.length > 25 && story !== b.note)
  assert.notEqual(b.source, url)
  check(url)
  check(b.source)
  assert(gear.some((g) => g.brand === b.name))
}
const history = [
  { card: 'white', site: 0 },
  { card: 'white', site: 4 },
]
let awarded = 0
for (const s of deepPools) {
  const [lo, hi, , normal] = range('CWT', s.limit)
  assert.equal(hi, lineLimit(s))
  assert(lo <= normal && normal <= hi)
  history.push({ card: 'yellow', site: s.id })
  assert.equal(poolAward(history, s, false), 0)
  const amt = poolAward(history, s, true)
  assert.equal(amt, s === deepPools.at(-1) ? 1125 : 125)
  awarded += amt
  history.push({ card: 'white', site: s.id })
  assert.equal(poolAward(history, s, true), 0)
}
assert.equal(awarded, 26 * 125 + 1000)
assert.equal(poolAward([], sites[4], true), 0)
assert.equal(poolAward([], sites[0], true), 0)
console.log(
  'PASS · ' +
    roster.length +
    ' profiles, ' +
    near +
    ' regional marks, ' +
    brands.length +
    ' brand profiles, ' +
    urls.size +
    ' unique reference URLs checked for syntax, ' +
    awarded +
    ' one-time pool credits',
)
