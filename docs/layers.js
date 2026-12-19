// Shared profile for pressure, buoyancy, labels and optics.
const columns = {
  2: { salt: 28.7, cloud: 27.4, width: 2.16, density: 1.18 },
  35: { salt: 13.4, cloud: 28.1, width: 1.35, density: 0.63 },
  37: { salt: 35.8, cloud: 36.9, width: 1.76, density: 0.49 },
}
export function waterColumn(id) {
  return columns[id] || null
}
export function layerName(site, depth) {
  const layer = waterColumn(site.id)
  if (!layer) return ''
  if (depth >= layer.cloud - 0.44 && depth <= layer.cloud + layer.width + 0.24) return 'H₂S cloud'
  if (Math.abs(depth - layer.salt) < 0.94) return 'Halocline'
  return depth < layer.salt ? 'Fresh water' : 'Salt water'
}
