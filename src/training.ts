// Progression belongs to the game avatar. These are balance parameters,
// not physiology, predictions or suggested depths for people.
import { lungSize, breathProfile } from './breath.ts'
export const maxXP = 1100
export const practiceCap = 300
const bounded = (n, max) => Number.isFinite(n) ? Math.min(max, Math.max(0, Math.floor(n))) : 0
// A white card establishes a range only for its own event. Fixed races
// use the fastest time (lower is better), never the length of the race.
type Card = {
  code: string, card: string, training?: unknown, time?: number, t?: number, result?: number, target?: number
  energy?: number, blackout?: boolean, entryReserve?: number
}
// Reserve that a personal best must leave before the next step is offered.
export const spareReserve = 10
// Kept in place of that reserve once the next step was tried and missed.
// Old cards without a recorded reserve count as 0, which is no miss.
const missed = -1
// White cards at the best that left enough for the next step, and the step
// that was tried from here and failed.
// After a narrow stretch, keep the previous confirmed mark for technique
// and endurance until the new best has been matched.
type Step = { easy: number, failed: number, confirmed?: number }
function remember({ best, spare }: { best: Record<string, number>, spare: Record<string, number> }, log: Card) {
  const { code, card } = log
  if (card !== 'white' || !Object.hasOwn(trainingRules, code)) return
  const race = trainingRules[code].step === 0
  const mark = race ? log.time ?? log.t : log.result ?? log.target
  if (!Number.isFinite(mark) || mark <= 0) return
  // The last dive at the best counts. More in hand can still open the next
  // step, and a finish on fumes closes it, whatever an earlier one had left.
  if (!race && mark >= (best[code] || 0)) spare[code] = bounded(log.energy, 100)
  best[code] = race ? Math.min(best[code] ?? Infinity, mark) : Math.max(best[code] || 0, mark)
}

export function trainingProfile(saved?, logs: Card[] = []) {
  // The logbook starts with the newest dive. Here the last one has the say.
  const dives = logs.slice().reverse()
  const practice: Record<string, number> = {}
  const best: Record<string, number> = {}
  const spare: Record<string, number> = {}
  for (const [code, value] of Object.entries(saved?.practice || {})) {
    if (Object.hasOwn(trainingRules, code)) practice[code] = bounded(value, practiceCap)
  }
  for (const [code, mark] of Object.entries(saved?.best || {})) {
    if (Object.hasOwn(trainingRules, code) && typeof mark === 'number' && Number.isFinite(mark) && mark > 0)
      best[code] = mark
  }
  // Migrate existing career cards once. Pre-career films, record demos
  // and uncompleted announcements must not become earned capacity.
  const recorded: Record<string, Partial<Step>> = {}
  if (saved && !saved.best) for (const log of dives) if (log?.training) {
    remember({ best, spare }, log)
    // A dive completed in another tab during restore can arrive as a log
    // alone. Older cards without this field keep their established gains.
    const { code } = log
    if (log.card === 'white' && (log.result ?? log.target) === best[code]) {
      const { confirmed } = log.training as Partial<Step>
      if (confirmed == null) delete recorded[code]
      else recorded[code] = { confirmed }
    }
  }
  if (saved?.spare) {
    for (const [code, value] of Object.entries(saved.spare))
      if (Object.hasOwn(best, code)) spare[code] = value === missed ? missed : bounded(value, 100)
  } else if (saved?.best) for (const log of dives) {
    // Saves from before this field can recover it from the logbook.
    if (log?.training && (log.result ?? log.target) === best[log.code]) remember({ best, spare }, log)
  }
  const steps: Record<string, Step> = {}
  for (const [code, step] of Object.entries<Partial<Step>>(saved?.steps || recorded)) {
    if (!step || !Object.hasOwn(best, code)) continue
    const { easy, failed, confirmed } = step
    steps[code] = { easy: bounded(easy, 9), failed: failed > best[code] ? failed : 0 }
    if (trainingRules[code].step && Number.isFinite(confirmed) && confirmed >= 0 && confirmed < best[code])
      steps[code].confirmed = confirmed
  }
  return { xp: bounded(saved?.xp, maxXP), practice, best, spare, lungs: lungSize(saved?.lungs),
    ...(Object.keys(steps).length ? { steps } : {}) }
}

