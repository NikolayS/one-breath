import { asset } from './media.ts'
import { seaState } from './swell.ts'
import { turnAge, firstDrawAt, linePull, pinchAmount, smooth } from './engine.ts'
import { catchDemand, gripWeight } from './immersion.ts'
import { block } from './speed-apnea.ts'

// Acoustic perspective follows the same swell components as the camera.
// Endpoints in the Arch and old replays sometimes have no site attached.
export function waterSound(d, clock?) {
  const air = ['ready', 'count', 'protocol', 'done'].includes(d.phase) ||
    !!d.blockStart && d.t < block.entry + .06
  if (!air) {
    // Only soften the water bed. Depth alarms and action cues stay clear.
    const haze = d.haze || 0
    return { air, cutoff: 120 + 530 * Math.exp(-d.depth * 0.19) - 55 * haze,
      gain: 0.94 - .58 * haze, rain: 0 }
  }
  const site = d.site || {}
  const { strength, trains, breeze, rain } = seaState(site)
  let moving = 0
  for (const [kx, kz, w, a] of trains)
    moving += a * w * Math.cos(kx * (d.drift?.x ?? 1.19) + kz * (d.drift?.z ?? -1.01) - clock * w)
  const sea = site.fresh || site.indoor || d.pool ? 0.08 : 0.35 + strength * 0.65
  const surge = Math.min(1, Math.abs(moving) * 7 * sea)
  const speed = d.drift?.speed || 0
  const wash = Math.min(1, 0.12 + sea * (0.17 * breeze + 0.37 * surge) + speed * 0.28)
  return {
    air,
    cutoff: 1550 + wash * 2400,
    gain: 0.52 + 0.7 * wash,
    rain: site.indoor || d.pool ? 0 : rain,
    wash,
    surge,
  }
}

// A stroke starts loading water shortly after its catch. Both the return
// and power sweeps of a monofin move water, at different levels.
export function strokeSound(d) {
  const style = d.e.style
  if (style === 'pull') {
    // FIM only changes the surrounding water. A fixed hand on a rope
    // shouldn't make the same descending splash as a passing fin.
    const cycle = d.filmPhase ?? d.cycle
    const side = Math.floor(cycle * 2) % 2 ? 1 : -1
    let weight = 0
    // Film frames store the turn time but omit the motor's turnCycle.
    const pivot = d.up && turnAge(d) < firstDrawAt
    if ((d.phase === 'down' || d.up) && !d.braking && !d.drift && !pivot) {
      const brace = smooth((d.d - d.target + 1.65) / 1.65) * (d.up ? 1 - smooth(turnAge(d) / .69) : 1)
      const pinch = d.gear?.clip ? 0 : pinchAmount(d) * smooth((d.target - d.d) / 1.14)
      weight = linePull(cycle) * gripWeight(d, side, brace, pinch)
    }
    const intensity = weight ? weight * (.33 + .67 * catchDemand(d)) : 0
    return { step: -1, pan: side * .11, gain: 0, hz: 0, duration: 0, flow: intensity }
  }
  // No-fins has two separate washes. Ignore phase alignment during
  // the turn and wait for the legs to drive out of the tuck.
  if (d.code === 'CNF') {
    const starting = (d.up || d.braking) && turnAge(d) < 1.2
    // A freefall correction skips the arm wash, including on playback.
    const skipPull = !d.up && d.freefall >= .92 && d.cycle % 1 < .62
    const step = starting ? -1 : skipPull ? 2 * Math.floor(d.cycle) - 1 : Math.floor(2 * d.cycle - .24)
    const kick = step % 2 === 1
    const load = (d.kickAccent || 0) * d.drive
    return { step, pan: 0, gain: d.drive * (kick ? .19 : .145) * (1 + .29 * load),
      hz: (kick ? 595 : 850) * (1 - .12 * load), duration: (kick ? .42 : .48) - .1 * load }
  }
  const step = Math.floor(d.cycle * (style === 'bare' ? 1 : 2) - 0.16)
  const left = step % 2 === 0
  const mono = style === 'mono'
  const load = (d.kickAccent || 0) * d.drive
  return {
    step,
    pan: mono || style === 'bare' ? 0 : left ? -0.28 : 0.28,
    gain: d.drive * (1 + 0.38 * load) * (mono ? (left ? 0.27 : 0.16) : 0.2),
    hz: (mono ? 420 : style === 'bare' ? 890 : 530) * (1 - 0.16 * load),
    duration: 0.57 - 0.18 * load,
  }
}

