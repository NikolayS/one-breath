import { icon } from './icons.js'
import { clamp } from './engine.js'

export const photoButton =
  '<button class="icon photoLaunch" aria-label="Photo mode" title="Photo mode (H)">' +
  icon('full') +
  '</button>'

// The live surface view and the replay use the same touch and camera controls.
// A session owns one canvas at a time. No listeners on window survive a dive.
export function bindCamera(scene, { canMove, canShoot, onMove, wake, freeze, resume } = {}) {
  const { host, renderer, dive } = scene
  const canvas = renderer.domElement
  const launch = host.querySelector('.photoLaunch')
  const bar = document.createElement('div')
  bar.className = 'viewfinder'
  bar.hidden = true
  bar.innerHTML =
    '<div class="photoTools" role="group" aria-label="Photo controls">' +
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
  let saved,
    hideTimer,
    sequence = 0
  const pointers = new Map()
  const refresh = () => wake?.()
  const blank = () => ({ yaw: 0, pitch: 0, zoom: 1, free: scene.state.view === 2 })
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
    message('Drag to frame · Scroll or pinch to zoom · Tap the image to hide controls')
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
      if (!canMove() || scene.state.view === 2) return
      onMove?.()
      scene.distance = clamp(scene.distance / factor, 0.57, 1.65)
    }
    refresh()
  }
  function move(dx, dy) {
    const f = scene.framing
    if (f?.free) {
      f.yaw += (dx * 0.0038) / f.zoom
      f.pitch = clamp(f.pitch + (dy * 0.0038) / f.zoom, -1.2, 1.2)
    } else scene.rotate(dx / (f?.zoom || 1), dy / (f?.zoom || 1))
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
    if (scene.state.view === 2) {
      message('First-person camera · Drag to look around')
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
    if (!scene.framing) onMove?.()
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    sequence = pointers.size === 1 ? 0 : 100
  }
  canvas.onpointermove = (e) => {
    const old = pointers.get(e.pointerId)
    if (!old) return
    const dx = e.clientX - old.x,
      dy = e.clientY - old.y
    sequence += Math.hypot(dx, dy)
    const before = pointers.size === 2 ? gap() : 0
    old.x = e.clientX
    old.y = e.clientY
    if (before) zoom(gap() / before)
    else if (pointers.size === 1) move(dx, dy)
  }
  canvas.onpointerup = (e) => {
    if (pointers.delete(e.pointerId) && scene.framing && sequence < 4) bar.classList.toggle('clear')
  }
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => pointers.delete(e.pointerId)
  canvas.onwheel = (e) => {
    e.preventDefault()
    zoom(Math.exp(-e.deltaY * 0.001))
  }
  canvas.ondblclick = reset
  return {
    close,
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
