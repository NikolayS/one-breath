// Open tabs share one save. Some may run an older version, which never reads
// the save again and writes all it knows over it. So totals are not compared:
// whatever pays leaves a record, the records are joined, and each pays once.
import { key, keepCopy, restoreProfile, saveProfile } from './profile.ts'
import { dropReplaced } from './photos.ts'
import { extendKit, fresh, gear } from './equipment.ts'
import { cardXP, trainingRules, maxXP, practiceCap } from './training.ts'
import { moreTired } from './recovery.ts'
import { range } from './engine.ts'
import { sites, tour } from './world.ts'
import { pots } from './cups.ts'
import { poolAward } from './archive.ts'
import { nightAward } from './night-dives.ts'
import { dailyBonus, sightingBonus } from './encounters.ts'
import type { PlayerState } from './equipment.ts'

type Store = Pick<Storage, 'getItem' | 'setItem'>
type Marks = Record<string, any>
// No older version touches this second copy of the records, without replays.
export const keptKey = key + '.kept'
// As paid by arch-swim.ts and survey.ts, which load later than this.
const archBonus = 120, paidFor = photo => photo.paid ?? 90 * (photo.stars || 0)
const worn = (s: PlayerState) => structuredClone({ equipped: s.equipped, tune: s.tune, lungs: s.training.lungs })
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const either = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])]
// A restored backup replaces progress instead of joining it.
const progress = ['credits', 'owned', 'earlier', 'equipped', 'tune', 'completed', 'logs', 'training', 'surveys', 'sightings',
  'surveyDay', 'archVisited', 'podium', 'guided', 'rev', 'restored']
const mark = (s) => s?.restored || 0
// Per name, keep the entry that wins against the other tab's.
function best(a: Marks | undefined, b: Marks | undefined, wins: (x, y) => boolean) {
  if (!a || !b) return a || b
  const all = { ...a }
  for (const [name, mark] of Object.entries(b)) if (!Object.hasOwn(all, name) || !wins(all[name], mark)) all[name] = mark
  return all
}
const logId = (l) => [l.when, l.code, l.target, l.card, l.time].join()

// Credits that all records of a save add up to. A stage, a medal, a first
// pool or night, a find and a photo count once, however many dives name them.
function worth(s: PlayerState, logs: any[] = s.logs) {
  const firsts = []
  let sum = s.archVisited ? archBonus : 0
  for (const l of logs) {
    const medal = Number(/\+(\d+)$/.exec(l.medal)?.[1] || 0)
    sum += (l.credits || 0) - (l.bonus || 0) - (l.firstPool || 0) - (l.afterDark || 0) - medal
    if (!l.firstPool && !l.afterDark || !sites[l.site]) continue
    const first = (l.firstPool && poolAward(firsts, sites[l.site], true)) + (l.afterDark && nightAward(firsts, sites[l.site], true, l.lighting) || 0)
    if (first) firsts.push(l)
    sum += first
  }
  for (const id of s.completed as any[]) sum += tour.find(t => t.id === id)?.bonus || 0
  for (const rank of Object.values(s.podium || {})) for (const pot of pots.slice(0, rank)) sum += pot
  sum += sightingBonus * Object.keys(s.sightings || {}).length
  for (const photo of Object.values(s.surveys || {})) sum += paidFor(photo)
  for (const id of s.owned) sum -= gear.find(g => g.id === id)?.price || 0
  return sum
}

export class SharedSave {
  declare base: ReturnType<typeof worn>
  // Dives of other tabs that wait until an open scorecard is closed.
  declare held: PlayerState['logs']
  declare texts: (string | null)[]
  // `text` is the save this tab started from, or null if it could not be read.
  constructor(state: PlayerState, text: string | null, public store: () => Store) {
    this.base = worn(state)
    this.held = []
    this.texts = [text, null]
    this.read(state)
  }

  // The player restored a backup here. Forget what waited to be joined.
  restart(state: PlayerState) {
    this.held = []
    this.base = worn(state)
  }

