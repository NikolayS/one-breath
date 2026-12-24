import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial } from 'three'
import { Dive } from '../src/engine.ts'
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
