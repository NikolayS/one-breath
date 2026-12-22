// Survey pictures live beside the profile, one storage entry per subject.
// Keep the original storage key so existing players retain their photos.
const keyFor = (id: string) => 'abyss.survey.v1.' + id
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
  current[id] = img
  try {
    localStorage.setItem(keyFor(id), img)
    return true
  } catch {
    return false
  }
}
