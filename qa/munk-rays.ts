import { munkPass, passingSchool } from '../src/munk-rays.ts'
// bun qa/munk-rays.ts
import { visit } from '../src/visitors.ts'
import assert from 'node:assert/strict'
import * as T from 'three'
import { shoreDepth } from '../src/habitat.ts'
import { Sea } from '../src/ocean.ts'
import { animalAt, reserves, shoreAnimals, wildlife } from '../src/wildlife.ts'

const name = 'Munk’s pygmy devil rays'
assert.deepEqual(reserves[3].species, ['Leopard shark', 'Bat ray', 'California halibut'])
const m = new T.Matrix4()
const spans = new T.Vector3()
const heading = new T.Vector3()

for (const low of [false,true]) for (const target of [0, 10, 15, 20, 65]) {
  const sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = {}
  const scene = new T.Scene()
  const world = {
    scene, sea, low, dive: { target }, zone: 3,
    shadows: Array.from({ length: 4 }, () => new T.Vector3()),
    sandHeading: Array.from({ length: 4 }, () => new T.Vector2()),
    swim: (t: number) => {},
  }
  if (!target) wildlife(world)
  const update = target ? shoreAnimals(world) : world.swim
  const school = scene.getObjectByName(name) as T.InstancedMesh
  if (target > 15) {
    assert(!school && !passingSchool(scene))
    continue
  }
  assert.equal(school.count, 5)
  const triangles = school.geometry.index.count * school.count / 3
  if (low) assert(triangles <= 1580, 'low detail ray budget')
  else assert(triangles > 1580 && triangles <= 4000, 'high detail ray budget')
  for (const attribute of Object.values(school.geometry.attributes)) {
    assert(attribute.array.every(Number.isFinite), 'finite ray mesh')
  }
  assert(school.geometry.index.array.every(index => index < school.geometry.attributes.position.count))
  // Check the spanwise density responsible for smoothing the wing bend.
  // Additional faces in the eyes or tail cannot compensate for long flat tips.
  const { position, coat } = school.geometry.attributes
  const stations = new Set<number>()
  for (let i=0; i<position.count; i++) {
    if (coat.getX(i) === 0) stations.add(position.getZ(i))
  }
  const widths = [...stations].sort((a,b) => a-b)
  assert.equal(widths[0], -.5)
  assert.equal(widths.at(-1), .5)
  for (let i=1; i<widths.length; i++) {
    assert(widths[i] - widths[i-1] < (low ? .085 : .046), 'spanwise resolution')
  }
  // The skin is drawn from one side only, so each face must agree with its
  // light, and the bulk of the body must enclose a positive volume.
  const { normal } = school.geometry.attributes, faces = school.geometry.index.array
  const [a,b,c,n] = Array.from({length: 4}, () => new T.Vector3())
  let volume = 0, lobe = 0, eyes = 0
  for (let k=0; k<faces.length; k+=3) {
    a.fromBufferAttribute(position,faces[k])
    b.fromBufferAttribute(position,faces[k+1])
    c.fromBufferAttribute(position,faces[k+2])
    if (coat.getX(faces[k]) === 0) volume += a.dot(n.crossVectors(b,c)) / 6
    b.sub(a)
    c.sub(a)
    b.cross(c)
    n.set(0,0,0)
    for (let j=0; j<3; j++) n.add(a.fromBufferAttribute(normal,faces[k+j]))
    assert(b.dot(n) >= 0, 'face lit from inside')
  }
  assert(volume > .003, 'body turned inside out')
  for (let i=0; i<position.count; i++) {
    if (coat.getX(i) === 1) lobe = Math.max(lobe,position.getX(i))
    if (coat.getX(i) === 2) eyes = Math.max(eyes,position.getZ(i))
  }
  // Closed horns: the last ring draws in to a rounded point.
  const tip = new T.Box3()
  for (let i=0; i<position.count; i++) {
    if (coat.getX(i) === 1 && position.getZ(i) > 0 && position.getX(i) > lobe-.002) {
      tip.expandByPoint(a.fromBufferAttribute(position,i))
    }
  }
  assert(tip.max.y-tip.min.y < .006, 'open cephalic lobe')
  assert(eyes > .105 && eyes < .125, 'eyes at the corners of the head')
  assert(!school.visible)
  let left = 0, right = 0, glide = 1, power = 0
  const course = Array.from({length: 5}, () => 0)
  const cycle = target === 15 ? 24 : 12
  const pos = Array.from({length: 5}, () => new T.Vector3())
  const prev = pos.map(p => p.clone())
  // An outside lens goes round one flat shape that stands for all five.
  const sheet = school.children[0], { half } = sheet.userData.girth, room = new T.Matrix4()
  for (let step = 1; step < 21 * 60; step++) {
    const t = cycle + step/60
    update(t, 3)
    assert(school.visible)
    sheet.updateWorldMatrix(true,false)
    room.copy(sheet.matrixWorld).invert()
    for (const [i,p] of pos.entries()) {
      school.getMatrixAt(i,m)
      for (const [x,z] of [[.3,0],[-.35,0],[-.1,.5],[-.1,-.5]]) {
        p.set(x,0,z).applyMatrix4(m).applyMatrix4(room)
        assert(Math.hypot(p.x/(half[0]+.35),p.y/(half[1]+.35),p.z/(half[2]+.35)) < 1.03, 'a ray left the sheet')
      }
      p.setFromMatrixPosition(m)
      spans.setFromMatrixScale(m)
      assert(spans.x > .91 && spans.x < 1.22)
      assert(p.y < -1.58 && p.y + shoreDepth(p.x,p.z,target) > .53, 'bed clearance')
      if (target) assert(Math.hypot(p.x,p.z) > .94, 'clear of the line')
      else for (let j=0; j<3; j++) {
        const subject = animalAt(3,j,t)
        assert(p.distanceTo(subject) > 1.1, 'clear of album subjects')
      }
      for (let j=0; j<i; j++) assert(p.distanceTo(pos[j]) > 1.18, 'space to flap')
      if (step > 1) {
        const movement=p.clone().sub(prev[i])
        assert(movement.length()*60 < 1.34)
        heading.set(1,0,0).transformDirection(m)
        assert(movement.normalize().dot(heading) > .998, 'swims forward')
        // Lean into the bend. The inner wing drops on the same side that
        // the path is curving toward, and the effort comes in bouts.
        const drive = school.geometry.attributes.drive
        const turn = drive.getZ(i), effort = drive.getY(i)
        left = Math.min(left,turn)
        right = Math.max(right,turn)
        glide = Math.min(glide,effort)
        power = Math.max(power,effort)
        assert(Math.abs(turn) <= 1 && effort > .3 && effort < 1.05)
        const now = Math.atan2(movement.z,movement.x)
        const curve = (now-course[i])*60
        if (step > 2 && Math.abs(turn) > .35 && Math.abs(curve) > .05) {
          assert(curve*turn > 0, 'banks out of the turn')
          assert(-m.elements[9]*turn > 0, 'inside wing lifted')
        }
        course[i] = now
        if (i) {
          const ahead = Math.max(0,i-2), lag = drive.getX(ahead)-drive.getX(i)
          assert(lag > -.4 && lag < 2.4, 'lost the beat of the ray ahead')
        }
      }
      prev[i].copy(p)
    }
  }
  assert(left < -.4 && right > .4, 'both turns')
  assert(glide < .45 && power > .9, 'glides between strokes')
  update(cycle+9,3)
  const inView = passingSchool(scene)
  const camera = new T.PerspectiveCamera(55,1,.1,100)
  school.getMatrixAt(0,m)
  const lead = new T.Vector3().setFromMatrixPosition(m)
  camera.position.copy(lead).add(new T.Vector3(0,2,0))
  camera.lookAt(lead)
  camera.updateMatrixWorld()
  assert(inView(camera,5))
  assert(!inView(camera,1))
  camera.rotateY(Math.PI)
  camera.updateMatrixWorld()
  assert(!inView(camera,5))
  const original = school.instanceMatrix.array.slice()
  const beats = school.geometry.attributes.drive.array.slice()
  update(cycle+22,3)
  assert(!school.visible)
  update(cycle+158,3)
  const next = school.instanceMatrix.array.slice()
  assert.notDeepEqual(next, original, 'new course on later visits')
  assert.notDeepEqual(school.geometry.attributes.drive.array, beats, 'wingbeats vary too')
  school.getMatrixAt(0,m)
  const later = new T.Vector3().setFromMatrixPosition(m)
  camera.position.copy(later).add(new T.Vector3(0,2,0))
  camera.lookAt(later)
  camera.updateMatrixWorld()
  assert(inView(camera,5), 'the second school can still be photographed')
  update(cycle+7,3)
  update(cycle+9,3)
  assert.deepEqual(school.instanceMatrix.array, original, 'replay seeks')
  assert.deepEqual(school.geometry.attributes.drive.array, beats, 'same beat on rewind')
  update(cycle+158,3)
  assert.deepEqual(school.instanceMatrix.array,next,'the same later crossing on replay')
}

