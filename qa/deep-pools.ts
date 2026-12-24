// The batched room excludes the swimmer, safety divers and moving line.
import assert from 'node:assert/strict'
import * as T from 'three'
import { chamber } from '../src/architecture.ts'
import { Sea } from '../src/ocean.ts'
import { lining } from '../src/pools.ts'
import { sites } from '../src/world.ts'

const venues=sites.filter(s=>s.indoor)
let maxDraws=0, maxTriangles=0, count=0
for(const site of venues) for(const low of [true,false]) {
  const scene=new T.Scene()
  const sea=Object.assign(Object.create(Sea.prototype),{mats:new Map(),u:{}})
  const design=site.design
  assert(lining[design.style],site.name+' missing lining')
  chamber({scene,sea,low,dive:{site}})
  let triangles=0, draws=0, bottom=0
  const bounds=new T.Box3().setFromObject(scene,true)
  const used=new Set<T.Material>()
  scene.traverse(obj=>{
    if(!(obj instanceof T.Mesh)) return
    const geom=obj.geometry
    if(obj.material.uniforms.moduleSize) {
      geom.computeBoundingBox()
      bottom=geom.boundingBox.min.y
    }
    triangles+=geom.index.count/3
    draws++
    assert(!used.has(obj.material),site.name+' split a material batch')
    used.add(obj.material)
    geom.dispose()
  })
  used.forEach(material=>material.dispose())
  assert(Math.abs(bottom+site.max)<.001,site.name+' misplaced bottom at '+bottom)
  assert(bounds.max.y<=.002,site.name+' submerged scenery protrudes by '+bounds.max.y)
  if(site.id===64) assert(Math.abs(bounds.max.z-18)<.001,'TODI radius')
  maxDraws=Math.max(maxDraws,draws)
  maxTriangles=Math.max(maxTriangles,triangles)
  count++
  assert(draws<=12 && triangles<=32000,site.name+' exceeded the static room budget')
}
assert.equal(venues.length,Object.keys(lining).length,'Missing or unused venue finish')
console.log(count,'rooms, peak',maxDraws,'draws and',maxTriangles,'triangles')
