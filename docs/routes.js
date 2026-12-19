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
export function address(page, option) {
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
  const key = hash.slice(1).toLowerCase()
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
