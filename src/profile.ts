// Local-only saves. Trim replay data first if a browser sets a low quota.
// Do not change the in-memory log when storage is entirely blocked.
// Keep the original storage key so existing players retain their logbooks and kits.
import { trainingProfile, goalFor } from './training.ts'
import { range, events } from './engine.ts'
import { sites } from './world.ts'
import { keepsGain } from './equipment.ts'
export const key = 'abyss.game.v1'
export function restoreProfile(state, saved) {
  const { logs, owned, equipped, completed } = state
  const lists = { logs, owned, equipped, completed }
  Object.assign(state, saved)
  for (const name in lists) if (!Array.isArray(state[name])) state[name] = lists[name]
  state.logs = state.logs.filter(l => l && typeof l === 'object')
  if (!Array.isArray(saved?.earlier)) state.earlier = keepsGain(state.owned)
  state.training = trainingProfile(saved?.training, state.logs)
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

export function saveProfile(profile, write) {
  const attempts = [
    [15, 100],
    [8, 75],
    [4, 40],
    [1, 10],
    [0, 0],
  ]
  for (const [films, graphs] of attempts) {
    const logs = profile.logs.map((entry, i) => {
      if (i < films) return entry
      const shortened = { ...entry }
      delete shortened.film
      if (i >= graphs) shortened.trace = []
      return shortened
    })
    try {
      write(key, JSON.stringify({ ...profile, logs }))
      profile.logs = logs
      return true
    } catch (error) {
      if (error.name !== 'QuotaExceededError') return false
    }
  }
  return false
}
