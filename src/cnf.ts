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

// The feet are the last part to close. The knees come forward just
// a little while the heels fold behind, then the insides of the feet
// sweep out, drive back and finally snap together.
export function frogPose(f, power, pivot, load, span = 0) {
  const starting = pivot != null
  const turn = starting ? pulse(pivot, .56, 1.08, 1.13, 1.58) : 0
  const push = starting ? pulse(pivot, .8, 1.23, 1.3, 1.65) : 0
  const strength = power * (1 + .062 * load)
  // Under load the heels gather earlier, staying tucked as the ankles
  // open. The feet still snap together on the same beat as thrust ends.
  const gather = pulse(f, .39 - .018 * span, .56, .586, .745)
  const fold = pulse(f, .409 - .025 * span, .585 - .009 * span, .613 + .012 * span, .785)
  const fan = pulse(f, .507, .65 - .013 * span, .674 + .013 * span, kickEnd)
  const flex = pulse(f, .46 - .012 * span, .59, .665, .796)
  // The chest starts back toward streamline as the legs drive. The
  // pelvis and ankles follow in order, even with continuous input.
  const release = power * pulse(f, .62, .765, .785, .96)
  // Ease into a broad catch without accelerating a second time at
  // mid-pull. Let the elbows start the return before the knees fold.
  const pullArc = ease(.002, .366, f) + .022 * Math.max(0, span) * pulse(f, .049, .169, .19, .342)
  return {
    span,
    outsweep: Math.PI * (pullArc + .031 * Math.sin(2 * Math.PI * pullArc)),
    recover: ease(.373 - .022 * span, .718, f),
    foldElbows: pulse(f, .407, .529, .583, .706),
    loadElbows: pulse(f, .072, .142, .181, .273),
    slide: pulse(f, .49, .578, .609, .702),
    streamline: power * pulse(f, .676, .768, .965, 1),
    // Keep the ankles together between strokes, including when a
    // continuous input wraps the clock back to the next arm catch.
    close: power * (1 - pulse(f, .35, .463, .712, .816)),
    lift: strength * ((.48 + .071 * span) * gather + .24 * turn),
    release,
    trail: power * pulse(f, .73, .836, .855, .997),
    heel: strength * ((1.94 + .095 * span) * fold + 1.14 * turn),
    knee: power * (.224 * gather + .093 * fan + .18 * turn),
    sweep: strength * ((.57 + .08 * span) * fan + .57 * push),
    flex: power * (flex + .97 * turn),
    toe: power * (pulse(f, .457, .581, .672, .802) + push),
    drive: power * (frogKick(f) + (starting ? turnKick(pivot) : 0)),
    pull: power * cnfPull(f),
  }
}
