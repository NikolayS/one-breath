import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial } from 'three'
import { Dive, turnAge } from '../src/engine.ts'
import { Athlete } from '../src/diver.ts'
import { DeepSafety, scooterTeam } from '../src/safety.ts'
import { ascentDemo, demo, timeline } from '../src/film.ts'
import { ascentYaw } from '../src/broadcast.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { V } from '../src/ocean.ts'

const site=sites[0], kit={ code:'CWT',site }
assert(!scooterTeam(new Dive({...kit,target:35})))
assert(scooterTeam(new Dive({...kit,target:40})))
assert(!scooterTeam(new Dive({...kit,target:50,site:sites[16]})))
const scene=new Group()
const sea={ mat:()=>new MeshBasicMaterial() }
const w=cameraScene(0)
const near=w.safety=new Athlete(scene,sea,{snorkelColor:0xffdc33},true)
const back=w.deepSafety=new DeepSafety(scene,sea)
const pilot=back.diver
const movie=timeline(demo(kit.code,site.id,80,{}))
const d=w.dive=new Dive({...kit,target:80})
const sample=(t:number)=>{
  movie.sample(d,t)
  w.time=t-movie.start
  w.render(0)
  scene.updateMatrixWorld(true)
}
let count=0, grouped=0, solo=0, towing=0, resting=0
const scull: number[] = [], knee: number[] = [], trim: number[] = []
const travel = (samples: number[]) => Math.max(...samples)-Math.min(...samples)
function fitted(guard:Athlete) {
  assert(guard.tube?.visible && guard.tube.parent===guard.head)
  const marker=guard.head.worldToLocal(guard.snorkelTip.getWorldPosition(V()))
  assert(marker.x>.09 && marker.y>.23 && marker.z<-.16)
}
for(let frame=0;frame<=(movie.finish+2)*8;frame++){
  sample(frame/8)
  if(near.root.visible) fitted(near)
  if(!pilot.root.visible)continue
  fitted(pilot)
  if (!d.up && d.d > 1.5 && d.d < 5) {
    const level = pilot.suit.uniforms.waterY.value
    assert(pilot.head.getWorldPosition(V()).y < level - .12, 'Pilot looking above the water during entry')
    assert(pilot.snorkelTip.getWorldPosition(V()).y > level + .06, 'Pilot snorkel submerged at rest')
  }
  const handle=back.unit.handle.getWorldPosition(V())
  for(const [i,arm] of pilot.arms.entries()){
    const grip=back.unit.handle.worldToLocal(pilot.root.localToWorld(arm.fingers[2][1].pos.clone()))
    const along=grip.x*(i===0?-1:1)
    assert(along>.144 && along<.215 && Math.hypot(grip.y,grip.z)<.001,'Hand missed the DPV grip')
    const extension=arm.lo.pos.distanceTo(arm.hi.pos)/(arm.hi.length+arm.mid.length)
    if(d.up && d.d>4 && d.d<34){
      assert(extension>.99 && extension<=1,'Bent elbow under power')
      assert(back.unit.handle.position.y>1.16)
      towing++
    }
    if(d.d<.4){
      assert(extension<.88,'Straight arm at rest')
      resting++
    }
  }
  assert(handle.distanceTo(w.player.root.position)>.62)
  if(d.up && d.d>5 && d.d<21) {
    assert(near.root.visible)
    const nose=back.unit.handle.localToWorld(V(0,.535,.02)).project(w.camera)
    assert(Math.abs(nose.x)<.94 && Math.abs(nose.y)<.94,'DPV cropped on ascent')
    assert(near.root.position.x<w.player.root.position.x)
    assert(pilot.root.position.x>w.player.root.position.x)
    assert(Math.abs(pilot.root.position.y+d.d)<.55)
    if (d.d < 17) {
      // The escort sculls with the outside hand. The pilot's knees
      // stay soft without bicycling while both arms are under load.
      scull.push(near.arms[0].lo.pos.y)
      const {hi,mid,lo}=pilot.legs[0]
      knee.push(mid.pos.clone().sub(hi.pos).angleTo(lo.pos.clone().sub(mid.pos)))
      trim.push(pilot.root.rotation.x)
      const width=lo.pos.distanceTo(pilot.legs[1].lo.pos)
      assert(width>.21 && width<.42,'Scooter fins crossed or splayed')
    }
    grouped++
  }
  if(d.up && d.d>29 && d.d<35 && !near.root.visible)solo++
  count++
}
assert(grouped>70 && solo>15)
assert(towing>200 && resting>40)
assert(travel(scull)>.13 && travel(trim)>.075,'Static escort pose')
assert(travel(knee)>.1 && Math.min(...knee)>.04 && Math.max(...knee)<.38,'Rigid or kicking tow')
sample(movie.finish-15)
const frame=back.unit.handle.matrixWorld.clone()
sample(movie.finish+1)
sample(movie.finish-15)
assert.deepEqual(back.unit.handle.matrixWorld,frame)
for(const best of [4,9,12,18,28,39,60]){
  d.best=best
  back.update(d,100,best,false,0)
  const start=pilot.root.position.clone()
  back.update(d,100,best,true,0)
  assert(start.distanceTo(pilot.root.position)<.001,'Jump at early turn')
  back.update(d,100+best,0,true,best)
  assert(Math.abs(pilot.root.position.y+.49)<.08)
}
console.log(count,'DPV frames,',solo,'deep meetings,',grouped,'two-escort frames,',towing,'loaded and',resting,'resting arms plus replay and early turns')

