import type { Dive } from './engine.ts'

// A new player learns during the first dives. One line at a time, when it is
// needed, until the first white card or a tap on Skip tips.
type Learner = { guided?: boolean, logs?: { card?: string }[], training?: { xp?: number } }
export const learning = (state: Learner) =>
  !state.guided && !state.training?.xp && !state.logs?.some(log => log.card === 'white')
export function learned(state: Learner) {
  state.guided = true
}

const say = (title: string, hint: string) => ({ title, hint })
// Null leaves the usual prompt in place, including every warning and stop.
export function lesson(d: Dive, touch: boolean): { title: string, hint: string } | null {
  if (d.pool || d.sled || d.finished) return null
  const swim = touch ? d.e.action : 'Space'
  if (d.phase === 'ready') return say('Take one breath',
    'Swim down the line to ' + d.target + ' m, take the tag and bring it back up.')
  if (d.phase === 'count') return say('Final breath', 'Your diver holds it. You keep breathing.')
  if (d.phase === 'protocol') {
    const steps = d.rules.handOnly ? ['Show OK'] : [d.gear.clip ? 'Nose clip, then goggles' : 'Remove mask', 'Show OK', 'Say “I’m OK”']
    const step = Math.min(d.protocol, steps.length - 1)
    return say('Signal ' + (step + 1) + ' of ' + steps.length, touch ? 'Tap ' + steps[step] + '.' :
      'Press ' + (step + 1) + ' · ' + steps[step] + '.')
  }
  if (d.ears >= 1 || d.returnCue || d.braking || d.earlyTurn || d.sinking || d.lineReleased || d.atBottomStop ||
      d.eqLocked || d.canFill || d.stalled > 2.5 || (d.up && !d.tag) || d.tagQueued) return null
  // After a tired start the way back can be in doubt before the running
  // estimate has anything to go by. The call to turn never waits for a lesson,
  // and no lesson says to swim on when it eases for a moment between strokes.
  if (d.lowDescentReserve || (d.phase === 'down' && d.warned?.length)) return null
  if (d.phase === 'plate' || d.canQueueTag) return say('Take the tag', touch ? 'Tap Tag & turn.' : 'Press T to take it and turn.')
  if (d.phase === 'down') {
    if (d.ears > .61 && !d.assist) return say('The gauge is gold', touch ? 'Tap Equalize.' : 'Press E to equalize.')
    if (d.t - d.wastedAt < 1.3) return null
    if (!d.assist && d.eqCount === 1 && d.t - d.lastEq < 2.2) return say('Well done', 'Do that each time the gauge turns gold.')
    return d.d < 3 ? say('Hold ' + swim, 'Swim down the line.') :
      say('Keep holding ' + swim, (d.finnedDepth ? 'The tag is at ' : 'Wait for the tag at ') + d.target + ' m.')
  }
  // A heavy setup can still sink in the last few metres.
  return d.d > 4.5 || !d.liftedHome ? say('Hold ' + swim, 'Bring the tag up to the surface.') :
    say('Let go of ' + swim, 'You float up from here. The surface signals come next.')
}
