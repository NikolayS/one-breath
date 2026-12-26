// Browsers keep progress apart for each address. Players of the old address
// bring theirs in a file, and it can join what they already have here.
import { key } from './profile.ts'
import { SharedSave } from './tabs.ts'
import { fresh } from './equipment.ts'
import { keepSession } from './photos.ts'
import type { PlayerState } from './equipment.ts'
import type { readBackup } from './backup.ts'

// The page at the old address that saves the file. It is published apart
// from the game. Until it is approved and online this stays false, and the
// game shows neither the button nor the link. Restore backup always works.
export const recoveryLive: boolean = false
export const recoveryPage = 'https://nikolays.github.io/one-breath-recovery/'

type Backup = ReturnType<typeof readBackup>

export const hasProgress = (s: PlayerState) => !!(s.logs.length || s.completed.length || s.archVisited ||
  s.owned.length > fresh().owned.length || Object.keys(s.surveys || {}).length || Object.keys(s.sightings || {}).length)

// Join a backup the way open tabs join: every dive, prize and purchase counts
// once, so the same file can come twice. `now` and the album stay as they are.
export function joinBackup(now: PlayerState, backup: Backup, picture: (id: string) => string, rings = 0): Backup {
  // One change ahead of the file, so the kit worn here stays on. The same
  // restore mark, because a save with an older one would be ignored.
  const profile: PlayerState = { ...now, equipped: [...now.equipped], training: structuredClone(now.training), rev: (now.rev || 0) + 1 }
  const text = JSON.stringify({ ...backup.profile, rev: 0, restored: now.restored })
  let failed = false
  // Reading writes only to put an unreadable save aside.
  const file = { getItem: (name: string) => name === key ? text : null, setItem: () => { failed = true } }
  keepSession(() => new SharedSave(profile, null, () => file))
  if (failed) throw Error('This backup can’t be joined.')
  // Both saves began with the same credits and may each have spent them.
  profile.credits = Math.max(profile.credits, Math.min(0, now.credits))
  const pictures = new Map(backup.photos)
  const photos = Object.entries(profile.surveys || {}).flatMap(([id, mark]): [string, string][] => {
    const mine = picture(id), theirs = pictures.get(id)
    const kept = mark === now.surveys?.[id] ? mine || theirs : theirs || mine
    return kept ? [[id, kept]] : []
  })
  return { ...backup, profile, photos, rings: Math.max(rings, backup.rings || 0) }
}
