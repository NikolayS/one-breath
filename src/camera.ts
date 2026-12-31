import { icon } from './icons.ts'
import { clamp, clock, raceClock, pretty, distanceText } from './engine.ts'

export const broadcastButton =
  '<button class="icon broadcastSwitch" aria-label="Broadcast camera" aria-pressed="false" title="Broadcast camera (B)">' +
  icon('broadcast') +
  '</button>'

// The scoreboard reads the same game clock as the controls, including
// recorded actions in a replay. It is never drawn into a saved photograph.
export function broadcastDisplay(scene, film = false) {
  const area = scene.host.querySelector(film ? '.film' : '#hud')
  const button = area.querySelector('.broadcastSwitch')
  const panel = document.createElement('div')
  panel.className = 'program'
  panel.innerHTML =
    '<div class="station"><b>One Breath</b><span></span></div>' +
    '<div class="venueName"></div><div class="broadcastEvent"></div>' +
    '<div class="telemetry"><div><small></small><strong></strong></div><div><small>Time</small><strong></strong></div></div>' +
    '<div class="broadcastPhase"></div>'
  area.append(panel)
  const d = scene.dive
  const instruments = !film && area.querySelector('.instruments')
  panel.querySelector('.venueName').textContent = d.site.name
  panel.querySelector('.broadcastEvent').textContent =
    d.code + '  /  ' + (d.sta ? 'Target ' : d.pool ? 'Distance ' : 'Announced ') + pretty(d.code, d.target)
  const label = panel.querySelector('.station span')
  const phase = panel.querySelector('.broadcastPhase')
  const [distance, elapsed] = panel.querySelectorAll('.telemetry strong')
  panel.querySelector('.telemetry small').textContent = d.sta ? 'Target' : d.pool ? 'Distance' : 'Depth'
  let enabled
  function write(node, value) {
    if (node.textContent !== value) node.textContent = value
  }
  return function update() {
    const active = !!scene.feed
    if (active !== enabled) {
      area.classList.toggle('airing', active)
      button.setAttribute('aria-pressed', String(active))
      enabled = active
    }
    if (!active) return
    // Anchor the live station below the actual readouts, whose height
    // changes with the dive, display preference and device orientation.
    if (instruments) {
      const home = ['ready', 'count', 'protocol'].includes(d.phase) ? area : instruments
      if (panel.parentElement !== home) home.append(panel)
    }
    write(label, scene.feed)
    if (!film) return
    write(distance, d.sta ? clock(d.target) : distanceText(d) + ' m')
    write(elapsed, d.blockStart ? raceClock(d.t) : clock(d.t))
    const speed = Math.abs(d.v).toFixed(2) + ' m/s'
    const status =
      d.phase === 'count'
        ? (d.blockStart ? 'Horn in ' : 'Official top in ') + Math.ceil(d.count)
        : d.phase === 'protocol' && d.blockStart ? d.d >= d.target ? 'Pad touch' : 'Early stop'
        : d.phase === 'protocol'
          ? ['Surface protocol', d.gear?.clip ? 'Face clear' : 'Mask off', 'OK signal', '“I’m OK”'][d.protocol]
          : d.phase === 'plate'
            ? 'Bottom plate'
            : d.phase === 'wall'
              ? 'Wall'
              : d.sta
                ? 'Static apnea'
                : d.pool
                  ? 'Length ' + (d.laps + 1) + '  ·  ' + speed
                  : (d.up ? 'Ascent' : d.b > 0.08 && d.drive < 0.16 && d.v > 0.2 ? 'Freefall' : 'Descent') +
                    '  ·  ' +
                    speed
    write(phase, status)
  }
}

export const photoButton =
  '<button class="icon photoLaunch" aria-label="Photo mode" title="Photo mode (H)">' +
  icon('full') +
  '</button>'

export const revealButton =
  '<button type="button" class="chip showControls">' + icon('sliders', 17) + 'Show controls</button>'

