// Local-only saves. Trim replay data first if a browser sets a low quota.
// Do not change the in-memory log when storage is entirely blocked.
// Keep the original storage key so existing players retain their logbooks and kits.
import { trainingProfile, goalFor } from './training.ts'
import { range, events } from './engine.ts'
import { sites } from './world.ts'
import { dropReplaced } from './photos.ts'
import { moreTired } from './recovery.ts'
export const key = 'abyss.game.v1'
export const damagedKey = key + '.damaged'

// A cut-off or hand-edited save must not stop the game from opening. Keep
// each part that still has the right shape and report that some was lost.
const object = v => !!v && typeof v === 'object' && !Array.isArray(v)
const shapes: Record<string, (v) => boolean> = {
  credits: v => Number.isFinite(v) && v >= 0,
  target: v => Number.isFinite(v) && v > 0,
  site: v => Number.isInteger(v) && !!sites[v],
  code: v => Object.hasOwn(events, v),
  recovery: v => v === null || object(v),
}
for (const k of ['owned', 'equipped', 'completed', 'logs']) shapes[k] = Array.isArray
for (const k of ['training', 'audioMix', 'surveys', 'sightings', 'podium', 'tune']) shapes[k] = object
const readable = l => object(l) && Object.hasOwn(events, l.code) && !!sites[l.site] && typeof l.card === 'string'
export function readSave(text: string | null) {
  if (text === null) return { saved: {}, damaged: false }
  let saved
  try {
    saved = JSON.parse(text)
  } catch {}
  if (!object(saved)) return { saved: {}, damaged: true }
  let damaged = false
  for (const [k, valid] of Object.entries(shapes)) if (saved[k] !== undefined && !valid(saved[k])) {
    delete saved[k]
    damaged = true
  }
  const logs = saved.logs?.filter(readable)
  if (logs && logs.length < saved.logs.length) {
    saved.logs = logs
    damaged = true
  }
  return { saved, damaged }
}

// Copy a damaged save before the next save replaces it. Report false if the
// copy didn't fit, or if it would replace a different one made earlier.
export function keepCopy(storage: Storage, text: string) {
  try {
    if (storage.getItem(damagedKey) === null) storage.setItem(damagedKey, text)
    return storage.getItem(damagedKey) === text
  } catch {
    return false
  }
}

// Every tab holds the whole profile in memory and writes all of it. Take
// over what another tab earned, or the next save here would erase it.
// The site, event and settings on screen stay as they are in this tab.
const progress = ['credits', 'owned', 'equipped', 'tune', 'completed', 'logs', 'training', 'recovery',
  'surveys', 'sightings', 'surveyDay', 'archVisited', 'podium', 'guided']
export function adoptProgress(state, text: string | null) {
  const { saved, damaged } = readSave(text)
  const at = state.savedAt || 0
  // Two tabs can save in the same millisecond. Storage holds the later one.
  const tied = saved.savedAt === at && saved.saveId !== state.saveId
  if (damaged || !(saved.savedAt > at || tied)) return false
  dropReplaced(state.surveys || {}, saved.surveys || {})
  // A dive left open here may have tired the diver more.
  saved.recovery = moreTired(saved.recovery, state.recovery)
  for (const k of progress) {
    if (saved[k] === undefined) delete state[k]
    else state[k] = saved[k]
  }
  // A free swim in progress reads this, even before the first photo.
  state.surveys ??= {}
  state.training = trainingProfile(saved.training, saved.logs)
  state.savedAt = saved.savedAt
  state.saveId = saved.saveId
  return true
}
export function restoreProfile(state, saved) {
  Object.assign(state, saved)
  state.training = trainingProfile(saved?.training, saved?.logs)
  // Pre-career results used a different reserve model. Keep every log,
  // credit and unlock, starting the new avatar with a playable first goal.
  if (!saved?.training && Object.hasOwn(events, state.code)) {
    const goal = goalFor(state.training, state.code, range(state.code))
    if (state.tour >= 0 || state.target > goal) {
      state.mode = 'Training'
      state.tour = -1
      state.target = Math.min(state.target, goal)
    }
  }
  // A buoy can move between releases. Only adjust the next dive, leaving
  // the original target, achievement and recording in each log intact.
  const site = sites[state.site]
  if (site && Object.hasOwn(events, state.code) && !events[state.code].pool) {
    const [, max] = range(state.code, site.limit)
    if (state.target > max) state.target = max
  }
  // Earlier saves wrote 2× on every save, even if Settings was never
  // opened. Preserve distinct choices and any newly selected 2×.
  if (![1, 2, 3, 4].includes(state.rate) || (state.rate === 2 && !state.rateChosen)) state.rate = 1
  // The old default wrote false even when the speaker was never touched.
  // Only an explicit mute in the new controls should persist.
  state.sound = !(state.soundChosen && state.sound === false)
  // Every channel, including the heartbeat, is on unless it was switched off.
  state.audioMix = Object.fromEntries(Object.entries(state.audioMix ?? {}).filter(([, on]) => typeof on === 'boolean'))
  return state
}

// Replays kept, then dive profiles kept, from generous to none.
export const trims = [
  [15, 100],
  [8, 75],
  [4, 40],
  [1, 10],
  [0, 0],
]
export const trimLogs = (logs, films: number, graphs: number) => logs.map((entry, i) => {
  if (i < films) return entry
  const shortened = { ...entry }
  delete shortened.film
  if (i >= graphs) shortened.trace = []
  return shortened
})

export function saveProfile(profile, write) {
  const savedAt = Math.max(Date.now(), (profile.savedAt || 0) + 1)
  const saveId = Math.random().toString(36).slice(2)
  for (const [films, graphs] of trims) {
    const logs = trimLogs(profile.logs, films, graphs)
    try {
      write(key, JSON.stringify({ ...profile, logs, savedAt, saveId }))
      profile.logs = logs
      profile.savedAt = savedAt
      profile.saveId = saveId
      return true
    } catch (error) {
      if (error.name !== 'QuotaExceededError') return false
    }
  }
  return false
}
