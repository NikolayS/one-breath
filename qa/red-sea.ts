// bun qa/red-sea.ts
// Lionfish and morays of the Egyptian sites: where they live, how they are
// built, how they move and what they leave behind.
// --sweep <site> [first] [last] checks every target depth in a range.
import assert from 'node:assert/strict'
import * as T from 'three'
import { cliff, releaseTree } from '../src/scene.ts'
import { reefGarden } from '../src/architecture.ts'
import { livingSites } from '../src/living-reef.ts'
import { benthos } from '../src/seascape.ts'
import { archReef } from '../src/arch.ts'
import { habitat, lighthouseSlope } from '../src/habitat.ts'
import { randGen, Sea } from '../src/ocean.ts'
import { reefTop } from '../src/reef-top.ts'
import { dahabAxis, splitCliff } from '../src/reef-light.ts'
import { garden, redSeaLife, residents } from '../src/red-sea.ts'
import { Swim } from '../src/survey.ts'
import { animalAt } from '../src/wildlife.ts'
import { sites } from '../src/world.ts'

const { abs, hypot, max, min } = Math
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x,y,z)
// The photographs on the rock are not needed here.
T.ImageLoader.prototype.load = (() => undefined) as never
const morays = ['Giant moray','Geometric moray'], lionfish = 'Red Sea lionfish'

// The scenery of a dive or of the garden, in the order the game builds it.
function world(id: number, target: number, low: boolean, zone?: number, dusk = 0) {
  const sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = dusk ? { dusk: { value: dusk } } : {}
  sea.reefMaterial = () => new T.ShaderMaterial({ side: T.DoubleSide })
  const w: any = { scene: new T.Scene(), sea, low, zone, dive: { site: sites[id], target } }
  let formation, flat: T.Mesh | undefined
  if (zone != null) habitat(w)
  else {
    formation = cliff(w)
    if (id === 1) w.arch = archReef(w,dahabAxis)
    if (id === 9) lighthouseSlope(w,randGen(613*9))
    if (!livingSites.includes(id)) reefGarden(w)
    if (formation) {
      if (id !== 1) benthos(w)
      splitCliff(formation.wall,formation.rocks)
      flat = reefTop(w,formation.wall)?.flat
    }
  }
  w.rocks = [...w.scene.children]
  w.step = redSeaLife(w,formation,flat)
  w.scene.updateMatrixWorld(true)
  return w
}
const named = (w, ...names: string[]) => {
  const found: T.Object3D[] = []
  w.scene.traverse(o => { if (names.includes(o.name)) found.push(o) })
  return found
}
const parts = (o: T.Object3D) => {
  const found: T.Mesh<T.BufferGeometry, T.ShaderMaterial>[] = []
  o.traverse(m => { if (m instanceof T.Mesh) found.push(m) })
  return found
}
const uniforms = (o: T.Object3D) => parts(o)[0].material.uniforms
const joints = (eel: T.Object3D): T.Vector3[] => uniforms(eel).joints.value.map((p: T.Vector3) => p.clone().applyMatrix4(eel.matrixWorld))
const snout = (eel: T.Object3D) => joints(eel)[0]
// Nobody near: twelve metres out from the first crevice.
const away = (w) => vec(0,0,12).applyMatrix4(named(w,'Reef den')[0].parent!.matrixWorld)
const move = (w, t: number, diver = away(w)) => {
  w.step(t,diver)
  assert(named(w,'Red Sea residents')[0].visible)
  w.scene.updateMatrixWorld(true)
}

const ray = new T.Raycaster()
const blocked = (from: T.Vector3, to: T.Vector3, rocks: T.Object3D[], short = 0) => {
  const go = to.clone().sub(from), d = go.length()
  ray.set(from,go.normalize())
  ray.far = d-short
  return ray.intersectObjects(rocks,true).length > 0
}

