// Stable public fragments. Display text may change independently of links.
// Personal logs, purchases and competition results never enter the address.
import { gear, slots } from './equipment.ts'
import { events, range } from './engine.ts'
import { isReplayCamera } from './replay-camera.ts'
import { ringRoom, ringSite } from './rings.ts'

// The browser emits hashchange asynchronously on Back. A screen can redraw
// in the meantime (including after a dynamic import), so avoid pushing the
// destination we just asked the browser to restore.
export class GameHistory {
  declare browser: Window
  declare current: string
  declare returning: string
  declare staying: string
  declare parent: string

  constructor(browser) {
    this.browser = browser
    this.current = browser.location.hash
    this.returning = this.staying = null
    this.parent = browser.history.state?.oneBreathParent ?? null
  }
  write(hash, replace = false) {
    if (!hash || hash === this.returning) return
    const { history, location } = this.browser
    this.current = hash
    if (hash === location.hash) return
    try {
      if (replace) history.replaceState(history.state, '', hash)
      else {
        this.parent = location.hash
        history.pushState({ oneBreathParent: location.hash }, '', hash)
      }
    } catch {
      // Keep the destination available to Copy link on read-only file URLs.
    }
  }
  dismiss(target) {
    if (!target || target === this.current || target === this.returning) return
    const { history, location } = this.browser
    const parent = history.state?.oneBreathParent
    const home = target.startsWith('#site-') && (parent === '' || parent === '#home')
    // Only pop a page opened from this destination by the game itself.
    // A direct link must never send the player to an unrelated website.
    if (location.hash !== parent && (parent === target || home)) {
      this.returning = target
      this.current = parent
      history.back()
    } else this.write(target, true)
  }
  // Back with a panel open: the address returns to the page under the panel.
  get steppedBack() {
    const { hash } = this.browser.location
    return hash !== this.current && hash === this.parent
  }
  stay() {
    this.returning = this.staying = this.current
    this.browser.history.forward()
  }
  changed() {
    const { history, location: { hash } } = this.browser
    const from = this.current
    const stayed = this.staying === hash
    this.returning = this.staying = null
    // A link followed inside the game has no state. It came from this page.
    if (!stayed) this.parent = history.state?.oneBreathParent ?? (hash === from || hash === this.parent ? null : from)
    return hash !== from
  }
  get url() {
    const { location } = this.browser
    const base = location.protocol === 'file:' ? 'https://freediver.dev/' : location.href.split('#')[0]
    return base + this.current
  }
}

const sections = {
  records: { '': 'Leading marks', history: 'Record history', athletes: 'Athletes', portraits: 'Portraits' },
  logbook: { '': 'Recent', training: 'Training', bests: 'Personal bests', cups: 'Cups', tour: 'World tour', passport: 'Passport' },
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
  explore: { '': 'Free swim', album: 'Photo album', journal: 'Field journal' },
  shop: {
    '': -2,
    equipped: -1,
    ...Object.fromEntries(slots.map(([name], i) => [i === 2 ? 'masks' : name.toLowerCase().replaceAll(' ', '-'), i])),
  },
}
const singles = ['setup', 'sites', 'settings', 'help', 'arch', 'monofin']
// These panels have their own address, so Back leaves them by itself.
export const panelAddress = (hash: string) =>
  /^#(setup|sites|settings|help|conditions|info|athlete|progress|gear|monofin)\b/.test(hash)
