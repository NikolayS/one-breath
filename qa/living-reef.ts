// bun qa/living-reef.ts <site or garden> <High|Low>
// What grows on the reefs of the Red Sea, in the scene as the game opens it.
// Looks from open water at the rock and asks what the eye meets first.
import assert from 'node:assert/strict'
import * as T from 'three'
import { openPage } from './counting-gl.ts'
import { SurfaceSwim } from '../src/drift.ts'
import { Dive, events } from '../src/engine.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { DiveScene } from '../src/scene.ts'
import { CameraReef } from '../src/survey.ts'
import { sites } from '../src/world.ts'

const { sin, cos, min, PI } = Math
const [place = '1', quality = 'High'] = process.argv.slice(2), garden = place === 'garden', id = garden ? 9 : Number(place), low = quality === 'Low'
const page = low ? openPage(390,844,2) : openPage(1280,720,2), state = { ...fresh(), quality, view: 0, lighting: 'Daylight' }
const { perks, gear } = loadout(state,events.CWT) as any, label = `${garden ? 'Coral garden' : sites[id].name} ${quality}`
const w: any = garden ? new CameraReef(page.host as any,state as any,1,gear) : new DiveScene(page.host,new Dive({ code: 'CWT', site: sites[id], target: 40, perks }),state)
w.scene.updateMatrixWorld(true)

// Everything that is alive and rooted, and the rock it could grow on.
const living: T.Mesh[] = [], stone: T.Mesh[] = []
for (const o of w.scene.children as T.Object3D[]) o.traverse(m => {
  // Of a near and a far version, take the one that shows from the line.
  const lod = m.parent?.parent
  if (!(m instanceof T.Mesh) || lod instanceof T.LOD && m.parent !== lod.getObjectForDistance(lod.position.distanceTo(new T.Vector3(0,-6,0)))) return
  const alive = /coral|colonies|^Living /i.test(m.name) || m.parent?.name === 'Living reef', { type, attributes } = m.geometry
  if (alive) living.push(m)
  else if (m === w.bed || attributes.lightAccess || /limestone|Saddle|rim/i.test(m.name) || m instanceof T.InstancedMesh && type === 'IcosahedronGeometry') stone.push(m)
})
// The game packs what the lens can see to the front of a batch, over the rest
// of the list. A view from above of the whole site brings everything back.
const over = new T.OrthographicCamera(-300,300,300,-300,1,900)
over.position.set(0,500,0)
over.lookAt(0,0,0)
over.updateProjectionMatrix()
over.zoom = 1e4
w.frameScenery?.(over)
for (const m of [...living,...stone] as T.InstancedMesh[]) if (m.isInstancedMesh) { m.count = m.instanceMatrix.count; m.boundingSphere = null }
for (const m of [...living,...stone]) m.geometry.setDrawRange(0,Infinity)

const ray = new T.Raycaster(), vec = (x: number, y: number, z: number) => new T.Vector3(x,y,z)
// The share of glances that end on something alive between two depths.
function cover(from: number, to: number, looks: number) {
  let met = 0, rock = 0
  for (let i = 0; i < looks; i++) {
    const u = (i+.5)/looks, v = i*.61803%1, depth = from+(to-from)*u, a = 2*PI*v
    const eye = garden ? vec(26*(v-.5),-3,0) : id === 1 ? vec(0,1-depth,0) : vec(18*(v-.5)-1,1.2-depth,0)
    const side = i%2 ? 1 : -1, aim = garden ? vec(eye.x+1.5*sin(7*i),-depth-3.6,side*(4+4.5*u)) : id === 1 ? vec(9*sin(a),-depth,9*cos(a)) : vec(eye.x,-depth,5.5)
    ray.set(eye,aim.sub(eye).normalize())
    ray.far = 26
    const [r] = ray.intersectObjects(stone,false), [l] = ray.intersectObjects(living,false)
    if (!r && !l) continue
    if ((l?.distance ?? 99) < (r?.distance ?? 99)+.02) met++
    else rock++
  }
  return met/(met+rock)
}
const near = garden ? cover(3,8,240) : cover(3.8,9.5,240), least = low ? .24 : .42
const forms = new Set<string>()
w.scene.traverse((o: any) => o.userData.forms?.forEach((f: string) => forms.add(f)))
console.log(label,'· alive',(100*near).toFixed(0)+'%',[...forms].join(' '))
assert(near > least,`${label}: ${(100*near).toFixed(0)}% of the shallow rock is alive, the rest is bare`)
if (!garden) {
  const far = cover(17,24,160)
  console.log('  at 17 to 24 m',(100*far).toFixed(0)+'%')
  assert(far < .62*near,`${label}: as much grows in the dark at 20 m as in the sun`)
}
for (const form of ['finger','table','fire','head','soft']) assert(forms.has(form),`${label}: no ${form} corals`)
// Flat discs and open tubes are not corals.
w.scene.traverse((o: any) => assert(!(garden && o.isInstancedMesh && [12,15].includes(o.geometry.parameters?.radialSegments)),label+': discs and tubes for corals'))