  // A copy with everything that still waits behind an open sheet, dives of
  // other tabs as well as a restore. The state on screen stays as it is.
  whole(state: PlayerState): PlayerState {
    const copy = { ...state, equipped: [...state.equipped], training: structuredClone(state.training),
      logs: [...state.logs, ...this.held].sort((a, b) => (b.when || 0) - (a.when || 0)) }
    new SharedSave(copy, this.texts[0], this.store)
    return copy
  }

  // Take in what other tabs saved. An open scorecard or replay names its
  // dive by place in the logbook, so `hold` leaves the list for later.
  // Site, event and settings stay with the tab.
  read(state: PlayerState, hold = false) {
    let texts: (string | null)[]
    try { texts = [key, keptKey].map(name => this.store().getItem(name)) } catch { return false }
    let news = false
    texts.forEach((text, i) => {
      if (!text || text === this.texts[i]) return
      this.texts[i] = text
      try {
        const saved = JSON.parse(text)
        // A restore also replaces the list, so it waits as a whole.
        if (hold && mark(saved) > mark(state)) return void (this.texts[i] = null)
        this.join(state, saved, i === 1)
      } catch {
        // Unreadable. Put it aside before the next save writes over it.
        if (i === 0) keepCopy(this.store(), text)
        return
      }
      news = true
    })
    if (this.held.length && !hold) {
      state.logs = [...state.logs, ...this.held].sort((a, b) => (b.when || 0) - (a.when || 0))
      this.held = []
      news = true
    }
    return news
  }

  private join(state: PlayerState, saved, kept: boolean) {
    const theirs: PlayerState = extendKit(restoreProfile(fresh(), saved))
    const marks = state.surveys || {}
    // An older copy, or a tab that never heard of the restore.
    if (mark(theirs) < mark(state)) return
    if (mark(theirs) > mark(state)) {
      for (const k of progress) {
        if (theirs[k] === undefined) delete state[k]
        else state[k] = theirs[k]
      }
      state.surveys ??= {}
      state.recovery = moreTired(state.recovery, theirs.recovery)
      dropReplaced(marks, state.surveys)
      return this.restart(state)
    }
    const mine = state.training, other = theirs.training
    const logs = [...state.logs, ...this.held], known = new Set(logs.map(logId))
    const news = theirs.logs.filter(l => !known.has(logId(l)))
    // What no record explains is the start and the daily sightings. Only the
    // last day is known, and whoever has a later one was paid for it as well.
    const day = state.surveyDay || 0, theirDay = theirs.surveyDay || 0
    const rest = Math.max(
      state.credits - worth(state, logs) + (theirDay > day ? dailyBonus : 0),
      theirs.credits - worth(theirs) + (day > theirDay ? dailyBonus : 0))

    // An older tab still wears what it wore weeks ago. Its new gear counts.
    const ahead = (theirs.rev || 0) - (state.rev || 0), { base } = this
    if (ahead > 0 || (ahead === 0 && !kept)) {
      state.equipped = theirs.equipped.map((id, i) => state.equipped[i] === base.equipped[i] ? id : state.equipped[i])
      if (same(state.tune, base.tune)) state.tune = theirs.tune
      if (same(mine.lungs, base.lungs)) mine.lungs = other.lungs
      this.base = worn(theirs)
      state.rev = theirs.rev
    } else theirs.equipped.forEach((id, i) => { if (!state.owned.includes(id)) state.equipped[i] = id })
    // A tab of an older version does not know which gear is from before.
    const earlier = Array.isArray(saved.earlier) ? theirs.earlier : theirs.earlier.filter(id => !state.owned.includes(id))
    state.earlier = either(earlier, state.earlier ?? [])
    state.owned = either(theirs.owned, state.owned)
    state.completed = either(theirs.completed, state.completed) as typeof state.completed
    state.guided ||= theirs.guided
    state.archVisited ||= theirs.archVisited
    if (theirDay) state.surveyDay = Math.max(day, theirDay)
    state.recovery = moreTired(state.recovery, theirs.recovery)
    state.podium = best(state.podium, theirs.podium, (x, y) => x >= y)
    state.sightings = best(state.sightings, theirs.sightings, (x, y) => x.when <= y.when)
    const { surveys } = state
    state.surveys = best(surveys, theirs.surveys, (x, y) => x.stars > y.stars || (x.stars === y.stars && x.when >= y.when))
    // Older versions pay more for a photo. The better pay stays.
    for (const id in surveys) if (theirs.surveys?.[id])
      state.surveys[id] = { ...state.surveys[id], paid: Math.max(paidFor(surveys[id]), paidFor(theirs.surveys[id])) }
    dropReplaced(marks, state.surveys || {})

    // At the level cap a dive still adds practice, though its gain says 0.
    const learnt = (l) => l.card !== 'white' || !l.training || !trainingRules[l.code] ? 0
      : l.training.xp < maxXP ? l.training.gain || 0 : cardXP(mine, l.code, l.target, range(l.code))
    mine.xp = Math.min(maxXP, Math.max(other.xp, news.reduce((sum, l: any) => sum + (l.training?.gain || 0), mine.xp)))
    for (const code of either(Object.keys(mine.practice), Object.keys(other.practice)))
      mine.practice[code] = Math.min(practiceCap, Math.max(other.practice[code] || 0,
        news.reduce((sum, l: any) => sum + (l.code === code ? learnt(l) : 0), mine.practice[code] || 0)))
    for (const [code, mark] of Object.entries(other.best)) {
      const was = mine.best[code], left = other.spare[code]
      if (was === mark) {
        if (left > (mine.spare[code] ?? -1)) mine.spare[code] = left
        // A step that failed in either stays failed.
        const [a, b] = [mine.steps?.[code], other.steps?.[code]]
        if (b && (b.failed > (a?.failed ?? 0) || (b.failed === (a?.failed ?? 0) && b.easy > (a?.easy ?? 0))))
          mine.steps = { ...mine.steps, [code]: b }
      } else if (was == null || (trainingRules[code].step ? mark > was : mark < was)) {
        mine.best[code] = mark
        if (left == null) delete mine.spare[code]
        else mine.spare[code] = left
        if (other.steps?.[code]) mine.steps = { ...mine.steps, [code]: other.steps[code] }
        else delete mine.steps?.[code]
      }
    }

    this.held.push(...news)
    // Both may have spent the same credits. Then the balance is below zero.
    state.credits = rest + worth(state, [...logs, ...news])
  }

