// What the water does as the diver comes up through it. One clock, started where
// the crown of the hood breaks the surface, drives the splash, the rings, the
// water that runs off and the shine that dries. It follows from the state of the
// dive, so a replay or a seek finds every drop in its place.
import { type Vector2, Vector3, type Vector4 } from 'three'
import { drainFlight } from './drainage.ts'
import type { Athlete } from './diver.ts'
import type { Dive } from './engine.ts'

// The hood is through this many metres before the dive is over.
const crown = .79

/** Seconds since the crown broke the water, and how fast it came, in m/s. */
export function breach(d: Dive) {
  if (d.drift) return null
  // A film knows from the start how fast it ends. Between its last two frames the
  // speed runs down to nothing, which is no measure of the rise.
  const speed = d.sta ? .35 : Math.max(.3, d.risen ?? Math.abs(d.v))
  // A static starts and ends lying at the surface: only the face lifts out.
  const rise = d.sta ? .35 : crown / speed
  if (d.phase === 'protocol' || d.finished) return { age: rise + d.surfaceTime + (d.presentation || 0), speed }
  if (d.exitBlend > 0) return { age: rise * d.exitBlend, speed }
  const left = d.sta ? Infinity : d.pool ? d.target - d.d : d.up ? d.d : Infinity
  return left < crown ? { age: (crown - left) / speed, speed } : null
}

/** Which way over the water the break throws it, and how much of it: along the lane
 * at the speed of the swimmer, or a little ahead of the chest on the line. */
export function heading(d: Dive, way: Vector2) {
  if (d.sta) return way.set(0, 0)
  return d.pool ? way.set(0, Math.ceil(Math.min(d.d, d.target) / 50 - .001) % 2 ? .7 : -.7) : way.set(-.14, .5)
}

/** No two breaks are alike. Drawn from the dive itself, so a replay has the same one. */
export const burst = (d: Dive) => (1.7 * (d.turnAt || 0) + .31 * d.target + 1) % 97

// Where the water leaves the head once it is up, in metres in the bind pose. The
// first is the chin, then the nose of the mask, its lower corners and the jaw.
const outlets = [
  { x: 0, y: .636, z: .150 }, { x: .004, y: .690, z: .188 }, { x: .040, y: .704, z: .160 }, { x: -.040, y: .704, z: .160 },
  { x: .058, y: .655, z: .098 }, { x: -.060, y: .657, z: .096 },
]
const each = 26, gravity = 9.81
const spread = (n: number) => { const v = Math.sin(n * 12.9898) * 43758.5453; return v - Math.floor(v) }
// A thread of drops at first, then single ones farther and farther apart.
const leaves = (i: number, k: number) => .16 + .04 * k + .034 * i * (1 + .062 * i) + .03 * spread(7 * i + k)
/** Drops that fall from the head after it is through. Writes up to `room` of them
 * and one ring for the last to land from each of the first outlets. */
export function runoff(actor: Athlete, age: number, water: number, rings: Vector4[], points: Float32Array, sizes: Float32Array, offset: number, room: number) {
  const origin = new Vector3(), pivot = actor.suit.bones.Head.start
  let count = 0
  outlets.forEach((outlet, k) => {
    if (k && k < 4 && actor.suit.uniforms.masked.value < .5) return
    origin.set(outlet.x, outlet.y, outlet.z).sub(pivot).applyMatrix4(actor.head.matrixWorld)
    const { x, y, z } = origin, height = y - water - .004
    if (height <= .01) return
    for (let i = 0; i < each; i++) {
      const since = age - leaves(i, k)
      if (since < 0) break
      const flight = drainFlight(height, 0), dx = .10 * (spread(i + 31 * k) - .5), dz = .10 * (spread(i + 57 * k) - .3)
      if (since < flight) {
        if (count >= room) continue
        origin.set(x + dx * since, y - .5 * gravity * since * since, z + dz * since).toArray(points, 3 * (offset + count))
        sizes[2 * (offset + count)] = .0024 + .0026 * spread(3 * i + 5 * k) ** 2
        sizes[2 * (offset + count) + 1] = gravity * since
        count++
      } else if (k < 2 && since - flight < .38)
        rings[k].set(x + dx * flight, z + dz * flight, since - flight, .55 + .5 * spread(3 * i + 5 * k))
    }
  })
  return count
}
