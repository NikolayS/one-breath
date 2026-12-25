// bun qa/facemask.ts
// The mask and the goggles are built on lines measured over the face. Check
// them against the real skin and hood of both divers: the soft edge has to
// bed in all the way round, no camera may look in under it, and nothing may
// touch the eyes. Also hold the size of each piece.
import assert from 'node:assert/strict'
import { BufferGeometry, CatmullRomCurve3, DoubleSide, Group, Mesh, MeshBasicMaterial, Raycaster, Vector3, Vector4, type Object3D } from 'three'
import { Athlete } from '../src/diver.ts'
import { FLUID, MASK, MEMBRANE, SPHERA, SWIM } from '../src/eyewear.ts'
import { curve, foot, pane, seat, rolled, type Point } from '../src/facemask.ts'
import { goggles, sockets } from '../src/goggles.ts'
import * as sphera from '../src/sphera.ts'
import { faceShell, fitSnorkel } from '../src/hardware.ts'
import { fitTorch } from '../src/head-torch.ts'
import { bandPath, hoodAxis, maskSeal, strapStyle } from '../src/mask-fit.ts'
import { Sea, V } from '../src/ocean.ts'
import { globe, throatLine } from '../src/face.ts'

const uniforms = () => ({ torchSource: { value: new Vector4() }, torchAxis: { value: new Vector4() } })
const water = () => Object.assign(Object.create(Sea.prototype), { mats: new Map(), u: uniforms() })
const athlete = (kit: object, safety = false) => new Athlete(new Group(), water(), kit, safety)
const solid = new MeshBasicMaterial({ side: DoubleSide })

// Both heads at rest. The features of the safety diver are a corrective.
function face(safety: boolean) {
  const { geometry } = athlete({}, safety).suit.mesh
  const { position, correction, trait } = geometry.attributes
  if (safety) for (let i = 0; i < position.count; i++) if (position.getY(i) > throatLine)
    position.setXYZ(i, position.getX(i) + correction.getX(i), position.getY(i) + correction.getY(i), position.getZ(i) + correction.getZ(i))
  // The lashes are strips of loose hair, so leave those out.
  const keep: number[] = []
  for (let i = 0; i < geometry.index.count; i += 3) {
    const tri = [0, 1, 2].map(k => geometry.index.getX(i + k))
    if (position.getY(tri[0]) > .6 && Math.floor(trait.getZ(tri[0]) * 4 + .5) !== 3) keep.push(...tri)
  }
  geometry.setIndex(keep)
  return new Mesh(geometry, solid)
}
const heads = [face(false), face(true)]
const ray = new Raycaster(), mm = (p: Point) => V(...p).multiplyScalar(.001)

// The rolled edge starts proud of the skin and ends beneath it. Measure
// where the skin lies between the two at stations all the way round.
function bedded(name: string, at: number[], normal: Point, about: number[], rise: number, sink: number) {
  for (const [who, head] of heads.entries()) {
    const to = at as Point, top = mm(rolled(to, normal, rise, .5, about)), end = mm(rolled(to, normal, sink, .3, about))
    const down = end.clone().sub(top), length = down.length()
    ray.set(top, down.normalize())
    const hit = ray.intersectObject(head, false)[0]
    assert(hit && hit.distance < length + .0004, name + ' stands off the ' + (who ? 'safety diver' : 'diver') + ' at ' + at.map(v => v.toFixed(1)))
    assert(hit.distance > .0008, name + ' is buried at ' + at.map(v => v.toFixed(1)))
  }
}
let stations = 0
const lines = [{ name: 'Mask', line: seat, lip: foot }, { name: 'Sphera', line: sphera.seal, lip: sphera.foot }]
for (const [model, { name, line, lip }] of lines.entries()) {
  for (let bearing = 0; bearing < 360; bearing += 4) {
    const [x, y, z, nx, ny, nz, kind] = curve(line, bearing, 360)
    if (Math.abs(kind) > .02) continue
    bedded(name + ' skirt', [Math.max(0, x), y, z], [nx, ny, nz], [0, 730], 4.6, -2.4)
    // The shadow on the skin is drawn along the same line.
    assert(Math.abs(maskSeal(x * .001, y * .001, model)) < .0008, name + ': shadow and skirt part at ' + bearing)
    stations++
  }
  for (let s = 12.2; s <= 16; s += .2) {
    const [x, y, z, nx, ny, nz] = curve(lip, s)
    bedded(name + ' nose pocket', [x, y, z], [nx, ny, nz], [0, 730], 4.6, -2.4)
    stations++
  }
}
for (let bearing = 0; bearing < 360; bearing += 4) {
  const [sx, sy, sz, ax, ay, az] = curve(sockets, bearing, 360)
  bedded('Goggle gasket', [sx, sy, sz], [ax, ay, az], [35, 738], 3.4, -1.9)
  stations++
}