// The part of the scenery within reach of a point. A ray then skips the
// thousands of corals further along the wall.
function around(rocks: T.Object3D[], middle: T.Vector3, reach: number) {
  const m = new T.Matrix4(), p = vec()
  return rocks.map(o => {
    if (!(o instanceof T.Mesh)) return o
    o.updateWorldMatrix(true,false)
    if (o instanceof T.InstancedMesh) {
      const kept: T.Matrix4[] = []
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere()
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i,m)
        m.premultiply(o.matrixWorld)
        if (p.setFromMatrixPosition(m).distanceTo(middle) < reach+2*o.geometry.boundingSphere!.radius*m.getMaxScaleOnAxis()) kept.push(m.clone())
      }
      const part = new T.InstancedMesh(o.geometry,o.material,kept.length)
      kept.forEach((k,i) => part.setMatrixAt(i,k))
      return part
    }
    const { position } = o.geometry.attributes, index = o.geometry.index!, corners: number[] = []
    const close = Array.from({ length: position.count },(_,i) => p.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld).distanceTo(middle) < reach)
    for (let i = 0; i < index.count; i += 3) {
      const face = [index.getX(i),index.getX(i+1),index.getX(i+2)]
      if (face.some(k => close[k])) corners.push(...face)
    }
    const g = new T.BufferGeometry().setAttribute('position',position).setIndex(corners), part = new T.Mesh(g,o.material)
    part.matrixWorld.copy(o.matrixWorld)
    return part
  })
}

