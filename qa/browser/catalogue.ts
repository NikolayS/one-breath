// Render once when the assets change. This page uses only the original
// game geometry and the same WebGL materials as the interactive viewer.
// ?extra renders the second sheet. ?id=2-37 renders a single tile.
import { OrthographicCamera, Scene, WebGLRenderer, Mesh } from 'three'
import { studioTiles, extraTiles, gear, studioKit, loadout, fresh } from '../../src/equipment.ts'
import { events } from '../../src/engine.ts'
import { Sea } from '../../src/ocean.ts'
import { sites } from '../../src/world.ts'
import { Monofin } from '../../src/monofin.ts'
import { showroom } from '../../src/fin-view.ts'

const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d', { alpha: false })
const renderer = new WebGLRenderer({ antialias: true, alpha: true })
const single = new URLSearchParams(location.search).get('id')
const extra = new URLSearchParams(location.search).has('extra')
const tiles = single ? [single] : extra ? extraTiles : studioTiles
const columns = single ? 1 : extra ? 6 : 4
const size = extra && !single ? 288 : 400
canvas.width = size * columns
canvas.height = size * Math.ceil(tiles.length / columns)
ctx.imageSmoothingQuality = 'high'
for (const [index, id] of tiles.entries()) {
  const item = gear.find(g => g.id === id)
  const view = showroom(studioKit(item), renderer, true)
  const yaw = item.s === 2 ? extra ? -.32 : -.61 : -.255
  const pitch = item.s === 10 ? .72 : item.s === 6 ? .6 : .21
  view.draw(size, size, yaw, pitch, .095, undefined, 2)
  ctx.save()
  ctx.translate((index % columns) * size, Math.floor(index / columns) * size)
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
const save = document.querySelector('a')
save.href = canvas.toDataURL('image/webp', .90)
save.textContent = single ? 'Save ' + single : extra ? 'Save kit-pairs-masks.webp' : 'Save kit-studio-2.webp'
save.download = single ? single + '.webp' : save.textContent.slice(5)

// ?audit compares the two actual fragment shaders, including their
// material caches. On all but the two 4X blades a palette swap must be
// pixel-identical. Run in both directions so a previous print can't leak.
if (new URLSearchParams(location.search).has('audit')) {
  const side = 276, stage = new Scene(), sea = new Sea(new Scene(), sites[31])
  const camera = new OrthographicCamera(-.46, .46, .46, -.46, .01, 10)
  camera.position.set(0, -7, 4)
  sea.update(0, 7, camera)
  renderer.setPixelRatio(1)
  renderer.setSize(side, side, false)
  const out = document.createElement('canvas')
  out.width = out.height = side
  const read = out.getContext('2d', { willReadFrequently: true })
  function pixels() {
    read.clearRect(0, 0, side, side)
    read.drawImage(renderer.domElement, 0, 0)
    const bytes = read.getImageData(0, 0, side, side).data
    if (bytes.filter((c, i) => i % 4 === 3 && c > 128).length < side * side / 6)
      throw Error('Empty fin frame')
    return bytes
  }
  const all = gear.filter(g => g.s === 1)
  let checks = 0
  for (const worn of [false, true]) for (const item of [...all, ...all.slice().reverse()]) {
    const player = fresh()
    player.owned.push(item.id)
    player.equipped[1] = item.id
    const [a, b] = [1, 3].map(color => {
      player.tune = { color }
      const { perks } = loadout(player, events.CWT)
      if (worn) {
        const model = new Monofin(stage, sea, perks)
        model.root.rotation.z = Math.PI
        model.root.position.y = -7 + .36
        model.flex(.35, .45)
        renderer.render(stage, camera)
        const data = pixels()
        model.root.traverse(m => m instanceof Mesh && m.geometry.dispose())
        stage.clear()
        return data
      }
      const view = showroom(perks, renderer, true)
      view.draw(side, side, 0, 0, 0, null, 1)
      const data = pixels()
      view.dispose()
      return data
    })
    const changed = a.reduce((n, c, i) => n + +(Math.abs(c - b[i]) > 2), 0)
    if (['1-7', '1-14'].includes(item.id) ? changed < 100 : changed !== 0)
      throw Error(item.id + (worn ? ' worn' : ' showroom') + ' changed ' + changed + ' color channels')
    checks++
  }
  save.dataset.audit = String(checks)
}
renderer.dispose()
