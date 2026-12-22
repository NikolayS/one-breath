import * as T from 'three'
import { type Dive, clamp, mix, smooth } from './engine.ts'

// Metres in the line group's frame. The bridle and the weighted
// end are fixed. Every fitting samples the same piecewise-linear centreline
// as the rendered tube, including when a replay jumps backwards.
const density = 8
const sides = 10
const radius = .0105
// The last 25 cm above the target and the weighted end stay rigid.
// A FIM grip above the stopper can load the spiral section as well.
const weightedEnd = 1.8
const stopper = .25

export class DiveLine {
  private x: Float32Array
  private z: Float32Array
  private tube?: T.CylinderGeometry
  private spiral?: { position: T.BufferAttribute, rest: T.TypedArray }
  private readonly steps: number
  private bands: { marks: T.InstancedMesh, depths: number[] }[] = []
  private translation = new T.Vector3()
  private direction = new T.Vector3()
  private vertical = new T.Vector3(0, 1, 0)
  private rotation = new T.Quaternion()
  private transform = new T.Matrix4()
  private unit = new T.Vector3(1, 1, 1)
  station = 0
  pivotDepth = 0

  constructor(readonly target: number) {
    this.steps = Math.ceil((target - stopper) * density)
    const n = Math.ceil(target * density) + density
    this.x = new Float32Array(n + 1)
    this.z = new Float32Array(n + 1)
  }

  mount(parent: T.Group, material: T.Material) {
    const steps = this.x.length - 1
    const tube = new T.CylinderGeometry(radius, radius, steps / density, sides, steps, true)
    this.tube = tube
    tube.translate(0, -steps / (2 * density), 0)
    const { position, normal } = tube.attributes as Record<string, T.BufferAttribute>
    position.setUsage(T.DynamicDrawUsage)
    normal.setUsage(T.DynamicDrawUsage)
    const rope = new T.Mesh(tube, material)
    rope.frustumCulled = false
    parent.add(rope)
  }

  wrap(parent: T.Group, material: T.Material, flexible: boolean) {
    // Flat tracer on the sheath. A second round cord here would protrude
    // through the closed fingers. Lay the two edges along the same helix
    // with an axial offset giving a stripe about 12 mm wide in projection.
    const turns = 11, steps = turns * 24
    const xyz: number[] = [], normals: number[] = [], faces: number[] = []
    for (let k = 0; k <= steps; k++) {
      const angle = 2 * Math.PI * turns * k / steps
      const x = Math.cos(angle), z = Math.sin(angle)
      const y = -this.target - .84 + 2.62 * k / steps
      for (const edge of [-.023, .023]) {
        xyz.push(x * (radius + .00025), y + edge, z * (radius + .00025))
        normals.push(x, 0, z)
      }
      const a = k * 2
      if (k < steps) faces.push(a, a + 1, a + 2, a + 2, a + 1, a + 3)
    }
    const position = new T.Float32BufferAttribute(xyz, 3)
    const ribbon = new T.BufferGeometry().setIndex(faces)
    ribbon.setAttribute('position', position)
    ribbon.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
    if (flexible) {
      position.setUsage(T.DynamicDrawUsage)
      this.spiral = { position, rest: position.array.slice() }
    }
    parent.add(new T.Mesh(ribbon, material))
    return ribbon
  }

  tape(marks: T.InstancedMesh, depths: number[]) {
    marks.instanceMatrix.setUsage(T.DynamicDrawUsage)
    this.bands.push({ marks, depths })
  }

  sample(depth: number, out: T.Vector3) {
    const v = clamp(depth * density, 0, this.x.length - 1)
    const i = Math.min(Math.floor(v), this.x.length - 2)
    return out.set(mix(this.x[i], this.x[i + 1], v - i), -depth, mix(this.z[i], this.z[i + 1], v - i))
  }

