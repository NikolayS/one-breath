// Compare the playable and photographic Triakis meshes in metres.
import assert from 'node:assert/strict'
import * as T from 'three'
import { leopardShark } from '../src/leopard-shark.ts'
import { animalSize } from '../src/wildlife.ts'

for (const low of [true, false]) {
  const root = new T.Group()
  const cast = new T.Vector4()
  const swim = leopardShark({low, sea:{u:{}}, sharkCast:[cast]},root)
  const skin = root.children[0]
  assert(root.children.length===1 && skin instanceof T.Mesh)
  const g = skin.geometry
  const {position,part,section,normal}=g.attributes
  const bounds = new T.Box3().setFromObject(root).getSize(new T.Vector3())
  assert(Math.abs(bounds.x-animalSize('Leopard shark').length)<.02)
  assert(bounds.z>.48 && bounds.z<.51)
  assert.equal(position.count,section.count)
  assert.equal(position.count,part.count)
  assert(g.index.count/3 <= (low?2800:7600))
  for (const v of [position,section,part,normal]) assert(v.array.every(Number.isFinite))

  // Paired pectorals, two dorsals and the taller upper caudal lobe.
  let left=0,right=0,first=0,second=0,upper=0,lower=0
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i)
    if (part.getX(i)===2 && x>-.3) {
      left=Math.min(left,z)
      right=Math.max(right,z)
    }
    if (part.getX(i)!==1) continue
    if (x< -1) {
      upper=Math.max(upper,y)
      lower=Math.min(lower,y)
    } else if (x<-.5) second=Math.max(second,y)
    else first=Math.max(first,y)
  }
  assert(left<-.44 && Math.abs(left+right)<1e-4)
  assert(first>second && second>.21 && upper>1.6*-lower && lower<-.15)

  const values = () => ['beat','power','turn','trim'].map(key=>skin.material.uniforms[key].value)
  swim(5,.18)
  const saved = values(), shadow = cast.clone()
  assert.equal(cast.w,1)
  assert(cast.toArray().every(Number.isFinite))
  swim(5,.18,.9)
  assert(values()[1]>saved[1])
  swim(18,-.17)
  assert(values()[2]*saved[2]<0)
  assert(Math.abs(cast.z-shadow.z)>.002)
  swim(5,.18)
  assert.deepEqual(values(),saved)
  assert.deepEqual(cast,shadow)
  console.log('Leopard shark',low?'low':'high',bounds.toArray(),g.index.count/3,'triangles')
}
