// bun qa/plate-coral.ts
// Plate corals of the tropical photo swims, and the living corals that grow in
// their place at Dahab (qa/living-reef.ts): every shelf is rooted in the
// stone as it is drawn, stands in open water, and stays out of the way of the
// animals, of the residents at Dahab and of the lens of a swimmer.
import assert from 'node:assert/strict'
import * as T from 'three'
import { bottom, habitat } from '../src/habitat.ts'
import { coralGuards } from '../src/coral-guard.ts'
import { fishSchool } from '../src/fish-school.ts'
import { Sea } from '../src/ocean.ts'
import { colony, livingReef } from '../src/living-reef.ts'
import type { Shelf } from '../src/plate-coral.ts'
import { redSeaLife } from '../src/red-sea.ts'
import { indexed, rockAhead, rockAround, room } from '../src/reef-rock.ts'
import { Swim } from '../src/survey.ts'
import { animalAt, reserves, wildlife } from '../src/wildlife.ts'
import { sites } from '../src/world.ts'

// At the Blue Hole even the cheapest table has a closed outline. Where the
// rim has two normals, match both its position and the growth factor that
// moves it in the vertex shader. Every edge must have a reverse edge.
for (const [low,lean,faces] of [[true,true,14],[false,true,20],[false,false,52]] as const) {
  const g = colony('shelf',low,lean), { position, growth } = g.attributes
  assert.equal(g.index!.count,3*faces)
  const id = (i: number) => [position.getX(i),position.getY(i),position.getZ(i),growth.getX(i)].join('/')
  const edges = new Set<string>()
  for (let t=0;t<g.index!.count;t+=3) for (let k=0;k<3;k++) {
    const a=id(g.index!.getX(t+k)), b=id(g.index!.getX(t+(k+1)%3))
    assert.notEqual(a,b)
    if (!edges.delete(b+' '+a)) {
      assert(!edges.has(a+' '+b),'reversed triangle at the edge of a plate')
      edges.add(a+' '+b)
    }
  }
  assert.equal(edges.size,0,`open rim on a ${faces}-face plate`)
}

const { max, min } = Math
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x,y,z)
T.ImageLoader.prototype.load = (() => undefined) as never

function world(zone: number, low: boolean) {
  const sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = {}
  sea.reefMaterial = () => new T.ShaderMaterial({ side: T.DoubleSide })
  const w: any = { scene: new T.Scene(), sea, low, zone, dive: { site: sites[reserves[zone].site], target: 40 } }
  habitat(w)
  w.scene.updateMatrixWorld(true)
  return w
}
const count = (o: any) => (o.geometry.index?.count ?? o.geometry.attributes.position.count)/3*(o.isInstancedMesh ? o.count : 1)