// Every rule that depends on how the rocks fall.
function place(id: number, target: number, low: boolean, zone?: number) {
  const w = world(id,target,low,zone), where = `${sites[id].name}${zone == null ? ` ${target} m` : ' garden'} ${low ? 'Low' : 'High'}`
  move(w,3)
  const photo = zone != null, reef = photo ? garden : residents[id]
  const dens = named(w,'Reef den'), eels = named(w,...morays), fish = named(w,lionfish)
  assert.equal(dens.length,reef.dens.length)
  assert.equal(eels.length,reef.dens.length)
  assert.equal(fish.length,reef.lions.length)
  // Grass and thin twigs may cross in front.
  const scenery = photo ? w.rocks.filter(o => !/Plane/.test(o.geometry.type) || o === w.bed).filter(o => !(o.geometry.parameters?.radialSegments < 7)) : w.rocks
  const middle = [...eels.map(snout),...fish.map(o => o.getWorldPosition(vec()))].reduce((sum,p,_,all) => sum.addScaledVector(p,1/all.length),vec())
  // As far as the line for a look from there. The Saddle is ten metres off.
  const solid = around(w.rocks[0].children.length ? scenery.flatMap(o => [o,...o.children]) : scenery,middle,id === 1 ? 14 : 8)
  for (const [n,den] of dens.entries()) {
    const { width, height, depth } = { width: .31, height: .13, depth: .66, ...reef.dens[n].den }, rig = den.parent!
    const at = (x: number, y: number, z: number) => vec(x,y,z).applyMatrix4(rig.matrixWorld)
    // No other rock shows inside the crevice or closes its mouth.
    let foreign = 0
    for (let i = -4; i <= 4; i++) for (let j = -2; j <= 2; j++) {
      const x = i*.21*width, y = j*.35*height
      if (hypot(x/width,y/height) > .95) continue
      if (blocked(at(x,y,.35),at(x,y,-.44*depth),solid)) foreign++
    }
    assert(foreign <= 1,`${where}: rock across ${foreign} of 37 rays into den ${n}`)
    // The roof, the sill and the back of the pocket all enclose the neck.
    for (const [x,y] of [[0,1],[0,-1]]) assert(blocked(at(0,0,-.25*depth),at(x,2*y*height,-.25*depth),[den]),where+': open den')
    assert(blocked(at(0,0,.2),at(0,0,-1.3*depth),[den]),where+': den without a back')
    const light = (den as T.Mesh).geometry.attributes.lightAccess, shell = (den as T.Mesh).geometry.attributes.position
    let deepest = 1
    for (let i = 0; i < shell.count; i++) if (hypot(shell.getX(i)/width,shell.getY(i)/height) < .5) deepest = min(deepest,light.getX(i))
    assert(deepest < .04,where+': the pocket is not dark')
    // The neck lies on the sill just inside the opening. It may sink a
    // little into a bump, but no light shows under it, and the brow is clear.
    const eel = eels[n], size = uniforms(eel).girthScale.value, line: T.Vector3[] = uniforms(eel).joints.value
    const k = line.findIndex(p => p.z < -.06), rest = line[k-1].clone().lerp(line[k],(line[k-1].z+.06)/(line[k-1].z-line[k].z)).applyMatrix4(rig.matrixWorld)
    const [under,over] = [-1,1].map(up => {
      ray.set(rest,vec(0,up,0))
      ray.far = .6
      return ray.intersectObject(den)[0]?.distance ?? Infinity
    })
    const lies = under-.068*size
    assert(lies > -.022 && lies < .018,`${where}: ${eels[n].name} lies ${(100*lies).toFixed(1)} cm over the stone`)
    assert(over-.093*size > .006,`${where}: the brow cuts into the ${eel.name}`)
  }
  // Open water around the fish, but reef within reach. Never mid-blue.
  const reach = [...solid,...dens]
  for (const [n,o] of fish.entries()) {
    const c = o.getWorldPosition(vec()), size = 1.29*o.scale.x
    let near = Infinity
    for (let k = 0; k < 60; k++) {
      const y = 1-2*(k+.5)/60, a = k*2.39996, r = Math.sqrt(1-y*y)
      ray.set(c,vec(r*Math.cos(a),y,r*Math.sin(a)))
      ray.far = 4
      near = min(near,ray.intersectObjects(reach,true)[0]?.distance ?? Infinity)
    }
    assert(near > .5*size && near < 1.35,`${where}: lionfish ${n} is ${near.toFixed(2)} m from the reef`)
  }
  // A look at each from the line, or from the middle of the channel.
  const views = eels.map(o => ({ o, p: snout(o) })).concat(fish.map(o => ({ o, p: o.getWorldPosition(vec()) }))).map(({ o, p }) => {
    let clear = 0
    for (let k = -6; k <= 6; k++) {
      const eye = photo ? vec(p.x+.25*k,p.y+.4,0) : id === 9 ? vec(.3,min(-1,-39+.3*k),-.8) : vec(.3,p.y+.3*k,-.8)
      if (!blocked(eye,p,solid,.14)) clear++
    }
    return { o, p, clear }
  })
  for (const { o, clear } of views) assert(clear >= (id === 9 && !photo ? 3 : 7),`${where}: ${o.name} is hidden, ${clear} of 13 views`)
  // The dive lane and the camera's rail stay free, fins and reach included.
  if (!photo) for (const { o, p } of views) {
    const line = hypot(p.x,p.z+.49)
    assert(line > (id === 1 ? 6 : 1.9),`${where}: ${o.name} ${line.toFixed(2)} m from the line`)
    if (id === 24 || id === 45) assert(p.z > 3.45,`${where}: ${o.name} on the camera rail at ${p.z.toFixed(2)}`)
    // At both crests a moray and a lionfish live where a swimmer on the
    // surface can see them, below the reach of the swell.
    assert(p.y < (id === 24 || id === 45 ? -1.4 : -3) && p.y > (id === 9 ? -43 : -10.5),`${where}: ${o.name} at ${(-p.y).toFixed(1)} m`)
  }
  // Through a mask, from most of the water above and in front of them.
  if (!photo && id !== 9) for (const name of [morays[0],lionfish]) {
    const { p } = views.filter(v => v.o.name === name).sort((a,b) => b.p.y-a.p.y)[0], out = vec(0,0,1).transformDirection(dens[0].parent!.matrixWorld), side = vec(out.z,0,-out.x)
    let clear = 0, near = Infinity
    for (let i = -3; i <= 3; i++) for (let j = 0; j <= 4; j++) {
      const eye = p.clone().addScaledVector(side,.6*i).addScaledVector(out,.6*j).setY(-.15)
      if (blocked(eye,p,reach,.14)) continue
      clear++
      near = min(near,eye.distanceTo(p))
    }
    assert(clear >= 21,`${where}: ${name} seen from ${clear} of 35 places at the surface`)
    assert(near < (id === 1 ? 4.2 : 2.8),`${where}: ${name} ${near.toFixed(1)} m from the nearest mask`)
  }
  // The photo swim ends where each of them shows well: in open water that a
  // swimmer can hold, at arm's length, a moray half from the side.
  if (photo) {
    const swim = new Swim(1,{} as never), { portraits, refuges } = w.step
    swim.refuges = refuges
    assert.deepEqual(portraits.map(p => p.name),[lionfish,...morays])
    for (const { name, pos, length, stand, clear } of portraits) {
      const held = stand.clone(), far = stand.distanceTo(pos)
      swim.keepClear(held,1.82,-.46)
      assert(held.distanceTo(stand) < .05,`${where}: a swimmer drifts ${held.distanceTo(stand).toFixed(2)} m off the ${name}`)
      assert(far > .55 && far < 1.35 && length/far > .24,`${where}: ${name} from ${far.toFixed(2)} m`)
      assert(clear(stand) && !blocked(stand,pos,reach,.12),`${where}: ${name} is hidden from its portrait`)
      if (name === lionfish) continue
      const den = dens[morays.indexOf(name)].parent!, seen = stand.clone().applyMatrix4(den.matrixWorld.clone().invert())
      const turn = abs(Math.atan2(seen.x-pos.clone().applyMatrix4(den.matrixWorld.clone().invert()).x,seen.z-.4*uniforms(eels[morays.indexOf(name)]).girthScale.value))
      assert(turn > .6 && turn < 1.35,`${where}: ${name} from ${(turn*57.3).toFixed(0)}° to the side`)
      // Nor does rock hide the back of its head.
      assert(!blocked(stand,joints(eels[morays.indexOf(name)])[3],reach,.10),`${where}: only the snout of the ${name} shows`)
    }
  }
  if (id === 24 || id === 45) for (const den of dens) {
    const box = new T.Box3().setFromObject(den)
    assert(box.min.z > 3.45,`${where}: den on the camera rail at ${box.min.z.toFixed(2)}`)
  }
  return views.map(({ o, p, clear }) => o.name.split(' ').at(-1)+' '+p.toArray().map(x => x.toFixed(1)).join('/')+' '+clear).join(' · ')
}

