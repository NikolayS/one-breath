import { smooth, rulesFor } from './engine.js'

// All action stamps are seconds remaining on the game clock. Key presses
// count immediately. Overlapping gestures play in order on the animation clock.
export function signals(maskAt, signalAt, voiceAt, rules = rulesFor()) {
  const at = stamp => rules.seconds - (stamp ?? -Infinity)
  const mask = rules.handOnly ? Infinity : Math.max(0.18, at(maskAt))
  const sign = Math.max(rules.handOnly ? 0.18 : mask + 0.9, at(signalAt))
  const voice = rules.handOnly ? Infinity : Math.max(sign + 0.51, at(voiceAt))
  return { mask, sign, voice }
}

// Lift the head before the wall, not after the official surface clock starts.
// The intermediate walls of distance events stay submerged. In speed events
// the athlete floats between every length and rolls into the next push-off.
export function waterline(d) {
  const ready = d.phase === 'ready' || d.phase === 'count'
  const surface = d.phase === 'protocol' || (d.finished && d.protocol > 0)
  const depart = d.sprint ? Math.min(d.t, d.t - d.turnAt) : d.t
  const entry = d.pool ? 1.48 : 1.94
  const prep = ready ? 1 : surface ? 0 : 1 - smooth(depart / entry)
  let remaining = Infinity,
    lift = 1.84
  if (d.pool) {
    const wall = d.sprint ? (d.laps + 1) * 50 : d.target
    remaining = Math.max(0, wall - (d.sta ? d.t : d.d))
    lift = d.sta ? 1.49 : d.sprint ? 2.93 : 2.23
  } else if (d.up) remaining = d.d
  // When the diver turns early, interpolate from the actual entry pose.
  const rotate = d.up ? smooth((d.t - d.turnAt) / 0.64) : 1
  const amount = surface ? 1 : smooth(1 - remaining / lift) * rotate
  const rising = Math.max(amount, d.exitBlend ?? 0)
  const shot =
    ready || surface
      ? 1
      : Math.max(
          1 - smooth(depart / (entry + 0.41)),
          smooth(1 - remaining / (lift + 0.72)) * rotate,
          d.exitBlend ?? 0,
        )
  return { ready, surface, prep, rising, shot, air: Math.max(prep, rising), depart }
}
