// Two open tabs share one save. Each remembers the progress it last read or
// wrote, so it can tell what it earned itself from what the other tab earned.
import { key, restoreProfile, saveProfile } from './profile.ts'
import { extendKit, fresh } from './equipment.ts'
import { trainingRules, maxXP, practiceCap } from './training.ts'
import { moreTired } from './recovery.ts'
import type { PlayerState } from './equipment.ts'

type Store = Pick<Storage, 'getItem' | 'setItem'>
type Marks = Record<string, any>
const progress = (s: PlayerState) => structuredClone({
  credits: s.credits, equipped: s.equipped, tune: s.tune, training: s.training,
})
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const either = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])]
// Per name, keep the entry that wins against the other tab's.
function best(a: Marks | undefined, b: Marks | undefined, wins: (x, y) => boolean) {
  if (!a || !b) return a || b
  const all = { ...a }
  for (const [name, mark] of Object.entries(b)) if (!Object.hasOwn(all, name) || !wins(all[name], mark)) all[name] = mark
  return all
}
const logId = (l) => [l.when, l.code, l.target, l.card, l.time].join()

export class SharedSave {
  declare base: ReturnType<typeof progress>
  declare waiting: boolean
  // `text` is the save this tab started from, or null if it could not be read.
  constructor(state: PlayerState, public text: string | null, public store: () => Store) {
    this.base = progress(state)
  }

  // Take in what the other tab saved. An open scorecard or replay names its
  // dive by place in the logbook, so `hold` leaves the list for later.
  // Site, event and settings stay with the tab.
  read(state: PlayerState, hold = false) {
    let text: string | null
    try { text = this.store().getItem(key) } catch { return false }
    if (!text || (text === this.text && !this.waiting)) return false
    let theirs: PlayerState
    try {
      theirs = extendKit(restoreProfile(fresh(), JSON.parse(text)))
      if (!Array.isArray(theirs.logs)) throw 0
    } catch {
      // Unreadable. Put it aside before the next save writes over it.
      try { this.store().setItem(key + '.damaged', text) } catch {}
      return false
    }
    const { base } = this, mine = state.training, other = theirs.training
    state.credits = Math.max(0, theirs.credits + state.credits - base.credits)
    state.owned = either(theirs.owned, state.owned)
    state.equipped = theirs.equipped.map((id, i) => state.equipped[i] === base.equipped[i] ? id : state.equipped[i])
    if (same(state.tune, base.tune)) state.tune = theirs.tune
    state.completed = either(theirs.completed, state.completed) as typeof state.completed
    state.guided ||= theirs.guided
    state.archVisited ||= theirs.archVisited
    if (theirs.surveyDay) state.surveyDay = Math.max(state.surveyDay || 0, theirs.surveyDay)
    state.recovery = moreTired(state.recovery, theirs.recovery)
    state.podium = best(state.podium, theirs.podium, (x, y) => x >= y)
    state.sightings = best(state.sightings, theirs.sightings, (x, y) => x.when <= y.when)
    state.surveys = best(state.surveys, theirs.surveys, (x, y) => x.stars > y.stars || (x.stars === y.stars && x.when >= y.when))

    const sum = (a = 0, b = 0, was = 0, cap: number) => Math.min(cap, Math.max(a, b, a + b - was))
    mine.xp = sum(mine.xp, other.xp, base.training.xp, maxXP)
    for (const code of either(Object.keys(mine.practice), Object.keys(other.practice)))
      mine.practice[code] = sum(mine.practice[code], other.practice[code], base.training.practice[code], practiceCap)
    for (const [code, mark] of Object.entries(other.best)) {
      const was = mine.best[code], left = other.spare[code]
      if (was === mark) {
        if (left > (mine.spare[code] ?? -1)) mine.spare[code] = left
      } else if (was == null || (trainingRules[code].step ? mark > was : mark < was)) {
        mine.best[code] = mark
        if (left == null) delete mine.spare[code]
        else mine.spare[code] = left
      }
    }
    if (same(mine.lungs, base.training.lungs)) mine.lungs = other.lungs

    const known = new Set(state.logs.map(logId))
    const news = theirs.logs.filter(l => !known.has(logId(l)))
    this.waiting = hold && news.length > 0
    if (news.length && !hold) state.logs = [...state.logs, ...news].sort((a, b) => (b.when || 0) - (a.when || 0))
    this.base = progress(theirs)
    this.text = text
    return true
  }

  write(state: PlayerState, hold = false) {
    const shown = state.logs
    this.read(state)
    const kept = saveProfile(state, (k: string, text: string) => {
      this.store().setItem(k, text)
      this.text = text
    })
    if (kept) this.base = progress(state)
    if (hold && state.logs.length > shown.length) {
      state.logs = shown
      this.waiting = true
    }
    return kept
  }
}