  update(d: Dive, time: number, turn: number, swell: number, brace: number, pinch: number) {
    const age = d.t - d.turnAt
    const reversing = d.earlyTurn && !d.sled
    const pivot = reversing ? smooth((age - .32) / .23) * (1 - smooth((age - .72) / .28)) : 0
    this.pivotDepth = Math.min(d.target - .04, d.best + .36)
    const plant = d.plantDepth ?? d.d
    const fim = d.e.style === 'pull'
    // Shorten the first catch above the plate while the body unfolds.
    const reach = 1.065 - .27 * smooth((plant - d.target + 1.25) / 1.05)
    this.station = plant + mix(1.065, -reach, turn)
    const cycle = d.filmPhase ?? d.cycle
    const phase = cycle % .5
    const side = Math.floor(2 * cycle) % 2 ? 1 : -1
    const load = (d.drift || d.sled ? 0 : d.drive) * smooth((d.d - .65) / 1.65)
    const pull = fim ? load * (side === d.pinchSide ? 1 - pinch : 1) *
      (1 - brace) * (1 - smooth(d.freefall || 0)) * (1 - 4 * turn * (1 - turn)) : 0
    const fin = d.e.style === 'mono' || d.e.style === 'bi'
    const sign = 1 - 2 * turn
    const kick = d.e.style === 'bi' ? load * (.51 + .49 * Math.sin(4 * Math.PI * cycle - .8)) : 0
    const foot = d.d - 1.39 * sign
    const speed = smooth(Math.abs(d.v) / 1.35)
    const slider = d.d - .67 * sign
    const current = clamp((d.site.current || 0) * 3)
    const drift = (.009 + .085 * current) * Math.min(1, this.target / 22)
    const bow = drift * (.8 + .2 * Math.sin(time * .69))
    const sway = drift * .55 * Math.cos(time * .52)
    const top = .012 * Math.sin(time * 1.81) + .5 * swell
    const end = this.target - (fim ? stopper : weightedEnd)
    for (let i = density / 2 + 1; i < this.steps; i++) {
      const y = i / density
      if (y >= end) {
        this.x[i] = this.z[i] = 0
        continue
      }
      const h = (y - .5) / (end - .5)
      const envelope = 4 * h * (1 - h)
      const taper = smooth((y - .5) / 1.35) * smooth((end - y) / (fim ? .93 : 1.5))
      let x = -bow * envelope
      let z = sway * envelope
      if (y < 9) z += top * taper * (1 - y / 9) ** 2
      if (pull) {
        // A closed hand pulls a shallow V into the taut line. Tension
        // persists past peak thrust, then a smaller recoil travels out
        // from the release point. Taper it before the other hand plants.
        const r = Math.abs(y - this.station)
        if (r < 5) {
          const f = phase - .018 * r
          const draw = smooth((f - .036) / .07) * (1 - smooth((f - .204) / .087))
          const rebound = smooth((f - .272) / .071) * (1 - smooth((f - .343) / .123))
          const shape = (1 - smooth(r / 5)) / (1 + .73 * r + .08 * r * r)
          const force = pull * taper * shape * (draw - .27 * rebound) * (1 - smooth((phase - .445) / .045))
          x += side * .047 * force
          z += sign * .112 * force
        }
      }
      if (reversing && Math.abs(y - this.pivotDepth) < 4) {
        const r = Math.abs(y - this.pivotDepth)
        const delay = age - .04 * r
        const rebound = smooth((delay - .87) / .23) * (1 - smooth((delay - 1.1) / .51))
        // Leave a short straight section across the palm. The line bends
        // around the grip rather than making a sharp corner inside it.
        const tension = (pivot - .22 * rebound) * taper * (1 - smooth(r / 4)) / (1 + .9 * Math.max(0, r - .16))
        x += .076 * tension
        z += .082 * tension
      }
      if (kick && Math.abs(y - foot) < 2.4) {
        // Water displaced by the blade bows the line away from its sweep.
        const wash = kick * taper * (1 - smooth(Math.abs(y - foot) / 2.4))
        x -= .037 * wash
        z -= .042 * sign * wash
      }
      if (Math.abs(y - slider) < 2.6) {
        const drag = speed * taper * (1 - smooth(Math.abs(y - slider) / 2.6))
        if (fin) x += .009 * drag
        z += sign * .012 * drag
      }
      if (brace && y > end - 4) {
        const tension = brace * taper * smooth((y - end + 4) / 3)
        x += .033 * tension
        z += .036 * tension
      }
      this.x[i] = x
      this.z[i] = z
    }
  }