// Draw the head and the gear into a small depth buffer from around the
// diver, half a millimetre to the pixel. The inside of the rubber may only
// ever show through the glass, and no skin may poke out through the rubber.
const soft = (hex: number, _shine?: number, _glow?: number, pattern = 0) =>
  Object.assign(new MeshBasicMaterial({ side: DoubleSide }), { hex, pattern })
function parts(optic: number, maskModel = 0) {
  const root = new Group()
  faceShell(root, { mat: soft }, { optic, maskModel })
  root.updateMatrixWorld(true)
  const list: Mesh[] = []
  root.traverse(o => { if (o instanceof Mesh && o.geometry.attributes.position?.count) list.push(o) })
  return list
}
const pattern = (o: Object3D) => (o as Mesh<BufferGeometry, ReturnType<typeof soft>>).material.pattern
// Nine numbers per triangle, wound outwards.
function soup(mesh: Mesh) {
  const { index, attributes: { position } } = mesh.geometry, count = index ? index.count : position.count
  const out = new Float32Array(3 * count), v = V(), flip = mesh.matrixWorld.determinant() < 0
  for (let i = 0; i < count; i++) {
    const k = flip ? i - i % 3 + 2 - i % 3 : i
    v.fromBufferAttribute(position, index ? index.getX(k) : k).applyMatrix4(mesh.matrixWorld).toArray(out, 3 * i)
  }
  return out
}
const size0 = 330, step = .0005
const near = new Float32Array(size0 * size0), seen = new Int32Array(size0 * size0)
function draw(layers: Float32Array[], azimuth: number, height: number) {
  near.fill(-Infinity)
  seen.fill(-1)
  const toward = V(Math.sin(azimuth) * Math.cos(height), Math.sin(height), Math.cos(azimuth) * Math.cos(height))
  const right = V(0, 1, 0).cross(toward).normalize(), up = toward.clone().cross(right), centre = V(0, .735, .14)
  const x = [0, 0, 0], y = [0, 0, 0], z = [0, 0, 0], p = V()
  layers.forEach((triangles, layer) => {
    for (let t = 0; t < triangles.length; t += 9) {
      for (let k = 0; k < 3; k++) {
        p.fromArray(triangles, t + 3 * k).sub(centre)
        x[k] = p.dot(right) / step + size0 / 2
        y[k] = p.dot(up) / step + size0 / 2
        z[k] = p.dot(toward)
      }
      const area = (x[1] - x[0]) * (y[2] - y[0]) - (x[2] - x[0]) * (y[1] - y[0])
      if (Math.abs(area) < 1e-9) continue
      const x0 = Math.max(0, Math.ceil(Math.min(...x))), x1 = Math.min(size0 - 1, Math.floor(Math.max(...x)))
      const y0 = Math.max(0, Math.ceil(Math.min(...y))), y1 = Math.min(size0 - 1, Math.floor(Math.max(...y)))
      for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
        const u = ((x[1] - i) * (y[2] - j) - (x[2] - i) * (y[1] - j)) / area
        const v = ((x[2] - i) * (y[0] - j) - (x[0] - i) * (y[2] - j)) / area
        const w = 1 - u - v, at = j * size0 + i
        if (u < -1e-6 || v < -1e-6 || w < -1e-6) continue
        const depth = u * z[0] + v * z[1] + w * z[2]
        if (depth <= near[at]) continue
        near[at] = depth
        // Layer, and whether this is the inside of the surface.
        seen[at] = 2 * layer + (area < 0 ? 1 : 0)
      }
    }
  })
  return (at: number) => centre.clone().addScaledVector(right, (at % size0 - size0 / 2) * step)
    .addScaledVector(up, (Math.floor(at / size0) - size0 / 2) * step).addScaledVector(toward, near[at])
}
const skins = heads.map(soup)
let views = 0, pixels = 0
for (const [optic, model] of [[MASK, 0], [MASK, SPHERA], [SWIM, 0], [FLUID, 0], [MEMBRANE, 0]]) {
  const worn = parts(optic, model)
  const rubber = worn.filter(o => pattern(o) === 2.1)
  const layers = [...rubber, ...worn.filter(o => !rubber.includes(o))].map(soup)
  const covered = (x: number, y: number) => {
    if (!optic) return maskSeal(x, y, model) < -.003
    const dx = Math.abs(x) * 1000 - 35, dy = y * 1000 - 738
    const [sx, sy] = curve(sockets, (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360, 360)
    return Math.hypot(dx, dy) < Math.hypot(sx - 35, sy - 738) - 3
  }
  for (const [who, head] of skins.entries()) for (const azimuth of [-.9, 0, .45, 1.35, 1.7]) for (const height of [-.85, -.4, 0, .4, .85]) {
    if ((views++ + who) % 2) continue
    const point = draw([...layers, head], azimuth, height)
    for (let at = 0; at < seen.length; at++) {
      const layer = seen[at] >> 1
      if (seen[at] < 0) continue
      pixels++
      if (layer < rubber.length) assert(!(seen[at] & 1),
        'Open edge of optic ' + optic + ' from ' + [azimuth, height] + ' at ' + point(at).toArray().map(v => (v * 1000).toFixed(1)))
      if (layer !== layers.length) continue
      const p = point(at)
      assert(p.z < .125 || !covered(p.x, p.y),
        'Skin through the gear of optic ' + optic + ' from ' + [azimuth, height] + ' at ' + p.toArray().map(v => (v * 1000).toFixed(1)))
    }
  }
  // Leave room for the eye to turn and for the lashes to sweep.
  let clear = Infinity
  const v = V()
  for (const o of worn) {
    const { position } = o.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld)
      clear = Math.min(clear, v.distanceTo(V(Math.sign(v.x) * globe.x, globe.y, globe.z)))
    }
  }
  assert(clear > globe.r + .004, 'Gear touches the eye with optic ' + optic + ' ' + clear)
  // The strap runs past the soft side wall without cutting into it.
  let least = Infinity
  for (const upper of [false, true]) {
    const path = new CatmullRomCurve3(bandPath(upper, !!optic).map(p => new Vector3(...p)))
    const { half, thick } = strapStyle(!!optic)
    for (let u = .5; u <= 1; u += .004) {
      const p = path.getPointAt(u)
      if (p.z < hoodAxis + .06) continue
      for (const dy of [-.9 * half, 0, .9 * half]) {
        ray.set(V(.045, p.y + dy, p.z), V(1, 0, 0))
        const wall = ray.intersectObjects(rubber, false).at(-1)
        if (wall) least = Math.min(least, p.x - thick - wall.point.x)
      }
    }
  }
  assert(least > .0001, 'Strap cuts into the skirt of optic ' + optic + ' ' + least)
  console.log('Optic', optic, model ? 'curved' : 'flat', '· eye', (clear * 1000).toFixed(1), 'mm · strap past the skirt', (least * 1000).toFixed(2), 'mm')
}
// The flat panes must be flat, or they would bend the view.
for (let i = 0; i < pane.columns; i++) {
  const [x, y, z] = pane.at[i]
  assert(Math.abs(z - pane.plane(x, y)) < 1e-9)
}
assert(typeof goggles === 'function')

