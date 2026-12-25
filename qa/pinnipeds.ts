import assert from 'node:assert/strict'
import * as T from 'three'
import { coastalDepth } from '../src/bathymetry.ts'
import { seaLion, harborSeal } from '../src/sea-lion.ts'

// Sample the actual body sections in mesh space so a scaled-up juvenile
// cannot accidentally replace the male. Size checks include world scale.
function proportions(animal: T.Object3D) {
  assert(animal instanceof T.Mesh)
  const { position, flipper } = animal.geometry.attributes
  const bounds = new T.Box3().setFromBufferAttribute(position)
  let neck = 0, crown = 0
  for (let i=0; i<position.count; i++) {
    if (flipper.getX(i)) continue
    const x = position.getX(i)
    if (x>.415 && x<.46) neck = Math.max(neck, Math.abs(position.getZ(i)))
    if (x>.59 && x<.665) crown = Math.max(crown, position.getY(i))
  }
  return { length: (bounds.max.x-bounds.min.x)*animal.scale.x, neck, crown }
}

// Anatomy that separates the species, measured on the mesh at rest.
function anatomy(animal: T.Object3D) {
  assert(animal instanceof T.Mesh)
  const { position, flipper, normal } = animal.geometry.attributes
  let deepest = 0, station = 0, pinnae = 0, reach = 0, length = 0
  const n = new T.Vector3()
  for (let i=0; i<position.count; i++) {
    const fin = flipper.getX(i), mark = flipper.getY(i), x = position.getX(i)
    length = n.fromBufferAttribute(normal, i).length()
    assert(Math.abs(length-1) < .001, 'unit normal')
    if (fin===0 && mark===4) pinnae++
    if (Math.abs(fin)===1) reach = Math.max(reach, Math.abs(position.getZ(i)))
    if (fin===0 && mark===0 && Math.abs(position.getY(i)) > deepest) {
      deepest = Math.abs(position.getY(i))
      station = x
    }
  }
  return { station, pinnae, reach, triangles: animal.geometry.index.count/3 }
}

// Every joint frame must stay rigid, evenly spaced and close to the last
// one. The three skull frames turn together so the face never stretches.
const joints = 12, frame = new T.Matrix4(), axis = new T.Vector3()
function frames(animal: T.Object3D) {
  assert(animal instanceof T.Mesh)
  const data: Float32Array = animal.material.uniforms.spine.value
  assert.equal(data.length, 12*joints)
  return Array.from({ length: joints }, (_, i) => {
    const e = Array.from(data.subarray(12*i, 12*i+12)), x = -1.15 + .2*i
    frame.set(e[0],e[1],e[2],e[3], e[4],e[5],e[6],e[7], e[8],e[9],e[10],e[11], 0,0,0,1)
    assert(Math.abs(frame.determinant()-1) < 1e-4, 'rigid joint')
    return { at: axis.set(x,0,0).applyMatrix4(frame).clone(), spin: new T.Quaternion().setFromRotationMatrix(frame) }
  })
}
function flexible(animal: T.Object3D, swim: (t: number, depth: number) => void, seconds: number, limit: number) {
  let last: ReturnType<typeof frames>, wring = 0, bend = 0
  for (let i=0; i<=seconds*60; i++) {
    swim(i/60, 5)
    const now = frames(animal)
    for (let k=1; k<joints; k++)
      assert(Math.abs(now[k].at.distanceTo(now[k-1].at)-.2) < 1e-4, 'stretched spine')
    for (const k of [joints-2, joints-1]) assert(now[k].spin.angleTo(now[joints-3].spin) < 2e-3, 'bent skull')
    if (last) for (let k=0; k<joints; k++)
      assert(now[k].spin.angleTo(last[k].spin)*60 < limit, animal.name + ' whips at ' + i/60)
    wring = Math.max(wring, now[joints-3].spin.angleTo(now[1].spin))
    bend = Math.max(bend, Math.hypot(now[1].at.y, now[1].at.z))
    last = now
  }
  return { wring, bend }
}

