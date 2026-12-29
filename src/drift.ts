import type { Vector3, Quaternion } from 'three'
// Surface excursions deliberately don't advance the competition clock, film,
// reserve or records. X/Z are in metres in the same space as the float.
import { clamp, smooth, mix } from './engine.ts'
import { floatCover } from './float-fit.ts'
import { detour, type Berth } from './team-plan.ts'
import type { Sight } from './reef-life.ts'
const { atan2, sin, cos, hypot, PI } = Math
const wrap = (x) => atan2(sin(x), cos(x))
// Open jungle basins have a fixed waterline shared by navigation and scenery.
export const forestSites = [2, 35, 36, 37]
export const bankRadius = (id) => id === 2 ? 15 : 9.45
// Off San Diego and at Casino Point the swim opens towards the beach. Sideways and out to sea it
// keeps the original circle. Everything stays inside the kayak's course.
export const coastSites = [30, 31, 70]
const shoreward = 32
// Off Sharm and Ras Mohammed the wall tops out a metre under the surface.
// The swim crosses its crest and ends over the reef flat behind it.
export const reefSites = [24, 45]
export const crest = 9.2
// At the Blue Hole the reef on either side of the Saddle rises to half a
// metre below the surface. The bearing of both shoulders, from +Z towards
// +X, and how far the swim ends short of them.
const shoulders = [[-1.66, 2.8], [-.31, 3.1]]
// Where the safety diver waits, across the float from the swimmer.
const guardAt = { x: -.92, z: -.97 }
export const logAt = { x: 1.19, z: bankRadius(2) - 1.65 }
// Three pairs of small wakes left by the outward sweep and the recovery.
// Keep the release positions in metres so they persist through a turn or stop.
export const wakeCount = 6
// The navigation point is at the neck. Follow the palm at the widest
// reach, then the forearm during the insweep, where the elbows pass the chin.
function shedWater(s: SurfaceSwim, reach: boolean) {
  const spread = reach ? .424 : .29
  const along = (reach ? .193 : -.032) * s.trim
  const dx = sin(s.heading), dz = cos(s.heading)
  const power = s.trim * s.away * s.speed
  if (power < 0.09) return
  for (const side of [-1, 1]) {
    const i = s.nextWake * 4
    s.wakes[i] = s.x + dx * along + dz * spread * side
    s.wakes[i + 1] = s.z + dz * along - dx * spread * side
    s.wakes[i + 2] = s.age
    s.wakes[i + 3] = power * (reach ? 1 : 0.74) * (1 - side * s.lean * 0.23)
    s.nextWake = (s.nextWake + 1) % wakeCount
  }
  s.lastWake = s.age
}
// Signed clearance from the fallen trunk, including its submerged ends.
const trunk = (x, z) => hypot(Math.max(0, Math.abs(x - logAt.x) - 1.37), z - logAt.z)
// An animal the lens has gone to look at: from where, how briskly, whether
// the swimmer has moved on since, how far it rises over the rock in its way,
// and the one it looked at before.
type Subject = { sight: Sight, stand: Vector3, pace: number, since: number, left: boolean, look?: Quaternion, at: number, gaze: number, lift: number, rising: number,
  shift: number, from?: { pos: Vector3, stand: Vector3 } }
export class SurfaceSwim {
  declare pool: boolean
  declare angelita: boolean
  declare forest: boolean
  declare compact: boolean
  declare homeX: number
  declare x: number
  declare homeZ: number
  declare z: number
  declare radius: number
  declare limit: number
  declare coast: boolean
  declare reef: boolean
  declare overReef: boolean
  declare saddle: boolean
  declare sightings?: Map<string, number>
  declare age: number
  declare heading: number
  declare gaze: number
  declare speed: number
  declare cycle: number
  declare turn: number
  declare away: number
  declare thrust: number
  declare trim: number
  declare trimRate: number
  declare lean: number
  declare glance: number
  declare metres: number
  declare pace: number
  declare wakes: Float32Array
  declare nextWake: number
  declare lastWake: number
  declare view: number
  declare eyes: boolean
  declare launch: { radius: number, angle: number, y: number, aim: Vector3, rotation: Quaternion, fov: number }
  declare rudder: number
  declare cruise: boolean
  declare guiding: boolean
  declare bend: number
  declare lane: number
  declare returning: boolean
  declare from: { x: number, z: number, heading: number, angle: number, radius: number, away: number, orbitStart?: number, landing?: number,
    r?: number, arc?: number, join?: number, way?: ReturnType<typeof detour>, x1?: number, z1?: number, straight?: number, length?: number, gaze?: number, pivot?: number, wait?: number, orbit?: number }
  declare duration: number
  declare elapsed: number
  declare done: boolean
  declare clearance: number
  // Another team on its own float nearby. Swim around them.
  declare neighbours?: Berth
  // How long the swimmer has rested, and how far the lens has meanwhile gone
  // to look at an animal.
  declare still: number
  declare study: number
  declare studyRate: number
  declare subject?: Subject
  declare asked: number
  declare spotted?: Sight