const venues = ['surface', 'float', 'swim', 'broadcast', 'site', 'info', 'preview', 'finish', 'conditions', 'rings']
export function athleteSlug(name) {
  return name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
const fields = ['q', 'discipline', 'federation', 'division', 'group']
export function setupAddress({ site, code, target, system, mode, lighting, assist, race = undefined, headTorch = true, vwtMono = 0 }) {
  const query = new URLSearchParams({ site, code, target, system })
  if (code === 'VWT' && vwtMono === 1) query.set('fin', 'mono')
  if (mode === 'Competition') query.set('mode', mode)
  if (lights[lighting]) query.set('light', lights[lighting])
  if (!events[code].pool && !headTorch) query.set('torch', 'off')
  if (!events[code].pool && assist) query.set('auto', '1')
  if (events[code].pool && ['Club pace', 'Pro pace'].includes(race)) query.set('lane', race)
  return '#setup?' + query
}
// Night was called low light in saves and in older links.
const lights = { Dusk: 'Dusk', 'Low light': 'Night' }
const lightOf = (name: string) => Object.keys(lights).find(key => name && (key === name || lights[key] === name))
function sharedSetup(params, sites) {
  const site = Number(params.get('site'))
  const code = params.get('code')?.toUpperCase()
  const target = Number(params.get('target'))
  if (!params.get('site') || !sites[site] || !Object.hasOwn(events, code)) return null
  if (!!events[code].pool !== !!sites[site].pool) return null
  const [lo, hi, step] = range(code, sites[site].limit)
  if (!Number.isInteger(target) || target < lo || (target - lo) % step) return null
  // A previously valid link should still open the right buoy. Never start
  // a different ascent automatically when its former target is unavailable.
  const changed = target > hi
  if (target > (sites[site].previousLimit ?? hi)) return null
  const light = params.get('light')
  const lane = params.get('lane')
  const fin = params.get('fin')
  if (fin !== null && (code !== 'VWT' || !['bi', 'mono'].includes(fin))) return null
  return {
    page: 'setup',
    ...(changed ? { previousTarget: target } : {}),
    option: {
      site,
      code,
      ...(fin === 'mono' ? { vwtMono: 1 } : {}),
      target: Math.min(target, hi),
      system: params.get('system') === 'CMAS' ? 'CMAS' : 'AIDA',
      mode: params.get('mode') === 'Competition' ? 'Competition' : 'Training',
      lighting: lightOf(light) ?? 'Daylight',
      headTorch: events[code].pool || params.get('torch') !== 'off',
      assist: !events[code].pool && params.get('auto') === '1',
      race: events[code].pool && ['Club pace', 'Pro pace'].includes(lane) ? lane : 'Solo',
    },
  }
}
export function recordAddress(section, filters) {
  const query = new URLSearchParams()
  for (const key of fields) {
    const value = filters[key]?.trim().slice(0, 96)
    if (value) query.set(key, value)
  }
  const suffix = query.toString()
  return address('records', section) + (suffix ? '?' + suffix : '')
}
// iOS 16.4 has no URLSearchParams.size.
const asQuery = (params: URLSearchParams) => String(params) && '?' + params
export function shopAddress(slot, brand, query) {
  const params = new URLSearchParams()
  if (brand) params.set('brand', brand)
  if (query) params.set('q', query)
  return address('shop', slot) + asQuery(params)
}
// Short lines can reach positive lift before the second rhythm starts.
export const paceComparison = (code: string, target: number) =>
  target >= 30 && ['CWT','CWTB','FIM','VWT'].includes(code)
export function address(page, option) {
  if (page === 'surface' && option && typeof option === 'object') {
    const query = new URLSearchParams()
    if (option.code) {
      query.set('code', option.code)
      query.set('target', option.target)
      if (option.code === 'VWT' && option.vwtMono === 1) query.set('fin', 'mono')
      if (option.mode === 'Competition') {
        query.set('mode', option.mode)
        if (option.system === 'CMAS' || option.system === 'AIDA') query.set('system', option.system)
      }
    }
    if (option.firstPerson) query.set('view', 'first')
    if (lights[option.lighting]) query.set('light', lights[option.lighting])
    else if (option.mode === 'Competition' && option.lighting === 'Daylight') query.set('light', 'Daylight')
    return '#surface-' + option.site + asQuery(query)
  }
  if (page === 'swim' && option?.subject != null)
    return '#swim-' + option.site + '?subject=' + option.subject
  if (page === 'ascent' || (page === 'finish' && option?.code)) {
    const { site, code, target, system } = option
    const query = new URLSearchParams({ site, code, target, system })
    if (code === 'VWT' && option.vwtMono === 1) query.set('fin', 'mono')
    if (option.delay) query.set('delay', option.delay)
    if (option.hold) query.set('hold', option.hold)
    if (option.early) query.set('early', option.early)
    if (page === 'ascent' && option.relaxed && paceComparison(code,target)) query.set('pace', 'relaxed')
    if (option.cueAt != null) {
      query.set('at', option.cueAt)
      if (option.paused) query.set('pause', '1')
    }
    if (option.camera) query.set('view', option.camera)
    if (option.graph) query.set('graph', option.graph)
    return '#' + page + '?' + query
  }
  if (page === 'technique') return '#technique/' + option.toLowerCase().replace('×', 'x')
  if (page === 'athlete' || page === 'gear' || page === 'progress') return '#' + page + '/' + option
  if (page === 'home') return '#site-' + option
  if (page === 'first-dive') return '#first-dive' + (option === 'buoy' || option === '2d' ? '/' + option : '')
  if (venues.includes(page)) return '#' + page + '-' + option
  if (singles.includes(page)) return '#' + page
  const key = page === 'log' ? 'logbook' : page
  const group = sections[key]
  if (!group) return ''
  const slug = Object.keys(group).find((x) => group[x] === option)
  return '#' + key + (slug ? '/' + slug : '')
}
// A buoy named with an event but no target means the player's own next goal.
export function withGoal(hash: string, sites, goal: (code: string, site) => number) {
  const found = hash.match(/^#surface-(\d{1,3})\?(.*)$/i), params = new URLSearchParams(found?.[2]), site = sites[found?.[1]]
  const code = params.get('code')?.toUpperCase()
  if (!site || params.has('target') || !Object.hasOwn(events, code) || !!events[code].pool !== !!site.pool) return hash
  params.set('target', String(goal(code, site)))
  return '#surface-' + found[1] + '?' + params
}
export function route(hash, current, sites) {
  if (!hash || hash === '#' || hash === '#home') return { page: 'home' }
  if (hash === '#first-dive' || hash === '#first-dive/buoy' || hash === '#first-dive/2d')
    return { page: 'first-dive', option: hash.split('/')[1] }
  const [base, ...tail] = hash.slice(1).split('?')
  const key = base.toLowerCase()
  if (tail.length) {
    const params = new URLSearchParams(tail.join('?').slice(0, 1000))
    if (key === 'shop' || key.startsWith('shop/')) {
      const target = route('#' + key, current, sites)
      const brand = params.get('brand') || ''
      if (!target || target.option === -1 || (brand && !gear.some(g => g.brand === brand))) return null
      return { ...target, brand, query: (params.get('q') || '').slice(0, 96) }
    }
    if (/^swim-\d{1,3}$/.test(key)) {
      const site = Number(key.slice(5)), subject = params.get('subject')
      // Three animals at every reserve. The Coral garden off Dahab also has a
      // lionfish and two morays that can be looked for.
      if (!sites[site] || !(site === 9 ? /^[0-5]$/ : /^[012]$/).test(subject)) return null
      return { page: 'swim', option: { site, subject: Number(subject) } }
    }
    if (/^surface-\d{1,3}$/.test(key)) {
      const site = Number(key.slice(8))
      const firstPerson = params.get('view') === 'first'
      const light = params.get('light')
      const lighting = light === 'Daylight' ? light : lightOf(light)
      const look = { ...(firstPerson ? { firstPerson } : {}), ...(lighting ? { lighting } : {}) }
      const count = [...params].length
      if (Object.keys(look).length === count && sites[site]) return count ? { page: 'surface', option: { site, ...look } } : null
      params.set('site', String(site))
      const setup = sharedSetup(params, sites)
      if (!setup) return null
      if (setup.previousTarget) return setup
      const { code, target, vwtMono } = setup.option
      // Legacy buoy links leave the local mode and federation alone.
      const meet = setup.option.mode === 'Competition' ? {
        mode: setup.option.mode,
        ...(params.get('system') === setup.option.system && { system: setup.option.system }),
      } : {}
      return { page: 'surface', option: { site, code, target, ...(vwtMono ? { vwtMono } : {}), ...meet, ...look } }
    }
    if (key === 'setup') return sharedSetup(params, sites)
    if (key === 'ascent' || key === 'finish') {
      const setup = sharedSetup(params, sites)
      const plan = setup?.option
      const allowed = key === 'finish' ? ['DYN', 'DYNB', 'DNF', 'STA'] : ['CWT', 'CWTB', 'CNF', 'FIM', 'VWT']
      if (!plan || !allowed.includes(plan.code)) return null
      if (key === 'finish' && ['hold', 'delay', 'early'].some(k => params.has(k))) return null
      const { site, code, target, system, vwtMono } = plan
      const relaxed = params.get('pace')
      if (relaxed !== null && (relaxed !== 'relaxed' || !paceComparison(code,target))) return null
      const delay = Number(params.get('delay'))
      if (!Number.isInteger(delay) || delay < 0 || delay > 7) return null
      const hold = Number(params.get('hold'))
      if (!Number.isInteger(hold) || hold < 0 || hold > 10 || (hold && delay)) return null
      if (setup.previousTarget) return setup
      const early = Number(params.get('early'))
      if (params.has('early') && (!Number.isInteger(early) || early < 4 || early > target - 2 || hold || delay))
        return null
      const at = params.get('at')
      if (at !== null && !/^\d{1,3}(?:\.\d{1,2})?$/.test(at)) return null
      if (params.has('pause') && (at === null || params.get('pause') !== '1')) return null
      const camera = params.get('view')
      if (camera !== null && !isReplayCamera(camera, events[code].style === 'mono' || !!vwtMono)) return null
      const graph = params.get('graph')
      if (graph !== null && (code === 'STA' || !['speed','10s'].includes(graph))) return null
      const option = { site, code, target, system, ...(delay ? { delay } : {}), ...(hold ? { hold } : {}),
        ...(vwtMono ? { vwtMono } : {}),
        ...(relaxed ? { relaxed:true } : {}),
        ...(early ? { early } : {}), ...(at !== null ? { cueAt: Number(at) } : {}),
        ...(params.has('pause') ? { paused: true } : {}),
        ...(graph ? { graph } : {}),
        ...(camera ? { camera } : {}) }
      return { page: key, option }
    }
    if (!/^records(?:\/(history|athletes|portraits))?$/.test(key)) return null
    const filters = Object.fromEntries(
      fields.filter((k) => params.has(k)).map((k) => [k, params.get(k).slice(0, 96)]),
    )
    return { ...route('#' + key, current, sites), filters }
  }
  if (/^athlete\/[a-z0-9][a-z0-9-]{0,100}$/.test(key)) return { page: 'athlete', option: key.slice(8) }
  if (/^progress\/(aida|cmas)-[a-z0-9-]{1,40}-[fm](?:\/[0-9]{4}[a-z0-9-]{1,105})?$/.test(key))
    return { page: 'progress', option: key.slice(9) }
  if (/^gear\/\d{1,2}-\d{1,3}$/.test(key)) return { page: 'gear', option: key.slice(5) }
  if (key.startsWith('technique/')) {
    const code = key.slice(10).toUpperCase().replace('X', '×')
    return Object.hasOwn(events, code) ? { page: 'technique', option: code } : null
  }
  if (singles.includes(key)) return { page: key }
  const venue = /^([a-z]+)(?:-(\d{1,3}))?$/.exec(key)
  if (venue && venues.includes(venue[1])) {
    const rings = venue[1] === 'rings'
    const id = venue[2] === undefined ? rings ? ringSite : current : Number(venue[2])
    if (rings ? ringRoom(sites[id]) : sites[id]) return { page: venue[1], option: id }
    return null
  }
  const [page, slug = '', ...extra] = key.split('/')
  const group = sections[page]
  if (!extra.length && Object.hasOwn(sections, page) && Object.hasOwn(group, slug))
    return { page: page === 'logbook' ? 'log' : page, option: group[slug] }
  return null
}
