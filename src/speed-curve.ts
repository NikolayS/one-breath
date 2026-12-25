import { icon } from './icons.ts'

// Return the left key of a pair even at either end of the recording.
export function frameIndex(frames: readonly number[][], ms: number) {
  let lo = 0, hi = frames.length - 1
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (frames[mid][0] <= ms) lo = mid
    else hi = mid
  }
  return lo
}

// Milliseconds and signed centimetres per second, as saved by Film.take.
// Use the same signed interpolation as inspect. A change of direction
// crosses zero, even if no keyframe was captured at rest.
export function speedCurve(frames: readonly number[][], start: number, end: number) {
  if (frames.length < 2 || !(end > start)) return
  let peak = 0, last = -Infinity
  for (const [stamp, , v] of frames) {
    if (!Number.isFinite(stamp) || !Number.isFinite(v) || stamp < last) return
    peak = Math.max(peak, Math.abs(v))
    last = stamp
  }
  if (!peak || last <= frames[0][0]) return
  const x = (seconds: number) => 1000 * ((seconds - start) / (end - start))
  const point = (ms: number, v: number) =>
    x(ms / 1000).toFixed(2) + ' ' + (100 - Math.abs(v) * 100 / peak).toFixed(1)
  function makePath() {
    const path = ['M' + point(frames[0][0], frames[0][2])]
    for (let i = 1; i < frames.length; i++) {
      const [t, , v] = frames[i], [p, , before] = frames[i - 1]
      if (before * v < 0) path.push(point(p + (t - p) * before / (before - v), 0))
      path.push(point(t, v))
    }
    return path.join(' ')
  }
  function speedAt(seconds: number) {
    const ms = seconds * 1000
    if (ms < 0 || ms >= last) return
    const lo = frameIndex(frames, ms)
    const [a, , va] = frames[lo], [b, , vb] = frames[lo + 1]
    const u = Math.max(0, Math.min(1, (ms - a) / Math.max(1, b - a)))
    return Math.abs(va + (vb - va) * u) / 100
  }
  // A fixed ten-second slice stays put under the finger. Include the
  // interpolated endpoints when a keyframe straddles the boundary.
  function windowAt(t: number) {
    const from = Math.max(start, Math.min(Math.ceil((end - 10) * 100) / 100, Math.round((t - 5) * 100) / 100))
    const to = Math.min(end, (Math.round(from * 100) + 1000) / 100)
    let top = Math.max(.01, speedAt(from) ?? 0, speedAt(to) ?? 0)
    for (let i = frameIndex(frames, from * 1000); i < frames.length; i++) {
      if (frames[i][0] > to * 1000) break
      if (frames[i][0] >= from * 1000) top = Math.max(top, Math.abs(frames[i][2]) / 100)
    }
    return { from, to, top }
  }
  return { get path() { return makePath() }, peak: peak / 100, speedAt, x, windowAt,
    first: x(frames[0][0] / 1000), last: x(last / 1000) }
}

