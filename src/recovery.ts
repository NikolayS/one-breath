// Avatar stamina between scored attempts. All coefficients and times are
// for play, independent of the render clock and simulation speed.
const cap = 480
const rested = Object.freeze({ energy: 100, remaining: 0 })

export function recoveryAt(saved?, now = Date.now()) {
  if (!saved || !Number.isFinite(saved.since) || !Number.isFinite(saved.seconds) ||
      !Number.isFinite(saved.deficit) || saved.seconds <= 0 || saved.seconds > cap ||
      saved.deficit <= 0 || saved.deficit > 100) return rested
  const elapsed = Math.max(0, (now - saved.since) / 1000)
  if (elapsed >= saved.seconds) return rested
  const remaining = saved.seconds - elapsed
  // Restore more points early, leaving a slower tail after a hard effort.
  const deficit = saved.deficit * (remaining / saved.seconds) ** 1.6
  return { energy: 100 - Math.ceil(deficit), remaining: Math.ceil(remaining) }
}

export function afterDive(d, now = Date.now()) {
  if (!(d.t > 0)) return null
  const depth = d.pool ? 0 : d.peakDepth
  const spent = Math.max(0, d.entryReserve - d.energy)
  // Use depth actually visited. A long freefall can be cheap in stroke
  // points but still leaves little stamina for a second deep attempt.
  const deep = 1 - Math.exp(-((Math.max(0, depth - 10) / 24) ** 2))
  const sustained = 1 - Math.exp(-d.t / 90)
  const fatigue = Math.min(.96, .9 * deep + .12 * sustained)
  const deficit = 100 - Math.max(0, Math.min(d.entryReserve, d.energy)) * (1 - fatigue)
  // Don't let a brief second attempt replace a long unfinished recovery
  // with a short one. Paused and underwater time never pay off the debt.
  const carry = d.restOwed + .25 * spent + .16 * d.t
  const effort = .55 * deficit + .38 * d.t + .034 * depth ** 2
  const stop = d.blackout ? 60 : d.intervention ? 30 : 0
  const seconds = Math.min(cap, Math.ceil(Math.max(carry, effort) + stop))
  return { since: now, seconds, deficit }
}
