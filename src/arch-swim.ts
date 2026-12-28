// An untimed scenic swim. This space is deliberately separate from the
// competition model. No dive profile, respiratory clock or performance score.
import * as T from 'three'
import { signedCopy } from './address.ts'
import { V, Sea } from './ocean.ts'
import { Athlete } from './diver.ts'
import { sharedRenderer, releaseTree, plankton, fishSchool } from './scene.ts'
import { lightGraphics } from './graphics.ts'
import { archReef, section, archSpan } from './arch.ts'
import { sceneryView } from './visibility.ts'
import { ArchLens } from './arch-optics.ts'
import { clamp, smooth, mix } from './engine.ts'
import { sites } from './world.ts'
import { FrameBudget } from './performance.ts'
import { watchPlay } from './play-focus.ts'
import { SwimInput } from './swim-input.ts'
import { icon } from './icons.ts'

const { sin, cos, atan2, hypot, PI } = Math
const { near, far } = archSpan
const up = V(0, 1, 0)
const arc = (x) => atan2(sin(x), cos(x))
const bonus = 120
const exit = far + 5
const start = near - 11

// Leave the full span of a flexing monofin visible in narrow split views.
export function archFov(aspect) {
  return 35.5 + clamp(1 - aspect) * 39 + Math.max(0, 0.36 - aspect) * 75
}