// Each colony has its root in the rock and a size that such corals reach.
const reef = living.filter(m => /^Living /.test(m.name)) as T.InstancedMesh[], m = new T.Matrix4(), at = new T.Vector3(), up = new T.Vector3()
let floating = 0, count = 0, triangles = 0
// The triangles of the rock by the cubic metres that they reach into, with half
// a metre to spare.
const rocks = new Map<string, T.Vector3[][]>(), cell = (x: number, y: number, z: number) => [x,y,z].map(Math.floor).join(' '), face = new T.Triangle(), box = new T.Box3(), one = new T.Matrix4()
for (const o of stone as T.InstancedMesh[]) for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) {
  one.copy(o.matrixWorld)
  if (o.isInstancedMesh) one.multiply(m.fromArray(o.instanceMatrix.array,16*k))
  // The boulders of a wall are worn as they are drawn, up to an eighth of their
  // size. See rockAround in reef-rock.ts and the vertex shader in ocean.ts.
  const worn = o.isInstancedMesh && !!(o.material as T.ShaderMaterial).defines?.CLIFF_LIGHT && m.elements.slice(12,15).some(Boolean), seam = .72*m.elements[12]+1.03*m.elements[13]+.84*m.elements[14]
  const { index, attributes: { position } } = o.geometry, corners = Array.from({ length: position.count },(_,i) => {
    const p = new T.Vector3().fromBufferAttribute(position,i)
    return (worn ? p.multiplyScalar(.937+.063*sin(seam+2.3*p.x+3.2*p.y-2*p.z)) : p).applyMatrix4(one)
  })
  for (let i = 0; i < (index ?? position).count; i += 3) {
    const own = [0,1,2].map(j => corners[index ? index.getX(i+j) : i+j]), { min: from, max: to } = box.setFromPoints(own).expandByScalar(.5)
    if (from.y > 0 || to.y < -32 || to.x-from.x > 40) continue
    for (let x = Math.floor(from.x); x <= to.x; x++) for (let y = Math.floor(from.y); y <= to.y; y++) for (let z = Math.floor(from.z); z <= to.z; z++) {
      const at = cell(x,y,z)
      if (!rocks.has(at)) rocks.set(at,[])
      rocks.get(at)!.push(own)
    }
  }
}
for (const field of reef) {
  triangles += field.count*field.geometry.index!.count/3
  for (let i = 0; i < field.count; i++) {
    field.getMatrixAt(i,m)
    const wide = m.getMaxScaleOnAxis()
    assert(wide > .07 && wide < 1.4,`${label}: ${field.name} of ${wide.toFixed(2)} m`)
    if (count++%9) continue
    // The rock closest to the foot.
    at.setFromMatrixPosition(m)
    let gap = Infinity
    for (const [a,b,c] of rocks.get(cell(at.x,at.y,at.z)) ?? []) gap = min(gap,face.set(a,b,c).closestPointToPoint(at,up).distanceTo(at))
    if (gap > .03+.22*wide) floating++
  }
}
console.log('  colonies',count,'· thousand triangles',(triangles/1000).toFixed(0),'· draws',reef.length)
assert(floating <= .02*count/9,`${label}: ${floating} colonies float free of the rock`)