// Triangles of the worn equipment. These are ceilings for the whole kit.
const triangles = (o?: Object3D) => {
  let sum = 0
  o?.traverse(m => { if (m instanceof Mesh && m.geometry.index) sum += m.geometry.index.count / 3 })
  return sum
}
const sizes: Record<string, number> = {}
const size = (name: string, o: Object3D | undefined, limit: number) => {
  sizes[name] = triangles(o)
  assert(sizes[name] > 100 && sizes[name] <= limit, name + ' has ' + sizes[name] + ' triangles')
}
size('mask', athlete({}).facegear, 6000)
size('curved mask', athlete({ maskModel: SPHERA }).facegear, 6000)
for (const optic of [SWIM, FLUID, MEMBRANE]) {
  const { facegear, clipMount } = athlete({ optic, clip: 0x48e0e0, clipModel: optic - 1 }) as Athlete & { clipMount: Object3D }
  size('goggles ' + optic, facegear, 5250)
  size('clip ' + (optic - 1), clipMount, 1560)
}
size('safety snorkel', athlete({}, true).tube, 2500)
const surface = athlete({})
fitSnorkel(surface, 1)
size('snorkel', surface.tube, 2200)
const crown = new Group()
fitTorch(crown, water(), { start: 1, ramp: 1, power: 1 })
size('torch', crown, 2300)
console.log('Face gear ·', stations, 'seal stations on two faces ·', views >> 1, 'views,', pixels, 'pixels ·', sizes)
