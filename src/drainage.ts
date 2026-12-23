import { Vector3, Quaternion, type Vector4 } from 'three'
import { peelFrame, peelProgress } from './strap.ts'
import type { Athlete } from './diver.ts'

// Small clusters drain from the skirt, nose pocket and fingers. The
// last drop leaves just before the mask changes parent to the hand.
const outlets = [
  { start:.524, x:.036, y:.707, z:.168 },
  { start:.588, x:-.039, y:.708, z:.168 },
  { start:.676, x:0, y:.688, z:.188 },
  { start:.756, x:-.061, y:.723, z:.169 },
]
export const drainCount = outlets.length
const perOutlet = 6
export const drainCapacity = drainCount * perOutlet
const gravity = 9.81
const up = new Vector3(0,1,0)

// Solve the flight analytically. A seek or a missed render should show
// the same droplets as uninterrupted playback at the same clock time.
export function drainFlight(height: number, vy: number) {
  return (vy + Math.sqrt(vy*vy + 2*gravity*Math.max(0,height))) / gravity
}

export function maskDrainage(actor: Athlete, rings: Vector4[]) {
  const goggles = !!actor.kit.optic
  const pivot = actor.suit.bones.Head.start
  const releases = outlets.flatMap(({start,x,y,z}, outlet) => {
    // Goggles have neither a nose pocket nor a deep silicone skirt.
    if (goggles && outlet === 2) return []
    return Array.from({ length:goggles ? 3 : perOutlet }, (_,i) => {
      // A short rivulet breaks into a few pairs and smaller satellites.
      // Vary the launch angle and the gaps, even on the same edge.
      const seed = 13*outlet + 4.53*i
      const phase = start + [0,.005,.024,.031,.036,.064][i] + .002*Math.sin(seed)
      const edge = new Vector3(x+.006*Math.sin(seed), goggles ? .721 : y, z+.003*Math.cos(seed)).sub(pivot)
      const sample = (at: number) => {
        const frame = peelFrame(peelProgress(at), goggles)
        return edge.clone().applyAxisAngle(up,frame.yaw).add(new Vector3(frame.x,frame.y,frame.z))
      }
      const position = sample(phase)
      // A thin film follows the skirt more slowly than the frame.
      const velocity = sample(phase+.004).sub(sample(phase-.004))
        .multiplyScalar((.43+.03*i)/(.008*1.11))
      velocity.x += .073*Math.sin(seed*1.36)
      velocity.z += .064*Math.cos(seed*1.72)
      velocity.y -= .064 + .049*Math.cos(seed*1.3)
      const size = (.0026+.0028*Math.cos(i*1.7+outlet)**4)*(goggles ? .78 : 1)
      return { phase, position, velocity, size, ring:i === 0 ? outlet : -1 }
    })
  })
  const origin = new Vector3(), v = new Vector3(), rotation = new Quaternion()
  return (remove: number, water: number, points: Float32Array, sizes: Float32Array, offset: number) => {
    for (const ring of rings) ring.w = 0
    if (remove < .52 || remove > 1.5) return 0
    let count = 0
    actor.head.getWorldQuaternion(rotation)
    for (const drop of releases) {
      const age = (remove-drop.phase)*1.11
      if (age < 0 || age > .74) continue
      origin.copy(drop.position).applyMatrix4(actor.head.matrixWorld)
      v.copy(drop.velocity).applyQuaternion(rotation)
      const flight = drainFlight(origin.y-water,v.y)
      if (age < flight) {
        origin.addScaledVector(v,age)
        origin.y -= .5*gravity*age*age
        origin.toArray(points,3*(offset+count))
        sizes[2*(offset+count)] = drop.size
        sizes[2*(offset+count)+1] = Math.max(0,gravity*age-v.y)
        count++
      } else if (drop.ring >= 0 && age-flight < .38) {
        rings[drop.ring].set(origin.x+v.x*flight,origin.z+v.z*flight,age-flight,goggles ? .48 : 1)
      }
    }
    return count
  }
}
