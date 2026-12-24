import type { AudioSea } from './sound.ts'

// Keep the player's intent separate from the browser's output state. On
// iOS an interrupted context can still report "running" with a frozen
// clock after an app switch (WebKit 263627). Never rely on resume()'s
// promise settling before the next user gesture.
export class AudioPlayback {
  private sea?: AudioSea
  private session?: AbortController
  private clock = 0
  private misses = 0
  private lastTap = -1
  private blocked = false
  private interrupted = false

  constructor(
    private create: () => AudioSea,
    private changed: () => void,
    private host: Window = window,
  ) {}

  get waiting() { return this.blocked }

  private get outputSession() {
    return (this.host.navigator as Navigator & { audioSession?: EventTarget & { state: string } })?.audioSession
  }

  // A call can freeze the output while the context still says "running".
  // Drop cues until release and resume from the current depth and stroke.
  private deviceBusy() {
    if (this.outputSession?.state !== 'interrupted') return false
    this.interrupted = true
    if (this.sea) this.sea.resync = true
    return true
  }

  // Live play, replays and swims all read the current graph. Don't enqueue
  // strokes or alarms against a stopped clock, or hold a discarded graph.
  get mixer() {
    if (!this.session || this.blocked || this.host.document.hidden) return
    if (this.interrupted || this.deviceBusy()) return
    if (this.misses && this.sea?.c.currentTime === this.clock) return
    return this.sea
  }

  setChannel(name: string, enabled: boolean) {
    if (this.sea && this.sea.c.state !== 'closed') this.sea.setChannel(name, enabled)
  }

  private waitForTap(value: boolean) {
    if (this.blocked === value) return
    this.blocked = value
    this.changed()
  }

  private open() {
    const sea = this.create()
    this.sea = sea
    this.clock = sea.c.currentTime
    this.misses = 0
    this.lastTap = -1
    sea.c.onstatechange = () => {
      if (this.sea !== sea || !this.session) return
      if (sea.c.state !== 'running') sea.resync = true
      if (sea.c.state === 'closed') this.waitForTap(true)
    }
    return sea
  }

  // Only explicit mute → unmute should renew an apparently healthy
  // device. A silent speaker isn't always observable from the clock.
  resetOutput() {
    if (!this.session) this.discard()
  }

  private discard() {
    const sea = this.sea
    if (!sea) return
    this.sea = undefined
    sea.c.onstatechange = null
    sea.master.disconnect()
    if (sea.c.state !== 'closed') void sea.c.close().catch(() => {})
  }

  private start() {
    if (!this.session || this.host.document.hidden) return
    if (this.deviceBusy()) return this.waitForTap(true)
    this.interrupted = false
    if (this.sea?.c.state === 'closed') this.discard()
    try {
      const sea = this.sea ?? this.open()
      sea.wake()
      if (sea.c.state === 'running' && !this.misses) this.waitForTap(false)
    } catch {
      // The output device can still be unavailable as the page returns.
      // Keep the gesture handlers alive even if no context exists yet.
      this.discard()
      this.waitForTap(true)
    }
  }

  wake() {
    const { document } = this.host
    if (document.hidden) return
    if (!this.session) {
      const { signal } = this.session = new AbortController()
      this.clock = this.sea?.c.currentTime ?? 0
      this.misses = 0
      this.lastTap = -1
      const options = { capture: true, passive: true, signal }
      const resume = () => {
        const sea = this.sea
        if (sea && sea.c.state !== 'closed' && (!sea.active || sea.c.state !== 'running')) this.start()
      }
      // A window switch can leave the document visible throughout.
      // Recover a lost device once per return. Captured focus on a
      // button must not reopen it ahead of that button's click.
      let away = false
      this.host.addEventListener('blur', event => {
        if (event.target === this.host) away = true
      }, options)
      this.host.addEventListener('focus', event => {
        if (event.target !== this.host || document.hidden) return
        const returned = away
        away = false
        if (returned && (!this.sea || this.sea.c.state === 'closed')) this.start()
        else resume()
      }, options)
      this.host.addEventListener('pageshow', resume, options)
      document.addEventListener('visibilitychange', resume, options)
      // A call can finish after focus and visibility have already returned.
      this.outputSession?.addEventListener?.('statechange', () => this.checkDevice(), options)
      const gesture = (event: Event) => {
        if (!event.isTrusted || document.hidden) return
        if (this.sea?.c.state === 'running' && !this.blocked) return
        // A single tap can also dispatch two pointer events before touchend.
        if (!this.sea && event.type.startsWith('pointer')) return
        // Leave speaker taps to their own click handler. Consuming a
        // touchend first can turn a recovery tap into a mute.
        if ((event as KeyboardEvent).code === 'KeyM' ||
            (event.target as Element)?.closest?.('#playSound, [data-do=audioGame], #audio')) return
        // Don't shrink the retry label under a finger pressing another control.
        if (this.blocked && event.type !== 'click' && (event.target as Element)?.closest?.('.diveHead button')) return
        this.retry()
      }
      for (const name of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'])
        document.addEventListener(name, gesture, options)
      const timer = this.host.setInterval(() => this.check(), 750)
      signal.addEventListener('abort', () => this.host.clearInterval(timer), { once: true })
    }
    this.start()
  }

  // Some returns update audioSession.state without dispatching an event.
  // Retry once on release, even if there is no AudioContext left to poll.
  private checkDevice() {
    if (this.deviceBusy()) return false
    if (!this.interrupted) return true
    this.start()
    return false
  }

  private check() {
    const sea = this.sea
    if (!this.session || this.host.document.hidden || !this.checkDevice() || !sea) return
    // A clock can keep ticking while the master is still parked at zero.
    if (!sea.active && this.blocked) return this.start()
    const c = sea.c
    if (c.state === 'running' && c.currentTime > this.clock) {
      if (this.misses || this.blocked) sea.resync = true
      this.clock = c.currentTime
      this.misses = 0
      this.lastTap = -1
      this.waitForTap(false)
      return
    }
    sea.resync = true
    this.misses++
    if (this.misses >= 2 || c.state === 'closed') {
      this.waitForTap(true)
      return
    }
    if (c.state !== 'running') {
      this.start()
      return
    }
    // A single suspend/resume cycle can restart a stalled output unit.
    // A late completion must not undo a pause, mute or scene change.
    const session = this.session
    void c.suspend().then(() => {
      if (session === this.session && sea === this.sea) this.start()
    }).catch(() => {})
  }

  retry(explicit = false) {
    if (!this.session || this.host.document.hidden) return
    // Ordinary controls can retry playback, but only an explicit speaker
    // tap may replace a context stuck in interrupted after the user returns.
    const c = this.sea?.c
    if (this.deviceBusy()) return
    const stalled = c?.state === 'running' && c.currentTime === this.clock
    const ignored = c?.state === 'suspended' && this.lastTap >= 0 && this.misses > this.lastTap
    const interrupted = explicit && c?.state === 'interrupted'
    if (this.misses >= 2 && (stalled || ignored || interrupted)) this.discard()
    this.start()
    this.lastTap = this.misses
  }

  mute(after = 0) {
    this.session?.abort()
    this.session = undefined
    this.waitForTap(false)
    if (this.sea?.c.state !== 'closed') this.sea?.mute(after)
  }
}
