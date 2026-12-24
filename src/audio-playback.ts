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

  constructor(
    private create: () => AudioSea,
    private changed: () => void,
    private host: Window = window,
  ) {}

  get waiting() { return this.blocked }

  // Live play, replays and swims all read the current graph. Don't enqueue
  // strokes or alarms against a stopped clock, or hold a discarded graph.
  get mixer() {
    if (!this.session || this.blocked || this.host.document.hidden) return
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

  private discard() {
    const sea = this.sea
    if (!sea) return
    this.sea = undefined
    sea.c.onstatechange = null
    sea.master.disconnect()
    if (sea.c.state !== 'closed') void sea.c.close().catch(() => {})
  }

  wake() {
    const { document } = this.host
    if (document.hidden) return
    if (this.sea?.c.state === 'closed') this.discard()
    const sea = this.sea ?? this.open()
    if (!this.session) {
      const { signal } = this.session = new AbortController()
      this.clock = sea.c.currentTime
      this.misses = 0
      this.lastTap = -1
      const options = { capture: true, passive: true, signal }
      const resume = () => {
        const sea = this.sea
        if (!document.hidden && sea && !['closed', 'running'].includes(sea.c.state)) sea.wake()
      }
      this.host.addEventListener('focus', resume, options)
      this.host.addEventListener('pageshow', resume, options)
      document.addEventListener('visibilitychange', resume, options)
      const gesture = (event: Event) => {
        if (!event.isTrusted || document.hidden) return
        if (this.sea?.c.state === 'running' && !this.blocked) return
        // Leave speaker taps to their own click handler. Consuming a
        // touchend first can turn a recovery tap into a mute.
        if ((event as KeyboardEvent).code === 'KeyM' ||
            (event.target as Element)?.closest?.('#playSound, [data-do=audioGame], #audio')) return
        this.retry()
      }
      for (const name of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'])
        document.addEventListener(name, gesture, options)
      const timer = this.host.setInterval(() => this.check(), 750)
      signal.addEventListener('abort', () => this.host.clearInterval(timer), { once: true })
    }
    sea.wake()
  }

  private check() {
    const sea = this.sea
    if (!this.session || !sea || this.host.document.hidden) return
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
      sea.wake()
      return
    }
    // A single suspend/resume cycle can restart a stalled output unit.
    // A late completion must not undo a pause, mute or scene change.
    const session = this.session
    void c.suspend().then(() => {
      if (session === this.session && sea === this.sea && !this.host.document.hidden) sea.wake()
    }).catch(() => {})
  }

  retry(explicit = false) {
    if (!this.session || this.host.document.hidden) return
    // Ordinary controls can retry playback, but only an explicit speaker
    // tap may replace a context stuck in interrupted after the user returns.
    const c = this.sea?.c
    const session = (this.host.navigator as Navigator & { audioSession?: { state: string } })?.audioSession
    if (session?.state === 'interrupted') return
    const stalled = c?.state === 'running' && c.currentTime === this.clock
    const ignored = c?.state === 'suspended' && this.lastTap >= 0 && this.misses > this.lastTap
    const interrupted = explicit && c?.state === 'interrupted'
    if (this.misses >= 2 && (stalled || ignored || interrupted)) this.discard()
    try {
      this.wake()
      this.lastTap = this.misses
      if (this.sea?.c.state === 'running') this.waitForTap(false)
    } catch {
      this.waitForTap(true)
    }
  }

  mute(after = 0) {
    this.session?.abort()
    this.session = undefined
    this.waitForTap(false)
    if (this.sea?.c.state !== 'closed') this.sea?.mute(after)
  }
}
