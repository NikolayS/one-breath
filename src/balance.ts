// Fictional fitting for the game's single avatar. The presets preserve the
// previous neutral depth and lane pace. No player measurements are used.
export const stock = Object.freeze({
  suitMm: 3, freshKg: 1, saltKg: 3,
  poolMm: 1.5, poolBeltKg: 0, neckKg: 3.75,
  flex: 0, color: 0, vwtMono: 0,
})
export const thickness = [1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 7]
export const weights = Array.from({ length: 21 }, (_, i) => i / 4)
const valid = (v: unknown, choices: number[], fallback: number) => typeof v === "number" && choices.includes(v) ? v : fallback

export function tuning(saved: Partial<Record<keyof typeof stock | 'neoprene' | 'trim' | 'flex' | 'color', unknown>> = {}) {
  // The old sliders were shared across venues. Preserve their direction
  // and translate to the closest increments in the new controls.
  const suit = valid(saved?.neoprene, [-1, 1], 0)
  const offset = 0.5 * valid(saved?.trim, [-1, 1], 0)
  return {
    suitMm: valid(saved?.suitMm, thickness, stock.suitMm + suit),
    freshKg: valid(saved?.freshKg, weights, stock.freshKg + offset),
    saltKg: valid(saved?.saltKg, weights, stock.saltKg + offset),
    poolMm: valid(saved?.poolMm, thickness, stock.poolMm + suit * 0.5),
    poolBeltKg: valid(saved?.poolBeltKg, weights, stock.poolBeltKg),
    neckKg: valid(saved?.neckKg, weights, stock.neckKg),
    flex: valid(saved?.flex, [-1, 1], 0),
    color: valid(saved?.color, [1, 2, 3, 4, 5], 0),
    vwtMono: valid(saved?.vwtMono, [1], stock.vwtMono),
  }
}

export function fitKeys(event, site) {
  if (event.style === 'static') return ['poolMm']
  if (event.pool) return ['poolMm', 'poolBeltKg', 'neckKg']
  return ['suitMm', site.fresh ? 'freshKg' : 'saltKg']
}

export function fitting(tune, event, site) {
  const [suit, belt, neck] = fitKeys(event, site)
  return {
    suitMm: tune[suit],
    beltKg: tune[belt] ?? 0,
    neckKg: tune[neck] ?? 0,
    neoprene: tune[suit] - stock[suit],
    trim: !event.pool ? (tune[belt] - stock[belt]) * 2 : 0,
  }
}

// All VWT films from before the fin selector used bifins.
export const returnBlade = (kit?: { vwtMono?: number }) => kit?.vwtMono === 1 ? 'Monofin' : 'Bifins'

export function kitLabel(kit, event) {
  const suit = kit.suitMm + ' mm'
  if (event.style === 'static') return suit + ' · No weights'
  const fins = event.finReturn ? returnBlade(kit) + ' · ' : ''
  return fins + suit + ' · ' + kit.beltKg + ' kg belt' + (event.pool ? ' · ' + kit.neckKg + ' kg neck' : '')
}

// Model the game swimmer holding a lane depth. The displaced lead offsets
// about a tenth of its dry mass. Belt and collar have opposite lever arms.
// Correcting a pitching moment or vertical drift costs pace and reserve.
export const laneDepth = 1.35
export const submergedKg = 0.91
export function laneBalance(kit, style, force) {
  const fins = style === 'mono' ? -0.08 : style === 'bare' ? 0.14 : 0
  const moment = 0.53 * (kit.neckKg - stock.neckKg) - 0.15 * kit.beltKg -
    0.1 * (kit.suitMm - stock.poolMm) + fins
  const pitch = 0.285 * Math.tanh(moment / 1.95)
  const offset = 0.37 * Math.tanh(force / 31)
  const penalty = 3.4 * pitch ** 2 + 1.6 * offset ** 2
  return { pitch, offset, penalty }
}

export function pitchLabel(angle) {
  const degrees = Math.round(Math.abs(angle) * 180 / Math.PI)
  return degrees < 1 ? 'Level' : degrees + '° ' + (angle > 0 ? 'head down' : 'legs down')
}
