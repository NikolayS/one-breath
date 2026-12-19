import { Horizon } from './horizon.js'
import { FrameBudget } from './performance.js'
import { watchPlay } from './play-focus.js'
import { SwimInput } from './swim-input.js'
import * as T from './assets/three.module.min.js'
import { V, Sea } from './ocean.js'
import { Athlete } from './diver.js'
import { bottom, habitat } from './habitat.js'
import { animalAt, reserves, wildlife } from './wildlife.js'
import { sharedRenderer, releaseTree, plankton, fishSchool } from './scene.js'
import { clamp, mix, smooth } from './engine.js'
import { icon } from './icons.js'
import { sites } from './world.js'
const { sin, cos, PI, abs, hypot } = Math
const arc = (a) => Math.atan2(sin(a), cos(a))
const ease = (v, d, k, dt) => mix(v, d, 1 - Math.exp(-dt * k))
const up = V(0, 1, 0)
export function starText(stars) {
  return '★'.repeat(stars) + '☆'.repeat(3 - stars)
}
export function photoValue(prev, stars) {
  return Math.max(0, stars - (prev?.stars || 0)) * 90
}
export function scorePicture(point, distance, size, viewFactor, clear = true) {
  if (!clear || point.z > 1 || point.z < -1 || distance < 1.6) return 0
  const offset = Math.hypot(point.x, point.y)
  if (offset > 0.54 || size < 0.085 || size > 0.95) return 0
  if (offset < 0.23 && size > 0.21 && size < 0.68 && viewFactor > 0.72) return 3
  if (offset < 0.36 && size > 0.14 && size < 0.79) return 2
  return 1
}
export class Swim {
  constructor(zone, kit) {
    this.zone = zone
    this.kit = kit
    this.pos = V(1.85, -3.18, 0)
    this.v = V()
    this.speed = 0
    this.yaw = -PI / 2
    this.pitch = zone === 3 ? -0.62 : -0.18
    this.bearing = this.yaw
    this.aim = this.pitch
    this.turn = 0
    this.power = 0
    this.t = 0
    this.cycle = 0
    this.energy = 100
    this.home = false
    this.descending = 0
    this.ascending = false
    this.surface = false
    this.recovering = false
    this.escaped = false
    this.next = V()
    this.forward = V(-1, 0, 0)
  }
  tick(dt, u) {
    this.t += dt
    this.descending = Math.max(0, this.descending - dt)
    const { pos: p } = this
    const target = animalAt(this.zone, u.subject, this.t, this.next)
    const look = target.sub(p)
    const steer = u.right - u.left,
      vertical = u.up - u.down
    if (u.track) {
      this.bearing = Math.atan2(look.x, -look.z)
      this.aim = Math.atan2(look.y, hypot(look.x, look.z))
    } else {
      this.bearing += steer * dt * 1.25
      this.aim += dt * (u.lookUp - u.lookDown) * 0.98
    }
    this.aim = clamp(this.aim, -1.18, 1.18)
    const slip = arc(this.bearing - this.yaw)
    this.yaw += slip * (1 - Math.exp(-dt * 5.1))
    this.pitch = ease(this.pitch, this.aim, 4.9, dt)
    this.turn = ease(this.turn, clamp(slip, -0.69, 0.69), 4, dt)
    this.forward.set(sin(this.yaw) * cos(this.pitch), sin(this.pitch), -cos(this.yaw) * cos(this.pitch))
    const speed = (1.62 + (this.kit.speed || 0) * 2) * (u.swim ? 1 : u.back ? -0.61 : 0)
    this.power = ease(this.power, Math.min(1, abs(speed) + abs(vertical)), speed ? 3.2 : 2, dt)
    const current = 0.054 + 0.016 * this.zone
    const drag = u.swim || u.back ? 2.36 : 1.29 - (this.kit.glide || 0) * 3
    this.v.x = ease(this.v.x, this.forward.x * speed + current * sin(this.t * 0.31), drag, dt)
    this.v.z = ease(this.v.z, this.forward.z * speed + current * cos(this.t * 0.21), drag, dt)
    this.v.y = ease(
      this.v.y,
      this.ascending || this.recovering
        ? 1.48
        : this.descending > 0
          ? -1.15
          : this.forward.y * speed + vertical * 1.16,
      3.35,
      dt,
    )
    const x0 = p.x, y0 = p.y, z0 = p.z
    p.addScaledVector(this.v, dt)
    const radius = hypot(p.x, p.z)
    this.escaped = radius > 23.5
    if (radius > 24) {
      p.x *= 24 / radius
      p.z *= 24 / radius
    }
    const bed = bottom(p.x, p.z, this.zone)
    p.y = clamp(p.y, -bed + 1.82, -0.46)
    // Only count distance actually covered along the edge or sea floor.
    this.speed = dt > 0 ? hypot(p.x - x0, p.y - y0, p.z - z0) / dt : 0
    this.surface = p.y >= -0.69
    if (this.surface) this.ascending = false
    this.energy = clamp(
      this.energy + dt * (this.surface ? 14 : -(0.29 + 0.59 * this.power) * (1 - (this.kit.eff || 0))),
      0,
      100,
    )
    if (this.energy <= 0) this.ascending = this.recovering = true
    if (this.energy >= 50) this.recovering = false
    if (this.surface && this.v.y > 0) this.v.y = 0
    this.cycle += dt * (0.128 + 0.665 * this.power)
  }
}
class CameraReef {
  constructor(host, state, zone, kit) {
    this.zone = zone
    this.host = host
    this.state = state
    this.low = state.quality === 'Low'
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(61, 1, 0.035, 160)
    this.dive = { site: sites[reserves[zone].site] }
    this.sea = new Sea(this.scene, { ...this.dive.site, water: 'open' })
    this.sea.u.dusk.value = state.lighting === 'Dusk' ? 0.37 : state.lighting === 'Low light' ? 0.57 : 0
    this.renderer = sharedRenderer()
    host.prepend(this.renderer.domElement)
    this.renderer.domElement.ondblclick = null
    if (!this.sea.shelf) this.sea.u.abyss.value.setRGB(0.014, 0.225 + zone * 0.009, 0.365 + zone * 0.028)
    this.sea.u.fog.value = 1.73 / this.dive.site.vis
    this.actor = this.player = new Athlete(this.scene, this.sea, kit)
    this.swimmer = new Swim(zone, kit)
    this.trail = false
    this.zoom = 1
    this.budget = new FrameBudget(host, state)
    habitat(this)
    wildlife(this)
    plankton(this)
    fishSchool(this)
    this.horizon = new Horizon(this)
    this.resize()
  }
  resize() {
    const w = (this.w = this.host.clientWidth || innerWidth),
      h = (this.h = this.host.clientHeight || innerHeight)
    this.camera.aspect = w / h
    this.renderer.setPixelRatio(this.budget.density(w, h, this.state.quality, devicePixelRatio || 1))
    this.renderer.setSize(w, h, false)
  }
  render(dt) {
    if (this.w !== this.host.clientWidth || this.h !== this.host.clientHeight) this.resize()
    const a = this.actor,
      c = this.camera,
      s = this.swimmer,
      t = s.t,
      p = s.pos
    this.swim(t)
    this.school(t, -p.y)
    this.shadows[3].copy(p)
    a.root.visible = this.trail
    const air = smooth((p.y + 1.85) / 1.16)
    const swell = this.state.motion ? 0.016 * sin(t * 2.2) : 0
    a.root.position.copy(p)
    const dir = s.forward
    const side = V().crossVectors(dir, up).normalize()
    const lift = V().crossVectors(side, dir).normalize()
    const aim = p.clone().addScaledVector(dir, 5)
    c.up
      .copy(lift)
      .addScaledVector(side, s.turn * 0.057)
      .normalize()
    if (this.trail) {
      a.root.position.y = mix(p.y, -0.481 + swell, air)
      a.root.quaternion.setFromRotationMatrix(
        new T.Matrix4().makeBasis(side.clone().negate(), dir, lift.clone().negate()),
      )
      a.root.rotateY(s.turn * 0.27)
      a.root.rotateX(0.048 * sin(t * 3) * s.power)
      if (air > 0) a.root.quaternion.slerp(new T.Quaternion().setFromAxisAngle(up, PI - s.yaw), air)
      a.animate({
        style: 'bi',
        cycle: s.cycle,
        power: s.power * (1 - air),
        time: t,
        pool: true,
        pose: air,
        breath: air * (0.23 + 0.31 * sin(t * 1.22)),
        mouth: air * (0.12 + 0.17 * sin(t * 1.22)),
      })
      c.position.copy(p).addScaledVector(dir, -3.48).addScaledVector(lift, 1.26).addScaledVector(side, 0.77)
      aim.copy(p).addScaledVector(dir, 1.12)
    } else {
      c.position.copy(p)
      if (this.state.motion) c.position.y += 0.026 * sin(t * 2.2)
    }
    c.position.y = clamp(c.position.y, -bottom(c.position.x, c.position.z, this.zone) + 1.36, -0.22)
    if (air === 0) this.horizon.uniforms.north.value = s.yaw
    if (air > 0) {
      const flat = V(sin(s.yaw), 0, -cos(s.yaw))
      const pt = V(p.x, 0.182 + swell, p.z)
      const waterEye = this.trail
        ? pt.clone().addScaledVector(flat, -2.64).addScaledVector(side, 0.62)
        : pt.clone()
      if (this.trail) waterEye.y += 0.29
      pt.addScaledVector(flat, this.trail ? 0.45 : 5)
      pt.y += this.trail ? -0.088 : Math.tan(clamp(s.pitch - 0.22, -0.45, 0.13)) * 5
      c.position.lerp(waterEye, air)
      c.up.lerp(up, air).normalize()
      aim.lerp(pt, air)
    }
    const fov = mix(
      (this.trail ? 69 : 61 / this.zoom) + Math.max(0, 1 - c.aspect) * 31,
      this.trail ? 39 : 42 / this.zoom,
      air,
    )
    if (fov !== c.fov) c.fov = fov
    c.updateProjectionMatrix()
    c.lookAt(aim)
    this.sea.update(t, -p.y, c)
    this.particles.visible = this.state.motion && c.position.y < 0
    if (c.position.y > -0.147) this.horizon.render(this)
    else this.renderer.render(this.scene, c)
    if (this.budget.sample(performance.now())) this.resize()
  }
  inspect(i) {
    const target = this.animals[i],
      cam = this.camera,
      pos = target.root.position
    const distance = pos.distanceTo(cam.position)
    const point = pos.clone().project(cam)
    const factor = Math.abs(
      V(1, 0, 0).applyQuaternion(target.root.quaternion).dot(cam.position.clone().sub(pos).normalize()),
    )
    const width =
      target.length / (Math.max(distance, 0.1) * 2 * Math.tan((cam.fov * PI) / 360) * Math.min(1, cam.aspect))
    let clear = cam.position.y < 0 && (!this.sea.shelf || distance <= this.dive.site.vis)
    for (let j = 1; j < 13; j++) {
      const p = cam.position.clone().lerp(pos, j / 13)
      if (p.y < -bottom(p.x, p.z, this.zone) + 0.15) {
        clear = false
        break
      }
    }
    return {
      i,
      target,
      point,
      width,
      distance,
      clear,
      stars: scorePicture(point, distance, width, Math.sqrt(1 - factor * factor), clear),
    }
  }
  destroy() {
    this.horizon.dispose()
    this.budget.dispose()
    releaseTree(this.scene)
    this.renderer.renderLists.dispose()
    const canvas = this.renderer.domElement
    canvas.onpointerdown =
      canvas.onpointerup =
      canvas.onpointercancel =
      canvas.onlostpointercapture =
      canvas.onwheel =
      canvas.onpointermove =
      canvas.ondblclick =
        null
    canvas.remove()
  }
}
// Keep the original storage key so existing players retain their photos.
const keyFor = (id) => 'abyss.survey.v1.' + id
const current = {}
export function readPhoto(id) {
  try {
    const v = current[id] ?? localStorage.getItem(keyFor(id))
    return /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v) ? v : ''
  } catch {
    return current[id] || ''
  }
}
function savePhoto(id, img) {
  current[id] = img
  try {
    localStorage.setItem(keyFor(id), img)
    return true
  } catch {
    return false
  }
}
function imageFromCanvas(canvas) {
  const thumb = document.createElement('canvas'),
    f = Math.min(1, 1100 / Math.max(canvas.width, canvas.height))
  thumb.width = Math.round(canvas.width * f)
  thumb.height = Math.round(canvas.height * f)
  thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height)
  return thumb.toDataURL('image/jpeg', 0.86)
}
const make = (id, body, cls = 'chip', label = '') =>
  '<button type="button" id="' +
  id +
  '" class="' +
  cls +
  '" ' +
  (label ? 'aria-label="' + label + '" title="' + label + '"' : '') +
  '>' +
  body +
  '</button>'
