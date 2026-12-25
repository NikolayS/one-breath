// Rendered contact and scale checks for the Cove and Casino Point.
import assert from 'node:assert/strict'
import * as T from 'three'
import { Part } from '../src/california-benthos.ts'
import { kelp } from '../src/kelp.ts'
import { randGen, V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'

let checks=0,maxGap=0,peakHigh=0,peakLow=0
for(const low of [false,true])for(const id of [30,39]) {
  const park=id===39
  const scene=new T.Scene()
  kelp({scene,low,dive:{site:sites[id],target:10},sea:{u:{},reefMaterial:()=>new T.ShaderMaterial()}},randGen(613*id))
  scene.updateMatrixWorld()
  const patch=scene.getObjectByName('California rockpool')
  const lobster=scene.getObjectByName('California spiny lobster')
  assert(patch instanceof T.Mesh && lobster instanceof T.Mesh)
  const {position:p,part}=patch.geometry.attributes, idx=patch.geometry.index
  assert(idx.array instanceof Uint16Array && part.count===p.count)
  assert.equal(patch.geometry.groups.length,0)
  assert(idx.count/3<(low?5800:16000))
  if(low)peakLow=Math.max(peakLow,idx.count/3)
  else peakHigh=Math.max(peakHigh,idx.count/3)

  // Reject leftover spiny urchins in the old lobster den by checking
  // that the two outer flanks now contain only the shelter itself.
  const den=lobster.geometry.attributes
  for(let i=0;i<den.position.count;i++){
    const x=den.position.getX(i), z=den.position.getZ(i)
    if(Math.abs(x)>.139 && z<.16)assert.equal(den.part.getX(i),0)
  }

  const ranges=new Map<Part,T.Box3>()
  const v=V()
  for(let i=0;i<p.count;i++){
    const tag=part.getX(i)
    if(!ranges.has(tag))ranges.set(tag,new T.Box3())
    ranges.get(tag).expandByPoint(v.fromBufferAttribute(p,i))
  }
  const width=(tag:Part)=>ranges.get(tag).getSize(V()).x
  assert(width(Part.Shell)>.15 && width(Part.Shell)<.18)
  assert(width(Part.OrangeStar)>.18 && width(Part.OrangeStar)<.24)
  assert(width(Part.MottledStar)>.13 && width(Part.MottledStar)<.2)
  for(const species of [Part.Red,Part.Purple])assert.equal(ranges.has(species),park)
  if(park)assert(width(Part.Red)>.17 && width(Part.Red)<.26)

  // Intersect real triangles, including the coarser mobile surface,
  // rather than merely comparing with the analytic relief function.
  const rock=new T.BufferGeometry()
  rock.setAttribute('position',p)
  const triangles:number[]=[]
  for(let i=0;i<idx.count;i+=3)if(part.getX(idx.getX(i))===Part.Rock)
    triangles.push(idx.getX(i),idx.getX(i+1),idx.getX(i+2))
  rock.setIndex(triangles)
  const shelf=new T.Mesh(rock,new T.MeshBasicMaterial({side:T.DoubleSide}))
  const caster=new T.Raycaster(V(),V(0,-1,0))
  let toes=0,rays=0
  for(let i=0;i<p.count;i++){
    const tag=part.getX(i)
    if(part.getY(i)!==1)continue
    if(tag===Part.Leg){
      // Only the narrow terminal ring of the leg tapers below .2 mm.
      if(!i || part.getY(i-1)===1)continue
      const step=V().fromBufferAttribute(p,i).distanceTo(V().fromBufferAttribute(p,i+1))
      if(step<.0001 || step>.0003)continue
      toes++
    }else if(tag===Part.OrangeStar || tag===Part.MottledStar)rays++
    else continue
    v.fromBufferAttribute(p,i)
    caster.ray.origin.set(v.x,.3,v.z)
    const surface=caster.intersectObject(shelf,false)[0]
    assert.ok(surface)
    const gap=v.y-surface.point.y
    maxGap=Math.max(maxGap,gap)
    assert(gap<=0 && gap>-.017,`contact ${gap} m at ${v.toArray()}`)
    checks++
  }
  assert(toes===8 && rays>=60)
}
console.log('PASS · California reef ·',checks,'rim and toe samples · max air gap',Math.round(maxGap*1000),'mm · peak triangles',peakHigh,peakLow)