// During an actual rendezvous the formation has to fit *with* the
// pilot, the near swimmer and both pairs of moving fins. A head-only
// check missed a complete pair of blades outside the phone viewport.
for (const code of ['CWT', 'CWTB', 'FIM', 'CNF']) {
  const log = ascentDemo({ code, site: 1, target: 80, system: 'AIDA' })
  const reel = timeline(log)
  const world = cameraScene(0, log.kit)
  const swimmer = world.safety = new Athlete(scene, sea, {}, true)
  const team = world.deepSafety = new DeepSafety(scene, sea)
  const dive = world.dive = new Dive({ code, target: 80, site: sites[1], perks: log.kit })
  const { camera } = world
  world.w = world.host.clientWidth = 390
  world.h = world.host.clientHeight = 764
  world.distance = 1.01
  camera.aspect = world.w / world.h
  camera.updateProjectionMatrix()
  const last = camera.quaternion.clone()
  const point = V(), line = V()
  const handle = V()
  let tracking = false, frames = 0, edge = Infinity, handGap = Infinity, step = 0, spread = 0, gripStep = 0
  for (let i = 45 * 24; i > 0; i--) {
    const time = reel.finish - i / 24
    reel.sample(dive, time)
    if (!dive.up || dive.d > 34 || dive.d < 5) continue
    world.time = time - reel.start
    world.yaw = dive.finnedDepth ? ascentYaw(dive, reel.finish - time, camera.aspect) : 0
    world.render(0)
    camera.updateMatrixWorld()
    scene.updateMatrixWorld(true)
    team.unit.handle.getWorldPosition(point)
    if (tracking) {
      step = Math.max(step, last.angleTo(camera.quaternion))
      gripStep = Math.max(gripStep, point.distanceTo(handle))
    }
    tracking = true
    handle.copy(point)
    last.copy(camera.quaternion)
    if (dive.d > 21) continue
    assert(swimmer.root.visible && team.diver.root.visible)
    frames++
    const nose = team.unit.handle.localToWorld(V(0, .535, .02)).project(camera)
    assert(Math.abs(nose.y) < .94, code + ' scooter cropped')
    for (const person of [team.diver, swimmer]) {
      let delta = 0
      for (const { blade, side } of person.legs) {
        for (const row of [0, 16, 32]) for (const col of [0, 8, 16]) {
          point.fromBufferAttribute(blade.geo.attributes.position, 17 * row + col)
          blade.object.localToWorld(point).project(camera)
          edge = Math.min(edge, (1 - Math.abs(point.x)) * world.w / 2)
          if (row === 32 && col === 8) delta += side * point.x * world.w / 2
        }
      }
      if (person === team.diver) spread += Math.abs(delta)
    }
    for (const arm of swimmer.arms) for (const finger of arm.fingers) {
      swimmer.root.localToWorld(point.copy(finger[2].pos))
      world.diveLine.sample(-point.y, line).add(world.lineGroup.position)
      handGap = Math.min(handGap, (line.project(camera).x - point.project(camera).x) * world.w / 2)
    }
  }
  console.log(code, { frames, edge, handGap, step, gripStep, meanSpread: spread / frames })
  assert(frames > 200 && edge > 0, code + ' missing safety fin')
  assert(spread / frames > 20, code + ' pilot fins merged')
  assert(handGap > 5, code + ' escort reaching onto rope')
  assert(step < .03, code + ' camera jumps at rendezvous')
  assert(gripStep < .12, code + ' scooter jumps at rendezvous')
}

