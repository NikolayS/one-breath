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
  // Whiskers and bubbles are a mesh of their own under the same ceiling.
  let triangles = 0
  animal.traverse(o => { if (o instanceof T.Mesh) triangles += o.geometry.index.count/3 })
  return { station, pinnae, reach, triangles }
}

// A flipper is a few millimetres thick. Its two faces must have matching
// triangles or they cross in a twist and leave holes in the blade.
function blades(animal: T.Object3D) {
  assert(animal instanceof T.Mesh)
  const { flipper, skin } = animal.geometry.attributes, index = animal.geometry.index
  const faces = new Map<string, number>()
  for (let i=0; i<index.count; i+=3) {
    const ids = [0, 1, 2].map(k => index.getX(i+k)), fin = flipper.getX(ids[0])
    if (!fin) continue
    const id = fin + ':' + ids.map(v => Math.round(1e3*skin.getX(v)) + ',' + Math.round(1e3*skin.getY(v))).sort().join(' ')
    faces.set(id, (faces.get(id) ?? 0) + 1)
  }
  assert(faces.size > 60 && [...faces.values()].every(n => n === 2), 'the faces of a flipper do not match')
  // Only outer faces are drawn, so a slit would show the water behind it.
  // Every edge joins two triangles, apart from the open end inside the body.
  const { position } = animal.geometry.attributes, p = new T.Vector3(), edges = new Map<string, number>()
  const corner = (i: number) => p.fromBufferAttribute(position, i).toArray().map(v => Math.round(2e4*v)).join()
  for (let i=0; i<index.count; i+=3) {
    const ids = [0, 1, 2].map(k => index.getX(i+k)), fin = flipper.getX(ids[0])
    if (!fin && flipper.getY(ids[0])) continue // lids and ears lie on the skin
    ids.forEach((a, k) => {
      const b = ids[(k+1)%3], ends = [corner(a), corner(b)].sort()
      if (ends[0] === ends[1] || fin && !flipper.getY(a) && !flipper.getY(b)) return
      edges.set(fin + ends.join('|'), (edges.get(fin + ends.join('|')) ?? 0) + 1)
    })
  }
  const slits = [...edges.values()].filter(n => n % 2).length
  assert.equal(slits, 0, animal.name + ' has open edges')
}

// Whiskers are stored as a follicle, a direction and a length. The shader
// draws the hair, so it can bend but never leave the skin or stretch.
function whiskers(animal: T.Object3D, low: boolean) {
  assert(animal instanceof T.Mesh && animal.children.length === 1)
  const [fringe] = animal.children
  assert(fringe instanceof T.Mesh)
  const { position, normal, coat, flipper } = fringe.geometry.attributes, trunk = animal.geometry.attributes
  const root = new T.Vector3(), way = new T.Vector3(), skin = new T.Vector3()
  const hairs = new Map<string, T.Vector3>(), name = (x: number, y: number, z: number) => [x, y, z].map(v => v.toFixed(4)).join()
  let longest = 0
  for (let i=0; i<position.count; i++) {
    root.fromBufferAttribute(position, i)
    way.fromBufferAttribute(normal, i)
    assert(Math.abs(way.length()-1) < .001, 'unit direction')
    if (flipper.getY(i) > 0) continue // a bubble
    const length = coat.getX(i)
    hairs.set(name(root.x, root.y, root.z), way.clone())
    longest = Math.max(longest, length)
    assert(length > .009 && length < .18, 'whisker ' + length)
    assert(way.z*Math.sign(root.z) > 0, 'hairs grow outwards on both sides')
  }
  for (const [id, grows] of hairs) {
    root.fromArray(id.split(',').map(Number))
    const twin = hairs.get(name(root.x, root.y, -root.z))
    assert(twin && twin.setZ(-twin.z).distanceTo(grows) < .001, 'both cheeks mirror each other')
    twin.setZ(-twin.z)
    let nearest = Infinity
    for (let i=0; i<trunk.position.count; i++) {
      if (trunk.flipper.getX(i)) continue
      nearest = Math.min(nearest, skin.fromBufferAttribute(trunk.position, i).distanceTo(root))
    }
    assert(nearest < .021, 'loose follicle ' + nearest)
  }
  assert(hairs.size >= (low ? 20 : 50) && !(hairs.size % 2) && longest > .09, 'whiskers ' + hairs.size)
}

