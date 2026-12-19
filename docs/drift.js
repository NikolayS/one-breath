// Surface excursions deliberately don't advance the competition clock, film,
// reserve or records. X/Z are in metres in the same space as the float.
import { clamp, smooth, mix } from './engine.js'
const { atan2, sin, cos, hypot, PI } = Math
const wrap = (x) => atan2(sin(x), cos(x))
export const logAt = { x: 1.19, z: 7.8 }
// Open jungle basins have a fixed waterline shared by navigation and scenery.
export const forestSites = [2, 35, 36, 37]
export const bankRadius = 9.45
// Signed clearance from the fallen trunk, including its submerged ends.
const trunk = (x, z) => hypot(Math.max(0, Math.abs(x - logAt.x) - 1.37), z - logAt.z)
export class SurfaceSwim {
  constructor(d) {
    this.pool = d.pool
    this.angelita = d.site.id === 2
    this.forest = forestSites.includes(d.site.id)
    this.homeX = this.x = this.pool ? 0 : 1.19
    this.homeZ = this.z = this.pool ? (d.sta ? 0 : -23.1) : -1.01
    this.limit = this.forest ? bankRadius - 1.15 : d.site.indoor ? 5.7 : d.site.water === 'cenote' ? 8.2 : 15
    this.age = this.heading = this.gaze = this.speed = this.cycle = this.turn = this.away = 0
    this.thrust = this.trim = this.lean = 0
  }
  get bankDistance() {
    return bankRadius - hypot(this.x, this.z)
  }
  get atBank() {
    return this.forest && this.bankDistance < 1.38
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
  returnHome() {
    if (this.returning) return
    this.returning = true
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
    const delta = wrap(atan2(this.homeX, this.homeZ + 0.49) - f.angle)
    const tangent = Math.acos(clamp(f.r / f.radius))
    f.arc = this.pool ? 0 : Math.sign(delta) * Math.max(0, Math.abs(delta) - tangent)
    f.join = f.angle + delta - f.arc
    f.x1 = f.arc ? f.r * sin(f.join) : this.homeX
    f.z1 = f.arc ? f.r * cos(f.join) - 0.49 : this.homeZ
    f.straight = hypot(f.x1 - f.x, f.z1 - f.z)
    f.length = f.straight + Math.abs(f.arc) * f.r
    f.gaze = this.gaze
    const direction = f.straight > 0.01 ? atan2(f.x1 - f.x, f.z1 - f.z) : f.join + (Math.sign(f.arc) * PI) / 2
    f.pivot = wrap(direction - this.heading)
    f.wait = f.length > 0.25 ? Math.abs(f.pivot) * 0.25 : 0
    f.orbit = wrap(direction - f.gaze) * smooth((f.length - 0.9) / 1.3)
    this.duration = f.wait + 1.34 + f.length / 1.5
    this.elapsed = this.turn = 0
  }
  step(dt, swim, yaw) {
    if (dt <= 0) return
    this.age += dt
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
      this.x = arc && f.arc ? f.r * sin(angle) : mix(f.x, f.x1, straight)
      this.z = arc && f.arc ? f.r * cos(angle) - 0.49 : mix(f.z, f.z1, straight)
      const settle = smooth((this.elapsed - this.duration + 1.32) / 1.32)
      this.away = f.away * (1 - settle)
      if (f.wait && this.elapsed < f.wait + 0.2) {
        this.heading = f.heading + f.pivot * smooth(this.elapsed / (f.wait + 0.2))
      } else if (!settle && hypot(this.x - px, this.z - pz) > 0.00001) {
        const requested = atan2(this.x - px, this.z - pz)
        this.heading += clamp(wrap(requested - this.heading), -dt * 3.05, dt * 3.05) * (1 - settle)
      }
      this.heading = wrap(this.heading)
      // Follow the turn, then drift back into the original view of the
      // buoy. Once the orbit is complete, use a single fixed landing arc.
      const follow = smooth(this.elapsed / Math.min(this.duration - 0.88, 0.77 + f.wait))
      this.gaze = wrap(f.gaze + follow * f.orbit)
      if (settle && f.landing == null) f.landing = this.gaze
      if (u === 1) this.done = true
    } else {
      this.away = smooth(this.age / 1.1)
      const pan = dt * 4.2 * this.away ** 2
      this.gaze = wrap(this.gaze + clamp(wrap(yaw - this.gaze) * (1 - Math.exp(-dt * 16)), -pan, pan))
      this.heading = wrap(
        this.heading + clamp(wrap(this.gaze - this.heading) * (1 - Math.exp(-dt * 5)), -dt * 3.5, dt * 3.5),
      )
      this.thrust = mix(this.thrust, swim ? 1 : 0, 1 - Math.exp(-dt * (swim ? 2.9 : 1.85)))
      const stroke = 2 * PI * this.cycle
      const step = this.away * this.thrust * dt * (1.24 - 0.125 * cos(stroke) + 0.047 * sin(2 * stroke))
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
        avoid(0, -0.49, 1.25)
        avoid(-0.92, -0.97, 0.81)
        // Decelerate only the component into the bank. The swimmer can
        // follow the edge or turn back out with the same steering controls.
        if (this.forest) {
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
          ease(this.limit - r, px / r, pz / r)
        }
        const ratio = Math.min(1, this.limit / Math.max(0.01, hypot(this.x, this.z)))
        this.x *= ratio
        this.z *= ratio
      }
    }
    // A blocked swimmer stops stroking. The legs float up a little after
    // the catch and sink back more slowly than forward speed dies away.
    const moving = clamp(hypot(this.x - px, this.z - pz) / (dt * 1.1))
    this.speed = mix(this.speed, moving, 1 - Math.exp(-dt * 7.4))
    this.trim = mix(
      this.trim,
      Math.sqrt(this.speed) * smooth(this.speed / 0.084),
      1 - Math.exp(-dt * (moving > this.trim ? 4.2 : 2.35)),
    )
    this.lean = mix(this.lean, clamp(wrap(this.heading - lastHeading) / dt, -1, 1), 1 - Math.exp(-dt * 5))
    if (this.done) this.speed = this.trim = 0
    this.cycle += dt * (0.24 + 0.31 * this.speed)
  }
}