// Game balance. Form is the white-card milestone for the last technique
// improvement. Limit is the end of the event slider. Cost sets a starter
// goal, while gain calibrates available endurance for the actual event.
const depth = { start: 17, gain: 115, step: 5 }
const pool = { start: 15, step: 25 }
const race = { start: 66, gain: 27, step: 0, cost: 0, form: 0, limit: 0 }
type TrainingRule = {
  start: number, gain: number, step: number, cost: number, form: number, limit: number,
  sustained?: number, rushed?: number, deep?: number, specialist?: number
}
// Sustained is the extra cost of driving a loaded fin. Rushed is the same for
// the line and for bare hands and feet. It follows the fatigue that a glide
// lets go, so pacing hardly pays it, and a specialist has learned to avoid it.
export const trainingRules: Record<string, TrainingRule> = {
  CWT:  { ...depth, cost: 1.15, form: 85, limit: 150, gain: 119, sustained: .115, deep: .16, specialist: .24 },
  CWTB: { ...depth, cost: 1.21, form: 80, limit: 150, gain: 121, sustained: .105, deep: .05, specialist: .23 },
  FIM:  { ...depth, cost: 1.31, form: 75, limit: 140, gain: 119, rushed: .25, specialist: .22 },
  CNF:  { ...depth, cost: 1.59, form: 60, limit: 110, gain: 121, rushed: .24, deep: .33, specialist: .27 },
  VWT:  { ...depth, cost: 1.11, form: 90, limit: 170, sustained: .075, specialist: .24 },
  NLT:  { ...depth, cost: .61, form: 150, limit: 200, gain: 97 },
  SKA:  { ...depth, cost: .62, form: 75, limit: 90, gain: 39 },
  DYN:  { ...pool, cost: .41, form: 175, limit: 350, gain: 71, specialist: .25 },
  DYNB: { ...pool, cost: .47, form: 150, limit: 350, gain: 77, specialist: .25 },
  DNF:  { ...pool, start: 18.5, cost: .66, form: 125, limit: 275, gain: 86.5, specialist: .25 },
  STA:  { start: 11, gain: 65, step: 15, cost: .18, form: 330, limit: 720 },
  '2×50': race, '4×50': race, '8×50': race, '16×50': race,
}

// A best teaches a diver to hold a breath and stay calm wherever it was made.
// Between depth disciplines, and between pool disciplines, about half of the
// metres holds. Across depth, pool and static it is half of the same share of
// the longest attempt. Without fins it is about a third. Sleds teach none of it.
const swims = ['CWT', 'CWTB', 'FIM', 'CNF']
const taught = [...swims, 'DYN', 'DYNB', 'DNF', 'STA']
const helped = (code: string) => code === 'CNF' || code === 'DNF' ? .375 : .5
export function carriedRange(profile, code: string): { range: number, from?: string, best?: number, other?: boolean } {
  const { step, limit } = trainingRules[code]
  if (step === 0) return { range: 0 }
  let from: string, best = 0, worth = 0
  for (const name of taught) {
    const mark = name === code ? 0 : profile?.best?.[name] ?? 0
    const rule = trainingRules[name]
    const here = rule.step === step ? mark : mark / rule.limit * limit
    if (here > worth) [from, best, worth] = [name, mark, here]
  }
  return { range: Math.floor(worth * helped(code) / step) * step, from, best, other: !!from && trainingRules[from].step !== step }
}

export function eliteProfile(code) {
  const best = trainingRules[code].limit
  return trainingProfile({ xp: maxXP, practice: { [code]: practiceCap }, best: { [code]: best } })
}

