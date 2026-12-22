// Survey pictures live beside the profile, one storage entry per subject.
// Keep the original storage key so existing players retain their photos.
const prefix = 'abyss.survey.v1.'
const keyFor = (id: string) => prefix + id
// Pictures that didn't fit in storage last until the page closes.
const current: Record<string, string> = {}
export const isPhoto = (v: unknown): v is string =>
  typeof v === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)
export function readPhoto(id: string) {
  try {
    const v = current[id] ?? localStorage.getItem(keyFor(id))
    return isPhoto(v) ? v : ''
  } catch {
    return current[id] || ''
  }
}
export function savePhoto(id: string, img: string) {
  try {
    localStorage.setItem(keyFor(id), img)
    delete current[id]
    return true
  } catch {
    current[id] = img
    return false
  }
}
// Restoring a backup replaces the album. Remove the other pictures first to
// make room for the incoming ones.
export function keepPhotos(ids: string[]) {
  for (const id of Object.keys(current)) delete current[id]
  try {
    for (const k of Object.keys(localStorage))
      if (k.startsWith(prefix) && !ids.includes(k.slice(prefix.length))) localStorage.removeItem(k)
  } catch {}
}
