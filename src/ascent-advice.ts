import type { Dive } from './engine.ts'

// Long enough to read a line of the trainer and look back at the diver.
const readable = 2000
type Line = { title: string, hint: string }

// The way up has three parts: swim, let the water lift, get ready for the
// surface. Each has one instruction, and none returns once it is left behind.
export class AscentAdvice {
  declare dive: Dive
  declare line: Line
  declare since: number
  declare part: number
  begin(d: Dive) {
    if (this.dive === d) return
    this.dive = d
    this.part = 0
    this.line = undefined
  }
  // On the line a rhythm costs less than a held button, and the glide meter asks
  // for each pull. Everyone else keeps swimming.
  swim(d: Dive, on = '') {
    if (d.code === 'NLT') return 'Hold Space to lift faster.'
    if (d.code === 'SKA') return 'Hold Space to haul the line from the surface.'
    return d.code === 'FIM' ? 'Tap Space to pull, glide, then tap again.' : 'Hold Space to ' + d.e.action.toLowerCase() + on + '.'
  }
  next(d: Dive, pressing = true): Line {
    this.begin(d)
    const near = d.d < Math.min(4, .3 * d.target)
    // One cue on entering the lift. Repeated brief strokes must not
    // alternate between a release prompt and an acknowledgement.
    if (near) this.part = 3
    else if (this.part === 0 && d.liftedHome) this.part = pressing ? 1 : 2
    return this.part === 3 ? { title: 'Final ascent', hint: 'The ' + d.rules.name + ' surface signals come next.' } :
      d.code === 'NLT' ? { title: 'Lift bag', hint: this.swim(d) } :
      d.code === 'SKA' ? { title: 'Team haul', hint: this.swim(d) } :
      this.part ? { title: this.part === 2 ? 'Gliding up' : 'Release to glide', hint: 'The water lifts your diver from here.' } :
      { title: 'Swim to the surface', hint: this.swim(d) }
  }
  // Keep a line until it has been read. Danger doesn't wait, and its
  // countdown goes on under the same title.
  hold(d: Dive, line: Line, now: number, danger = false): Line {
    this.begin(d)
    const old = this.line
    if (old && (old.title === line.title ? old.hint === line.hint || !danger : !danger && now - this.since < readable)) return old
    if (old?.title !== line.title) this.since = now
    return this.line = line
  }
}
