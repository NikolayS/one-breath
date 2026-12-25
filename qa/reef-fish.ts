// bun qa/reef-fish.ts
// Sea goldies, butterflyfish and parrotfish of the Egyptian reefs: size and
// place, room round every fish, motion, cover, and the swim out to them.
import assert from 'node:assert/strict'
import * as T from 'three'
import { cliff, releaseTree } from '../src/scene.ts'
import { reefGarden } from '../src/architecture.ts'
import { benthos } from '../src/seascape.ts'
import { archReef } from '../src/arch.ts'
import { habitat, lighthouseSlope } from '../src/habitat.ts'
import { randGen, Sea } from '../src/ocean.ts'
import { dahabAxis, splitCliff } from '../src/reef-light.ts'
import { redSeaLife, residents } from '../src/red-sea.ts'
import { rockAhead, rockAround } from '../src/reef-rock.ts'
import { plateOf, plateTilt } from '../src/coral-home.ts'
import { reefTop } from '../src/reef-top.ts'
import { reefGuide, shallow } from '../src/reef-guide.ts'
import { SurfaceSwim, crest, reefSites } from '../src/drift.ts'
import { schools } from '../src/ecology.ts'
import { span, type Kind } from '../src/reef-fish.ts'
import { Dive } from '../src/engine.ts'
import { advanceRest, snorkelPose } from '../src/surface.ts'
import { displacement } from '../src/swell.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const { abs, hypot, max, min } = Math
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x,y,z)
T.ImageLoader.prototype.load = (() => undefined) as never

function world(id: number, target: number, low: boolean, zone?: number) {
  const sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = {}
  sea.reefMaterial = () => new T.ShaderMaterial({ side: T.DoubleSide })
  const w: any = { scene: new T.Scene(), sea, low, zone, dive: { site: sites[id], target } }
  let formation
  if (zone != null) habitat(w)
  else {
    formation = cliff(w)
    if (id === 1) w.arch = archReef(w,dahabAxis)
    if (id === 9) lighthouseSlope(w,randGen(613*9))
    reefGarden(w)
    if (formation) {
      benthos(w)
      splitCliff(formation.wall,formation.rocks)
      w.top = reefTop(w,formation.wall)
    }
  }
  w.solid = zone != null ? [w.bed,...w.scene.children.filter(o => o instanceof T.InstancedMesh && o.geometry.type === 'IcosahedronGeometry')] :
    id === 1 ? [w.arch.getObjectByName('Saddle')] : formation ? [formation.wall,...formation.wall.children,formation.rocks,...formation.rocks.children,w.top?.flat].filter(Boolean) : []
  w.step = redSeaLife(w,formation,w.top?.flat)
  w.scene.traverse(o => { if (o.name === 'Reef den') w.solid.push(o) })
  w.scene.updateMatrixWorld(true)
  return w
}
const names: Record<Kind, string> = { goldie: 'Sea goldies', bluecheek: 'Bluecheek butterflyfish', parrot: 'Rusty parrotfish' }
// Nobody near, but close enough for the reef to be awake.
const nobody = (w) => w.step.colonies[0].at.clone().add(vec(0,11,0))
type Pose = { p: T.Vector3, nose: T.Vector3, length: number }
const poses = (w, kind: Kind): Pose[] => {
  const mesh = w.scene.getObjectByName(names[kind]) as T.InstancedMesh | undefined
  if (!mesh) return []
  const a = mesh.instanceMatrix.array
  return Array.from({ length: mesh.instanceMatrix.count },(_,i) => {
    const nose = vec(a[16*i],a[16*i+1],a[16*i+2]), length = nose.length()
    return { p: vec(a[16*i+12],a[16*i+13],a[16*i+14]), nose: nose.divideScalar(length), length }
  })
}
const raw = (w) => (Object.values(names).flatMap(n => [...((w.scene.getObjectByName(n) as T.InstancedMesh)?.instanceMatrix.array ?? [])]))
// Exact distance to the stone as it is drawn.
const face = new T.Triangle(), touch = vec()
function gap(rock: number[], p: T.Vector3, reach = .6) {
  let near = reach
  for (let i = 0; i < rock.length; i += 9) {
    if (min(rock[i],rock[i+3],rock[i+6]) > p.x+near || max(rock[i],rock[i+3],rock[i+6]) < p.x-near || min(rock[i+1],rock[i+4],rock[i+7]) > p.y+near ||
      max(rock[i+1],rock[i+4],rock[i+7]) < p.y-near || min(rock[i+2],rock[i+5],rock[i+8]) > p.z+near || max(rock[i+2],rock[i+5],rock[i+8]) < p.z-near) continue
    face.a.fromArray(rock,i)
    face.b.fromArray(rock,i+3)
    face.c.fromArray(rock,i+6)
    near = min(near,face.closestPointToPoint(p,touch).distanceTo(p))
  }
  return near
}
const stone = (w, p: T.Vector3, reach: number) => rockAround(w.solid,p,reach,w.placed ??= new Map(),true)
const triangles = (o: T.Object3D) => { let n = 0; o.traverse(m => { if (m instanceof T.Mesh) n += m.geometry.index!.count/3*(m instanceof T.InstancedMesh ? m.count : 1) }); return n }

