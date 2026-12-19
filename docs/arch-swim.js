// An untimed scenic swim. This space is deliberately separate from the
// competition model. No dive profile, respiratory clock or performance score.
import * as T from './assets/three.module.min.js'
import { V, Sea } from './ocean.js'
import { Athlete } from './diver.js'
import { sharedRenderer, releaseTree, plankton, fishSchool } from './scene.js'
import { archReef, section, archSpan } from './arch.js'
import { clamp, smooth, mix } from './engine.js'
import { sites } from './world.js'
import { FrameBudget } from './performance.js'
import { watchPlay } from './play-focus.js'
import { icon } from './icons.js'

const { sin, cos, atan2, hypot, PI } = Math
const { near, far } = archSpan
const up = V(0, 1, 0)
const arc = (x) => atan2(sin(x), cos(x))
const bonus = 120
const exit = far + 5
const start = near - 11

// Keep a wider margin for the whole athlete than for a point camera.
// Widen the envelope once clear of the overhang on either side.
export function confine(point, margin = 1.65) {
  const s = -point.z
  const { x, y, w, h } = section(s)
  const outside = Math.max(0, near - 4 - s, s - far - 4)
  const dx = point.x - x,
    dy = point.y - y
  const radius = hypot(dx / (0.756 * w - margin + outside * 0.46), dy / (0.797 * h - margin + outside * 0.63))
  if (radius > 1) {
    point.x = x + dx / radius
    point.y = y + dy / radius
  }
  return radius
}

export class ArchSwim {
  pos = V(0.24, -63.5, -0.1)
  forward = V(0, 0, -1)
  velocity = V()
  t = 0
  yaw = 0
  pitch = 0
  heading = 0
  incline = 0
  cruise = 0
  turn = 0
  cycle = 0.19
  power = 0
  crossed = false
  returned = false
  get progress() {
    return clamp((-this.pos.z - start) / (exit - start))
  }
  steer(yaw, pitch) {
    this.cruise = 0
    this.heading = arc(this.heading + yaw)
    this.incline = clamp(this.incline + pitch, -1.12, 1.12)
  }
  reverse() {
    this.heading = arc(this.heading + PI)
    this.incline = 0
    this.cruise = -this.cruise
  }
  toggleCruise() {
    this.cruise = this.cruise
      ? 0
      : this.progress >= 1
        ? -1
        : this.progress <= 0
          ? 1
          : cos(this.heading) >= 0
            ? 1
            : -1
  }
  step(dt, drive = 0) {
    this.t += dt
    const p = this.pos
    if (this.cruise) {
      const look = this.cruise * 5
      const { x, y } = section(-p.z + look)
      this.heading = atan2(x - p.x, look)
      this.incline = atan2(y + 4 - p.y, hypot(x - p.x, look))
      // Allow the turn to carry through before resuming thrust.
      drive = smooth(cos(this.heading - this.yaw))
    }
    const diff = arc(this.heading - this.yaw)
    this.turn = mix(this.turn, clamp(diff * 2, -1, 1), 1 - Math.exp(-dt * 4))
    this.yaw = arc(this.yaw + clamp(diff * (1 - Math.exp(-dt * 5)), -dt * 2.38, dt * 2.38))
    this.pitch = mix(this.pitch, this.incline, 1 - Math.exp(-dt * 5))
    this.forward.set(sin(this.yaw) * cos(this.pitch), sin(this.pitch), -cos(this.yaw) * cos(this.pitch))
    this.power = mix(this.power, Math.abs(drive), 1 - Math.exp(-dt * (drive ? 4.8 : 2.7)))
    this.cycle += dt * (0.114 + 0.61 * this.power)
    const alpha = 1 - Math.exp(-dt * (drive ? 2.1 : 1.06))
    this.velocity
      .multiplyScalar(1 - alpha)
      .addScaledVector(this.forward, (drive < 0 ? 0.83 : 1.84) * drive * alpha)
    p.addScaledVector(this.velocity, dt)
    p.z = clamp(p.z, -exit - 7, 3)
    confine(p)
    if (-p.z >= exit) {
      if (this.cruise > 0) this.cruise = 0
      if (!this.crossed) {
        this.crossed = true
        return 'sea'
      }
    }
    if (-p.z <= start) {
      if (this.cruise < 0) this.cruise = 0
      if (this.crossed && !this.returned) {
        this.returned = true
        return 'hole'
      }
    }
    return ''
  }
}

