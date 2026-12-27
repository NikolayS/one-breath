import assert from 'node:assert/strict'
import { Group, Mesh, Vector3, MeshBasicMaterial, ShaderMaterial } from 'three'
import { Sea } from '../src/ocean.ts'
import { Athlete, strokePose } from '../src/diver.ts'
import { events, Dive } from '../src/engine.ts'
import { jointRoll, skin } from './skin.ts'
const mat = new MeshBasicMaterial(),
  sea = { mat: () => mat },
  a = new Athlete(new Group(), sea)

// Joint endpoints alone can meet while the pads miss or pass through
// each other. Probe the actual skin on the final phalanges, in the
// moving hand frame. A few millimetres of overlap allow for soft tissue.
const { joints } = a.suit.mesh.geometry.attributes
const pads = ['LeftHandThumb3','LeftHandIndex3'].map(name =>
  Array.from({length:joints.count},(_,i)=>i).filter(i=>a.suit.list[joints.getX(i)].name===name))
const point = new Vector3()
let contacts = 0, minPad = Infinity, maxPad = -Infinity, maxRoll = 0
function padContact() {
  const hand = a.arms[1]
  // A closed circle alone can hide a twisted fingertip. Measure the
  // component of each bend around the long axis of the finger.
  const chain = hand.fingers[1]
  for (let k=1; k<chain.length; k++) {
    const bone = chain[k]
    const roll = jointRoll(bone, chain[k-1])
    maxRoll = Math.max(maxRoll, roll)
    assert(roll < Math.PI/36, 'Excess roll in the OK signal at ' + bone.name)
  }
  const q = hand.lo.q.clone().multiply(hand.bind.clone().invert())
  const axis = new Vector3(-.34,1,-.05).normalize().applyQuaternion(q)
  const surfaces = pads.map(ids => skin(a.suit,ids))
  const [thumb,index] = surfaces.map((xyz,i)=>{
    let extreme = -Infinity
    for (let j=0; j<xyz.length; j+=3) {
      const d = point.fromArray(xyz,j).dot(axis)
      extreme = Math.max(extreme, i ? -d : d)
    }
    return extreme
  })
  const overlap = thumb + index
  minPad = Math.min(minPad,overlap)
  maxPad = Math.max(maxPad,overlap)
  contacts++
  assert(overlap >= 0 && overlap < .0045, 'Check thumb/index contact in mm ' + 1000*overlap)
  // A single pair of touching vertices can still look like two sharp
  // tips. Require contact across a patch at least 6 mm wide.
  const [aPad,bPad] = surfaces
  const other = new Vector3(), patch: Vector3[] = []
  for (let i=0; i<aPad.length; i+=3) {
    point.fromArray(aPad,i)
    if (point.dot(axis) < -index - .0015) continue
    for (let j=0; j<bPad.length; j+=3) {
      if (point.distanceToSquared(other.fromArray(bPad,j)) > .0015**2) continue
      if (patch.some(p => p.distanceToSquared(point) >= .006**2)) return
      patch.push(point.clone())
      break
    }
  }
  assert.fail('OK sign has only point contact')
}
// A raised finger bends mainly at the middle joint. The final joint
// follows it a little, without twisting or closing the spaces in the fan.
function raisedFingers() {
  const raised = a.arms[1].fingers.slice(2)
  const degrees = 180 / Math.PI
  for (const [i, chain] of raised.entries()) {
    const [base, middle, tip] = chain.map(bone => bone.to.clone().sub(bone.pos))
    const bend = base.angleTo(middle) * degrees, end = middle.angleTo(tip) * degrees
    const name = chain[0].name
    assert(bend > 12 && bend < 38 && end > 5 && end < bend - 4, `${name} bends ${bend}° then ${end}°`)
    for (let k=1; k<chain.length; k++)
      assert(jointRoll(chain[k], chain[k-1]) * degrees < 2, 'Excess roll in ' + chain[k].name)
    if (i) assert(chain[2].to.distanceTo(raised[i-1][2].to) > .024, 'Crowded fingertips at ' + name)
  }
}
let peak = 0,
  count = 0
