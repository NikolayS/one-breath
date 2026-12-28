import { lightGraphics } from './graphics.ts'

// Frame timing uses the render clock. Simulation rate, replay speed and
// screen refresh rate never enter the numerator. A pause starts a new sample.
export class FrameWindow {
  declare first: number
  declare last: number
  declare count: number
  declare dropped: number

  constructor() {
    this.reset()
  }
  reset() {
    this.first = this.last = null
    this.count = this.dropped = 0
  }
  add(now) {
    if (this.last === null || now - this.last > 750 || now <= this.last) {
      this.reset()
      this.first = this.last = now
      return null
    }
    if (now - this.last > 20.5) this.dropped++
    this.last = now
    this.count++
    const span = now - this.first
    if (span < 800) return null
    const result = { fps: (1000 * this.count) / span, slow: this.dropped / this.count }
    this.first = now
    this.count = this.dropped = 0
    return result
  }
}

// Leave the CSS, text and hit areas in native resolution. Only the backing
// store of the 3D canvas can change. Hysteresis avoids hunting at the limit.
export class FrameBudget {
  measuring = true
  declare clock: FrameWindow
  declare auto: boolean
  declare scale: number
  declare hot: number
  declare cool: number
  declare settling: number
  declare tag: HTMLSpanElement

  constructor(host, state) {
    this.clock = new FrameWindow()
    this.auto = state.quality === 'Auto'
    this.scale = 1
    this.hot = this.cool = 0
    this.settling = 1
    if (state.showFPS !== false && typeof document !== 'undefined' && host) {
      const tag = (this.tag = document.createElement('span'))
      tag.className = 'fps'
      tag.setAttribute('aria-hidden', 'true')
      host.append(tag)
    }
  }
  density(width, height, mode, ratio) {
    // A fixed lower bound of 0.4 still allocates 5 MP on an 8K screen.
    if (lightGraphics()) return Math.min(.86, ratio, Math.sqrt(820000 / (width * height))) * this.scale
    const maxPixels = mode === 'High' ? 4700000 : mode === 'Low' ? 820000 : 2250000
    const ceiling = mode === 'High' ? 2 : mode === 'Low' ? 0.86 : 1.4
    return Math.max(0.4, Math.min(ceiling, ratio, Math.sqrt(maxPixels / (width * height))) * this.scale)
  }
  sample(now) {
    if (!this.measuring) return false
    const result = this.clock.add(now)
    if (!result) return false
    const { fps, slow } = result
    if (this.tag) {
      const text = Math.round(fps) + ' FPS'
      if (this.tag.textContent !== text) this.tag.textContent = text
    }
    if (!this.auto) return false
    if (this.settling > 0) {
      this.settling--
      return false
    }
    this.hot = fps < 48 && slow > 0.22 ? this.hot + 1 : 0
    this.cool = fps > 56 && slow < 0.05 ? this.cool + 1 : 0
    const last = this.scale
    if (this.hot >= 2 || (fps < 23 && slow > 0.6))
      this.scale = Math.max(0.6, this.scale * (fps < 30 ? 0.81 : 0.91))
    else if (this.cool >= 8) this.scale = Math.min(1, this.scale + 0.055)
    if (this.scale === last) return false
    this.hot = this.cool = 0
    this.settling = 2
    return true
  }
  suspend() {
    this.clock.reset()
    if (this.tag?.textContent) this.tag.textContent = ''
    this.hot = this.cool = 0
  }
  dispose() {
    this.tag?.remove()
  }
}
