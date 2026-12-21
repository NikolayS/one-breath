import { DiveScene } from '../../src/scene.ts'
import { demo, inspect } from '../../src/film.ts'
import { sites } from '../../src/world.ts'
import { fresh, loadout } from '../../src/equipment.ts'
import { Dive, events } from '../../src/engine.ts'
const list = document.querySelectorAll('select'),
  host = document.querySelector('main')
const [venue, event] = list,
  slider = document.querySelector('input'),
  report = document.querySelector('span')
const query = new URLSearchParams(location.search)
let mode = query.get('mode') || 'Ready',
  play = false,
  d,
  world,
  reel,
  pose = 0,
  last = 0,
  num = 0,
  panning = false
if (query.has('pose')) slider.value = query.get('pose')
for (const site of sites) venue.add(new Option(site.name, String(site.id)))
for (const key in events) event.add(new Option(key, key))
venue.value = query.get('site') || '0'
event.value = query.get('code') || 'CWTB'
function setup() {
  world?.dispose()
  const site = sites[+venue.value],
    state = fresh()
  state.quality = query.get('quality') || 'Balanced'
  state.lighting = query.get('lighting') || 'Day'
  if (events[event.value].pool && !site.pool) event.value = 'CWTB'
  if (!events[event.value].pool && site.pool) event.value = 'DYN'
  state.view = +(query.get('view') || 0)
  const code = event.value,
    perks = loadout(state, events[code]).perks
  const dist = site.pool ? 50 : Math.min(site.limit, +(query.get('target') || 30))
  d = new Dive({ site, code, target: dist, perks })
  reel = demo(code, site.id, dist, perks)
  world = new DiveScene(host, d, state)
  world.distance = +(query.get('zoom') || 1)
}
setup()
venue.onchange = setup
event.onchange = () => {
  if (!!events[event.value].pool !== !!d.pool) venue.value = events[event.value].pool ? '4' : '0'
  setup()
}
for (let el of document.querySelectorAll('button'))
  el.onclick = () => {
    const a = el.innerText
    if (a === 'Orbit') panning = !panning
    else if (a === 'Run') {
      play = !play
      pose = 0
    } else mode = a
  }
function render(now) {
  requestAnimationFrame(render)
  if (document.hidden) return
  const dt = Math.min(0.05, (now - last) / 1000)
  last = now
  let t = +slider.value / 100
  if (play) {
    pose = (pose + 0.16 * dt) % 1
    t = pose
    slider.value = String((100 * t) | 0)
  }
  for (const b of document.querySelectorAll('button'))
    b.classList.toggle(
      'active',
      [mode, play ? 'Run' : '', panning ? 'Orbit' : ''].includes(b.innerText),
    )
  const stamp = reel.film.find((x) => x[6] === 1 || x[6] === 2)?.[0] / 1000 || reel.time - 2
  let sim =
    mode === 'Entry'
      ? 3 * t
      : mode === 'Kick'
        ? 4 + 4 * t
        : mode === 'Ascent'
          ? reel.time - 3 + t * 3
          : mode === 'Plate'
            ? stamp - 1 + 4 * t
            : mode === 'Ready' || mode === 'Breath'
              ? 0
              : reel.time
  inspect(d, reel.film, sim)
  d.protocol = 0
  d.deadline = 15
  d.presentation = 0
  if (mode === 'Ready' || mode === 'Breath') {
    d.phase = mode === 'Ready' ? 'ready' : 'count'
    d.t = d.d = d.drive = d.cycle = 0
    d.count = 3 * (1 - t)
  }
  if (['Return', 'Mask', 'OK', 'Voice'].includes(mode)) {
    d.phase = 'protocol'
    d.protocol = ['Return', 'Mask', 'OK', 'Voice'].indexOf(mode)
    d.maskAt = 14
    d.signalAt = 12.5
    d.deadline = [15, 14, 12.5, 11.4][d.protocol] - t * [1, 1.5, 1, 0][d.protocol]
    d.presentation = d.protocol === 3 ? t : 0
  }
  world.yaw = panning ? world.yaw + dt * 0.35 : +(query.get('yaw') || 0)
  world.pitch = +(query.get('pitch') || 0)
  if (query.has('look')) world.framing = { orbit: 0, yaw: 0, pitch: +query.get('look'), zoom: 1, free: true }
  world.render(dt)
  if (query.has('png') && !num && world.horizon.uniforms.loaded.value) {
    const canvas = world.renderer.domElement,
      w = canvas.width,
      h = canvas.height
    world.photograph(async (blob) => {
      const picture = await createImageBitmap(blob)
      const thumb = document.createElement('canvas')
      thumb.width = 320
      thumb.height = Math.round((thumb.width * picture.height) / picture.width)
      Object.assign(thumb.style, { position: 'fixed', left: '8px', bottom: '8px' })
      document.body.append(thumb)
      thumb.getContext('2d').drawImage(picture, 0, 0, thumb.width, thumb.height)
      const summary = document.createElement('span')
      summary.style.bottom = '50px'
      summary.textContent =
        blob.type +
        ' · ' +
        picture.width +
        ' × ' +
        picture.height +
        ' · ' +
        blob.size +
        ' bytes · restored ' +
        (canvas.width === w && canvas.height === h)
      document.body.append(summary)
      picture.close()
    })
    num = 1
  }
  if (query.has('png') && !num) return
  if (!(num++ % 30))
    report.innerText =
      mode +
      ' · ' +
      t.toFixed(2) +
      ' · camera ' +
      world.camera.position.y.toFixed(3) +
      ' · ' +
      world.renderer.info.memory.textures +
      ' textures'
}
requestAnimationFrame(render)
