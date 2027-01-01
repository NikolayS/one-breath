// Distances in the line rig's coordinates. The depth shown on the plate
// is the diver's reference point during the reach, not a solid floor.
export const clipRadius = .041
export const stopOffset = .14
export const cableSpan = (length, radius) =>
  Math.sqrt(Math.max(0, length * length - (radius - clipRadius) ** 2))

// Travel between the two ends of the available slack. Positive dive
// velocity is down. The steel slides under its own weight in still water,
// and a faster descending cuff overtakes it. Speeds are game tuning.
export function slideClip(drop: number, velocity: number, dt: number) {
  const speed = Math.max(0, velocity)
  const balance = Math.max(0, 1 - (speed / .37) ** 2)
  return Math.max(drop - speed * dt / 1.6, Math.min(balance, drop + .42 * dt))
}

// At Lighthouse the mooring stays put when the player shortens the line.
// Retain clearance for old recordings made at the former offshore station.
export const lighthouseBed = (site, target) => Math.max(site.limit, target) + 3.15

// Approximate clearance directly under the line, allowing for the relief
// in the rendered sand and reef. Most open-water lines have no hard floor.
function bedDepth(site, target) {
  if (site.indoor) return site.max
  if (site.feature === 'lighthouse') return lighthouseBed(site, target)
  if (site.feature === 'canyon') return target + 2.35
  if (site.feature === 'casa') return site.max + 3.15
  if (site.feature === 'forest') return site.max + (site.id === 30 ? 3.15 : 2.45)
  if (['platform', 'skylight', 'lilies'].includes(site.feature)) return site.max + 2.2
  return Infinity
}

// Calibrated against the upright, unpowered rig. Physics must work without
// a WebGL scene. The renderer resolves the last few cm at the animated cuff.
export function bottomRig(event, site, target) {
  const ankle = event.lanyard === 'ankle'
  const waist = event.lanyard === 'waist'
  const mono = event.style === 'mono'
  const fins = mono || event.style === 'bi'
  const length = ankle ? 1.2 : 1
  // On a team haul the slab rests above the plate. The feet take the
  // load before the wrist tether can run out of slack.
  if (event.style === 'stone')
    return { length, limit: target, bottom: target, onFloor: true, stop: 'bottom plate' }
  const height = ankle ? -.78 : waist ? .18 : fins ? 1.13 : .24
  const radius = ankle ? .44 : waist ? .33 : mono ? .52 : fins ? .49 : .23
  const limit = target - stopOffset + height + cableSpan(length, radius)
  const reach = mono ? 1.57 : fins ? 1.75 : 1.12
  const floor = Math.max(target, bedDepth(site, target) - reach)
  const onFloor = floor < limit
  const stop = onFloor ? (site.indoor ? 'pool floor' : 'seabed') : 'lanyard stop'
  return { length, limit, bottom: Math.min(limit, floor), onFloor, stop }
}
