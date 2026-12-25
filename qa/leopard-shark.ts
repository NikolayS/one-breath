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
  assert(g.index.count/3 <= (low?2300:7000))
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
  assert(first>second && second>.21 && upper>1.1*-lower && lower<-.15)

  // Landmarks as a fraction of total length, measured from the two reference
  // photographs in profile. Snout tip at 0, tail tip at 1.
  const near=(value: number,target: number,margin: number,label: string) =>
    assert(Math.abs(value-target)<margin, `${label} ${value.toFixed(3)}, expected ${target}`)
  let snout=-9, end=9, eye=0, eyes=0
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i)
    snout=Math.max(snout,x)
    end=Math.min(end,x)
    if (part.getX(i)===3) { eye+=x; eyes++ }
  }
  const along=(x: number) => (snout-x)/(snout-end)
  const pick=(test: (x: number,y: number,z: number,level: number,kind: number)=>boolean) => {
    const found: T.Vector3[]=[]
    for (let i=0;i<position.count;i++) {
      const p=new T.Vector3().fromBufferAttribute(position,i)
      if (test(p.x,p.y,p.z,section.getX(i),part.getX(i))) found.push(p)
    }
    assert(found.length>1)
    return found
  }
  near(along(eye/eyes),.055,.012,'eye')
  const front=pick((x,_y,_z,level,kind)=>kind===1 && x>-.4 && level>0 && level<.05)
  near(along(Math.max(...front.map(p=>p.x))),.305,.03,'first dorsal origin')
  const apex=pick((x,y,_z,_l,kind)=>kind===1 && x>-.4 && y>first-.01)
  near(along(apex[0].x),.40,.03,'first dorsal apex')
  const lobe=pick((x,y,_z,level,kind)=>kind===1 && x< -1 && level< -3 && y<lower+.01)
  near(along(lobe[0].x),.835,.025,'ventral caudal lobe')
  // The rear edge of a pectoral runs nearly square to the trunk.
  const rear=(from: number,to: number) => Math.min(...pick((x,_y,z,_l,kind)=>
    kind===2 && x>-.1 && z>from && z<to).map(p=>p.x))
  assert(Math.abs(rear(.2,.28)-rear(.38,.44))<.07, 'sickle-shaped pectoral')
  // Broad at half span, unlike the narrow fins of an open-water shark.
  const chord=pick((x,_y,z,_l,kind)=>kind===2 && x>-.1 && z>.26 && z<.34)
  const spread=Math.max(...chord.map(p=>p.x))-Math.min(...chord.map(p=>p.x))
  assert(spread>.15 && spread<.27, 'pectoral chord '+spread)
  // The web narrows to a notch ahead of a deeper terminal lobe.
  const web=(from: number,to: number) => {
    const strip=pick((x,_y,_z,level,kind)=>kind===1 && level< -3 && x<from && x>to)
    return Math.max(...strip.map(p=>p.y))-Math.min(...strip.map(p=>p.y))
  }
  assert(web(-1.50,-1.57)>web(-1.42,-1.47), 'missing terminal lobe')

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
