// Shared profile for pressure, buoyancy, labels and optics.
interface WaterColumn {
  salt: number
  half?: number
  cloud: number
  width: number
  density: number
  // Share of the green daylight above the cloud that leaves its base.
  passes: number
}
const columns: Partial<Record<number, WaterColumn>> = {
  // Angelita, Ritter 2019 §4.1.2.1 table 1. One survey profile, not a live reading.
  // Divers find no daylight and almost no visibility in this cloud, and only
  // a faint brown glow above them once they are through:
  // https://bluelife.com/dive-site-talk-cenote-angelita/
  // https://advanceddivermagazine.com/articles/angelita/angelita.html
  // Neither gives a reading. The density and the share of light are estimates.
  2: { salt: 31.5, half: 2, cloud: 29.4, width: 2, density: 1.9, passes: .0008 },
  // El Pit. A dive center puts the halocline at 14 to 16 m and the sulfide
  // around 30 m. A local guide gives 15 m. The width and density of the cloud
  // are estimates. https://bluelife.com/dive-site-talk-cenote-the-pit/
  // https://rigothecenoteguide.com/cenote-el-pit
  35: { salt: 15, half: 1, cloud: 28.1, width: 1.35, density: 0.63, passes: .06 },
  // El Zapote in the same survey. The cloudy horizon starts above the halocline.
  37: { salt: 41.85, half: 5.15, cloud: 35.3, width: 1.2, density: 0.49, passes: .12 },
}
export function waterColumn(id: number) {
  return columns[id] || null
}

// Column of suspended sulfur between the top of a cloud and some metres
// below it. The faces are soft: 1.3 m above the dense water and 1 m below.
function gathered(x: number, wide: number) {
  const y = Math.min(wide, x = Math.max(0, x)), q = y / wide
  return x - y + y * q * q * (1 - .5 * q)
}
export function suspended({ cloud, width }: WaterColumn, depth: number) {
  return gathered(depth - cloud + .2, 1.3) - gathered(depth - cloud - width + .3, 1)
}
// The game paints display values. This is the exponent of the whole layer.
export const cloudLoss = (layer: WaterColumn) => -Math.log(layer.passes) / 2.2
// Daylight left at a depth, as a factor on the green display value. The
// shaders repeat this curve in cloudLight. Light scattered back by the
// dense water keeps the first half metre bright.
export function daylightLeft(layer: WaterColumn, depth: number) {
  const q = suspended(layer, depth) / (layer.width - .25)
  return Math.exp(-cloudLoss(layer) * q * q * 1.5 / (q + .5) - .05 * Math.max(0, depth - layer.cloud - layer.width))
}
export function layerName(site, depth) {
  const layer = waterColumn(site.id)
  if (!layer) return ''
  if (depth >= layer.cloud - 0.44 && depth <= layer.cloud + layer.width + 0.24) return 'H₂S cloud'
  if (Math.abs(depth - layer.salt) < (layer.half ?? 0.94)) return 'Halocline'
  return depth < layer.salt ? 'Fresh water' : 'Salt water'
}

// A lake that mixes in its cold season keeps that temperature below the warm
// layer. The surface of Taupō ranges from 22 to 11 °C and the lake turns over
// once a year: https://wldb.ilec.or.jp/Display/html/3398
// Garda is near 8 °C at 100 m (https://it.wikipedia.org/wiki/Lago_di_Garda).
// Apoyo stays between 27 and 30 °C (https://es.wikipedia.org/wiki/Laguna_de_Apoyo).
// Barracuda Lake is warmer below. The depths of these layers are estimates.
const lakes: Partial<Record<number, number>> = { 12: -1, 19: -8, 20: -4, 21: 6 }
// A temperature gradient need not coincide with a salinity gradient.
// Temperature changes are game estimates relative to the site's surface.
export function thermalBand(site) {
  const { id, water, indoor, pool } = site
  if (indoor || pool) return null
  // The sea keeps cooling with depth. Mixed fresh water does not.
  const deep = water === 'lake' || water === 'cenote' ? 0 : .048
  if (id === 2) return { top: 29.5, bottom: 33.5, change: 1.5, cooling: 0.9, deep }
  const centre = site.layer ?? waterColumn(id)?.salt ??
    (id === 21 ? 10 : water === 'lake' ? 14 : water === 'med' ? 20 : water === 'cenote' ? 24 : 30)
  const change = site.drop ?? lakes[id] ?? (water === 'med' ? -7 : water === 'cenote' ? -1 : -3)
  return change ? { top: centre - 2.5, bottom: centre + 2.5, change, cooling: 0, deep } : null
}

