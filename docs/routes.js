// Stable public fragments. Display text may change independently of links.
// Personal logs, purchases and competition results never enter the address.
import { slots } from './equipment.js'
const sections = {
  records: { '': 'Leading marks', history: 'Record history', athletes: 'Athletes' },
  logbook: { '': 'Recent', bests: 'Personal bests', cups: 'Cups', tour: 'World tour', passport: 'Passport' },
  guide: {
    '': 'Play',
    disciplines: 'Disciplines',
    competition: 'Competition',
    sites: 'Dive sites',
    pools: 'Deep pools',
    brands: 'Brands',
    communities: 'Communities',
    interval: 'Surface interval',
    sources: 'Sources',
  },
  explore: { '': 'Free swim', album: 'Photo album' },
  shop: {
    '': -2,
    equipped: -1,
    ...Object.fromEntries(slots.map(([name], i) => [name.toLowerCase().replaceAll(' ', '-'), i])),
  },
}
const singles = ['setup', 'sites', 'settings', 'help', 'arch', 'monofin']
const venues = ['surface', 'float', 'swim', 'broadcast', 'site', 'info', 'preview', 'conditions']
export function athleteSlug(name) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
const fields = ['q', 'discipline', 'federation', 'division', 'group']
export function recordAddress(section, filters) {
  const query = new URLSearchParams()
  for (const key of fields) {
    const value = filters[key]?.trim().slice(0, 96)
    if (value) query.set(key, value)
  }
  const suffix = query.toString()
  return address('records', section) + (suffix ? '?' + suffix : '')
}
export function address(page, option) {
  if (page === 'athlete' || page === 'gear') return '#' + page + '/' + option
  if (page === 'home') return '#site-' + option
  if (venues.includes(page)) return '#' + page + '-' + option
  if (singles.includes(page)) return '#' + page
  const key = page === 'log' ? 'logbook' : page
  const group = sections[key]
  if (!group) return ''
  const slug = Object.keys(group).find((x) => group[x] === option)
  return '#' + key + (slug ? '/' + slug : '')
}
export function route(hash, current, sites) {
  if (!hash || hash === '#' || hash === '#home') return { page: 'home' }
  const [base, ...tail] = hash.slice(1).split('?')
  const key = base.toLowerCase()
  if (tail.length) {
    if (!/^records(?:\/(history|athletes))?$/.test(key)) return null
    const params = new URLSearchParams(tail.join('?').slice(0, 1000))
    const filters = Object.fromEntries(
      fields.filter((k) => params.has(k)).map((k) => [k, params.get(k).slice(0, 96)]),
    )
    return { ...route('#' + key, current, sites), filters }
  }
  if (/^athlete\/[a-z0-9][a-z0-9-]{0,100}$/.test(key)) return { page: 'athlete', option: key.slice(8) }
  if (/^gear\/\d{1,2}-\d{1,3}$/.test(key)) return { page: 'gear', option: key.slice(5) }
  if (singles.includes(key)) return { page: key }
  const venue = /^([a-z]+)(?:-(\d{1,3}))?$/.exec(key)
  if (venue && venues.includes(venue[1])) {
    const id = venue[2] === undefined ? current : Number(venue[2])
    if (sites[id]) return { page: venue[1], option: id }
    return null
  }
  const [page, slug = '', ...extra] = key.split('/')
  const group = sections[page]
  if (!extra.length && Object.hasOwn(sections, page) && Object.hasOwn(group, slug))
    return { page: page === 'logbook' ? 'log' : page, option: group[slug] }
  return null
}
