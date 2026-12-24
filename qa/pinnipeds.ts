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
}
console.log('PASS · California sea lion size, crest, separation, rewind and harbor seal scale')
