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

// Browsers send no click for a second finger while the first is down, so a
// thumb on Kick used to block Equalize, Charge and Turn. Act as the second
// finger lifts. The returned test spots a click that arrives after all.
export function secondFinger(page: EventTarget & Pick<Document, 'elementFromPoint'>, act: (name: string) => void) {
  const button = (node: EventTarget | null) => (node as Element)?.closest?.<HTMLButtonElement>('[data-do]')
  let last: HTMLButtonElement, at = -Infinity
  page.addEventListener('pointerup', event => {
    const e = event as PointerEvent
    if (e.pointerType !== 'touch' || e.isPrimary) return
    const b = button(e.target)
    if (!b || b.disabled || button(page.elementFromPoint(e.clientX, e.clientY)) !== b) return
    last = b
    at = e.timeStamp
    act(b.dataset.do)
  })
  return (e: Pick<Event, 'target' | 'timeStamp'>) => button(e.target) === last && e.timeStamp - at < 400
}

// A sheet can open under a thumb that was already resting on the water. The
// lift counts as a click on whatever is there now. Only accept a press that
// started in the same sheet. Keyboard clicks have no press behind them.
export function strayLift(page: EventTarget) {
  const sheet = (node: EventTarget | null) => (node as Element)?.closest?.('dialog') ?? null
  let pressed: Element | null | undefined
  page.addEventListener('pointerdown', e => { pressed = sheet(e.target) }, true)
  return (e: Pick<MouseEvent, 'target' | 'detail'>) =>
    e.detail > 0 && pressed !== undefined && sheet(e.target) !== null && sheet(e.target) !== pressed
}
