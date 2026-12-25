// One shared clock for the no-fins rig and the motor. The units here
// are fractions of a stroke, except for the pivot (seconds since turn).
const ease = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const pulse = (x, start, full, end, stop) => ease(start, full, x) * (1 - ease(end, stop, x))
export const openAt = 1.54
export const kickEnd = .808
export const turnKick = t => pulse(t, 1.13, 1.34, 1.42, 1.64)
export const cnfPull = f => pulse(f, .056, .151, .24, .327)
export const frogKick = f => pulse(f, .595, .665, .726, kickEnd)
export const cnfRecovery = f => pulse(f, .39, .5, .59, .7)

// Spend less time coasting into opposing buoyancy. Shortening that
// interval also shortens the time over which to budget each impulse.
export const opposingLoad = b => ease(.03, .51, b)
export const glideRate = (kick, load) => .79 + 1.66 * Math.max(kick, load)

// The timing that drives the motor stays the same. A swimmer pushing
// away from the plate opens a wide catch. As the load comes off, less
// of the sweep goes outside the shoulders. Use quantities that survive
// a replay seek, including on films recorded before this change.
export function ascentStroke(t: number, depth: number, resistance: number, reserve: number, kick: number) {
  const active = ease(1.49, 1.81, t) * ease(2.4, 4.5, depth)
  const spent = ease(78, 24, reserve)
  const variation = .12 * Math.sin(.82 * t) + .07 * Math.sin(1.57 * t + 1.2)
  return active * Math.max(-1, Math.min(1, .93 * kick + .34 * opposingLoad(resistance) -
    spent * (.96 - .55 * kick) + variation))
}

// Work on the way down follows the lift that is left in the suit and
// lungs. The strokes shorten toward neutral and are gone in freefall.
export function descentStroke(t: number, depth: number, sink: number, freefall: number) {
  const active = ease(2.2, 4.4, depth) * (1 - freefall)
  const variation = .1 * Math.sin(.74 * t + .5) + .06 * Math.sin(1.43 * t)
  return active * Math.max(-1, Math.min(1, 1.15 * opposingLoad(-sink) - .3 + variation))
}

// The hands set the catch slowly, then gather speed all the way past the
// ribs. The fastest water is behind the elbows, just before they lock.
const press = (start, stop, bite, f) => {
  const t = Math.min(1, Math.max(0, (f - start) / (stop - start)))
  return (1 - bite) * t * t * (3 - 2 * t) + bite * t ** 4 * (15 - 24 * t + 10 * t * t)
}

// The feet are the last part to close. The heels fold behind first and
// the knees come forward after them. The insides of the feet catch wide,
// stay wide while the knees drive back, then whip round and snap together.
export function frogPose(f, power, pivot, load, span = 0, novice = 0) {
  const starting = pivot != null
  const turn = starting ? pulse(pivot, .56, 1.08, 1.13, 1.58) : 0
  const push = starting ? pulse(pivot, .8, 1.23, 1.3, 1.65) : 0
  const strength = power * (1 + .062 * load)
  // Under load the heels gather earlier, staying tucked as the ankles
  // open. The feet still snap together on the same beat as thrust ends.
  const gather = pulse(f, .405 - .018 * span, .583, .607, .762)
  const fold = pulse(f, .397 - .025 * span, .578 - .009 * span, .617 + .009 * span, .79)
  const fan = pulse(f, .503, .648 - .01 * span, .692 + .006 * span, kickEnd)
  const flex = pulse(f, .45 - .012 * span, .585, .671, .8)
  // The chest starts back toward streamline as the legs drive. The
  // pelvis and ankles follow in order, even with continuous input.
  const release = power * pulse(f, .62, .765, .785, .96)
  const arc = press(.01, .368 + .006 * novice, .5 - .4 * novice, f)
  return {
    span,
    novice,
    arc,
    outsweep: Math.PI * arc,
    // Bend the elbows through the middle of the press. Tied to the travel
    // of the hands, not the clock, so their speed never outruns the bend.
    insweep: pulse(arc, .2, .6, .7, 1),
    recover: ease(.362 - .022 * span, .725, f),
    foldElbows: pulse(f, .39, .51, .622, .73),
    loadElbows: pulse(arc, .06, .3, .46, .82),
    slide: pulse(f, .49, .578, .609, .702),
    streamline: power * pulse(f, .676, .768, .965, 1),
    // Keep the ankles together between strokes, including when a
    // continuous input wraps the clock back to the next arm catch.
    close: power * (1 - pulse(f, .35, .463, .712, .816)),
    lift: strength * ((.55 + .04 * span + .07 * novice) * gather + .24 * turn),
    release,
    // Both legs carry on past the line of the hips after the snap and are
    // back in it before the next catch.
    trail: power * pulse(f, .742, .826, .846, .985),
    heel: strength * ((2.1 + .11 * span - .16 * novice) * fold + 1.14 * turn),
    knee: power * ((.224 + .03 * novice) * gather + .093 * fan + .18 * turn),
    sweep: strength * ((.565 + .045 * span - .07 * novice) * fan + .57 * push),
    flex: power * (flex * (1 - .22 * novice) + .97 * turn),
    toe: power * (pulse(f, .457, .581, .69, .806) * (1 - .25 * novice) + push),
    drive: power * (frogKick(f) + (starting ? turnKick(pivot) : 0)),
    pull: power * cnfPull(f),
  }
}