// The live surface view and the replay use the same touch and camera controls.
// A session owns one canvas at a time. No listeners on window survive a dive.
export function bindCamera(scene, { canMove, canShoot, onMove, wake, freeze, resume }: {
  canMove: () => boolean, canShoot: () => boolean,
  onMove?: () => void, wake?: () => void, freeze?: () => void, resume?: () => void
}) {
  const { host, renderer, dive } = scene
  const canvas = renderer.domElement
  const launch = host.querySelector('.photoLaunch')
  const bar = document.createElement('div')
  bar.className = 'viewfinder'
  bar.hidden = true
  bar.innerHTML =
    '<div class="photoTools" role="group" aria-label="Photo controls">' +
    revealButton +
    '<button class="chip" title="Switch between orbiting the diver and looking around" id="aimLens">' +
    icon('rotate', 17) +
    '<span>Orbit</span></button>' +
    '<button class="chip" title="Change zoom" id="photoZoom">1×</button>' +
    '<button class="icon" id="resetLens" aria-label="Reset framing" title="Reset framing">' +
    icon('goal', 18) +
    '</button>' +
    '<button class="primary" id="shutter" title="Save photo (F)">' +
    icon('camera', 18) +
    '<span>Save photo</span></button>' +
    '<button class="icon" aria-label="Exit photo mode" title="Exit photo mode (H)" id="closeLens">' +
    icon('close', 19) +
    '</button>' +
    '</div><span class="lensHint" role="status"></span>'
  host.append(bar)
  const get = (q) => bar.querySelector(q),
    hint = get('.lensHint'),
    dial = get('#photoZoom')
  const shutter = get('#shutter')
  let saved, hideTimer
  let tapRadius = 0
  const pointers = new Map<number, { x: number, y: number }>()
  const refresh = () => wake?.()
  const fixed = () => (dive.drift ? dive.drift.eyes : scene.state.view >= 2)
  const blank = () => ({ yaw: 0, pitch: 0, orbit: 0, zoom: 1, free: fixed() })
  function message(text) {
    hint.textContent = text
    hint.hidden = false
    clearTimeout(hideTimer)
    hideTimer = setTimeout(() => {
      hint.hidden = true
    }, 3200)
  }
  function update() {
    const f = scene.framing
    if (f) {
      dial.textContent = +f.zoom.toFixed(1) + '×'
      get('#aimLens').innerHTML =
        icon(f.free ? 'eye' : 'rotate', 17) + '<span>' + (f.free ? 'Look' : 'Orbit') + '</span>'
    }
    refresh()
  }
  function open() {
    if (scene.framing || !canShoot()) return
    pointers.clear()
    saved = { yaw: scene.yaw, pitch: scene.pitch, distance: scene.distance, arrivalTime: scene.arrivalTime }
    scene.framing = blank()
    freeze?.()
    bar.hidden = false
    host.classList.add('framing')
    bar.classList.remove('clear')
    update()
    message('Drag to frame · Pinch or scroll to zoom · Tap to hide or show controls')
  }
  function close() {
    if (!scene.framing) return
    pointers.clear()
    host.classList.remove('framing')
    bar.hidden = true
    clearTimeout(hideTimer)
    Object.assign(scene, saved)
    scene.framing = null
    resume?.()
    refresh()
  }
  function reset() {
    scene.reset()
    scene.arrivalTime = undefined
    if (scene.framing) scene.framing = blank()
    update()
  }
  function zoom(factor) {
    if (scene.framing) {
      const f = scene.framing
      f.zoom = clamp(f.zoom * factor, 0.65, 3)
      dial.textContent = +f.zoom.toFixed(1) + '×'
    } else {
      if (!canMove() || (dive.drift ? dive.drift.eyes : scene.state.view === 2)) return
      onMove?.()
      scene.distance = clamp(scene.distance / factor, 0.57, 1.65)
    }
    refresh()
  }
  function move(dx: number, dy: number) {
    scene.rotate(dx, dy)
    refresh()
  }
  function savePhoto() {
    if (!scene.framing || shutter.disabled) return
    shutter.disabled = true
    const exposure = scene.framing
    const finish = (blob) => {
      shutter.disabled = false
      if (!bar.isConnected || scene.framing !== exposure) return
      if (!blob) {
        message('Photo unavailable. Try another graphics setting.')
        refresh()
        return
      }
      const link = document.createElement('a')
      const stem = dive.site.name.replace(/[^a-zA-Z0-9]+/g, '-').replace(/-+$/, '')
      link.download = 'One-Breath-' + stem + '-' + Date.now() + '.png'
      link.href = URL.createObjectURL(blob)
      host.append(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(link.href), 30000)
      message('Photo ready · PNG')
    }
    try {
      scene.photograph(finish)
    } catch (err) {
      console.error(err)
      finish(null)
    }
  }
  launch.onclick = open
  get('.showControls').onclick = () => bar.classList.remove('clear')
  get('#closeLens').onclick = close
  shutter.onclick = savePhoto
  get('#resetLens').onclick = reset
  dial.onclick = () => {
    const f = scene.framing
    f.zoom = f.zoom < 1 ? 1 : f.zoom < 2 ? 2 : 0.7
    update()
  }
  get('#aimLens').onclick = () => {
    const f = scene.framing
    if (fixed()) {
      message('Drag to look around from the camera position')
      return
    }
    f.free = !f.free
    f.yaw = f.pitch = 0
    message(f.free ? 'Look around from this position' : 'Orbit the diver')
    update()
  }
  const gap = () => {
    const [a, b] = pointers.values()
    return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
  }
  canvas.onpointerdown = (e) => {
    if (!scene.framing && !canMove()) return
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    // A pinch stays a pinch after one finger lifts. Ignore fingertip jitter
    // around the original contact until a real drag starts.
    tapRadius = scene.framing && pointers.size === 1 ? (e.pointerType === 'touch' ? 10 : 4) : 0
  }
  canvas.onpointermove = (e) => {
    const old = pointers.get(e.pointerId)
    if (!old) return
    const dx = e.clientX - old.x,
      dy = e.clientY - old.y
    if (tapRadius && Math.hypot(dx, dy) <= tapRadius) return
    tapRadius = 0
    const before = pointers.size === 2 ? gap() : 0
    old.x = e.clientX
    old.y = e.clientY
    if (before) zoom(gap() / before)
    else if (pointers.size === 1 && (dx || dy)) {
      if (!scene.framing) onMove?.()
      move(dx, dy)
    }
  }
  canvas.onpointerup = (e) => {
    const start = pointers.get(e.pointerId)
    pointers.delete(e.pointerId)
    if (start && tapRadius && scene.framing && Math.hypot(e.clientX - start.x, e.clientY - start.y) <= tapRadius)
      bar.classList.toggle('clear')
  }
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => pointers.delete(e.pointerId)
  canvas.onwheel = (e) => {
    e.preventDefault()
    // A trackpad reports a pinch as small steps of the wheel with Control.
    zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.001)))
  }
  canvas.ondblclick = reset
  return {
    close,
    // A glance is temporary while swimming. Holding a finger still
    // keeps the subject in view, even when the camera is moving.
    settleGaze(dt: number) {
      if (!pointers.size && !scene.framing && scene.state.view === 2 && !dive.drift &&
        dive.phase !== 'ready' && (scene.yaw || scene.pitch)) scene.recenter(dt)
    },
    key(e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return false
      if (e.code === 'KeyH' && canShoot()) {
        e.preventDefault()
        if (!e.repeat) scene.framing ? close() : open()
        return true
      }
      if (!scene.framing) return false
      if (e.code === 'Tab') bar.classList.remove('clear')
      if (['Enter', 'Space'].includes(e.code) && bar.contains(e.target)) return true
      if (e.code === 'Escape' && !e.repeat) close()
      if (e.code === 'KeyF' && !e.repeat) savePhoto()
      if (e.code === 'KeyR') reset()
      if (e.code === 'ArrowLeft') move(-18, 0)
      if (e.code === 'ArrowRight') move(18, 0)
      if (e.code === 'ArrowUp') move(0, 18)
      if (e.code === 'ArrowDown') move(0, -18)
      if (e.code === 'Equal') zoom(1.08)
      if (e.code === 'Minus') zoom(1 / 1.08)
      if (e.code !== 'Tab') e.preventDefault()
      return true
    },
  }
}
