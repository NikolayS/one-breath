import type { Dive } from './engine.ts'
import type { strokeControl } from './glide.ts'

// A free-immersion pull costs least when the shoulders have rested through a
// glide and the body is still moving as the next hand closes on the line. A held
// button and a queued tap go straight into the next pull at the usual cost. There
// is nothing to lose here, only something to gain. Most of what a rhythm saves is
// the fatigue that fades in the glide. This comes on top and has to stay small, or
// good timing replaces the training that a deep dive should take.
export const easier = .2
const longer = .1
// From here on the game calls it well timed.
export const wellTimed = .5
// Seconds without a pull, on the clock of the dive, and speed along the line.
const rested = [.12, .5], moving = [.36, .62]
const ramp = (x: number, [from, to]: number[]) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
type Swimmer = Pick<Dive, 'code' | 'cycle' | 'v' | 'up' | 'freefall' | 'pullTiming'>

// 0 for a pull without a glide before it, 1 for one timed well. Arms lowered in
// freefall are not between two pulls: there the best next pull is none.
export function timing(d: Swimmer, rest: number) {
  return ramp(rest, rested) * ramp(d.up ? -d.v : d.v, moving) * (1 - ramp(d.freefall || 0, [0, .27]))
}
// Number of the pull that a press in this phase starts. Past the draw, the hand
// on its way forward is already the next one.
export const nextPull = (cycle: number) => Math.ceil(2 * cycle - .5 - 1e-6)
// What the pull in progress got out of the glide before it. It belongs to that
// pull alone, so nothing has to clear it when the button stays down.
export function timed(d: Swimmer) {
  const { pull, share } = d.pullTiming ?? {}
  return d.code === 'FIM' && pull === Math.floor(2 * d.cycle + 1e-6) ? share : 0
}
export const pullEffort = (d: Swimmer) => 1 - easier * timed(d)
export const pullForce = (d: Swimmer) => 1 + longer * timed(d)

// One line beside the diver: a pull and what the glide before it earned, then the
// glide, and the moment for the next pull. A press shows at once, while the hand
// is still reaching. An early tap says that it waits.
export function pullReadout(d: Dive, control: ReturnType<typeof strokeControl>) {
  if (!control.turning(d) && !control.wavering(d) && control.leg === d.phase) {
    if (control.tapped != null) return { label: 'Pull pending', value: '', lit: false }
    const reply = control.pullReply
    if (reply && d.t - reply.at < .52 && !control.timely(d))
      return { label: reply.linked ? 'Next pull queued' : 'Too early', value: '', lit: false }
  }
  const f = d.cycle % .5, now = Math.floor(2 * d.cycle + 1e-6)
  // Tapped, and the hand is on its way to the line or drawing past it.
  const own = d.cycle < control.until && (d.pullTiming?.pull > now || (d.pullTiming?.pull === now && f < .25))
  if ((own || (d.drive > .3 && f > .02 && f < .25)) && !d.openingStroke && !d.lineReleased) {
    const share = own ? d.pullTiming.share : timed(d)
    return share >= wellTimed ? { label: 'Timed pull', value: '−' + Math.round(100 * easier * share) + '% effort', lit: true } :
      { label: 'Pull', value: 'Usual effort', lit: false }
  }
  if (control.timely(d)) return { label: 'Pull now', value: control.distance.toFixed(1) + ' m', lit: true, due: true }
}