// In portrait the first pull used to place the mask on the rope and
// the swimmer's feet between the blades of both safety divers. Compare
// the actual projected tips and the rope at the head's own depth.
{
  const log = ascentDemo({ code: 'CNF', site: 1, target: 40, system: 'AIDA' })
  const film = timeline(log)
  const rig = cameraScene(0, log.kit)
  const guard = rig.safety = new Athlete(scene, sea, {}, true)
  const team = rig.deepSafety = new DeepSafety(scene, sea)
  const dive = rig.dive = new Dive({ code: 'CNF', site: sites[1], target: 40, perks: log.kit, breath: log.breath })
  const { camera, player } = rig
  rig.w = rig.host.clientWidth = 390
  rig.h = rig.host.clientHeight = 764
  camera.aspect = rig.w / rig.h
  camera.updateProjectionMatrix()
  const half = V(rig.w / 2, rig.h / 2, 0)
  const project = p => p.clone().project(camera).multiply(half)
  const gap = p => {
    const rope = rig.diveLine.sample(-p.y, V()).add(rig.lineGroup.position)
    return Math.abs(project(p).x - project(rope).x)
  }
  let mask = Infinity, foot = Infinity, blade = Infinity, kick = 0, drift = 0, pan = 0, face = Infinity
  const last = camera.quaternion.clone()
  let x = 0
  for (let frame = 60; frame <= 480; frame++) {
    const t = frame / 60
    film.sample(dive, t)
    rig.time = t + 3
    rig.render(0)
    camera.updateMatrixWorld()
    scene.updateMatrixWorld(true)
    if (frame > 60) {
      drift = Math.max(drift, Math.abs(x - player.root.position.x) * 60)
      pan = Math.max(pan, last.angleTo(camera.quaternion) * 60 * 180 / Math.PI)
    }
    last.copy(camera.quaternion)
    x = player.root.position.x
    if (t < 1.96) continue
    mask = Math.min(mask, gap(player.head.localToWorld(V(0, .1, .04))))
    const feet = player.legs.map(leg => player.root.localToWorld(leg.toes.to.clone()))
    if (t < 3.9) {
      kick = Math.max(kick, project(feet[0]).distanceTo(project(feet[1])))
      for (const toe of feet) foot = Math.min(foot, gap(toe))
    }
    if (t > 4.75) continue
    if (t > 2.5 && t < 3.6) {
      const pilot = project(team.diver.head.localToWorld(V(0, .1, .12)))
      for (const arm of guard.arms) for (const finger of arm.fingers) {
        const tip = guard.root.localToWorld(finger.at(-1).to.clone())
        face = Math.min(face, pilot.distanceTo(project(tip)))
      }
    }
    for (const diver of [guard,team.diver]) for (const leg of diver.legs) {
      const point = V().fromBufferAttribute(leg.blade.geo.attributes.position, 32 * 17 + 8)
      const tip = project(leg.blade.object.localToWorld(point))
      for (const toe of feet) blade = Math.min(blade, tip.distanceTo(project(toe)))
    }
  }
  console.log('Dahab CNF entry · phone gaps, kick width, lateral m/s and camera °/s', { mask, foot, blade, face, kick, drift, pan })
  assert(mask > 35 && foot > 10 && kick > 120, 'Line obscures the swimmer or the legs overlap')
  assert(blade > 100 && face > 12, 'Safety fins behind swimmer or hand on scooter pilot')
  assert(drift < 1 && pan < 40, 'Swimmer slides sideways or camera swings past')
}

// Check the normal training camera separately from the public replay.
// The replay rotates around the monofin. In play the escort's mask
// used to disappear behind the line before the two swimmers met.
for (const [code, target] of [['CWT',80], ['CWTB',80], ['CNF',80], ['FIM',80],
  ['CWT',10], ['CNF',10], ['FIM',25]] as const) {
  const site = target === 80 ? 1 : 0
  const log = ascentDemo({ code, target, site, system: 'AIDA' })
  const film = timeline(log)
  const rig = cameraScene(0, log.kit)
  const guard = rig.safety = new Athlete(scene, sea, {}, true)
  if (target === 80) rig.deepSafety = new DeepSafety(scene, sea)
  const d = rig.dive = new Dive({ code, site: sites[site], target, perks: log.kit, breath: log.breath })
  const { camera } = rig
  rig.w = rig.host.clientWidth = 390
  rig.h = rig.host.clientHeight = 764
  rig.distance = 1.01
  camera.aspect = 390/764
  camera.updateProjectionMatrix()
  let gap = Infinity, sight = Infinity, margin = Infinity, rotation = 0, bend = 0, seen = 0
  let high = -Infinity, low = Infinity
  const meet = target === 80 ? 20 : target === 25 ? 15 : 3.8
  const last = guard.root.quaternion.clone()
  for (let i = Math.floor(film.finish * 24); i > 0; i--) {
    const t = film.finish - i / 24
    film.sample(d,t)
    if (!d.up || d.d > 28 || d.d < (target === 80 ? 7 : meet)) continue
    rig.time = t + 3
    rig.render(0)
    if (!guard.root.visible) continue
    camera.updateMatrixWorld()
    const hood = guard.head.localToWorld(V(0,.09,.06))
    const screen = hood.clone().project(camera)
    if (screen.y > .93) continue
    const rope = rig.diveLine.sample(-hood.y,V()).add(rig.lineGroup.position)
    gap = Math.min(gap, (rope.project(camera).x - screen.x) * 195)
    const gaze = guard.head.getWorldDirection(V())
    sight = Math.min(sight, gaze.dot(rig.player.head.localToWorld(V(0,.09,.06)).sub(hood).normalize()))
    if (seen > 0) rotation = Math.max(rotation, last.angleTo(guard.root.quaternion))
    seen++
    last.copy(guard.root.quaternion)
    for (const { hi,mid,lo,blade } of guard.legs) {
      bend = Math.max(bend,mid.pos.clone().sub(hi.pos).angleTo(lo.pos.clone().sub(mid.pos)))
      for (const col of [0,8,16]) {
        const tip = V().fromBufferAttribute(blade.geo.attributes.position, 32 * 17 + col)
        margin = Math.min(margin, (1 + blade.object.localToWorld(tip).project(camera).x) * 195)
      }
    }
    if (target === 80 && d.d < 18) {
      const lead = guard.root.position.y + d.d
      high = Math.max(high,lead)
      low = Math.min(low,lead)
    }
  }
  console.log('Escort approach', code, target, { seen, gap, margin, sight, bend, rotation })
  assert(seen > 65 && gap > 12 && margin > 5, 'Hood behind the rope or clipped safety fins')
  assert(sight > .94 && rotation < .065, 'Escort lost sight of the athlete or turned abruptly')
  assert(bend > .85 && bend < 1.5, 'Escort did not collect the legs before the turn')
  if (target === 80) assert(high - low > .19 && high - low < .45, 'Rigid or excessive lead on ascent')
}

