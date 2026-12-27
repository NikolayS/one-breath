import { sign } from './address.ts'
import { clock, pretty, distanceText } from './engine.ts'
import { icon } from './icons.ts'

// Capture only the canvas we paint. No camera, microphone, desktop stream,
// credentials or server are involved. Exported clips have no audio track.
function codec() {
  if (!globalThis.MediaRecorder?.isTypeSupported || !HTMLCanvasElement.prototype.captureStream) return
  return ['video/mp4;codecs=avc1.42E028', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((type) =>
    MediaRecorder.isTypeSupported(type),
  )
}
function paint(c, scene) {
  const { width: w, height: h } = c.canvas
  const source = scene.renderer.domElement
  const fit = Math.min(w / source.width, h / source.height)
  const a = source.width * fit,
    b = source.height * fit
  c.fillStyle = '#011424'
  c.fillRect(0, 0, w, h)
  c.drawImage(source, (w - a) / 2, (h - b) / 2, a, b)
  sign(c, w, h)
  const d = scene.dive
  c.save()
  const scale = Math.min(w / 620, h / 720)
  c.translate(w * 0.038, h * 0.043)
  c.scale(scale, scale)
  c.fillStyle = '#021b30e8'
  c.fillRect(0, 0, 238, 126)
  c.fillStyle = '#87f8dc'
  c.fillRect(0, 0, 108, 29)
  c.fillStyle = '#031925'
  c.font = '800 12px Manrope, sans-serif'
  c.fillText('ONE BREATH', 12, 19)
  c.fillStyle = '#ff6a62'
  c.beginPath()
  c.arc(122, 14, 3.5, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = 'white'
  c.fillText(scene.feed.toUpperCase(), 132, 19, 96)
  c.font = '800 17px Manrope, sans-serif'
  c.fillText(d.site.name, 13, 54, 213)
  c.fillStyle = '#99efda'
  c.font = '700 13px Manrope, sans-serif'
  c.fillText(d.code + '  /  ' + pretty(d.code, d.target), 13, 74, 215)
  c.font = '800 23px Manrope, sans-serif'
  c.fillStyle = 'white'
  c.fillText(d.sta ? 'STA' : distanceText(d) + ' m', 13, 109, 112)
  c.fillText(clock(d.t), 146, 109)
  c.fillStyle = '#047972'
  c.fillRect(0, 126, 238, 31)
  c.fillStyle = 'white'
  c.font = '700 14px Manrope, sans-serif'
  c.fillText(scene.host.querySelector('.broadcastPhase').textContent, 13, 147, 212)
  c.restore()
}

export function clipRecorder(scene, play, begin) {
  const type = codec()
  if (!type) return null
  const host = scene.host
  const control = document.createElement('button')
  control.className = 'chip filmRecord'
  control.title = 'Record this broadcast to a silent video file (R)'
  host.querySelector('.scrub .row').append(control)
  const status = document.createElement('button')
  status.className = 'recordFlag'
  status.setAttribute('aria-label', 'Stop recording')
  status.hidden = true
  host.append(status)
  const review = document.createElement('dialog')
  review.className = 'clipReview'
  review.setAttribute('aria-label', 'Broadcast clip')
  host.append(review)
  let active,
    finalizing = false,
    url
  function reset() {
    control.textContent = 'Record'
    control.setAttribute('aria-label', 'Record clip')
    control.classList.remove('recording')
    control.disabled = false
    status.hidden = true
  }
  reset()
  function clear() {
    const video = review.querySelector('video')
    if (video) {
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
    if (url) URL.revokeObjectURL(url)
    url = null
    review.replaceChildren()
  }
  review.onclose = clear
  function preview(blob) {
    finalizing = false
    reset()
    if (!review.isConnected) return
    review.innerHTML =
      '<div class="modal"><div class="spread"><h2>Broadcast clip</h2><button aria-label="Close clip" class="icon">' +
      icon('close') +
      '</button></div></div>'
    const box = review.firstElementChild
    box.querySelector('button').onclick = () => review.close()
    if (blob?.size) {
      const video = document.createElement('video')
      url = URL.createObjectURL(blob)
      video.controls = video.muted = video.playsInline = video.autoplay = video.loop = true
      video.src = url
      const save = document.createElement('a')
      const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'
      save.href = url
      save.download = 'One-Breath-' + scene.dive.code + '-' + Date.now() + '.' + ext
      save.textContent = 'Save ' + ext.toUpperCase() + ' · ' + (blob.size / 1048576).toFixed(1) + ' MB'
      save.className = 'primary'
      box.append(video, save)
    } else {
      const msg = document.createElement('p')
      msg.textContent = 'The browser could not encode this clip. Try a longer recording or another browser.'
      box.append(msg)
    }
    review.showModal()
  }
  function stop() {
    if (!active) return
    const take = active
    active = null
    finalizing = true
    status.hidden = true
    control.disabled = true
    control.textContent = 'Finishing…'
    if (take.recorder.state !== 'inactive') take.recorder.stop()
  }
  function toggle() {
    if (active) {
      play(false)
      return
    }
    if (finalizing || scene.state.view !== 3 || review.open) return
    const source = scene.renderer.domElement
    const canvas = document.createElement('canvas')
    const fit = Math.min(
      1,
      1920 / Math.max(source.width, source.height),
      Math.sqrt(2073600 / (source.width * source.height)),
    )
    canvas.width = 2 * Math.floor((source.width * fit) / 2)
    canvas.height = 2 * Math.floor((source.height * fit) / 2)
    let stream
    try {
      const ctx = canvas.getContext('2d', { alpha: false })
      stream = canvas.captureStream(30)
      const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 5500000 })
      const chunks = []
      recorder.ondataavailable = ({ data }) => {
        if (data.size) chunks.push(data)
      }
      recorder.onstop = () => {
        for (const track of stream.getTracks()) track.stop()
        if (active?.recorder === recorder) {
          active = null
          play(false)
        }
        preview(new Blob(chunks, { type: recorder.mimeType || type }))
      }
      recorder.onerror = () => {
        if (active?.recorder === recorder) play(false)
      }
      recorder.start(1000)
      active = { ctx, recorder, start: performance.now(), last: -Infinity }
      control.textContent = 'Stop'
      control.classList.add('recording')
      control.setAttribute('aria-label', 'Stop clip')
      status.hidden = false
      status.textContent = 'REC 00:00'
      begin()
    } catch {
      for (const track of stream?.getTracks() || []) track.stop()
      active = null
      play(false)
      preview(null)
    }
  }
  control.onclick = status.onclick = toggle
  return {
    get busy() {
      return active || finalizing || review.open
    },
    get previewing() {
      return review.open || finalizing
    },
    stop,
    toggle,
    frame(ts) {
      if (!active || ts - active.last < 31) return
      active.last = ts
      paint(active.ctx, scene)
      const text = 'REC ' + clock((ts - active.start) / 1000)
      if (status.textContent !== text) status.textContent = text
    },
    dispose() {
      stop()
      clear()
    },
  }
}