  // Sample the actual bent wing after the leg and ankle solve. Pressure
  // rises on the stroke toward the line and decays on the way back.
  // A turn can bring an edge close even when the kick input is zero.
  passBlade(blade: T.Mesh, origin: T.Vector3) {
    const pos = blade.geometry.attributes.position
    const p = this.translation, line = this.direction
    p.fromBufferAttribute(pos, pos.count >> 1).applyMatrix4(blade.matrixWorld).sub(origin)
    const depth = -p.y
    if (depth < 0 || depth > this.target) return
    this.sample(depth, line)
    const direction = Math.tanh((p.z - line.z) / .23)
    let nearest = .5 ** 2
    // Sample across the sheet including the outer edges on every cut.
    // Blade positions are already flexed by the animation.
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(blade.matrixWorld).sub(origin)
      this.sample(-p.y, line)
      nearest = Math.min(nearest, p.distanceToSquared(line))
    }
    if (nearest >= .25) return
    const pressure = smooth(1 - Math.sqrt(nearest) / .5)
    const end = this.target - weightedEnd
    const first = Math.max(density / 2 + 1, Math.floor((depth - 2.15) * density))
    const last = Math.min(end, depth + 2.15) * density
    for (let i = first; i < last; i++) {
      const y = i / density
      const taper = smooth((y - .5) / .88) * smooth((end - y) / .84)
      const wash = pressure * taper * (1 - smooth(Math.abs(y - depth) / 2.15))
      this.x[i] -= .068 * wash
      this.z[i] -= .047 * wash * direction
    }
  }

  draw() {
    if (!this.tube) return
    const n = this.steps
    const { position, normal } = this.tube.attributes as Record<string, T.BufferAttribute>
    // Ring X/Z coordinates and normals repeat around the first, fixed ring.
    for (let i = density / 2; i <= n; i++) {
      const dx = (this.x[i + 1] - this.x[i - 1]) * density / 2
      const dz = (this.z[i + 1] - this.z[i - 1]) * density / 2
      for (let j = 0; j <= sides; j++) {
        const k = i * (sides + 1) + j
        position.setX(k, this.x[i] + position.getX(j))
        position.setZ(k, this.z[i] + position.getZ(j))
        normal.setY(k, dx * normal.getX(j) + dz * normal.getZ(j))
      }
    }
    position.needsUpdate = normal.needsUpdate = true
    if (this.spiral) {
      const { position: wrap, rest } = this.spiral
      for (let i = 0; i < wrap.count; i++) {
        const j = i * 3
        this.sample(-rest[j + 1], this.translation)
        wrap.setX(i, rest[j] + this.translation.x)
        wrap.setZ(i, rest[j + 2] + this.translation.z)
      }
      wrap.needsUpdate = true
    }
    for (const { marks, depths } of this.bands) {
      for (let i = 0; i < depths.length; i++) {
        const j = depths[i] * density
        this.translation.set(this.x[j], -depths[i], this.z[j])
        this.direction.set(this.x[j - 1] - this.x[j + 1], 2 / density, this.z[j - 1] - this.z[j + 1]).normalize()
        this.rotation.setFromUnitVectors(this.vertical, this.direction)
        marks.setMatrixAt(i, this.transform.compose(this.translation, this.rotation, this.unit))
      }
      marks.instanceMatrix.needsUpdate = true
    }
  }
}
