import type { Dive } from './engine.ts'

// Other people in the water. Everything here is a function of the dive
// clock and of a few facts kept with the dive, so a replay meets the same
// divers in the same places and can jump to any moment.
// `tour` marks a shared demo, which shows what a place is known for.
export interface Company { visit: number, lead?: number, wide?: boolean, night?: number, season?: boolean, tour?: boolean }

// A repeatable fraction for a whole number.
export const chance = (n: number, salt = 0) => {
  let h = Math.imul(n + 1013 * salt + 17, 0x9e3779b1) ^ 0x5bd1e995
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// Seconds since official top, running on through the surface protocol.
// Null while the diver is still at the buoy.
export function sinceTop(d: Pick<Dive, 'phase' | 't' | 'count' | 'surfaceTime' | 'presentation'> & { drift?: unknown, finished?: boolean }) {
  if (d.drift || d.phase === 'ready') return null
  if (d.phase === 'count') return -d.count
  return d.t + (d.phase === 'protocol' || d.finished ? Math.max(0, d.surfaceTime) + (d.presentation || 0) : 0)
}

// Older records without an encounter number don't advance the rotation.
export function nextVisit(id: number, logs: { site: number, company?: Company }[] = []) {
  return logs.reduce((n, row) => n + Number(row.site === id && !!row.company), 0)
}