// Two properties of water that a single "visibility" would mix up. Haze hides
// an object across a distance. Daylight comes down from above, and it reaches
// further than the eye can see, because light that is scattered forward still
// arrives. Around 1.7 / Secchi depth is lost per metre, against 3.9 / visual
// range for the contrast of an object. No light readings from these lines turned
// up. The rate follows from the listed visibility and is a game estimate.
//
// A rock opening adds a third one. However clear the water, a diver far below
// a narrow hole receives only the part of the sky that fits through it.
// Radius of the opening and depth of its narrowest part, in metres as built
// in the scene, and the share returned by pale walls or by a side passage.
interface Opening { radius: number, neck: number, bounce: number }
export const openings: Partial<Record<number, Opening>> = {
  0: { radius: 14.8, neck: 10, bounce: .16 },
  1: { radius: 22, neck: 3, bounce: .4 },
  33: { radius: 5.9, neck: 1, bounce: .12 },
  // The site notes describe a small opening above a much wider shaft. The
  // water is so clear that on sunny days the rays reach the bottom.
  35: { radius: 6, neck: 2, bounce: .04 },
  // A shaft that opens at 28 m into a wide cavern. The bells hang in the dark:
  // https://bg.copernicus.org/articles/16/2285/2019/
  37: { radius: 6.2, neck: 4, bounce: .11 },
  38: { radius: 5.9, neck: 1, bounce: .08 },
  42: { radius: 150, neck: 12, bounce: .05 },
}
// A chamber under a roof with a small hole in it.
export const roofed = ({ id }: { id?: number }) => (openings[id]?.radius ?? Infinity) < 10
// Share of the light of an open sky. Refraction folds the whole sky into a
// cone 48.6 degrees around the vertical, so a wide opening costs nothing.
export function skyShare(id: number, depth: number) {
  const hole = openings[id]
  if (!hole) return 1
  const below = Math.max(0, depth - hole.neck) / hole.radius
  const seen = 1.778 / (1 + below * below)
  // The smaller of the two with a soft corner, and exactly one at the top.
  const share = (1.1779 / (1 + seen ** -3)) ** (1 / 3)
  return share + (1 - share) * hole.bounce
}
// The game paints display values. fade carries the look of the first forty
// metres and levels out at 23%, as every material expects. gloom takes over
// from there. An eye or a camera adapts to part of the loss.
export function daylight(site: { id: number, vis: number, pool?: unknown, indoor?: unknown }, depth: number) {
  const down = Math.max(0, depth - 4)
  const fade = 1 - Math.exp(-down * (site.indoor ? .012 : dimming(site)))
  if (site.pool || site.indoor || tuned(site)) return { fade, gloom: 0 }
  const deep = Math.min(1, Math.exp(-down * (.77 - (openings[site.id] ? .1 : .27) * clarity(site)) / site.vis) / (1 - .77 * fade)) ** .4
  return { fade, gloom: 1 - deep * skyShare(site.id, depth) ** shade }
}
// First depth on the line where less than this share of the light near the
// surface is left. Infinity if it never gets that dark.
export function dimDepth(site, share: number) {
  for (let depth = 4; depth < site.max; depth += .5) {
    const { fade, gloom } = daylight(site, depth)
    if ((1 - .77 * fade) * (1 - gloom) < share) return depth
  }
  return Infinity
}
// Display value of a shaded place, with part of the loss taken up by the eye.
// The shaders use the same exponent for rock below an opening.
export const shade = .8 / 2.2
// Loss of display value per metre. In the clearest ocean blue light fades by
// 0.0176 per metre at 460 nm and green by 0.0568 at 540 nm: Smith and Baker
// (1981), table I, https://doi.org/10.1364/AO.20.000177. Stambler (2005) finds
// 0.054 for all visible light down to 100 m in the Gulf of Aqaba. Jerlov's
// types step up from there about as the square of what the visibility loses.
// Particles and plankton shorten the way down faster, and murky water keeps
// the rate that was matched to it. So does a chamber under a roof.
export const particles = (site: { id: number, vis: number }) => tuned(site) ? 1 : Math.max(1, 35 / site.vis)
export function clarity(site: { id: number, vis: number }) {
  const share = tuned(site) || roofed(site) ? 0 : Math.min(1, Math.max(0, (site.vis - 15) / 13))
  return share * share * (3 - 2 * share)
}
export const dimming = (site: { id: number, vis: number }) => {
  const clear = clarity(site)
  return .031 * particles(site) * (1 - clear) + .0176 / 2.2 * (40 / site.vis) ** 2 * clear
}
// Angelita and the California coast have their own light, matched to surveys,
// photographs and the camera at the pier.
export const tuned = ({ id }: { id: number }) => [2, 30, 31, 39, 70].includes(id)
