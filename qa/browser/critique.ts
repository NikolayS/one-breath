import { DefaultLoadingManager, OrthographicCamera, Vector3 } from 'three'
import { Dive, events, range } from '../../src/engine.ts'
import { sites } from '../../src/world.ts'
import { DiveScene } from '../../src/scene.ts'
import { ArchSwim, ArchView } from '../../src/arch-swim.ts'
import { SurfaceSwim } from '../../src/drift.ts'
import { fresh, loadout, gear } from '../../src/equipment.ts'
import { studies } from '../../src/field-study.ts'
import { fieldNote } from '../../src/archive.ts'
import { demo, timeline, ascentDemo, Film } from '../../src/film.ts'
import { strokeControl } from '../../src/glide.ts'

type SelectName = 'site' | 'code' | 'mode' | 'system' | 'view' | 'light' | 'quality'
const controls = document.forms[0].elements as HTMLFormControlsCollection &
  Record<SelectName, HTMLSelectElement> &
  Record<'target' | 'yaw' | 'phone' | 'side' | 'core', HTMLInputElement>
const status = document.querySelector('output')
const studio = document.querySelector<HTMLElement>('#studio')
const grid = document.querySelector('article')
const dialog = document.querySelector('dialog')
const params = new URLSearchParams(location.search)
for (const site of sites) controls.site.add(new Option(site.name, String(site.id)))
for (const code of Object.keys(events)) controls.code.add(new Option(code, code))
const modes = ['Coast', 'Joins', 'Arm', 'Entry', 'Ride', 'Dome', 'Window', 'Kick', 'Correction', 'Plate', 'Early', 'Tag grip', 'Early grip', 'Release', 'Wall', 'Ascent', 'Lanyard', 'Finish', 'Voice', 'Depth', 'Escort', 'Rise', 'Crest', 'Arch']
const swimming = ['Swim', 'Bank', 'Rim', 'Reverse', 'Tread']
for (const mode of [...modes, ...swimming]) controls.mode.add(new Option(mode, mode))
const select = (key: SelectName, fallback: string | number) => {
  controls[key].value = params.get(key) ?? String(fallback)
  if (controls[key].selectedIndex < 0) controls[key].value = String(fallback)
  return controls[key].value
}
const mode = select('mode', 'Coast')
const grip = mode === 'Tag grip' || mode === 'Early grip'
const reverse = mode === 'Early' || mode === 'Early grip' || mode === 'Release'
const arch = mode === 'Arch'
if (arch) controls.site.value = '1'
else select('site', 9)
const site = sites[+controls.site.value]
let code = select('code', site.pool ? 'DYN' : 'CWT')
if (arch && !['CWT','CWTB'].includes(code)) controls.code.value = code = 'CWT'
if (!!events[code].pool !== !!site.pool) controls.code.value = code = site.pool ? 'DYN' : 'CWT'
const event = events[code]
const system = select('system', 'AIDA')
const [min, max, , goal] = range(code, site.limit)
const target = Math.min(
  max,
  Math.max(min, Number(params.get('target')) || goal),
)
controls.target.value = String(target)
const yaw = Number(params.get('yaw')) || 0
controls.yaw.value = String(yaw)
const phone = (controls.phone.checked = params.get('phone') === '1')
const panorama = mode === 'Coast' || mode === 'Joins'
const side = (controls.side.checked = !panorama && params.get('side') === '1')
const view = +select('view', 0)
const state = {
  ...fresh(),
  quality: select('quality', 'Balanced'),
  lighting: select('light','Daylight'),
  showFPS: false,
  view: panorama || side ? 0 : view,
  motion: true,
}
Object.assign(studio.style, { width: phone ? '390px' : '800px', height: phone ? '679px' : '450px' })
if (phone) grid.style.maxWidth = '900px'
controls.core.checked = params.get('core') === '1'
if (controls.core.checked) {
  state.owned.push('10-2')
  state.equipped[10]='10-2'
}
const sources = document.querySelector('#sources')
function reference(parent, title, url) {
  if (!url) return
  const link = document.createElement('a')
  Object.assign(link, { textContent: title, href: url, target: '_blank', rel: 'noreferrer' })
  parent.append(link)
}
sources.append(site.name + ' · ')
reference(sources, 'Site', site.source)
reference(sources, 'Story', fieldNote(site)?.[2])
for (const [title, text, url] of studies[site.id] || []) {
  const p = document.createElement('p')
  reference(p, title, url)
  p.append(text)
  sources.append(p)
}
const product = document.querySelector<HTMLSelectElement>('#product')
for (const g of gear) product.add(new Option(g.slot + ' · ' + g.brand + ' ' + g.name, g.id))
product.value = controls.core.checked ? '10-2' : '1-7'
function showProduct() {
  const g = gear.find(item => item.id === product.value)
  const spec = document.querySelector('#spec')
  spec.replaceChildren()
  reference(spec, 'Inspect in shop', './#gear/' + g.id)
  reference(spec, 'Product source', g.ref?.source)
  spec.append(g.ref?.note || (g.ref ? '' : 'No product reference on file.'))
}
product.onchange = showProduct
showProduct()
const perks = loadout(state, event).perks
const delay = mode === 'Lanyard' && !event.pool ? 7 : 0
const log = ['Ascent', 'Lanyard'].includes(mode) && ['CWT', 'CWTB', 'CNF', 'FIM', 'VWT'].includes(code)
  ? ascentDemo({ code, site: site.id, target, system, delay })
  : demo(code, site.id, target, perks, system, undefined, delay, 0,
    reverse ? Math.min(target - 1, Number(params.get('at')) || .55 * target) : undefined)