const flag = process.argv.indexOf('--sweep')
if (flag > 0) {
  const [id,first = 8,last = 130] = process.argv.slice(flag+1).map(Number)
  let failed = 0, count = 0
  for (let target = first; target <= last; target++) for (const low of [false,true]) {
    if (target > sites[id].max) continue
    count++
    try { place(id,target,low) } catch (e) { failed++; console.log(String(e.message).split('\n')[0]) }
  }
  console.log(`${sites[id].name}: ${count-failed} of ${count} variants clear, ${first} to ${last} m`)
  process.exit(failed ? 1 : 0)
}

// Egypt and nowhere else. California in particular has neither animal.
for (const site of sites) {
  const egypt = /Egypt/.test(site.place)
  assert.equal(!!residents[site.id],egypt,site.name)
  if (!egypt) assert.equal(redSeaLife({ dive: { site, target: 30 }, scene: new T.Scene() }),undefined)
}
for (const zone of [0,2,3,4]) assert.equal(redSeaLife({ zone, dive: { site: sites[9] }, scene: new T.Scene() }),undefined)

for (const low of [false,true]) {
  for (const id of [24,45]) for (const target of [12,20,30,50,90]) place(id,target,low)
  console.log(place(1,30,low))
  console.log(place(9,40,low))
  console.log(place(9,40,low,1))
}

