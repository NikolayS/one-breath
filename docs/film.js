import { Dive, clamp, mix, events, clock } from './engine.js'
import { sites } from './world.js'
import { icon } from './icons.js'
import { DiveScene } from './scene.js'
const phases = ['down', 'plate', 'up', 'swim', 'wall', 'static', 'protocol', 'done']
// A compact keyframe every fifth of a game second, plus each state transition.
// Positions, rig state and exact stroke phase are retained independently of FPS.
export class Film {
  constructor() {
    this.frames = []
  }
  take(d, phase) {
    if (!d.t || d.phase === 'done') return
    const prev = this.frames.at(-1),
      p = phases.indexOf(d.phase),
      time = Math.round(d.t * 1000)
    if (prev && prev[6] === p && prev[8] === Math.round(d.lastEq * 100) && (time - prev[0] < 195 || p === 6))
      return
    this.frames.push([
      time,
      Math.round(d.d * 100),
      Math.round(d.v * 100),
      Math.round(d.energy * 10),
      Math.round(d.drive * 100),
      Math.round(phase * 100),
      p,
      d.laps,
      Math.round(d.lastEq * 100),
      Math.round(d.turnAt * 100),
      +d.tag,
      Math.round(d.best * 100),
    ])
  }
}
export function inspect(s, frames, second) {
  let lo = 0,
    hi = frames.length - 1
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (frames[mid][0] <= second * 1000) lo = mid
    else hi = mid
  }
  const a = frames[lo],
    b = frames[hi],
    frac = clamp((second * 1000 - a[0]) / Math.max(1, b[0] - a[0]))
  const at = (i) => mix(a[i], b[i], frac),
    f = frac >= 0.999 ? b : a
  s.t = second
  s.d = at(1) / 100
  s.v = at(2) / 100
  s.energy = at(3) / 10
  s.drive = at(4) / 100
  s.cycle = s.filmPhase = at(5) / 100
  s.phase = phases[f[6]]
  s.laps = f[7]
  s.best = f.length > 11 ? at(11) / 100 : f[10] ? s.target : s.d
  s.lastEq = (b[8] <= second * 100 ? b[8] : a[8]) / 100
  s.turnAt = f[9] / 100
  s.tag = !!f[10]
}
export function demo(code, site, target, perks) {
  const d = new Dive({ site: sites[site], target, code, assist: false, perks })
  const film = new Film()
  d.start()
  let phase = 0,
    inside = 0
  for (let i = 0; i < 105000 && !d.finished && d.phase !== 'protocol'; i++) {
    if (d.ears > 0.71 || d.check > 1) d.equalize()
    if (d.phase === 'plate' || d.phase === 'wall') {
      inside += 1 / 90
      if (inside > 0.98 && (!d.sprint || d.energy > 65)) d.turn()
    } else inside = 0
    const press = d.sta
      ? d.focus < 0.49
      : d.pool
        ? d.sprint || d.v < d.maxSpeed * 0.94
        : d.up
          ? d.d > 5 || d.v > -0.44
          : d.d < 17 || d.v < 0.41
    d.tick(1 / 90, press)
    if (d.t) phase += ((1 / 90) * (0.1 + 0.9 * d.drive)) / d.e.period
    film.take(d, phase)
  }
  return { code, site, target, kit: perks, film: film.frames, time: d.t, demo: true }
}
export function playFilm(host, state, log, done) {
  const s = new Dive({ code: log.code, target: log.target, site: sites[log.site], perks: log.kit })
  const copy = { ...state, lighting: log.lighting || state.lighting, view: 0 }
  const duration = log.film.at(-1)[0] / 1000
  let rate = s.sta ? 8 : log.preview ? 1.5 : 1,
    now = log.tryFin ? 4.2 : 0,
    running = true,
    animation = 0,
    last = performance.now(),
    drag = null,
    cinematic = !log.preview
  let atTime = Math.max(0, duration / 2)
  if (!s.pool) {
    const plate = log.film.find((x) => x[6] === 1 || x[6] === 2)
    if (plate) atTime = plate[0] / 1000
  }
  inspect(s, log.film, now)
  const scene = new DiveScene(host, s, copy)
  if (log.preview) scene.pitch = s.site.id === 0 ? -0.53 : s.site.feature === 'wreck' ? -0.27 : -0.07
  host.insertAdjacentHTML(
    'beforeend',
    '<div class="shade"></div><div class="film"><div class="diveHead"><div><div class="label">' +
      (log.tryFin
        ? 'Gear preview'
        : log.preview
          ? 'Site preview'
          : log.demo
            ? 'Demonstration'
            : 'Dive replay') +
      '</div><strong>' +
      (log.tryFin || s.site.name + ' · ' + s.code) +
      '</strong></div><div class="row">' +
      (s.e.style === 'mono'
        ? '<button class="chip" id="bladeView" aria-label="Fin camera" aria-pressed="false">Fin</button>'
        : '') +
      '<button id="orbit" class="chip selected">Orbit</button><button title="Camera" class="icon" id="filmCam">' +
      icon('camera') +
      '</button><button id="exitFilm" aria-label="Close replay" class="icon close">' +
      icon('close') +
      '</button></div></div><div class="scrub"><div class="spread"><strong id="readout"></strong><small id="filmStat"></small></div><input aria-label="Replay position" type="range" min="0" max="' +
      duration +
      '" value="0" step="0.01"><div class="spread"><div class="row"><button aria-label="Pause replay" class="icon" id="run">' +
      icon('pause') +
      '</button><button class="chip" id="filmSpeed">' +
      rate +
      '×</button><button id="keyframe" class="chip">' +
      (s.pool ? 'Midpoint' : 'Turn') +
      '</button></div><div id="stamp"></div></div></div></div>',
  )
  const get = (x) => host.querySelector(x),
    slider = get('input'),
    can = get('canvas')
  function play(value) {
    running = value
    get('#run').innerHTML = icon(running ? 'pause' : 'play')
    get('#run').setAttribute('aria-label', running ? 'Pause replay' : 'Play replay')
  }
  function toggle() {
    if (now >= duration) now = 0
    play(!running)
  }
  function seek(v) {
    now = clamp(v, 0, duration)
    play(false)
  }
  function orbit(on) {
    cinematic = on
    get('#orbit').classList.toggle('selected', on)
    if (on) copy.view = 0
  }
  function follow(enabled) {
    const button = get('#bladeView')
    if (!button) return
    scene.followFin = enabled
    button.classList.toggle('selected', enabled)
    button.setAttribute('aria-pressed', String(enabled))
    copy.view = 0
    scene.reset()
  }
  if (get('#bladeView')) get('#bladeView').onclick = () => follow(!scene.followFin)
  if (log.tryFin) follow(true)
  function view() {
    if (scene.followFin) follow(false)
    orbit(false)
    copy.view = (copy.view + 1) % 3
    scene.reset()
  }
  function key(e) {
    if (e.code === 'Escape') {
      e.preventDefault()
      stop()
    }
    if (e.code === 'Space') {
      e.preventDefault()
      toggle()
    }
    if (e.code === 'KeyC') view()
    if (['ArrowLeft', 'ArrowRight'].includes(e.code)) {
      e.preventDefault()
      seek(now + (e.code === 'ArrowLeft' ? -1 : 1) * 2)
    }
  }
  function stop() {
    cancelAnimationFrame(animation)
    window.removeEventListener('keydown', key)
    scene.dispose()
    host.innerHTML = ''
    done()
  }
  get('#run').onclick = toggle
  get('#keyframe').onclick = () => seek(atTime)
  orbit(cinematic)
  get('#orbit').onclick = () => orbit(!cinematic)
  get('#filmCam').onclick = view
  get('#exitFilm').onclick = stop
  get('#filmSpeed').onclick = (ev) => {
    const opts = [0.25, 0.5, 1, 1.5, 2, 4, 8]
    rate = opts[(opts.indexOf(rate) + 1) % opts.length]
    ev.currentTarget.textContent = rate + '×'
  }
  slider.oninput = () => seek(+slider.value)
  can.onpointerdown = (e) => {
    orbit(false)
    copy.view = 0
    drag = [e.clientX, e.clientY]
    can.setPointerCapture(e.pointerId)
  }
  can.onpointermove = (e) => {
    if (!drag) return
    scene.rotate(e.clientX - drag[0], e.clientY - drag[1])
    drag = [e.clientX, e.clientY]
  }
  can.onpointerup = can.onlostpointercapture = () => (drag = null)
  can.onwheel = (e) => {
    orbit(false)
    scene.distance = clamp(scene.distance + e.deltaY * 0.001, 0.57, 1.65)
  }
  window.addEventListener('keydown', key)
  function frame(ts) {
    const dt = clamp((ts - last) / 1000, 0, 0.12)
    last = ts
    if (running) {
      now = Math.min(duration, now + dt * rate)
      if (now === duration) play(false)
    }
    inspect(s, log.film, now)
    if (cinematic) {
      scene.yaw = scene.followFin ? Math.sin((now - 4.2) * 0.48) * 1.1 : Math.sin(now * 0.156) * 0.81 - 0.24
      scene.pitch = Math.sin(now * 0.186) * 0.19
      scene.distance = 0.99 + 0.067 * Math.cos(now * 0.15)
    }
    scene.time = now
    scene.render(0)
    get('#readout').textContent = s.sta
      ? 'Static'
      : s.d.toFixed(1) + ' m · ' + Math.abs(s.v).toFixed(2) + ' m/s'
    get('#filmStat').textContent = Math.round(s.energy) + '% reserve'
    get('#stamp').textContent = clock(now) + ' / ' + clock(duration)
    slider.value = now
    animation = requestAnimationFrame(frame)
  }
  animation = requestAnimationFrame(frame)
}
