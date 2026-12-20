import { poolProps } from './pool-props.js'
import * as T from './assets/three.module.min.js'
import { mesh, group, cyl, cube, ell, V, connect } from './ocean.js'
// Geometry is stylized. Published bottom depth determines floor position.
export function chamber(world) {
  const {
    scene,
    sea,
    dive: { site },
  } = world
  const city = site.water === 'sunken',
    depth = site.max,
    design = site.design,
    wall = sea.chamberMaterial(city, design)
  const pale = sea.mat(0x6bb4cd, 0.64, 0.13),
    trim = sea.mat(0x285169, 0.51, 0.25)
  const steel = sea.mat(0x5b818e, 1, 0.03)
  const window = sea.mat(0x09212d, 1.25, 0.26),
    neon = sea.mat(design.accent, 0.82, 1.18)
  const { radius: r, upper } = design
  world.chamber = { radius: r, upper }
  const border = (y, radius, mat, thickness = 0.048) => {
    const a = mesh(scene, new T.TorusGeometry(radius, thickness, 8, 90), mat, 0, y, 0)
    a.rotation.x = Math.PI / 2
    return a
  }
  const shell = (radius, top, bottom) =>
    mesh(
      scene,
      new T.CylinderGeometry(radius, radius, bottom - top, 96, 1, true),
      wall,
      0,
      -(top + bottom) / 2,
      0,
    )
  shell(9, 0, upper)
  shell(r, upper, depth)
  const ledge = mesh(scene, new T.RingGeometry(r, 9, 96), wall, 0, -upper, 0)
  ledge.rotation.x = -Math.PI / 2
  cyl(scene, pale, 0, -depth - 0.1, 0, r, 0.18, r, 64)
  border(-upper, r, neon, 0.041)
  for (let y = 5; y < depth; y += 5) {
    const radius = y < upper ? 9 : r
    border(-y, radius - 0.03, trim, 0.046)
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i + 0.45
      const g = group(scene, (radius - 0.09) * Math.sin(a), -y, (radius - 0.09) * Math.cos(a))
      g.rotation.y = a
      cube(g, neon, 0, 0.135, 0, 0.62, 0.061, 0.035)
    }
  }
  poolProps(world, { pale, steel, window, neon, trim, wall })
  for (let i = 0; i < 9; i++) {
    if (!city && (i % 2 === 1 || upper < 6 || ['stage', 'skyline', 'glacier', 'thermal'].includes(design.style)))
      continue
    const theta = 0.698132 * i,
      balcony = group(scene, 8.74 * Math.sin(theta), -4.7 - (i % 3) * 0.28, 8.74 * Math.cos(theta))
    balcony.rotation.y = theta
    const rim = mesh(balcony, new T.TorusGeometry(1.16, 0.127, 12, 46), steel)
    rim.position.z = -0.036
    ell(balcony, window, 0, 0, 0.01, 1.13, 1.13, 0.05, 32)
    cube(balcony, pale, 0, -0.26, -0.043, 2.16, 0.026, 0.026)
    cube(balcony, pale, 0, 0, -0.043, 0.026, 2.21, 0.026)
    cube(balcony, neon, 0, 0.85, -0.068, 1.23, 0.035, 0.01)
    if (city)
      for (let j = 0; j < 3; j++) {
        const y = -3 - j * 4.7
        cube(balcony, wall, 0, y, 0, 4.3, 0.23, 2)
        cube(balcony, trim, 0, y + 1.2, -1, 4.2, 0.078, 0.08)
        cube(balcony, window, 0, y + 2, -0.021, 1.3, 3.5, 0.12)
        for (let k = -4; k <= 4; k++) cube(balcony, steel, k * 0.5, y + 0.62, -1, 0.046, 1.14, 0.046)
        for (let s of [-1, 1]) cube(balcony, wall, s * 2, y - 2.25, 0, 0.35, 4.5, 0.55)
      }
  }
  if (['thermal', 'brussels', 'gallery'].includes(design.style)) {
    for (let i = 0; i < 5; i++) cube(scene, pale, -6, -1.5 - i * 1.16, 3.5, 2.4, 0.32, 1.2 + i * 1.44)
  }
}
export function reefGarden(world) {
  const { scene, sea, reefRocks } = world
  if (!reefRocks) return
  const colors = [0xd85e29, 0xe6973c, 0x966842, 0x827445, 0xcd7355]
  const mats = colors.map((c) => sea.mat(c, 0.09, 0.11))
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
