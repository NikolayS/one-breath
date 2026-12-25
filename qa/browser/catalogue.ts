// Render once when the assets change. This page uses only the original
// game geometry and the same WebGL materials as the interactive viewer.
// Open it with ?id=2-37 for a single tile that lives in src/assets.
import { WebGLRenderer } from 'three'
import { studioTiles, gear } from '../../src/equipment.ts'
import { showroom } from '../../src/fin-view.ts'
import { facePreview } from '../../src/eyewear.ts'

const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d', { alpha: false })
const renderer = new WebGLRenderer({ antialias: true, alpha: true })
const size = canvas.width / 4
const single = new URLSearchParams(location.search).get('id')
const tiles = single ? [single] : studioTiles
if (single) canvas.width = size
canvas.height = size * Math.ceil(tiles.length / 4)
ctx.imageSmoothingQuality = 'high'
for (const [index, id] of tiles.entries()) {
  const item = gear.find(g => g.id === id)
  const view = showroom({
    ...facePreview(item), showFloat: item.s === 10, finModel: item.model,
    buoy: item.id === '10-2' ? 0xff651c : item.color, buoyModel: item.model,
    showPair: item.s === 0, bifinVariant: Number(id.split('-')[1]),
    finVariant: Number(id.split('-')[1]), fin: item.color,
  }, renderer, true)
  const yaw = item.s === 2 ? -.61 : -.255
  const pitch = item.s === 10 ? .72 : item.s === 6 ? .6 : .21
  view.draw(size, size, yaw, pitch, .095, undefined, 2)
  ctx.save()
  ctx.translate((index % 4) * size, Math.floor(index / 4) * size)
  ctx.beginPath()
  ctx.rect(0, 0, size, size)
  ctx.clip()
  const floor = ctx.createRadialGradient(.31*size, .16*size, 0, .43*size, .33*size, .89*size)
  floor.addColorStop(0, '#dfebef')
  floor.addColorStop(.5, '#a5bbc5')
  floor.addColorStop(1, '#526c7c')
  ctx.fillStyle = floor
  ctx.fillRect(0, 0, size, size)
  // Use the projected silhouette for the soft cast shadow.
  ctx.shadowBlur = size * .055
  ctx.shadowColor = '#08233999'
  ctx.shadowOffsetX = .023 * size
  ctx.shadowOffsetY = .032 * size
  ctx.drawImage(renderer.domElement, 0, 0, size, size)
  ctx.restore()
  view.dispose()
}
renderer.dispose()
const save = document.querySelector('a')
save.href = canvas.toDataURL('image/webp', .90)
save.textContent = single ? 'Save ' + single : 'Save kit-studio-2.webp'
