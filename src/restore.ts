// Decide what fits before touching the current save. Writing and undoing
// would show other open tabs a restore that the player hasn't agreed to.
import { copies, key, readSave, trims, trimLogs } from './profile.ts'
import { photoKeys, photoKey, savePhoto, keepPhotos, albumUndo } from './photos.ts'
import type { PlayerState } from './equipment.ts'

type Photos = [string, string][]
type Logs = PlayerState['logs']
// Leave room for the settings and small changes saved right afterwards.
const headroom = 1000
const probe = key + '.probe'
const size = (k: string, v: string | null) => v === null ? 0 : k.length + v.length

// The profile and album being replaced make room for the new ones, so only
// the difference has to fit.
function fits(storage: Storage, text: string, photos: Photos, replaced: number) {
  const wanted = size(key, text) + photos.reduce((sum, [id, v]) => sum + size(photoKey(id), v), 0)
  const extra = wanted + headroom - replaced
  if (extra <= 0) return true
  try {
    storage.setItem(probe, 'x'.repeat(extra))
    return true
  } catch {
    return false
  } finally {
    storage.removeItem(probe)
  }
}

const count = (logs: Logs, field: 'film' | 'trace') => logs.filter(l => l[field]?.length).length
export function planRestore(storage: Storage, profile: PlayerState, photos: Photos) {
  try {
    const replaced = [key, ...copies, ...photoKeys(storage)].reduce((sum, k) => sum + size(k, storage.getItem(k)), 0)
    const attempt = (films: number, graphs: number, album: Photos) => {
      const logs: Logs = trimLogs(profile.logs, films, graphs)
      const text = JSON.stringify({ ...profile, logs })
      return fits(storage, text, album, replaced) && { text, logs, photos: album, omitted: {
        films: count(profile.logs, 'film') - count(logs, 'film'),
        graphs: count(profile.logs, 'trace') - count(logs, 'trace'),
        photos: photos.length - album.length,
      } }
    }
    for (const [films, graphs] of trims) {
      const plan = attempt(films, graphs, photos)
      if (plan) return plan
    }
    for (let kept = photos.length - 1; kept >= 0; kept--) {
      const plan = attempt(0, 0, photos.slice(0, kept))
      if (plan) return plan
    }
  } catch {}
  return null
}

export function applyRestore(storage: Storage, { text, photos }: NonNullable<ReturnType<typeof planRestore>>) {
  const before = storage.getItem(key)
  const kept = copies.map(k => [k, storage.getItem(k)])
  const undoAlbum = albumUndo()
  try {
    // Rewriting the same text needs no space. If even that fails, storage has
    // gone read-only and the old album couldn't be put back.
    if (before !== null) storage.setItem(key, before)
  } catch {
    return false
  }
  const writeAlbum = () => {
    for (const [id, picture] of photos) if (!savePhoto(id, picture)) throw Error('No room for photos')
  }
  // Other open tabs follow the profile as soon as it is written, so write it
  // last. A smaller one goes first, because the photos may need the space.
  const shrinks = before !== null && text.length < before.length
  try {
    keepPhotos([])
    // Copies of the old records and replays. The next save writes new ones.
    for (const k of copies) storage.removeItem(k)
    if (!shrinks) writeAlbum()
    storage.setItem(key, text)
    if (shrinks) writeAlbum()
    return true
  } catch {
    keepPhotos([])
    if (storage.getItem(key) !== before) rollBack(storage, before, text)
    undoAlbum()
    for (const [k, copy] of kept.reverse()) try { if (copy) storage.setItem(k, copy) } catch {}
    return false
  }
}

// Another tab may have taken over the new profile already. It only
// follows a newer mark, so give the original one. A damaged
// original must stay exactly as it was.
export const rollbackTime = (restored: number) => restored + 1
// The mark the save here needs after a failed restore. Without one put back
// the old mark stands, or saves of other tabs would seem out of date.
export function markAfterFailure(storage: Storage, attempted: number, old?: number) {
  const put = readSave(storage.getItem(key)).saved.restored
  return put === rollbackTime(attempted) ? put : old
}
function rollBack(storage: Storage, before: string, text: string) {
  const { saved, damaged } = readSave(before)
  try {
    if (damaged) throw Error('Keep the original')
    storage.setItem(key, JSON.stringify({ ...saved, restored: rollbackTime(JSON.parse(text).restored || 0) }))
  } catch {
    storage.setItem(key, before)
  }
}