export function driftPose(world, pose, root, t, swell) {
  const s = world.dive.drift
  const k = s.away,
    drive = s.speed * k
  pose.drift = k
  pose.duck = null
  pose.glance *= 1 - k
  pose.power = drive * 0.66
  pose.flow = drive
  pose.cycle = s.cycle
  pose.trim = s.trim * k
  pose.bank = s.lean * k
  const pitch = -0.07 + pose.trim * 1.535
  // Track travel at the neck. If we move the belt along that path instead,
  // the head slides backward half a metre as the legs settle on a stop.
  const trail = 0.646 * sin(1.55 * pose.trim)
  root.position.x = mix(root.position.x, s.x - trail * sin(s.heading), k)
  root.position.z = mix(root.position.z, s.z - trail * cos(s.heading), k)
  root.position.y = mix(root.position.y, -0.493 + 0.014 * sin(t * 2.25) + 0.026 * pose.breath + swell, k)
  root.rotation.order = 'YXZ'
  root.rotation.set(
    pitch,
    mix(root.rotation.y, s.heading, k),
    0.024 * sin(0.76 * t) + 0.022 * drive * sin(s.cycle * 2 * PI),
  )
}
// A head-up swimmer floats relative to the mouth, not to the belt.
// Solve after the spine, so a thrust or a pause cannot dunk the face.
export function floatHead(body, pose, swell) {
  const head = body.suit.bones.Head
  const mouth = head.point(head.start.clone().set(0, 0.648, 0.11)).applyQuaternion(body.root.quaternion)
  const air = 0.135 - 0.059 * pose.trim + 0.017 * pose.breath - 0.016 * pose.flow * cos(pose.cycle * 2 * PI)
  body.root.position.y = mix(body.root.position.y, swell + air - mouth.y, smooth(pose.drift / 0.5))
}
export function driftCamera(world) {
  const { camera: cam, dive: d, player, pitch } = world
  const s = d.drift,
    home = player.root.position
  const k = s.away
  const anchor = home.clone().lerp(home.clone().set(s.x, home.y, s.z), k)
  // Interpolate the radius and orbit angle separately. A straight blend
  // from in front to behind can pass straight through the swimmer.
  const dx0 = home.x - cam.position.x,
    dz0 = home.z - cam.position.z
  const start = wrap(atan2(dx0, dz0) + PI) - PI
  const landing = s.from?.landing
  const end = landing != null && s.from.away === 1 ? wrap(landing + PI) - PI : s.gaze
  const a = mix(start, end, k),
    dx = sin(a),
    dz = cos(a)
  const toLog = atan2(logAt.x - s.x, logAt.z - s.z)
  const close = s.angelita
    ? (1 - smooth((hypot(s.x - logAt.x, s.z - logAt.z) - 1.14) / 3.6)) *
      smooth((cos(a - toLog) - 0.29) / 0.55)
    : 0
  const approach = s.forest ? 1 - smooth((s.bankDistance - 1.3) / 3.7) : 0
  const reach =
    Math.min(2.68, (2.34 - 0.89 * close - 0.38 * approach) * Math.max(1, 0.68 / cam.aspect)) *
    clamp(world.distance, 0.7, 1.28)
  // Shorten the boom along the line of sight, rather than letting the
  // camera cross through the foliage when turning away from shore.
  const back = anchor.x * dx + anchor.z * dz
  const room = s.forest
    ? back + Math.sqrt(Math.max(0, back * back + (bankRadius - 0.06) ** 2 - anchor.x ** 2 - anchor.z ** 2))
    : 100
  const tight = 1 - smooth((room - reach + 0.49) / 0.99)
  const r = mix(hypot(dx0, dz0), Math.min(reach + 0.26 * s.trim, room) - 0.105 * tight * (1 - tight), k)
  const offset = k * (d.pool ? 0.12 : (0.21 + 0.35 * close + 0.11 * approach) * (1 - tight))
  const x = anchor.x - r * dx + dz * offset,
    z = anchor.z - r * dz - dx * offset
  const y = mix(
    clamp(0.66 + 0.24 * close + pitch * 0.78 + 0.022 * sin(world.time * 1.55), 0.24, 1.48),
    0.99 + 0.19 * pitch,
    tight,
  )
  const aim = cam
    .getWorldDirection(home.clone())
    .multiplyScalar(cam.position.distanceTo(home))
    .add(cam.position)
  cam.position.set(
    d.pool ? clamp(x, -2.48, 2.48) : x,
    mix(cam.position.y, y, k),
    d.pool ? clamp(z, -24.69, 24.69) : z,
  )
  cam.fov = mix(cam.fov, cam.aspect < 0.75 ? 59 : 48, k)
  cam.updateProjectionMatrix()

  const lead = 0.83 + 0.38 * close
  const side = (0.26 - 0.122 * close) * (1 - tight)
  cam.lookAt(
    aim.lerp(
      home
        .clone()
        .set(
          anchor.x + dx * lead + dz * side,
          0.079 + 0.012 * close - pitch * (0.47 - 0.33 * tight),
          anchor.z + dz * lead - dx * side,
        ),
      k,
    ),
  )
}
