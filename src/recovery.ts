import { clock } from './engine.ts'
import { nextStep, spareReserve, trainingRules, type trainingProfile } from './training.ts'
// Avatar stamina between scored attempts. All coefficients and times are
// for play, independent of the render clock and simulation speed.
const cap = 600
// Waits grow in full up to this point, then ever more slowly to the cap.
// A hard stop here made a clean 100 m dive and a blackout cost the same.
const easy = 420
const settle = (seconds: number) => seconds <= easy ? seconds :
  easy + (cap - easy) * -Math.expm1((easy - seconds) / (cap - easy))
const rested = Object.freeze({ energy: 100, remaining: 0, load: 0 })

export function recoveryAt(saved?, now = Date.now()) {
  if (!saved || !Number.isFinite(saved.since) || !Number.isFinite(saved.seconds) ||
      !Number.isFinite(saved.deficit) || saved.seconds <= 0 || saved.seconds > cap ||
      saved.deficit <= 0 || saved.deficit > 100) return rested
  const elapsed = Math.max(0, (now - saved.since) / 1000)
  if (elapsed >= saved.seconds) return rested
  const remaining = saved.seconds - elapsed
  // Restore more points early, leaving a slower tail after a hard effort.
  const deficit = saved.deficit * (remaining / saved.seconds) ** 1.6
  // A hard return and a passive descent can spend the same points but
  // leave different amounts of work in the next attempt's effort gauge.
  // Older saves contain only reserve. Never invent work for them.
  const work = Number.isFinite(saved.load) ? Math.min(.7, Math.max(0, saved.load)) : 0
  const load = work * (remaining / saved.seconds) ** 2
  return { energy: 100 - Math.ceil(deficit), remaining: Math.ceil(remaining), load }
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
  // A short, hard effort can arrive earlier than an efficient glide.
  // Account for actual propulsion separately from elapsed game time.
  // Waiting at depth has already cost extra reserve. Carry it up as well.
  const effort = .55 * deficit + .38 * d.t + .034 * depth ** 2 + .26 * (d.workSeconds || 0) +
    6 * (d.deepCost || 0)
  const stop = d.blackout ? 60 : d.intervention ? 30 : 0
  const seconds = Math.min(cap, Math.ceil(Math.max(carry + stop, settle(effort + stop))))
  // Saturating game cost of active work. Preserve unfinished effort if
  // the next attempt is short, or the player changes event and gear.
  const load = .7 - (.7 - (d.entryLoad || 0)) * Math.exp(-(d.workSeconds || 0) / 75)
  return { since: now, seconds, deficit, load }
}

// Two open tabs each hold a copy of the save. The diver is as tired as
// the harder of the two efforts, whichever tab it happened in.
export function moreTired(a, b, now = Date.now()) {
  const x = recoveryAt(a, now), y = recoveryAt(b, now)
  return y.energy < x.energy || (y.energy === x.energy && y.remaining > x.remaining) ? b : a
}

// Put the fatigue into the stored save and leave the rest of it alone. False
// means that there is no save to put it in.
export function keepRecovery(store: Pick<Storage, 'getItem' | 'setItem'>, key: string, recovery) {
  try {
    const saved = JSON.parse(store.getItem(key) || 'null')
    if (!saved || typeof saved !== 'object' || Array.isArray(saved)) return false
    saved.recovery = moreTired(recovery, saved.recovery)
    store.setItem(key, JSON.stringify(saved))
    return true
  } catch { return false }
}

type Training = ReturnType<typeof trainingProfile>
// The last white card gives the cost. Add what the repeat needs to leave
// for the current goal. A new best or a miss can change that amount, and
// at a short site the original card might not have shown the next step.
export function reserveNeeded(logs, code: string, target: number, training?: Training) {
  // A personal best attempt can use the last few points. With no best
  // yet, keep the usual estimate until we have a white card to go on.
  const best = training?.best?.[code], rule = trainingRules[code]
  if (best && rule?.step && target > best) return 100
  const latest = logs.find(l => l.code === code && l.target === target)
  if (!latest) return 90
  // A nearly full start already ran out here, possibly on the first
  // attempt after changing disciplines. Don't suggest that same start.
  if (latest.blackout && latest.entryReserve >= 90 && latest.entryReserve < 100) return 100
  const log = latest.card === 'white' ? latest : logs.find(l => l.code === code && l.target === target && l.card === 'white')
  if (!log || !Number.isFinite(log.energy)) return 90
  const left = best && rule?.step
    ? target < best ? spareReserve : nextStep(training, code, [0, rule.limit, rule.step])?.left
    : undefined
  return Math.min(100, Math.max(0, (log.entryReserve ?? 100) - log.energy) + (left ?? 8))
}

export function restUntil(saved, needed: number, now = Date.now()) {
  const threshold = Math.min(100, Math.ceil(needed))
  if (recoveryAt(saved, now).energy >= threshold) return 0
  // Invert the curve before rounding the countdown. Using the display's
  // rounded seconds here can add a second every time the label refreshes.
  const left = saved.seconds * ((100 - threshold) / saved.deficit) ** (1 / 1.6)
  const elapsed = Math.max(0, (now - saved.since) / 1000)
  return Math.max(1, Math.ceil(saved.seconds - elapsed - left))
}

// Far too tired for this target: well below what a repeat asks for. The buoy
// then puts the rest first, with the time on its button. No countdown in the
// hint: screen readers announce that line.
export function restAdvice(saved, logs, code: string, target: number, now = Date.now(), training?: Training) {
  const { energy } = recoveryAt(saved, now), needed = reserveNeeded(logs, code, target, training)
  if (energy >= .6 * needed) return null
  const wait = restUntil(saved, needed, now), left = clock(wait)
  return { wait, start: 'Start at ' + energy + '%', rest: 'Rest · ' + left,
    hint: 'Far too tired. Rest to ' + needed + '%. A photo swim passes the time.' }
}

// A photo swim is gentle, so half a reserve is always there for it. The rest
// of the gauge still has to come back from the last dive.
export const swimReserve = (saved, now = Date.now()) => Math.max(50, recoveryAt(saved, now).energy)
