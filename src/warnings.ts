import type { Dive } from './engine.ts'
import { equalizeHint } from './equalize-hint.ts'

// The words on screen, on the card and in the replay come from this list. A
// saved dive keeps the position in it, so only ever add to the end.
const messages: [level: number, title: string][] = [[0, ''], [1, 'Turn soon'], [1, 'Urge to breathe'], [2, 'Turn now'],
  [3, 'Blackout ahead'], [1, 'Strong urge to breathe'], [2, 'Surface now'],
  // Prompts that can cover a warning. A replay shows them in its place.
  [0, 'Equalize'], [0, 'Descent paused'], [0, 'Mouthfill ready'], [0, 'Mouthfill closes'], [0, 'The gauge is gold'],
  [0, 'Judge check'], [0, 'Too early']]
export const call = { turnSoon: 1, breathe: 2, turnNow: 3, tooLate: 4, surfaceSoon: 5, surfaceNow: 6 }
export const titleOf = (message: number) => messages[message]?.[1] ?? ''
const level = (message: number) => messages[message]?.[0] ?? 0
export const isWarning = (message: number) => level(message) > 0
// Some titles go on with a depth or a time. Zero for any other prompt.
export const promptOf = (title: string) => Math.max(0, messages.findIndex(([, name]) => name && title.startsWith(name)))

// Seconds into the dive, metres (seconds in static), message and reserve.
export type Warned = [at: number, mark: number, message: number, reserve: number]
type Log = { warned?: Warned[] }

// Which warning the live view shows right now. Zero while another prompt
// covers it, such as a full pressure gauge or the plate in reach.
export function shownWarning(d: Dive): number {
  if (d.phase === 'static') return d.check > 0 ? 0 : [0, call.surfaceSoon, call.surfaceNow][d.returnCue]
  if (d.phase === 'swim') return d.pushTime < .86 ? 0 : [0, call.surfaceSoon, call.surfaceNow][d.returnCue]
  if (d.phase !== 'down' || d.braking || d.eqLocked || d.tagQueued || d.canQueueTag) return 0
  if (d.lowDescentReserve) return d.energy < d.returnCost ? call.tooLate : call.turnNow
  return !d.returnCue || equalizeHint(d, false) ? 0 : d.target > d.fitness.familiar ? call.breathe : call.turnSoon
}
// Keep each step up, three at most. Nothing goes back down in a descent.
export function noteWarning(d: Dive) {
  const last = level(d.warned.at(-1)?.[2])
  if (last === 3) return
  const message = shownWarning(d)
  if (level(message) > last) d.warned.push([Math.round(d.t * 100) / 100,
    Math.floor(d.progress * 10) / 10, message, Math.round(d.energy * 10) / 10])
}

// Dives from before this was kept have no list. An empty one means that no
// warning came, so a damaged list counts as none. Never make one up.
export const warningsIn = (log: Log): Warned[] | undefined => Array.isArray(log.warned) &&
  log.warned.every(w => Array.isArray(w) && w.length > 3 && w.every(Number.isFinite) && level(w[2])) ? log.warned : undefined
// The same for a backup, which can come from anyone. Only what noteWarning
// can write passes: in order, each a step up, and no other columns.
export function cleanWarnings(log: Log): Warned[] | undefined {
  const within = (x: number, max: number) => x >= 0 && x <= max
  return warningsIn(log)?.every((w, i, all) => w.length === 4 && within(w[0], 1e4) && within(w[1], 1e4) && within(w[3], 100) &&
    (!i || (w[0] >= all[i - 1][0] && level(w[2]) > level(all[i - 1][2])))) ? log.warned : undefined
}
// The call to turn or surface, or the only warning there was.
export const lastCall = (warned: Warned[]) => warned.find(w => level(w[2]) === 2) ?? warned.at(-1)
export const warningAt = (warned: Warned[] | undefined, now: number) => warned?.filter(w => w[0] <= now).at(-1)
export const cueOf = (message: number) => Math.min(2, level(message))
