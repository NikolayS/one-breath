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
    let next: PointerEvent | null = null
    const hold = (e: PointerEvent) => {
      button.setPointerCapture(e.pointerId)
      this.pointer = e.pointerId
      origin = e.clientX
      next = null
    }
    button.oncontextmenu = (e) => e.preventDefault()
    button.onpointerdown = (e) => {
      if (e.button !== 0 || !enabled()) return
      e.preventDefault()
      // The other thumb can land here before the first one lifts.
      if (this.pointer !== null) {
        next = e
        return
      }
      hold(e)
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
          if (e.pointerId === next?.pointerId) next = null
          if (e.pointerId !== this.pointer) return
          if (next) {
            try {
              hold(next)
              return steer?.(0)
            } catch {
              // That finger has left as well, and nobody said so.
              next = null
            }
          }
          this.pointer = null
          release?.()
        }
  }
}

// A sheet can open under a thumb that was already resting on the water. The
// lift counts as a click on whatever is there now. Only accept a press that
// started in the same sheet, and on the same button: letting go of Kick must
// never turn the diver. Keyboard clicks have no press behind them. Where
// `bindTaps` answers for the buttons, only the sheets are left to watch.
export function strayLift(page: EventTarget, buttons = true) {
  const sheet = (node: EventTarget | null) => (node as Element)?.closest?.('dialog') ?? null
  const button = (node: EventTarget | null) => (node as Element)?.closest?.<HTMLElement>('[data-do]')?.dataset?.do
  let pressed: Element | null | undefined, from: string | undefined
  page.addEventListener('pointerdown', e => {
    pressed = sheet(e.target)
    from = button(e.target)
  }, true)
  return (e: Pick<MouseEvent, 'target' | 'detail'>) =>
    e.detail > 0 && pressed !== undefined && (sheet(e.target) !== null && sheet(e.target) !== pressed ||
      buttons && button(e.target) !== undefined && button(e.target) !== from)
}

interface Tap {
  down: PointerEvent
  button: HTMLButtonElement | null
  shared: boolean
  settled: boolean
  at: number
}

// A browser sends click only for a finger that is alone on the glass. With a
// thumb on Kick, every other button would be dead. Timed controls answer as
// the finger lands, any other button as it lifts, and never twice. A mouse,
// the keyboard and a screen reader still send their own click.
export function bindTaps(timed: string, onRelease: string, page: Document = document) {
  // Every finger on the glass, wherever it landed.
  const taps = new Map<number, Tap>()
  let last: Tap | null = null
  const on = <K extends 'pointerdown' | 'pointerup' | 'pointercancel' | 'click'>(type: K, run: (e: DocumentEventMap[K]) => void) =>
    page.addEventListener(type, run, true)
  const buttonAt = (target: EventTarget | null) => (target as Element)?.closest?.<HTMLButtonElement>('button') ?? null
  // The surface menu can be drawn again under a finger.
  const same = (a: HTMLButtonElement, b: HTMLButtonElement | null) =>
    a === b || (!!a.dataset.do && a.dataset.do === b?.dataset.do)
  // Leave the edge out. A browser may aim a tap that just misses a button.
  const covers = (button: HTMLButtonElement, { clientX: x, clientY: y }: PointerEvent) => {
    const { left, right, top, bottom } = button.getBoundingClientRect()
    return x > left + 6 && x < right - 6 && y > top + 6 && y < bottom - 6
  }

  on('pointerdown', (e) => {
    last = null
    if (e.pointerType === 'mouse') return
    for (const tap of taps.values()) tap.shared = true
    const button = buttonAt(e.target)
    const now = !!button?.matches(timed)
    last = { down: e, button, shared: taps.size > 0, settled: now || !!button?.disabled, at: performance.now() }
    taps.set(e.pointerId, last)
    if (now && !button.disabled) button.click()
  })
  on('pointerup', (e) => {
    const tap = taps.get(e.pointerId)
    taps.delete(e.pointerId)
    if (!tap) return
    tap.at = performance.now()
    const { down, button } = tap
    // Kick and Swim have already claimed their own press.
    if (!button || tap.settled || down.defaultPrevented) return
    // WebKit may omit the click immediately after the stroke finger
    // lifts. Commit a deliberate camera tap or signal on release, even for one finger.
    // Consume any subsequent native click, including after a drag away.
    if (button.matches(onRelease)) tap.settled = true
    else if (!tap.shared) return
    const under = buttonAt(page.elementFromPoint(e.clientX, e.clientY))
    // Lifting elsewhere is a change of mind, or half of a pinch.
    if (!same(button, under) || under.disabled || Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > 24) return
    tap.settled = true
    under.click()
  })
  on('pointercancel', (e) => {
    const tap = taps.get(e.pointerId)
    taps.delete(e.pointerId)
    // WebKit sends this to whatever is under a still thumb by now. Kick has
    // to hear it as well, or the stroke never ends.
    tap?.button?.onpointercancel?.(e)
  })
  // The click after a lone tap goes to whatever is under the finger by then.
  // Drop it if the press has been answered or began on another button. A turn
  // or a signal can cost the dive, so those must have been there to be pressed.
  on('click', (e) => {
    const tap = last
    if (!tap || !e.isTrusted || !e.detail || performance.now() - tap.at > 1000) return
    last = null
    const button = buttonAt(e.target)
    const known = tap.button ? !tap.button.isConnected || same(tap.button, button) :
      !button?.matches(timed + ', ' + onRelease) || !covers(button, tap.down)
    if (known && !tap.settled) return
    e.preventDefault()
    e.stopPropagation()
  })
}
