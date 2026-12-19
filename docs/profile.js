// Local-only saves. Trim replay data first if a browser sets a low quota.
// Do not change the in-memory log when storage is entirely blocked.
// Keep the original storage key so existing players retain their logbooks and kits.
export const key = 'abyss.game.v1'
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