// On the line the dive clock decides when they arrive. Measure the leader at
// the same point of each visit to rule out a change in arrival time alone.
{
  const d={site:{id:31},target:10,code:'CWT',phase:'up',t:25,company:{visit:0}}
  const w={scene:new T.Scene(),dive:d,sea:{u:{}},low:false}
  const tick=munkPass(w,d.target)
  const school=w.scene.getObjectByName(name) as T.InstancedMesh
  const headings: T.Vector3[]=[]
  for(let i=0;i<80;i++){
    d.company.visit=i
    d.t=25
    const meeting=visit(w,'rays')
    if(!meeting) continue
    d.t-=meeting.now
    tick(d.t)
    assert(school.visible)
    school.getMatrixAt(0,m)
    const aim=new T.Vector3(1,0,0).transformDirection(m)
    if(headings.length) assert(aim.dot(headings.at(-1))<-.6, 'school approaching from a new side')
    headings.push(aim)
  }
  assert(headings.length>=6)
}

// A player may swim straight through them. The rays bank around the lens at
// their own pace, keep their wings apart and stay between the sand and the air.
let closest = Infinity, tightest = Infinity, sharpest = 0
for (const crossing of [0, 1, 2]) for (const [pass, hz] of [60,30,120,60,24,60,120,30,60,60,30,60].entries()) {
  const sea = Object.create(Sea.prototype), scene = new T.Scene(), v = new T.Vector3()
  sea.mats = new Map()
  sea.u = {}
  const swimmer = { pos: new T.Vector3(0,60,0), v, forward: new T.Vector3(0,0,-1),
    subjects: [0,1,2].map(() => ({ clock: 3, alarm: 0 })) }
  const world = { scene, sea, low: true, dive: {}, zone: 3, swimmer, swim: (_t: number) => {},
    shadows: Array.from({ length: 4 }, () => new T.Vector3()),
    sandHeading: Array.from({ length: 4 }, () => new T.Vector2()) }
  wildlife(world)
  const school = scene.getObjectByName(name) as T.InstancedMesh, { drive } = school.geometry.attributes
  const meet = 149*crossing+12+7+pass*.6, around = pass*2.399, speed = [.35,1,1.62][pass%3]
  world.swim(meet)
  school.getMatrixAt(pass%5,m)
  const centre = new T.Vector3().setFromMatrixPosition(m)
  swimmer.forward.set(Math.cos(around),.3*(pass%4-1.5),Math.sin(around)).normalize()
  v.copy(swimmer.forward).multiplyScalar(speed)
  const rows = [0,1,2].map(() => Array.from({length:5}, () => ({ at: new T.Vector3(), nose: new T.Vector3() })))
  for (let k = 0; k < 9*hz; k++) {
    const t = k/hz-5
    swimmer.pos.copy(centre).addScaledVector(v,t)
    world.swim(meet+t)
    const [older, last, now] = rows
    for (const [i,{at,nose}] of now.entries()) {
      school.getMatrixAt(i,m)
      at.setFromMatrixPosition(m)
      nose.set(1,0,0).transformDirection(m)
      closest = Math.min(closest,at.distanceTo(swimmer.pos))
      assert(at.y < -.45 && at.y+shoreDepth(at.x,at.z) > .4, `ray ${i} left the water at ${at.toArray()}`)
      for (let j=0; j<i; j++) tightest = Math.min(tightest,at.distanceTo(now[j].at))
      if (k > 1) {
        const step = at.distanceTo(last[i].at)*hz, before = last[i].at.distanceTo(older[i].at)*hz
        assert(step < 2.7, `ray ${i} at ${step.toFixed(1)} m/s`)
        assert(Math.abs(step-before) < .2, `ray ${i} jerks by ${Math.abs(step-before).toFixed(2)} m/s in a frame`)
        const turn = nose.angleTo(last[i].nose)*hz*180/Math.PI
        sharpest = Math.max(sharpest,turn)
        const curve = (last[i].nose.x*nose.z-last[i].nose.z*nose.x)*hz
        if (Math.abs(curve) > .5 && Math.abs(drive.getZ(i)) > .5) assert(curve*drive.getZ(i) > 0, 'banks out of the turn')
      }
    }
    rows.push(rows.shift())
  }
}
assert(closest > .95, `a ray ${closest.toFixed(2)} m from the lens`)
assert(tightest > 1, `wings cross at ${tightest.toFixed(2)} m`)
assert(sharpest < 190, `a ray spins at ${sharpest.toFixed(0)}°/s`)
// A film may turn and shift the whole flight, to lead it over a diver. Play
// never does, and without it the five keep the path that its lenses know.
{
  const scene = new T.Scene(), pass = munkPass({ scene, sea: { u: {} }, low: true }, 10)
  const school = scene.getObjectByName(name) as T.InstancedMesh
  const flight = (t: number) => {
    pass(t)
    return Array.from({ length: school.count }, (_, i) => {
      school.getMatrixAt(i, m)
      return { at: new T.Vector3().setFromMatrixPosition(m), nose: new T.Vector3(1,0,0).transformDirection(m) }
    })
  }
  assert(!school.userData.lead, 'play leads no school')
  const own = flight(22), turned = new T.Matrix4().makeRotationY(1.2).setPosition(3, -2, .5)
  school.userData.lead = turned
  for (const [i,{at,nose}] of flight(22).entries()) {
    assert(at.distanceTo(own[i].at.clone().applyMatrix4(turned)) < 1e-6, `ray ${i} does not follow`)
    assert(nose.angleTo(own[i].nose.clone().transformDirection(turned)) < 1e-3, `ray ${i} does not look ahead`)
  }
  delete school.userData.lead
  assert.deepEqual(flight(22), own, 'the school returns to its own path')
}
console.log(`36 swims through the rays, nearest ${closest.toFixed(2)} m, ${tightest.toFixed(2)} m between them, ${sharpest.toFixed(0)}°/s at most`)
console.log('Shores photo and shallow line transits, spacing, scale, budget and replay OK')