// The place of every boulder is part of the reef that the other suites know.
const boulders = [[474,197],[474,197],[474,197]]
let passes = 0, nearest = Infinity, lens = Infinity
for (const zone of [0,1,2]) for (const low of [false,true]) {
  const w = world(zone,low), where = `${reserves[zone].name} ${low ? 'Low' : 'High'}`
  const parts = [...w.scene.children] as T.Mesh[], reef = w.scene.getObjectByName('Sponge and plate colonies') as T.Mesh, dahab = zone === 1
  assert.equal(!reef,dahab,where+': plate corals')
  const stones = parts.find(o => o.geometry.type === 'IcosahedronGeometry') as T.InstancedMesh, shelves: Shelf[] = reef?.userData.shelves ?? []
  assert.equal(stones.count,boulders[zone][+low],where+': the boulders moved')
  // The discs took 31,560 triangles, or 12,480 on Low, in one draw, and the
  // whole reef at least 685,540 and 151,758. On High the corals cost more, and
  // the twigs, open at both ends now, pay for it several times over.
  const all = parts.reduce((sum,o) => sum+count(o),0)
  assert(parts.length <= 10,where+': draws')
  if (!dahab) assert(count(reef) <= (low ? 12480 : 56000),`${where}: ${count(reef)} triangles of plate coral`)
  assert(all < (low ? 113000 : 530000),`${where}: ${all} triangles`)
  // Nothing flat and closed hangs over the reef any more.
  for (const o of parts) if (o.geometry.type === 'CylinderGeometry') assert((o.geometry as T.CylinderGeometry).parameters.openEnded,where+': a bare disc')

  const m = new T.Matrix4()
  if (!dahab) {
    // Colonies on most of the boulders that were meant to have one.
    assert(new Set(shelves.map(s => s.rock)).size >= (low ? 28 : 80),`${where}: ${new Set(shelves.map(s => s.rock)).size} colonies`)
    const position = reef.geometry.attributes.position, normal = reef.geometry.attributes.normal, corner = vec(), corners: T.Vector3[] = []
    assert(position.array.every(Number.isFinite) && normal.array.every(Number.isFinite),where+': a hole in a shelf')
    assert(reef.geometry.index!.array.every((k: number) => k < position.count))
    for (let i = 0; i < position.count; i++) corners.push(vec().fromBufferAttribute(position,i))

    // Along the whole length of a shelf its root lies inside the boulder and
    // comes out of it a hand's breadth on. The stone is read back from the mesh.
    const one = new Map<number, number[]>()
    const stone = (k: number) => {
      if (!one.has(k)) {
        stones.getMatrixAt(k,m)
        const alone = new T.InstancedMesh(stones.geometry,stones.material,1)
        alone.setMatrixAt(0,m)
        one.set(k,rockAround([alone],vec().setFromMatrixPosition(m),9,new Map()))
      }
      return one.get(k)!
    }
    for (const { rock, stations } of shelves) {
      let reach = 0
      for (const { at, out, reach: far } of stations) {
        const root = at.clone().addScaledVector(out,-.07), depth = rockAhead(stone(rock),root,out)
        assert(depth > .02 && depth < .09,`${where}: a shelf stands ${depth.toFixed(2)} m from boulder ${rock}`)
        reach = max(reach,far)
        assert(far >= 0 && far < .56,`${where}: a shelf reaches ${far.toFixed(2)} m`)
      }
      assert(reach > .05,`${where}: a shelf without an edge on boulder ${rock}`)
    }
    // The edge is in the water, not in the bank or in the next boulder.
    let buried = 0, edges = 0
    for (const { rock, stations } of shelves) for (const { at, out, reach, lift } of stations) {
      if (reach < .05) continue
      edges++
      corner.copy(at).addScaledVector(out,reach).y += lift
      if (corner.y < -bottom(corner.x,corner.z,zone)) buried++
    }
    assert(buried < .01*edges,`${where}: ${buried} of ${edges} edges in the bank`)
  }

  // Bodies, wings and tails stay within the reach of an animal, and no shelf
  // comes into that reach for half an hour, at any stroke and any heading.
  const life = dahab ? w.residents = redSeaLife(w)! : undefined
  const planted = dahab ? livingReef(w)!.colonies : []
  // The game tells the swimmer about the dens and the tall corals.
  const refuges = life ? [...life.refuges,...coralGuards(planted,zone,life.portraits.map(p => p.stand))] : []
  const corals: T.Object3D[] = dahab ? [] : [reef]
  if (dahab) w.scene.traverse((o: T.Object3D) => { if (/^Living /.test(o.name) && o instanceof T.Mesh) corals.push(o) })
  assert(corals.length,where+': no corals')
  const plates = indexed(rockAround(corals,vec(),60,new Map())), at = vec(), body = vec()
  wildlife(w)
  const widest = w.animals.map(() => 0)
  for (let t = 0; t < 40; t += 2.5) {
    w.swim(t)
    w.scene.updateMatrixWorld()
    for (const [i,a] of w.animals.entries()) a.root.traverse((o: any) => {
      const p = o.geometry?.attributes.position
      if (p) for (let k = 0; k < p.count; k += 3) widest[i] = max(widest[i],body.fromBufferAttribute(p,k).applyMatrix4(o.matrixWorld).distanceTo(animalAt(zone,i,t,at)))
    })
  }
  for (const [i,a] of w.animals.entries()) {
    const name = reserves[zone].species[i]
    assert(widest[i] > .5*a.reach && widest[i] < a.reach,`${where}: the ${name} reaches ${widest[i].toFixed(2)} m`)
    for (let t = 0; t < 1800; t += .5) {
      const spare = room(plates,animalAt(zone,i,t,at),a.reach+1)-widest[i]
      assert(spare > 0,`${where}: the ${name} touches a shelf after ${t} s`)
      nearest = min(nearest,spare)
      if (spare < .5) passes++
    }
  }
  fishSchool(w)
  const shoal = w.scene.getObjectByName('School') as T.InstancedMesh
  for (let t = 0; t < 120; t += .8) {
    w.school(t,6)
    for (let i = 0; i < shoal.count; i++) {
      shoal.getMatrixAt(i,m)
      const gap = room(plates,at.setFromMatrixPosition(m),.4)
      assert(gap > .2,`${where}: a fish ${gap.toFixed(2)} m from a shelf`)
    }
  }
  // Following any of them, close up, the lens never meets a coral.
  for (const subject of [0,1,2]) for (const swimming of [0,1]) {
    const s = new Swim(zone,{} as never,subject)
    s.resize(16/9)
    s.refuges = refuges
    for (let k = 0; k < 90*20; k++) {
      s.tick(1/20,{ subject, swim: swimming, back: 0, left: 0, right: 0, up: 0, down: 0, lookUp: 0, lookDown: 0, track: true, zoom: 1 })
      if (k%4 === 0) lens = min(lens,room(plates,s.pos,2))
    }
  }

  // At Dahab the thicket of the small fish keeps its water, a portrait is
  // taken from open water, and no resident sits behind a shelf.
  if (!life) continue
  for (const c of life.colonies) assert(room(plates,c.at.clone().addScaledVector(c.up,.5*c.size),1) > .5*c.size+.05,`${where}: a shelf grows into the ${c.kind} of the thicket`)
  for (const { name, pos, stand } of life.portraits) {
    assert(room(plates,stand,1) > .25,`${where}: a shelf in front of the lens for the ${name}`)
    const go = pos.clone().sub(stand), far = go.length()
    assert(rockAhead(plates,stand,go.divideScalar(far)) > far,`${where}: a shelf hides the ${name}`)
  }
}
assert(passes > 500,'no animal ever came near')
assert(lens > .4,`the lens ${lens.toFixed(2)} m from a shelf`)

// The same reef every time, and no two shelves of one outline.
{
  const [a,b] = [world(0,false),world(0,false)].map(w => w.scene.getObjectByName('Sponge and plate colonies') as T.Mesh)
  assert.deepEqual(a.geometry.attributes.position.array,b.geometry.attributes.position.array)
  const shapes = (a.userData.shelves as Shelf[]).map(s => s.stations.map(o => o.reach.toFixed(4)).join())
  assert.equal(new Set(shapes).size,shapes.length,'two shelves alike')
}
console.log(`PASS · Plate corals of three reefs on both quality levels: rooted along their whole length, ${passes} poses of animals beside them, none nearer than ${(100*nearest).toFixed(0)} cm, lens ${lens.toFixed(2)} m`)