for (const [code, e] of Object.entries(events)) {
  if (e.speedEvent > 2) continue
  const d = new Dive({ code, target: 50 })
  for (let i = 0; i < 7; i++) {
    d.t = 44
    d.d = e.pool ? 50 : 0.001
    d.phase = e.pool ? 'swim' : 'up'
    d.drive = 1
    d.turnAt = 20
    d.deadline = 15
    d.protocol = 0
    d.clipAt = d.maskAt = d.signalAt = undefined
    d.surface()
    let prev
    for (let j = 0; j < 240; j++) {
      if (j === 14 && d.gear.clip) d.signal(0)
      if (j === 63 || j === 137) d.signal(d.protocol)
      d.tick(1 / 60, false)
      const pose = strokePose(d, i / 7 + j / 600, j / 60)
      a.animate(pose)
      if (i===0 && pose.signal*(1-pose.handRelease) >= .68) padContact()
      if (j === 179) {
        if (!e.pool) raisedFingers()
        const [thumb, index] = a.arms[1].fingers
        const gap = thumb.at(-1).to.distanceTo(index.at(-1).to)
        assert(gap < 0.009, 'OK fingertips too far apart')
        assert(thumb[1].pos.distanceTo(index[1].pos) > 0.042, 'OK circle is closed')
      }
      const tips = [...a.arms, ...a.legs].map((x) => x.c.clone())
      if (prev) for (let n = 0; n < tips.length; n++) peak = Math.max(peak, prev[n].distanceTo(tips[n]) * 60)
      prev = tips
      count++
    }
    assert.equal(a.facegear.visible, false)
    assert.equal(a.heldMask.visible, true)
    const [thumb, index] = a.arms[1].fingers
    assert(thumb.at(-1).to.distanceTo(index.at(-1).to) > 0.026, 'Fingers should release after the signal')
    const at = a.heldMask.localToWorld(new Vector3(-.049, .779, .190).sub(a.suit.bones.Head.start))
    assert(at.distanceTo(a.arms[0].fingers[1][1].pos) < 0.001, 'The upper mask rim must stay in the hand')
  }
}
console.log(count, 'poses across surface transitions, max limb speed', peak.toFixed(3))
console.log(contacts, 'signals, projected pad overlap in mm', minPad*1000, maxPad*1000)
console.log('Peak index joint roll in degrees', (maxRoll*180/Math.PI).toFixed(3))
assert(contacts>200)
assert(peak < 7)

// Check both hands on the shared bind mesh. The back of each tip
// should have a nail bed, with no matching patch on the finger pad.
{
  const { portraitUV, detail, normal } = a.suit.mesh.geometry.attributes
  const nails = new Map<string, Vector3>()
  for (let i=0; i<joints.count; i++) {
    if (detail.getZ(i) < .5 || Math.max(Math.abs(portraitUV.getX(i)),Math.abs(portraitUV.getY(i))) >= 1) continue
    const name = a.suit.list[joints.getX(i)].name
    assert.match(name, /Hand(Thumb|Index|Middle|Ring|Pinky)3$/)
    const n = point.fromBufferAttribute(normal,i)
    if (name.startsWith('Right')) n.x *= -1
    n.applyQuaternion(a.arms[1].bind)
    nails.set(name, (nails.get(name) ?? new Vector3()).add(n))
  }
  assert.equal(nails.size,10)
  for (const [name,n] of nails) {
    n.normalize()
    assert((name.includes('Thumb') ? n.x : n.z) > .6, name + ' has a reversed nail')
  }
}

// Use the production material path so a dropped dial flag or an
// accidental second draw can't pass unnoticed behind the CPU stand-in.
{
  const depth = { value: 0 }
  const water = Object.assign(Object.create(Sea.prototype), { mats:new Map(), u:{ depth } })
  const diver = new Athlete(new Group(),water)
  const mount = diver.arms[1].mount
  const parts: Mesh[] = []
  mount.traverse(object => {if(object instanceof Mesh) parts.push(object)})
  assert.equal(parts.length,1)
  const { geometry, material } = parts[0]
  assert(material instanceof ShaderMaterial && material.defines.COMPUTER)
  assert.equal(material.uniforms.depth, depth)
  const { position, surface } = geometry.attributes
  let radius = 0, face = 0, lip = 0, z = -Infinity
  for (let i=0; i<position.count; i++) {
    const r = Math.hypot(position.getX(i),position.getY(i))
    if (surface.getZ(i)===10) {
      radius = Math.max(radius,r)
      face++
      z = Math.max(z,position.getZ(i))
    } else if (r<.025) lip = Math.max(lip,position.getZ(i))
  }
  assert(position.count<4000, 'Wrist detail exceeded the vertex budget')
  assert(face>=32 && radius>.018 && radius<.021)
  assert(lip>z+.001 && lip<z+.003, 'Glass must sit inside the bezel')
}
