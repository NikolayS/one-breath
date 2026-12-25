// What a snorkeller can find on an Egyptian reef. Points the way there and
// names each animal the first time it comes into view on a swim.
import type { Sight } from './reef-life.ts'

const { atan2, sin, cos, hypot, abs } = Math
type Swimmer = { x: number, z: number, gaze: number, age: number, sightings?: Map<string, number> }
// Shallow enough to make out from the surface.
export const shallow = (sights: Sight[]) => sights.filter(s => s.home.y > -7)

const notes: Record<string, string> = {
  goldie: 'They dive into the coral when you come close.',
  bluecheek: 'A pair that shares one coral. Found only in and near the Red Sea.',
  parrot: 'It scrapes algae off the rock. Not every swim meets one.',
  moray: 'It opens and closes its mouth to breathe.',
  lionfish: 'Its spines are venomous. Leave it some room.',
}
// `looking` is true while the mask is in the water.
export function reefGuide(away: Swimmer, all: Sight[], looking: boolean) {
  const sights = shallow(all)
  if (!sights.length) return
  const seen = away.sightings ??= new Map(), kinds = new Set(sights.map(s => s.key))
  const bearing = (x: number, z: number) => { const a = atan2(x-away.x,z-away.z)-away.gaze; return atan2(sin(a),cos(a)) }
  // One find at a time, and each stays up long enough to read.
  if (looking && away.age-([...seen].at(-1)?.[1] ?? -9) > 5) for (const { key, pos } of sights) {
    const metres = hypot(pos.x-away.x,pos.z-away.z)
    // The mask looks down and ahead. A whole shoal shows from further off.
    if (seen.has(key) || pos.y > 0 || metres > (key === 'goldie' ? 4.3 : 3.4) || metres*cos(bearing(pos.x,pos.z)) < -.3) continue
    seen.set(key,away.age)
    break
  }
  const [key,when] = [...seen].at(-1) ?? [], fresh = when !== undefined && away.age-when < 7
  const { home, name } = (fresh ? sights.find(s => s.key === key) : undefined) ?? sights[0]
  const metres = hypot(home.x-away.x,home.z-away.z), turn = bearing(home.x,home.z)
  return { found: fresh ? { name, note: notes[key!] } : undefined, metres, seen: seen.size, total: kinds.size,
    side: abs(turn) < .5 ? 'ahead' : abs(turn) > 2.5 ? 'behind you' : turn > 0 ? 'to your left' : 'to your right' }
}
