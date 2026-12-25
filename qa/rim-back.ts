// bun qa/rim-back.ts
// The rim of the Blue Hole fades into the water overhead. A face that shows
// its back to the diver on the line is no rock: it hangs beside the wall as
// a loose bright triangle.
import assert from 'node:assert/strict'
import * as T from 'three'
import { archReef } from '../src/arch.ts'
import { dahabAxis } from '../src/reef-light.ts'

for (const low of [false, true]) {
  const scene = new T.Scene(), sea: any = { u: { sceneDepth: { value: null } }, reefMaterial: () => new T.ShaderMaterial({ side: T.DoubleSide, uniforms: {} }) }
  const reef = archReef({ scene, sea, low, dive: { site: { id: 1 } } } as any, dahabAxis)
  scene.updateMatrixWorld(true)
  const rim = reef.children.find((o: T.Object3D) => o.name === 'Refracting rim') as T.Mesh<T.BufferGeometry, T.Material>
  assert(rim, 'Missing rim')
  const { position } = rim.geometry.attributes, index = rim.geometry.index!
  const [a, b, c, n, eye] = Array.from({ length: 5 }, () => new T.Vector3())
  let loose = 0, worst = 0
  for (let depth = 2; depth <= 14; depth++) for (let i = 0; i < index.count; i += 3) {
    if (rim.material.side === T.FrontSide) break
    ;[a, b, c].forEach((corner, k) => corner.fromBufferAttribute(position, index.getX(i + k)).applyMatrix4(rim.matrixWorld))
    n.crossVectors(b.clone().sub(a), c.clone().sub(a))
    eye.set(0, -depth, -.49).sub(a)
    // Square degrees the back of this face covers for the diver. A stone
    // above 1.2 m has already faded out.
    const size = -n.dot(eye) / 2 / eye.length() ** 3 * (180 / Math.PI) ** 2
    if (size > .5 && Math.min(a.y, b.y, c.y) < -1.2) { loose++; worst = Math.max(worst, size) }
  }
  assert.equal(loose, 0, `${low ? 'Low' : 'High'}: the rim shows ${loose} backs between 2 and 14 m, up to ${worst.toFixed(1)} square degrees`)
}
console.log('PASS · Rim · no face of the Blue Hole shows its back to the line')
