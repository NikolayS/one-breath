// Survey pictures live beside the profile, one storage entry per subject.
// Keep the original storage key so existing players retain their photos.
import { replaysKey } from './profile.ts'
const prefix = 'abyss.survey.v1.'
export const photoKey = (id: string) => prefix + id
export const photoKeys = (storage: Storage) =>
  Array.from({ length: storage.length }, (_, i) => storage.key(i)).filter(k => k.startsWith(prefix))
// Pictures that didn't fit in storage last until the page closes.
const current: Record<string, string> = {}
export const isPhoto = (v: unknown): v is string =>
  typeof v === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)
export function readPhoto(id: string) {
  try {
    const v = current[id] ?? localStorage.getItem(photoKey(id))
    return isPhoto(v) ? v : ''
  } catch {
    return current[id] || ''
  }
}
export function savePhoto(id: string, img: string) {
  const put = () => {
    localStorage.setItem(photoKey(id), img)
    delete current[id]
    return true
  }
  try {
    return put()
  } catch {
    // The only copy of a picture is worth more than a second copy of replays.
    try {
      if (localStorage.getItem(replaysKey)) {
        localStorage.removeItem(replaysKey)
        return put()
      }
    } catch {}
    current[id] = img
    return false
  }
}
// Every kept picture dates its survey mark. If another tab changed a mark,
// the picture held here for it is out of date.
type Marks = Record<string, { when: number }>
export function dropReplaced(before: Marks, after: Marks) {
  for (const id of Object.keys(current)) if (before[id]?.when !== after[id]?.when) delete current[id]
}
// Work out a joined album without dropping the pictures held here. The
// player may still decide against it.
export function keepSession(work: () => void) {
  const session = { ...current }
  try { work() } finally { Object.assign(current, session) }
}
// Restoring a backup replaces the album. Remove the other pictures first to
// make room for the incoming ones.
export function keepPhotos(ids: string[]) {
  for (const id of Object.keys(current)) delete current[id]
  try {
    for (const k of photoKeys(localStorage))
      if (!ids.includes(k.slice(prefix.length))) localStorage.removeItem(k)
  } catch {}
}
// Remember the album, including pictures that never fit in storage. The
// result puts it back, keeping in memory anything storage refuses.
export function albumUndo() {
  const session = { ...current }
  const stored = photoKeys(localStorage).map(k => [k.slice(prefix.length), localStorage.getItem(k)])
  return () => {
    keepPhotos([])
    for (const [id, picture] of stored) savePhoto(id, picture)
    Object.assign(current, session)
  }
}
