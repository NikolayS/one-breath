// A phone with no speaker. It models how Safari and Chrome on iOS stop and
// restart Web Audio around app switches and calls, with page events and time
// under the test's control. Nothing here opens an audio device. The model
// follows WebKit's documented states and bug 263627, not a measured iPhone.
import { AudioPlayback } from '../src/audio-playback.ts'
import { watchPlay } from '../src/play-focus.ts'
import { AudioSea, soundChannels } from '../src/sound.ts'
import { beatPhase } from '../src/vitals.ts'

const channels = Object.keys(soundChannels)
export type Quirks = {
  quiet?: boolean // the end of an interruption is never reported
  late?: boolean // the interruption is only reported once the page is back
  lies?: boolean // an interrupted output still says "running"
  lost?: 'stuck' | 'all stuck' | 'closed' // it can't start again, or only if stopped first
  relock?: boolean // sound needs a new tap after the system stopped it
  deaf?: boolean // no navigator.audioSession, as before iOS 16.4
  unsettled?: boolean // promises from suspend() and resume() never settle
  abrupt?: boolean // the page sleeps before another timer can run
  refuse?: number // seconds after an app switch while the device can't start
}
type Listener = { type: string, run: (event: any) => void, capture: boolean, signal?: AbortSignal }

class Bus {
  private listeners: Listener[] = []
  addEventListener(type: string, run: Listener['run'], options: any = {}) {
    this.listeners.push({ type, run, capture: options === true || !!options.capture, signal: options.signal })
  }
  send(type: string, extra = {}) {
    const event = { type, target: this, isTrusted: true, preventDefault() {}, ...extra }
    for (const capture of [true, false])
      for (const l of this.listeners.filter(l => l.type === type && l.capture === capture))
        if (!l.signal?.aborted) l.run(event)
    this.listeners = this.listeners.filter(l => !l.signal?.aborted)
  }
}

class Param {
  private ramps: { to: number, at: number, scale: number }[] = []
  constructor(public value: number, private clock: () => number) {}
  cancelScheduledValues(t: number) { this.ramps = this.ramps.filter(r => r.at < t) }
  setTargetAtTime(to: number, at: number, scale: number) { this.ramps.push({ to, at, scale }) }
  setValueAtTime(to: number, at: number) { this.ramps.push({ to, at, scale: 0 }) }
  linearRampToValueAtTime() {}
  exponentialRampToValueAtTime() {}
  get level() {
    let value = this.value
    for (const [i, { to, at, scale }] of this.ramps.entries()) {
      const until = Math.min(this.clock(), this.ramps[i + 1]?.at ?? Infinity)
      if (!scale && until >= at) value = to
      else if (until > at) value = to + (value - to) * Math.exp((at - until) / scale)
    }
    return value
  }
}

// One AudioContext. `running` is the hardware callback, `state` is what the
// browser says about it. The two can disagree.
class Output {
  static phone: Phone
  readonly sampleRate = 4000
  readonly destination = {}
  readonly tones: { at: number, name?: string }[] = []
  onstatechange: (() => void) | null = null
  state = 'suspended'
  currentTime = 0
  running = false
  wanted = false
  unlocked = false
  dead = false
  master?: any
  private gains: any[] = []
  private turn = 0
  private phone = Output.phone

  constructor() {
    if (this.phone.outputs.filter(o => o.state !== 'closed').length > 3) throw Error('Too many open audio contexts')
    this.phone.outputs.push(this)
  }
  set(state: string) {
    if (this.state === state || this.state === 'closed') return
    this.state = state
    this.phone.later(0, () => this.onstatechange?.(), true)
  }
  private settle(ok: boolean) {
    return this.phone.quirks.unsettled || !ok ? new Promise<void>(() => {}) : Promise.resolve()
  }
  resume() {
    this.phone.asked++
    if (this.state === 'closed') return Promise.reject(Error('Closed'))
    this.wanted = true
    if (!this.unlocked && !this.phone.tapping) return this.settle(false)
    this.unlocked = true
    if (this.phone.call || this.dead) return this.settle(false)
    if (this.phone.time < this.phone.refusing) return Promise.reject(Error('Failed to start the audio device'))
    // Asking to play also clears an interruption that nothing holds any more.
    this.phone.flag('active')
    const turn = ++this.turn
    this.phone.later(.03, () => {
      // Resuming an output that already says "running" does nothing.
      if (turn !== this.turn || this.state === 'running' || this.phone.call || this.dead) return
      this.running = true
      this.set('running')
    })
    return this.settle(true)
  }
  suspend() {
    if (this.state === 'closed') return Promise.reject(Error('Closed'))
    this.wanted = false
    this.turn++
    this.phone.later(.01, () => { this.running = false; this.set('suspended') })
    return this.settle(true)
  }
  close() {
    this.running = false
    this.state = 'closed'
    return this.settle(true)
  }
  interrupt() {
    const { lost, lies } = this.phone.quirks
    if (lost === 'closed') { this.running = false; return this.set('closed') }
    if (lost === 'all stuck' || (lost && this.running)) this.dead = true
    const was = this.running
    this.running = false
    this.turn++
    if (!was || !lies) this.set('interrupted')
  }
  restore() {
    if (this.state !== 'interrupted') return
    if (this.wanted && this.unlocked && !this.dead) this.running = true
    this.set(this.running ? 'running' : 'suspended')
  }