// Everything that depends on how the rocks fall.
function place(id: number, target: number, low: boolean, zone?: number) {
  const w = world(id,target,low,zone), where = `${sites[id].name}${zone == null ? ` ${target} m` : ' garden'} ${low ? 'Low' : 'High'}`
  const reef = w.scene.getObjectByName('Red Sea reef fish'), corals = w.step.colonies
  assert(reef,where+': no reef fish')
  const far = nobody(w)
  w.step(12,far)
  assert(reef.visible)
  const deep = id === 9 && zone == null, homes = new Set(corals.map(c => Math.floor(c.seed/13))).size
  assert.equal(homes,id === 24 || id === 45 ? 2 : 1,where+': a home found no place')
  const main = corals.filter(c => c.seed < 13)
  assert(main.length >= 3,`${where}: ${main.length} corals`)
  assert(deep || main.some(c => c.kind === 'table'),where+': no table coral for the pair')
  // Rooted in the stone, with nothing hanging free.
  for (const c of corals) assert(gap(stone(w,c.at,.5),c.at) < .035,`${where}: ${c.kind} floats ${gap(stone(w,c.at,.5),c.at).toFixed(2)} m off the rock`)
  // No ridge of rock runs through the table.
  for (const c of main) if (c.kind === 'table') {
    const hub = plateOf(c), round = stone(w,hub,1.2), tilt = plateTilt(c.out), x = vec().crossVectors(tilt,c.out).normalize(), z = vec().crossVectors(x,tilt)
    for (let a = 0; a < 6.28; a += .13) {
      const rim = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z,Math.sin(a)).addScaledVector(tilt,.13).normalize()
      assert(rockAhead(round,hub,rim) > .9*c.size,where+': rock through the table')
    }
  }
  const goldies = poses(w,'goldie'), pair = poses(w,'bluecheek')
  assert.equal(pair.length,deep ? 0 : 2,where+': butterflyfish come in pairs')
  const rail = id === 24 || id === 45
  for (const { p, length } of goldies) {
    const whole = length*span.goldie
    assert(whole > .062 && whole < .153,`${where}: goldie of ${whole.toFixed(3)} m`)
    assert(p.y < -.5 && p.y > -44,`${where}: goldie at ${p.y.toFixed(2)} m`)
    assert(gap(stone(w,p,.4),p) > .055,`${where}: goldie ${gap(stone(w,p,.4),p).toFixed(3)} m from the rock`)
    assert(min(...corals.map(c => c.at.distanceTo(p)-c.size)) < 1.45,where+': goldie far from cover')
    assert(!rail || p.z > 3.45,`${where}: goldie on the camera rail at ${p.z.toFixed(2)}`)
  }
  for (const { p, length } of pair) {
    const whole = length*span.bluecheek
    assert(whole > .15 && whole <= .23,`${where}: butterflyfish of ${whole.toFixed(3)} m`)
    assert(p.y < -1 && p.y > -20,where+': butterflyfish depth')
    assert(gap(stone(w,p,.4),p) > .05,where+': butterflyfish in the rock')
  }
  // Four draws. The part of the open-water shoal they replace took 15,000
  // triangles, and culling drops whichever home is out of view.
  assert(reef.children.length <= 4,where+': draws')
  assert(triangles(reef) <= (low ? 7600 : 30000),`${where}: ${triangles(reef)} triangles`)
  return w
}