export function fitness(profile, code) {
  const xp = bounded(profile?.xp, maxXP)
  const trained = xp / maxXP
  const rank = Math.floor(xp / 100)
  const practice = bounded(profile?.practice?.[code], practiceCap) / practiceCap
  const best = profile?.best?.[code] ?? 0
  const { start, gain, step, cost, form, limit, specialist = 0, sustained = 0, rushed = 0, deep = 0 } = trainingRules[code]
  const fixed = step === 0
  const confirmed = profile?.steps?.[code]?.confirmed ?? best
  const progress = fixed ? 1 : Math.min(1, confirmed / form)
  const technique = practice - Math.max(0, practice - 1/3) * .75 * (1 - progress)

  // General conditioning transfers, but most of the usable reserve comes
  // from this discipline. Even at level 12 a different personal best
  // cannot buy another event's full range. A race always permits one leg.
  const conditioning = start + gain * (step === depth.step ? trained ** 1.24 : trained)
  const transfer = start + gain * .10 * trained
  // What carries over from another discipline counts like a best one step
  // short of it. Technique still starts from nothing here.
  const carried = carriedRange(profile, code)
  const known = Math.max(confirmed, carried.range - step)
  const specific = fixed ? start + gain * practice :
    known > 0 ? Math.max((known + step) * cost * 1.32, (start + gain) * progress) : 0
  // Mastering a stroke used to unlock the entire event budget at once.
  // Earn the last portion through personal bests in this event, up to the
  // penultimate step. Announcing a longer attempt never grants endurance.
  const mastery = specialist ? Math.min(1, Math.max(0, (confirmed - form) / (limit - step - form))) : 1
  const ceiling = start + gain * (1 - specialist * (1 - mastery))
  const hurry = rushed * (1 - mastery)
  const capacity = Math.min(conditioning, ceiling, Math.max(transfer, specific))
  // The new best itself is familiar. The step beyond it comes with
  // confirmation, so a repeat never pays for unfamiliar metres twice.
  const own = Math.max(10, best, confirmed + step, Math.floor(transfer * .84 / cost / step) * step)
  const familiar = fixed ? 0 : Math.max(own, carried.range)
  // The specialist ceiling must not strand a fully trained avatar one
  // step short of mastery. Keep this inside the same one-PB-step bound.
  const milestone = specialist ? trained * practice * form : 0
  const rawGoal = fixed ? 0 : Math.min(familiar, Math.max(milestone, capacity * (.78 + .06 * technique) / cost))
  const breath = breathProfile(profile?.lungs, trained)
  return {
    xp, left: maxXP - xp, level: 1 + rank, max: xp === maxXP, progress: xp === maxXP ? 100 : xp % 100,
    title: rank < 3 ? 'Beginner' : rank < 6 ? 'Club' : rank < 9 ? 'Competitive' : rank < 11 ? 'Advanced' : 'Elite',
    // Leave a margin above the local goal for stretch attempts. The
    // extra cost only applies to new metres or seconds actually earned.
    rawGoal, familiar, sustained: sustained + hurry, hurry, deep,
    // Name the source only while it decides the range.
    carried: !fixed && carried.range > own ? carried : undefined,
    endurance: specialist ? Math.round(100 * capacity / (start + gain)) : undefined,
    technique, best, ...(confirmed < best ? { confirmed } : {}), breath, capacity, cost: 100 / (capacity * breath.budget),
  }
}
// What the best has to leave for one step more. Going farther costs about as
// much more as it is longer, and a little has to be left. After a failure at
// that step it takes clearly more.
export function nextStep(profile, code, [, max, step]: number[]) {
  const best = profile?.best?.[code]
  if (!trainingRules[code].step || !best || best + step > max) return
  const { easy = 0, failed = 0 }: Partial<Step> = profile.steps?.[code] ?? {}
  const target = best + step
  const left = Math.max(spareReserve, Math.ceil(100 - 96 * best / target)) + (failed ? 10 : 0)
  return { target, left, easy, failed }
}
export function goalFor(profile, code, limits: number[]) {
  const { best, technique, rawGoal, carried } = fitness(profile, code)
  // Capacity grows slowly after mastery. Never send a diver back below a
  // proven best, and offer the next step once that best left some reserve.
  const spare = profile.spare?.[code]
  if (profile.steps?.[code]?.confirmed != null) return onSlider(best, limits)
  const next = nextStep(profile, code, limits), enough = next && (spare ?? 0) >= next.left
  if ((technique === 1 || spare === missed || next?.failed) && best && trainingRules[code].step) {
    // At full technique the conditioning estimate can already be ahead
    // of the best in NLT and STA. Apply the same reserve gate to both.
    return onSlider(best + (enough ? limits[2] : 0), limits)
  }
  // Two comfortable cards open the next step ahead of the estimate. A card
  // that left too little for it holds the estimate back.
  const short = spare > 0 && (!carried || spare < spareReserve) && next && !enough
  return onSlider(Math.max(short ? best : rawGoal, enough && next.easy > 1 ? next.target : best), limits)
}
function onSlider(rawGoal: number, [min, max, step]: number[]) {
  if (min === max) return min
  return Math.max(min, Math.min(max, min + step * Math.floor((rawGoal - min) / step)))
}

// A short site can cap the suggested goal. Use the full training distance
// as the reward reference so a shallow line can't pay elite XP indefinitely.
export function cardXP(profile, code, target, [min, , step]: number[]) {
  if (trainingRules[code].step === 0) return Math.min(75, 45 + target / 20)
  // Price shorter attempts against the whole record. Deferring a training
  // gain must never make those attempts pay extra.
  const earned = profile?.steps?.[code]?.confirmed == null ? profile : { ...profile, steps: undefined }
  const reference = onSlider(fitness(earned, code).rawGoal, [min, Infinity, step])
  return Math.max(5, Math.round(50 * Math.min(1, target / reference)))
}