  // A restore that still waits here is the stored progress. Save this tab's
  // settings and fatigue with it, never the progress it replaced.
  private writeAround(state: PlayerState) {
    let next
    for (const name of [key, keptKey]) try {
      const saved = JSON.parse(this.store().getItem(name))
      if (mark(saved) > mark(next || state)) next = saved
    } catch {}
    if (!next) return
    const mixed = { ...state, recovery: moreTired(state.recovery, next.recovery) }
    for (const k of progress) mixed[k] = next[k]
    mixed.logs ??= []
    const kept = saveProfile(mixed, (k, text: string) => this.store().setItem(k, text))
    this.texts = [null, null]
    return { kept }
  }

  write(state: PlayerState, hold = false) {
    const around = hold && this.writeAround(state)
    if (around) return around.kept
    const shown = state.logs
    this.read(state)
    if (!same(this.base, worn(state))) state.rev = (state.rev || 0) + 1
    const put = (i: number, text: string) => {
      this.store().setItem([key, keptKey][i], text)
      this.texts[i] = text
    }
    const kept = saveProfile(state, (_, text: string) => {
      try { put(0, text) } catch (error) {
        // Replays are worth more than the copy.
        if (error.name !== 'QuotaExceededError' || !this.texts[1]) throw error
        put(1, '')
        put(0, text)
      }
    })
    if (kept) {
      this.base = worn(state)
      const rest = state.credits - worth(state)
      for (const count of [Infinity, 100, 10]) try {
        const logs = state.logs.slice(0, count).map((l: any) => ({ ...l, film: undefined, trace: [] }))
        // Without the older dives, also without what they paid.
        put(1, JSON.stringify({ ...state, credits: rest + worth(state, logs), logs }))
        break
      } catch {}
    }
    if (hold && state.logs.length > shown.length) {
      const seen = new Set(shown.map(logId))
      this.held = state.logs.filter(l => !seen.has(logId(l)))
      state.logs = shown
    }
    return kept
  }
}
