import { asset } from './media.js'

// Local synthesized water, transients, regulator-free underwater ambience.
export class AudioSea {
  constructor() {
    const C = window.AudioContext || window.webkitAudioContext
    if (!C) return
    const c = (this.c = new C())
    const master = (this.master = c.createGain())
    master.gain.value = 0
    master.connect(c.destination)
    const data = c.createBuffer(1, c.sampleRate * 6, c.sampleRate),
      samples = data.getChannelData(0)
    let y = 0
    for (let i = 0; i < samples.length; i++) {
      y = 0.982 * y + 0.017 * (Math.random() - 0.5)
      samples[i] = y
    }
    this.data = data
    // Pre-rendered locally so pitch, phrasing and mouth timing are consistent
    // on phones, without requesting a microphone or an online voice.
    fetch(asset('assets/okay.wav'))
      .then((response) => response.arrayBuffer())
      .then((bytes) => c.decodeAudioData(bytes))
      .then((buffer) => {
        this.voice = buffer
      })
      .catch(() => {}) // the caption and gesture still play with audio disabled
    const water = c.createBufferSource()
    water.buffer = data
    water.loop = true
    const filter = (this.filter = c.createBiquadFilter())
    filter.type = 'lowpass'
    filter.frequency.value = 650
    water.connect(filter)
    filter.connect(master)
    water.start()
    this.pulse = 0
    this.beat = -1
    this.zone = -1
    const fine = (this.fine = c.createBuffer(1, c.sampleRate * 1.6, c.sampleRate))
    const texture = fine.getChannelData(0)
    for (let i = 0; i < texture.length; i++) texture[i] = Math.random() * 2 - 1
  }
  wake() {
    if (!this.c) return
    this.c.resume().catch(() => {})
    this.master.gain.setTargetAtTime(0.49, this.c.currentTime, 0.12)
  }
  mute() {
    if (this.c) this.master.gain.setTargetAtTime(0, this.c.currentTime, 0.055)
  }
  confirm() {
    if (!this.c || !this.voice) return
    const c = this.c,
      src = c.createBufferSource()
    src.buffer = this.voice
    src.playbackRate.value = 0.986 + 0.028 * Math.random()
    src.connect(this.master)
    src.start()
    this.wash(0.064, 1600, 620, 0.36, 0.09)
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
    gain.connect(this.master)
    src.start(t)
    src.stop(t + 2.25)
  }
  tone(freq = 0.5, to = 60, len = 0.1, volume = 0.13, delay = 0) {
    const c = this.c
    if (!c) return
    const t = c.currentTime + delay,
      o = c.createOscillator(),
      g = c.createGain()
    o.frequency.setValueAtTime(freq, t)
    o.frequency.exponentialRampToValueAtTime(to, t + len)
    g.gain.setValueAtTime(0.00001, t)
    g.gain.exponentialRampToValueAtTime(volume, t + 0.017)
    g.gain.exponentialRampToValueAtTime(0.00001, t + len)
    o.connect(g)
    g.connect(this.master)
    o.start(t)
    o.stop(t + len + 0.05)
  }
  wash(volume, from, to, len, pan = 0) {
    const c = this.c,
      t = c.currentTime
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
      p.connect(this.master)
    } else gain.connect(this.master)
    src.start(t, Math.random() * 0.26, len)
  }
  cue(id) {
    if (!this.c) return
    if (id === 'fill') {
      this.wash(0.19, 340, 1120, 0.32)
      this.tone(312, 482, 0.27, 0.085)
    }
    if (id === 'eq') this.tone(220, 1130, 0.14, 0.12)
    if (id.startsWith('glide')) {
      const pitch = [0, 392, 494, 587][Number(id.at(-1))]
      this.tone(pitch, pitch, 0.54, 0.062)
      this.tone(pitch * 2, pitch * 2, 0.39, 0.029, 0.06)
    }
    if (id === 'tick') this.tone(660, 660, 0.24)
    if (id === 'top') this.tone(988, 988, 0.68)
    if (id === 'surface') {
      this.wash(0.63, 3500, 270, 1.24)
      for (let i = 0; i < 14; i++)
        this.tone(180 + Math.random() * 460, 900 + Math.random() * 420, 0.16, 0.039, i * 0.038)
    }
    if (id === 'white')
      for (let i = 0; i < 4; i++)
        this.tone([330, 493, 659, 988][i], [330, 493, 659, 988][i], 1.1, 0.09, i * 0.102)
    if (['red', 'yellow', 'warning'].includes(id)) this.tone(290, 110, 0.78)
    if (['plate', 'tag', 'turn', 'good'].includes(id)) this.tone(id === 'plate' ? 620 : 825, 990, 0.43, 0.13)
  }
  update(d, alarm) {
    if (!this.c) return
    const c = this.c,
      t = c.currentTime
    const air = d.phase === 'ready' || d.phase === 'count' || d.phase === 'protocol'
    this.filter.frequency.setTargetAtTime(air ? 3250 : 120 + 530 * Math.exp(-d.depth * 0.19), t, 0.4)
    if (this.dive !== d) {
      this.dive = d
      this.zone = null
      this.beat = -1
      this.swept = this.breath = false
      this.signal = 0
    }
    if (!this.breath && d.phase === 'count' && d.count <= 2.42) {
      this.breath = true
      this.inhale()
    }
    if (this.signal !== d.protocol) {
      this.signal = d.protocol
      if (d.protocol === 1) this.wash(0.31, 3900, 1100, 0.47, 0.22)
    }
    if (d.t && !this.swept && !d.sta) {
      this.wash(0.42, 1950, 150, 1.18)
      this.swept = true
    }
    const zone = alarm && !d.pool ? Math.floor(d.depth / alarm) : 0
    if (this.zone !== null && alarm && (d.up ? zone < this.zone : zone > this.zone)) {
      this.tone(d.up ? 970 : 714, d.up ? 970 : 714, 0.18, 0.098)
      if (d.up) this.tone(1180, 1180, 0.17, 0.08, 0.15)
    }
    this.zone = zone
    const step = Math.floor(d.cycle * (d.e.style === 'bi' ? 2 : 1))
    if (step !== this.beat && d.drive > 0.28 && !d.sta && !d.recover && !d.automatic) {
      this.wash(0.22 * d.drive, d.e.style === 'bare' ? 890 : 530, 84, 0.57, (step % 2 ? 1 : -1) * 0.28)
    }
    this.beat = step
    if (t > this.pulse && d.t && d.phase !== 'protocol') {
      this.tone(82, 38, 0.27, 0.2)
      this.tone(81, 43, 0.25, 0.115, 0.21)
      this.pulse = t + 1.16 - d.drive * 0.18 - (1 - d.energy / 100) * 0.35
    }
  }
}
