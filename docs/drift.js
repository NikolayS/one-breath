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
    this.duration = 0.93 + this.distance * 0.39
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
      const u = clamp(this.elapsed / this.duration),
        p = smooth(u / 0.92)
      // Bend around the float on return, easing back into the grip.
      const angle = f.angle + wrap(atan2(this.homeX, this.homeZ + 0.49) - f.angle) * p
      const r = mix(f.radius, hypot(this.homeX, this.homeZ + 0.49), p)
      this.x = this.pool ? mix(f.x, this.homeX, p) : sin(angle) * r
      this.z = this.pool ? mix(f.z, this.homeZ, p) : cos(angle) * r - 0.49
      this.away = f.away * (1 - smooth((u - 0.7) / 0.3))
      const requested = atan2(this.x - px, this.z - pz)
      this.heading += wrap(requested - this.heading) * Math.min(1, dt * 4.3)
      this.heading = wrap(this.heading) * (1 - smooth((u - 0.74) / 0.23))
      this.gaze += wrap(-this.gaze) * (1 - Math.exp(-dt * 4))
      this.speed =
        mix(this.speed, Math.min(1, hypot(this.x - px, this.z - pz) / dt), 1 - Math.exp(-dt * 7)) * this.away
      if (u === 1) this.done = true
    } else {
      this.away = smooth(this.age / 0.83)
      this.gaze = wrap(yaw)
      this.heading = wrap(this.heading + wrap(this.gaze - this.heading) * (1 - Math.exp(-dt * 5)))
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
  const pitch = -0.07 + drive * (0.685 + 0.027 * sin(s.cycle * 2 * PI))
  root.position.x = mix(root.position.x, s.x, k)
  root.position.z = mix(root.position.z, s.z, k)
  root.position.y = mix(
    root.position.y,
    -0.493 + 0.014 * sin(t * 2.25) + 0.026 * pose.breath + 0.094 * drive + swell,
    k,
  )
  root.rotation.order = 'YXZ'
  root.rotation.set(
    pitch,
    mix(root.rotation.y, s.heading, k),
    0.024 * sin(0.76 * t) + 0.038 * drive * sin(s.cycle * 2 * PI),
  )
}
export function driftCamera(world) {
  const { camera: cam, dive: d, player, pitch } = world
  const s = d.drift,
    home = player.root.position
  const k = s.away
  const a = s.gaze * k - PI * (1 - k),
    dx = sin(a),
    dz = cos(a)
  const close = s.angelita ? 1 - smooth((hypot(s.x - logAt.x, s.z - logAt.z) - 1.14) / 3.6) : 0
  const r =
    Math.min(2.55, (2.12 - 0.64 * close) * Math.max(1, 0.68 / cam.aspect)) * clamp(world.distance, 0.7, 1.28)
  const offset = d.pool ? 0.12 : 0.21 + 0.48 * close
  const x = home.x - r * dx + dz * offset,
    z = home.z - r * dz - dx * offset
  const y = clamp(0.49 + 0.23 * close + pitch * 0.78 + 0.022 * sin(world.time * 1.55), 0.19, 1.29)
  cam.position.lerp(
    home.clone().set(d.pool ? clamp(x, -1.04, 1.04) : x, y, d.pool ? clamp(z, -24.69, 24.69) : z),
    k,
  )
  cam.fov = mix(cam.fov, cam.aspect < 0.75 ? 59 : 48, k)
  cam.updateProjectionMatrix()
  const old = cam.quaternion.clone()
  const lead = 0.83 + 0.57 * close
  cam.lookAt(
    home.x + dx * lead + dz * 0.34,
    0.045 + 0.088 * close - pitch * 0.47,
    home.z + dz * lead - dx * 0.34,
  )
  cam.quaternion.slerp(old, 1 - k)
}
