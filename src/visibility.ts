import { Box3, type Camera, DynamicDrawUsage, Frustum, Matrix4, type Object3D, Sphere, Vector3 } from 'three'

export function hasCliff(site) {
  return !site.indoor && !site.pool && site.feature !== 'lighthouse' &&
    ['lake', 'cenote', 'dahab', 'blue', 'reef', 'med'].includes(site.water)
}

// Animals still on their way are hidden. Include them in the draw that warms up
// the opening, or each would hold the picture still on its arrival while the
// driver builds its shader.
export function withVisitors(scene: Object3D, draw: () => void) {
  const coming = scene.children.filter(({ visible, userData }) => !visible && (userData.girth || userData.body))
  for (const animal of coming) animal.visible = true
  try {
    draw()
  } finally {
    for (const animal of coming) animal.visible = false
  }
}

// An invisible parent may defer a GPU upload. Preserve its pending
// range when a second camera change arrives before the next draw.
function changed(attr, start, end) {
  for (const range of attr.updateRanges) {
    start = Math.min(start, range.start)
    end = Math.max(end, range.start + range.count)
  }
  attr.clearUpdateRanges()
  attr.addUpdateRange(start, end - start)
  attr.needsUpdate = true
}

// The school rewrites every matrix each frame. Pack the visible members
// in place after that animation, keeping the original tail phase as an
// explicit attribute, independent of who else has left the camera view.
// A gait written along with the matrices moves with its owner.
function fish(mesh) {
  const matrices = mesh.instanceMatrix,
    { fishId: ids, gait } = mesh.geometry.attributes
  const sphere = new Sphere(),
    transform = new Matrix4()
  matrices.setUsage(DynamicDrawUsage)
  ids.setUsage(DynamicDrawUsage)
  return (f) => {
    let n = 0
    for (let i = 0; i < matrices.count; i++) {
      transform.fromArray(matrices.array, i * 16)
      sphere.center.setFromMatrixPosition(transform)
      // Include the bent tip at the widest lateral swing.
      sphere.radius = 0.87 * transform.getMaxScaleOnAxis()
      if (!f.intersectsSphere(sphere)) continue
      ids.array[n] = i
      if (n !== i) {
        matrices.array.copyWithin(n * 16, i * 16, i * 16 + 16)
        gait?.array.copyWithin(n * 4, i * 4, i * 4 + 4)
      }
      n++
    }
    mesh.count = n
    if (n) {
      changed(ids, 0, n)
      if (gait) changed(gait, 0, n * 4)
      changed(matrices, 0, n * 16)
    }
  }
}

// Only opt-in scenery with immutable local transforms. Keep draw order,
// depth, silhouettes, level of detail and normal interpolation unchanged.
// A mesh using gl_InstanceID, instance colours, morphs or a changing index
// buffer must keep its own draw list.
function objects(mesh, margin) {
  const g = mesh.geometry
  if (!g.boundingSphere) g.computeBoundingSphere()
  const attr = mesh.instanceMatrix
  const source = attr.array.slice(),
    matrix = new Matrix4()
  const count = mesh.count
  const volumes = new Array(count)
  for (let i = 0; i < count; i++) {
    const sphere = (volumes[i] = new Sphere().copy(g.boundingSphere))
    sphere.applyMatrix4(matrix.fromArray(source, i * 16))
    sphere.radius += margin
  }
  if (!mesh.boundingSphere) mesh.computeBoundingSphere()
  // Do not let Three compute a smaller bound from just the first
  // frame's visible instances. A subsequent orbit can reveal the rest.
  const last = new Int32Array(count).fill(-1)
  mesh.frustumCulled = false
  attr.setUsage(DynamicDrawUsage)
  return (f, reflection, range?: Sphere) => {
    let n = 0,
      first = count,
      lastChange = -1
    for (let i = 0; i < count; i++) {
      const sphere = volumes[i]
      if (range && !range.intersectsSphere(sphere)) continue
      if (!f.intersectsSphere(sphere) && !reflection?.intersectsSphere(sphere)) continue
      if (last[n] !== i) {
        last[n] = i
        first = Math.min(first, n)
        lastChange = n
        for (let k = 0; k < 16; k++) attr.array[n * 16 + k] = source[i * 16 + k]
      }
      n++
    }
    // An empty instanced draw changes the driver state for the next
    // material. At Dean's that costs more than clipping one small rock.
    // Slot zero still holds a real source transform, outside both views
    // when nothing passed the frustum tests. Never bypass distance LOD.
    mesh.count = n || (mesh.userData.keepDraw && count && !range ? 1 : 0)
    if (lastChange >= 0) {
      changed(attr, first * 16, (lastChange + 1) * 16)
    }
  }
}