// Build the SVG once, on demand. The native range input still owns
// hits, dragging, arrow keys, focus, and screen reader interaction.
export type SpeedGraph = 'speed' | '10s'
export function bindSpeedTrace(readout: HTMLElement, input: HTMLInputElement,
  frames: readonly number[][], start: number, end: number, open: SpeedGraph, mark: () => void) {
  const curve = speedCurve(frames, start, end)
  if (!curve) return
  const button = document.createElement('button')
  button.id = 'speedTrace'
  button.title = 'Speed graph'
  button.setAttribute('aria-label', 'Speed graph')
  button.setAttribute('aria-describedby', 'readout')
  button.setAttribute('aria-expanded', 'false')
  button.innerHTML = icon('speed', 16)
  readout.before(button)
  button.prepend(readout)
  const wrap = document.createElement('div')
  wrap.className = 'traceRange'
  input.before(wrap)
  wrap.append(input)
  const full = { from: start, to: end, top: curve.peak }
  let slice = full, detail = open === '10s'
  let plot: HTMLElement, trend: HTMLElement, svg: SVGSVGElement
  function scale(next: typeof full) {
    const time = input.value
    slice = next
    input.min = String(slice.from)
    input.max = String(slice.to)
    input.value = time
    const x = curve.x(slice.from), height = 100 * slice.top / curve.peak
    svg.setAttribute('viewBox', [x, 100 - height * 1.04, curve.x(slice.to) - x, height * 1.04].join(' '))
    plot.classList.toggle('tenSeconds', detail)
    wrap.querySelector('.tracePeak').textContent = slice.top.toFixed(2)
    wrap.querySelector('#speedZoom').setAttribute('aria-pressed', String(detail))
    wrap.querySelector('#speedFull').setAttribute('aria-pressed', String(!detail))
  }
  const visible = () => wrap.classList.contains('tracing')
  function setTime(t: number, broadcast = false) {
    if (!plot || !visible()) return
    if (broadcast) {
      if (slice !== full) scale(full)
      return
    }
    if (detail && (slice === full || t < slice.from || (t > slice.to && slice.to < end)))
      scale(curve.windowAt(t))
    const v = curve.speedAt(t)
    const old = curve.speedAt(t - 1)
    const change = Math.round(((v ?? 0) - (old ?? 0)) * 100)
    const text = old == null || v == null ? '' :
      (change > 0 ? '+' : change < 0 ? '−' : '') + (Math.abs(change) / 100).toFixed(2) + ' m/s in 1 s'
    if (trend.textContent !== text) trend.textContent = text
    plot.style.setProperty('--at', (100 * (t - slice.from) / (slice.to - slice.from)) + '%')
    plot.style.setProperty('--v', (100 * (v ?? 0) / (1.04 * slice.top)) + '%')
    if (document.activeElement === input) {
      const speed = v == null ? '' : ', ' + v.toFixed(2) + ' m/s'
      input.setAttribute('aria-valuetext', t.toFixed(2) + ' s' + speed + (text ? ', ' + text : ''))
    }
  }
  function toggle() {
    if (!plot) {
      const path = curve.path
      wrap.insertAdjacentHTML('afterbegin', '<div class="traceLabels"><span title="Peak speed in this window">Peak ' +
        '<span class="tracePeak"></span><span class="traceUnit"> m/s</span></span>' +
        '<div class="speedRanges" role="group" aria-label="Speed graph time range">' +
        '<button id="speedFull">Full</button><button id="speedZoom">10 s</button></div>' +
        '<span class="variation"></span></div><div class="speedPlot" aria-hidden="true">' +
        '<svg preserveAspectRatio="none"><defs>' +
        '<linearGradient id="velocityFill" x2="0" y2="1"><stop stop-color="currentColor" stop-opacity=".3"/>' +
        '<stop offset="1" stop-color="currentColor" stop-opacity=".02"/></linearGradient></defs>' +
        '<path fill="url(#velocityFill)" d="' + path + ' L' + curve.last + ' 100 ' + curve.first + ' 100 Z"/>' +
        '<path d="' + path + '" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>' +
        '<i></i></div>')
      plot = wrap.querySelector('.speedPlot')
      trend = wrap.querySelector('.variation')
      svg = plot.querySelector('svg')
      const ranges = wrap.querySelector<HTMLElement>('.speedRanges')
      ranges.hidden = end - start <= 10
      detail = !ranges.hidden && detail
      for (const option of ranges.querySelectorAll('button')) option.onclick = () => {
        detail = option.id === 'speedZoom'
        scale(detail ? curve.windowAt(+input.value) : full)
        setTime(+input.value)
        mark()
      }
    }
    const show = wrap.classList.toggle('tracing')
    button.setAttribute('aria-expanded', String(show))
    if (!show) input.removeAttribute('aria-valuetext')
    scale(show && detail ? curve.windowAt(+input.value) : full)
    setTime(+input.value)
  }
  if (open) toggle()
  input.onfocus = () => setTime(+input.value, !!wrap.closest('.airing'))
  button.onclick = () => {
    toggle()
    mark()
  }
  return { setTime, visible, mode: (): SpeedGraph => visible() ? detail ? '10s' : 'speed' : undefined }
}
