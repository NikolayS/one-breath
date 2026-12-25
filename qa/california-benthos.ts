// Rendered contact and scale checks for the Cove and Casino Point.
import assert from 'node:assert/strict'
import * as T from 'three'
import { crabRetreat, Part, rockpool } from '../src/california-benthos.ts'
import { Lobster, lobsterDen } from '../src/spiny-lobster.ts'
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
  assert(idx.count/3<(low?4500:13800))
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

  // Backed in under the lip, the shell stays clear of the stone above and
  // below. Looking up from open water, the first face always points down.
  let sheltered=0
  for(let i=0;i<p.count;i++){
    if(part.getX(i)!==Part.Shell)continue
    v.fromBufferAttribute(p,i).add(V(crabRetreat[0],0,crabRetreat[1]))
    caster.set(v,V(0,1,0))
    const roof=caster.intersectObject(shelf,false)[0]
    if(roof){assert(roof.face.normal.y<0,'crab entered the boulder');sheltered++}
    caster.set(v,V(0,-1,0))
    assert(caster.intersectObject(shelf,false)[0],'crab left the ledge')
  }
  assert(sheltered>(low?8:30),'crab stays in the open')
  denCheck(lobster,low)
}

// Panulirus: ten clawless legs that stand on the drawn rock, six tail plates,
// horns ahead of the eyes and feelers longer than the animal.
function denCheck(lobster:T.Mesh,low:boolean) {
  const {position:p,part,rig,normal,glow}=lobster.geometry.attributes, idx=lobster.geometry.index
  const triangles=idx.count/3
  assert(triangles<(low?3700:11900) && idx.array instanceof Uint16Array)
  for(const a of [p,normal,glow,rig])assert((a.array as Float32Array).every(Number.isFinite))
  const rock=new T.BufferGeometry(), faces:number[]=[]
  rock.setAttribute('position',p)
  for(let i=0;i<idx.count;i+=3)if(part.getX(idx.getX(i))===Lobster.Rock)faces.push(idx.getX(i),idx.getX(i+1),idx.getX(i+2))
  rock.setIndex(faces)
  const stone=new T.Mesh(rock,new T.MeshBasicMaterial({side:T.DoubleSide})), ray=new T.Raycaster()
  const v=V(), n=V(), feet=new Set<number>(), body=new T.Box3(), eyes=new T.Box3(), feeler=new T.Box3()
  let horn=-1, shell=0, outward=0, belly=Infinity, plates=0
  for(let i=0;i<p.count;i++){
    const kind=part.getX(i), f=part.getY(i)
    v.fromBufferAttribute(p,i)
    n.fromBufferAttribute(normal,i)
    if(kind===Lobster.Carapace || kind===Lobster.Fan)body.expandByPoint(v)
    if(kind===Lobster.Eye)eyes.expandByPoint(v)
    if(kind===Lobster.Flagellum)feeler.expandByPoint(v)
    if(kind===Lobster.Spine && v.y>.09 && v.z>.11)horn=Math.max(horn,v.z)
    if(kind===Lobster.Carapace && f>.05 && f<.95){
      shell++
      if(n.x*v.x+n.y*(v.y-.055)>0)outward++
      belly=Math.min(belly,v.y)
    }
    // Each plate has one hooked point on this side at its front row.
    if(kind===Lobster.Tergite && f===0 && part.getZ(i)===-1)plates++
    if(kind!==Lobster.Leg || rig.getY(i)!==3 || f!==1)continue
    // The toe is planted: no weight from the moving body reaches it.
    assert.equal(rig.getX(i),0)
    ray.set(V(v.x,v.y+.012,v.z),V(0,-1,0))
    const floor=ray.intersectObject(stone,false)[0]
    assert(floor && v.y<=floor.point.y+1e-4 && v.y>floor.point.y-.004,'lobster toe left the rock')
    feet.add(rig.getW(i))
  }
  const size=body.getSize(V()).z
  assert.equal(feet.size,10)
  assert.equal(plates,6)
  assert(size>.27 && size<.34 && belly>.015,'body out of scale or dragging')
  assert(outward>.97*shell,'carapace is wound inside out')
  assert(horn>eyes.max.z+.012 && eyes.max.x-eyes.min.x>.05,'horns shield both eyes')
  assert(feeler.max.z-.16>size,'feelers should outreach the body')
}
// Every dive builds its own geometry and texture, which its scene releases.
// Only the solved light may be reused, and only for exactly the same rock.
function ledges(low:boolean,lift=0) {
  const scene=new T.Scene(), world={scene,low,dive:{site:sites[39],target:10},sea:{u:{}}}
  lobsterDen(world,{value:null},0,0,0,-1.12)
  rockpool(world,{value:null},(x,z)=>-10+.1*x+lift*(z+1.95))
  return scene.children.map(o=>{
    assert(o instanceof T.Mesh && o.material instanceof T.ShaderMaterial)
    const map=o.material.uniforms.shade.value
    assert(map instanceof T.DataTexture)
    return {geometry:o.geometry,map,glow:Array.from(o.geometry.attributes.glow.array as Float32Array),texels:Array.from(map.image.data as Uint8Array)}
  })
}
for(const low of [false,true]) {
  const first=ledges(low), again=ledges(low)
  first.forEach((a,i)=>{
    const b=again[i]
    assert(a.geometry!==b.geometry && a.map!==b.map,'scenes must not share GPU resources')
    assert.deepEqual(a.glow,b.glow)
    assert.deepEqual(a.texels,b.texels)
    assert(a.glow.every(v=>Number.isFinite(v) && v>=0 && v<1.6))
    // Shelter and open rock both exist in the solved light.
    assert(a.texels.some((v,k)=>k%4===1 && v<20) && a.texels.some((v,k)=>k%4===1 && v>235))
  })
  // Other terrain under the skirt must not receive the remembered light,
  // and returning to the first terrain must give the first answer.
  const moved=ledges(low,1.5)[1], back=ledges(low)[1]
  assert.notDeepEqual(moved.geometry.attributes.position.array,first[1].geometry.attributes.position.array)
  assert.notDeepEqual(moved.glow,first[1].glow,'stale light on new terrain')
  assert.deepEqual(back.glow,first[1].glow)
  assert.deepEqual(back.texels,first[1].texels)
}
console.log('PASS · California reef ·',checks,'rim and toe samples · max air gap',Math.round(maxGap*1000),'mm · peak triangles',peakHigh,peakLow)