export const soundChannels = {
  heartbeat: 'Heartbeat',
  voice: 'Voice',
  music: 'Music cues',
  effects: 'Sound effects',
}

// Replacing a lost output happens inside a tap. Share the recordings between
// contexts so it doesn't cost a frame. A buffer outlives the context it came from.
const recordings: { rate?: number, water?: AudioBuffer, fine?: AudioBuffer, voice?: AudioBuffer } = {}

// Local synthesized water, transients, regulator-free underwater ambience.
export class AudioSea {
  declare c: AudioContext
  declare master: GainNode
  declare channels: Record<string, GainNode>
  declare data: AudioBuffer
  declare voice: AudioBuffer
  declare filter: BiquadFilterNode
  declare body: GainNode
  declare waterPan?: StereoPannerNode
  declare pulse: number
  declare beat: number
  declare zone: number
  declare interval: number
  declare plateWarned: boolean
  declare fine: AudioBuffer
  declare resync: boolean
  declare active: boolean
  declare parked: boolean
  declare dive: import('./engine.ts').Dive
  declare lastHeart: number
  declare swept: boolean
  declare breath: boolean
  declare signal: number
  declare nextWash: number
  declare nextRain: number
  declare nextMix: number
  declare freeBeat: number
  declare air: string

  static get contextType() {
    return window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  }