  constructor(d, world?) {
    this.pool = d.pool
    this.angelita = d.site.id === 2
    this.forest = forestSites.includes(d.site.id)
    const cover = floatCover(d.gear)
    this.compact = !this.pool && !!cover
    this.homeX = this.x = this.pool ? 0 : 1.19 + (cover?.shiftX ?? 0)
    this.homeZ = this.z = this.pool ? -23.1 : -1.01 + (cover?.shiftZ ?? 0)
    this.radius = bankRadius(d.site.id)
    this.limit = this.forest ? this.radius - 1.15 : d.site.indoor ? 5.7 : d.site.water === 'cenote' ? 8.2 : 15
    this.coast = coastSites.includes(d.site.id) || d.site.id === 39
    this.reef = reefSites.includes(d.site.id)
    this.saddle = d.site.id === 1
    this.overReef = this.reef || this.saddle
    this.age = this.heading = this.gaze = this.speed = this.cycle = this.turn = this.away = 0
    this.thrust = this.trim = this.trimRate = this.lean = this.glance = 0
    this.metres = this.pace = 0
    this.still = this.study = this.studyRate = this.asked = 0
    this.wakes = new Float32Array(4 * wakeCount)
    this.nextWake = 0
    this.lastWake = -Infinity
    this.view = world?.state.view ?? 0
    this.eyes = this.view === 2
    if (world?.time > 0) {
      const cam = world.camera,
        base = world.player.root.position
      const delta = cam.position.clone().sub(base)
      this.launch = {
        radius: hypot(delta.x, delta.z),
        angle: atan2(-delta.x, -delta.z),
        y: cam.position.y,
        aim: cam.getWorldDirection(base.clone()).multiplyScalar(delta.length()).add(delta),
        rotation: cam.quaternion.clone(),
        fov: cam.fov,
      }
    }
    this.rudder = 0
    this.cruise = false
    this.guiding = false
    this.lane = this.bend = 0
  }
  // A small dead zone keeps a stationary thumb from starting a turn.
  steer(dx) {
    this.rudder = -Math.sign(dx) * smooth((Math.abs(dx) - 9) / 58)
  }
  get bankDistance() {
    return this.radius - hypot(this.x, this.z)
  }
  get shoreAhead() {
    const along = this.x * sin(this.gaze) + this.z * cos(this.gaze)
    return Math.sqrt(along * along + this.radius ** 2 - this.x ** 2 - this.z ** 2) - along
  }
  get logAhead() {
    return this.angelita && Math.abs(wrap(atan2(logAt.x - this.x, logAt.z - this.z) - this.gaze)) < 0.36
  }
  get atBank() {
    return this.forest && this.bankDistance < 1.38
  }
  get atLog() {
    return this.angelita && trunk(this.x, this.z) < 1.34
  }
  get atLaneLine() {
    return this.pool && this.x * sin(this.heading) > 0.59 && Math.abs(this.x) > 0.62
  }
  // The outer edge of the swim area on this bearing. Land lies along -Z.
  edge(x, z) {
    if (this.saddle) return this.limit - Math.max(...shoulders.map(([at, cut]) => cut * this.beside(x, z, at, .11, .5)))
    if (!this.coast) return this.limit
    return mix(this.limit, shoreward, smooth((-z / Math.max(.01, hypot(x, z)) - .4) / .5))
  }
  // 1 in front of a shoulder and 0 further round.
  beside(x, z, at, wide, fade) {
    return 1 - smooth((Math.abs(wrap(atan2(x, z) - at)) - wide) / fade)
  }
  get atWall() {
    if (this.pool) return Math.abs(this.z) > 22.9 && this.z * cos(this.heading) > 0
    return !this.forest && (this.edge(this.x, this.z) - hypot(this.x, this.z) < 0.26 || (this.reef && crest - this.z < 0.26))
  }
  // At open sites there is no visible wall at the edge of the scenery.
  // Ease onto a tangent before reaching it. A deliberate turn always wins.
  // In a jungle basin manual swimmers can still stop by a root or the log.
  advance(dt, held, yaw) {
    const drive = held || this.cruise
    const manual = this.turn || this.rudder
    this.guiding = false
    if (manual || !drive || this.returning) {
      this.lane = this.bend = 0
      if (!this.returning) yaw += manual * dt * 1.68
    } else if (this.pool) {
      if (this.cruise) {
        if (this.z > 21.8) this.lane = -1
        else if (this.z < -21.8) this.lane = 1
        else this.lane ||= cos(yaw) >= 0 ? 1 : -1
        const desired = atan2(-this.x * 0.43, this.lane)
        const amount = wrap(desired - yaw)
        this.guiding = Math.abs(amount) > 0.7
        yaw += clamp(amount * 3.1, -1.54, 1.54) * dt
      } else this.lane = 0
    } else if (this.cruise || !this.forest) {
      let gap = this.edge(this.x, this.z) - hypot(this.x, this.z)
      let outward = atan2(this.x, this.z)
      if (this.angelita) {
        const toLog = trunk(this.x, this.z) - 1.16
        if (toLog < gap) {
          gap = toLog
          const nearest = clamp(this.x, logAt.x - 1.37, logAt.x + 1.37)
          outward = atan2(nearest - this.x, logAt.z - this.z)
        }
      }
      let margin = Math.min(3.75, this.limit * 0.48), brisk = 1.08
      if (this.saddle) {
        // Close to the rock before turning, then calmly and along it.
        const { x, z } = this, over = (x, z) => hypot(x, z) - this.edge(x, z), near = clamp((this.limit - this.edge(x, z)) / 2)
        margin = mix(margin, 1.7, near)
        brisk = mix(brisk, .75, near)
        outward = atan2(over(x + .05, z) - over(x - .05, z), over(x, z + .05) - over(x, z - .05))
      }
      // The far side of the reef is a line along the shore, not a circle.
      if (this.reef && crest - this.z < 1.7 && crest - this.z < gap) {
        gap = crest - this.z
        outward = 0
        margin = 1.7
      }
      let bend = 0
      if (gap < margin) {
        const offset = wrap(yaw - outward)
        const angle = Math.max(0, PI / 2 + 0.11 - Math.abs(offset))
        const rate = Math.min(brisk, angle * 2.4) * smooth((margin - gap) / (0.52 * margin))
        this.guiding = rate > 0.02
        bend = (offset < 0 ? -1 : 1) * rate
      }
      // Whoever has stopped by the animals there sets off right at the edge.
      this.bend = this.saddle ? mix(this.bend, bend, 1 - Math.exp(-3.3 * dt)) : bend
      yaw += dt * this.bend
    }
    this.step(dt, drive, yaw)
    return yaw
  }
  get distance() {
    return hypot(this.x - this.homeX, this.z - this.homeZ)
  }
  get nearSteve() {
    return (
      this.angelita &&
      this.logDistance < 3.3 &&
      Math.abs(wrap(atan2(logAt.x - this.x, logAt.z - this.z) - this.gaze)) < 0.96
    )
  }
  get logDistance() {
    return hypot(this.x - logAt.x, this.z - logAt.z)
  }
  // Estimate clearance along the swimmer's back. At a turn the feet need
  // to sink before the long blades sweep around behind the hips.
  trimLimit(angle) {
    if (this.pool) return 1
    const dx = sin(angle),
      dz = cos(angle)
    let limit = 1
    if (this.forest && hypot(this.x, this.z) > this.radius - 3.45) {
      const along = this.x * dx + this.z * dz
      const room = along + Math.sqrt(along * along + (this.radius - 0.28) ** 2 - this.x ** 2 - this.z ** 2)
      limit = Math.min(1, (room - 0.38) * 0.325 + 0.32 * smooth((room - 2.17) / 0.62))
    }
    // Float and windfall are shallow. Slip the blades under them.
    const under = (x, z, width) => {
      const back = clamp((this.x - x) * dx + (this.z - z) * dz, 0, 2.42)
      const gap = hypot(this.x - x - dx * back, this.z - z - dz * back)
      return 1 - 0.26 * smooth((width + 0.35 - gap) / 0.39)
    }
    const radius = hypot(this.x, this.z + 0.49)
    if (radius < 3.65) {
      limit = Math.min(limit, under(0, -0.49, 0.81))
      // The rope continues below the float. Tuck the fins toward the
      // hips when the trailing blade is about to sweep across the line.
      const back = (this.x * dx + (this.z + 0.49) * dz) / Math.max(0.01, radius)
      const side = Math.abs(this.x * dz - (this.z + 0.49) * dx)
      // Give a turning swimmer lateral room for the outside blade.
      const overlap = this.returning ? 1 : smooth((1.18 - side + 0.39 * Math.abs(this.lean)) / 0.46)
      const sweep = smooth((back - 0.14) / 0.66) * overlap
      // The chest pivots back toward the handle during the last part of
      // a return, even after the navigation heading has stopped changing.
      const landing = this.returning
        ? smooth((2.07 - (this.duration - this.elapsed)) / 0.98) * smooth(this.elapsed / 0.57)
        : 0
      const risk = Math.max(sweep, landing) * smooth((3.15 - radius) / 0.58)
      // Envelope of the longer bifin at full stroke, plus clearance.
      const tucked = clamp((radius - 0.805) * 0.325, 0.125, 0.615)
      limit = Math.min(limit, mix(1, tucked, risk))
    }
    if (this.angelita && this.logDistance < 4.5) {
      for (const offset of [-1.26, -0.63, 0, 0.63, 1.26])
        limit = Math.min(limit, under(logAt.x + offset, logAt.z, 0.46))
    }
    return limit
  }
  returnHome() {
    if (this.returning) return
    this.cruise = false
    this.returning = true
    this.rudder = 0
    this.from = {
      x: this.x,
      z: this.z,
      heading: this.heading,
      angle: atan2(this.x, this.z + 0.49),
      radius: hypot(this.x, this.z + 0.49),
      away: this.away,
    }
    // Shortest path around the float. First swim to the tangent point,
    // then follow the collar. Parameterize by metres, not angle.
    const f = this.from
    f.r = hypot(this.homeX, this.homeZ + 0.49)
    let delta = wrap(atan2(this.homeX, this.homeZ + 0.49) - f.angle)
    // The collar is too narrow for two. Where the safety diver waits on the
    // shorter side, come home round the other one.
    const guard = wrap(atan2(guardAt.x, guardAt.z + 0.49) - f.angle)
    if (guard * delta > 0 && Math.abs(guard) < Math.abs(delta)) delta -= 2 * PI * Math.sign(delta)
    const tangent = Math.acos(clamp(f.r / f.radius))
    f.arc = this.pool ? 0 : Math.sign(delta) * Math.max(0, Math.abs(delta) - tangent)
    f.join = f.angle + delta - f.arc
    f.x1 = f.arc ? f.r * sin(f.join) : this.homeX
    f.z1 = f.arc ? f.r * cos(f.join) - 0.49 : this.homeZ
    f.way = detour(f.x, f.z, f.x1, f.z1, this.neighbours)
    f.straight = f.way?.length ?? hypot(f.x1 - f.x, f.z1 - f.z)
    f.length = f.straight + Math.abs(f.arc) * f.r
    f.gaze = this.gaze
    const direction = f.way ? f.way.heading : f.straight > 0.01 ? atan2(f.x1 - f.x, f.z1 - f.z) : f.join + (Math.sign(f.arc) * PI) / 2
    f.pivot = wrap(direction - this.heading)
    f.wait = f.length > 0.25 ? Math.abs(f.pivot) * 0.25 : 0
    f.orbit = wrap(direction - f.gaze) * smooth((f.length - 0.9) / 1.3)
    // A long way back from the shoreline picks up to a brisk finning pace.
    this.duration = f.wait + 1.34 + f.length / (1.5 + .8 * smooth((f.length - 15) / 13))
    this.elapsed = this.turn = 0
  }
  step(dt, swim, yaw) {
    if (dt <= 0) return
    // Start a fresh reach after resting. A brief lift of the button
    // preserves the unfinished pull and its wake.
    if (swim && !this.returning && this.thrust < .02 && this.speed < .03 && this.trim < .025 && this.age > 1.5)
      this.cycle = Math.floor(this.cycle) + .85
    this.age += dt
    this.still = swim || this.returning || Math.abs(wrap(yaw - this.gaze)) > .01 ? 0 : this.still + dt
    const { subject } = this, near = subject && !subject.left ? 1 : 0, pace = subject?.pace ?? 2, eager = near ? 1.2 * pace : pace + .75
    if (subject) {
      if (!this.still) subject.left = true
      subject.shift = Math.min(1, subject.shift + dt / 2.6)
    }
    this.studyRate += dt * clamp(eager * (eager * (near - this.study) - 2 * this.studyRate), -1.5 * pace, 1.5 * pace)
    this.study = clamp(this.study + dt * this.studyRate)
    if (!near && this.study < .002) {
      this.subject = undefined
      this.study = this.studyRate = 0
    }
    const px = this.x,
      pz = this.z,
      lastHeading = this.heading
    if (this.returning) {
      const f = this.from
      this.elapsed += dt
      const u = clamp(this.elapsed / this.duration)
      const travel = this.duration - f.wait - 0.58
      const time = clamp(this.elapsed - f.wait, 0, travel)
      const ramp = Math.min(0.47, travel * 0.36)
      const coast = travel - time
      const at =
        time < ramp
          ? (0.5 * time * time) / ramp
          : coast < ramp
            ? travel - ramp - (0.5 * coast * coast) / ramp
            : time - ramp * 0.5
      const travelled = (f.length * at) / (travel - ramp)
      const straight = f.straight > 0 ? clamp(travelled / f.straight) : 1
      const arc = Math.max(0, travelled - f.straight) / f.r
      const angle = f.join + Math.sign(f.arc) * arc
      this.x = arc && f.arc ? f.r * sin(angle) : f.way?.x(travelled) ?? mix(f.x, f.x1, straight)
      this.z = arc && f.arc ? f.r * cos(angle) - 0.49 : f.way?.z(travelled) ?? mix(f.z, f.z1, straight)
      const reach = this.pool ? Math.min(this.duration, 1.76) : 1.32
      const settle = smooth((this.elapsed - this.duration + reach) / reach)
      this.away = f.away * (1 - settle)
      if (f.wait && this.elapsed < f.wait + 0.2) {
        this.heading = f.heading + f.pivot * smooth(this.elapsed / (f.wait + 0.2))
      } else if (!settle && hypot(this.x - px, this.z - pz) > 0.00001) {
        const requested = atan2(this.x - px, this.z - pz)
        this.heading += clamp(wrap(requested - this.heading), -dt * 3.05, dt * 3.05) * (1 - settle)
      }
      // During an interrupted launch the body is still blending out of
      // the resting pose. Wrapping a partial angle flips both shoulders.
      if (f.away === 1 && !settle) this.heading = wrap(this.heading)
      // Follow the turn, then drift back into the original view of the
      // buoy. Once the orbit is complete, use a single fixed landing arc.
      const follow = smooth(this.elapsed / Math.min(this.duration - 0.88, 0.77 + f.wait))
      this.gaze = wrap(f.gaze + follow * f.orbit)
      if (settle && f.landing == null) f.landing = this.gaze
      if (u === 1) this.done = true
    } else {
      // At a wall the swimmer also has to clear a full fin length before
      // turning across the lane. Ease the hand off the gutter first.
      this.away = smooth(this.age / (this.pool ? 1.68 : 1.1))
      const pan = dt * 4.2 * this.away ** 2
      this.gaze = wrap(this.gaze + clamp(wrap(yaw - this.gaze) * (1 - Math.exp(-dt * 16)), -pan, pan))
      this.heading = wrap(
        this.heading + clamp(wrap(this.gaze - this.heading) * (1 - Math.exp(-dt * 5)), -dt * 3.5, dt * 3.5),
      )
      this.thrust = mix(this.thrust, swim ? 1 : 0, 1 - Math.exp(-dt * (swim ? 2.9 : 1.85)))
      const stroke = 2 * PI * this.cycle
      // Build speed as the high elbows press back, then carry the
      // momentum through a longer, quieter reach at the same mean pace.
      const load = stroke + .68
      const step = this.away * this.thrust * dt * (1.24 - .153 * cos(load) + .047 * cos(2 * load))
      this.x += step * sin(this.heading)
      this.z += step * cos(this.heading)
      if (this.pool) {
        this.x = clamp(this.x, -0.64, 0.64)
        this.z = clamp(this.z, -23.1, 23.1)
      } else {
        const avoid = (x, z, r) => {
          const dx = this.x - x,
            dz = this.z - z,
            len = hypot(dx, dz)
          if (len < r && len > 0) {
            // A head-on approach otherwise pins the swimmer to the
            // collar with the active hand inside it. Slip around one side.
            const crossing = (dx * (pz - z) - dz * (px - x)) / len
            const slide = Math.max(0, step * 0.48 - Math.abs(crossing)) * (crossing < 0 ? -1 : 1)
            const angle = atan2(dx, dz) + slide / r
            this.x = x + sin(angle) * r
            this.z = z + cos(angle) * r
          }
        }
        avoid(guardAt.x, guardAt.z, 0.81)
        if (this.neighbours) avoid(this.neighbours.x, this.neighbours.z, this.neighbours.r)
        // Leave room for the outside hand at full reach when circling
        // the buoy. Increase clearance gradually as the swimmer leaves.
        avoid(0, -0.49, (this.compact ? 1.03 : 1.25) + 0.18 * this.away * this.trim)
        // Decelerate only the component into the bank. The swimmer can
        // follow the edge or turn back out with the same steering controls.
        if (this.forest || this.saddle) {
          const ease = (gap, nx, nz) => {
            const dx = this.x - px,
              dz = this.z - pz
            const out = Math.max(0, dx * nx + dz * nz)
            const brake = 1 - clamp(gap / 0.59)
            // Settle when facing the bank. Preserve sideways motion if
            // the swimmer deliberately turns to follow its contour.
            const settle = smooth((out / Math.max(0.000001, hypot(dx, dz)) - 0.77) / 0.17)
            this.x -= brake * mix(out * nx, dx, settle)
            this.z -= brake * mix(out * nz, dz, settle)
          }
          if (this.angelita) {
            const r = trunk(px, pz)
            const ax = clamp(px, logAt.x - 1.37, logAt.x + 1.37)
            ease(r - 1.16, (ax - px) / r, (logAt.z - pz) / r)
          }
          const r = Math.max(0.01, hypot(px, pz))
          ease(this.edge(px, pz) - r, px / r, pz / r)
        }
        const ratio = Math.min(1, this.edge(this.x, this.z) / Math.max(0.01, hypot(this.x, this.z)))
        this.x *= ratio
        this.z *= ratio
        if (this.reef) this.z = Math.min(this.z, crest)
      }
    }
    // A blocked swimmer stops stroking. The legs float up a little after
    // the catch and sink back more slowly than forward speed dies away.
    const travelled = hypot(this.x - px, this.z - pz)
    this.metres += travelled
    this.pace = mix(this.pace, travelled / dt, 1 - Math.exp(-dt * 4.2))
    const moving = clamp(travelled / (dt * 1.1))
    this.speed = mix(this.speed, moving, 1 - Math.exp(-dt * 7.4))
    const turnRate = wrap(this.heading - lastHeading) / dt
    const limit = Math.min(this.trimLimit(this.heading), this.trimLimit(this.heading + turnRate * 0.18))
    this.clearance = mix(this.clearance ?? 1, limit, 1 - Math.exp(-dt * (limit < this.clearance ? 10 : 3)))
    const desired = Math.min(limit, Math.sqrt(this.speed) * smooth(this.speed / 0.084))
    const response = limit < this.trim ? 9 : desired > this.trim ? 4.2 : 2.35
    const nextTrim = mix(this.trim, desired, 1 - Math.exp(-dt * response))
    let rate = (nextTrim - this.trim) / dt
    if (!this.pool && hypot(this.x, this.z + 0.49) < 3.65) {
      // Roll into the tuck and ease out of it, even on a hard reversal.
      const change = (rate < 0 ? 19 : 17) * dt
      rate = clamp(clamp(rate, -2.48, 2.1), this.trimRate - change, this.trimRate + change)
      this.trim = clamp(this.trim + rate * dt)
    } else this.trim = nextTrim
    this.trimRate = rate
    this.lean = mix(this.lean, clamp(turnRate, -1, 1), 1 - Math.exp(-dt * 5))
    if (this.angelita) {
      // Follow Steve with the head as the body comes to rest. Keep the
      // swimming direction independent, and let a deliberate turn lead.
      const bearing = wrap(atan2(logAt.x + 0.36 - this.x, logAt.z - 0.027 - this.z) - this.gaze)
      const attention = this.returning
        ? 0
        : smooth((2.65 - this.logDistance) / 1.05) *
          smooth((cos(bearing) + 0.1) / 0.5) *
          (1 - 0.68 * Math.abs(this.lean))
      this.glance = mix(this.glance, clamp(bearing * 0.82, -0.78, 0.85) * attention, 1 - Math.exp(-dt * 4.5))
    }
    if (this.done) this.speed = this.trim = 0
    const previous = this.cycle
    this.cycle += dt * (0.24 + 0.31 * this.speed)
    // Both releases happen during the pull. The outstretched glide
    // leaves the ripples behind, without a second splash at full reach.
    if (Math.floor(previous - .31) !== Math.floor(this.cycle - .31)) shedWater(this, true)
    if (Math.floor(previous - .45) !== Math.floor(this.cycle - .45)) shedWater(this, false)
  }
}

