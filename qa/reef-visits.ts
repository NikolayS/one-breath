// bun qa/reef-visits.ts
import assert from 'node:assert/strict'
import * as T from 'three'
import { fishSchool } from '../src/fish-school.ts'
import { V, randGen, Sea } from '../src/ocean.ts'
import { shoalRoute, stationPass } from '../src/shoals.ts'
import { waterDay } from '../src/water-day.ts'
import { sites } from '../src/world.ts'
import { studies } from '../src/field-study.ts'
import { localReef } from '../src/reef-visits.ts'

const regional = [8,9,21,28,29,35,42,43,44,45,46,47]
for (const id of regional) {
  assert(studies[id].length>=2,sites[id].name)
  const visit = waterDay(sites[id],4)
  assert(visit && visit.phase>0)
}

const point=V(), previous=V(), manta=V()
for (const id of [8,9,29,43,44,45,46,47]) {
  for (const visit of [0,1,2,7]) {
    const rng=randGen(122+id), path=shoalRoute(id,visit,visit===7)
    const extent=new T.Box3()
    for (let i=0;i<128;i++) {
      const m={a:rng(), b:rng(), c:rng(), e:rng(), f:rng(), lane:i%4}
      for (let t=0;t<110;t+=.73) {
        path(t,m,point)
        assert(point.y<-.5 && point.y>-sites[id].max)
        assert(Math.hypot(point.x,point.z)>1.5, sites[id].name+' crowding the line')
        previous.copy(point)
        path(t+1/60,m,point)
        assert(point.distanceTo(previous)<.05,sites[id].name+' discontinuity')
        path(t,m,point)
        assert.deepEqual(point,previous,'seeking changed the school')
        if (!t) extent.expandByPoint(point)
      }
      if (id===43 && m.lane<2) {
        stationPass(9,manta)
        path(9,m,point)
        assert(point.distanceTo(manta)<.95 && point.y<manta.y)
        stationPass(26,manta)
        path(26,m,point)
        assert(point.distanceTo(manta)>3 && point.y>-10)
      }
    }
    const size=extent.getSize(V())
    if (id===44) assert(size.z>6.5 && size.y<size.z)
    if (id===47) assert(size.y>8 && size.y>size.z)
  }
}

// Measure actual submitted geometry, not just the number of individuals.
// No additional draw for thousands of sardines or for a second shoal.
for (const low of [false,true]) for (const id of regional) {
  const scene=new T.Scene()
  const sea=Object.assign(Object.create(Sea.prototype),{
    u:{dusk:{value:0}, t:{value:4}}, mats:new Map(),
    reefMaterial:()=>new T.ShaderMaterial(),
  })
  const site=sites[id]
  const world={scene,sea,dive:{site},low,waterDay:waterDay(site,1),school:undefined}
  fishSchool(world)
  const school=scene.getObjectByName('School') as T.InstancedMesh
  assert.equal(scene.children.length,1)
  const triangles=school.geometry.index.count/3*school.count
  assert(triangles<(low?81000:185000),site.name+' triangles '+triangles)
  const sample=(t:number)=>{
    world.school(t,4)
    return school.instanceMatrix.array.slice()
  }
  const first=sample(7.49)
  assert.notDeepEqual(sample(43.66),first)
  assert.deepEqual(sample(7.49),first)
  assert.equal(sea.u.t.value,4,'a fish changed the water clock')
  if (id===44 || id===47) {
    const geom=school.geometry, pos=geom.getAttribute('position')
    const bounds=new T.Box3().setFromBufferAttribute(pos as T.BufferAttribute)
    assert(Math.abs(bounds.max.x-bounds.min.x-1.19)<.001, 'fork changed nominal fish length')
    const groups=geom.getAttribute('neighbour')
    if (id===44) {
      const members=new Set(groups.array)
      assert.equal(members.size,4)
      assert(school.count*members.size >= (low?3200:9700))
      // Each fork must follow its own fish when the group fans out.
      const indices=geom.index
      for (let i=0;i<indices.count;i+=3) {
        const fish=groups.getX(indices.getX(i))
        for (const j of [1,2]) assert.equal(groups.getX(indices.getX(i+j)),fish)
      }
    } else {
      assert(!groups)
      // Deep shoulders and a pronounced pinch before the tail.
      const profile=(x:number)=>Array.from({length:pos.count},(_,i)=>Math.abs(pos.getX(i)-x)<.015?pos.getY(i):0)
      assert(Math.max(...profile(-.10))>.15 && Math.max(...profile(.49))<.03)
    }
    assert.equal((school.material as T.ShaderMaterial).uniforms.shoalTime.value,7.49)
    assert(school.count>=(id===44 ? low?800:2300 : low?200:600))
  }
  localReef(world)
  if (id===28) {
    const eels=scene.getObjectByName('Garden eels') as T.InstancedMesh
    const bed=scene.getObjectByName('Amed sand')
    const ray=new T.Raycaster(V(),V(0,-1,0))
    const matrix = new T.Matrix4()
    for (let i=0;i<eels.count;i++) {
      eels.getMatrixAt(i,matrix)
      point.setFromMatrixPosition(matrix)
      ray.ray.origin.copy(point).y+=.5
      const hit=ray.intersectObject(bed)[0]
      assert(hit && hit.distance<=.5 && hit.distance>.37, 'garden eel root above or buried in the sand')
    }
  }
}
console.log('Twelve reef visits, current and station paths, replay, eel colony and both geometry budgets passed')