export function discoverArch(state) {
  if (state.archVisited) return 0
  state.archVisited = true
  state.credits += bonus
  return bonus
}

class ArchView {
  constructor(host, state, kit, style) {
    this.host = host
    this.state = state
    this.style = style
    this.low = state.quality === 'Low'
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(55, 1, 0.035, 160)
    this.dive = { site: sites[1] }
    this.sea = new Sea(this.scene, this.dive.site)
    this.sea.u.dusk.value = state.lighting === 'Dusk' ? 0.37 : state.lighting === 'Low light' ? 0.57 : 0
    this.renderer = sharedRenderer()
    const canvas = this.renderer.domElement
    host.prepend(canvas)
    canvas.onpointerdown =
      canvas.onpointerup =
      canvas.onlostpointercapture =
      canvas.onwheel =
      canvas.onpointermove =
      canvas.ondblclick =
        null
    archReef(this)
    this.actor = new Athlete(this.scene, this.sea, kit)
    this.mode = 0
    this.budget = new FrameBudget(host, state)
    plankton(this)
    fishSchool(this, true)
    this.resize()
  }
  resize() {
    const w = (this.w = this.host.clientWidth || innerWidth),
      h = (this.h = this.host.clientHeight || innerHeight)
    this.camera.aspect = w / h
    this.camera.fov = 51 + clamp(1 - w / h) * 48
    this.camera.updateProjectionMatrix()
    this.renderer.setPixelRatio(this.budget.density(w, h, this.state.quality, devicePixelRatio || 1))
    this.renderer.setSize(w, h, false)
  }
  render(s) {
    if (this.w !== this.host.clientWidth || this.h !== this.host.clientHeight) this.resize()
    const { camera: c, actor: a, mode } = this,
      { pos: p, forward: dir, t } = s
    const side = V().crossVectors(dir, up).normalize()
    const lift = V().crossVectors(side, dir).normalize()
    const tilt = this.state.motion ? s.turn : 0
    const bob = this.state.motion ? 0.034 * sin(t * 1.58) : 0
    a.root.visible = mode !== 1
    a.root.position.copy(p).addScaledVector(lift, bob)
    a.root.quaternion.setFromRotationMatrix(
      new T.Matrix4().makeBasis(side.clone().negate(), dir, lift.clone().negate()),
    )
    a.root.rotateY(tilt * 0.39)
    a.root.rotateX(0.039 * sin(t * 3) * s.power)
    a.animate({
      style: this.style,
      cycle: s.cycle,
      power: s.power,
      time: t,
      flow: clamp(s.velocity.length() / 1.45),
      pool: true,
    })
    c.up
      .copy(lift)
      .addScaledVector(side, tilt * 0.056)
      .normalize()
    c.position.copy(p).addScaledVector(lift, bob * 0.5)
    const aim = p.clone()
    const portrait = smooth((1 - c.aspect) / 0.5)
    if (mode === 0) {
      c.position
        .addScaledVector(dir, -4.44)
        .addScaledVector(lift, 0.92)
        .addScaledVector(side, 1.25 - 0.45 * portrait)
      aim
        .addScaledVector(dir, 2.2)
        .addScaledVector(side, 0.63 - 0.26 * portrait)
        .addScaledVector(lift, 0.19)
    } else if (mode === 1) {
      aim.addScaledVector(dir, 5)
    } else {
      const distance = Math.max(3.66, 1.98 / (c.aspect * Math.tan((c.fov * PI) / 360)))
      c.position.addScaledVector(side, -distance).addScaledVector(dir, -0.85).addScaledVector(lift, 0.48)
      aim.addScaledVector(dir, -0.26)
    }
    confine(c.position, 0.22)
    c.lookAt(aim)
    this.sea.update(t, -p.y, c)
    this.sea.top.visible = false
    this.school(t, -p.y)
    this.particles.visible = this.state.motion
    this.renderer.render(this.scene, c)
    if (this.budget.sample(performance.now())) this.resize()
  }
  destroy() {
    this.budget.dispose()
    releaseTree(this.scene)
    this.renderer.renderLists.dispose()
    this.renderer.domElement.remove()
  }
}

