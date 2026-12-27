import { elevation } from './assets/san-diego-dem.ts'
import { clamp, mix } from './engine.ts'

// These indices follow the original NOAA export. The compact subset is
// only decoded the first time a La Jolla scene or profile is displayed.
const width = 340,
  height = 220,
  left = 80,
  top = 90
const dx = 9.36,
  dy = 11.09
let grid
function sample(x, y) {
  if (!grid) grid = Uint8Array.from(atob(elevation), (c) => c.charCodeAt(0))
  const code = grid[(y - top) * width + (x - left)]
  return code < 128 ? code * 0.25 : code - 96
}
function depth(x, y) {
  x = clamp(x, left, left + width - 1.001)
  y = clamp(y, top, top + height - 1.001)
  const i = Math.floor(x),
    j = Math.floor(y)
  return mix(
    mix(sample(i, j), sample(i + 1, j), x - i),
    mix(sample(i, j + 1), sample(i + 1, j + 1), x - i),
    y - j,
  )
}
const stations = {}
export function lineStation(id, target) {
  if (![30, 31, 70].includes(id)) return null
  const key = id * 1000 + target
  if (stations[key]) return stations[key]
  // Simulated locations. At the Shores the line moves out from the shelf
  // toward the canyon as target depth increases. No vertical exaggeration.
  let x = id === 30 ? 204 : 110,
    y = id === 30 ? 206 : 253
  if (id === 31) {
    y = 191
    const floor = clamp(target, 10, 65) + 3
    x = 345
    while (x > 296 && depth(x, y) < floor) x--
    const near = depth(x, y),
      far = depth(x + 1, y)
    x += clamp((near - floor) / (near - far || 1))
  }
  const yaw = id === 30 ? 0 : id === 31 ? Math.PI / 2 : 0.89
  return (stations[key] = { x, y, bottom: depth(x, y), cos: Math.cos(yaw), sin: Math.sin(yaw) })
}
// World -Z points inland and +X is right looking ashore. At the Shores
// the diver faces east, so that right-hand axis points south. At the Cove
// the diver faces south and +X points west. Raster indices grow east/south.
export function coastalDepth(id, target, x, z) {
  const line = lineStation(id, target)
  if (!line) return target + 2
  return depth(line.x - (x * line.cos + z * line.sin) / dx, line.y + (x * line.sin - z * line.cos) / dy)
}

// Approximate east-facing sight lines from the simulated Shores station.
// The first NOAA benchmark is near the head, the second at the approach.
// See https://tidesandcurrents.noaa.gov/benchmarks/9410230.html
const shoresViews = new Map()
export function shoresView(target) {
  if (shoresViews.has(target)) return shoresViews.get(target)
  const station = lineStation(31, target)
  const lon = -117.295 + (station.x + 0.5) / 10000
  const lat = 32.876 - (station.y + 0.5) / 10000
  const tipX = (-117.25714 - lon) * dx * 10000
  const tipN = (32.86689 - lat) * dy * 10000
  const axis = Math.atan2((32.86617 - 32.86689) * dy, (-117.25375 + 117.25714) * dx)
  const pier = 1084 * 0.3048
  const end = Math.atan2(-tipN, tipX)
  const base = Math.atan2(-tipN - pier * Math.sin(axis), tipX + pier * Math.cos(axis))
  // This grid is clipped at land. Locate the first near-zero cell, then
  // carry the same offset into the panorama, mirror and night lighting.
  let shore = 0
  while (shore < 790 && coastalDepth(31, target, 0, -shore) > 0.35) shore++
  // Both ends on the scene's axes, east along -Z and south along +X.
  const line = [-tipN, -tipX, -tipN - pier * Math.sin(axis), -tipX - pier * Math.cos(axis)] as const
  const view = {end, base, shore, range: Math.hypot(tipN, tipX), line}
  shoresViews.set(target, view)
  return view
}

// Frame both landmarks on a wide screen. In portrait keep the whole
// pier visible at every line station, including the closest one.
export function shoresAngle(target: number, wide: boolean, aspect = 16 / 9) {
  const { base, end } = shoresView(target)
  if (!wide) return -base + .115
  // The 36° vertical ready view sees 30° to either side at 16:9.
  // Leave the head of the pier just inside the left edge and the
  // lookout on the right. Narrower frames follow the pier.
  const half = Math.atan(Math.tan(Math.PI / 10) * aspect)
  return -end - Math.min(.503, half - .020)
}

