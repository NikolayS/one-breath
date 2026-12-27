import { kickEnd } from './cnf.ts'
import { nextPull, timing, wellTimed } from './pull-timing.ts'

// Only live swimmers need a button controller. Replays and opponents already
// contain their stroke phase. A tap commits one stroke, a long press keeps
// driving, and releasing after a full stroke starts a coast immediately.
export function strokeControl(d) {
  if (d.sta || d.sprint || (d.sled && d.code !== 'VWT')) return null
  return new StrokeControl(d)
}

// A swimmer in rhythm taps a little before the stroke has run out. Seconds of
// the dive, so the same part of a stroke counts at any game speed.
const early = .7
// Seconds on the screen that a call for a pull needs to be read and answered.
const answerable = .5
const reaction = .38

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
  // When the next stroke was tapped, if that was before the end of this one.
  declare tapped: number | null
  // Feedback only. The cadence still decides which taps count.
  declare pullReply: { at: number, linked: boolean } | null
  // Seconds since the last pull on this leg let go. None before the first.
  declare rest: number | null
  // Free-immersion pulls that caught a glide.
  declare timed: number
  // Whether this glide calls for a pull. Settled once, as the moment comes, so
  // the call can't flash up just before the water takes over. None until then.
  declare calls: boolean | null
  // Screen time still available to answer a training prompt. A glide's
  // natural reward can vanish in less than one human reaction time.
  declare response: number

  constructor(d) {
    this.training = !d.sled && d.opts.mode === 'Training'
    this.marks = d.pool
      ? [1, 2.5, 4]
      : d.target <= 20
        ? [1, 2.5, 4.5]
        : [2, 5, Math.min(30, Math.floor(d.target / 2) - 6)]
    this.best = this.level = this.start = this.end = this.timed = 0
    this.reset()
  }
  reset() {
    this.until = this.distance = 0
    this.armed = false
    this.leg = this.tapped = this.rest = this.calls = null
    this.pullReply = null
    this.response = 0
  }
  press(d) {
    // VWT swims back under fin power. Never queue a kick on the sled.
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
    this.pullReply = null
    // Account for the stroke that continues under inertia after release.
    const stroke = d.e.style === 'pull' ? 0.5 : 1
    const carry = !d.pool || d.e.style === 'bare' ? 0.46 : 0.28
    // Re-indexing at the turn is part of the tuck. It must not
    // consume a stroke the player queued before the legs opened.
    const start = d.openingStroke ? d.catchCycle : d.cycle
    // Fins keep the next kick for a new tap: two in a row reach forward.
    if (d.cycle < this.until) {
      if ((d.e.style === 'pull' || d.e.style === 'bare') && !this.turning(d)) this.tapped = d.t
      return
    }
    if (d.code === 'CNF') {
      // Commit only to foot closure. A tap in the glide loads the
      // next catch, but an input mid-recovery mustn't add an entire
      // extra stroke after the player has stopped pressing.
      const cycle = Math.floor(start) + (start % 1 >= kickEnd ? 1 : 0)
      this.until = cycle + kickEnd
      return
    }
    if (d.code === 'FIM') this.time(d, start)
    this.until = start + stroke - carry / d.e.period
  }
  // What this pull gets out of the glide before it. A press during a pull never
  // comes this far, so more taps can't earn more.
  time(d, cycle: number) {
    const natural = this.rest == null ? 0 : timing(d, this.rest)
    // An answer earns the minimum timed credit, never a perfect glide.
    const share = this.answering(d) ? Math.max(natural, wellTimed) : natural
    this.response = 0
    d.pullTiming = { pull: nextPull(cycle), share }
    this.rest = 0
    if (share >= wellTimed) this.timed++
  }
  answering(d) {
    if (!(this.response > 0) || this.leg !== d.phase || d.cycle < this.until || this.turning(d)) return false
    if (d.up) return d.v < -.06 && !d.liftedHome && !d.sinking && !d.atBottomStop
    return this.leg === 'down' && !d.nearingPlate && d.v > .06 && (d.freefall || 0) < .12 &&
      !d.eqLocked && d.ears < 1 && !d.returnCue
  }
  updateCall(d, dt: number, active: boolean) {
    if (d.code !== 'FIM') return
    const rate = d.playRate || 1
    if (this.response > 0) {
      this.response -= dt / rate
      if (active || !this.answering(d)) this.response = 0
    }
    // At 3× and 4× a whole glide can pass while the player reads
    // the prompt. Call a fast coast a little earlier at those speeds.
    const lead = this.training && rate >= 3 && !active && this.leg === d.phase && this.rest != null &&
      this.rest >= .31 - .09 * (rate - 2) && !this.turning(d) && !d.freefall &&
      (d.up ? d.v <= -.56 && !d.liftedHome : d.phase === 'down' && d.v >= .56)
    if (!lead && !this.ripe(d)) {
      if (!this.response) this.calls = null
      return
    }
    if (this.calls != null) return
    if (d.up) {
      // A glide only slows down, so the lift is at least this far away.
      this.calls = !d.liftsAt(d.depth + answerable * rate * d.v)
    } else {
      // Leave room for the plate cue. Estimate how far a slowing
      // diver will coast during the response time, in game seconds.
      const elapsed = reaction * rate
      const coast = elapsed * d.v / (1 + .5 * elapsed)
      // A fast playback can park the arms before a tap gets back. At
      // buoyancy crossover the coach should let the diver enter freefall.
      const falling = this.training && rate > 1 && d.buoyancyAt(d.depth + coast) < 0
      this.calls = !falling && d.target - d.d > .85 + coast && !d.lowDescentReserve
    }
    // Up to one more display interval can pass before the first
    // rendered frame, especially on a busy phone.
    if (this.calls && this.training) this.response = reaction + .045
  }
  // A press right now would catch the glide, and there is time to ask for it.
  timely(d) {
    return !!this.calls && (this.ripe(d) || this.answering(d))
  }
  // Where the water does the rest of the way up, nothing asks for another pull.
  ripe(d) {
    return d.code === 'FIM' && !d.liftedHome && this.rest != null && this.leg === d.phase && d.cycle >= this.until &&
      !this.turning(d) && !this.wavering(d) && timing(d, this.rest) >= wellTimed
  }
  turning(d) {
    return d.lineReleased || d.braking || (!d.up && (d.turnPending || d.tagQueued))
  }
  // One early tap waits for the end of the stroke, and not for long.
  chain(d, held) {
    if (this.tapped == null) return false
    const expired = d.t - this.tapped > early
    const fim = this.training && d.code === 'FIM'
    // The arm may take longer to finish than the tap can wait. Report
    // expiry when it happens, even if the first pull is still running.
    if (d.cycle < this.until && !(fim && expired)) return false
    const turning = this.turning(d)
    if (fim && !turning && !(expired && held)) this.pullReply = { at: d.t, linked: !expired }
    if (turning || expired) {
      this.tapped = null
      return false
    }
    // After a short kick in freefall the legs let go first. Without that
    // the next one would be a full stroke, with the arms overhead.
    if (d.trimKick) return true
    this.tapped = null
    // Each tap is one stroke, so the hands keep their beat.
    this.until += d.e.style === 'pull' ? .5 : 1
    return false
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
        this.tapped = null
      }
    }
    // A hold through a tag or wall turn queues the same first stroke
    // as a fresh tap. Letting go in the tuck still earns that stroke.
    const pushingOff = d.phase === 'swim' && d.laps > 0 && d.pushTime < 0
    if (held && this.leg !== d.phase && (d.openingStroke || pushingOff)) this.press(d)
    if (this.leg !== d.phase) this.reset()
    const phase = (this.leg = d.phase)
    const from = d.d
    const fromCycle = d.cycle
    const wasSettled = d.settled
    const cue = d.returnCue
    const active = !this.chain(d, held) && (held || fromCycle < this.until) && !d.lineReleased
    d.tick(dt, active, held)
    // The player can turn before another simulation step at the wall.
    // Invalidate the old length even if both ticks start in 'swim'.
    if (phase === 'swim' && d.phase === 'wall') this.leg = null
    if (active) this.rest = 0
    else if (this.rest != null) this.rest += dt
    this.updateCall(d, dt, active)
    // The last warning is a new question. An older tap is no answer to it.
    if (d.returnCue === 2 && cue !== 2) this.tapped = null
    // During a freefall recovery the previous stroke can still park
    // before the new one starts. The phase jump is pose alignment and
    // must not consume a queued tap, even after the player lets go.
    if (d.code !== 'CNF' && fromCycle < this.until && !wasSettled && d.settled) this.until += d.cycle - fromCycle
    if (d.lineReleased) {
      this.until = 0
      this.tapped = null
    }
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
      // Stop adding glide metres. A cue already on screen can still be
      // answered while there is some forward motion.
      if (!this.answering(d)) this.reset()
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
      timed: d.code === 'FIM' ? this.timed : undefined,
      bonus: this.training && d.card === 'white' ? this.level * 15 : 0,
    }
  }
}