export function exploreArch(host, state, kit, style, save, done, audio) {
  const s = new ArchSwim(),
    view = new ArchView(host, state, kit, style)
  const canvas = view.renderer.domElement
  const sound = { phase: 'swim', protocol: 0, e: { style }, energy: 100 }
  const bindings = new AbortController()
  const on = (element, event, handler) =>
    element.addEventListener(event, handler, { signal: bindings.signal })
  const tool = (id, name, glyph) =>
    '<button type="button" class="icon" id="' +
    id +
    '" title="' +
    name +
    '" aria-label="' +
    name +
    '">' +
    icon(glyph) +
    '</button>'
  host.insertAdjacentHTML(
    'beforeend',
    `
    <div class="shade"></div>
    <div id="hud" class="arch">
      <div class="diveHead">
        <div><strong>The Arch</strong><small>Dahab, Egypt</small></div>
        <div class="tools">
          ${tool('aView', 'Change camera (C)', 'eye')}
          ${tool('aPhoto', 'Save photo (F)', 'camera')}
          ${tool('aPause', 'Pause (P)', 'pause')}
          ${tool('aExit', 'Exit swim', 'close')}
        </div>
      </div>
      <div class="archTrail">
        <div><span>Blue Hole</span><span>The Arch</span><span>Red Sea</span></div>
        <div class="archLine"><i></i></div>
      </div>
      <div class="archDeck">
        <div id="aInfo" role="status"></div>
        <div class="command">
          <button type="button" id="aCruise" class="secondary">Cruise</button>
          <button type="button" id="aSwim" class="primary">${icon('fin', 20)}Swim <kbd>W</kbd></button>
          <button type="button" id="aTurn" class="secondary" title="Turn around (R)" aria-label="Turn around (R)">${icon('rotate', 20)}</button>
        </div>
      </div>
    </div>
    <div id="sPause" hidden>
      <div class="panel stack">
        <div class="label">Dahab · Egypt</div><h2>The Arch</h2>
        <p>Drag or use the arrow keys to steer. Hold Swim or W to move. S moves back. Cruise guides you through the passage. Drag to take over.</p>
        <p>R turns around. C changes camera. F saves a photo.</p>
        <small>This is a fictional, untimed swim. Breathe normally while playing. The scenery is not a dive plan.</small>
        <div class="buttons"><button class="primary" id="aResume">Resume</button><button class="secondary" id="aLeave">Exit swim</button></div>
      </div>
    </div>`,
  )
  const find = (sel) => host.querySelector(sel)
  const hud = find('#hud'),
    pausePanel = find('#sPause'),
    swim = find('#aSwim'),
    cruise = find('#aCruise'),
    info = find('#aInfo'),
    bar = find('.archLine i')
  const labels = Array.from(host.querySelectorAll('.archTrail span'))
  const keys = new Set()
  let manual = null,
    drag = null,
    paused = false,
    closed = false,
    prev = 0,
    frame
  let notice = '',
    until = 0,
    leg = -1
  const say = (msg, seconds = 2.4) => {
    notice = msg
    until = s.t + seconds
  }
  function stopInput() {
    manual = drag = null
    keys.clear()
  }
  function exitSwim() {
    if (closed) return
    closed = true
    bindings.abort()
    cancelAnimationFrame(frame)
    audio?.mute()
    view.destroy()
    host.replaceChildren()
    done()
  }
  function pause(value, background = false) {
    if (paused === value || closed) return
    paused = value
    stopInput()
    pausePanel.hidden = !paused || background
    hud.hidden = paused && !background
    if (paused) {
      cancelAnimationFrame(frame)
      view.budget.suspend()
      audio?.mute()
      if (!background) find('#aResume').focus()
    } else {
      audio?.wake()
      prev = 0
      frame = requestAnimationFrame(tick)
    }
  }
  function changeView() {
    view.mode = (view.mode + 1) % 3
    say(['Chase camera', 'First person', 'Side camera'][view.mode], 1.25)
  }
  function photo() {
    view.render(s)
    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/jpeg', 0.95)
    a.download = 'One-Breath-Dahab-Arch.jpg'
    a.click()
    say('Photo captured')
  }
  function reverse() {
    s.reverse()
    say('Turning around', 1.4)
  }
  function toggle() {
    s.toggleCruise()
    until = 0
  }
  for (const [id, action] of Object.entries({
    aView: changeView,
    aPhoto: photo,
    aExit: exitSwim,
    aPause: () => pause(true),
    aResume: () => pause(false),
    aLeave: exitSwim,
    aTurn: reverse,
    aCruise: toggle,
  }))
    on(find('#' + id), 'click', action)
  on(canvas, 'pointerdown', (e) => {
    if (paused || drag) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  })
  on(canvas, 'pointermove', (e) => {
    if (drag?.id !== e.pointerId) return
    const scale = 3.3 / Math.min(view.w, view.h)
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y
    if (dx || dy) s.steer(dx * scale, -dy * scale)
    drag.x = e.clientX
    drag.y = e.clientY
  })
  on(canvas, 'lostpointercapture', (e) => {
    if (drag?.id === e.pointerId) drag = null
  })
  on(swim, 'pointerdown', (e) => {
    if (paused || manual !== null) return
    e.preventDefault()
    swim.setPointerCapture(e.pointerId)
    manual = e.pointerId
    s.cruise = 0
    audio?.wake()
  })
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    on(swim, event, (e) => {
      if (e.pointerId === manual) manual = null
    })
  const shortcuts = { KeyC: changeView, KeyR: reverse, KeyF: photo, KeyG: toggle }
  const held = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
  on(document, 'keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    const k = e.code
    if (k === 'Escape' || k === 'KeyP') {
      if (!e.repeat) pause(!paused)
      return
    }
    if (paused) return
    if (shortcuts[k] && !e.repeat) shortcuts[k]()
    if (held.includes(k)) {
      if (k === 'Space' && e.target.tagName === 'BUTTON' && e.target !== swim) return
      e.preventDefault()
      keys.add(k)
      s.cruise = 0
    }
  })
  on(document, 'keyup', (e) => keys.delete(e.code))
  on(host, 'pointerdown', () => {
    if (!paused) audio?.wake()
  })
  function updateHUD(driving) {
    const legNow = -s.pos.z < near ? 0 : -s.pos.z > far ? 2 : 1
    if (leg !== legNow) {
      leg = legNow
      labels.forEach((el, i) => el.classList.toggle('current', leg === i))
    }
    bar.style.transform = 'scaleX(' + s.progress.toFixed(4) + ')'
    const cruiseLabel = s.cruise ? 'Stop' : s.progress >= 1 ? 'Return' : 'Cruise'
    if (cruise.textContent !== cruiseLabel) cruise.textContent = cruiseLabel
    swim.classList.toggle('pressed', driving)
    const hint =
      s.t < until
        ? notice
        : s.cruise
          ? 'Cruising · Drag to take over'
          : s.progress >= 1
            ? 'Open water · Return to swim back'
            : s.progress <= 0 && s.returned
              ? 'Back in the Blue Hole'
              : driving
                ? 'Drag to steer'
                : s.t < 5 && s.progress === 0
                  ? 'Untimed swim · Hold Swim or tap Cruise'
                  : 'Drag to steer · Hold Swim to move'
    if (info.textContent !== hint) info.textContent = hint
  }
  function tick(now) {
    if (paused || closed) return
    const dt = prev ? clamp((now - prev) / 1000, 0, 0.085) : 0
    prev = now
    const key = (...codes) => Number(codes.some((k) => keys.has(k)))
    const yaw = key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft')
    const pitch = key('ArrowUp') - key('ArrowDown')
    if (yaw || pitch) s.steer(1.52 * yaw * dt, 1.02 * pitch * dt)
    const drive = (manual !== null ? 1 : key('KeyW', 'Space')) - key('KeyS')
    const milestone = s.step(dt, drive)
    if (milestone === 'sea') {
      const credits = discoverArch(state)
      if (credits) save()
      say('Red Sea' + (credits ? ' · +' + credits + ' credits' : ' · Across the Arch'), 3.65)
    } else if (milestone === 'hole') say('Back in the Blue Hole', 3.3)
    audio?.update(Object.assign(sound, { t: s.t, depth: -s.pos.y, drive: s.power, cycle: s.cycle }), 0)
    updateHUD(Boolean(drive))
    view.render(s)
    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)
  watchPlay({
    signal: bindings.signal,
    active: () => !paused && !closed,
    pause,
    releaseKeys: () => keys.clear(),
  })
  return () => {
    exitSwim()
    return true
  }
}
