// Shared profile for pressure, buoyancy, labels and optics.
interface WaterColumn {
  salt: number
  half?: number
  cloud: number
  width: number
  density: number
}
const columns: Partial<Record<number, WaterColumn>> = {
  // Angelita, Ritter 2019 §4.1.2.1 table 1. One survey profile, not a live reading.
  2: { salt: 31.5, half: 2, cloud: 29.4, width: 2, density: 1.18 },
  35: { salt: 13.4, cloud: 28.1, width: 1.35, density: 0.63 },
  // El Zapote in the same survey. The cloudy horizon starts above the halocline.
  37: { salt: 41.85, half: 5.15, cloud: 35.3, width: 1.2, density: 0.49 },
}
export function waterColumn(id: number) {
  return columns[id] || null
}
export function layerName(site, depth) {
  const layer = waterColumn(site.id)
  if (!layer) return ''
  if (depth >= layer.cloud - 0.44 && depth <= layer.cloud + layer.width + 0.24) return 'H₂S cloud'
  if (Math.abs(depth - layer.salt) < (layer.half ?? 0.94)) return 'Halocline'
  return depth < layer.salt ? 'Fresh water' : 'Salt water'
}

// A temperature gradient need not coincide with a salinity gradient.
// Temperature changes are game estimates relative to the site's surface.
export function thermalBand(site) {
  const { id, water, indoor, pool } = site
  if (indoor || pool) return null
  if (id === 2) return { top: 29.5, bottom: 33.5, change: 1.5, cooling: 0.9 }
  const centre = site.layer ?? waterColumn(id)?.salt ??
    (id === 21 ? 10 : water === 'lake' ? 14 : water === 'med' ? 20 : water === 'cenote' ? 24 : 30)
  const change = site.drop ??
    (id === 21 ? 6 : water === 'lake' ? -8 : water === 'med' ? -7 : water === 'cenote' ? -1 : -3)
  return change ? { top: centre - 2.5, bottom: centre + 2.5, change, cooling: 0 } : null
}