// Egypt and nowhere else, and no goldies out in the blue any more.
for (const site of sites) if (/Egypt/.test(site.place)) assert(!schools[site.id].slice(0,2).includes('anthias'),site.name)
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
for (const low of [false,true]) {
  for (const id of reefSites) for (const target of [12,20,30,60]) place(id,target,low)
  place(1,30,low)
  place(9,40,low)
  place(9,40,low,1)
}

// Two minutes of life at each kind of home.
for (const [id,zone] of [[45,undefined],[1,undefined],[9,1]] as const) {
  const w = world(id,30,false,zone), dt = 1/15, where = sites[id].name+(zone ? ' garden' : ''), corals = w.step.colonies
  const centre = corals.reduce((s,c) => s.addScaledVector(c.at,1/corals.length),vec())
  const rock = stone(w,centre,id === 1 ? 5 : 6), far = nobody(w)
  const astern: Record<string,number> = {}
  let was: Record<string,Pose[]> = {}, still = 0, upstream = 0, together = 0, bites = 0, fastest = 0, moved = 0, samples = 0
  for (let k = 0; k < 1800; k++) {
    const t = 200+k*dt
    w.step(t,far)
    const now = { goldie: poses(w,'goldie'), bluecheek: poses(w,'bluecheek'), parrot: poses(w,'parrot') }
    const axis = id === 1 ? vec(Math.cos(dahabAxis),0,-Math.sin(dahabAxis)) : vec(-1,0,0), flow = max(-1,min(1,3*Math.sin(t/61+1.1)))
    for (const kind of ['goldie','bluecheek','parrot'] as const) for (const [i,{ p, nose, length }] of now[kind].entries()) {
      assert(Number.isFinite(p.x+nose.x+length),where+': lost '+names[kind])
      if (p.y > 0) continue
      const before = was[kind]?.[i]
      if (k%5 === 0 && (kind !== 'goldie' || i%6 === k/5%6)) assert(gap(rock,p,.3) > (kind === 'parrot' ? .035 : .03),`${where}: ${names[kind]} ${i} in the rock at ${t.toFixed(1)} s, ${p.toArray().map(x => x.toFixed(2))}`)
      if (k%5 === 0 && kind !== 'goldie') assert(gap(rock,p.clone().addScaledVector(nose,-.42*length),.3) > .008,`${where}: the tail of ${names[kind]} ${i} in the rock at ${t.toFixed(1)} s`)
      if (!before || before.p.y > 0) continue
      const v = p.clone().sub(before.p).divideScalar(dt), speed = v.length()
      // Bursts of a dozen body lengths a second, never a jump.
      assert(speed < (kind === 'goldie' ? 2.1 : kind === 'bluecheek' ? .8 : 1.5),`${where}: ${names[kind]} at ${speed.toFixed(2)} m/s`)
      // Half a turn takes a fifth of a second. None flips over in one frame,
      // and none is carried along tail first.
      const swing = abs(Math.atan2(nose.clone().cross(before.nose).y,nose.x*before.nose.x+nose.z*before.nose.z))/dt
      if (hypot(nose.x,nose.z) > .3 && hypot(before.nose.x,before.nose.z) > .3) assert(swing < (kind === 'goldie' ? 15.2 : 3.5),`${where}: ${names[kind]} turns at ${swing.toFixed(1)} rad/s`)
      const key = kind+i
      astern[key] = speed > .35 && v.dot(nose)/speed < -.2 ? (astern[key] ?? 0)+1 : 0
      assert(astern[key] < 4,`${where}: ${names[kind]} swims backwards at ${t.toFixed(1)} s`)
      if (kind !== 'goldie') continue
      samples++
      moved += speed
      fastest = max(fastest,speed)
      if (speed < .10 && abs(flow) > .6) { still++; if (nose.dot(axis)*flow > .3) upstream++ }
    }
    const [a,b] = now.bluecheek
    if (a.p.distanceTo(b.p) < .85) together++
    assert(a.p.distanceTo(b.p) > .09,where+': the pair collides')
    for (const { p, nose, length } of now.parrot) if (p.y < 0 && gap(rock,p.clone().addScaledVector(nose,.5*length),.1) < .035) bites++
    was = now
  }
  assert(upstream > .72*still,`${where}: ${(100*upstream/still).toFixed(0)}% face the current`)
  assert(fastest > .35 && moved/samples < .30 && moved/samples > .03,`${where}: goldies average ${(moved/samples).toFixed(2)} m/s, best ${fastest.toFixed(2)}`)
  assert(together > .8*1800,`${where}: the pair is together ${(together/18).toFixed(0)}% of the time`)
  if (poses(w,'parrot').length) assert(bites > 20,`${where}: parrotfish never reach the rock (${bites})`)

  // A replay may arrive at the same second from anywhere.
  w.step(41.7,far)
  const there = raw(w)
  for (const t of [3,88,212.4]) w.step(t,far)
  w.step(41.7,far)
  assert.deepEqual(raw(w),there)

  // A visitor sends them into the coral at once. They come out slowly.
  const cover = () => { const l = poses(w,'goldie').filter(o => o.p.distanceTo(home) < 2.2); return l.reduce((s,o) => s+min(...corals.map(c => c.at.distanceTo(o.p))),0)/l.length }
  const home = w.step.sights.find(s => s.key === 'goldie').home.clone(), visitor = home.clone().add(vec(0,.25,0))
  // Before the first wave of alarm of their own.
  let t = 2
  const run = (seconds: number, eye: T.Vector3) => { for (let k = 0; k < seconds*30; k++) w.step(t += 1/30,eye) }
  run(1,far)
  const open = cover()
  run(.7,visitor)
  const hidden = cover()
  assert(hidden < .62*open,`${where}: goldies stay out, ${open.toFixed(2)} to ${hidden.toFixed(2)} m from the coral`)
  run(.7,far)
  assert(cover() < hidden+.62*(open-hidden),where+': goldies are back too soon')
  run(9,far)
  assert(cover() > .8*open,where+': goldies never return')
}

