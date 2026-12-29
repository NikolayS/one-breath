import { trainingProfile } from './training.ts'
import { fittedEvent } from './engine.ts'
import { fitting, tuning } from './balance.ts'
import { sites } from './world.ts'
import { catalog } from './gear-catalog.ts'
import { clubGoggles, eyewear, facePreview } from './eyewear.ts'
export const slots: [string, string, string, number, string][] = [
  ['Bifins', 'Training bifins', 'speed', 12, 'CWTB, DYNB and VWT'],
  ['Monofins', 'Club monofin', 'speed', 12, 'CWT, VWT, DYN and speed'],
  ['Masks & goggles', 'Low-volume mask', 'eq', 16, 'EQ bonus in depth events'],
  ['Wetsuits', 'Reef', 'eff', 12, 'All events'],
  ['Computers', 'Basic timer', 'pace', 20, 'All events'],
  ['Lanyards', 'Training lanyard', 'glide', 5, 'Depth events'],
  ['Nose clips', 'Standard clip', 'eff', 6, 'With goggles · Pool bonus'],
  ['Belts', 'Rubber belt', 'eff', 10, 'Depth, pool distance and speed'],
  ['Neck weights', 'Pool collar', 'glide', 10, 'Pool distance and speed'],
  ['Fin bags', 'Long blade sleeve', 'pace', 8, 'All events'],
  ['Buoys', 'Line float', 'pace', 10, 'Depth events'],
  ['Snorkels', 'Open tube', 'pace', 5, 'Surface kit for all events'],
]
export const bonus = {
  speed: 'propulsion',
  eq: 'EQ window',
  eff: 'efficiency',
  pace: 'credit bonus',
  glide: 'less drag',
}
// Fixed rates keep purchases, replays and the offline build deterministic.
// 18 December 2026. Currency units per euro, with TWD quoted per US dollar.
// https://www.ecb.europa.eu/stats/policy_and_exchange_rates/euro_reference_exchange_rates/html/index.en.html
// https://www.cbc.gov.tw/en/lp-700-2.html
const perEuro = {
  USD: 1.0704, EUR: 1, GBP: .83648, CAD: 1.5453, AUD: 1.6548,
  NZD: 1.9989, JPY: 172.87, BRL: 6.0752, TWD: 33.105 * 1.0704,
}
export function creditPrice({ amount, currency }) {
  const usd = amount * perEuro.USD / perEuro[currency]
  return Math.round(usd * 2000 / 1050 / 5) * 5
}

const palette = [0x48e0e0, 0xf7c647, 0xf2704f, 0xebeff6, 0x6896fc, 0x96ff99, 0x94faff, 0xff8257]
function product([id, brand, name, val, model, listing, options = {}]: import('./gear-catalog.ts').ProductRow) {
  const s = Number(id.split('-')[0])
  const [slot, , stat] = slots[s]
  const { color = palette[model], extra = null, spec, note } = options
  const ref = brand === 'One Breath' ? null : {
    source: spec || listing.source, note,
  }
  return {
    id, s, brand, name, slot, stat, val, price: listing ? creditPrice(listing) : 0,
    model, color, extra, ref, listing,
    // Each row of the expedition sheet is a different category.
    art: s < 9 ? s : 3 * (s - 9) + Math.min(model, 2),
  }
}
export const gear = slots.flatMap(([, base], s) => [
  product([s + '-0', 'One Breath', base, 0, 0]),
  ...catalog.filter(([id]) => id.startsWith(s + '-')).map(product),
])
gear.push(product([clubGoggles, 'One Breath', 'Club fluid goggles', 0, 0, null, { color: 0x89cedc }]))

// In each category the bonus follows the price, up to the most it can give.
// `gains` is what an item gave before that. Whoever had it by then keeps it.
export const gains = new Map(gear.map(g => [g.id, g.val]))
for (const [s, [, , , most]] of slots.entries()) {
  const items = gear.filter(g => g.s === s && g.price), prices = items.map(g => g.price), least = Math.max(1, .15 * most)
  const low = Math.min(...prices), high = Math.max(...prices)
  for (const g of items) g.val = Math.round(least + (most - least) * (g.price - low) / (high - low))
}
export const gain = (state: { earlier?: string[] }, g: typeof gear[number]) =>
  state.earlier?.includes(g.id) ? Math.max(g.val, gains.get(g.id)) : g.val
