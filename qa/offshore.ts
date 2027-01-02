import assert from 'node:assert/strict'
import * as T from 'three'
import { offshore, offshoreRelief } from '../src/offshore.ts'

const sites=[6,8,10,13,14,21,26,40,71]
const ray=new T.Raycaster()
let views=0
for(const id of sites) for(const low of [true,false]) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(52,1,.02,160)
  const world = {
    dive:{site:{id}}, low, scene, camera,
    sea:{reefMaterial:()=>new T.ShaderMaterial({side:T.DoubleSide})},
    clearReef:undefined as undefined | ((position:T.Vector3,target:T.Vector3)=>void)
  }
  offshore(world)
  assert.equal(scene.children.length,id===40||id===71?2:1)
  const terrain=scene.children[0] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>
  const geometry=terrain.geometry
  const vertex=geometry.getAttribute('position')
  assert.ok(geometry.index && geometry.index.count/3 <= (low ? 5200 : 17000))
  assert.equal(vertex.count,geometry.getAttribute('lightAccess').count)
  if([8,10,13,14].includes(id)) {
    const uv=geometry.getAttribute('uv')
    assert.equal(uv.count,vertex.count)
    assert(terrain.material.defines.WALL_GROWTH)
    // A continuous drop past the 20 m line. The old skirt ran off
    // into the haze here, leaving the overhang hanging by itself.
    let toes=0, fans=0, sponges=0
    for(let i=0;i<vertex.count;i++){
      const y=vertex.getY(i), kind=uv.getX(i)
      if(kind===1) fans++
      if(kind===2) sponges++
      if(!kind && y< -24 && y> -28 && Math.hypot(vertex.getX(i),vertex.getZ(i))<15) toes++
    }
    assert(toes && fans && sponges, id+' incomplete wall')
    if(id===13) assert(sponges>fans)
    else assert(fans>sponges)
  }
  if(id===40) {
    const ledges=scene.getObjectByName('Crater ledges') as T.InstancedMesh
    const m=new T.Matrix4(), p=new T.Vector3(), points=new Set<string>()
    for(let i=0;i<vertex.count;i++) points.add(p.fromBufferAttribute(vertex,i).toArray().join())
    for(let i=0;i<ledges.count;i++){
      ledges.getMatrixAt(i,m)
      assert(points.has(p.setFromMatrixPosition(m).toArray().join()),'Floating basalt')
      assert(p.x+m.getMaxScaleOnAxis() < -6.1,'Molokini orbit obstructed')
    }
    ledges.dispose()
    ledges.geometry.dispose()
  }
  for(let i=0;i<vertex.count;i++){
    assert.ok(Number.isFinite(vertex.getY(i)) && vertex.getY(i)<-1)
    assert.ok(Math.hypot(vertex.getX(i),vertex.getZ(i))>7.4)
  }
  assert.ok(world.clearReef)
  for(const depth of [4,9,17]) for(let i=0;i<24;i++){
    const a=i*Math.PI/12
    const origin=new T.Vector3(0,-depth,0)
    const position=new T.Vector3(13*Math.cos(a),1.5-depth,13*Math.sin(a))
    camera.fov=52
    const height=position.distanceTo(origin)*Math.tan(T.MathUtils.degToRad(camera.fov/2))
    world.clearReef(position,origin)
    ray.far=position.distanceTo(origin)
    ray.set(origin,position.sub(origin).normalize())
    assert.equal(ray.intersectObject(terrain).length,0,`site ${id} at ${depth} m, angle ${a}`)
    assert.ok(Math.abs(ray.far*Math.tan(T.MathUtils.degToRad(camera.fov/2))-height)<1e-5)
    views++
  }
  terrain.material.dispose()
  geometry.dispose()
}
assert.equal(offshoreRelief(23,false),undefined)
console.log(`Offshore relief · ${sites.length} sites · 2 detail levels · ${views} clear views`)
