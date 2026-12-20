import { athletes } from './athletes.ts'
import { records } from './records.ts'
import { stories, biographies, memorials } from './research.ts'
import { guests, cygnus } from './pools.ts'
import { sites } from './world.ts'
import { portraits, photoProfiles, illustratedStories } from './portraits.ts'

const aliases = {
  'Alenka Artnik': 'Alenka Artnik Burghardt',
  'Maria Bobela': 'Maria Bobela Klovar',
  'Ming (William Joy) Jin': 'Ming Jin',
  'Branko Petrović': 'Branko Petrovic',
}
export const fieldNote = (s) => s.extra || stories[s.id]
export const deepPools = sites.filter((s) => s.indoor).sort((a, b) => b.max - a.max)
export const lineLimit = (s) => Math.floor(s.limit / 5) * 5
export function poolAward(logs, site, white) {
  if (!white || !site.indoor) return 0
  const won = new Set(logs.filter((l) => l.card === 'white' && sites[l.site]?.indoor).map((l) => l.site))
  if (won.has(site.id)) return 0
  return won.size === deepPools.length - 1 ? 1125 : 125
}
// These labels match the regional name in the results. A match does not
// establish that the real competition took place on the game's exact line.
const places = {
  0: 'Long Island, Bahamas',
  3: 'Roatán, Honduras',
  5: 'Kalamata, Greece',
  6: 'Soufrière, Dominica',
  7: 'Kaş, Türkiye',
  8: 'Panglao, Philippines',
  10: 'Camotes, Philippines',
  14: 'Lapu-Lapu, Philippines',
  19: 'Riva del Garda, Italy',
  23: 'Limassol, Cyprus',
  24: 'Sharm el-Sheikh, Egypt',
  25: 'Bonaire',
  44: 'Moalboal, Philippines',
}
export const localResults = (s) =>
  records.filter((r) => r.place === places[s.id]).sort((a, b) => b.date.localeCompare(a.date))
export const nearby = (r) => sites.find((s) => places[s.id] === r.place)
const entries = [
  ...athletes,
  {
    name: 'Jin Wang',
    country: 'CHN',
    disc: 'CWT, CWTB, FIM, CNF',
    note: 'CWT 123 m · CWTB 118 m · SSI profile, 2025',
    source: 'https://www.divessi.com/en/blog/blog/who-to-watch-2025-best-freedivers-in-the-world-10194.html',
    alias: 'Wang Jin Sendoh',
  },
  {
    name: 'Peibo Zheng',
    country: 'CHN',
    disc: 'STA, CWTB',
    note: 'STA 6:16 · AIDA · Greater Bay Area, September 2025',
    source: 'https://www.freedivingranking.com/athlete/PeiboBob-Zheng',
    alias: 'Zheng Peibo Bob',
  },
]
type AthleteProfile = typeof athletes[number] & {
  alias?: string
  idx?: number
  marks: typeof records
  portrait?: ReturnType<typeof portraits.get>
  photoProfile?: ReturnType<typeof photoProfiles.get>
  story?: string[]
  memorial?: typeof memorials[keyof typeof memorials]
  illustratedStory?: boolean
  appearance?: string
}
const indexed = new Map<string, AthleteProfile>(entries.map((p) => [p.name, { ...p, marks: [] }]))
for (const r of [...records].sort((x, y) => y.date.localeCompare(x.date))) {
  const key = aliases[r.name] || r.name
  if (!indexed.has(key))
    indexed.set(key, {
      name: key,
      disc: r.disc,
      country: r.country,
      marks: [],
      source: r.source,
      note: [r.disc + ' ' + r.mark, r.org, r.place, r.date, r.pending ? 'Provisional' : '']
        .filter(Boolean)
        .join(' · '),
    })
  indexed.get(key).marks.push(r)
}
export const profileOf = (name) => indexed.get(aliases[name] || name)
// One row per person, newest matching performance first. An athlete's
// other disciplines must not qualify them for a specific record filter.
export function recordHolders(scope, discipline = '') {
  const grouped = new Map()
  for (const r of [...records].sort((a, b) => b.date.localeCompare(a.date))) {
    if (scope === 'Leaders' ? r.history : r.date < '2025-01-01') continue
    if (discipline && discipline !== r.disc) continue
    const person = profileOf(r.name)
    if (!grouped.has(person)) grouped.set(person, [])
    grouped.get(person).push(r)
  }
  return grouped
}
export const roster = [...indexed.values()]
for (const [idx, p] of roster.entries()) {
  p.idx = idx
  p.portrait = portraits.get(p.name)
  p.story = biographies[p.name]
  p.memorial = memorials[p.name]
  p.photoProfile = photoProfiles.get(p.name)
  p.illustratedStory = illustratedStories.has(p.name)
  p.disc = [...new Set([...p.disc.replaceAll('x50', '×50').split(', '), ...p.marks.map((r) => r.disc)])].join(
    ', ',
  )
  p.appearance = guests.includes(p.name) ? cygnus : null
  if (!p.story && p.appearance)
    p.story = [
      'At the Cygnus C-41 showcase on 19 November 2026, ' +
        p.name +
        ' was one of four divers to leave a handprint on the pool floor in Hainan.',
      cygnus,
    ]
}
export function relatedPeople(s) {
  if (s.id === 48) return guests.map(profileOf)
  const body = fieldNote(s)?.[1] || ''
  return roster.filter((p) => body.includes(p.name))
}