// The residents swim, hide and breathe in open water. No coral grows there.
const eye = garden ? vec(0,-4,0) : vec(0,-6,0), hit = new T.Sphere()
let met = 0
const volumes = reef.flatMap(field => Array.from({ length: field.count },(_,i) => {
  field.getMatrixAt(i,m)
  const s = m.getMaxScaleOnAxis()
  return new T.Sphere(new T.Vector3(0,.42,0).applyMatrix4(m),.42*s)
}))
for (let t = 0; t < 90; t += 1.5) {
  w.residents?.(t,eye)
  w.scene.traverse((o: any) => {
    if (!/^(Sea goldies|Bluecheek butterflyfish|Rusty parrotfish|Red Sea lionfish)$/.test(o.name)) return
    const spots = o.isInstancedMesh ? Array.from({ length: o.instanceMatrix.count },(_,i) => at.clone().fromArray(o.instanceMatrix.array,16*i+12)) : [o.getWorldPosition(at.clone())]
    for (const p of spots) if (p.y < 0 && volumes.some(s => hit.copy(s).containsPoint(p))) met++
  })
}
assert(met < 12,`${label}: fish swim through corals ${met} times in 90 s`)

// At Dahab the lens follows the swimmer across a radius of five metres.
// A whole stand used to change shape there, even when the lens barely moved.
if (id === 1) {
  const camera = new T.PerspectiveCamera(), d = w.dive
  const lip = w.alive.getObjectByName('Corals on the lip')
  function outlines(x: number, z: number) {
    camera.position.set(x,-.46,z)
    camera.updateMatrixWorld()
    const visible: number[] = []
    for (const part of w.alive.children) {
      if (part instanceof T.LOD) part.update(camera)
      part.traverseVisible((o: T.Object3D) => { if (o instanceof T.Mesh) visible.push(o.id) })
    }
    return visible
  }
  const line = outlines(1,-1)
  d.snorkel = 1
  const atBuoy = outlines(1,-1)
  // In the line and swim views, check where the actual edges cross the
  // stone. The plate needs a broad seat and less light at the back.
  const edge = new T.Ray(), along = new T.Vector3(), contact = new T.Vector3()
  let plates = 0, narrow = 0, broad = 0
  for (const key of new Set([...line,...atBuoy])) {
    const stand = w.alive.getObjectById(key)
    if (!(stand instanceof T.InstancedMesh) || stand.name !== 'Living shelf') continue
    const { index, attributes: { position, growth } } = stand.geometry
    const corners = Array.from({ length: position.count },() => new T.Vector3())
    let tip = 0, heel = -Infinity
    for (let i = 0; i < position.count; i++) {
      if (position.getZ(i) > .7) tip = Math.max(tip,growth.getY(i))
      if (position.getZ(i) < 0) heel = Math.max(heel,growth.getY(i))
    }
    assert(heel >= 0 && tip > heel+.25,label+' bright outline against the wall')
    for (let i = 0; i < stand.count; i++) {
      stand.getMatrixAt(i,m)
      at.setFromMatrixPosition(m)
      const width = along.setFromMatrixColumn(m,0).length(), reach = up.setFromMatrixColumn(m,2).length()
      plates++
      if (width < .88*reach) narrow++
      if (width > 1.12*reach) broad++
      along.normalize()
      const nearby = rocks.get(cell(at.x,at.y,at.z)) ?? []
      corners.forEach((v,j) => v.fromBufferAttribute(position,j).applyMatrix4(m))
      const seat = .15*width
      let left = Infinity, right = -Infinity
      for (let j = 0; j < index!.count && right-left <= seat; j++) {
        edge.origin.copy(corners[index!.getX(j)])
        const next = corners[index!.getX(j%3 === 2 ? j-2 : j+1)]
        const lengthSq = edge.direction.subVectors(next,edge.origin).lengthSq()
        edge.direction.normalize()
        for (const [a,b,c] of nearby) {
          if (!edge.intersectTriangle(a,b,c,false,contact) || contact.distanceToSquared(edge.origin) > lengthSq) continue
          const x = contact.dot(along)
          left = min(left,x)
          right = Math.max(right,x)
        }
      }
      assert(right-left > seat,label+' table barely touches the rock at '+at.toArray())
    }
  }
  assert(min(narrow,broad) > .06*plates,label+' repeated table outline')
  // At the outer edge of a snorkel swim a one-metre stand can be as
  // prominent as a smaller colony nearby. Check all approach bearings.
  let cutouts = 0, heads = 0, roots = 0
  for (const key of atBuoy) {
    const stand = w.alive.getObjectById(key)
    if (!(stand instanceof T.InstancedMesh) || stand.name !== 'Living bush') continue
    for (let i = 0; i < stand.count; i++) {
      stand.getMatrixAt(i,m)
      at.setFromMatrixPosition(m)
      const size = up.setFromMatrixColumn(m,0).length()
      const nearest = Math.hypot(Math.max(0,Math.hypot(at.x,at.z)-15),at.y)
      if (low && at.y > -11.9 && nearest < 9.4*size) cutouts++
    }
  }
  for (const stand of lip.children) for (let i = 0; i < stand.count; i++) {
    stand.getMatrixAt(i,m)
    roots++
    at.setFromMatrixPosition(m)
    if (at.y > -2.15) heads++
    // Unlike the general sample, check every new foot on the shallow lip.
    // The root is planted just under a fifth of a span into its triangle.
    let gap = Infinity
    for (const [a,b,c] of rocks.get(cell(at.x,at.y,at.z)) ?? [])
      gap = min(gap,face.set(a,b,c).closestPointToPoint(at,up).distanceTo(at))
    assert(gap < .01+.20*m.getMaxScaleOnAxis(),label+' detached '+stand.name+' at '+at.toArray())
  }
  console.log('  close cutouts',cutouts,'· shallow roots',heads)
  assert.equal(cutouts,0,label+' flat stands beside the swimmer')
  assert(roots >= (low ? 290 : 450),label+' sparse lip')
  assert(heads >= 80,label+' bare upper ledge')
  const swim = d.drift = new SurfaceSwim(d)
  assert.deepEqual(outlines(1,-1),atBuoy,label+' changes shape on leaving the buoy face down')
  swim.x = 0
  for (const z of [4.99,5.01,4.99]) {
    swim.z = z
    assert.deepEqual(outlines(1.4,z-2.2),atBuoy,label+' changes colonies at '+z+' m')
    assert(!lip.visible,label+' draws the hidden lip')
  }
  // Close enough for the shader to reveal them, the lip colonies still draw.
  outlines(0,13)
  assert(lip.visible,label+' lost the lip on approach')
  // Look across the lip and restore a wide overhead view. Packed
  // batches can only move roots if all use the same pigment.
  const batches = lip.children as T.InstancedMesh[]
  const restored = batches.map(stand => stand.instanceMatrix.array.slice())
  for (const stand of batches) {
    const kind = stand.geometry.attributes.kind.array
    if (stand.userData.sceneryMargin !== undefined)
      assert.equal(new Set(kind).size,1,label+' changes pigment while culling the lip')
  }
  camera.position.set(1.32,-.46,10.56)
  camera.lookAt(1.73,-.88,11.37)
  w.frameScenery(camera)
  const visible = batches.reduce((n,stand) => n+stand.count,0)
  assert(visible > 0 && visible < restored.reduce((n,a) => n+a.length/16,0),label+' drew all or none of the lip')
  w.frameScenery(over)
  for (const [i,stand] of batches.entries()) {
    assert.equal(stand.count,restored[i].length/16,label+' lost a root')
    assert.deepEqual(stand.instanceMatrix.array,restored[i],label+' altered roots after the orbit')
  }
  d.drift = null
  assert.deepEqual(outlines(1,-1),atBuoy,label+' changes shape on returning face down')
  d.snorkel = 0
  assert.deepEqual(outlines(1,-1),line,label+' keeps the swim detail on the line')
  assert.notDeepEqual(atBuoy,line,label+' lost the close coral shapes')
  assert(atBuoy.some(id => w.alive.getObjectById(id).name === 'Living stag'),label+' lost the staghorn')
}
process.exit(0)