// During a normal dive the phone camera used to see only the edge of
// the monofin on the way past the arch and when the safety team arrived.
// Check the real animated wing tips and cable with no manual orbit.
for (const [site, target] of [[0,10], [31,15], [0,30], [2,40], [1,80], [0,100]]) {
  const log = ascentDemo({ site, target, code: 'CWT', system: 'AIDA' })
  const film = timeline(log)
  const rig = cameraScene(0, log.kit)
  const { camera, player } = rig
  const d = rig.dive = new Dive({ code: 'CWT', site: sites[site], target, perks: log.kit, breath: log.breath })
  const swimmer = rig.safety = new Athlete(scene, sea, {}, true)
  if (scooterTeam(d)) rig.deepSafety = new DeepSafety(scene, sea)
  rig.w = rig.host.clientWidth = 390
  rig.h = rig.host.clientHeight = 764
  rig.distance = 1.01
  camera.aspect = rig.w / rig.h
  camera.updateProjectionMatrix()
  const half = rig.w / 2
  const point = V(), rope = V()
  const edge = (vertex: number) => point.fromBufferAttribute(player.mono.flexible[0].geometry.attributes.position, vertex)
    .applyMatrix4(player.mono.object.matrixWorld)
  let frames = 0, thin = 0, span = Infinity, clearance = Infinity, margin = Infinity
  for (let time = 3; time < film.finish; time += .125) {
    film.sample(d, time)
    const approach = !d.up && site === 1 && d.d >= 38 && d.d <= 68
    const rising = d.up && turnAge(d) > 2.4 && d.d >= 4 && d.d <= 39
    if (!approach && !rising) continue
    rig.time = time + 3
    rig.render(0)
    camera.updateMatrixWorld()
    const a = edge(28 * 37).project(camera).x
    const b = edge(28 * 37 + 36).project(camera).x
    const width = Math.abs(a - b) * half
    span = Math.min(span, width)
    if (width < 8) thin++
    for (let row = 0; row <= 32; row += 4) for (const col of [0,18,36]) {
      edge(row * 37 + col)
      rig.diveLine.sample(-point.y, rope).add(rig.lineGroup.position)
      const gap = (point.project(camera).x - rope.project(camera).x) * half
      clearance = Math.min(clearance, rising ? gap : -gap)
    }
    if (rising) for (const escort of [swimmer, rig.deepSafety?.diver]) {
      if (!escort?.root.visible || Math.abs(escort.head.localToWorld(point.set(0,.09,.06)).project(camera).y) > .93) continue
      for (const { blade } of escort.legs) for (const col of [0,8,16]) {
        point.fromBufferAttribute(blade.geo.attributes.position, 17 * 32 + col)
        margin = Math.min(margin, (1 - Math.abs(blade.object.localToWorld(point).project(camera).x)) * half)
      }
    }
    frames++
  }
  console.log('Training monofin', site, target, { frames, thin, span, clearance, margin })
  assert(frames > 16 && span > 8, 'Monofin turns edge-on in training')
  assert(clearance > 5 && margin > 3 && isFinite(margin), 'Blade overlaps the rope or an escort fin leaves the frame')
}
