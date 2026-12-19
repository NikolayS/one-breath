// Surface excursions deliberately don't advance the competition clock, film,
// reserve or records. X/Z are in metres in the same space as the float.
import { clamp, smooth, mix } from './engine.js'
const { atan2, sin, cos, hypot, PI } = Math
const wrap = (x) => atan2(sin(x), cos(x))
export const logAt = { x: 1.19, z: 7.8 }
export class SurfaceSwim {
  constructor(d) {
    this.pool = d.pool
    this.angelita = d.site.id === 2
    this.homeX = this.x = this.pool ? 0 : 1.19
    this.homeZ = this.z = this.pool ? (d.sta ? 0 : -23.1) : -1.01
    this.limit = d.site.indoor ? 5.7 : d.site.water === 'cenote' ? 8.2 : 15
    this.age = this.heading = this.gaze = this.speed = this.cycle = this.turn = this.away = 0
  }
  get distance() {
    return hypot(this.x - this.homeX, this.z - this.homeZ)
  }
  get nearSteve() {
    return this.angelita && hypot(this.x - logAt.x, this.z - logAt.z) < 3.3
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
    this.duration = 1.34 + f.length / 1.5
    this.elapsed = this.turn = 0
  }
  step(dt, swim, yaw) {
    if (dt <= 0) return
    this.age += dt
    const px = this.x,
      pz = this.z
    if (this.returning) {
      const f = this.from
      this.elapsed += dt
      const u = clamp(this.elapsed / this.duration)
      const travel = this.duration - 0.58
      const time = Math.min(travel, this.elapsed)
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
      if (!settle && hypot(this.x - px, this.z - pz) > 0.00001) {
        const requested = atan2(this.x - px, this.z - pz)
        this.heading += clamp(wrap(requested - this.heading), -dt * 3.05, dt * 3.05) * (1 - settle)
      }
      this.heading = wrap(this.heading)
      this.gaze = f.gaze * (1 - smooth(this.elapsed / Math.min(this.duration, 2.6)))
      this.speed =
        mix(this.speed, Math.min(1, hypot(this.x - px, this.z - pz) / dt), 1 - Math.exp(-dt * 7)) * this.away
      if (u === 1) this.done = true
    } else {
      this.away = smooth(this.age / 0.83)
      this.gaze = wrap(yaw)
      this.heading = wrap(
        this.heading + clamp(wrap(this.gaze - this.heading) * (1 - Math.exp(-dt * 5)), -dt * 3.5, dt * 3.5),
      )
      this.speed = mix(this.speed, swim ? 1 : 0, 1 - Math.exp(-dt * (swim ? 2.9 : 1.85)))
      const step = this.away * this.speed * dt * (1.27 + 0.084 * sin(2 * PI * this.cycle))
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
            this.x = x + (dx * r) / len
            this.z = z + (dz * r) / len
          }
        }
        avoid(0, -0.49, 1.25)
        avoid(-0.92, -0.97, 0.81)
        if (this.angelita) {
          this.z = Math.min(this.z, logAt.z - 1.16)
        }
        const ratio = Math.min(1, this.limit / Math.max(0.01, hypot(this.x, this.z)))
        this.x *= ratio
        this.z *= ratio
      }
    }
    this.cycle += dt * (0.21 + 0.38 * this.speed)
  }
}

export function driftPose(world, pose, root, t, swell) {
  const s = world.dive.drift
  const k = s.away,
    drive = s.speed * k
  pose.drift = k
  pose.duck = null
  pose.glance *= 1 - k
  pose.power = drive * 0.68
  pose.flow = drive
  pose.cycle = s.cycle
  const pitch = -0.07 + drive * (1.018 + 0.046 * sin(s.cycle * 2 * PI))
  root.position.x = mix(root.position.x, s.x, k)
  root.position.z = mix(root.position.z, s.z, k)
  root.position.y = mix(
    root.position.y,
    -0.493 + 0.014 * sin(t * 2.25) + 0.026 * pose.breath + drive * (0.19 + 0.051 * drive) + swell,
    k,
  )
  root.rotation.order = 'YXZ'
  root.rotation.set(
    pitch,
    mix(root.rotation.y, s.heading, k),
    0.024 * sin(0.76 * t) + 0.104 * drive * sin(s.cycle * 2 * PI),
  )
}
export function driftCamera(world) {
  const { camera: cam, dive: d, player, pitch } = world
  const s = d.drift,
    home = player.root.position
  const k = s.away
  // Orbit from the actual current buoy view. Choose a consistent side
  // even when the viewer looks directly away from the travel heading.
  const start = atan2(home.x - cam.position.x, home.z - cam.position.z)
  const arc = (s.gaze - start + 4 * PI) % (2 * PI)
  const a = s.gaze - arc * (1 - k),
    dx = sin(a),
    dz = cos(a)
  const close = s.angelita ? 1 - smooth((hypot(s.x - logAt.x, s.z - logAt.z) - 1.14) / 3.6) : 0
  const r =
    Math.min(2.55, (2.12 - 0.64 * close) * Math.max(1, 0.68 / cam.aspect)) * clamp(world.distance, 0.7, 1.28)
  const offset = d.pool ? 0.12 : 0.21 + 0.48 * close
  const x = home.x - r * dx + dz * offset,
    z = home.z - r * dz - dx * offset
  const y = clamp(0.49 + 0.23 * close + pitch * 0.78 + 0.022 * sin(world.time * 1.55), 0.19, 1.29)
  const aim = cam
    .getWorldDirection(home.clone())
    .multiplyScalar(cam.position.distanceTo(home))
    .add(cam.position)
  cam.position.lerp(
    home.clone().set(d.pool ? clamp(x, -1.04, 1.04) : x, y, d.pool ? clamp(z, -24.69, 24.69) : z),
    k,
  )
  cam.fov = mix(cam.fov, cam.aspect < 0.75 ? 59 : 48, k)
  cam.updateProjectionMatrix()

  const lead = 0.83 + 0.57 * close
  cam.lookAt(
    aim.lerp(
      home
        .clone()
        .set(
          home.x + dx * lead + dz * 0.34,
          0.045 + 0.088 * close - pitch * 0.47,
          home.z + dz * lead - dx * 0.34,
        ),
      k,
    ),
  )
}