for (const low of [true, false]) {
  const w = {scene:new T.Scene(), sea:{u:{}}, low}
  const swim = seaLion(w)
  const small = w.scene.getObjectByName('California sea lion')
  const male = w.scene.getObjectByName('California sea lion bull')
  const s = proportions(small), m = proportions(male)
  assert(s.length>1.7 && s.length<1.9 && m.length>2.3 && m.length<2.4)
  assert(m.neck>s.neck*1.4 && m.crown>s.crown+.03)

  const previous = new T.Vector3()
  assert(male instanceof T.Mesh)
  const lead: T.Vector2 = male.material.uniforms.lead.value
  const lastLead = new T.Vector2()
  let closest = Infinity, bend = 0
  // Ten circuits. The paths repeat, but the individual stroke phases
  // advance on different clocks, shifting the exact crossing times.
  for (let i=0; i<=320*60; i++) {
    swim(i/60,5)
    const { x,y,z } = male.position
    assert(male.visible && y < -1 && y+coastalDepth(30,10,x,z)>2)
    assert(male.position.distanceTo(small.position) > 2.45, 'crossing collision')
    if (i) assert(previous.distanceTo(male.position)*60<2.5, 'speed discontinuity')
    if (i) assert(lastLead.distanceTo(lead)<.04,'sudden head turn')
    bend = Math.max(bend, lead.length())
    lastLead.copy(lead)
    previous.copy(male.position)
    closest = Math.min(closest, Math.hypot(x,z+.49))
  }
  assert(closest>2.5 && closest<3.1, 'Cove line clearance')
  assert(bend>.2 && bend<.371,'anticipation of bends')
  swim(10.7,5)
  const pose = [male.position.toArray(), male.quaternion.toArray(),lead.toArray()]
  swim(17.9,22)
  assert(!male.visible && !small.visible)
  swim(10.7,5)
  assert.deepEqual([male.position.toArray(),male.quaternion.toArray(),lead.toArray()],pose,'rewind')

  const reef = new T.Scene()
  harborSeal({...w,scene:reef})
  const seal = proportions(reef.getObjectByName('Pacific harbor seal'))
  assert(seal.length>1.4 && seal.length<1.7)
  assert.equal(reef.children.length,1)
  const phocid = reef.getObjectByName('Pacific harbor seal')
  const cow = anatomy(small), bull = anatomy(male), spotted = anatomy(phocid)
  assert(cow.pinnae > 20 && bull.pinnae > 20 && spotted.pinnae === 0, 'only eared seals have pinnae')
  // Sea lions are deepest at the shoulder and row with long foreflippers.
  assert(cow.station > .08 && bull.station > .15 && cow.reach > .55 && spotted.reach < .34)
  for (const { triangles } of [cow, bull, spotted]) assert(triangles <= (low ? 1750 : 5500), 'triangles ' + triangles)
}

// Swim long enough to include a corkscrew by each animal.
{
  const w = {scene:new T.Scene(), sea:{u:{}}, low:true}
  const swim = seaLion(w), seal = {...w, scene:new T.Scene()}, coast = harborSeal(seal)
  const small = w.scene.getObjectByName('California sea lion'), male = w.scene.getObjectByName('California sea lion bull')
  for (const [animal, go, wring] of [[small,swim,1.2],[male,swim,.7],[seal.scene.children[0],coast,.8]] as const) {
    const flex = flexible(animal, go, 70, 6.2)
    assert(flex.wring > wring && flex.wring < Math.PI && flex.bend > .1, animal.name + JSON.stringify(flex))
    let inverted = 0
    const up = new T.Vector3()
    for (let t=0; t<70; t+=.1) {
      go(t,5)
      if (up.set(0,1,0).applyQuaternion(animal.quaternion).y < -.8) inverted++
    }
    assert(inverted > 3, animal.name + ' never rolls over')
    console.log(animal.name, 'spine wring', flex.wring.toFixed(2), 'rad, tail sweep', flex.bend.toFixed(2), 'm')
  }
}
console.log('PASS · California sea lion size, crest, separation, rewind and harbor seal scale')