  constructor(private readonly mix: Record<string, boolean> = {}) {
    const C = AudioSea.contextType
    if (!C) throw new Error('Web Audio unavailable')
    this.c = new C()
    try {
      this.connect()
    } catch (error) {
      // Browsers limit the number of open contexts. Don't leave one behind.
      void this.c.close().catch(() => {})
      throw error
    }
  }
  private connect() {
    const c = this.c
    const master = (this.master = c.createGain())
    master.gain.value = 0
    master.connect(c.destination)
    // The depth alarm has its own interval / Off setting and follows master mute.
    this.channels = { alarm: master }
    for (const name of Object.keys(soundChannels)) {
      const level = c.createGain()
      level.gain.value = this.mix[name] === false ? 0 : 1
      level.connect(master)
      this.channels[name] = level
    }
    if (recordings.rate !== c.sampleRate) {
      const data = c.createBuffer(1, c.sampleRate * 6, c.sampleRate),
        samples = data.getChannelData(0)
      let y = 0
      for (let i = 0; i < samples.length; i++) {
        y = 0.982 * y + 0.017 * (Math.random() - 0.5)
        samples[i] = y
      }
      const fine = c.createBuffer(1, c.sampleRate * 1.6, c.sampleRate)
      const texture = fine.getChannelData(0)
      for (let i = 0; i < texture.length; i++) texture[i] = Math.random() * 2 - 1
      Object.assign(recordings, { rate: c.sampleRate, water: data, fine, voice: undefined })
    }
    this.data = recordings.water
    this.fine = recordings.fine
    this.voice = recordings.voice
    // Pre-rendered locally so pitch, phrasing and mouth timing are consistent
    // on phones, without requesting a microphone or an online voice.
    if (!this.voice)
      fetch(asset('assets/okay.wav'))
        .then((response) => response.arrayBuffer())
        .then((bytes) => c.decodeAudioData(bytes))
        .then((buffer) => {
          this.voice = buffer
          if (recordings.rate === c.sampleRate) recordings.voice = buffer
        })
        .catch(() => {}) // the caption and gesture still play with audio disabled
    const water = c.createBufferSource()
    water.buffer = this.data
    water.loop = true
    const filter = (this.filter = c.createBiquadFilter())
    filter.type = 'lowpass'
    filter.frequency.value = 650
    water.connect(filter)
    const body = (this.body = c.createGain())
    filter.connect(body)
    if (c.createStereoPanner) {
      this.waterPan = c.createStereoPanner()
      // Start with the original dual-mono ambience at its existing level.
      this.waterPan.channelCountMode = 'explicit'
      body.connect(this.waterPan).connect(this.channels.effects)
    } else body.connect(this.channels.effects)
    water.start()
    this.pulse = 0
    this.beat = -1
    this.zone = -1
  }
  setChannel(name: string, enabled: boolean) {
    this.mix[name] = enabled
    // Adjust the whole channel, including tails queued before pausing.
    this.channels[name].gain.setTargetAtTime(enabled ? 1 : 0, this.c.currentTime, 0.008)
  }
  // Restart an output that may have stopped while it still says "running".
  wake(restart = false) {
    const c = this.c
    if (this.active && c.state === 'running' && !this.parked && !restart) return
    // A restore can change the shared mix while the graph is parked.
    // A fade set on a stopped clock would leak the first samples on
    // return. Apply the current switches before starting the device.
    if (!this.active && this.mix) {
      const now = c.currentTime
      for (const name of Object.keys(soundChannels)) {
        const gain = this.channels[name].gain
        gain.cancelScheduledValues(now)
        gain.setValueAtTime(this.mix[name] === false ? 0 : 1, now)
      }
    }
    this.resync = true
    this.active = true
    if (restart && c.state === 'running' && !this.parked) this.park().catch(() => {})
    // The state can still say "running" just after suspend(). Resume anyway.
    if (this.parked || c.state !== 'running') c.resume().catch(() => {})
    this.parked = false
    this.master.gain.cancelScheduledValues(c.currentTime)
    this.master.gain.setTargetAtTime(0.49, c.currentTime, 0.12)
  }
  // Stop the device. Its clock and everything queued on it wait for wake().
  park() {
    this.parked = true
    return this.c.suspend()
  }
  mute(after = 0) {
    const t = this.c.currentTime
    this.active = false
    this.master.gain.cancelScheduledValues(t)
    this.master.gain.setTargetAtTime(0, t + after, 0.055)
  }
  confirm() {
    if (!this.active || this.c.state !== 'running' || !this.voice) return
    const c = this.c,
      src = c.createBufferSource(),
      now = c.currentTime
    const site = this.dive?.site
    const room = !!(site?.indoor || this.dive?.pool)
    const wall = site?.water === 'cenote'
    src.buffer = this.voice
    src.playbackRate.value = 0.995 + 0.01 * Math.random()
    // Keep the direct voice intelligible over the wash. A short, dull
    // reflection follows the water, with a later return from pool walls
    // or the cenote rim. No long feedback loop or full-room convolution.
    const ray = (lag, cutoff, volume, pan) => {
      const level = c.createGain()
      const filter = c.createBiquadFilter()
      level.gain.value = volume
      filter.type = 'lowpass'
      filter.frequency.value = cutoff
      filter.Q.value = 0.53
      if (lag) {
        const delay = c.createDelay(0.2)
        delay.delayTime.value = lag
        src.connect(delay)
        delay.connect(filter)
      } else src.connect(filter)
      filter.connect(level)
      if (pan && c.createStereoPanner) {
        const stereo = c.createStereoPanner()
        stereo.pan.value = pan
        level.connect(stereo)
        stereo.connect(this.channels.voice)
      } else level.connect(this.channels.voice)
    }
    ray(0, 7240, 0.84, 0)
    ray(0.0047, 1920, 0.129, -0.21)
    if (room || wall) {
      ray(room ? 0.029 : 0.061, 2950, room ? 0.15 : 0.092, 0.47)
      ray(room ? 0.054 : 0.089, 1600, room ? 0.09 : 0.055, -0.63)
    }
    src.start(now)
    this.wash(0.071, 1600, 620, 0.35, 0.09, 0, 'voice')
    this.wash(0.086, 2040, 520, 0.51, 0, 0.57, 'voice')
  }
  inhale() {
    if (!this.c) return
    const c = this.c,
      src = c.createBufferSource(),
      gain = c.createGain(),
      f = c.createBiquadFilter()
    const t = c.currentTime
    src.buffer = this.fine
    src.loop = true
    f.type = 'bandpass'
    f.frequency.setValueAtTime(650, t)
    f.frequency.linearRampToValueAtTime(1330, t + 1.85)
    f.Q.value = 0.75
    gain.gain.value = 0.0001
    gain.gain.linearRampToValueAtTime(0.22, t + 0.31)
    gain.gain.linearRampToValueAtTime(0.115, t + 1.13)
    gain.gain.linearRampToValueAtTime(0.13, t + 1.66)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 2.23)
    src.connect(f)
    f.connect(gain)
    gain.connect(this.channels.effects)
    src.start(t)
    src.stop(t + 2.25)
  }
  tone(freq = 0.5, to = 60, len = 0.1, volume = 0.13, delay = 0, channel = 'effects', sustain = 0) {
    const c = this.c
    if (!c) return
    const t = c.currentTime + delay,
      o = c.createOscillator(),
      g = c.createGain()
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(to, t + len)
    g.gain.setValueAtTime(0.00001, t)
    g.gain.exponentialRampToValueAtTime(volume, t + 0.017)
    if (sustain) g.gain.setValueAtTime(volume, t + sustain)
    g.gain.exponentialRampToValueAtTime(0.00001, t + len)
    o.connect(g)
    g.connect(this.channels[channel])
    o.start(t)
    o.stop(t + len + 0.05)
  }
  wash(volume, from, to, len, pan = 0, delay = 0, channel = 'effects') {
    const c = this.c,
      t = c.currentTime + delay
    const src = c.createBufferSource(),
      f = c.createBiquadFilter(),
      gain = c.createGain()
    src.buffer = this.fine
    f.type = 'lowpass'
    f.Q.value = 0.76
    f.frequency.setValueAtTime(from, t)
    f.frequency.exponentialRampToValueAtTime(to, t + len)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.12 * len)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + len)
    src.connect(f)
    f.connect(gain)
    if (c.createStereoPanner) {
      const p = c.createStereoPanner()
      p.pan.value = pan
      gain.connect(p)
      p.connect(this.channels[channel])
    } else gain.connect(this.channels[channel])
    src.start(t, Math.random() * 0.26, len)
  }
  cue(id) {
    if (!this.active || this.c.state !== 'running') return
    if (id === 'fill') {
      this.wash(0.19, 340, 1120, 0.32)
      this.tone(312, 482, 0.27, 0.085)
    }
    if (id === 'eq') this.tone(220, 1130, 0.14, 0.12)
    if (id.startsWith('glide')) {
      const pitch = [0, 392, 494, 587][Number(id.at(-1))]
      this.tone(pitch, pitch, 0.54, 0.062, 0, 'music')
      this.tone(pitch * 2, pitch * 2, 0.39, 0.029, 0.06, 'music')
    }
    if (id === 'tick') this.tone(660, 660, 0.24)
    if (id === 'top') this.tone(988, 988, 0.68)
    if (id === 'horn') {
      this.tone(730, 730, .45, .08, 0, 'effects', .32)
      this.tone(1460, 1460, .41, .032, 0, 'effects', .31)
    }
    if (id === 'surface') {
      this.wash(0.63, 3500, 270, 1.24)
      for (let i = 0; i < 14; i++)
        this.tone(180 + Math.random() * 460, 900 + Math.random() * 420, 0.16, 0.039, i * 0.038)
    }
    if (id === 'white')
      for (let i = 0; i < 4; i++)
        this.tone([330, 493, 659, 988][i], [330, 493, 659, 988][i], 1.1, 0.09, i * 0.102, 'music')
    if (['red', 'yellow', 'warning'].includes(id)) this.tone(290, 110, 0.78)
    if (['plate', 'tag', 'turn', 'good'].includes(id)) this.tone(id === 'plate' ? 620 : 825, 990, 0.43, 0.13)
  }
  update(d, alarm, clock = this.c.currentTime, seek = false) {
    // A suspended clock must never accumulate a backlog of effects.
    if (!this.active || this.c.state !== 'running') return
    // On unmute, initialize depth and stroke trackers from this frame.
    // Only new movement should produce a splash or a depth alarm.
    seek ||= this.resync
    this.resync = false
    const c = this.c,
      t = c.currentTime
    if (this.dive !== d || seek) {
      this.dive = d
      this.pulse = Math.max(this.pulse || 0, t + 60 / (d.bpm || 64))
      this.lastHeart = d.heartBeat || 0
      this.zone = null
      this.plateWarned = false
      this.beat = seek ? strokeSound(d).step : -1
      this.swept = seek && d.t > (d.blockStart ? block.entry : 0)
      this.breath = seek && d.phase === 'count' && d.count <= 2.42
      this.signal = seek ? d.protocol : 0
      this.nextWash = this.nextRain = this.nextMix = -1
      this.freeBeat = seek && d.drift ? Math.floor(2 * d.drift.cycle) : -1
      this.air = null
    }
    const stroke = strokeSound(d)
    if (t >= this.nextMix || this.air !== d.phase) {
      const mix = waterSound(d, clock)
      this.air = d.phase
      this.nextMix = t + 0.07
      const flow = mix.air ? 0 : stroke.flow ?? 0
      this.filter.frequency.setTargetAtTime(mix.cutoff + 36 * flow, t, 0.18)
      this.body.gain.setTargetAtTime(mix.gain + .085 * flow, t, 0.24)
      this.waterPan?.pan.setTargetAtTime(stroke.pan * flow, t, .14)
      const pan = () => Math.random() * 1.72 - 0.86
      if (mix.air && t > this.nextWash) {
        this.wash(
          0.022 + mix.wash * 0.14,
          1200 + Math.random() * 2300,
          340 + mix.surge * 580,
          0.33 + Math.random() * 0.57,
          pan(),
        )
        this.nextWash = t + (0.49 + Math.random() * 0.87) / (mix.wash + 0.36)
      }
      if (mix.rain && t > this.nextRain) {
        this.wash(
          0.013 + 0.046 * mix.rain,
          5100 + Math.random() * 2300,
          1150,
          0.14 + Math.random() * 0.21,
          pan(),
        )
        this.nextRain = t + (0.068 + Math.random() * 0.09) / (mix.rain + 0.12)
      }
    }
    if (d.drift) {
      const reach = Math.floor(2 * d.drift.cycle)
      if (reach !== this.freeBeat && d.drift.speed > 0.12)
        this.wash(0.14 * d.drift.speed, 2350, 290, 0.56, reach % 2 ? -0.46 : 0.46)
      this.freeBeat = reach
    }
    if (!this.breath && d.phase === 'count' && d.count <= 2.42) {
      this.breath = true
      this.inhale()
    }
    if (this.signal !== d.protocol) {
      this.signal = d.protocol
      if (d.protocol === 1) this.wash(0.31, 3900, 1100, 0.47, 0.22)
    }
    if (d.t > (d.blockStart ? block.entry : 0) && !this.swept && !d.sta) {
      this.wash(0.42, 1950, 150, 1.18)
      this.swept = true
    }
    const zone = alarm && !d.pool ? Math.floor(d.depth / alarm) : 0
    const nearPlate = !d.pool && !d.drift && d.target >= 15 && d.depth >= d.target - 5
    if (this.zone !== null && alarm && alarm === this.interval) {
      // A single, distinct warning replaces any coincident interval
      // tone. A stall near the threshold must not replay the warning.
      const checkPlate = nearPlate && !d.up && !d.braking
      const intervalCrossed = d.up ? zone < this.zone : zone > this.zone
      const sharedMark = checkPlate && zone * alarm === d.target - 5
      if (checkPlate && !this.plateWarned) {
        for (const delay of [0, .145, .29]) this.tone(1120, 1120, .094, .087, delay, 'alarm')
      } else if (intervalCrossed && !sharedMark) {
        this.tone(d.up ? 970 : 714, d.up ? 970 : 714, 0.18, 0.098, 0, 'alarm')
        if (d.up) this.tone(1180, 1180, 0.17, 0.08, 0.15, 'alarm')
      }
    }
    this.plateWarned ||= nearPlate
    this.interval = alarm
    this.zone = zone
    const { step, gain, hz, pan, duration } = stroke
    if (step >= 0 && step !== this.beat && d.drive > 0.28 && !d.sta && !d.recover && !d.automatic) {
      this.wash(gain, hz, 84, duration, pan)
    }
    this.beat = step
    const heart = d.heartBeat || 0
    const beat = d.heartPhase == null ? t > this.pulse : heart !== this.lastHeart
    this.lastHeart = heart
    if (beat && !seek && d.t && !d.recover && d.phase !== 'protocol' && d.phase !== 'done') {
      const presence = 1 + .5 * (d.haze || 0) + .35 * (d.deepStrain || 0)
      this.tone(82, 38, 0.27, 0.2 * presence, 0, 'heartbeat')
      this.tone(81, 43, 0.25, 0.115 * presence, 0.21, 'heartbeat')
      this.pulse = t + 60 / (d.bpm || 64)
    }
  }
}
