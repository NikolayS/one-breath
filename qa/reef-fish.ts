// bun qa/reef-fish.ts
// Sea goldies, butterflyfish and parrotfish of the Egyptian reefs: size and
// place, room round every fish, motion, cover, and the swim out to them.
import assert from 'node:assert/strict'
import * as T from 'three'
import { cliff, releaseTree } from '../src/scene.ts'
import { reefGarden } from '../src/architecture.ts'
import { livingSites } from '../src/living-reef.ts'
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
    if (!livingSites.includes(id)) reefGarden(w)
    if (formation) {
      if (id !== 1) benthos(w)
      splitCliff(formation.wall,formation.rocks)
      w.top = reefTop(w,formation.wall)
    }
  }
  w.solid = zone != null ? [w.bed,...w.scene.children.filter(o => o instanceof T.InstancedMesh && o.geometry.type === 'IcosahedronGeometry')] :
    id === 1 ? ['Saddle','Refracting rim'].map(n => w.arch.getObjectByName(n)) : formation ? [formation.wall,...formation.wall.children,formation.rocks,...formation.rocks.children,w.top?.flat].filter(Boolean) : []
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

// At a switchback the Bluecheek follower once jumped across its partner.
// Sample the first circuit too. The longer habitat checks start at 200 s.
for (const low of [false,true]) {
  const w = world(1,30,low), eye = nobody(w)
  let previous: Pose[] = []
  for (let k = 0; k < 320*15; k++) {
    w.step(k/15,eye)
    const pair = poses(w,'bluecheek')
    assert.equal(pair.length,2)
    assert(pair[0].p.distanceTo(pair[1].p) > .09,'Bluecheek pair collides')
    pair.forEach(({ p },i) => {
      if (previous[i]) assert(p.distanceTo(previous[i].p)*15 < .8,
        `Bluecheek ${i} jumps at ${(k/15).toFixed(2)} s on ${low ? 'Low' : 'High'}`)
    })
    previous = pair
  }
  releaseTree(w.scene)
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

// All of them are fish of the day. By dusk part of the shoal has gone in.
// After dark it sleeps among the branches, the pair rests under its table
// and no parrotfish is about. Dives get darker than photo swims.
for (const [id,zone,dusk,dark] of [[24,undefined,.53,1],[45,undefined,.53,1],[9,1,.37,.57]] as const) for (const low of [false,true]) {
  const w = world(id,30,low,zone), far = nobody(w), where = `${sites[id].name} ${low ? 'Low' : 'High'}`
  // How much of the shoal is within reach of a coral, over half a minute.
  const inside = (value: number) => {
    w.sea.u.dusk = { value }
    let near = 0, all = 0
    for (let t = 100; t < 130; t += 3) {
      w.step(t,far)
      for (const { p } of poses(w,'goldie')) { all++; if (w.step.colonies.some(c => c.at.clone().addScaledVector(c.up,.5*c.size).distanceTo(p) < .85*c.size)) near++ }
    }
    return near/all
  }
  const [day,evening,night] = [0,dusk,dark].map(inside)
  if (process.env.SHOW) console.log(where,'in the coral by day, dusk, night',[day,evening,night].map(x => (100*x).toFixed(0)+'%').join(' '))
  assert(day < .42 && evening > day+.10 && evening < .72 && night > .90,`${where}: ${[day,evening,night].map(x => (100*x).toFixed(0)).join(', ')}% in the coral by day, dusk and night`)
  assert(poses(w,'parrot').every(o => o.p.y > 9),where+': parrotfish at night')
  const table = w.step.colonies.find(c => c.kind === 'table')
  if (table) for (const { p } of poses(w,'bluecheek')) assert(p.y < plateOf(table).y && p.distanceTo(plateOf(table)) < 1.5*table.size,where+': the pair is out at night')
  // A swimmer is only sent to animals that are about.
  if (zone == null) {
    const about = (value: number) => {
      w.sea.u.dusk = { value }
      w.step(127,far)
      const { total } = reefGuide({ x: 0, z: 0, gaze: 0, age: 9 },w.step.sights)!, kinds = [...new Set(shallow(w.step.sights).map(s => s.key))].sort()
      assert.equal(total,kinds.length)
      return kinds.join()
    }
    assert.equal(about(0),'bluecheek,goldie,lionfish,moray,parrot')
    assert.equal(about(dusk),about(0))
    assert.equal(about(dark),'lionfish,moray')
    // The moray next door is mentioned while the lionfish is on show.
    const lion = w.step.sights.find(s => s.key === 'lionfish'), { x, z } = lion.pos
    const card = (shown: number) => reefGuide({ x, z, gaze: 0, age: 9+shown, sightings: new Map([['lionfish',9]]), spotted: lion },w.step.sights)!
    assert.deepEqual([1,3].map(shown => [card(shown).found?.name,card(shown).next]),[[lion.name,undefined],[lion.name,'Giant moray']])
  }
  // The same second looks the same whether it was reached by day or by night.
  const there = raw(w)
  w.step(400,far)
  w.step(127,far)
  assert.deepEqual(raw(w),there)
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

// From the buoy to the reef. Deep enough to swim over everywhere.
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
}
// At the buoy, about to swim off, on a screen of this size.
function afloat(w, id: number, width: number, height: number, view = 0) {
  const scene = cameraScene(view,{}), lens = scene.camera, d = scene.dive = new Dive({ site: sites[id], code: 'CWT', target: 30 })
  scene.w = scene.host.clientWidth = width
  scene.h = scene.host.clientHeight = height
  lens.aspect = width/height
  scene.time = 0
  scene.residents = w.step
  scene.render(0)
  const swim = d.drift = new SurfaceSwim(d,scene)
  scene.yaw = 0
  return { scene, lens, d, swim }
}
// Somebody who does only what the words on the screen say meets the shoal, a
// lionfish and a moray. Each is named when it can be made out in the picture
// they have just then, on a phone and on a desk, over the shoulder and
// through the mask, and nothing hides it. On a phone the same holds for
// somebody who swims on at every find, and only lets up to turn round.
for (const id of [...reefSites,1]) for (const low of [false,true]) {
  const w = world(id,30,low), dt = 1/30, ray = new T.Raycaster(), growth = ['Hard corals','Reef flat corals'].flatMap(n => w.scene.getObjectByName(n) ?? [])
  assert.equal(growth.length,id === 1 ? 1 : 2)
  for (const view of [0,2]) for (const [width,height,restless] of low ? [[390,844,0]] : [[390,844,0],[1170,660,0],[390,844,1]]) {
    const { scene, d, swim } = afloat(w,id,width,height,view), wanted = ['Sea goldies','Red Sea lionfish','Giant moray'], met: string[] = []
    const where = `${sites[id].name} ${low ? 'Low' : 'High'} ${view ? 'mask' : 'follow'} ${width}x${height}${restless ? ' without a stop' : ''}`
    const limit = restless ? 45 : 34, course = { side: 0, turn: 1, held: 0, gaze: 0 }
    for (let k = 0, last = '', since = -9; k < limit/dt && !wanted.every(n => met.includes(n)); k++) {
      d.snorkeling = k*dt > 1
      w.step(k*dt,vec(swim.x,-.15,swim.z))
      const aim = reefGuide(swim,w.step.sights,d.snorkeling && scene.camera)!, name = aim.found?.name ?? ''
      if (name && name !== last) {
        // Long enough to read, and to look at a lionfish or a moray.
        assert(swim.age-since > (/moray|lionfish/.test(name) && !/moray|lionfish/.test(last) ? 1.9 : 4.9),`${where}: ${last} gives way to ${name} after ${(swim.age-since).toFixed(1)} s`)
        met.push(last = name)
        since = swim.age
        if (/moray|lionfish/.test(name)) {
          // There is a second lionfish at every site. The nearest of those
          // in the picture counts.
          const away = (s) => { const p = s.pos.clone().project(scene.camera); return s.pos.distanceTo(scene.camera.position)+(p.z < 1 && max(abs(p.x),abs(p.y)) < .9 ? 0 : 99) }
          const { pos, home } = w.step.sights.filter(s => s.name === name).sort((a,b) => away(a)-away(b))[0]
          const p = pos.clone().project(scene.camera), eye = scene.camera.position, far = pos.distanceTo(eye)
          const tall = .30*height/(2*far*Math.tan(scene.camera.fov*Math.PI/360))
          assert(p.z < 1 && abs(p.x) < .9 && abs(p.y) < .9 && tall > 22,`${where}: ${name} named at ${p.x.toFixed(2)}/${p.y.toFixed(2)}, ${tall.toFixed(0)} px`)
          assert(eye.y < displacement(sites[id],eye.x,eye.z,scene.time),`${where}: ${name} named from above the water`)
          assert(width < height ? p.y > -.5 : abs(p.x) > .5 || p.y > -.33,`${where}: ${name} named behind the buttons at ${p.x.toFixed(2)}/${p.y.toFixed(2)}`)
          // Nor is it hidden by the rock or by a coral. The tip of a snout
          // is not enough to go by.
          for (const part of name === 'Giant moray' ? [pos,pos.clone().lerp(home,.4)] : [pos]) {
            ray.set(eye,part.clone().sub(eye).normalize())
            ray.far = part.distanceTo(eye)-.16
            const [{ object } = {} as never] = ray.intersectObjects([...w.solid,...growth],true)
            assert(!object,`${where}: ${object?.name || 'rock'} hides the ${part === pos ? '' : 'neck of the '}${name}`)
          }
        }
      }
      // They turn towards what they read, swim when it is ahead, and stay
      // for a look at whatever they find.
      const { way } = aim
      let turn = name && !restless || !way || /ahead|below/.test(way) ? 0 : /left/.test(way) ? 1 : -1
      if (restless) {
        // Where the reef won't let them round, they turn the other way.
        if (turn !== course.side) Object.assign(course,{ side: turn, turn: 1, held: 0, gaze: swim.gaze })
        else if ((course.held += dt) > 1.5) Object.assign(course,{ turn: abs(Math.sin((swim.gaze-course.gaze)/2)) < .25 ? -course.turn : course.turn, held: 0, gaze: swim.gaze })
        turn *= course.turn
      }
      scene.time += dt
      advanceRest(d,dt)
      scene.yaw = swim.advance(dt,restless ? !way || /ahead|below/.test(way) || aim.metres > 2.2 : !name && (/ahead/.test(way) || aim.metres > 3 && !/behind/.test(way)),scene.yaw+.8*turn*dt)
      scene.render(0)
      scene.camera.updateMatrixWorld()
      assert(!id || id === 1 || swim.z <= crest+1e-6 && hypot(swim.x,swim.z) <= swim.limit+1e-6,where+': past the reef')
    }
    for (const n of wanted) assert(met.includes(n),`${where}: no ${n} within ${limit} s, only ${met.join(', ')}`)
  }
}
// Whatever counts as seen does show, from anywhere at the surface: past the
// rock and the corals, and of a moray more than the tip of its snout.
for (const id of [...reefSites,1]) {
  const w = world(id,30,false), ray = new T.Raycaster(), solid = [...w.solid,...['Hard corals','Reef flat corals'].flatMap(n => w.scene.getObjectByName(n) ?? [])], all = { seen: 0, tip: 0 }
  for (let t = 0; t < 8; t += .5) w.step(t,vec(0,11,0))
  for (const { name, pos, home, clear } of w.step.sights.filter(s => s.room && s.home.y > -7)) for (let turn = 0; turn < 2*Math.PI; turn += Math.PI/16) for (let away = 1.2; away < 4.5; away += .4) {
    const eye = vec(pos.x+away*Math.sin(turn),-.5,pos.z+away*Math.cos(turn))
    if (gap(stone(w,eye,.45),eye) < .44) continue
    const open = [pos,pos.clone().lerp(home,.4)].map(part => {
      ray.set(eye,part.clone().sub(eye).normalize())
      ray.far = part.distanceTo(eye)-.20
      return !ray.intersectObjects(solid,true).length
    })
    const seen = clear(eye), moray = name === 'Giant moray'
    assert(!seen || open[0] && (!moray || open[1]),`${sites[id].name}: ${name} ${open[0] ? 'shows only its snout' : 'is hidden'} from ${eye.toArray().map(x => x.toFixed(1)).join('/')}`)
    if (seen) all.seen++
    if (moray && open[0] && !open[1]) all.tip++
  }
  assert(all.seen > 300 && all.tip > 2,`${sites[id].name}: ${JSON.stringify(all)}`)
  if (process.env.SHOW) console.log(sites[id].name,all)
}
// With the mask in the water the lens follows below the surface. It keeps
// clear of the rock and the corals, and dips and rises without a jump.
for (const id of [...reefSites,1]) for (const [width,height] of [[390,844],[844,390]]) {
  const w = world(id,30,false), corals = [...w.step.colonies,...(w.top?.colonies ?? [])], where = `${sites[id].name} ${width}x${height}`
  const { scene, lens, d, swim } = afloat(w,id,width,height), dt = 1/60, look = vec()
  let was: T.Vector3 | undefined, wet = false, crossings = 0, frames = 0, swing = 0, aimed = 0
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
    // It looks towards a lionfish or a moray without swinging round to it.
    const aim = Math.atan2(lens.getWorldDirection(look).x,look.z)-swim.gaze, swung = abs(Math.atan2(Math.sin(aim-aimed),Math.cos(aim-aimed)))/dt
    aimed = aim
    if (snorkelPose(d).prone < 1 || swim.away < 1) continue
    if (frames++) swing = max(swing,swung)
    assert(level < -.3,`${where}: the lens is ${(-level).toFixed(2)} m deep`)
    if (k%4) continue
    assert(gap(stone(w,eye,.6),eye) > .42,`${where}: rock at the lens after ${t.toFixed(1)} s`)
    for (const c of corals) assert(c.at.distanceTo(eye)-c.size > .15,`${where}: ${c.kind} at the lens after ${t.toFixed(1)} s`)
  }
  assert(frames > 1500 && crossings === 3,`${where}: ${frames} frames below, ${crossings} crossings`)
  if (process.env.SHOW) console.log(where,'lens turns at up to',swing.toFixed(2),'rad/s against the swimmer')
  assert(swing < .8,`${where}: the view swings at ${swing.toFixed(2)} rad/s`)
}
// Past the animals of the Blue Hole the reef rises almost to the surface.
// Whoever swims on, along its edge and back to the buoy, has water to swim
// in, and the lens stays off the rock.
for (const low of [false,true]) {
  const w = world(1,30,low), ray = new T.Raycaster(), dt = 1/30
  let least = Infinity, near = Infinity
  for (const [width,height] of [[390,844],[1170,660]]) for (let bearing = -150; bearing <= 30; bearing += low ? 18 : 12) {
    const { scene, lens, d, swim } = afloat(w,1,width,height)
    let far = 0
    for (let k = 0; k < 36/dt; k++) {
      const t = k*dt, back = t > 22, where = `Blue Hole ${low ? 'Low' : 'High'} ${width}x${height} on ${bearing}° after ${t.toFixed(1)} s`
      // They steer out, hold Swim until the edge has turned them, and return.
      const off = (back ? Math.atan2(-swim.x,-swim.z) : bearing*Math.PI/180)-scene.yaw
      if (t < 5 || back) scene.yaw += max(-1.2,min(1.2,3*Math.atan2(Math.sin(off),Math.cos(off))))*dt
      d.snorkeling = t > 1
      scene.time += dt
      advanceRest(d,dt)
      scene.yaw = swim.advance(dt,hypot(swim.x,swim.z) > 4 || !back,scene.yaw)
      scene.render(0)
      far = max(far,hypot(swim.x,swim.z))
      if (k%3 || t < 2) continue
      ray.set(vec(swim.x,1,swim.z),vec(0,-1,0))
      const water = (ray.intersectObjects(w.solid,true)[0]?.distance ?? 99)-1, eye = lens.position, room = gap(stone(w,eye,.6),eye)
      least = min(least,water)
      near = min(near,room)
      assert(water > 1.2,`${where}: a swimmer in ${water.toFixed(2)} m of water`)
      assert(room > .42,`${where}: rock ${room.toFixed(2)} m from the lens`)
    }
    assert(far > 11.5,`Blue Hole on ${bearing}°: only ${far.toFixed(1)} m from the buoy`)
  }
  if (process.env.SHOW) console.log(`Blue Hole edge, ${low ? 'Low' : 'High'}: at least ${least.toFixed(2)} m of water, rock ${near.toFixed(2)} m from the lens`)
}
// Whoever stops beside a lionfish or a moray gets a closer look at it. The
// lens goes there and back without a jolt, clear of the rock, the corals and
// the swimmer, and shows the animal above the buttons.
for (const id of [...reefSites,1]) for (const [width,height] of [[390,844],[1170,660]]) {
  const w = world(id,30,false), corals = [...w.step.colonies,...(w.top?.colonies ?? [])], dt = 1/40
  const homes = w.step.sights.filter(s => s.room && s.home.y > -7), turns: string[] = []
  assert(homes.length > 1)
  for (const who of homes) {
    const { scene, lens, d, swim } = afloat(w,id,width,height), where = `${sites[id].name} ${width}x${height} beside the ${who.name} at ${who.home.x.toFixed(1)}/${who.home.z.toFixed(1)}`
    const { front } = who, size = (s) => s.length*height/(2*s.pos.distanceTo(lens.position)*Math.tan(lens.fov*Math.PI/360))
    let stopped = 0, was: { eye: T.Vector3, look: T.Vector3 } | undefined, small = 0, seen = ''
    for (let k = 0; k < 40*60 && !(stopped && k*dt > stopped+22); k++) {
      const t = k*dt, rest = stopped && t < stopped+16, way = Math.atan2(front.x-swim.x,front.z-swim.z)-swim.gaze, far = hypot(front.x-swim.x,front.z-swim.z)
      d.snorkeling = t > 1
      w.step(t,vec(swim.x,-.15,swim.z))
      reefGuide(swim,w.step.sights,d.snorkeling && lens)
      if (!stopped && far < .7) {
        stopped = t
        small = size(who)
      }
      if (!stopped && far > .9) scene.yaw += max(-1,min(1,3*Math.atan2(Math.sin(way),Math.cos(way))))*dt
      scene.time += dt
      advanceRest(d,dt)
      scene.yaw = swim.advance(dt,t > 1.2 && !rest,scene.yaw)
      scene.render(0)
      lens.updateMatrixWorld()
      const eye = lens.position.clone(), look = lens.getWorldDirection(vec()), { subject, study } = swim
      if (subject && !seen.endsWith(subject.sight.key)) seen += ' '+subject.sight.key
      if (stopped && t > stopped+5 && t < stopped+5+dt) {
        assert(subject && study > .9,where+': nothing to look at')
        const { sight } = subject, p = sight.pos.clone().project(lens)
        assert(size(sight) > 105 && size(sight) > 2*small,`${where}: ${sight.name} at ${size(sight).toFixed(0)} px, ${small.toFixed(0)} before`)
        assert(abs(p.x) < .2 && p.y > -.2 && p.y < .4 && sight.clear(eye),`${where}: ${sight.name} at ${p.x.toFixed(2)}/${p.y.toFixed(2)}`)
      }
      if (stopped && t > stopped+20) assert(study < .03,`${where}: the lens stays behind`)
      if (stopped && rest && study > 0 && was) {
        assert(eye.distanceTo(was.eye)/dt < 2.4,`${where}: lens at ${(eye.distanceTo(was.eye)/dt).toFixed(1)} m/s after ${(t-stopped).toFixed(1)} s`)
        assert(look.angleTo(was.look)/dt < .9,`${where}: the view swings at ${(look.angleTo(was.look)/dt).toFixed(2)} rad/s after ${(t-stopped).toFixed(1)} s`)
      }
      was = { eye, look }
      if (!study || k%4) continue
      assert(eye.y-displacement(sites[id],eye.x,eye.z,scene.time) < -.3,where+': lens at the surface')
      assert(gap(stone(w,eye,.6),eye) > .42,`${where}: rock at the lens after ${t.toFixed(1)} s`)
      for (const c of corals) assert(c.at.distanceTo(eye)-c.size > .15,`${where}: ${c.kind} at the lens after ${t.toFixed(1)} s`)
      assert(eye.distanceTo(vec(swim.x,-.2,swim.z)) > .6,where+': lens in the swimmer')
    }
    assert(stopped,where+': never there')
    turns.push(seen)
    // A turn of the head brings the swimmer back into the picture at once.
    swim.subject = { left: false, pace: 1, shift: 1 } as never
    swim.step(dt,false,swim.gaze+.3)
    assert(swim.subject!.left,where+': the lens ignores a turn')
  }
  // Those that live side by side take turns while somebody watches.
  assert(turns.some(s => /lionfish moray|moray lionfish/.test(s)),`${sites[id].name}: only${turns.join(',')}`)
  if (process.env.SHOW) console.log(`${sites[id].name} ${width}x${height} looks at:${turns.join(',')}`)
}
// Whoever stops when they read the name of a lionfish or a moray is shown the
// one that they read about, even if it is at the edge of the picture or if a
// coral stands in between.
for (const id of [...reefSites,1]) for (const [width,height] of [[390,844],[1170,660]]) {
  const w = world(id,30,false), dt = 1/40, stops: boolean[] = []
  for (const key of ['lionfish','moray']) for (const { front, name } of w.step.sights.filter(s => s.room && s.home.y > -7)) for (const aside of [-1.4,0,1.4]) {
    const { scene, lens, d, swim } = afloat(w,id,width,height), far = hypot(front.x,front.z), to = vec(front.x-aside*front.z/far,0,front.z+aside*front.x/far)
    let read = 0
    for (let k = 0; k < 40*45 && !(read && k*dt > read+4.5); k++) {
      const t = k*dt, off = Math.atan2(to.x-swim.x,to.z-swim.z)-swim.gaze
      d.snorkeling = t > 1
      w.step(t,vec(swim.x,-.15,swim.z))
      reefGuide(swim,w.step.sights,d.snorkeling && lens)
      if (!read && swim.spotted?.key === key) read = t
      if (!read && hypot(to.x-swim.x,to.z-swim.z) > .8) scene.yaw += max(-.8,min(.8,3*Math.atan2(Math.sin(off),Math.cos(off))))*dt
      scene.time += dt
      advanceRest(d,dt)
      scene.yaw = swim.advance(dt,t > 1.2 && !read,scene.yaw)
      scene.render(0)
      lens.updateMatrixWorld()
    }
    stops.push(!!read)
    if (read) assert.equal(swim.subject?.sight.key,key,`${sites[id].name} ${width}x${height}: a stop at the ${key} on the way to the ${name}, ${aside} m to its side`)
  }
  const read = stops.filter(Boolean).length
  if (process.env.SHOW) console.log(`${sites[id].name} ${width}x${height}: ${read} of ${stops.length} stops at a name`)
  assert(read > .75*stops.length,`${sites[id].name} ${width}x${height}: only ${read} of ${stops.length} came to read a name`)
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
console.log('Reef fish: homes at four sites and the garden, size, room, current, cover, visitors, visits, the swim out, its camera, the edge of the Saddle, a closer look and release OK')
