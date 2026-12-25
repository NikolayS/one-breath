import assert from 'node:assert/strict'
import * as T from 'three'
import { sites } from '../src/world.ts'
import { randGen, V } from '../src/ocean.ts'
import { kelp } from '../src/kelp.ts'
import { avalonStation } from '../src/avalon.ts'
import { bottom, habitat } from '../src/habitat.ts'
import { casinoDepth, casinoMarkers, casinoClumps } from '../src/catalina-bed.ts'

const position=V(), aim=V(), ray=new T.Raycaster(), direction=V()
let views=0, highBudget=0, lowBudget=0
for(const low of [true,false]) for(const target of [5,10,15,20]){
  const scene=new T.Scene()
  const camera=new T.PerspectiveCamera(52,1,.02,160)
  const world={
    scene,camera,dive:{site:sites[39],target},low,
    sea:{u:{},reefMaterial:()=>new T.ShaderMaterial()},
    shoreFloor:undefined as undefined | ((x:number,z:number)=>number),
    clearReef:undefined as undefined | ((eye:T.Vector3,aim:T.Vector3)=>void)
  }
  kelp(world,randGen(613*39))
  scene.updateMatrixWorld()
  assert.ok(world.shoreFloor && world.clearReef)
  const bed=scene.children[0] as T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
  const fixture=scene.getObjectByName('Avalon Underwater Park') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  const kelps=scene.getObjectByName('Giant kelp') as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  const terrain=scene.children.filter(i=>i!==kelps)
  assert.ok(bed && fixture && kelps)
  const lobster = scene.getObjectByName('California spiny lobster')
  if (target <= 15) {
    assert.ok(lobster instanceof T.Mesh)
    const shell = lobster.geometry.attributes
    assert.equal(shell.part.count, shell.position.count)
    const {x,y,z} = lobster.position
    assert.ok(y < -2 && Math.abs(y + world.shoreFloor(x,z) - .089) < 1e-4)
  } else assert.equal(lobster, undefined)
  assert.equal(scene.children.length,target <= 15 ? 6 : 4)
  assert.equal(bed.material,fixture.material)
  assert.equal(bed.material.side,T.FrontSide)
  assert.ok(kelps.geometry.index?.array instanceof Uint16Array)
  const triangles=scene.children.reduce((total,m)=>{
    assert.ok(m instanceof T.Mesh)
    const triangles=(m.geometry.index?.count ?? m.geometry.attributes.position.count)/3
    return total+triangles*(m instanceof T.InstancedMesh?m.count:1)
  },0)
  if(low) lowBudget=Math.max(lowBudget,triangles)
  else highBudget=Math.max(highBudget,triangles)
  assert.ok(triangles<(low?45000:135000))
  const site=(issue:string)=>`${issue}, target ${target} m, ${low?'low':'high'}`
  const carpet=bed.geometry.attributes
  for(let i=0;i<carpet.position.count;i++){
    position.fromBufferAttribute(carpet.position,i)
    assert.ok(position.y< -3.27 && carpet.normal.getY(i)>0)
    assert.ok(Math.abs(position.y+world.shoreFloor(position.x,position.z))<1e-5)
    if(Math.hypot(position.x,position.z+.49)<1.9)assert.ok(-position.y>target+1.87,site('plate clearance'))
  }
  // Changing line station changes the perspective of the same two park landmarks.
  const {bronze,boat}=casinoMarkers(target)
  const onRock=casinoDepth(target,bronze.x,bronze.z),onSand=casinoDepth(target,boat.x,boat.z)
  assert.ok(onRock>11.5 && onRock<13.8 && onSand>18 && onSand<20)
  if(target>5){
    const shift=avalonStation(target).stairs-avalonStation(target-5).stairs
    assert.ok(Math.abs(casinoDepth(target,-2.3,-5)-casinoDepth(target-5,-2.3,shift-5))<1e-6)
  }
  const {blade,position:p,rootY,uv,trait}=kelps.geometry.attributes
  let holdfasts=0, forks=0
  for(let i=0;i<p.count;i++){
    if(blade.getY(i)<0)continue
    position.fromBufferAttribute(p,i)
    assert.ok(position.x< -3.6,site('kelp in blue channel'))
    if(blade.getX(i)!==0||uv.getY(i)!==-1||uv.getX(i)!==0)continue
    // Main stipes and the forks from their base. Blades have a seed.
    const fork=blade.getY(i)===Math.fround(.54)
    if(trait.getX(i)!==0||!fork&&blade.getY(i)!==Math.fround(.56))continue
    assert.ok(Math.abs(position.y-rootY.getX(i))<1e-5)
    ray.set(V(position.x,0,position.z),V(0,-1,0))
    ray.far=40
    const hit=ray.intersectObject(bed,false)[0]
    assert.ok(hit && hit.point.y>=position.y,site('floating kelp holdfast'))
    if(fork)forks++
    else holdfasts++
  }
  assert.equal(holdfasts,casinoClumps(target,low).length)
  assert.equal(forks,low?0:holdfasts/3)
  for(const drop of [0,.67]) for(const radius of [3.9,6.2,11]){
    aim.set(.35,-target-drop,-.49)
    for(let i=0;i<72;i++){
      const a=i*Math.PI/36
      position.set(radius*Math.sin(a),0,radius*Math.cos(a))
      position.y=Math.max(aim.y-.77,.57-world.shoreFloor(position.x,position.z))
      camera.fov=52
      const h=position.distanceTo(aim)*Math.tan(T.MathUtils.degToRad(camera.fov/2))
      world.clearReef(position,aim)
      ray.far=position.distanceTo(aim)
      assert.ok(Math.abs(h-ray.far*Math.tan(T.MathUtils.degToRad(camera.fov/2)))<1e-5)
      ray.set(aim,direction.subVectors(position,aim).normalize())
      const hits=ray.intersectObjects(terrain,false)
      assert.ok(!hits.length,site(`camera crossed ${hits[0]?.object.name||hits[0]?.object.type} at ${i*5}°, ${radius} m, ${drop} m drop`))
      views++
    }
  }
}
console.log(`Avalon · four stations · anchored fronds · ${views} clear turn views · peak triangles low ${lowBudget}, high ${highBudget}`)

