// A distant wave-height forecast is not the height at the marker. The
// float and swimmer ride the long waves. The short wind sea rides on top,
// crossing the camera port and the suit without jerking the whole body.
const exposure = { 30: 0.52, 31: 0.73, 70: 1 }
// Calm-day game presets for an offshore line, an exposed reef and a
// sheltered bay. The two protected holes, lakes and pools remain quiet.
// Keep these separate from the multipliers for a measured sea state.
const calm = new Map<number, number>()
for (const id of [6,8,10,13,14,23,26,34,40,42,43,45,46]) calm.set(id, .42)
for (const id of [3,5,7,11,24,25,27,28,29,39,41,44,47,71]) calm.set(id, .24)
for (const id of [9,22]) calm.set(id, .13)
const sets = [
  [0.032, -0.207, 1.43, 0.071],
  [-0.152, -0.389, 2.02, 0.027],
]
const limit = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
type Train = [number, number, number, number]

// Metre-scale waves between the heave of the buoy and the tiny wind ripples.
// The angular frequency follows the deep-water dispersion relation. Supply
// exactly the same coefficients to the camera and both water shaders.
function windTrain(direction: number, length: number, amplitude: number): Train {
  const k = 2 * Math.PI / length
  return [k * Math.sin(direction), -k * Math.cos(direction), Math.sqrt(9.81 * k), amplitude]
}
function spectrum(site) {
  const { weather: w, id } = site
  const near = exposure[id] || 0
  const open = !site.fresh && !site.indoor && !site.pool
  const shelter = near || (site.water === 'blue' ? 0.34 : site.water === 'open' ? 0.89 : 0.63)
  const height = w?.height
  const measured = height != null && open
  const strength = measured ? limit(Math.sqrt(height) * shelter, 0.04, 1.16) : near || calm.get(id) || 0
  const direction = (((w?.bearing ?? 270) - 270) * Math.PI) / 180
  const angle = (((w?.from ?? w?.bearing ?? 270) - 270) * Math.PI) / 180
  const wind = w?.wind
  const breeze = wind == null ? 1 : limit(0.54 + wind * 0.132, 0.48, 1.54)
  let trains = sets
  if (measured) {
    const T = limit(w.period || 5.5, 2.6, 18)
    trains = sets.map(([, , , a], i) => {
      const omega = (2 * Math.PI) / (i ? limit(T * 0.53, 2.1, 5.8) : T)
      const k = (omega * omega) / 9.81
      const rad = angle + (i ? 0.42 : 0)
      return [k * Math.sin(rad), -k * Math.cos(rad), omega, a]
    })
  }
  const cover = (w?.cover ?? 0) / 100
  const rain =
    w?.code >= 51 && w.code !== 77
      ? w.code >= 95
        ? 0.92
        : [55, 63, 65, 81, 82].includes(w.code)
          ? 0.7
          : 0.38
      : 0
  const sea = Math.min(1, strength * breeze)
  const chop = [windTrain(direction + .24, 1.84, .016 * sea),
                windTrain(direction - .42, 1.06, .008 * sea)]
  return { strength, trains, direction, breeze, cover, rain, chop }
}
const cache = new WeakMap()
const baselines = new Map()
export function seaState(site) {
  if (typeof site === 'number') {
    if (!baselines.has(site)) baselines.set(site, spectrum({ id: site }))
    return baselines.get(site)
  }
  if (!cache.has(site)) cache.set(site, spectrum(site))
  return cache.get(site)
}
export function displacement(site, x, z, t) {
  const { strength, trains } = seaState(site)
  if (!strength) return 0
  let h = 0
  for (const [kx, kz, f, a] of trains) h += a * Math.sin(x * kx + z * kz - f * t)
  return h * strength
}

// Invert x = u + q a cos(ku - wt) through second order in the
// dimensionless steepness. At fixed x this narrows the moving crest and
// widens the trough. Remove the mean so the waterline stays at zero.
export function chopHeight(site, x: number, z: number, t: number) {
  const { strength, chop } = seaState(site)
  if (!strength) return 0
  let h = 0
  for (const [kx, kz, f, a] of chop) {
    const s = Math.sin(x*kx + z*kz - t*f)
    const e = 3.6 * a * Math.hypot(kx, kz)
    h += a * (s + e*(s*s-.5) + 1.5*e*e*s*(s*s-1))
  }
  return h
}
// How fast that swell carries the water just below it, along x and z. The
// crests move forward and the troughs move back.
export function current(site, x, z, t) {
  const { strength, trains } = seaState(site), flow = { x: 0, z: 0 }
  for (const [kx, kz, f, a] of trains) {
    const v = strength * a * f * Math.sin(x * kx + z * kz - f * t) / Math.hypot(kx, kz)
    flow.x += v * kx
    flow.z += v * kz
  }
  return flow
}
