// Progression belongs to the game avatar. These are balance parameters,
// not physiology, predictions or suggested depths for people.
import { lungSize, breathProfile } from './breath.ts'
const maxXP = 1100
const practiceCap = 300
const bounded = (n, max) => Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0
export function trainingProfile(saved?) {
  const practice = {}
  for (const [code, value] of Object.entries(saved?.practice || {})) {
    if (Object.hasOwn(eventsCost, code)) practice[code] = bounded(value, practiceCap)
  }
  return { xp: bounded(saved?.xp, maxXP), practice, lungs: lungSize(saved?.lungs) }
}

export function eliteProfile(code) {
  return trainingProfile({ xp: maxXP, practice: { [code]: practiceCap } })
}

// Relative cost of a complete attempt with the standard kit. Only used
// for goal selection and rewards. The simulation charges actual work.
const eventsCost = {
  CWTB: 1.21, CWT: 1.15, CNF: 1.59, FIM: 1.31,
  VWT: 1.11, NLT: 0.61, SKA: 0.65,
  DYNB: 0.44, DYN: 0.40, DNF: 0.57, STA: 0.18,
  '2×50': 0, '4×50': 0, '8×50': 0, '16×50': 0,
}
export function fitness(profile, code) {
  const xp = bounded(profile?.xp, maxXP)
  const trained = xp / maxXP
  const technique = bounded(profile?.practice?.[code], practiceCap) / practiceCap
  const rank = Math.floor(xp / 100)
  // Fixed-length races have recovery at the wall. Even the first
  // swimmer needs enough for a single leg, but recovery costs race time.
  const capacity = !eventsCost[code] ? 66 + 27 * trained :
    code === 'STA' ? 11 + 65 * trained :
    ['DYNB', 'DNF', 'DYN'].includes(code) ? 15 + 69 * trained :
    17 + 115 * trained ** 1.24
  const breath = breathProfile(profile?.lungs, trained)
  return {
    xp, left: maxXP - xp, level: 1 + rank, max: xp === maxXP, progress: xp === maxXP ? 100 : xp % 100,
    title: rank < 3 ? 'Beginner' : rank < 6 ? 'Club' : rank < 9 ? 'Competitive' : rank < 11 ? 'Advanced' : 'Elite',
    technique, breath, capacity, cost: 100 / (capacity * breath.budget),
  }
}
export function goalFor(profile, code, [min, max, step]: number[]) {
  if (min === max) return min
  const { capacity, technique } = fitness(profile, code)
  const raw = capacity * (0.78 + 0.06 * technique) / eventsCost[code]
  return Math.max(min, Math.min(max, min + step * Math.floor((raw - min) / step)))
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
  if (reward) profile.practice[code] = Math.min(practiceCap, (profile.practice[code] || 0) + reward)
  const after = fitness(profile, code)
  return {
    from: before.level, level: after.level, gain: after.xp - before.xp, xp: after.xp,
    practice: Math.round(100 * after.technique),
    next: goalFor(profile, code, limits),
  }
}