// Eyes, whiskers and breath run on the same clock as the body. They have to
// move without a jump, stay inside the anatomy and return after a rewind.
function alive(animal: T.Object3D, swim: (t: number, depth: number) => void, seconds: number) {
  assert(animal instanceof T.Mesh)
  const u = animal.material.uniforms
  const iris: T.Vector4 = u.iris.value, stream: T.Vector3 = u.stream.value, breath: T.Vector3 = u.breath.value
  const trail: T.Vector3[] = u.trail.value, end = trail.length-1
  const last = { stream: new T.Vector3(), breath: new T.Vector3(), trail: trail.map(() => new T.Vector3()) }
  let shut = 0, blinks = 0, breaths = 0, open = true, glance = 0, start = 0
  const count = seconds*60
  for (let i=0; i<=count; i++) {
    const t = i/60
    swim(t, 5)
    // The pupil never slides under the lids or turns inside out.
    assert(Math.max(Math.abs(iris.x), Math.abs(iris.z)) <= .0042 && Math.max(Math.abs(iris.y), Math.abs(iris.w)) <= .0022, 'iris')
    glance = Math.max(glance, Math.abs(iris.x))
    assert(u.blink.value >= 0 && u.blink.value <= 1)
    if (u.blink.value > .5) shut++
    if (open && u.blink.value > .5) blinks++
    open = u.blink.value < .5
    assert(stream.x < 0 && stream.length() < 1.4, 'the current lays whiskers back')
    assert(Math.abs(breath.x) < .009 && breath.y >= 0 && breath.y <= 1, 'chest')
    if (i) {
      assert(stream.distanceTo(last.stream)*60 < 2.2, animal.name + ' whiskers snap at ' + t)
      assert(Math.abs(breath.x-last.breath.x)*60 < .012, 'the ribs jump at ' + t)
    }
    if (breath.z >= 0) {
      if (last.breath.z < 0 || !i) { breaths++; start = t }
      // Fresh air is at the nose. Older air stays where it was let go.
      const nose = trail[end].distanceTo(animal.position)/animal.scale.x
      if (breath.z < 1.2) assert(nose > .7 && nose < 1, 'air leaves the nose at ' + nose)
      for (let k=0; k<end; k++) {
        assert(trail[k].distanceTo(trail[k+1]) < .75, 'gap in the breath')
        if (last.breath.z > 1.32*k/end+.02) assert(trail[k].distanceTo(last.trail[k]) < 1e-9, 'released air drifts')
      }
      assert(animal.geometry.boundingSphere.radius*animal.scale.x > trail[0].distanceTo(animal.position), 'culled bubbles')
    } else assert(breath.y === 0, 'open nostrils under water')
    last.stream.copy(stream)
    last.breath.copy(breath)
    trail.forEach((p, k) => last.trail[k].copy(p))
  }
  assert(breaths > 1 && blinks > 5 && shut/count < .06 && glance > .0004, animal.name + JSON.stringify({ breaths, blinks, shut, glance }))
  // Halfway through a breath, reached again from later and from earlier.
  const face = () => [iris.toArray(), stream.toArray(), breath.toArray(), u.blink.value, trail.map(p => p.toArray()), animal.position.toArray()]
  const at = start+.8
  swim(at, 5)
  const pose = structuredClone(face())
  // Air that is still to come waits at the nose, also after playing on.
  trail.forEach((p, k) => assert(1.3*k/end < .8 || p.distanceTo(trail[end]) < 1e-9, animal.name + ' shows air from the future'))
  for (const from of [at+1.6, at-9, at+.02, 0]) {
    swim(from, 5)
    swim(at, 5)
    assert.deepEqual(face(), pose, animal.name + ' rewinds its breath from ' + from)
  }
  return { breaths, blinks }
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
  for (const animal of [small, male, phocid]) {
    whiskers(animal, low)
    blades(animal)
  }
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
    const life = alive(animal, go, 90)
    console.log(animal.name, 'spine wring', flex.wring.toFixed(2), 'rad, tail sweep', flex.bend.toFixed(2), 'm,', life.blinks, 'blinks and', life.breaths, 'breaths in 90 s')
  }
}
// A film may lead an animal along a route of its own. Play never sets one, so
// without it every animal must keep to the path that the lenses there know.
{
  const w = {scene:new T.Scene(), sea:{u:{}}, low:true}
  const swim = seaLion(w)
  const small = w.scene.getObjectByName('California sea lion'), male = w.scene.getObjectByName('California sea lion bull')
  const pose = (animal: T.Object3D) => [animal.position.toArray(), animal.quaternion.toArray()]
  const at = (t: number) => { swim(t, 5); return [pose(small), pose(male)] }
  const habit = at(40), point = new T.Vector3()
  assert(!small.userData.route && !male.userData.route, 'play leads no animal')
  const loop = (t: number, p: T.Vector3) => p.set(1.4*Math.cos(t), -5, 1.4*Math.sin(t))
  small.userData.route = loop
  for (let t=40; t<48; t+=.25) {
    swim(t, 5)
    assert(small.position.distanceTo(loop(t, point)) < 1e-6, 'the sea lion leaves its route')
    // It swims nose first, also on a borrowed path.
    const nose = new T.Vector3(1, 0, 0).applyQuaternion(small.quaternion)
    assert(nose.dot(loop(t + .12, new T.Vector3()).sub(loop(t, point)).normalize()) > .99, 'the sea lion drifts sideways')
  }
  assert.deepEqual(at(40)[1], habit[1], 'a route belongs to one animal')
  delete small.userData.route
  assert.deepEqual(at(40), habit, 'the sea lion returns to its own path')
}
console.log('PASS · California sea lion size, crest, separation, rewind, harbor seal scale, eyes, whiskers and breath')
