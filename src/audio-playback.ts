import type { AudioSea } from './sound.ts'

// Keep the player's intent separate from the browser's output state. After
// an app switch, iOS can report "running" with a frozen clock (WebKit 263627)
// or leave its audio session "interrupted" until a page asks to play again.
// Only a moving clock shows that sound is going out. Never rely on resume()'s
// promise settling, and never let a reported state turn a player's tap away.
export class AudioPlayback {
  private sea?: AudioSea
  private session?: AbortController
  private clock = 0
  private misses = 0
  private proof = 0
  private lastTap = -1
  private blocked = false
  private held = false
  private stale = false
  private left = Infinity
  private seen = -1
  private seenAt = 0
  private returnedAt = -Infinity
  private parking?: number

  constructor(
    private create: () => AudioSea,
    private changed: () => void,
    private host: Window = window,
  ) {
    // Menus and loading screens have no scene to mute the mixer, so watch
    // the page itself for as long as the game is open.
    const { document } = host, options = { capture: true, passive: true }
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.leave() }, options)
    host.addEventListener('pagehide', () => this.leave(), options)
  }

  // Reading mixer can retry recovery. The opt-in device check must only
  // observe the clock, including while the game is waiting for a tap.
  get clockTime() {
    if (this.session && !this.held && !this.busy && !this.blocked) return this.sea?.c.currentTime
  }
  get waiting() { return this.blocked }

  // Sound came back a moment ago. A finger already on its way to "Resume
  // sound", or the second tap of an impatient pair, must not mute the game.
  get justBack() { return Date.now() - this.returnedAt < 500 }

  private get outputSession() {
    return (this.host.navigator as Navigator & { audioSession?: EventTarget & { state: string } })?.audioSession
  }
  private get busy() { return this.outputSession?.state === 'interrupted' }

  // A call can freeze the output while the context still says "running".
  // Drop cues until the call ends, or until the clock moves through two checks
  // because the browser forgot to say so. Rejoin at the current stroke.
  private hold() {
    this.held = true
    this.proof = 0
    if (!this.sea) return
    this.sea.resync = true
    this.clock = this.sea.c.currentTime
  }

  // Live play, replays and swims all read the current graph. Don't enqueue
  // strokes or alarms against a stopped clock, or hold a discarded graph.
  get mixer() {
    const { sea } = this
    if (!this.session || !sea || this.host.document.hidden) return
    if (this.busy && !this.held) this.hold()
    if (this.held && this.proof < 2) return
    if (this.blocked || this.misses) {
      // The clock starts well before the next check. Clear the label with it.
      if (sea.c.state !== 'running' || sea.c.currentTime < this.clock + .05) return
      this.recover()
    }
    // Heartbeats queued on a clock that stops between two checks would all
    // sound at once when it starts again. Large buffers move it every 0.1 s.
    if (sea.c.currentTime !== this.seen) {
      this.seen = sea.c.currentTime
      this.seenAt = Date.now()
    } else if (Date.now() - this.seenAt > 200) {
      sea.resync = true
      return
    }
    return sea
  }

  setChannel(name: string, enabled: boolean) {
    if (this.sea && this.sea.c.state !== 'closed') this.sea.setChannel(name, enabled)
  }

  private waitForTap(value: boolean) {
    if (this.blocked === value) return
    this.blocked = value
    if (!value) this.returnedAt = Date.now()
    this.changed()
  }

  private recover() {
    this.sea.resync = true
    this.misses = 0
    this.lastTap = -1
    this.waitForTap(false)
  }

  private open() {
    const sea = this.create()
    this.sea = sea
    this.clock = sea.c.currentTime
    this.misses = this.proof = 0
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

  // An output that the page stops itself starts again cleanly. One that iOS
  // stops while it plays may not. Fade before stopping.
  private leave() {
    this.left = Math.min(this.left, Date.now())
    // The scorecard lets the result cue finish after the session ends.
    // Cut that delayed fade short too, before a hidden page's timers stall.
    if (this.sea && this.sea.c.state !== 'closed') this.sea.mute()
    this.park(250)
  }

  private park(delay: number) {
    this.host.clearTimeout(this.parking)
    this.parking = this.host.setTimeout(() => {
      const { sea } = this
      if (this.session && !this.host.document.hidden) return
      if (sea && !sea.parked && sea.c.state !== 'closed') void sea.park().catch(() => {})
    }, delay)
  }

  private start(tap = false) {
    if (!this.session || this.host.document.hidden) return
    this.host.clearTimeout(this.parking)
    // After a second away the page may have slept, with the output stopped
    // behind its back. A glance at another tab leaves it alone.
    const restart = this.stale || Date.now() - this.left > 1000
    this.stale = false
    this.left = Infinity
    if (this.sea?.c.state === 'closed') this.discard()
    if (this.busy && !this.held) this.hold()
    // A new output can't start during a call. Wait for the end or for a tap.
    if (!this.sea && this.busy && !tap) return this.waitForTap(true)
    try {
      if (this.sea) this.sea.wake(restart)
      else this.open().wake()
      if (this.sea.c.state === 'running' && !this.misses && !this.held) this.waitForTap(false)
    } catch {
      // The output device can still be unavailable as the page returns.
      // Keep the gesture handlers alive even if no context exists yet.
      this.discard()
      this.waitForTap(true)
    }
  }

  // Say whether a tap led here. iOS only starts a new output from a tap.
  wake(tap = false) {
    const { document } = this.host
    if (!this.session) {
      const { signal } = this.session = new AbortController()
      this.clock = this.sea?.c.currentTime ?? 0
      this.misses = this.proof = 0
      this.lastTap = -1
      this.held = false
      const options = { capture: true, passive: true, signal }
      const resume = () => {
        const sea = this.sea
        if (this.left < Infinity || (sea && sea.c.state !== 'closed' && (!sea.active || sea.c.state !== 'running'))) this.start()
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
      this.outputSession?.addEventListener?.('statechange', () => {
        if (!this.busy) this.release()
        else if (!this.held) this.hold()
      }, options)
      const gesture = (event: Event) => {
        if (!event.isTrusted || document.hidden) return
        if (this.sea?.c.state === 'running' && !this.blocked && !this.misses && !this.held) return
        // A single tap can also dispatch two pointer events before touchend.
        if (!this.sea && event.type.startsWith('pointer')) return
        // Leave speaker taps to their own click handler. Consuming a
        // touchend first can turn a recovery tap into a mute. The button
        // keeps focus after a click, so let the other keys through.
        const { code } = event as KeyboardEvent
        if (code === 'KeyM' || ((!code || code === 'Space' || code === 'Enter') &&
            (event.target as Element)?.closest?.('#playSound, [data-do=audioGame], #audio'))) return
        // Don't shrink the retry label under a finger pressing another control.
        if (this.blocked && !code && event.type !== 'click' && (event.target as Element)?.closest?.('.diveHead button')) return
        this.retry()
      }
      for (const name of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'])
        document.addEventListener(name, gesture, options)
      const timer = this.host.setInterval(() => this.check(), 750)
      signal.addEventListener('abort', () => this.host.clearInterval(timer), { once: true })
    }
    // A link can open in a background tab. Listen for its return even
    // while the scene is loading, but leave the device alone until then.
    if (document.hidden) return this.leave()
    this.start(tap)
  }

  // Retry at once when a call ends, even without an AudioContext to poll.
  // Its "running" may be left over from before the call.
  private release() {
    if (!this.held) return
    this.stale = this.proof < 2
    this.held = false
    this.misses = 0
    // Remember a tap that came too early. The next one may replace the output.
    this.lastTap = Math.min(this.lastTap, 0)
    this.start()
  }

  private check() {
    const { sea } = this
    if (!this.session || this.host.document.hidden) return
    // Some returns update audioSession.state without dispatching an event.
    if (this.held && !this.busy) return this.release()
    if (this.busy && !this.held) return this.hold()
    // The first visible check can be the only sign that the tab is back.
    if (this.left < Infinity) return this.start()
    if (!sea) return
    // A clock can keep ticking while the master is still parked at zero.
    if (!sea.active) return this.start()
    const c = sea.c
    if (c.state === 'running' && c.currentTime > this.clock) {
      this.clock = c.currentTime
      this.proof++
      if (this.held && this.proof < 2) return
      if (!this.blocked) this.lastTap = -1
      if (this.misses || this.blocked) this.recover()
      return
    }
    sea.resync = true
    this.proof = 0
    this.misses++
    if (this.misses >= 2 || c.state === 'closed') this.waitForTap(true)
    if (c.state === 'closed') return
    if (c.state !== 'running') {
      // Ask again after 1, 2, 4, 8 … checks. The end of a call can go
      // unreported, and asking during one is refused without harm.
      if (!(this.misses & (this.misses - 1))) this.start()
      return
    }
    if (this.misses > 1) return
    // A single suspend/resume cycle can restart a stalled output unit.
    // A late completion must not undo a pause, mute or scene change.
    const session = this.session
    void sea.park().then(() => {
      if (session === this.session && sea === this.sea) this.start()
    }).catch(() => {})
  }

  retry(explicit = false) {
    if (!this.session || this.host.document.hidden) return
    if (!this.busy) this.held = false
    const c = this.sea?.c
    const frozen = c?.state === 'running' && c.currentTime === this.clock
    // Ordinary controls ask again first. Replace the output if that changed
    // nothing, or straight away for a tap on the speaker. While the browser
    // reports a call, give the output longer to answer in either case.
    const ignored = this.lastTap >= 0 && this.misses > this.lastTap
    const lost = c?.state === 'running' ? frozen : explicit || ignored || (this.misses > 3 && c?.currentTime > 0)
    const patient = !this.busy || (explicit ? ignored || this.misses > 3 : ignored && this.misses > 7)
    if (this.misses >= 2 && lost && patient) this.discard()
    else if (frozen && this.misses && this.lastTap !== this.misses) this.stale = true
    const { sea } = this
    this.start(true)
    // The tap that opened an output has not been ignored by it.
    if (sea && sea === this.sea) this.lastTap = this.misses
  }

  mute(after = 0) {
    this.session?.abort()
    this.session = undefined
    this.waitForTap(false)
    this.returnedAt = -Infinity
    if (this.sea?.c.state !== 'closed') this.sea?.mute(after)
    // A short pause keeps the device. In the menus it would only cost battery.
    this.park(this.host.document.hidden ? 250 : 1000 * after + 4000)
  }
}