// Anatomy, counted from the finished mesh. FishBase gives 13 dorsal spines
// with 9 to 11 soft rays, 3 anal spines with 6 or 7, and 13 to 15 pectoral
// rays for Pterois miles.
for (const low of [false,true]) {
  const w = world(24,30,low), first = <X>(list: X[]) => list[0]
  move(w,4)
  const fish = first(named(w,lionfish)), eel = first(named(w,...morays)), den = first(named(w,'Reef den'))
  const levels = fish.children.find(o => o instanceof T.LOD)!.children
  assert.equal(levels.length,low ? 1 : 2)
  for (const [n,level] of levels.entries()) {
    const [body,fins] = parts(level), rays = new Map<number,Set<string>>(), { fin, root } = fins.geometry.attributes
    for (let i = 0; i < fin.count; i++) {
      // A ray's own row, not the half steps shared with a neighbour.
      if (fin.getW(i) !== 0) continue
      const kind = fin.getX(i), side = kind === 1 || kind === 6 ? Math.sign(root.getZ(i)) : 0
      if (!rays.has(kind)) rays.set(kind,new Set())
      rays.get(kind)!.add(side+':'+fin.getY(i).toFixed(3))
    }
    assert.deepEqual([1,2,3,4,5,6].map(k => rays.get(k)!.size),[28,13,11,10,13,12],'fin rays')
    assert.equal(new Set(Array.from({ length: body.geometry.attributes.fin.count },(_,i) => i)
      .filter(i => body.geometry.attributes.fin.getX(i) === 2).map(i => body.geometry.attributes.fin.getY(i).toFixed(3))).size,13,'dorsal spines')
    const count = (body.geometry.index!.count+fins.geometry.userData.count)/3
    assert(count <= (low || n ? 2150 : 4700),`lionfish ${count} triangles`)
    // Either side can lead with the same number of indices.
    assert.equal(fins.geometry.userData.right+fins.geometry.userData.count,fins.geometry.index!.count)
  }
  assert(uniforms(fish).bars.value.image.width >= 512)
  const [near,far] = parts(eel).map(m => m.geometry.index!.count/3)
  assert(near <= (low ? 1000 : 3200) && (low || far <= 1000),`moray ${near}, ${far} triangles`)
  const rock = (den as T.Mesh).geometry.index!.count/3
  assert(rock <= (low ? 1550 : 4900),`den ${rock} triangles`)
  // A pair of lionfish, a moray and its rock: six draws at most.
  const shown = [...named(w,lionfish),...named(w,...morays)].flatMap(o => parts(o)).length/(low ? 1 : 2)+1
  assert.equal(shown,6)
  for (const o of [...named(w,lionfish,...morays),den]) for (const { geometry: g } of parts(o)) {
    for (const a of Object.values(g.attributes)) assert(a.array.every(Number.isFinite),o.name+' has a hole')
    assert(g.index!.array.every((k: number) => k < g.attributes.position.count))
  }
  // Every part is drawn once behind the opening frame, then culled as usual.
  for (const o of named(w,'Red Sea residents')) for (const m of parts(o)) {
    assert(!m.frustumCulled)
    m.onAfterRender(null!,null!,null!,null!,null!,null!)
    assert(m.frustumCulled)
  }
  // Far below the reef nothing here is drawn.
  w.step(9,vec(0,-90,0))
  assert(!named(w,'Red Sea residents')[0].visible)
  w.step(9,vec(0,-9,0))
  assert(named(w,'Red Sea residents')[0].visible)
}