export function driftPose(world, pose, root, t, swell) {
  const s = world.dive.drift
  const k = s.away,
    drive = s.speed * k
  pose.drift = k
  pose.duck = null
  pose.glance = mix(pose.glance, s.glance * 0.72, k)
  pose.power = drive * 0.66
  pose.flow = drive
  pose.cycle = s.cycle
  pose.trim = s.trim * k
  pose.bank = s.lean * k
  // Pitch the body independently of propulsion. Near an obstacle the
  // feet dip below it while the neck keeps the mask directed downwards.
  const prone = pose.snorkel || 0
  const dip = .76 * (1 - (s.clearance ?? 1)) * k * prone
  // Settle the blades below the hips before circling the line. The chest
  // already contributes part of this angle during the turn.
  const tuck = !prone || s.pool ? 0 : 1.40 * smooth((3.55 - hypot(s.x, s.z + .49)) / 2.35) * smooth((k - .08) / .60)
  pose.finTuck = Math.max(0, tuck * prone - dip)
  const pitch = mix(-.07 + pose.trim * 1.535, 1.456, prone) - dip
  pose.tuckHead = dip
  // Track travel at the neck. If we move the belt along that path instead,
  // the head slides backward half a metre as the legs settle on a stop.
  const trail = 0.646 * sin(1.55 * mix(pose.trim, 1, prone) - dip)
  root.position.x = mix(root.position.x, s.x - trail * sin(s.heading), k)
  root.position.z = mix(root.position.z, s.z - trail * cos(s.heading), k)
  root.position.y = mix(root.position.y, -0.493 + 0.014 * sin(t * 2.25) + 0.026 * pose.breath + swell, k)
  root.rotation.order = 'YXZ'
  // Square the chest to the float before reaching for the grip. Otherwise
  // the wrist has to cross the whole body as the final turn unwinds.
  const facing = s.returning && s.from.away ? k * mix(0.12, 1, k / s.from.away) : k
  const yaw = mix(root.rotation.y, s.heading, facing)
  if (prone && !s.pool && k > 0 && k < 1) {
    // Blend the neck positions first, then rotate the torso about the
    // neck. Interpolating the two hip positions instead sweeps the head
    // inside the tube halfway through a face-down return.
    const pivot = .57 * prone
    root.position.x += pivot * (mix(sin(root.rotation.y), sin(s.heading), k) - sin(yaw))
    root.position.z += pivot * (mix(cos(root.rotation.y), cos(s.heading), k) - cos(yaw))
  }
  root.rotation.set(
    pitch,
    yaw,
    0.024 * sin(0.76 * t) + 0.022 * drive * sin(s.cycle * 2 * PI),
  )
}
// A head-up swimmer floats relative to the mouth, not to the belt.
// Solve after the spine, so a thrust or a pause cannot dunk the face.
export function floatHead(body, pose, swell) {
  const head = body.suit.bones.Head
  const mouth = head.point(head.start.clone().set(0, 0.648, 0.11)).applyQuaternion(body.root.quaternion)
  // The chin rises with the insweep, then settles during the reach.
  // Keep clearance while the elbows are folded close to the chest.
  const beat = pose.cycle * 2 * PI
  const rise = pose.flow * pose.trim * (.044 - .029 * cos(beat - .02))
  const raised = .135 - .059 * pose.trim + .017 * pose.breath - .016 * pose.flow * cos(beat) + rise
  const air = mix(raised, -.076 + .009 * pose.breath, pose.snorkel || 0)
  body.root.position.y = mix(body.root.position.y, swell + air - mouth.y, smooth(pose.drift / 0.5))
}
// The lionfish or the moray that somebody who rests here would look at, and
// a place for the lens nearer to it. That lies on the line it already sees
// the animal along, or to one side if a coral or a ledge is in the way. It
// gets there from above, through open water.
function lookCloser({ camera, dive: { drift: s }, residents }, last?: Sight): Subject | undefined {
  const eye = camera.position, look = camera.getWorldDirection(eye.clone()), to = eye.clone(), all: Sight[] = residents?.sights ?? []
  let best: Subject | undefined, least = Infinity
  for (const o of all) {
    if (!o.room || !o.length || o === last) continue
    const far = to.copy(o.pos).sub(eye).length(), aside = to.angleTo(look), across = hypot(o.pos.x - s.x, o.pos.z - s.z)
    // The one on the card before any other, then one not met yet.
    const card = o === s.spotted, price = across + 3 * aside - (card ? 5 : s.sightings?.has(o.key) ? 0 : 1)
    if (across > (card ? 4.5 : 3.5) || far > (card ? 7.6 : 6.6) || aside > (card ? .95 : .62)) continue
    for (const turn of [0, .4, -.4, .8, -.8]) {
      const back = to.clone().multiplyScalar(-1 / far).applyAxisAngle(camera.up, turn)
      for (let near = 1.15 + 1.4 * o.length; near < far - .5; near += .3) {
        const stand = o.pos.clone().addScaledVector(back, near)
        if (!o.clear!(stand) || !open(all, o, eye, stand)) continue
        // Rather a step aside than a coral right in front.
        const cost = price + 1.5 * Math.abs(turn) + 3 * (.8 - o.room(stand)) + 3 * Math.max(0, .5 - o.room(o.pos.clone().addScaledVector(back, .5 * near)))
        if (cost > least) break
        least = cost
        best = { sight: o, stand, pace: Math.min(1.9, 4 / stand.distanceTo(eye)), since: s.age, left: false, shift: 1, at: 0, lift: 0, rising: 0, gaze: s.gaze }
        break
      }
    }
  }
  return best
}
// Clear of the rock all the way, and of the animals next door.
const open = (all: Sight[], o: Sight, from: Vector3, to: Vector3) => [1, .85, .7, .5, .3].every(u => {
  const at = glide(from.clone(), to, u)
  return o.room!(at) > .47 && all.every(next => next === o || !next.room || next.pos.distanceTo(at) > .8)
})
// Off over the reef first and then down to the animal, and the same way back.
function glide(at: Vector3, to: Vector3, u: number) {
  const { y } = at
  at.lerp(to, u).y = mix(y, to.y, y > to.y ? u ** 1.8 : u)
  return at
}
// Where the lens is bound for, on its way from one animal to the next.
function bound({ sight, stand, shift, from }: Subject) {
  const back = 1 - smooth(shift), pos = sight.pos.clone(), at = stand.clone()
  return from ? { pos: pos.lerp(from.pos, back), stand: at.lerp(from.stand, back) } : { pos, stand: at }
}
// Whoever stops beside a lionfish or a moray has come to look at it. The lens
// glides down to the animal, and back with the next stroke or turn.
function goClose(world, dip: number) {
  const { camera: cam, dive: { drift: s }, pitch } = world, { subject } = s, named = s.spotted
  if (dip < 1) {
    s.still = 0
    if (subject) subject.left = true
  } else if (s.still > .5 && s.pace < .45 && s.age > s.asked && (!subject || subject.left || s.age - subject.since > 6)) {
    s.asked = s.age + .5
    const next = lookCloser(world, subject?.left === false ? subject.sight : undefined)
    if (!subject) s.subject = next
    // Somebody who only drifted a little stays with the same one. After a
    // short swim, or when that has been seen, the lens slides across to the
    // one next door.
    else if (next?.sight === subject.sight) subject.left = false
    else if (next && (subject.left ? s.study < .35 : next.sight === named || !s.sightings?.has(next.sight.key))) {
      const from = bound(subject)
      if (open(world.residents.sights, next.sight, from.stand, next.stand)) s.subject = { ...next, shift: 0, look: subject.look, at: subject.at, lift: subject.lift, rising: subject.rising, from }
    }
  }
  const o: Subject | undefined = s.subject, closer = o ? s.study * (1 - smooth(Math.abs(world.framing?.orbit || 0) / .5)) : 0
  if (!o || !closer) return
  const { pos, stand } = bound(o), before = cam.quaternion.clone(), home = cam.position.clone(), since = clamp(world.time - o.at, 0, .1)
  // The way back leads across whatever the swimmer has passed meanwhile. The
  // lens rises over it in good time, for the water is always open above.
  const rise = (u: number) => {
    const at = glide(home.clone(), stand, clamp(u)), { y } = at
    for (let had = 0; at.y < home.y; at.y += .1) {
      const gap = o.sight.room!(at)
      if (gap >= .55) return Math.max(0, at.y - y - .1 * clamp((gap - .55) / Math.max(.001, gap - had)))
      had = gap
    }
    return Math.max(0, home.y - y)
  }
  const dt = Math.min(since, .06), high = Math.max(...[0, .25, .5, .75].map(ahead => rise(closer + ahead * s.studyRate)))
  o.rising += 5.5 * dt * (5.5 * (high - o.lift) - 2 * o.rising)
  o.lift += dt * o.rising
  glide(cam.position, stand, closer).y += o.lift * Math.min(1, 8 * closer)
  // On its way it curves round the swimmer, from the fins to the hands that
  // hang below the chest.
  const { x, z } = cam.position, sh = sin(s.heading), ch = cos(s.heading), along = clamp((x - s.x) * sh + (z - s.z) * ch, -2.1, .3)
  const body = home.clone().set(s.x + sh * along, -.16 - .26 * smooth((along + .7) / .6), s.z + ch * along)
  const aside = cam.position.clone().sub(body), gap = aside.length()
  if (gap < .85) cam.position.addScaledVector(aside.divideScalar(Math.max(.05, gap)), .36 * (.85 - gap) ** 2 * Math.min(1, 8 * closer))
  cam.fov = mix(cam.fov, (cam.aspect < .75 ? 58 : 46) * clamp(world.distance, .7, 1.28), closer)
  cam.updateProjectionMatrix()
  // The controls cover the foot of the picture. On the way back the lens may
  // pass right over the animal, so it turns with the swimmer instead.
  cam.lookAt(pos.x, pos.y - (.12 + .5 * pitch) * Math.tan(cam.fov * PI / 360) * cam.position.distanceTo(pos), pos.z)
  o.look ??= cam.quaternion.clone()
  if (o.left) o.look.premultiply(before.clone().setFromAxisAngle(cam.up, wrap(s.gaze - o.gaze)))
  else o.look.rotateTowards(cam.quaternion, Math.min(.6 * since, o.look.angleTo(cam.quaternion) * (1 - Math.exp(-5 * since))))
  o.at = world.time
  o.gaze = s.gaze
  cam.quaternion.copy(before).slerp(o.look, closer)
}
export function driftCamera(world, prone = 0) {
  const { camera: cam, dive: d, player, pitch } = world
  const s = d.drift,
    home = player.root.position,
    k = s.away
  const launch = s.launch
  const retain = !launch ? 0 : s.returning ? (s.from.away < 1 ? 1 - smooth(s.elapsed / s.duration) : 0) : 1
  if (s.eyes) {
    // The lens rides the actual mask. Let the swimmer look slightly into
    // turns while keeping the horizon stable through the arm sweep.
    const yaw = s.gaze + sin(s.heading - s.gaze) * 0.14 + s.glance
    // Interpolate toward a fixed orientation. Steering a moving target
    // across the opposite meridian would reverse the shortest arc.
    const basis = s.from?.away === 1 ? (s.from.landing ?? s.gaze) : 0
    // Right above an animal that lives there the swimmer looks further down.
    let below = 0
    for (const { home: den, length } of world.residents?.sights ?? [])
      if (length) below = Math.max(below, smooth((2.4 - hypot(den.x - s.x, den.z - s.z)) / 1.6) * smooth((7.5 + den.y) / 2.5))
    const tilt = clamp(-.146 + pitch * .83 - (.92 + .30 * below) * prone, -1.12 - .32 * prone, .75)
    const before = cam.quaternion.clone()
    cam.position.copy(player.head.localToWorld(home.clone().set(0, 0.096, 0.155)))
    cam.up.set(0, 1, 0)
    cam.lookAt(
      cam.position.x + sin(basis) * cos(tilt),
      cam.position.y + sin(tilt),
      cam.position.z + cos(basis) * cos(tilt),
    )
    if (s.returning && s.from.away < 1 && s.lastLook) {
      // A return during the release starts at the last rendered pose.
      // Reversing the two concurrent camera rotations can cross opposite
      // hemispheres and turn a 1° change into a half-turn.
      cam.quaternion.copy(s.lastLook).slerp(before, smooth(s.elapsed / s.duration))
    } else {
      cam.quaternion.slerp(retain && s.view === 2 ? launch.rotation : before, 1 - k)
      cam.rotateOnWorldAxis(cam.up, wrap(yaw - basis) * k)
      if (!s.returning && k < 1) s.lastLook = (s.lastLook ?? before).copy(cam.quaternion)
    }
    cam.fov = mix(65, cam.aspect < 0.78 ? 86 : 72, k)
    cam.updateProjectionMatrix()
    return
  }
  const anchor = home.clone().lerp(home.clone().set(s.x, home.y, s.z), k)
  // Interpolate the radius and orbit angle separately. A straight blend
  // from in front to behind can pass straight through the swimmer.
  const dx0 = home.x - cam.position.x,
    dz0 = home.z - cam.position.z
  let start = wrap(atan2(dx0, dz0) + PI) - PI
  if (retain) {
    // Pick the return arc once. A perfectly reversed pool camera is on
    // the branch cut, where even roundoff can alternate between ±π.
    if (s.returning) s.from.orbitStart ??= launch.angle + wrap(start - launch.angle)
    const ref = s.from?.orbitStart ?? launch.angle
    start = mix(launch.angle, ref + wrap(start - ref), 1 - retain)
  }
  const landing = s.from?.landing
  const end = landing != null && s.from.away === 1 ? wrap(landing + PI) - PI : s.gaze
  const a = mix(start, end, k) + (world.framing?.orbit || 0),
    dx = sin(a),
    dz = cos(a)
  const toLog = atan2(logAt.x - s.x, logAt.z - s.z)
  const close = s.angelita
    ? (1 - smooth((hypot(s.x - logAt.x, s.z - logAt.z) - 1.14) / 3.6)) *
      smooth((cos(a - toLog) - 0.22) / 0.36)
    : 0
  const approach = s.forest ? 1 - smooth((s.bankDistance - 1.3) / 3.7) : 0
  const shift = (logAt.x + 0.34 - anchor.x) * dz - (logAt.z - anchor.z) * dx
  const widen = smooth((0.89 - cam.aspect) / 0.32) * smooth((shift - 0.41) / 1.13) * close
  // On tall phones an oblique approach puts the snout and the swimmer
  // at opposite edges. Back off before the snout leaves the frame.
  const oblique = widen * smooth((shift - 1.19) / .44)
  const reach =
    (Math.min(2.68, (2.34 - 0.89 * close - 0.38 * approach) * Math.max(1, 0.68 / cam.aspect)) +
      widen * 1.73 + oblique * .76) *
    clamp(world.distance, 0.7, 1.28)
  // The distance to the rim collapses quickly at a grazing angle. Pull
  // the camera in before the tangent, keeping the ray hit as a hard limit.
  const back = anchor.x * dx + anchor.z * dz
  let room = 100
  if (s.forest) {
    const rim = s.radius - .81
    const distance = hypot(anchor.x, anchor.z)
    const hit = back + Math.sqrt(Math.max(0, back * back + rim * rim - distance * distance))
    const outward = back / Math.max(1, distance)
    const clearance = rim - distance
    const early = clearance + 3.2 * smooth((outward + .53) / 1.21)
    room = Math.min(hit, early + 3 * smooth((clearance - .6) / 1.25))
  }
  const tight = 1 - smooth((room - reach + 0.49) / 0.99)
  // At the rim there can be only 34 cm behind the swimmer. Bring the
  // camera down over the shoulder so a turn reveals the buoy ahead.
  const shoulder = tight * (1 - smooth((room - .4) / 1.36))
  const radius = retain ? mix(hypot(dx0, dz0), launch.radius, retain) : hypot(dx0, dz0)
  const r = mix(radius, Math.min(reach + 0.26 * s.trim, room) - 0.105 * tight * (1 - tight), k)
  // Rise over one shoulder as the swimmer goes horizontal. Keep the
  // near arm and its wake visible, then settle back to eye level at rest.
  const travel = s.trim * (1 - tight) * (1 - close) * (1 - approach)
  const offset = k * (d.pool ? 0.12 : (0.21 + 0.35 * close + 0.11 * approach) * (1 - tight) + .108 * travel)
  // Off a shallow reef the lens follows the mask under water, where the
  // swimmer glides over the corals. Seen from one side, so that the blades
  // do not hide what lies ahead.
  // The safety diver's legs hang down beside the float. Follow more closely
  // until they are out of the way, and come up in good time before the grip.
  const guard = world.safety?.root.visible ? world.safety.root.position : undefined
  const tall = cam.aspect < .75, turned = tall ? .37 : .56
  let dip = s.overReef ? prone * k : 0, boom = r
  if (dip && s.returning) dip *= 1 - smooth(s.elapsed / 1.4) * (1 - smooth((hypot(anchor.x, anchor.z + .49) - 2) / 2.5))
  if (dip && guard) {
    const bx = -sin(a - turned), bz = -cos(a - turned), gx = guard.x - anchor.x, gz = guard.z - anchor.z
    const behind = gx * bx + gz * bz, miss = Math.abs(gx * bz - gz * bx)
    const crossing = (1 - smooth((miss - .75) / 1.05)) * smooth(behind / 1.2)
    boom -= dip * crossing * Math.max(0, r - Math.max(1, behind - .85))
    dip *= smooth((hypot(behind - boom, miss) - .35) / .35)
  }
  const beside = a - turned * dip
  let x = anchor.x - boom * sin(beside) + dz * offset,
    z = anchor.z - boom * cos(beside) - dx * offset
  // Nor does the lens float over the shoulders of the Saddle, when the
  // swimmer turns back in front of them.
  if (dip && s.saddle) {
    const from = hypot(x, z), most = s.edge(x, z) + .40 + 3 * (1 - Math.max(...shoulders.map(([at]) => s.beside(x, z, at, .5, .5))))
    const free = clamp(.5 + (most - from) / 1.4), held = mix(1, (mix(most, from, free) - .7 * free * (1 - free)) / Math.max(.01, from), dip)
    x *= held
    z *= held
  }
  const y = mix(
    clamp(0.66 + 0.24 * close + .39 * travel + .36 * prone + pitch * 0.78 + 0.022 * sin(world.time * 1.55), 0.24, 1.48),
    0.99 - .44 * shoulder + 0.19 * pitch,
    tight,
  )
  const aim = cam
    .getWorldDirection(home.clone())
    .multiplyScalar(cam.position.distanceTo(home))
    .add(cam.position)
  if (retain) {
    aim.lerp(launch.aim.clone().add(home), retain)
    cam.position.y = mix(cam.position.y, launch.y, retain)
    cam.fov = mix(cam.fov, launch.fov, retain)
  }
  // Near a lionfish or a moray it looks past the swimmer at the animal. They
  // pull gently, so that passing by never swings the view. Any resident that
  // lies deeper gets a closer look from right above.
  const drawn = home.clone().set(0, 0, 0)
  let pull = 0, near = 0, stoop = 0
  if (dip) for (const { key, home: den, length } of world.residents?.sights ?? []) {
    if (!length) continue
    const along = (den.x - anchor.x) * dx + (den.z - anchor.z) * dz, far = hypot(den.x - anchor.x, den.z - anchor.z)
    const over = smooth((3 - far) / 1.7), deep = over * smooth((-2 - den.y) / 1.5) * smooth((7.5 + den.y) / 2.5)
    const w = ((key === 'lionfish' || key === 'moray' ? .9 : 0) + 3.2 * deep) * dip * smooth((6 - far) / 3.6) * smooth((1 + along / Math.max(far, 1.7)) / 1.9) * smooth((7.5 + den.y) / 2.5)
    drawn.addScaledVector(den, w)
    pull += w
    if (w) near = Math.max(near, over)
    stoop = Math.max(stoop, deep)
  }
  // It stays above the crest and the heads of coral on it.
  const under = clamp(s.reef ? mix(-.60, -.40, smooth((z - 4.6) / 1.6)) + .3 * pitch : -.46 + .5 * pitch, s.reef ? -.95 : -1.8, -.36)
  cam.position.set(
    d.pool ? mix(x, clamp(x, -2.48, 2.48), k) : x,
    mix(cam.position.y, mix(y, under, dip), k),
    d.pool ? mix(z, clamp(z, -24.69, 24.69), k) : z,
  )
  if (guard) {
    // Above the water it passes over the hood.
    const near = 1 - smooth((hypot(cam.position.x - guard.x, cam.position.z - guard.z) - .45) / .85)
    cam.position.y += (1 - dip) * near * Math.max(0, guard.y + 1.36 - cam.position.y)
  }
  cam.fov = mix(cam.fov, mix(mix(cam.aspect < 0.75 ? 59 : 48, 72, shoulder), tall ? 76 - 8 * stoop : s.reef ? 62 : 72 - 15 * stoop, dip), k)
  // When the Saddle pushes the boom in, widen the view without moving
  // the lens back into the cliff.
  const gap = dip ? hypot(anchor.x - cam.position.x, anchor.z - cam.position.z) : 0
  if (dip && s.saddle) cam.fov += 24 * dip * smooth((boom - gap) / 1.5)
  cam.updateProjectionMatrix()

  const lead = mix(mix(0.83 + 0.38 * close, 0.49, tight) + .21 * shoulder - .84 * prone, 2.3, dip)
  const frameLog = close * (clamp(shift, -1.2, 0.35) * 0.83 - 0.28) + 0.43 * widen + .18 * oblique
  const side = ((.26 * (1 - .86 * prone) + frameLog) * (1 - tight) - (d.pool ? 0 : .308 * travel)) * (1 - dip)
  // Raise the gaze as the shore draws near, so the bluff and the palms fit.
  // In a jungle basin the lip stands over the swimmer. Look up at it on the
  // way in, and level out again beside the log or with the bank behind.
  const facing = smooth((back / Math.max(1, hypot(anchor.x, anchor.z)) - .1) / .7)
  const ahead = s.coast ? .29 * smooth((-s.z - 7) / 17) * smooth((-dz - .25) / .5) * (1 - prone) :
    s.forest ? (.24 * mix(1, facing, approach) + .36 * smooth((9 - s.bankDistance) / 7) * facing) *
      (1 - close) * (1 - tight) * (1 - prone) : 0
  // Over a reef the lens tips far enough for the corals to stand clear of
  // the controls. They cover a quarter of the picture on a phone.
  const goal = home
    .clone()
    .set(
      anchor.x + dx * lead + dz * side,
      mix(0.079 + ahead + 0.012 * close, s.reef ? tall ? -1.62 : -1.22 : tall ? -3 : -2.7, dip),
      anchor.z + dz * lead - dx * side,
    )
  if (dip) {
    goal.add(drawn).multiplyScalar(1 / (1 + pull))
    const eye = cam.position, half = cam.fov * PI / 360
    const distance = hypot(goal.x - eye.x, goal.z - eye.z)
    let edge = half + .02, rise = anchor.y - eye.y, along = gap
    if (s.saddle) {
      // Looking down into the Blue Hole can put the mask above the frame.
      // Limit the angle away from the neck, easing into the turn as the
      // lens comes in from the side. A portrait screen has less room.
      const across = atan2(anchor.x - eye.x, anchor.z - eye.z)
      const heading = atan2(goal.x - eye.x, goal.z - eye.z)
      const height = Math.tan(half), room = Math.atan(.64 * height * cam.aspect)
      const turn = room * Math.tanh(wrap(heading - across) / room)
      goal.x = mix(goal.x, eye.x + distance * sin(across + turn), dip)
      goal.z = mix(goal.z, eye.z + distance * cos(across + turn), dip)
      // Keep the hood in the upper quarter without following each bob
      // of the head or the lift of the lens over the safety diver.
      rise = .04 - under
      along = gap * cos(turn)
      edge = Math.atan(.55 * height)
    }
    // Give a resident just below the swimmer more of the picture.
    const steep = Math.tan(edge + .30 * near + .13 * stoop - atan2(rise, along))
    goal.y = mix(goal.y, Math.max(goal.y, eye.y - steep * distance), dip)
  }
  goal.y -= pitch * (0.47 - 0.33 * tight)
  cam.lookAt(aim.lerp(goal, k))
  goClose(world, dip)
}