// The free-swim camera can travel beyond the 24 m swimming radius.
// Check every vertex in reach, including the instanced boulders, the
// memorial and the wreck. The trailing lens allows .75 m while sliding.
for(const low of [true,false]){
  const scene=new T.Scene()
  habitat({scene,low,zone:4,dive:{site:sites[39],target:10},sea:{u:{},reefMaterial:()=>new T.ShaderMaterial()}})
  scene.updateMatrixWorld()
  const transform=new T.Matrix4()
  let plaque=0,hull=0,minGap=Infinity
  for(const object of scene.children){
    if(object.name==='Giant kelp')continue
    assert.ok(object instanceof T.Mesh)
    const {position:p,uv}=object.geometry.attributes
    if(object===scene.children[0]) {
      const bounds=new T.Box3().setFromObject(object)
      assert.ok(bounds.max.x>47 && bounds.min.z< -47)
    }
    transform.identity()
    for(let i=0;i<(object instanceof T.InstancedMesh?object.count:1);i++){
      if(object instanceof T.InstancedMesh)object.getMatrixAt(i,transform)
      transform.premultiply(object.matrixWorld)
      for(let j=0;j<p.count;j++){
        position.fromBufferAttribute(p,j).applyMatrix4(transform)
        if(Math.hypot(position.x,position.z)>29) continue
        if(uv?.getY(j)===2)hull++
        if(uv?.getY(j)===4)plaque++
        const eye=.75-bottom(position.x,position.z,4)
        minGap=Math.min(minGap,eye-position.y)
      }
    }
  }
  assert.ok(hull>500 && plaque>500 && minGap>.48)
  const rocks=scene.children.filter(o=>o.name!=='Giant kelp')
  let passes=0
  for(const [x,z] of [[-4.2,.9],[-5,18],[-2.9,1.9],[-6.1,2.34],[-3.5,2.65],[3,3.99],[-7.1,-1.2]]){
    aim.set(x,1.82-bottom(x,z,4),z)
    for(let j=0;j<48;j++)for(const y of [-2,.32,2]){
      const a=2*Math.PI*j/48
      position.set(x+Math.cos(a)*3.7,aim.y+y,z+Math.sin(a)*3.7)
      position.y=Math.max(position.y,.75-bottom(position.x,position.z,4))
      ray.far=position.distanceTo(aim)
      ray.set(aim,direction.subVectors(position,aim).normalize())
      assert.equal(ray.intersectObjects(rocks,false).length,0)
      passes++
    }
  }
  console.log('Avalon survey · minimum vertex clearance',minGap.toFixed(2),'m · clear camera paths',passes)
}
