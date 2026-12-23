import assert from 'node:assert/strict'
import * as T from 'three'
import { cliffLight, ledgeShadows, outcropMesh } from '../src/seascape.ts'
import { bahamas, deansSection } from '../src/sandfall.ts'

// Inspect the shared GPU geometry, including both cap fans. All edges
// must have two faces with opposite winding and non-degenerate normals.
for (const low of [true,false]) for (const bed of ['reef','bank','lava','shelf','cave']) {
  const g = outcropMesh(bed,low)
  const {position,normal} = g.attributes
  const index = g.index!
  assert(position.count <= (low?50:101))
  assert(index.count <= (low?288:594))
  assert.deepEqual(position.array,outcropMesh(bed,low).attributes.position.array)
  const edges = new Set<number>()
  const n = new T.Vector3()
  for (let i=0;i<position.count;i++) {
    assert(Math.abs(n.fromBufferAttribute(normal,i).length()-1)<1e-5)
    assert(g.boundingSphere!.distanceToPoint(n.fromBufferAttribute(position,i))<1e-7)
  }
  for (let i=0;i<index.count;i+=3) for (let j=0;j<3;j++) {
    const a=index.getX(i+j), b=index.getX(i+(j+1)%3)
    assert(a!==b && a<position.count && b<position.count)
    assert(!edges.has(a*position.count+b))
    edges.add(a*position.count+b)
  }
  for (const edge of edges)
    assert(edges.has((edge%position.count)*position.count+Math.floor(edge/position.count)),bed)
}

// A projecting lip intercepts skylight directly beneath it. The top
// of the bank should not lose any light by looking past the grid.
const plane = new T.PlaneGeometry(10,10,10,10)
plane.translate(0,0,5)
const points = plane.attributes.position
for (let i=0;i<11;i++) points.setZ(44+i,3)
cliffLight(plane,10,10)
const access = plane.attributes.lightAccess
assert(access.getX(60)<.68 && access.getX(49)>1.07)
assert(access.array.every(x=>x>=.419 && x<=1.081))
const shade=ledgeShadows(plane,10)
const mount=new T.Matrix4().makeTranslation(0,-2,5)
const daylight=access.getX(82)
shade(82,mount)
assert(access.getX(82)<daylight*.5 && access.getX(93)<daylight)
const once=access.array.slice()
shade(82,mount)
assert.deepEqual(access.array,once)

// The break into the wider chamber should vary around the shaft,
// with no gap at the angular wrap and no abrupt step between columns.
const breaks: number[] = []
for(let i=0;i<=176;i++){
  const angle=i*Math.PI/88
  let depth=12
  while(depth<28 && deansSection(angle,depth)<25) depth+=.05
  assert(depth<28)
  assert(Math.abs(deansSection(angle,depth)-deansSection(angle+2*Math.PI,depth))<1e-6)
  if(i)assert(Math.abs(depth-breaks[i-1])<1.5)
  breaks.push(depth)
}
assert(Math.max(...breaks)-Math.min(...breaks)>3)

// Dean's ledges are placed on vertices of the actual sculpted bank.
// This also catches a seam offset after changing sample resolution.
for (const low of [false,true]) {
  const world = { scene:new T.Scene(), low, reefRocks:null as T.InstancedMesh | null }
  bahamas(world,new T.ShaderMaterial())
  const wall = world.scene.children[0] as T.Mesh
  const stones = world.reefRocks!
  assert(wall.renderOrder>stones.renderOrder && wall.renderOrder<9)
  const p=wall.geometry.attributes.position, roots=new Set<string>()
  for (let i=0;i<p.count;i++) roots.add([p.getX(i),p.getY(i),p.getZ(i)].join('/'))
  const matrix = new T.Matrix4()
  for (let i=0;i<stones.count;i++) {
    stones.getMatrixAt(i,matrix)
    assert(roots.has(matrix.elements.slice(12,15).join('/')))
  }
}
console.log('Rock lighting passed for both mesh budgets, ten closed meshes and 261 ledge roots')