// Credits for a white card. In full from half of the known range on, less for
// a dive that costs this diver next to nothing. Fixed races pay as they are.
export function payShare(profile, code: string, target: number) {
  if (trainingRules[code].step === 0) return 1
  const known = Math.max(profile?.best?.[code] ?? 0, carriedRange(profile, code).range)
  return Math.max(.1, Math.min(1, target / (known / 2 || target)) ** 2)
}

// The reserve had nothing to do with these.
const slipped = (log) => !log.blackout && (log.fillStop || ['eq', 'drift'].includes(log.turned?.by))

// Whether a dive took nearly all that a full reserve holds. A tired start
// that would have left enough after a rest says nothing about the diver.
const drained = (log) => (log.entryReserve ?? 100) - (log.blackout ? 0 : log.energy) > 100 - spareReserve

// Award a white card once, at settlement. No bonus for draining the reserve.
export function settleTraining(profile, log, limits) {
  const { code } = log
  const before = fitness(profile, code)
  const elsewhere = taught.filter(other => other !== code).map(other => [other, fitness(profile, other).familiar] as const)
  const reward = log.card === 'white' ? cardXP(profile, code, log.target, limits) : 0
  profile.xp = Math.min(maxXP, before.xp + reward)
  if (reward) {
    profile.practice[code] = Math.min(practiceCap, (profile.practice[code] || 0) + reward)
    profile.spare ??= {}
    remember(profile, log)
    // A finish on an empty gauge is known to be too little. Only cards from
    // before the reserve was recorded keep 0.
    if (profile.spare[code] === 0 && Number.isFinite(log.energy)) profile.spare[code] = 1
    // Count cards at the best even if the next step needs a longer line.
    // A new best clears the old miss before we check the reserve it left.
    const { limit, step } = trainingRules[code]
    if (step && log.target >= before.best) {
      profile.steps = { ...profile.steps }
      if (log.target > before.best) delete profile.steps[code]
      const next = nextStep(profile, code, [0, limit, step])
      if (next) profile.steps[code] = { easy: Math.min(9, next.easy + Number(log.energy >= next.left)), failed: next.failed }
      else delete profile.steps[code]
      // A record and the XP stand. Only defer its full training benefit
      // for a new, unfamiliar best that left too little for another step.
      if (log.target > before.familiar && log.energy < (next?.left ?? spareReserve)) {
        profile.steps[code] ??= { easy: 0, failed: 0 }
        profile.steps[code].confirmed = before.best
      }
    }
  } else if (!log.abandoned && before.best && log.target >= before.best && trainingRules[code].step && !slipped(log) &&
    log.target <= goalFor(profile, code, limits) && (log.blackout || log.result < log.target)) {
    // The offered step was out of reach. Go back to the best, and open the
    // step again once that leaves clearly more. A slip at the surface doesn't
    // count, nor does a missed equalization or a dive that the player left.
    const failed = log.target > before.best ? log.target : profile.steps?.[code]?.failed ?? 0
    profile.spare = { ...profile.spare, [code]: missed }
    profile.steps = { ...profile.steps, [code]: { ...profile.steps?.[code], easy: 0, failed } }
  }
  // A best is no reason to go deeper for a diver who can hardly do less. Hold
  // the next step until that best has been repeated with enough in hand.
  if (!log.abandoned && trainingRules[code].step && log.target < before.best && (reward || log.blackout) && drained(log)) {
    const had = profile.spare?.[code] ?? 0, left = Math.max(1, log.blackout ? 0 : bounded(log.energy, 100))
    if (had !== missed) profile.spare = { ...profile.spare, [code]: had ? Math.min(had, left) : left }
  }
  const after = fitness(profile, code)
  return {
    from: before.level, level: after.level, gain: after.xp - before.xp, xp: after.xp,
    initial: before.technique, practice: Math.round(100 * after.technique), best: after.best,
    ...(after.confirmed != null ? { confirmed: after.confirmed } : {}),
    enduranceBefore: before.endurance, endurance: after.endurance,
    rangeBefore: before.familiar, range: after.familiar, carried: after.carried,
    // A best earned here can open up the other disciplines as well.
    helps: elsewhere.map(([other, was]) => [other, fitness(profile, other).familiar, was] as const)
      .filter(([, now, was]) => now > was).map(([other, now]) => [other, now] as const),
    next: goalFor(profile, code, limits), opens: nextStep(profile, code, limits),
  }
}
