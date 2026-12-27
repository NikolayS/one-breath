// Open tabs share one save. Some may run an older version, which never reads
// the save again and writes all it knows over it. So totals are not compared:
// whatever pays leaves a record, the records are joined, and each pays once.
import { copies, key, keepCopy, keptKey, olderKey, replaysKey, restoreProfile, saveProfile, trims, trimLogs } from './profile.ts'
import { dropReplaced } from './photos.ts'
import { rollbackTime } from './restore.ts'
import { cost, extendKit, fresh, gear, keepsGain, noted, noteSpent } from './equipment.ts'
import { cardXP, trainingProfile, trainingRules, maxXP, practiceCap } from './training.ts'
import { moreTired } from './recovery.ts'
import { range } from './engine.ts'
import { sites, tour } from './world.ts'
import { pots } from './cups.ts'
import { poolAward } from './archive.ts'
import { nightAward } from './night-dives.ts'
import { dailyBonus, sightingBonus } from './encounters.ts'
import type { PlayerState } from './equipment.ts'

type Store = Pick<Storage, 'getItem' | 'setItem'> & Partial<Pick<Storage, 'removeItem'>>
type Marks = Record<string, any>
// No older version touches the second copy of the records, without replays,
// nor the copy of the replays. Both are read when the save itself was written
// over. The replays leave this much free, enough for a few photos and dives.
export { keptKey }
const headroom = 500_000
const names = [key, keptKey, olderKey]
// As paid by arch-swim.ts and survey.ts, which load later than this.
const archBonus = 120, paidFor = photo => photo.paid ?? 90 * (photo.stars || 0)
const worn = (s: PlayerState) => structuredClone({ equipped: s.equipped, tune: s.tune, lungs: s.training.lungs })
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
const either = (a: string[] = [], b: string[] = []) => [...new Set([...a, ...b])]
// A restored backup replaces progress instead of joining it.
const progress = ['credits', 'owned', 'earlier', 'equipped', 'tune', 'completed', 'logs', 'training', 'surveys', 'sightings',
  'surveyDay', 'archVisited', 'podium', 'guided', 'rev', 'restored', 'bought', 'refused', 'spent']
const mark = (s) => s?.restored || 0
// Per name, keep the entry that wins against the other tab's.
function best(a: Marks | undefined, b: Marks | undefined, wins: (x, y) => boolean) {
  if (!a || !b) return a || b
  const all = { ...a }
  for (const [name, mark] of Object.entries(b)) if (!Object.hasOwn(all, name) || !wins(all[name], mark)) all[name] = mark
  return all
}
export const logId = (l) => [l.when, l.code, l.target, l.card, l.time].join()
const price = (id: string) => gear.find(g => g.id === id)?.price || 0
const when = (s: PlayerState, id: string) => s.bought?.[id] || 0
const lean = (l) => ({ ...l, film: undefined, trace: [] })
// What the logbook lists and what pays, for when even that has little room.
const briefly = ['when', 'code', 'target', 'card', 'time', 'site', 'result', 'points', 'credits', 'bonus', 'firstPool',
  'afterDark', 'lighting', 'medal', 'energy', 'reason', 'mode', 'system', 'abandoned', 'training']
const brief = (l) => ({ ...Object.fromEntries(briefly.filter(k => k in l).map(k => [k, l[k]])), trace: [] })
// Dives finished after a restore, in a tab that had not heard of it. They
// count with their pay and practice. Nothing else of that tab does.
const after = (state: PlayerState, logs: any[], recovery): PlayerState => ({ ...state, rev: -1, credits: -Infinity, recovery,
  training: trainingProfile({ lungs: state.training.lungs }, logs), logs })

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
  for (const id of s.owned) sum -= cost(s, id)
  return sum
}

// Settle what each side paid for its gear, before the balances are compared.
// One purchase has one price, whichever tab noted it. A tab of a version that
// notes no price may have paid another one than today's. Its balance tells.
// `ahead` is what the balance of `a` had left before all records, less the same of `b`.
function agree(a: PlayerState, b: PlayerState, ahead: () => number) {
  const open = [[], []]
  for (const [i, s] of [a, b].entries()) {
    const other = i ? a : b, spent = {}
    for (const id of s.owned) {
      const once = other.owned.includes(id) && when(s, id) === when(other, id)
      const known = [noted(s, id), once ? noted(other, id) : undefined].filter(x => x !== undefined)
      spent[id] = known.length ? Math.min(...known) : price(id)
      if (!known.length && !once && price(id)) open[i].push(id)
    }
    // Not into the save it came from, which may still be shown.
    s.spent = spent
  }
  if (!open[0].length === !open[1].length) return
  const s = open[0].length ? a : b, ids = open[0].length ? open[0] : open[1]
  const extra = open[0].length ? -ahead() : ahead(), days = Math.abs((a.surveyDay || 0) - (b.surveyDay || 0))
  // Only the last day of the daily sightings is known. Those before it pay
  // the same each, and are no sign of another price.
  if (!Number.isFinite(extra) || !extra || days > 1 || ((a.surveyDay || b.surveyDay) && extra % dailyBonus === 0)) return
  const total = ids.reduce((sum, id) => sum + price(id), 0)
  if (Math.abs(extra) > total / 2) return
  let left = extra
  for (const [i, id] of ids.entries()) {
    const share = i === ids.length - 1 ? left : Math.round(extra * price(id) / total)
    s.spent[id] += share
    left -= share
  }
}