export function depthPanel(id, target) {
  const info = lineStation(id, target)
  if (!info) return ''
  return (
    '<section class="seafloor"><div class="spread"><h3>La Jolla seafloor</h3><small>NOAA · NAVD 88</small></div>' +
    '<canvas width="680" height="522" aria-label="Shaded depth map of La Jolla and the game line"></canvas>' +
    '<div class="scaleKey"><span>Shore</span><i></i><span>100 m+</span></div>' +
    '<p class="mapReadout"></p><small>Simulated line over the <a target="_blank" rel="noreferrer" href="https://www.ncei.noaa.gov/access/metadata/landing-page/bin/iso?id=gov.noaa.ngdc.mgg.dem%3A3542">2012 NOAA elevation model</a>. For gameplay only.</small></section>'
  )
}
const palette = [
  [0, 90, 201, 184],
  [5, 50, 173, 176],
  [15, 18, 121, 152],
  [30, 8, 73, 116],
  [65, 8, 44, 81],
  [110, 6, 22, 48],
]
let relief
function shading() {
  if (relief) return relief
  const canvas = document.createElement('canvas')
  const w = (canvas.width = 680),
    h = (canvas.height = 522)
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(w, h)
  for (let y = 0, k = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = left + (x * width) / w,
        v = top + (y * height) / h
      const d = depth(u, v)
      const light = clamp(1 + 0.068 * (d - depth(u - 1, v - 1)), 0.56, 1.38)
      const band = d > 1 && Math.floor(d / 10) !== Math.floor(depth(u + 0.5, v + 0.48) / 10)
      let i = 1
      while (i < palette.length - 1 && palette[i][0] < d) i++
      const a = palette[i - 1],
        b = palette[i]
      const t = clamp((d - a[0]) / (b[0] - a[0]))
      for (let j = 1; j <= 3; j++)
        img.data[k++] = d <= 0.1 ? [0, 91, 98, 92][j] : mix(a[j], b[j], t) * light + (band ? 24 : 0)
      img.data[k++] = 255
    }
  ctx.putImageData(img, 0, 0)
  return (relief = canvas)
}
export function drawMap(panel, id, target) {
  if (!panel) return
  const line = lineStation(id, target)
  const c = panel.querySelector('canvas')
  const g = c.getContext('2d')
  g.drawImage(shading(), 0, 0)
  g.lineWidth = 5
  g.strokeStyle = '#002536c0'
  g.lineJoin = 'round'
  const caption = (text, x, y, color = '#fff') => {
    g.font = 'bold 23px Manrope, sans-serif'
    g.strokeText(text, x, y)
    g.fillStyle = color
    g.fillText(text, x, y)
  }
  caption('La Jolla Canyon', 92, 130, '#a9d8ed')
  caption('Shores', 559, 186)
  caption('Cove', 262, 409)
  caption('Casa Beach', 117, 460)
  caption('↑ N', 597, 52)
  const ruler = (500 * c.width) / (width * dx)
  g.save()
  g.beginPath()
  g.moveTo(30, 34)
  g.lineTo(30, 49)
  g.lineTo(30 + ruler, 49)
  g.lineTo(30 + ruler, 34)
  g.lineWidth = 8
  g.stroke()
  g.lineWidth = 4
  g.strokeStyle = '#fff'
  g.stroke()
  g.restore()
  caption('500 m', 43 + ruler, 52)
  const x = ((line.x - left) * c.width) / width,
    y = ((line.y - top) * c.height) / height
  g.beginPath()
  g.arc(x, y, 11, 0, 2 * Math.PI)
  g.stroke()
  g.fillStyle = '#ffd780'
  g.fill()
  caption(target + ' m', x + 17, y + 6, '#ffd780')
  panel.querySelector('.mapReadout').textContent =
    'Game line ' + target + ' m  ·  Model floor ≈ ' + Math.round(line.bottom) + ' m'
}