// Owned under the old numbers, and better then than now.
export const keepsGain = (owned: string[] = []) => gear.filter(g => owned.includes(g.id) && gains.get(g.id) > g.val).map(g => g.id)
// Strong gear also asks for the level of a diver who can use it. The best of
// each category comes with level 12, after some twenty good dives.
export const needs = (g: typeof gear[number]) => g.price ? Math.max(1, Math.round(14 * g.val / slots[g.s][3] - 2)) : 1

// Four columns of original WebGL renders. Indices stay independent of shop sorting.
export const studioTiles = [
  '1-0', '1-1', '1-2', '1-3',
  '1-4', '1-5', '1-6', '1-7',
  '1-8', '1-9', '1-10', '1-11',
  '2-0', '2-6', '2-7', clubGoggles,
  '6-0', '6-1', '6-2', '10-2',
  '1-12', '1-13', '1-14', '2-10',
  '6-3', '6-4', '6-5', '6-6',
  '10-3', '10-4', '2-30', '2-31',
  '0-6', '0-25', '0-26', '0-27',
  '0-28', '0-29', '0-30', '0-31',
]
// Fixed slots, independent of display order. A new SKU must be assigned
// a tile explicitly, otherwise it would shift every later product.
export const extraTiles = [
  '0-0', '0-1', '0-2', '0-3', '0-4', '0-5',
  '0-7', '0-8', '0-9', '0-10', '0-11', '0-12',
  '0-13', '0-14', '0-15', '0-16', '0-17', '0-18',
  '0-19', '0-20', '0-21', '0-22', '0-23', '0-24',
  '0-32', '0-33', '0-34', '0-35', '0-36', '0-37',
  '0-38', '0-39', '0-40', '0-41', '0-42', '0-43',
  '2-1', '2-2', '2-3', '2-4', '2-5', '2-8',
  '2-9', '2-11', '2-12', '2-13', '2-14', '2-15',
  '2-16', '2-17', '2-18', '2-19', '2-20', '2-21',
  '2-22', '2-23', '2-24', '2-25', '2-26', '2-27',
  '2-28', '2-32', '2-33', '2-34', '2-35', '2-36',
]
// A model number is reused across makes. Only the slot and catalogue ID
// together identify a blade. Keep these fields together in films and saves.
export function bladeKit(item: typeof gear[number]) {
  const id = Number(item.id.split('-')[1])
  return { fin: item.color, finModel: item.model,
    finVariant: item.s === 1 ? id : null, bifinVariant: item.s === 0 ? id : null }
}
const buoyColor = item => [0xff5527, 0xffdf12, 0xff651c][item.model] ?? item.color
export function studioKit(item: typeof gear[number]) {
  if (item.s < 2) return { ...bladeKit(item), showPair: item.s === 0 }
  if (item.s === 10) return { buoy: buoyColor(item), buoyModel: item.model, showFloat: true }
  return facePreview(item)
}
export function applies(s, ev) {
  return [
    ev.style === 'bi',
    ev.style === 'mono',
    !ev.pool,
    true,
    true,
    !ev.pool,
    ev.pool,
    ev.style !== 'static',
    ev.pool && ev.style !== 'static',
    true,
    !ev.pool,
    true,
  ][s]
}
export function extendKit(state) {
  if (!state.owned.includes(clubGoggles)) state.owned.push(clubGoggles)
  for (let i = 0; i < slots.length; i++) {
    const id = i + '-0'
    if (!state.owned.includes(id)) state.owned.push(id)
    if (!gear.find((g) => g.id === state.equipped[i] && g.s === i && state.owned.includes(g.id)))
      state.equipped[i] = id
  }
  return state
}
export function loadout(state, ev, site: Partial<typeof sites[number]> = sites[state.site] || sites[0]) {
  const set = slots.map(
    (_, i) =>
      gear.find((g) => g.s === i && g.id === state.equipped[i] && state.owned.includes(g.id)) ||
      gear.find((g) => g.s === i),
  )
  const tune = tuning(state.tune)
  ev = fittedEvent(ev, tune)
  const fit = fitting(tune, ev, site)
  const perks: import('./engine.ts').Kit = {
    ...fit,
    ...(ev.finReturn && ev.style === 'mono' ? { vwtMono: 1 } : {}),
    eff: Math.min(0.1, state.completed.length * 0.01),
    suitModel: set[3].model,
    ...bladeKit(set[+(ev.style === 'mono')]),
    buoy: buoyColor(set[10]),
    buoyModel: set[10].model,
    snorkelColor: set[11].price ? set[11].color : 0x42dfd3,
    snorkelModel: set[11].model,
    suit: set[3].color,
    watch: set[4].price ? set[4].color : 0xffc435,
    ...eyewear(set[2], set[6], ev.pool),
    strap: set[5].color,
    collar: fit.neckKg ? (set[8].price ? set[8].color : 0x26333c) : null,
    belt: set[7].price ? set[7].color : 0x070d12,
  }
  for (const g of set) {
    if (!applies(g.s, ev) || (g.s === 7 && !fit.beltKg) || (g.s === 8 && !fit.neckKg)) continue
    for (const perk of [{ stat: g.stat, val: gain(state, g) }, g.extra]) if (perk) perks[perk.stat] = (perks[perk.stat] || 0) + perk.val / 100
  }
  if (tune.color) {
    const c = [0, 0x52f5e7, 0xff774a, 0xf6da56, 0xa8a6ff, 0xfefefe][tune.color]
    if (c) perks.suit = perks.fin = perks.mask = perks.livery = c
  }
  const blade = ev.style === 'bi' || ev.style === 'mono'
  if (!blade) perks.bifinVariant = null
  perks.flex = blade ? tune.flex || 0 : 0
  if (perks.flex) {
    perks.speed = (perks.speed || 0) + 0.052 * perks.flex
    perks.eff -= 0.042 * perks.flex
  }
  return { set, perks }
}
export type PlayerState = ReturnType<typeof defaults> & {
  race?: string
  alarm?: number
  paceMarker?: boolean
  rateChosen?: boolean
  soundChosen?: boolean
  recovery?: ReturnType<typeof import('./recovery.ts').afterDive>
  surveys?: Record<string, { stars: number, when: number, depth: number, paid?: number }>
  sightings?: Record<string, { when: number, depth: number, distance: number }>
  surveyDay?: number
  // Counts changes of gear and tuning. An older version leaves it as it was.
  rev?: number
  // When gear was bought, and when gear went back because another tab had
  // already spent the credits. See settle() in tabs.ts.
  bought?: Record<string, number>
  refused?: Record<string, number>
  // What gear cost when it was bought. Prices may change between versions.
  spent?: Record<string, number>
  archVisited?: boolean
  tune?: Partial<ReturnType<typeof tuning>>
  podium?: Record<string, number>
  // When a backup was last restored here. Other tabs then follow it.
  restored?: number
}
export function fresh(): PlayerState {
  return defaults()
}
function defaults() {
  const kit = slots.map((_, i) => i + '-0')
  return {
    credits: 1250,
    owned: [...kit, clubGoggles],
    // Gear bought before the bonus followed the price. See gain().
    earlier: [] as string[],
    equipped: kit,
    site: 0,
    code: 'CWTB',
    target: 10,
    training: trainingProfile(),
    mode: 'Training',
    system: 'AIDA',
    tour: -1,
    completed: [],
    // Set by the first white card, or by skipping the first-dive tips.
    guided: false,
    logs: [],
    sound: true,
    audioMix: {},
    rate: 1,
    quality: 'Auto',
    showFPS: false,
    assist: false,
    lighting: 'Daylight',
    headTorch: true,
    contrast: false,
    view: 0,
    motion: true,
  }
}
const byId = new Map(gear.map(g => [g.id, g]))
export const noted = (state: Pick<PlayerState, 'spent'>, id: string) => {
  const spent = state.spent?.[id]
  return Number.isFinite(spent) && spent >= 0 ? spent : undefined
}
export const cost = (state: Pick<PlayerState, 'spent'>, id: string) => noted(state, id) ?? byId.get(id)?.price ?? 0
// Note today's price for gear from before prices were noted, so that a later
// change of the price doesn't change the balance.
export function noteSpent(state: PlayerState) {
  state.spent = Object.fromEntries(state.owned.filter(id => cost(state, id)).map(id => [id, cost(state, id)]))
  return state
}
export function buy(state, id) {
  const g = gear.find((x) => x.id === id)
  if (!g) return false
  if (!state.owned.includes(id)) {
    if (state.credits < g.price) return false
    state.credits -= g.price
    state.owned.push(id)
    // Later than a refusal of the same item, or it would go back again.
    state.bought = { ...state.bought, [id]: Math.max(Date.now(), (state.refused?.[id] || 0) + 1) }
    state.spent = { ...state.spent, [id]: g.price }
  }
  state.equipped[g.s] = id
  return true
}