export class SharedSave {
  declare base: ReturnType<typeof worn>
  // Dives of other tabs that wait until an open scorecard is closed.
  declare held: PlayerState['logs']
  declare texts: Record<string, string | null>
  // Another tab wrote over records that this one still has. Save once more.
  behind = false
  // Gear that went back, until the player was told.
  returned: string[] = []
  // The dives in the copy of the replays.
  private filmed = ''
  // `text` is the save this tab started from, or null if it could not be read.
  constructor(state: PlayerState, text: string | null, public store: () => Store) {
    this.base = worn(state)
    this.held = []
    this.texts = { [key]: text }
    this.read(state)
    this.fill(state)
    noteSpent(state)
    // The version before let two tabs spend the same credits.
    if (state.credits < 0) this.settle(state)
  }

  // The player restored a backup here. Forget what waited to be joined.
  restart(state: PlayerState) {
    this.held = []
    this.base = worn(state)
    noteSpent(state)
  }

  // A copy with everything that still waits behind an open sheet, dives of
  // other tabs as well as a restore. The state on screen stays as it is.
  whole(state: PlayerState): PlayerState {
    const copy = { ...state, equipped: [...state.equipped], training: structuredClone(state.training),
      logs: [...state.logs, ...this.held].sort((a, b) => (b.when || 0) - (a.when || 0)) }
    new SharedSave(copy, this.texts[key], this.store)
    return copy
  }

  // Take in what other tabs saved. An open scorecard or replay names its
  // dive by place in the logbook, so `hold` leaves the list for later.
  // Site, event and settings stay with the tab.
  read(state: PlayerState, hold = false) {
    let texts: (string | null)[]
    try { texts = names.map(name => this.store().getItem(name)) } catch { return false }
    let news = false, stored
    texts.forEach((text, i) => {
      if (!text || text === this.texts[names[i]]) return
      this.texts[names[i]] = text
      try {
        const saved = JSON.parse(text)
        // A restore also replaces the list, so it waits as a whole.
        if (hold && mark(saved) > mark(state)) return void (this.texts[names[i]] = null)
        this.join(state, saved, i > 0)
        if (i === 0) stored = saved
      } catch {
        // Unreadable. Put it aside before the next save writes over it.
        if (i === 0) keepCopy(this.store(), text)
        return
      }
      news = true
    })
    // Only now, since a copy may hold a restore that the save has lost.
    this.behind = !!stored && this.lacks(stored, state)
    if (news) this.fill(state)
    if (this.held.length && !hold) {
      state.logs = [...state.logs, ...this.held].sort((a, b) => (b.when || 0) - (a.when || 0))
      this.held = []
      news = true
    }
    return news
  }

  // Whether the stored save misses records of this tab, or undoes a restore
  // or the return of gear.
  private lacks(saved, state: PlayerState) {
    const list = (v): any[] => Array.isArray(v) ? v.filter(Boolean) : []
    const dives = new Set(list(saved.logs).map(logId)), owned = list(saved.owned)
    return mark(saved) < mark(state) || [...state.logs, ...this.held].some(l => !dives.has(logId(l))) ||
      state.owned.some(id => !owned.includes(id)) || owned.some(id => price(id) && !state.owned.includes(id)) ||
      ['sightings', 'surveys'].some(k => Object.keys(state[k] || {}).some(id => !saved[k]?.[id]))
  }

  // Dives that came back from the copy of the records get their replays back.
  private fill(state: PlayerState) {
    const logs: any[] = [...state.logs, ...this.held], [films, graphs] = trims[0]
    if (!logs.some((l, i) => (i < films && !l.film?.length) || (i < graphs && !l.trace?.length))) return
    try {
      const replays = JSON.parse(this.store().getItem(replaysKey) || '{}')
      for (const l of logs) {
        const id = logId(l), replay = Object.hasOwn(replays, id) && replays[id]
        if (!replay) continue
        if (!l.film?.length && replay.film) l.film = replay.film
        if (!l.trace?.length && replay.trace) l.trace = replay.trace
      }
    } catch {}
  }

