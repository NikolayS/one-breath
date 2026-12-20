// A held pointer and each physical key have independent lifetimes. Lifting
// one of them must not stop another stroke or leave the swimmer turning.
export class SwimInput {
  keys = new Set<string>()
  pointer: number | null = null

  get forward() {
    return this.pointer !== null || this.keys.has('KeyW') || this.keys.has('Space') || this.keys.has('Enter')
  }

  get turn() {
    const left = this.keys.has('KeyA') || this.keys.has('ArrowLeft')
    const right = this.keys.has('KeyD') || this.keys.has('ArrowRight')
    return Number(left) - Number(right)
  }

  reset() {
    this.keys.clear()
    this.pointer = null
  }

  bind(button, { enabled, press, release, steer }: {
    enabled: () => boolean, press: () => void, release?: () => void, steer?: (dx: number) => void
  }) {
    let origin = 0
    button.oncontextmenu = (e) => e.preventDefault()
    button.onpointerdown = (e) => {
      if (e.button !== 0 || this.pointer !== null || !enabled()) return
      e.preventDefault()
      button.setPointerCapture(e.pointerId)
      this.pointer = e.pointerId
      origin = e.clientX
      press()
    }
    if (steer)
      button.onpointermove = (e) => {
        if (e.pointerId === this.pointer) steer(e.clientX - origin)
      }
    button.onlostpointercapture =
      button.onpointerup =
      button.onpointercancel =
        (e) => {
          if (e.pointerId !== this.pointer) return
          this.pointer = null
          release?.()
        }
  }
}