const dive = new Dive({ code, site, target, perks: log.kit, breath: log.breath, system })
let correction = 0
if (mode === 'Correction' && code === 'CNF') {
  const d = new Dive({ code, site, target, perks, system, assist: true })
  const control = strokeControl(d)
  const film = new Film()
  d.start()
  for (let i = 0; i < 90 * 60 && !d.finished; i++) {
    if (!correction && d.canTrimKick) {
      correction = d.t
      control.press(d)
    }
    control.tick(d, 1 / 90, !correction && d.d < 16)
    film.take(d, d.cycle)
    if (correction && d.t > correction + 2.4) break
  }
  if (!correction) throw Error('Select CNF and at least 30 m for a freefall correction.')
  log.film = film.frames
}
const movie = timeline(log)
const plate =
  (log.film.find((row) => row[6] === 1 || row[6] === 2 || row[6] === 4)?.[0] ?? movie.finish * 1000) /
  1000
const turn = (log.film.find(row => row[6] === 2)?.[0] ?? plate * 1000) / 1000
const samples = {
  'Tag grip': i => turn + [-.15, .12, .41, .71, .89, .93, .98, 1.03, 1.1][i],
  'Early grip': i => (log.film.find(row => row[9] > 0)?.[9] / 100 || turn) +
    [.29, .36, .42, .51, .61, .71, .76, .81, .86][i],
  Release: i => (log.film.find(row => row[9] > 0)?.[9] / 100 || turn) +
    [.68, .75, .8, .845, .89, .935, .98, 1.05, 1.15][i],
  Escort: i => log.film.find(r => r[0] > turn * 1000 &&
    r[1] <= [700, 610, 520, 430, 340, 260, 180, 105, 50][i])?.[0] / 1000 || movie.finish,
  Wall: i => (log.film.find(row => row[7] === 1)?.[0] / 1000 || plate) +
    [-1.36, -.12, .19, .39, .59, .82, 1.03, 1.31, 1.84][i],
  Early: i => (log.film.find(row => row[9] > 0)?.[9] / 100 || turn) +
    [-.1, .22, .42, .61, .79, .96, 1.15, 1.42, 1.83][i],
  Ascent: (i) => turn + 1.19 + 0.155 * i,
  Lanyard: (i) => turn + [0, 1.5, 2.8, 3.6, 4.4, 5.2, 6.5, 7.8, 9.1][i],
  Arch: (i) => [0, 1, 4.5, 8, 13, 19, 25, 29, 38][i],
  Swim: (i) => 2 + i * 0.21,
  Bank: (i) => 0.92 + i * (site.id === 2 ? 1.77 : 1.1),
  Rim: () => site.id === 2 ? 17 : 13,
  Reverse: () => 13,
  Tread: (i) => 3 + i * .35,
  Coast: (i) => [0, 45, 90, 135, 180, 225, 270, 315, 360][i],
  Joins: (i) => [-110, -92, -75, 75, 92, 110, -180, -1, 180][i],
  Arm: (i) => [0, 25, 52, 78, 105, 155, 205, -65, -27][i],
  Entry: (i) => [0, 0.25, 0.48, 0.68, 0.86, 1.09, 1.35, 1.65, 2.04][i],
  Ride: (i) => [1.1, 1.36, 1.52, 1.68, 1.8, 1.96, 2.23, 2.78, 3.48][i],
  Correction: (i) => correction + [-.2, .21, .39, .54, .67, .81, .98, 1.24, 1.68][i],
  Dome: (i) => 0.48 + i * 0.035,
  Window: i => movie.finish - [2.7, 5.5, 10][Math.floor(i / 3)],
  Kick: (i) => 3.5 + (event.period * i) / 8,
  Plate: (i) => plate - 0.85 + i * 0.42,
  Finish: (i) => movie.finish + [0, 1.05, 1.4, 1.73, 2.22, 2.67, 3.05, 3.99, 4.69][i],
  Voice: (i) => movie.finish + 3.9 + i * 0.145,
  Rise: (i) => movie.finish - 2.8 + 0.35 * i,
  // Freeze the diver and swell just below the float. The first and
  // last views coincide so a seam is easy to distinguish from motion.
  Crest: i => i * 45,
  Depth: (i) => Math.min(target, [3, 8, 15, 20, 24, 26, 28, 30, 35][i]),
}
function enlarge(canvas) {
  const copy = canvas.cloneNode()
  copy.getContext('2d').drawImage(canvas, 0, 0)
  dialog.replaceChildren(copy)
  dialog.showModal()
}
dialog.onclick = () => dialog.close()
// At the fixed Joins lens, sample a row just above the sea. At Lighthouse
// it should hit the beach or hills, never a strip of dark blue water.
// At the Blue Hole the far hills should fill the gap beyond the cape.
function checkGulfJoin(ctx: CanvasRenderingContext2D, heading: number) {
  const beach = site.id === 9 && heading === -75
  const cape = site.id === 1 && heading === 92
  if (!beach && !cape) return
  const { width, height } = ctx.canvas
  const horizon = .5 + .5 * Math.tan(.075) / Math.tan(39 * Math.PI / 360)
  const y = Math.round(height * (horizon - .018))
  const x = Math.round(width / 2 + height * (beach ? .1 : -.06))
  const { data } = ctx.getImageData(x, y, Math.round(height * .12), 1)
  let gaps = 0
  for (let i = 0; i < data.length; i += 4) {
    const red = data[i], blue = data[i + 2]
    if (beach ? red < 110 && blue - red > 55 : blue - red > 42) gaps++
  }
  if (gaps > data.length / 16)
    throw Error(beach ? 'Water rises above the Lighthouse beach' : 'Gap behind the Blue Hole headland')
}