// Project a rectangle embedded in a cliff away from the camera. Cull a
// patch only when its *whole* padded box lies behind the rectangle and
// inside all four side planes. Work in rock space so the test follows
// the rotated reef and doesn't depend on the selected camera or FOV.
function rockScreen(screen: {
  z: number, left: number, right: number, bottom: number, top: number,
  nearZ: number, halfWidth: number, minY: number, maxY: number,
}) {
  const { z, left, right, bottom, top, nearZ, halfWidth, minY, maxY } = screen
  const eye = new Vector3(), inverse = new Matrix4()
  let l = 0, r = 0, b = 0, t = 0
  return {
    prepare(camera: Camera, matrix: Matrix4) {
      eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse.copy(matrix).invert())
      if (eye.z < nearZ || Math.abs(eye.x) > halfWidth || eye.y < minY || eye.y > maxY) return false
      const distance = eye.z - z
      l = (left - eye.x) / distance
      r = (right - eye.x) / distance
      b = (bottom - eye.y) / distance
      t = (top - eye.y) / distance
      return true
    },
    covers({ min, max }: Box3) {
      if (max.z >= z) return false
      const near = eye.z - max.z
      // The top plane slopes down for an eye above the rectangle,
      // so the far upper corners must fit too.
      return min.x > eye.x + near * l && max.x < eye.x + near * r &&
        min.y > eye.y + near * b && max.y < eye.y + (t < 0 ? eye.z - min.z : near) * t
    },
  }
}

// Adjacent triangles in a strip generally share a small box. Test these
// boxes in local space and stream only the indices. The more expensive
// position, normal, UV and species buffers remain resident on the GPU.
function patches(mesh, margin) {
  const g = mesh.geometry,
    attr = g.index
  const pos = g.attributes.position,
    source = attr.array.slice()
  const size = 3 * (g.attributes.species ? 96 : 36)
  const screen = mesh.userData.rockScreen && rockScreen(mesh.userData.rockScreen)
  const count = Math.ceil(source.length / size)
  const boxes = new Array(count),
    last = new Int32Array(count).fill(-1)
  const point = new Vector3()
  for (let i = 0; i < count; i++) {
    const box = (boxes[i] = new Box3())
    const end = Math.min(source.length, (i + 1) * size)
    for (let j = i * size; j < end; j++) box.expandByPoint(point.fromBufferAttribute(pos, source[j]))
    box.expandByScalar(margin)
  }
  attr.setUsage(DynamicDrawUsage)
  return (f, reflection, range: Sphere | null, camera: Camera) => {
    const occlude = screen && !reflection && screen.prepare(camera, mesh.matrixWorld)
    let n = 0,
      cursor = 0,
      start = source.length,
      end = 0
    for (let i = 0; i < count; i++) {
      const box = boxes[i]
      if (range && !range.intersectsBox(box)) continue
      if (!f.intersectsBox(box) && !reflection?.intersectsBox(box)) continue
      if (occlude && screen.covers(box)) continue
      const from = i * size,
        len = Math.min(size, source.length - from)
      if (last[n] !== i) {
        last[n] = i
        attr.array.set(source.subarray(from, from + len), cursor)
        start = Math.min(cursor, start)
        end = cursor + len
      }
      cursor += len
      n++
    }
    if (end > start) {
      changed(attr, start, end)
    }
    g.setDrawRange(0, cursor)
  }
}

// Static geometry can also be seen in the water. Test both camera cones
// before rendering either pass, so the mirror never loses a tree or ledge.
export function sceneryView(scene) {
  const draws = []
  scene.traverse((mesh) => {
    const pad = mesh.userData.sceneryMargin
    if (!mesh.isMesh) return
    const g = mesh.geometry
    if (mesh.isInstancedMesh && g.attributes.fishId) draws.push({ mesh, update: fish(mesh) })
    if (pad === undefined) return
    if (mesh.isInstancedMesh) {
      if (mesh.instanceColor || mesh.morphTexture || mesh.material.vertexShader?.includes('gl_InstanceID'))
        return
      draws.push({ mesh, update: objects(mesh, pad) })
    } else if (g.index && g.index.count > 4000 && g.drawRange.count === Infinity) {
      draws.push({ mesh, update: patches(mesh, pad) })
    }
  })
  if (!draws.length) return null
  const view = new Matrix4(),
    local = new Matrix4()
  const flip = new Matrix4().makeScale(1, -1, 1)
  const range = new Sphere()
  const f = new Frustum(),
    reflected = new Frustum()
  return (camera, mirror = false, dryLens = false) => {
    camera.updateMatrixWorld()
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    for (const { mesh, update } of draws) {
      if (!mesh.visible) continue
      mesh.updateWorldMatrix(true, false)
      f.setFromProjectionMatrix(local.multiplyMatrices(view, mesh.matrixWorld))
      const both = mirror && mesh.layers.isEnabled(1)
      if (both)
        reflected.setFromProjectionMatrix(local.multiplyMatrices(view, flip).multiply(mesh.matrixWorld))
      // For a dry lens the surface pass transmits exp(-2.63 * path).
      // Beyond 3.8 m below sea level even a vertical ray has no visible
      // contribution. Replace the far plane with that bound, expressed
      // in each mesh's local frame. Keep mirror layers and fish intact.
      if (dryLens && !both && !mesh.geometry.attributes.fishId) {
        const m = mesh.matrixWorld.elements
        f.planes[4].setComponents(m[1], m[5], m[9], m[13] + 3.8).normalize()
      }
      // Test whole clumps and contiguous patches, including their
      // margins. Use the eye rather than diver depth so a free camera,
      // photo zoom and a replay seek all restore the correct detail.
      const limit = !both && mesh.userData.detailRange
      if (limit) {
        range.center.setFromMatrixPosition(camera.matrixWorld)
        range.radius = limit * Math.max(1, camera.zoom)
        range.applyMatrix4(local.copy(mesh.matrixWorld).invert())
      }
      update(f, both ? reflected : null, limit ? range : null, camera)
    }
  }
}
