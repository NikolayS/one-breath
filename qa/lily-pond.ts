import assert from 'node:assert/strict'
import * as T from 'three'
import { bankRadius } from '../src/drift.ts'
import { randGen, Sea } from '../src/ocean.ts'
import { lilyPond } from '../src/lily-pond.ts'

for (const low of [true,false]) {
  const scene = new T.Scene()
  const sea = Object.assign(Object.create(Sea.prototype), {mats:new Map(), u:{}})
  const random = randGen(76), expected = randGen(76)
  lilyPond({scene,sea,low},random)
  for(let i=0;i<46*7;i++) expected()
  assert.equal(random(),expected(),'Site random stream changed')
  const [leaves,stems,flowers,centres] = scene.children as T.InstancedMesh[]
  assert.equal(scene.children.length,4)
  assert.equal(leaves.count,stems.count)
  assert.equal(flowers.count,8*centres.count)
  assert(centres.count>0)
  let floating=0
  for (let i=0;i<leaves.count;i++) {
    const point=(mesh:T.InstancedMesh)=>{
      const m=new T.Matrix4()
      mesh.getMatrixAt(i,m)
      return new T.Vector3().setFromMatrixPosition(m)
    }
    const p=point(leaves)
    assert(p.equals(point(stems)))
    assert(Math.hypot(p.x,p.z)>5 && Math.hypot(p.x,p.z)<bankRadius(36)-.65)
    if(p.y>0) floating++
  }
  assert(floating>leaves.count*.7 && floating<leaves.count)
  console.log(`Carwash · ${floating}/${leaves.count} surface pads · ${centres.count} flowers · four draws`)
}