// Keep a wider margin for the whole athlete than for a point camera.
// Widen the envelope once clear of the overhang on either side.
export function confine(point, margin = 2.96) {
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
  declare mono: boolean

  constructor(style = 'mono') {
    this.mono = style === 'mono'
  }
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
  // Wait broadside in the water, then pivot into the first stroke.
  launchTime = null
  stalled = 0
  previous = V()
  get launchAge() {
    return this.launchTime == null ? 0 : this.t - this.launchTime
  }
  get readyAngle() {
    return 0.95 * (1 - smooth(this.launchAge / 1.72))
  }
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
    if (this.launchTime == null && (drive || diff || this.incline)) this.launchTime = this.t - dt
    this.turn = mix(this.turn, clamp(diff * 2, -1, 1), 1 - Math.exp(-dt * 4))
    this.yaw = arc(this.yaw + clamp(diff * (1 - Math.exp(-dt * 5)), -dt * 2.38, dt * 2.38))
    this.pitch = mix(this.pitch, this.incline, 1 - Math.exp(-dt * 5))
    this.forward.set(sin(this.yaw) * cos(this.pitch), sin(this.pitch), -cos(this.yaw) * cos(this.pitch))
    const alpha = 1 - Math.exp(-dt * (drive ? 2.1 : 1.06))
    // A working blade transfers momentum in pulses. In a monofin the
    // two strokes are asymmetric. Inertia filters both before they reach
    // the body and releasing the control leaves an unpowered glide.
    const phase = 2 * PI * this.cycle
    const load = this.mono ? .14 * cos(2 * phase - 2.64) + .061 * sin(phase - .67)
                           : .095 * cos(2 * phase - 1.87)
    const thrust = 1 + this.power * load
    this.velocity
      .multiplyScalar(1 - alpha)
      .addScaledVector(this.forward, (drive < 0 ? 0.83 : 1.84) * drive * alpha * thrust)
    this.previous.copy(p)
    p.addScaledVector(this.velocity, dt)
    p.z = clamp(p.z, -exit - 7, 3)
    const edge = confine(p) > 1 || p.z === -exit - 7 || p.z === 3
    // Only the surviving component can drive the wake, the fins and audio.
    // Preserve tangential momentum on a glancing impact with the wall.
    if (edge && dt) this.velocity.subVectors(p, this.previous).divideScalar(dt)
    const speed = this.velocity.length()
    const effort = Math.abs(drive) * (edge ? smooth(speed / 0.76) : 1)
    this.stalled = edge && drive && speed < 0.22 ? this.stalled + dt : 0
    this.power = mix(this.power, effort, 1 - Math.exp(-dt * (effort ? 4.8 : 2.7)))
    this.cycle += dt * (0.114 + 0.61 * this.power)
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

export class ArchView {
  declare school: (time: number, depth: number) => void
  declare particles: T.Points
  declare host: HTMLElement
  declare state: ReturnType<typeof import('./equipment.ts').fresh>
  declare style: string
  declare low: boolean
  declare scene: T.Scene
  declare camera: T.PerspectiveCamera
  declare dive: { site: typeof sites[number] }
  declare sea: Sea
  declare renderer: T.WebGLRenderer
  declare lens: ArchLens
  declare actor: Athlete
  declare mode: number
  declare budget: FrameBudget
  declare frameScenery: (camera: T.Camera, mirror?: boolean, dryLens?: boolean) => void
  declare w: number
  declare h: number
  declare restFov: number
  declare shaded: boolean

  constructor(host, state, kit, style) {
    this.host = host
    this.state = state
    this.style = style
    this.renderer = sharedRenderer()
    this.low = lightGraphics() || state.quality === 'Low'
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(55, 1, 0.035, 160)
    this.dive = { site: sites[1] }
    this.sea = new Sea(this.scene, this.dive.site)
    this.sea.u.dusk.value = state.lighting === 'Dusk' ? 0.37 : state.lighting === 'Low light' ? 0.57 : 0
    this.lens = new ArchLens(this.low)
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
    plankton(this, true)
    fishSchool(this, true)
    this.frameScenery = sceneryView(this.scene)
    this.resize()
  }
  resize() {
    const w = (this.w = this.host.clientWidth || innerWidth),
      h = (this.h = this.host.clientHeight || innerHeight)
    this.camera.aspect = w / h
    this.camera.fov = this.restFov = archFov(this.camera.aspect)
    this.camera.updateProjectionMatrix()
    const ratio = this.budget.density(w, h, this.state.quality, devicePixelRatio || 1)
    this.renderer.setDrawingBufferSize(w, h, ratio)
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
    a.root.rotateZ(-s.readyAngle)
    a.root.rotateX(s.readyAngle * 0.104)
    const phase = 2 * PI * s.cycle
    const mono = this.style === 'mono'
    // Follow the same kick as the spine. An independent pitch cycle
    // would eventually oppose a stroke or rock the swimmer out of phase.
    a.root.rotateX((mono ? .047 * sin(phase + 2.11) : .023 * sin(phase * 2)) * s.power)
    a.animate({
      style: this.style,
      cycle: s.cycle,
      power:
        s.power + (this.state.motion ? s.readyAngle * (0.118 + 0.037 * sin(t * 1.46)) * (1 - s.power) : 0),
      time: t,
      flow: clamp(s.velocity.length() / 1.45),
      bank: .55 * tilt,
      glance: .09 * tilt,
      pool: false,
    })
    if (!this.shaded) {
      // The monofin is built on the first pose. The dedicated swim has
      // its own Sea instance, so this cannot dim regular depth attempts.
      a.root.traverse((part) => {
        if (part instanceof T.Mesh && part.material instanceof T.ShaderMaterial) part.material.defines.ARCH_SWIM = 1
      })
      this.shaded = true
    }
    c.up
      .copy(lift)
      .addScaledVector(side, tilt * 0.056)
      .normalize()
    c.position.copy(p).addScaledVector(lift, bob * 0.5)
    const aim = p.clone()
    const portrait = smooth((1 - c.aspect) / 0.5)
    if (mode === 0) {
      const sway = this.state.motion ? 0.072 * sin(0.73 * t) + 0.038 * sin(t * 1.47) : 0
      const launched = smooth(s.launchAge / 4)
      // Looking back through the return opening reverses the sight line.
      // Stay closer to level on either approach, then dip under the fin
      // once the far lip has cleared the swimmer's silhouette.
      const approach = mix(1 - s.progress, s.progress, 0.5 - 0.5 * dir.z)
      const through = smooth((approach - .09) / .49)
      // Keep a three-quarter angle in a narrow frame, but point closer to
      // the swimmer so the outside edge of a wide blade clears the screen.
      const sidestep = launched * (2 - launched)
      const framing = .55 + sidestep * ((mono ? .785 : .63) + through * (1.45 - 1.27 * portrait)) + sway
      c.position
        .addScaledVector(dir, -9.8 + 3.76 * launched)
        .addScaledVector(lift, -1.32 + (1.42 - 1.77 * through) * launched + .5 * sway)
        .addScaledVector(side, framing)
      aim
        .addScaledVector(dir, 3.8)
        .addScaledVector(side, (-.24 - launched * (.064 + .21 * portrait)) * framing)
        .addScaledVector(lift, 0.02 + launched * (0.47 + 0.45 * through - 0.08 * portrait))
    } else if (mode === 1) {
      aim.addScaledVector(dir, 5).addScaledVector(lift, 0.39)
    } else {
      const distance = Math.max(4.48, 1.81 / (c.aspect * Math.tan((this.restFov * PI) / 360)))
      const torso = dir.clone().applyAxisAngle(lift, s.readyAngle)
      const flank = side.clone().applyAxisAngle(lift, s.readyAngle)
      c.position.addScaledVector(flank, -distance).addScaledVector(torso, -1.85).addScaledVector(lift, -.74)
      aim.addScaledVector(torso, -0.26)
    }
    // A turn away from the wall shortens the camera arm. Ease back toward
    // the athlete and fit the blade as the rock pushes the camera inward.
    const desired = c.position.clone()
    const limited = confine(c.position, 0.22) > 1
    let fov = this.restFov
    if (limited && mode !== 1) {
      const room = c.position.distanceTo(p)
      const squeeze = smooth((desired.distanceTo(p) - room) / 1.32)
      aim.lerp(p, smooth(desired.distanceTo(c.position) / 1.32))
      const radius = mode === 2 ? 1.9 : 1.78
      const tangent =
        radius / (Math.sqrt(Math.max(0.1, room * room - radius * radius)) * Math.min(c.aspect, 1))
      fov = mix(fov, Math.max(fov, (Math.atan(tangent) * 360) / PI), squeeze)
    }
    if (c.fov !== fov) {
      c.fov = fov
      c.updateProjectionMatrix()
    }
    c.lookAt(aim)
    this.sea.update(t, -p.y, c)
    this.sea.top.visible = false
    this.school(t, -p.y)
    this.particles.visible = this.state.motion
    this.frameScenery?.(c)
    this.lens.render(this.renderer, this.scene, c, this.state.motion ? t : 0)
    if (this.budget.sample(performance.now())) this.resize()
  }
  destroy() {
    this.budget.dispose()
    this.lens.dispose()
    releaseTree(this.scene)
    this.renderer.renderLists.dispose()
    this.renderer.domElement.remove()
  }
}

export function exploreArch(host, state, kit, style, save, done, bindSound) {
  const s = new ArchSwim(style),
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
          ${tool('playSound', 'Sound', 'sound')}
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
  const labels = Array.from<HTMLElement>(host.querySelectorAll('.archTrail span'))
  const input = new SwimInput()
  const { keys } = input
  let drag = null,
    paused = false,
    closed = false,
    prev = 0,
    frame
  const output = bindSound(() => !paused)
  let notice = '',
    until = 0,
    leg = -1
  const say = (msg, seconds = 2.4) => {
    notice = msg
    until = s.t + seconds
  }
  function stopInput() {
    drag = null
    input.reset()
  }
  function exitSwim() {
    if (closed) return
    closed = true
    bindings.abort()
    cancelAnimationFrame(frame)
    view.destroy()
    host.replaceChildren()
    done()
  }
  function pause(value, background = false) {
    if (paused === value || closed) return
    paused = value
    output.sync()
    stopInput()
    pausePanel.hidden = !paused || background
    hud.hidden = paused && !background
    if (paused) {
      cancelAnimationFrame(frame)
      view.budget.suspend()
      if (!background) find('#aResume').focus()
    } else {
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
    a.href = signedCopy(canvas).toDataURL('image/jpeg', 0.95)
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
  input.bind(swim, {
    enabled: () => !paused,
    press() {
      s.cruise = 0
    },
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
      if (k === 'Space' && e.target !== swim && e.target.matches?.('button:focus-visible')) return
      e.preventDefault()
      keys.add(k)
      s.cruise = 0
    }
  })
  on(document, 'keyup', (e) => keys.delete(e.code))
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
          : s.stalled > 0.55
            ? 'Turn around or change direction'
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
    const drive = Number(input.forward) - key('KeyS')
    const milestone = s.step(dt, drive)
    if (milestone === 'sea') {
      const credits = discoverArch(state)
      if (credits) save()
      say('Red Sea' + (credits ? ' · +' + credits + ' credits' : ' · Across the Arch'), 3.65)
    } else if (milestone === 'hole') say('Back in the Blue Hole', 3.3)
    output.mixer?.update(Object.assign(sound, { t: s.t, depth: -s.pos.y, drive: s.power, cycle: s.cycle }), 0)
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