  createBuffer(_: number, length: number) { return { getChannelData: () => new Float32Array(length) } }
  decodeAudioData() { return Promise.resolve({}) }
  private node(extra = {}) {
    const node: any = { to: null, connect(n: any) { node.to = n; return n }, disconnect() { node.to = null }, start() {}, stop() {}, ...extra }
    return node
  }
  private param(value: number) { return new Param(value, () => this.currentTime) }
  createGain() {
    const node = this.node({ gain: this.param(1) })
    this.master ??= node
    if (this.gains.length <= channels.length) this.gains.push(node)
    return node
  }
  createBufferSource() { return this.node({ playbackRate: this.param(1) }) }
  createBiquadFilter() { return this.node({ frequency: this.param(350), Q: this.param(1) }) }
  createStereoPanner() { return this.node({ pan: this.param(0) }) }
  createDelay() { return this.node({ delayTime: this.param(0) }) }
  createOscillator() {
    const node = this.node({ frequency: this.param(440) })
    // The mixer opens a gain for the master first, then one for each channel.
    node.start = (at: number) => this.tones.push({ at, name: channels[this.gains.indexOf(node.to.to) - 1] })
    return node
  }
}

export class Phone {
  time = 0
  asked = 0
  refusing = 0
  call = false
  asleep = false
  tapping = false
  readonly outputs: Output[] = []
  readonly document = Object.assign(new Bus(), { hidden: false })
  readonly session = Object.assign(new Bus(), { state: 'inactive' })
  readonly window: any
  frame = (_: number) => {}
  private jobs: { at: number, run: () => void, script: boolean, every?: number }[] = []

