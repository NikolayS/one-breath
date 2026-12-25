import { observationGlass, poolProps } from './pool-props.ts'
import * as T from 'three'
import { mesh, group, cube, V, connect } from './ocean.ts'
import { lining } from './pools.ts'

// The walls, rims and steelwork share batches with the venue props.
// Only the transparent visitors' tunnel needs its own draw.
export function chamber(world) {
  const { scene, sea, dive: { site }, low } = world
  const { design, max: depth } = site
  const { style, radius: r, upper } = design
  const city = style === 'city'
  const finish = lining[style]
  const wall = sea.chamberMaterial(city, design, finish)
  const pale = sea.mat(0x9ac9d6, .64, .11)
  const trim = sea.mat(finish[1], .51, .18)
  const steel = sea.mat(0x72959e, 1, .055)
  const window = observationGlass(sea)
  const neon = sea.mat(design.accent, .72, .38 + .63 * finish[6])
  const architecture = group(scene)
  architecture.name = 'Indoor basin'
  world.chamber = { radius: r, upper }
  const wide = style === 'aquarium'
  const outer = wide ? 18 : 9
  const sides = low ? 60 : 96
  function shell(radius: number, start: number, end: number) {
    mesh(architecture, new T.CylinderGeometry(radius, radius, end-start, sides, 1, true),
      wall, 0, -(start+end)/2, 0)
  }
  function landing(radius: number, y: number, inner = 0) {
    const shape = inner ? new T.RingGeometry(inner,radius,sides) : new T.CircleGeometry(radius,sides)
    mesh(architecture, shape, wall, 0, -y, 0).rotation.x = -Math.PI/2
  }
  // TODI is a broad, single aquarium with submerged scenery. A false
  // central training tube used to cut the fish off from the far wall.
  shell(outer, 0, wide ? depth : upper)
  if (!wide) {
    shell(r, upper, depth)
    landing(outer, upper, r)
    mesh(architecture, new T.TorusGeometry(r,.038,6,sides), neon,0,-upper,0).rotation.x = Math.PI/2
  }
  landing(wide ? outer : r,depth)
  for (let y = 5; y < depth && !wide && !city; y += 5) {
    const radius = y < upper ? outer : r
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 2 * (i + .46)
      const g = group(architecture, (radius-.066)*Math.sin(a), -y+.135, (radius-.066)*Math.cos(a))
      g.rotation.y = a
      cube(g, steel, 0, 0, 0, .65,.105,.06)
      cube(g, neon, 0, 0, -.035, .58,.057,.018)
    }
  }
  poolProps(world, architecture, { pale, steel, window, neon, trim, wall })
}
export function reefGarden(world) {
  const { scene, sea, reefRocks } = world
  if (!reefRocks) return
  const colors = [0xd85e29, 0xe6973c, 0x966842, 0x827445, 0xcd7355]
  // The twigs off Sinai are matt, and rusty enough to stay brown under water.
  const sinai = [24, 45].includes(world.dive.site.id)
  const mats = (sinai ? [0xff5e20, 0xff9730, 0xf0843a, 0xd8853c, 0xff7350] : colors).map((c) => sea.mat(c, sinai ? 0 : 0.09, sinai ? 0.24 : 0.11))
  const chunks = mats.map(() => []),
    ob = new T.Object3D()
  let seed = 405
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function twig(base, h, a, left, part, depth) {
    const to = V(base.x + h * Math.sin(a), base.y + h * Math.cos(a), base.z - h * (0.41 + 0.51 * rand()))
    const size = 0.005 + depth * 0.005
    ob.scale.set(size, 1, size)
    connect(ob, base, to)
    ob.updateMatrix()
    chunks[part].push(ob.matrix.clone())
    if (!depth) return
    twig(to, h * (0.68 + rand() * 0.1), a - 0.15 + rand() * 0.2, -1, part, depth - 1)
    twig(to, h * (0.6 + rand() * 0.32), a + left * (0.34 + rand() * 0.4), 1, part, depth - 1)
  }
  // Start each colony inside a real boulder. Its minimum deformed
  // radius is .869. Work in local coordinates even for rotated rocks.
  const mounts = []
  const curved = world.dive.site.id === 1
  const pivot = new T.Matrix4()
  const axis = new T.Quaternion()
  const scale = V(),
    position = V()
  for (let i = 0; i < reefRocks.count; i++) {
    reefRocks.getMatrixAt(i, pivot)
    pivot.decompose(position, axis, scale)
    if (position.y < (curved ? -14 : -32) || position.y > -1.35) continue
    if (!curved && (position.x < -10 || position.x > 5.4)) continue
    const base = V(rand() * 0.83 - 0.415, 0.36 + rand() * 0.47, -0.83)
    // On a concave wall, point from each boulder into the basin.
    if (curved) base.applyAxisAngle(V(0, 1, 0), Math.atan2(position.x, position.z))
    base.applyQuaternion(axis.invert()).normalize().multiplyScalar(0.79).applyMatrix4(pivot)
    // At the lip even a planted fan can look airborne when the rock
    // blends into sunlit water. Stay below the translucent part.
    if (base.y > -3.75 || (!curved && (base.z > 6.45 || base.z < 3.26))) continue
    mounts.push({ base, rock: i })
  }
  const count = Math.min(curved ? 24 : world.low ? 43 : 108, mounts.length)
  const anchors = []
  for (let i = 0; i < count; i++) {
    const stems = chunks[i % 5],
      first = stems.length
    const { base, rock } = mounts[i]
    anchors.push({ base, rock, part: i % 5, first })
    twig(base, 0.16 + rand() * 0.29, rand() * 0.66 - 0.33, i % 2 ? 1 : -1, i % 5, world.low ? 3 : 5)
    if (curved) {
      const facing = new T.Matrix4().makeRotationY(Math.atan2(base.x, base.z))
      const offset = base.clone().sub(base.clone().applyMatrix4(facing))
      facing.setPosition(offset)
      for (let j = first; j < stems.length; j++) stems[j].premultiply(facing)
    }
    // Shorten the entire fan about its root near the surface.
    let top = -0.58
    for (let j = first; j < stems.length; j++) {
      const m = stems[j].elements
      top = Math.max(top, m[13] + 0.5 * Math.abs(m[5]) + Math.hypot(m[1], m[9]))
    }
    if (top > -0.58) {
      const k = (-0.58 - base.y) / (top - base.y)
      const resize = new T.Matrix4().makeScale(k, k, k).setPosition(base.clone().multiplyScalar(1 - k))
      for (let j = first; j < stems.length; j++) stems[j].premultiply(resize)
    }
  }
  const bushes = []
  chunks.forEach((c, i) => {
    if (!c.length) return
    const bush = new T.InstancedMesh(new T.CylinderGeometry(0.65, 1, 1, 5), mats[i], c.length)
    bush.userData.sceneryMargin = .02
    c.forEach((m, j) => bush.setMatrixAt(j, m))
    scene.add(bush)
    bushes[i] = bush
  })
  return { anchors, bushes }
}
