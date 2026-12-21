// Progression belongs to the game avatar. These are balance parameters,
// not physiology, predictions or suggested depths for people.
import { lungSize, breathProfile } from './breath.ts'
const maxXP = 1100
const practiceCap = 300
const bounded = (n, max) => Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0
// A white card establishes a range only for its own event. Fixed races
// use the fastest time (lower is better), never the length of the race.
type Card = {
  code: string, card: string, training?: unknown, time?: number, t?: number, result?: number, target?: number
}
function remember(best: Record<string, number>, log: Card) {
  const { code, card } = log
  if (card !== 'white' || !Object.hasOwn(eventsCost, code)) return
  const race = eventsCost[code] === 0
  const mark = race ? log.time ?? log.t : log.result ?? log.target
  if (!Number.isFinite(mark) || mark <= 0) return
  best[code] = race ? Math.min(best[code] ?? Infinity, mark) : Math.max(best[code] || 0, mark)
}

export function trainingProfile(saved?, logs: Card[] = []) {
  const practice: Record<string, number> = {}
  const best: Record<string, number> = {}
  for (const [code, value] of Object.entries(saved?.practice || {})) {
    if (Object.hasOwn(eventsCost, code)) practice[code] = bounded(value, practiceCap)
  }
  for (const [code, mark] of Object.entries(saved?.best || {})) {
    if (Object.hasOwn(eventsCost, code) && typeof mark === 'number' && Number.isFinite(mark) && mark > 0)
      best[code] = mark
  }
  // Migrate existing career cards once. Pre-career films, record demos
  // and uncompleted announcements must not become earned capacity.
  if (saved && !saved.best) for (const log of logs) if (log?.training) remember(best, log)
  return { xp: bounded(saved?.xp, maxXP), practice, best, lungs: lungSize(saved?.lungs) }
}

export function eliteProfile(code) {
  return trainingProfile({ xp: maxXP, practice: { [code]: practiceCap }, best: { [code]: mastery[code] } })
}

// Relative cost of a complete attempt with the standard kit.
const eventsCost = {
  CWTB: 1.21, CWT: 1.15, CNF: 1.59, FIM: 1.31,
  VWT: 1.11, NLT: 0.61, SKA: 0.65,
  DYNB: 0.44, DYN: 0.40, DNF: 0.56, STA: 0.18,
  '2×50': 0, '4×50': 0, '8×50': 0, '16×50': 0,
}
// Game milestones for full form. Repeating a short swim develops the
// basics, but later refinements require a longer white card as well.
const mastery = {
  CWT: 85, CWTB: 80, FIM: 75, CNF: 60, VWT: 90, NLT: 150, SKA: 75,
  DYN: 175, DYNB: 150, DNF: 125, STA: 330,
}

export function fitness(profile, code) {
  const xp = bounded(profile?.xp, maxXP)
  const trained = xp / maxXP
  const rank = Math.floor(xp / 100)
  const practice = bounded(profile?.practice?.[code], practiceCap) / practiceCap
  const best = profile?.best?.[code] ?? 0
  const fixed = eventsCost[code] === 0
  const distance = ['DYNB', 'DNF', 'DYN'].includes(code)
  const progress = fixed ? 1 : Math.min(1, best / mastery[code])
  const technique = practice - Math.max(0, practice - 1/3) * .75 * (1 - progress)

  // General conditioning transfers, but most of the usable reserve comes
  // from this discipline. Even at level 12 a different personal best
  // cannot buy another event's full range. A race always permits one leg.
  const [start, gain, step] = fixed ? [66, 27, 0] : code === 'STA' ? [11, 65, 15] :
    distance ? [15, 69, 25] : [17, 115, 5]
  const conditioning = start + gain * (fixed || distance || code === 'STA' ? trained : trained ** 1.24)
  const transfer = start + gain * .10 * trained
  const specific = fixed ? start + gain * practice :
    best ? Math.max((best + step) * eventsCost[code] * 1.32, (start + gain) * progress) : 0
  const capacity = Math.min(conditioning, Math.max(transfer, specific))
  const rawGoal = fixed ? 0 : capacity * (.78 + .06 * technique) / eventsCost[code]
  // A single 25 m increase already includes the next pool length.
  // For the smaller depth and static increments, allow one more step.
  const familiar = fixed ? 0 : Math.max(step, best, Math.floor(rawGoal / step) * step) + (distance ? 0 : step)
  const breath = breathProfile(profile?.lungs, trained)
  return {
    xp, left: maxXP - xp, level: 1 + rank, max: xp === maxXP, progress: xp === maxXP ? 100 : xp % 100,
    title: rank < 3 ? 'Beginner' : rank < 6 ? 'Club' : rank < 9 ? 'Competitive' : rank < 11 ? 'Advanced' : 'Elite',
    // Leave a margin above the local goal for stretch attempts. The
    // extra cost only applies to new metres or seconds actually earned.
    rawGoal, familiar,
    unfamiliar: 1 - progress,
    technique, best, breath, capacity, cost: 100 / (capacity * breath.budget),
  }
}
export function goalFor(profile, code, [min, max, step]: number[]) {
  if (min === max) return min
  const { rawGoal } = fitness(profile, code)
  return Math.max(min, Math.min(max, min + step * Math.floor((rawGoal - min) / step)))
}

// A short site can cap the suggested goal. Use the full training distance
// as the reward reference so a shallow line can't pay elite XP indefinitely.
export function cardXP(profile, code, target, [min, , step]: number[]) {
  if (eventsCost[code] === 0) return Math.min(75, 45 + target / 20)
  const reference = goalFor(profile, code, [min, Infinity, step])
  return Math.max(5, Math.round(50 * Math.min(1, target / reference)))
}

// Award a white card once, at settlement. No bonus for draining the reserve.
export function settleTraining(profile, log, limits) {
  const { code } = log
  const before = fitness(profile, code)
  const reward = log.card === 'white' ? cardXP(profile, code, log.target, limits) : 0
  profile.xp = Math.min(maxXP, before.xp + reward)
  if (reward) {
    profile.practice[code] = Math.min(practiceCap, (profile.practice[code] || 0) + reward)
    remember(profile.best, log)
  }
  const after = fitness(profile, code)
  return {
    from: before.level, level: after.level, gain: after.xp - before.xp, xp: after.xp,
    initial: before.technique, practice: Math.round(100 * after.technique), best: after.best,
    next: goalFor(profile, code, limits),
  }
}
