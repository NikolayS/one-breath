import { kickEnd } from './cnf.ts'

// Only live swimmers need a button controller. Replays and opponents already
// contain their stroke phase. A tap commits one stroke, a long press keeps
// driving, and releasing after a full stroke starts a coast immediately.
export function strokeControl(d) {
  if (d.sta || d.sprint || (d.sled && d.code !== 'VWT')) return null
  return new StrokeControl(d)
}

class StrokeControl {
  declare training: boolean
  declare marks: number[]
  declare best: number
  declare level: number
  declare start: number
  declare end: number
  declare until: number
  declare distance: number
  declare armed: boolean
  declare leg: string
  declare queued: boolean
  declare since: number

  constructor(d) {
    this.training = !d.sled && d.opts.mode === 'Training'
    this.marks = d.pool
      ? [1, 2.5, 4]
      : d.target <= 20
        ? [1, 2.5, 4.5]
        : [2, 5, Math.min(30, Math.floor(d.target / 2) - 6)]
    this.best = this.level = this.start = this.end = 0
    this.reset()
  }
  reset() {
    this.until = this.distance = 0
    this.armed = false
    this.leg = null
  }
  press(d) {
    // VWT swims back in bifins. Never queue a kick on the sled.
    if ((d.sled && !d.up) || d.lineReleased) return
    if (d.phase === 'count' || d.braking) {
      this.queued = true
      return
    }
    if (!['down', 'up', 'swim'].includes(d.phase)) return
    if (this.wavering(d)) {
      // Going on past the last warning takes a new press, held down. A
      // tap that keeps the old rhythm is not an answer to it.
      if (d.cueAt != null && d.t - d.cueAt > .3) d.resisting = d.t
      return
    }
    if (this.leg !== d.phase) this.reset()
    this.leg = d.phase
    // Account for the stroke that continues under inertia after release.
    const stroke = d.e.style === 'pull' ? 0.5 : 1
    const carry = !d.pool || d.e.style === 'bare' ? 0.46 : 0.28
    // Re-indexing at the turn is part of the tuck. It must not
    // consume a stroke the player queued before the legs opened.
    const start = d.openingStroke ? d.catchCycle : d.cycle
    if (d.code === 'CNF') {
      // Commit only to foot closure. A tap in the glide loads the
      // next catch, but an input mid-recovery mustn't add an entire
      // extra stroke after the player has stopped pressing.
      const cycle = Math.floor(start) + (start % 1 >= kickEnd ? 1 : 0)
      if (d.cycle >= this.until) this.until = cycle + kickEnd
      return
    }
    if (d.cycle >= this.until) this.until = start + stroke - carry / d.e.period
  }
  // A beginner's legs stop at the last warning, even with Kick held down.
  wavering(d) {
    return d.returnCue === 2 && d.beginner && !d.pushedOn && d.phase !== 'up'
  }
  tick(d, dt, held) {
    if (d.sled && !d.up) return d.tick(dt, held)
    if (this.wavering(d)) {
      if (!held) d.resisting = undefined
      if (d.t - d.resisting > .5) d.pushedOn = true
      else {
        held = false
        this.until = 0
      }
    }
    // Carry a held swim control across a tag just like a press during
    // the turn. Releasing before the first catch still earns one stroke.
    if (held && d.openingStroke && this.leg !== d.phase) this.press(d)
    if (this.leg !== d.phase) this.reset()
    const phase = (this.leg = d.phase)
    const from = d.d
    const fromCycle = d.cycle
    const wasSettled = d.settled
    const active = (held || fromCycle < this.until) && !d.lineReleased
    d.tick(dt, active, held)
    // During a freefall recovery the previous stroke can still park
    // before the new one starts. The phase jump is pose alignment and
    // must not consume a queued tap, even after the player lets go.
    if (d.code !== 'CNF' && fromCycle < this.until && !wasSettled && d.settled) this.until += d.cycle - fromCycle
    if (d.lineReleased) this.until = 0
    if ((phase === 'count' && d.phase !== 'count' && (held || this.queued)) || (phase === 'down' && d.up && this.queued)) {
      this.queued = false
      this.press(d)
    }
    if (d.sled || (phase !== 'down' && phase !== 'up' && phase !== 'swim')) return
    // A held input still includes a glide after a draw or frog kick.
    const coasting = d.lineGlide && phase === d.phase
    if (active && !coasting) {
      this.distance = 0
      if (d.drive > 0.64 && Math.abs(d.v) > 0.55) this.armed = true
      return
    }
    // A tap can park the hand at the next catch while the residual
    // drive decays. The coast continues without a gap in the replay.
    const continuing = (d.code === 'FIM' || d.code === 'CNF') && this.distance > 0
    if (!this.armed || (!coasting && !continuing && d.drive > 0.5)) return
    const distance = (d.d - from) * (phase === 'up' ? -1 : 1)
    // No credit for the automatic entry, drifting back, pressure stops,
    // waiting on the plate, or counting the same glide across a wall.
    if (distance < dt * 0.29 || d.ears >= 1) {
      this.reset()
      return
    }
    if (!this.distance) this.since = d.t - dt
    this.distance += distance
    if (this.distance <= this.best) return
    this.best = this.distance
    this.start = this.since
    this.end = d.t
    if (this.level < 3 && this.best >= this.marks[this.level]) {
      this.level++
      if (this.training) d.cue('glide' + this.level)
    }
  }
  result(d) {
    if (d.sled) return
    return {
      metres: Math.floor(this.best * 100) / 100,
      start: this.start,
      end: this.end,
      level: this.level,
      marks: this.marks,
      bonus: this.training && d.card === 'white' ? this.level * 15 : 0,
    }
  }
}
