// Check the actual moving suit against the unbatched rubber surfaces. A
// skeleton-only test misses the rear of the belt vanishing during a kick.
import assert from 'node:assert/strict'
import { Dive, events } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { sites } from '../src/world.ts'
import { V } from '../src/ocean.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

// Horizontal slices through the outer surface, excluding the turned-in lips.
function sections(mount, offset = 0) {
  const band = mount.children.find(c => c.isMesh)
  const p = band.geometry.attributes.position
  const n = p.count / 6
  assert(Number.isInteger(n) && n >= 36)
  return [0, .25, .5, .75, 1].map(f => {
    const ring = Array.from({length: n}, (_, i) =>
      V().fromBufferAttribute(p, 2*n+i).lerp(V().fromBufferAttribute(p, 3*n+i), f))
    const y = ring[0].y + offset
    return { y, gap(x, z) {
      x /= mount.scale.x
      z /= mount.scale.z
      const angle = Math.atan2(x, -z) / (2 * Math.PI)
      const i = Math.floor((1 + angle) * n) % n
      const a = ring[i], b = ring[(i+1) % n]
      const dx = b.x - a.x, dz = b.z - a.z
      return mount.scale.x * ((z - a.z) * dx - (x - a.x) * dz) / Math.hypot(dx, dz)
    } }
  })
}

let samples = 0, frames = 0, minimum = Infinity
for (const [code, kg, thickness, ankle] of [
  ['CWT', 3, 3], ['CWTB', 5, 7], ['FIM', .25, 1], ['CNF', 5, 7], ['CNF', 1, 3],
  ['CNF', 0, 1], ['DYN', 3, 7], ['DYNB', 2, 3], ['DNF', 1, 1],
  ['FIM', 3, 7, true], ['FIM', 1, 1, true],
] as const) {
  const pool = events[code].pool
  const id = pool ? 4 : code === 'CNF' ? 2 : 0
  const target = pool ? 100 : code === 'CNF' ? 25 : 45
  const kit = { beltKg: kg, suitMm: thickness }
  const world = cameraScene(0, kit)
  const d = world.dive = new Dive({ code, site: sites[id], target, perks: kit })
  const movie = timeline(demo(code, id, target, kit))
  assert(movie.hasSurface, code + ' test must include the return')
  const { waist, suit, lineFittings } = world.player
  const { index, attributes: { position } } = suit.mesh.geometry
  const ids = []
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    const x = position.getX(i)
    if (ankle ? y < -.68 && x < 0 : y > .005 && y < .225 && Math.abs(x) < .22) ids.push(i)
  }
  const remap = new Map(ids.map((id, i) => [id, i*3]))
  const edges = []
  for (let i = 0; i < index.count; i += 3) for (let j = 0; j < 3; j++) {
    const a = remap.get(index.getX(i+j)), b = remap.get(index.getX(i+(j+1)%3))
    if (a != null && b != null && a < b) edges.push([a,b])
  }
  assert.equal(waist.children.length > 0, kg > 0)
  const probes = kg && !ankle ? sections(waist) : []
  let harness = false
  const v = V(), points = skin(suit, ids)
  let closest = Infinity, total = 0, count = 0, worst, checkedAscent = false
  let backGap = 0, backCount = 0
  for (let t = movie.start; t < movie.end; t += 1/12) {
    frames++
    movie.sample(d, t)
    world.time = t - movie.start
    world.render(0)
    if (!harness && lineFittings.waist) {
      const band = lineFittings.waist.mount
      probes.push(...sections(band, band.position.y))
      harness = true
    }
    const mount = ankle ? lineFittings.ankle.mount : waist
    if (ankle && !probes.length) probes.push(...sections(mount))
    if (d.up && Math.abs(d.d - 28.6) < .1) checkedAscent = true
    skin(suit, ids, points)
    const inverse = mount.quaternion.clone().invert()
    for (let i = 0; i < points.length; i += 3)
      v.fromArray(points, i).sub(mount.position).applyQuaternion(inverse).toArray(points, i)
    for (const { y, gap } of probes) {
      for (const [a,b] of edges) {
        if ((points[a+1] < y) === (points[b+1] < y)) continue
        const f = (y - points[a+1]) / (points[b+1] - points[a+1])
        const x = points[a] + f * (points[b] - points[a])
        const z = points[a+2] + f * (points[b+2] - points[a+2])
        const clearance = 1000 * gap(x, z)
        if (code === 'CWT' && y > .020 && Math.abs(x) < .013 && z < 0) {
          backGap += clearance
          backCount++
        }
        if (clearance < closest) {
          closest = clearance
          worst = [t, x, y, z].map(n => n.toFixed(3)).join(' ')
        }
        total += clearance
        count++
      }
    }
  }
  if (code === 'CWT' || ankle) assert(checkedAscent, 'Missing 28.6 m ascent at Dean’s Blue Hole')
  assert.equal(harness, code === 'CNF')
  assert(count > 100000 && closest > 1, code + ' outer band buried at time/x/y/z ' + worst)
  assert(total / count < (ankle || harness ? 11 : 7), code + ' strap stands too far off the suit')
  if (code === 'CWT') {
    assert(backCount && backGap / backCount < 10, 'Top of belt stands away from the lower back')
    console.log('CWT mean clearance (mm) · waist', (total / count).toFixed(2), '· upper rear', (backGap / backCount).toFixed(2))
  }
  minimum = Math.min(minimum, closest)
  samples += count
}
console.log('Waist belts, CNF harness and FIM cuffs ·', frames, 'frames ·', samples, 'samples ·', minimum.toFixed(2), 'mm minimum outer clearance')