// Two minutes with nobody near, then a visitor at the crevice. By night in
// the garden as well, when both hunt.
const active: Record<string, number[]> = {}
for (const [id,zone,dusk] of [[24,undefined,0],[1,undefined,0],[9,1,0],[9,1,.57]] as const) {
  const w = world(id,30,false,zone,dusk), eels = named(w,...morays), fish = named(w,lionfish), dt = 1/15
  for (const [n,eel] of eels.entries()) {
    const own = uniforms(eel), size = own.girthScale.value, inverse = eel.parent!.matrixWorld.clone().invert()
    const breaths: number[] = [], out: number[] = []
    let was = vec(), before = 0, rising = false
    for (let k = 0; k < 1800; k++) {
      move(w,k*dt)
      const line = joints(eel), tip = line[0], reach = tip.clone().applyMatrix4(inverse), gape = own.gape.value
      out.push(reach.z)
      for (let j = 1; j < line.length; j++) assert(abs(line[j].distanceTo(line[j-1])/(.092*size)-1) < .09,'the neck stretches')
      // Rests on the sill and never rises through the brow. Where it climbs
      // out of a den seen from above, the head goes up in front of it.
      const { height, rise } = { height: .13, rise: 0, ...(zone ? garden : residents[id]).dens[n], ...(zone ? garden : residents[id]).dens[n].den }
      assert(abs(reach.x) < .42*size && reach.y > -height && reach.y < .75*height+(.10+.42*rise)*size,`head outside the crevice at ${reach.toArray().map(x => x.toFixed(2)).join('/')}`)
      if (k%30 === 0) for (let j = 1; j < line.length && line[j].clone().applyMatrix4(inverse).z > -.30*size; j++)
        assert(!blocked(line[j],line[j-1],[eel.parent!.getObjectByName('Reef den')!]),'the neck passes through the rock')
      if (k) {
        assert(tip.distanceTo(was)/dt < .22*size+.05,`moray jumps ${(tip.distanceTo(was)/dt).toFixed(2)} m/s`)
        if (rising && gape < before && before < .28) breaths.push(k*dt)
        rising = gape > before
      }
      assert(gape > .03 && gape < .62)
      was = tip
      before = gape
    }
    assert(min(...out) > .16*size && max(...out) < .56*size,'reach')
    // By night it rests further out and has less left to extend.
    assert(max(...out)-min(...out) > (dusk ? .13 : .14)*size,'the moray never extends its neck')
    if (zone) (active[eel.name] ??= []).push(out.reduce((a,b) => a+b)/out.length/size)
    const pace = 120/breaths.length
    assert(pace > 3.6 && pace < 5.4,`a breath every ${pace.toFixed(1)} s`)
  }
  for (const [n,o] of fish.entries()) {
    let speed = 0, spin = 0, was = vec(), turned = 0, spread = 0
    const home = new T.Box3(), forward = vec()
    for (let k = 0; k < 1800; k++) {
      move(w,k*dt)
      const p = o.getWorldPosition(vec()), yaw = Math.atan2(-(forward.set(1,0,0).transformDirection(o.matrixWorld)).z,forward.x)
      home.expandByPoint(p)
      if (k) {
        speed = max(speed,p.distanceTo(was)/dt)
        spin = max(spin,abs(Math.atan2(Math.sin(yaw-turned),Math.cos(yaw-turned)))/dt)
      }
      was = p
      turned = yaw
      for (const u of ['beat','power','turn','flare','scull']) assert(Number.isFinite(uniforms(o)[u].value))
      if (uniforms(o).flare.value > .90) spread++
    }
    if (zone) (active['lionfish '+n] ??= []).push(spread/1800)
    assert(speed > .01 && speed < .14,`lionfish at ${speed.toFixed(2)} m/s`)
    assert(spin < .5,`lionfish turns ${spin.toFixed(2)} rad/s`)
    assert(home.getSize(vec()).length() < 1.1,'lionfish wanders off')
  }
  // The same second looks the same however the replay reached it.
  const pose = () => [...eels.flatMap(joints).flatMap(p => p.toArray()),...fish.flatMap(o => o.matrixWorld.toArray())]
  move(w,41.7)
  const there = pose()
  for (const t of [3,88,12.4]) move(w,t)
  move(w,41.7)
  assert.deepEqual(pose(),there)
  // Up close the moray draws back and gapes, and the lionfish spreads.
  for (const eel of eels) {
    const own = uniforms(eel), local = (z: number) => vec(.1,.1,z).applyMatrix4(eel.parent!.matrixWorld)
    let alone = 0, met = 0, calm = 0, wary = 0
    for (let k = 0; k < 90; k++) {
      move(w,30+k*.1,local(9))
      alone += snout(eel).distanceTo(eel.getWorldPosition(vec()))
      calm += own.gape.value
      move(w,30+k*.1,local(.55))
      met += snout(eel).distanceTo(eel.getWorldPosition(vec()))
      wary += own.gape.value
    }
    assert(met < .72*alone,'the moray stands its ground')
    assert(wary > calm+90*.12,'the moray does not threaten')
  }
  for (const o of fish) {
    move(w,50)
    const own = uniforms(o), rest = own.flare.value
    move(w,50,o.getWorldPosition(vec()).add(vec(0,0,-1.1)))
    // One that hunts by night may have its fins fully spread already.
    assert(own.flare.value > rest+.12 || dusk > 0 && rest > .92,'the lionfish ignores a visitor')
  }
}
for (const [name,[day,night]] of Object.entries(active)) assert(night > (/moray/.test(name) ? day+.01 : 1.5*day),`${name} is no more active at night, ${day.toFixed(2)} and ${night.toFixed(2)}`)