async function render() {
  const loaded = new Promise<void>((resolve, reject) => {
    DefaultLoadingManager.onLoad = resolve
    DefaultLoadingManager.onError = (url) => reject(Error('Failed to load ' + url))
  })
  const world = arch ? new ArchView(studio, state, perks, event.style) : new DiveScene(studio, dive, state)
  // A failed material can still leave an apparently valid frame.
  // Abort the sheet on a WebGL error instead of approving missing walls.
  world.renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    throw Error([gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex),
      gl.getShaderInfoLog(fragment)].filter(Boolean).join(' ') || 'Shader compilation failed')
  }
  const tour = arch && new ArchSwim()
  if (world instanceof ArchView) {
    world.mode = side ? 2 : view === 2 ? 1 : 0
    tour.toggleCruise()
  }
  try {
    await loaded
    // A fixed side elevation distinguishes actual articulation from camera motion.
    const height = grip ? .32 : mode === 'Release' ? 1.9 : mode === 'Swim' ? 2.1 : phone ? 5.7 : 3.6
    const width = height * world.camera.aspect
    const camera = new OrthographicCamera(-width / 2, width / 2, height / 2, -height / 2, 0.01, 20)
    camera.layers.set(6)
    if (panorama && world instanceof DiveScene) {
      // Render exactly the in-game water and environment with no foreground occlusion.
      world.scene.visible = false
      const angle = world.horizon.texture.north.value
      world.surfaceCamera = () => {
        const cam = world.camera
        cam.position.set(0, 0.36, 0)
        cam.rotation.set(0.075, -angle - world.yaw, 0, 'YXZ')
        cam.fov = 39
        cam.updateProjectionMatrix()
      }
    }
    for (let i = 0; i < 9; i++) {
      const sample = samples[mode](i)
      const pose = panorama || mode === 'Arm'
      const time = pose
        ? -3
        : mode === 'Crest' ? movie.finish - 1.1
        : mode === 'Depth'
          ? log.film.find((r) => r[1] >= sample * 100)?.[0] / 1000 || plate
          : sample
      if (world instanceof ArchView) {
        while (tour.t < time - 0.001) {
          if (tour.step(1 / 60) === 'sea') tour.toggleCruise()
        }
        world.render(tour)
      } else if (swimming.includes(mode)) {
        const s = dive.drift = new SurfaceSwim(dive)
        s.eyes = view === 2
        const heading = (yaw + (mode === 'Rim' || mode === 'Reverse' ? i * 40 : 0)) * Math.PI / 180
        for (let j = 0; j < Math.round(60 * time); j++)
          s.step(1 / 60, mode !== 'Tread' || j < 180, heading)
        if (mode === 'Reverse')
          for (let j = 0; j < 180; j++) s.step(1/60, false, heading+Math.PI)
      } else movie.sample(dive, time)
      if (pose) dive.phase = 'ready'
      if (world instanceof DiveScene) {
        world.time = pose ? 4 : 3 + time
        world.yaw = dive.drift?.gaze ?? ((yaw + (pose || mode === 'Crest' ? sample : 0)) * Math.PI) / 180
        world.render(0)
      }
      if (mode === 'Window' && world instanceof DiveScene) {
        // One instant, three sightlines per row. Center, critical
        // angle and grazing reflection through the same wave field.
        const cam = world.camera
        const depth = site.pool ? 1.35 : [1.7, 4, 9][Math.floor(i/3)]
        const angle = [0, 48, 73][i%3] * Math.PI / 180
        cam.position.set(.85, -depth, 1.08)
        cam.up.set(Math.sin(world.yaw), 0, -Math.cos(world.yaw))
        cam.lookAt(cam.position.clone().addScaledVector(cam.up, -Math.sin(angle))
          .add(new Vector3(0, Math.cos(angle), 0)))
        cam.fov = i % 3 === 0 ? 111 : 64
        cam.updateProjectionMatrix()
        world.sea.update(world.time, depth, cam)
        world.renderer.render(world.scene, cam)
      }
      const pivot = world instanceof DiveScene ? world.player.root.position : null
      if ((side || grip) && world instanceof DiveScene) {
        world.player.root.traverse((part) => part.layers.enable(6))
        // Include the actual moving line and tape. Focus on one fixed
        // station so the grip cannot look planted by following the hand.
        if (!dive.pool) world.lineGroup.traverse(part => part.layers.enable(6))
        const focus = grip && !dive.pool
          ? world.diveLine.sample(reverse ? world.diveLine.pivotDepth : target + .44, new Vector3())
            .add(world.lineGroup.position)
          : pivot
        camera.position.set(
          focus.x + 2.2 * Math.cos(world.yaw),
          focus.y,
          focus.z + 2.2 * Math.sin(world.yaw),
        )
        camera.lookAt(focus)
        world.renderer.setClearColor(0x276173, 1)
        world.renderer.render(world.scene, camera)
      }
      const frame = world.renderer.domElement
      const tile = document.createElement('canvas')
      tile.width = frame.width
      tile.height = frame.height
      const ctx = tile.getContext('2d')
      ctx.drawImage(frame, 0, 0)
      if (mode === 'Joins' && state.lighting === 'Daylight') checkGulfJoin(ctx, yaw + sample)
      if (side && !arch && !grip) {
        ctx.fillStyle = '#b2fff8'
        ctx.fillRect(0, tile.height * (0.5 + pivot.y / height), tile.width, 2)
      }
      const card = document.createElement('figure')
      const caption = document.createElement('figcaption')
      caption.textContent = mode === 'Window' ? -world.camera.position.y + ' m · ' + [0,48,73][i%3] + '° from vertical'
        : arch ? time + ' s · ' + (tour.crossed ? 'Return' : 'Outbound')
        : dive.drift ? time.toFixed(2) + ' s · ' + dive.drift.distance.toFixed(2) + ' m' : pose || mode === 'Crest'
        ? yaw + sample + '°'
        : (time > movie.finish ? '+' : '') +
          (time > movie.finish ? time - movie.finish : time).toFixed(2) +
          's · ' +
          dive.d.toFixed(1) +
          'm'
      if (side && world instanceof DiveScene && world.player.monoRoot.visible) {
        const blade = world.player.mono.object
        const vertices = blade.geometry.attributes.position
        const v = new Vector3()
        let top = -Infinity
        for (let j = 0; j < vertices.count; j++) {
          top = Math.max(top, v.fromBufferAttribute(vertices, j).applyMatrix4(blade.matrixWorld).y)
        }
        caption.textContent += ' · blade ' + top.toFixed(2) + 'm'
      }
      card.tabIndex = 0
      card.onclick = () => enlarge(tile)
      card.onkeydown = (e) => {
        if (e.key === 'Enter') enlarge(tile)
      }
      card.append(tile, caption)
      grid.append(card)
      await new Promise(requestAnimationFrame)
    }
    status.textContent = site.name + ' · ' + code + ' · ' + mode + ' · 9 frames · Click to enlarge'
  } finally {
    if (world instanceof ArchView) world.destroy()
    else world.dispose()
  }
}
render().catch((err) => {
  status.textContent = err.message
  console.error(err)
})