  constructor(readonly quirks: Quirks = {}) {
    Output.phone = this
    Date.now = () => 1000 * this.time
    const timer = (every: boolean) => (run: () => void, ms = 0) => {
      const job = { at: this.time + ms / 1000, run, script: true, every: every ? ms / 1000 : undefined }
      this.jobs.push(job)
      return job
    }
    const clear = (job: any) => { this.jobs = this.jobs.filter(j => j !== job) }
    this.window = Object.assign(new Bus(), {
      document: this.document, AudioContext: Output, navigator: quirks.deaf ? {} : { audioSession: this.session },
      setTimeout: timer(false), setInterval: timer(true), clearTimeout: clear, clearInterval: clear,
    })
    Object.assign(globalThis, { window: this.window, fetch: async () => { throw Error('No network in this test') } })
  }
  later(seconds: number, run: () => void, script = false) { this.jobs.push({ at: this.time + seconds, run, script }) }
  flag(state: string) {
    if (this.session.state === state) return
    this.session.state = state
    this.later(0, () => this.session.send('statechange'), true)
  }
  private interrupt() {
    for (const output of this.outputs) if (output.state !== 'closed') output.interrupt()
    this.flag('interrupted')
  }
  private release() {
    this.flag('active')
    for (const output of this.outputs) output.restore()
  }
  async pass(seconds: number) {
    const end = this.time + seconds - 1e-9
    while (this.time < end) {
      this.time += .05
      for (const output of this.outputs) if (output.running) output.currentTime += .05
      // Timers wait while the page sleeps, and hidden pages batch them each second.
      const held = this.asleep || (this.document.hidden && Math.floor(this.time) === Math.floor(this.time - .05))
      for (const job of [...this.jobs]) {
        if (job.at > this.time || (job.script && held) || !this.jobs.includes(job)) continue
        if (job.every) job.at = this.time + job.every
        else this.jobs.splice(this.jobs.indexOf(job), 1)
        job.run()
      }
      if (!this.asleep && !this.document.hidden) this.frame(.05)
      for (let i = 0; i < 4; i++) await null
    }
  }
  // Leave for another tab, or for another app that lets the system suspend the page.
  async leave(app = true, seconds = 3) {
    this.document.hidden = true
    this.document.send('visibilitychange')
    this.window.send('pagehide')
    if (!app) return this.pass(seconds)
    if (!this.quirks.abrupt) await this.pass(1.2)
    this.asleep = true
    if (this.quirks.late) for (const output of this.outputs) output.running = false
    else this.interrupt()
    await this.pass(seconds)
  }
  async back(events = ['visibilitychange', 'pageshow', 'focus'], app = true) {
    this.asleep = this.document.hidden = false
    if (app && this.quirks.relock) for (const output of this.outputs) output.unlocked = false
    this.refusing = app ? this.time + (this.quirks.refuse ?? 0) : 0
    for (const event of events) (event === 'visibilitychange' ? this.document : this.window).send(event)
    if (!app || this.call) return
    if (this.quirks.late) this.later(.4, () => this.interrupt())
    if (!this.quirks.quiet) this.later(.6, () => this.release())
  }
  ring() { this.call = true; this.interrupt() }
  hangUp() { this.call = false; if (!this.quirks.quiet) this.release() }
  async tap(where: 'water' | 'speaker' | 'sheet' = 'water', click = () => {}) {
    const target = { closest: (rule: string) => where === 'speaker' && /playSound|diveHead/.test(rule) ? target : null }
    // The window sees a touch before the document does.
    const send = (type: string) => { this.window.send(type, { target }); this.document.send(type, { target }) }
    send('pointerdown')
    await this.pass(.1)
    this.tapping = true
    for (const type of ['pointerup', 'touchend', 'click']) send(type)
    click()
    this.tapping = false
    await this.pass(.05)
  }
  get audible() { return !this.call && this.outputs.some(o => o.running && o.master.to && o.master.gain.level > .1) }
  get open() { return this.outputs.filter(o => o.state !== 'closed') }
}

// The wiring from app.ts and film.ts: an untimed swim resumes by itself, a
// timed dive waits for Resume, and a replay only parks its mixer.
export type Kind = 'swim' | 'dive' | 'replay'
export class Game {
  sound = true
  mix: Record<string, boolean> = {}
  paused = false
  sheet = false
  diver: any = { phase: 'down', t: 8, bpm: 72, heartBeat: 0, heartPhase: 0, depth: 12, d: 12, target: 40,
    cycle: 3, drive: 0, energy: 90, protocol: 0, e: { style: 'mono' }, code: 'CWT' }
  readonly playback: AudioPlayback
  constructor(readonly phone: Phone, readonly kind: Kind) {
    this.playback = new AudioPlayback(() => new AudioSea(this.mix), () => {}, phone.window)
    watchPlay({
      signal: new AbortController().signal, active: () => !this.paused, timed: () => kind === 'dive',
      pause: (value: boolean, background = false) => this.pause(value, background), releaseKeys() {},
    }, phone.window)
    phone.frame = dt => {
      if (this.paused) return
      this.diver.t += dt
      beatPhase(this.diver, dt)
      if (this.sound) this.playback.mixer?.update(this.diver, 10, this.diver.t)
    }
  }
  get label() { return this.sound && this.playback.waiting }
  get wanted() { return this.sound && !this.paused && !this.phone.document.hidden }
  activate(tap = false) { if (this.sound && !this.phone.document.hidden) this.playback.wake(tap) }
  pause(value: boolean, background = false) {
    if (value === this.paused) return
    this.paused = value
    this.sheet = value && !background
    if (value) this.playback.mute()
    else this.activate(!background)
  }
  switchSound() {
    this.sound = !this.sound
    if (!this.sound) return this.playback.mute()
    this.playback.resetOutput()
    if (!this.paused) this.activate(true)
  }
  toggle(channel: string) {
    this.mix[channel] = this.mix[channel] === false
    this.playback.setChannel(channel, this.mix[channel])
  }
  start() { return this.phone.tap('water', () => this.activate(true)) }
  resume() { return this.phone.tap('sheet', () => this.pause(false)) }
  speaker() {
    return this.phone.tap('speaker', () => this.sound && (this.playback.waiting || this.playback.justBack)
      ? this.playback.retry(true) : this.switchSound())
  }
}
