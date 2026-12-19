// Local-only saves. Trim replay data first if a browser sets a low quota.
// Do not change the in-memory log when storage is entirely blocked.
// Keep the original storage key so existing players retain their logbooks and kits.
export const key = 'abyss.game.v1'
export function restoreProfile(state, saved) {
  Object.assign(state, saved)
  // Earlier saves wrote 2× on every save, even if Settings was never
  // opened. Preserve distinct choices and any newly selected 2×.
  if (![1, 2, 3, 4].includes(state.rate) || (state.rate === 2 && !state.rateChosen)) state.rate = 1
  // The old default wrote false even when the speaker was never touched.
  // Only an explicit mute in the new controls should persist.
  state.sound = !(state.soundChosen && state.sound === false)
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