  private join(state: PlayerState, saved, kept: boolean) {
    let theirs: PlayerState = extendKit(restoreProfile(fresh(), saved))
    const marks = state.surveys || {}
    // An older copy, or a tab that never heard of the restore.
    if (mark(theirs) < mark(state)) {
      const since = theirs.logs.filter((l: any) => l.when > mark(state))
      if (!since.length) return
      theirs = after(state, since, theirs.recovery)
    }
    if (mark(theirs) > mark(state)) {
      // After a restore that failed, the dives here are those of the backup.
      const undone = mark(theirs) === rollbackTime(mark(state))
      const since = undone ? [] : [...state.logs, ...this.held].filter((l: any) => l.when > mark(theirs))
      for (const k of progress) {
        if (theirs[k] === undefined) delete state[k]
        else state[k] = theirs[k]
      }
      state.surveys ??= {}
      state.recovery = moreTired(state.recovery, theirs.recovery)
      dropReplaced(marks, state.surveys)
      this.restart(state)
      if (!since.length) return
      theirs = after(state, since, state.recovery)
    }
    const had = { owned: state.owned, equipped: state.equipped }
    const mine = state.training, other = theirs.training
    const logs = [...state.logs, ...this.held], known = new Set(logs.map(logId))
    const news = theirs.logs.filter(l => !known.has(logId(l)))
    // What no record explains is the start and the daily sightings. Only the
    // last day is known, and whoever has a later one was paid for it as well.
    const day = state.surveyDay || 0, theirDay = theirs.surveyDay || 0
    const left = () => [state.credits - worth(state, logs) + (theirDay > day ? dailyBonus : 0),
      theirs.credits - worth(theirs) + (day > theirDay ? dailyBonus : 0)]
    agree(state, theirs, () => { const [here, there] = left(); return here - there })
    const rest = Math.max(...left())
    // Of two purchases of the same gear the later counts, as in `bought`.
    const spent = { ...theirs.spent, ...Object.fromEntries(Object.entries(state.spent).filter(([id]) =>
      !theirs.owned.includes(id) || when(state, id) >= when(theirs, id))) }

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
    // Whoever dived last in a discipline knows what its best leaves now.
    const last = (list, code: string) => list.reduce((when, l) =>
      l.code === code && l.training && !l.abandoned ? Math.max(when, l.when || 0) : when, 0)
    for (const [code, mark] of Object.entries(other.best)) {
      const was = mine.best[code], left = other.spare[code]
      const confirmed = Math.max(mine.steps?.[code]?.confirmed ?? was ?? 0, other.steps?.[code]?.confirmed ?? mark)
      if (was === mark) {
        const here = last(logs, code), there = last(theirs.logs, code)
        if (left != null && (there === here ? left > (mine.spare[code] ?? -1) : there > here)) mine.spare[code] = left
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
      // A larger, unconfirmed best in one tab must never take away the
      // technique already earned in the other.
      const step = mine.steps?.[code]
      if (step?.confirmed != null && step.confirmed < confirmed) {
        const updated = { ...step }
        if (confirmed < mine.best[code]) updated.confirmed = confirmed
        else delete updated.confirmed
        mine.steps = { ...mine.steps, [code]: updated }
      }
    }

    state.spent = spent
    this.held.push(...news)
    state.credits = rest + worth(state, [...logs, ...news])
    const later = (x, y) => x >= y
    state.bought = best(state.bought, theirs.bought, later)
    state.refused = best(state.refused, theirs.refused, later)
    this.settle(state, had, theirs.owned, kept ? theirs.owned : had.owned)
  }

  // Both may have spent the same credits. Then what was bought last goes back
  // for its full price. It stays back, however often a tab of an older version
  // still lists it, until it is bought again. Every tab decides alike: gear of
  // both first, then by time. An older version doesn't note the time, so its
  // gear comes after that, starting with what `first` already had.
  private settle(state: PlayerState, had = { owned: state.owned, equipped: state.equipped }, other = had.owned, first = had.owned) {
    const { bought = {}, refused = {} } = state
    const rank = (id: string) => bought[id] ?? (had.owned.includes(id) && other.includes(id) ? 0 : first.includes(id) ? 1e15 : 2e15)
    const paid = state.owned.filter(id => cost(state, id)), back = new Set(paid.filter(id => refused[id] >= (bought[id] || 0)))
    let left = state.credits
    for (const id of back) left += cost(state, id)
    if (left < 0) {
      const wanted = paid.filter(id => !back.has(id)).sort((a, b) => rank(a) - rank(b))
      for (const id of wanted) left += cost(state, id)
      for (const id of wanted) {
        if (cost(state, id) <= left) { left -= cost(state, id); continue }
        back.add(id)
        state.refused = { ...state.refused, [id]: Math.max(Date.now(), bought[id] || 0) }
        if (!had.owned.includes(id)) this.returned.push(id)
      }
      left = Math.max(0, left)
    }
    if (!back.size) return
    this.returned.push(...had.owned.filter(id => back.has(id)))
    state.credits = left
    state.owned = state.owned.filter(id => !back.has(id))
    noteSpent(state)
    state.equipped = state.equipped.map((id, i) => [id, had.equipped[i]].find(x => state.owned.includes(x)) ?? i + '-0')
  }

  // A restore that still waits here is the stored progress. Save this tab's
  // settings and fatigue with it, never the progress it replaced.
  private writeAround(state: PlayerState) {
    let next
    for (const name of names) try {
      const saved = JSON.parse(this.store().getItem(name))
      if (mark(saved) > mark(next || state)) next = saved
    } catch {}
    if (!next) return
    const mixed = { ...state, recovery: moreTired(state.recovery, next.recovery) }
    for (const k of progress) mixed[k] = next[k]
    mixed.logs ??= []
    // An older version restored it and does not know which gear is from before.
    mixed.earlier ??= keepsGain(mixed.owned)
    // A dive finished here since then is part of it. It joins without the
    // state on screen, which follows when the sheet closes.
    const since = [...state.logs, ...this.held].filter((l: any) => l.when > mark(next))
    if (since.length) {
      mixed.training = structuredClone(mixed.training)
      const joined = new SharedSave(mixed, null, () => ({ getItem: () => null, setItem() {} }))
      joined.join(mixed, { ...state, restored: 0, logs: since }, true)
      mixed.logs = [...mixed.logs, ...joined.held].sort((a, b) => (b.when || 0) - (a.when || 0))
    }
    const kept = this.save(mixed)
    if (kept) this.copy(mixed)
    this.texts = {}
    return { kept }
  }

  private put(name: string, text: string) {
    this.store().setItem(name, text)
    this.texts[name] = text
  }

  // Removing always works, even if storage is over its limit already.
  private drop(name: string) {
    const store = this.store()
    if (store.removeItem) store.removeItem(name)
    else store.setItem(name, '')
    this.texts[name] = store.getItem(name)
  }

  private save(state: PlayerState) {
    return saveProfile(state, (_, text: string) => {
      const spare = copies.filter(name => this.store().getItem(name))
      for (;;) try { return this.put(key, text) } catch (error) {
        // Replays in the save are worth more than any copy.
        if (error.name !== 'QuotaExceededError' || !spare.length) throw error
        this.drop(spare.shift())
      }
    })
  }

  private copy(state: PlayerState) {
    const rest = state.credits - worth(state), { logs } = state
    for (const some of [() => logs.map(lean), () => logs.map((l, i) => i < 10 ? lean(l) : brief(l)),
      () => logs.slice(0, 100).map(brief), () => logs.slice(0, 10).map(brief)]) try {
      const kept = some()
      // Without the older dives, also without what they paid.
      this.put(keptKey, JSON.stringify({ ...state, credits: rest + worth(state, kept), logs: kept }))
      // All that the older copy knows is in this one now.
      if (kept.length === logs.length && this.store().getItem(olderKey)) this.drop(olderKey)
      break
    } catch {}
    this.copyReplays(logs)
  }

  // Large, so written only when there is another dive or the copy is gone.
  private copyReplays(logs: any[]) {
    try {
      const filmed = logs.map(l => l.film?.length || l.trace?.length ? logId(l) + !!l.film?.length : '').join('|')
      if (filmed === this.filmed && this.store().getItem(replaysKey) === this.texts[replaysKey]) return
      this.filmed = filmed
      for (const [films, graphs] of trims) try {
        if (!graphs) return this.drop(replaysKey)
        const text = JSON.stringify(Object.fromEntries((trimLogs(logs, films, graphs) as any[]).slice(0, graphs)
          .filter(l => l.film?.length || l.trace?.length).map(l => [logId(l), { film: l.film, trace: l.trace }])))
        // An older version cannot clear this copy when it needs the room.
        this.store().setItem(replaysKey, text + ' '.repeat(headroom))
        return this.put(replaysKey, text)
      } catch {}
    } catch {}
  }

  write(state: PlayerState, hold = false) {
    const around = hold && this.writeAround(state)
    if (around) return around.kept
    const shown = state.logs
    this.read(state)
    if (!same(this.base, worn(state))) state.rev = (state.rev || 0) + 1
    const kept = this.save(state)
    if (kept) {
      this.base = worn(state)
      this.copy(state)
    }
    this.behind = false
    if (hold && state.logs.length > shown.length) {
      const seen = new Set(shown.map(logId))
      this.held = state.logs.filter(l => !seen.has(logId(l)))
      state.logs = shown
    }
    return kept
  }
}