export function explore(host, state, zone, kit, save, done, bindSound) {
  const soundState = { e: { style: 'bi' } }
  const site = reserves[zone],
    view = new CameraReef(host, state, zone, kit),
    s = view.swimmer
  state.surveys ??= {}
  const entry = (i) => zone + '-' + i
  const pick = site.species.findIndex((_, i) => !state.surveys[entry(i)])
  const controls = {
    subject: Math.max(0, pick),
    swim: 0,
    back: 0,
    left: 0,
    right: 0,
    up: 0,
    down: 0,
    lookUp: 0,
    lookDown: 0,
    track: true,
  }

  const keymap = {
    KeyW: 'swim',
    Space: 'swim',
    KeyS: 'back',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    KeyQ: 'up',
    KeyE: 'down',
    ArrowUp: 'lookUp',
    ArrowDown: 'lookDown',
  }
  const $ = (id) => host.querySelector('#' + id)
  const text = (id, v) => {
    if ($(id).textContent !== v) $(id).textContent = v
  }
  const input = new SwimInput()
  let drag = null,
    scheduled = 0,
    stamp = performance.now(),
    paused = false,
    shot = false,
    notice = '',
    until = 0
  host.insertAdjacentHTML(
    'beforeend',
    '<div class="shade reefShade"></div><div id="hud" class="survey">' +
      '<div class="diveHead"><div><div class="label">Free swim</div><strong>' +
      site.name +
      '</strong><small>' +
      (view.dive.site.name === site.name ? '' : view.dive.site.name + ' · ') +
      view.dive.site.place +
      '</small></div>' +
      '<div class="row tools">' +
      make('perspective', icon('eye'), 'icon', 'Change view') +
      make('playSound', icon('sound'), 'icon', 'Sound') +
      make('pauseSwim', icon('pause'), 'icon', 'Pause swim') +
      make('exitSwim', icon('close'), 'icon', 'Return to Explore') +
      '</div></div>' +
      '<div class="surveyStatus"><b id="sDepth"></b><small id="sSpeed"></small><div class="spread"><span>Reserve</span><b id="sReserve"></b></div><div class="bar"><i id="sCharge"></i></div></div>' +
      '<div class="subject"><small id="sCount"></small><strong id="sAnimal"></strong><span id="sRange"></span></div>' +
      '<div id="finder"><i></i><i></i><i></i><i></i><b></b></div>' +
      '<div class="surveyDeck"><div id="photoCaption"><b id="grade"></b><span id="tip"></span></div>' +
      '<div class="surveyActions"><div class="row">' +
      make('sTrack', 'Track', 'chip selected') +
      make('sNext', 'Next subject') +
      '</div>' +
      '<div class="row">' +
      make('sZoom', '1×') +
      make('sSnap', icon('camera', 25) + ' Photo', 'primary', 'Take photo') +
      '</div>' +
      '<div class="row">' +
      make('sRise', 'Surface') +
      make('sSwim', 'Swim', 'secondary') +
      '</div></div></div>' +
      '<div id="sPause" hidden><div class="panel stack"><h2>Free swim</h2><p>Drag to look and steer. Hold Swim or W to move. Use S to back up, A and D to turn, Q to rise and E to dive. Use C to change view.</p><p>Track keeps a subject centered. N selects another animal. Press F to take a photo, Z to zoom and R to return to the surface. Breathe normally.</p>' +
      make('resumeSwim', 'Resume', 'primary') +
      make('quitSwim', 'Return to Explore', 'secondary') +
      '</div></div></div>',
  )
  const output = bindSound(() => !paused)
  const canvas = view.renderer.domElement
  const curtain = document.createElement('div')
  curtain.className = 'loading previewCover'
  curtain.textContent = 'Entering ' + site.name + '…'
  host.append(curtain)
  const loadedAt = performance.now()
  const abort = new AbortController()
  function on(el, event, fn) {
    el.addEventListener(event, fn, { signal: abort.signal })
  }
  function reset() {
    input.reset()
    readInput()
    drag = null
  }
  function stop() {
    cancelAnimationFrame(scheduled)
    abort.abort()
    reset()
    view.destroy()
    host.innerHTML = ''
    done()
  }
  function pause(value = !paused, background = false) {
    if (value === paused) return
    reset()
    paused = value
    output.sync()
    $('sPause').hidden = !paused || background
    if (value) {
      cancelAnimationFrame(scheduled)
      view.budget.suspend()
    } else {
      stamp = performance.now()
      scheduled = requestAnimationFrame(frame)
    }
  }
  function setTrack(v) {
    controls.track = v
    $('sTrack').classList.toggle('selected', v)
    $('sTrack').setAttribute('aria-pressed', v)
  }
  function shift() {
    controls.subject = (controls.subject + 1) % 3
    setTrack(true)
    notice = ''
  }
  function zoom() {
    view.trail = false
    view.zoom = view.zoom === 1 ? 1.5 : view.zoom === 1.5 ? 2.25 : 1
    text('sZoom', view.zoom + '×')
  }
  function perspective() {
    view.trail = !view.trail
  }
  function snap() {
    if (!paused) {
      shot = true
      view.trail = false
    }
  }
  function rise() {
    s.descending = 0
    s.ascending = true
    setTrack(false)
    s.aim = 0.14
  }
  function readInput() {
    for (const name of Object.values(keymap)) controls[name] = 0
    for (const code of input.keys) controls[keymap[code]] = 1
    controls.swim = Number(input.forward)
  }
  const actions = {
    sNext: shift,
    sTrack: () => setTrack(!controls.track),
    sZoom: zoom,
    sSnap: snap,
    sRise: () => {
      if (!s.surface || s.recovering) return rise()
      s.aim = -0.19
      s.ascending = false
      s.descending = 1.93
    },
    pauseSwim: () => pause(),
    resumeSwim: () => pause(false),
    exitSwim: stop,
    quitSwim: stop,
    perspective,
  }
  for (const [id, fn] of Object.entries(actions)) $(id).onclick = fn
  input.bind($('sSwim'), { enabled: () => !paused, press: readInput, release: readInput })
  canvas.onpointerdown = (e) => {
    if (paused || drag) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  canvas.onpointermove = (e) => {
    if (drag?.id !== e.pointerId || paused) return
    setTrack(false)
    s.bearing += 0.004 * (e.clientX - drag.x)
    s.aim -= 0.004 * (e.clientY - drag.y)
    drag.x = e.clientX
    drag.y = e.clientY
  }
  canvas.onpointerup = canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (drag?.id === e.pointerId) drag = null
  }
  canvas.onwheel = (e) => {
    view.trail = false
    view.zoom = Math.round(clamp(view.zoom - e.deltaY * 0.002, 1, 2.25) * 100) / 100
    text('sZoom', view.zoom + '×')
  }
  on(window, 'keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey) return
    if (e.code === 'Escape' || e.code === 'KeyP') {
      e.preventDefault()
      if (!e.repeat) pause()
      return
    }
    if (paused) return
    if (keymap[e.code]) {
      e.preventDefault()
      if (!input.keys.has(e.code)) {
        input.keys.add(e.code)
        if (['left', 'right', 'lookUp', 'lookDown'].includes(keymap[e.code])) setTrack(false)
        readInput()
      }
    }
    const fn = {
      KeyC: perspective,
      KeyN: shift,
      KeyF: snap,
      KeyZ: zoom,
      KeyR: rise,
      KeyT: () => setTrack(!controls.track),
    }[e.code]
    if (fn && !e.repeat) {
      e.preventDefault()
      fn()
    }
  })
  on(window, 'keyup', (e) => {
    if (input.keys.delete(e.code)) readInput()
  })
  function capture(best) {
    shot = false
    until = s.t + 2.45
    if (!best.stars) {
      notice =
        best.distance < 1.6 || best.width > 0.95
          ? 'Give the animal more room'
          : 'Center a subject and move closer'
      return
    }
    const id = entry(best.i),
      old = state.surveys[id],
      gain = photoValue(old, best.stars)
    const keep = !old || best.stars >= old.stars || !readPhoto(id)
    const saved = keep && savePhoto(id, imageFromCanvas(canvas))
    if (keep) {
      state.surveys[id] = {
        stars: Math.max(old?.stars || 0, best.stars),
        depth: +(-s.pos.y).toFixed(1),
        when: Date.now(),
      }
      state.credits += gain
      save()
    }
    notice =
      (keep ? (saved ? 'Saved' : 'Saved for this session') : 'Best shot kept') +
      ' · ' +
      best.target.name +
      (gain ? ' · +' + gain + ' credits' : '')
    output.mixer?.cue('good')
    $('finder').animate(
      [
        { opacity: 0.1, transform: 'translate(-50%,-50%) scale(.89)' },
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1)' },
      ],
      { duration: 290 },
    )
  }
  function frame(now) {
    const dt = clamp((now - stamp) / 1000, 0.001, 0.11)
    stamp = now
    s.tick(dt, controls)
    view.render(dt)
    if (
      curtain.isConnected &&
      ((view.sea.tex.image &&
        view.bed.material.uniforms.grit.value.image &&
        (!view.bed.material.uniforms.rock || view.bed.material.uniforms.rock.value.image)) ||
        now - loadedAt > 5000)
    )
      curtain.remove()
    const current = view.inspect(controls.subject)
    const best = [current, ...[0, 1, 2].filter((i) => i !== current.i).map((i) => view.inspect(i))].sort(
      (a, b) => b.stars - a.stars,
    )[0]
    if (shot) capture(best)
    const stars = site.species.reduce((sum, _, i) => sum + (state.surveys[entry(i)]?.stars || 0), 0)
    text('sCount', stars + ' / 9 stars')
    text('sAnimal', current.target.name)
    text(
      'sRange',
      current.distance.toFixed(1) + ' m · ' + starText(state.surveys[entry(current.i)]?.stars || 0),
    )
    text('sDepth', (s.surface ? 0 : -s.pos.y).toFixed(1) + ' m')
    text('sSpeed', s.speed.toFixed(2) + ' m/s')
    text('sRise', s.surface && !s.recovering ? 'Dive' : 'Surface')
    text('sReserve', Math.round(s.energy) + '%')
    $('sCharge').style.width = s.energy + '%'
    $('sCharge').style.background = s.energy < 23 ? '#ffad7a' : ''
    const show = notice && s.t < until
    text('grade', s.surface ? 'Surface' : view.trail ? 'Chase view' : starText(best.stars))
    text(
      'tip',
      show
        ? notice
        : s.ascending
          ? 'Returning to surface'
          : s.escaped
            ? controls.track ? 'Swim back toward the subject' : 'Edge of swim area · Tap Track to turn back'
            : s.surface
              ? s.energy < 100
                ? 'Surface · recovering'
                : 'Full reserve · use Dive or E to descend'
              : s.energy < 22
                ? 'Low reserve · surface to recover'
                : view.trail
                  ? 'Press Photo to use the lens'
                  : !controls.track && current.stars === 0
                    ? 'Drag to look · Track to find subject'
                    : !current.clear
                      ? view.sea.shelf && current.distance > view.dive.site.vis
                        ? 'Beyond visibility · swim closer'
                        : 'Move above the ridge'
                      : current.distance < 1.6 || current.width > 0.95
                        ? 'Back up or zoom out'
                        : best.stars === 3
                          ? 'Take the shot'
                          : current.width < 0.21
                            ? 'Swim closer or zoom in'
                            : best.stars
                              ? 'Wait for a side view'
                              : 'Center the animal',
    )
    $('finder').hidden = view.trail || s.surface
    $('finder').classList.toggle('locked', best.stars > 0)
    $('sSwim').classList.toggle('pressed', !!controls.swim)
    if (output.mixer)
      output.mixer.update(
        Object.assign(soundState, {
          site: view.dive.site,
          t: s.t,
          phase: s.surface ? 'ready' : 'swim',
          cycle: s.cycle,
          drive: s.power,
          depth: -s.pos.y,
          energy: s.energy,
        }),
        0,
      )
    scheduled = requestAnimationFrame(frame)
  }
  scheduled = requestAnimationFrame(frame)
  watchPlay({
    signal: abort.signal,
    active: () => !paused,
    pause,
    releaseKeys() {
      input.keys.clear()
      readInput()
    },
  })
  return () => {
    stop()
    return true
  }
}