// The swimmer and the follow camera stay out of the rock and the fans, and
// the tour's own animals never meet them there.
{
  const w = world(9,40,false,1), swim = new Swim(1,{} as never), snouts = named(w,...morays)
  move(w,3)
  swim.refuges = w.step.refuges
  // Two crevices, two lionfish and the home of the small reef fish.
  assert.equal(swim.refuges.length,5)
  const p = vec(), rock = named(w,'Reef den')
  for (const o of [...snouts.map(snout),...named(w,lionfish).map(o => o.getWorldPosition(vec()))]) for (let k = 0; k < 40; k++) {
    p.copy(o).add(vec(1.1*Math.sin(k*2.4),.5*Math.sin(k*1.7),-.4+.9*Math.cos(k*2.4)))
    swim.keepClear(p,1.82,-.46)
    for (const { pos, clearance } of swim.refuges) assert(p.distanceTo(pos) > clearance-.03,'swimmer inside a refuge')
    assert(!blocked(p,p.clone().add(vec(0,0,-.35)),rock),'rock against the mask')
    assert(o.distanceTo(p) > .38,`mask ${o.distanceTo(p).toFixed(2)} m from an animal`)
  }
  for (const i of [0,1,2]) for (let t = 0; t < 900; t += .25) {
    animalAt(1,i,t,p)
    for (const { pos, clearance } of swim.refuges) assert(p.distanceTo(pos) > clearance+1.4,'subject at a refuge')
  }
}

// Leaving the site frees both levels of detail and every private texture.
for (const low of [false,true]) {
  const w = world(24,30,low), owned = new Set<T.EventDispatcher<{ dispose: {} }>>()
  for (const m of parts(named(w,'Red Sea residents')[0])) {
    owned.add(m.geometry)
    owned.add(m.material)
    for (const u of Object.values(m.material.uniforms)) if (u.value?.isTexture) owned.add(u.value)
  }
  assert.equal([...owned].filter(o => (o as T.Texture).isTexture).length,2)
  const left = new Set(owned)
  for (const o of owned) o.addEventListener('dispose',() => left.delete(o))
  releaseTree(w.scene)
  assert.equal(left.size,0,'leaks on leaving the site')
}
console.log('Red Sea residents: four sites and the garden, 26 rock falls, anatomy, motion, visitors, budgets and release OK')
