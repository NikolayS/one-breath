// The dive advances in fixed steps of 1/90 s. At 60 Hz a picture gets one step
// and the next one two, at 120 Hz every fourth gets none, and everything beside
// the swimmer trembles. Draw the instant between the last two steps that belongs
// to the picture. Rules, recording and instruments keep the exact steps.
import { clamp, mix, type Dive } from './engine.ts'

export const tick = 1 / 90
// The same values that a replay blends between two recorded frames.
const drawn = ['t', 'd', 'v', 'best', 'cycle', 'drive', 'armDrive', 'freefall', 'wallTime', 'deadline'] as const

export class EvenClock {
  private dive?: Dive
  private from: Partial<Record<typeof drawn[number], number>> = {}
  private exact: Partial<Record<typeof drawn[number], number>> = {}
  private phase = ''
  private laps = 0
  private tag = false
  private hold?: number

  // Call before every step.
  note(dive: Dive) {
    this.dive = dive
    this.phase = dive.phase
    this.laps = dive.laps
    this.tag = dive.tag
    this.hold = dive.plantDepth
    for (const key of drawn) this.from[key] = dive[key]
  }
  // `left` is the time in seconds that the steps still lag behind the display.
  draw(dive: Dive, left: number, picture: () => void) {
    // The start, a wall, the plate and the surface begin a new movement.
    // Braking for an early turn runs on into the ascent.
    const flows = this.phase === dive.phase || (this.phase === 'down' && dive.up)
    if (this.dive !== dive || !flows || this.laps !== dive.laps || this.tag !== dive.tag) return picture()
    const { from, exact } = this
    const back = 1 - clamp(left / tick)
    for (const key of drawn) {
      const value = exact[key] = dive[key]
      if (value != null && from[key] != null) dive[key] = mix(value, from[key], back)
    }
    // Never before a gesture has begun. The judge's clock runs down.
    dive.t = Math.max(dive.t, dive.turnAt, dive.lastEq, dive.fillTime ?? 0)
    for (const at of [dive.clipAt, dive.maskAt, dive.signalAt]) if (at != null) dive.deadline = Math.min(dive.deadline, at)
    // At a continuous handover, sample the hold and the hand on the
    // same side of the half-cycle. Advancing just the arm to the end
    // of the tick doubles its speed for one picture on a fast display.
    const plant = dive.plantDepth
    const swap = plant !== this.hold
    const continuous = swap && dive.code === 'FIM' && dive.phase === 'down' && plant != null &&
      this.hold != null && Math.floor(from.cycle * 2) !== Math.floor(exact.cycle * 2)
    if (Math.abs(exact.cycle - from.cycle) > .1 || (swap && !continuous)) dive.cycle = exact.cycle
    else if (swap && Math.floor(dive.cycle * 2) === Math.floor(from.cycle * 2)) dive.plantDepth = this.hold
    try {
      picture()
    } finally {
      if (swap) dive.plantDepth = plant
      for (const key of drawn) if (exact[key] != null) dive[key] = exact[key]
    }
  }
}