// Parrotfish pass through. Over ten minutes they are sometimes there and
// sometimes not, and at the Blue Hole some dives have none.
{
  const w = world(24,30,false), far = nobody(w)
  let there = 0
  for (let t = 0; t < 600; t += 2) { w.step(t,far); if (poses(w,'parrot').some(o => o.p.y < 0 && o.p.distanceTo(w.step.sights[0].home) < 6)) there++ }
  assert(there > 45 && there < 230,`parrotfish near home ${(there/3).toFixed(0)}% of the time`)
  let none = 0
  for (const target of [20,25,30,35,40,45,50,55,60,65,70,75]) if (!poses(world(1,target,true),'parrot').length) none++
  assert(none > 2 && none < 9,`${none} of 12 dives without parrotfish`)
}

// From the buoy to the reef. Deep enough to swim over everywhere, and the
// guide leads to the goldies and names them.
for (const id of reefSites) for (const low of [false,true]) {
  const w = world(id,30,low), ray = new T.Raycaster(), rocks = w.solid
  for (let x = -13; x <= 13; x += 1) for (let z = 3; z <= crest+.5; z += .5) {
    if (hypot(x,z) > 15) continue
    ray.set(vec(x,.5,z),vec(0,-1,0))
    ray.far = 14
    const hit = ray.intersectObjects(rocks,true)[0]
    assert(!hit || hit.point.y < -.72,`${sites[id].name}: rock ${(-(hit?.point.y ?? 0)).toFixed(2)} m deep at ${x}/${z}`)
    if (z > 7.6 && abs(x) < 11) assert(hit && hit.point.y > -3.4,`${sites[id].name}: no reef flat at ${x}/${z}`)
  }
  for (const c of w.top.colonies) assert(c.at.y+c.size < -.75,'coral at the surface')
  for (const { p } of poses(w,'goldie')) assert(p.y < -.5)
  const swim = new SurfaceSwim({ site: sites[id], pool: false, gear: {} } as never)
  let found = '', at = 0, yaw = 0, last = '', since = -9
  for (let k = 0; k < 60*40; k++) {
    w.step(k/60,vec(swim.x,-.15,swim.z))
    const aim = reefGuide(swim as never,w.step.sights,true)!
    // Steer by the hint alone.
    if (!found) yaw += (aim.side === 'ahead' ? 0 : aim.side === 'to your left' ? 1 : -1)*.6/60
    yaw = swim.advance(1/60,true,yaw)
    if (aim.found && !found) { found = aim.found.name; at = swim.age }
    if (aim.found && aim.found.name !== last) {
      assert(swim.age-since > 4.9,`${last} gives way to ${aim.found.name} after ${(swim.age-since).toFixed(1)} s`)
      last = aim.found.name
      since = swim.age
    }
    assert(swim.z <= crest+1e-6 && hypot(swim.x,swim.z) <= swim.limit+1e-6,'past the reef')
  }
  assert.equal(found,'Sea goldies')
  assert(at < 12,`goldies after ${at.toFixed(1)} s`)
}
// With the mask in the water the lens follows below the surface. It keeps
// clear of the rock and the corals, and dips and rises without a jump.
for (const id of [...reefSites,1]) for (const [width,height] of [[390,844],[844,390]]) {
  const w = world(id,30,false), corals = [...w.step.colonies,...(w.top?.colonies ?? [])], where = `${sites[id].name} ${width}x${height}`
  const scene = cameraScene(0,{}), lens = scene.camera, dt = 1/60
  scene.w = scene.host.clientWidth = width
  scene.h = scene.host.clientHeight = height
  lens.aspect = width/height
  const d = scene.dive = new Dive({ site: sites[id], code: 'CWT', target: 30 })
  scene.time = 0
  scene.render(0)
  const swim = d.drift = new SurfaceSwim(d,scene)
  let was: T.Vector3 | undefined, wet = false, crossings = 0, frames = 0
  scene.yaw = 0
  for (let k = 0; k < 60*36; k++) {
    const t = k*dt, goal = id === 1 ? dahabAxis+Math.PI/2 : t < 9 ? 0 : t < 14 ? 1.3 : t < 20 ? -1.9 : 2.9, turn = Math.atan2(Math.sin(goal-scene.yaw),Math.cos(goal-scene.yaw))
    // Down, a look above the water on the way, and down again.
    d.snorkeling = t > 1 && !(t > 30 && t < 33)
    scene.yaw += max(-1.1*dt,min(1.1*dt,turn))
    scene.time += dt
    advanceRest(d,dt)
    scene.yaw = swim.advance(dt,t > 1 && t < 27,scene.yaw)
    scene.render(0)
    const eye = lens.position.clone(), level = eye.y-displacement(sites[id],eye.x,eye.z,scene.time)
    // Seen from the swimmer, who turns with it.
    const place = eye.clone().sub(vec(swim.x,0,swim.z)).applyAxisAngle(vec(0,1,0),-swim.gaze)
    if (t > 1.3 && was) assert(place.distanceTo(was)/dt < 2.6,`${where}: lens at ${(place.distanceTo(was)/dt).toFixed(1)} m/s, ${t.toFixed(2)} s`)
    if (was && level < 0 !== wet) crossings++
    wet = level < 0
    was = place
    if (snorkelPose(d).prone < 1 || swim.away < 1) continue
    frames++
    assert(level < -.3,`${where}: the lens is ${(-level).toFixed(2)} m deep`)
    if (k%4) continue
    assert(gap(stone(w,eye,.6),eye) > .42,`${where}: rock at the lens after ${t.toFixed(1)} s`)
    for (const c of corals) assert(c.at.distanceTo(eye)-c.size > .15,`${where}: ${c.kind} at the lens after ${t.toFixed(1)} s`)
  }
  assert(frames > 1500 && crossings === 3,`${where}: ${frames} frames below, ${crossings} crossings`)
}
// Below the reach of a mask nothing is promised.
assert.equal(shallow(world(9,40,false).step.sights).length,0)
assert.deepEqual(Object.keys(residents).map(Number).filter(id => /Egypt/.test(sites[id].place)).length,Object.keys(residents).length)

// Leaving the site frees every buffer and shader.
for (const low of [false,true]) {
  const w = world(24,30,low), owned = new Set<T.EventDispatcher<{ dispose: {} }>>()
  for (const root of [w.scene.getObjectByName('Red Sea reef fish'),w.top.top]) root.traverse(m => { if (m instanceof T.Mesh) { owned.add(m.geometry); owned.add(m.material) } })
  const left = new Set(owned)
  for (const o of owned) o.addEventListener('dispose',() => left.delete(o))
  releaseTree(w.scene)
  assert.equal(left.size,0,'leaks on leaving the site')
}
console.log('Reef fish: homes at four sites and the garden, size, room, current, cover, visitors, visits, the swim out, its camera and release OK')
