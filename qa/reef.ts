import assert from 'node:assert/strict'
import * as T from 'three'
import { animalAt, reserves, wildlife } from '../src/wildlife.ts'
import { CameraReef, Swim, fitsFrame, glideZoom, photoSubject } from '../src/survey.ts'
import { bottom } from '../src/habitat.ts'
import { sheepheadPortrait } from '../src/sheephead.ts'
import { sites } from '../src/world.ts'
import { Observation, dailySubject, fieldNote, recordSighting, silhouette } from '../src/encounters.ts'

const vec = () => new T.Vector3()
const swim = { subject: 0, swim: 1, back: 0, left: 0, right: 0, up: 0, down: 0, lookUp: 0, lookDown: 0, track: true }
const portrait = 393 / 682
let frames = 0
let mantaMin = Infinity
let sightings = 0
let zoomShots = 0
let openings = 0
// The jaw of an adult male is almost as deep as its cheek. Protect the
// silhouette in both photo modes and the small contrasting canine pair.
for (const low of [true, false]) {
  const root = new T.Group()
  sheepheadPortrait({ low, sea: {u:{}} }, root)
  const fish = root.getObjectByName('California sheephead')
  assert(fish instanceof T.Mesh && root.children.length === 1)
  const {position, normal, fin}=fish.geometry.attributes
  assert(normal.array.every(Number.isFinite) && position.array.every(Number.isFinite))
  let crown = 0, chin = 0, eye = 0
  for (let i=0; i<position.count; i++) {
    const x=position.getX(i), y=position.getY(i), part=fin.getX(i)
    if(part===0 && x>.417) {
      crown=Math.max(crown,y)
      chin=Math.min(chin,y)
    }
    if (part===5) eye++
  }
  assert(crown>.08 && chin<-.126 && eye>0)
  // Check the profile in body lengths before the portrait's uniform scale.
  // Sample the actual surface between rings as Low uses fewer rings.
  const face = new T.Mesh(fish.geometry, fish.material)
  for (const [x, y] of [[.35, .185], [.47, -.12]]) {
    const ray = new T.Raycaster(vec().set(x, y, .2), vec().set(0, 0, -1))
    assert(ray.intersectObject(face).length, 'flat forehead or receding jaw')
  }
  // Seen from directly ahead both pairs of canines must clear the lips.
  for (const side of [-1, 1]) {
    for (const [y, z] of [[-.016, .009], [-.027, .017]]) {
      const ray = new T.Raycaster(vec().set(.6, y, side*z), vec().set(-1, 0, 0))
      const hit = ray.intersectObject(face)[0]
      assert(hit?.face && fin.getX(hit.face.a) === 6, 'hidden canine')
    }
  }
  assert(fish.geometry.index.count/3 <= (low ? 1900 : 3000))
  // The face stays full above the lips instead of sloping to a point, and
  // the soft dorsal, anal fin and tail end in swept lobes.
  let brow = 0, muzzle = 0, sail = 0, keel = 0, fork = 0, outward = 0, flank = 0
  for (let i=0; i<position.count; i++) {
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i), part=fin.getX(i)
    if (part===0 && x>.38 && x<.43) brow=Math.max(brow,y)
    if (part===0 && y>.03 && y<.07) muzzle=Math.max(muzzle,x)
    if (part===2 && y>0) sail=Math.min(sail,x)
    if (part===2 && y<0) keel=Math.min(keel,x)
    if (part===1) fork=Math.max(fork,Math.abs(y))
    if (part===0 && x<.3 && Math.abs(z)>.03) { flank++; if (normal.getZ(i)*z>0) outward++ }
  }
  assert(brow>.13 && muzzle>.445, 'pointed snout')
  assert(sail<-.29 && keel<-.24 && fork>.1, 'blunt fins')
  assert.equal(outward, flank, 'flank lit from inside')
}
for (let zone = 0; zone < reserves.length; zone++) {
  const view = Object.assign(Object.create(CameraReef.prototype), {
    zone, scene: new T.Scene(), sea: { u: {}, mat: () => new T.MeshBasicMaterial() },
    shadows: [vec(), vec(), vec()], sight: new T.Raycaster(), camera: new T.PerspectiveCamera(74, portrait, .035, 160),
  })
  wildlife(view)
  const camera = view.camera
  function pose(time) {
    view.swim(time)
    view.scene.updateMatrixWorld()
  }
  // No animal may be drawn for the first time in mid-swim, where building its
  // shader holds the picture still. The warm-up shows them all on both sides
  // of the surface, wherever they are, and leaves no trace.
  const passes: number[] = []
  const flags = () => {
    const list: boolean[] = []
    view.scene.traverse((node) => list.push(node.visible, node.frustumCulled))
    return list
  }
  const look = () => {
    passes.push(camera.position.y)
    for (const animal of view.scene.children) assert(animal.visible, `${reserves[zone].name}: ${animal.name} is not warmed up`)
    view.scene.traverse((node) => assert(!node.frustumCulled, `${node.name} may be out of the warm-up's view`))
  }
  const tidy = flags()
  Object.assign(Object.create(view), {
    horizon: { primeWater: look, expose: () => camera.position.y > .5, render: look },
  }).prime()
  assert.deepEqual(flags(), tidy)
  assert.deepEqual(passes, [0, 1])
  assert.equal(camera.position.y, 0)
  if (zone === 4) {
    // Patrol the open channel at the shoreward line station. Include
    // the ray's full reach and both directions of each fish's turn.
    for (let j = 0; j < 1200; j++) {
      pose(j / 10)
      for (const [i, a] of view.animals.entries()) {
        const p = a.root.position
        assert(Math.abs(p.x) < 2.5 && p.y > a.reach - bottom(p.x, p.z, zone))
        for (const other of view.animals.slice(i+1))
          assert(p.distanceTo(other.root.position) > a.reach + other.reach)
      }
    }
  }
  // Check the full flipper, wing and tail stroke, including nested meshes.
  const point = vec()
  for (let j = 0; j < 55; j++) {
    pose(j * .14)
    for (const a of view.animals) {
      let farthest = 0
      a.root.traverse(part => {
        const vertices = part.geometry?.attributes.position
        if (!vertices) return
        for (let k = 0; k < vertices.count; k++) {
          point.fromBufferAttribute(vertices, k).applyMatrix4(part.matrixWorld)
          farthest = Math.max(farthest, point.distanceTo(a.root.position))
        }
      })
      assert(farthest <= a.reach, a.name + ' exceeds clearance at ' + farthest)
    }
  }

  // A daily sighting or the journal can ask for any animal. The swim begins
  // within sight of it, in the frame but out of photo range. The first star
  // may need a stroke or two. qa/photo-swim.ts earns the others.
  for (const [subject, animal] of view.animals.entries()) {
    for (const aspect of [portrait, 320/568, 16/9]) {
      const s = view.swimmer = new Swim(zone, {}, subject), a = s.subjects[subject]
      const name = `${reserves[zone].name}: ${animal.name}`
      s.resize(aspect)
      assert(s.pos.distanceTo(a.pos) < .77 * sites[reserves[zone].site].vis, name + ' starts beyond visibility')
      assert(-s.pitch < [.42, .42, .42, .6, .26][zone], name + ' is seen from too far above')
      assert(s.pos.y > -bottom(s.pos.x, s.pos.z, zone) + 1.819, name + ' starts at the bed')
      camera.aspect = aspect
      camera.fov = 61 + Math.max(0, 1 - aspect) * 31
      camera.updateProjectionMatrix()
      let best = 0, kept = 0
      for (let j = 1; j <= 90; j++) {
        s.tick(1/30, { ...swim, subject, swim: 0 })
        for (const body of s.subjects) assert(s.pos.distanceTo(body.pos) >= body.clearance, name + ' starts too close')
        if (j % 10) continue
        pose(s.t)
        camera.position.copy(s.pos)
        camera.lookAt(point.copy(s.pos).add(s.forward))
        camera.updateMatrixWorld()
        const { stars, centered, clear, cropped, blocked } = photoSubject(view, subject, true)
        best = Math.max(best, stars)
        if (centered && clear && !cropped && !blocked) kept++
        openings++
      }
      assert(best < 3 && kept >= 8, `${name}: ${best} stars at the start, in the frame in ${kept} of 9 looks`)
    }
  }
  camera.aspect = portrait
  camera.fov = 74
  camera.updateProjectionMatrix()

  for (const [subject, animal] of view.animals.entries()) {
    for (const [aspect, dt] of [[portrait, 1/60], [16/9, 1/30], [320/568, .11]]) {
      const s = new Swim(zone, { speed: .12, glide: .05 }, subject)
      view.swimmer = s
      s.resize(aspect)
      const input = { ...swim, subject }
      const a = s.subjects[subject]
      let best = 0
      for (let j = 0; j < 43/dt; j++) {
        s.tick(dt, input)
        frames++
        for (const body of s.subjects)
          assert(s.pos.distanceTo(body.pos) >= body.clearance - .03, 'Contact with wildlife')
        if (zone === 2 && subject === 0 && aspect === portrait)
          mantaMin = Math.min(mantaMin, s.pos.distanceTo(a.pos))
        if (j % 18 || aspect !== portrait) continue
        pose(s.t)
        assert(animal.root.position.distanceTo(a.pos) < 1e-6)
        camera.position.copy(s.pos)
        camera.lookAt(point.copy(s.pos).add(s.forward))
        camera.updateMatrixWorld()
        const result = photoSubject(view, subject, true)
        assert.equal(result.i, subject)
        best = Math.max(best, result.stars)
      }
      if (aspect === portrait) assert(best >= 2, animal.name + ' unreachable')
      const distance = s.pos.distanceTo(a.pos)
      for (let i = 0; i < 2/dt; i++) s.tick(dt, { ...input, swim: 0, back: 1 })
      assert(s.pos.distanceTo(a.pos) > distance, animal.name + ' failed to back up')
    }
  }

  // Exercise non-selected wildlife, drifting, changing direction and surfacing.
  const s = new Swim(zone, {})
  for (let j = 0; j < 4500; j++) {
    const manual = j % 600 > 320
    s.tick(1/30, { ...swim, subject: Math.floor(j/600) % 3, track: !manual,
      swim: j % 600 < 460, right: manual, down: manual && j % 600 < 420 })
    frames++
    assert(s.pos.y >= -bottom(s.pos.x, s.pos.z, zone) + 1.819)
    for (const [i, a] of s.subjects.entries())
      assert(s.pos.distanceTo(animalAt(zone, i, a.clock)) > view.animals[i].reach + .2)
  }

  if (zone === 2) {
    delete view.swimmer
    pose(4)
    const manta = view.animals[0]
    // Reproduce the same shot before and after rotating a phone. In the
    // wide frame the full tail is visible even at maximum magnification.
    const facing = (x: number, z: number, aspect: number, zoom: number) => {
      camera.fov = 61 + Math.max(0, 1 - aspect) * 31
      camera.aspect = aspect
      camera.zoom = zoom
      camera.position.copy(manta.root.position)
        .add(point.set(x, 0, z).multiplyScalar(8.6).applyQuaternion(manta.root.quaternion))
      camera.lookAt(manta.root.position)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      return view.inspect(0)
    }
    for (const [x, z] of [[1, 0], [0, 1]]) {
      const full = facing(x, z, 390/800, 1)
      assert.equal(full.stars, 3)
      const tight = facing(x, z, 390/800, 2.25)
      assert(tight.cropped && !tight.stars)
      assert(Math.abs(tight.fill - full.fill * 2.25) < .0001)
      assert.equal(photoSubject(view, 1, false).i, 0, 'Manual hint should name the cropped manta')
      const landscape = facing(x, z, 844/390, 2.25)
      assert(!landscape.cropped && landscape.stars === 3 && landscape.fill < .5)
    }
    camera.aspect = portrait
    camera.fov = 74
    camera.zoom = 1
    camera.updateProjectionMatrix()
    // Broadside projected tail and another animal hidden behind the body.
    camera.position.copy(manta.root.position).add(point.set(0, 0, 8).applyQuaternion(manta.root.quaternion))
    camera.lookAt(manta.root.position)
    camera.updateMatrixWorld()
    assert(fitsFrame(manta, camera))
    camera.zoom = 1.4
    camera.updateProjectionMatrix()
    assert(!fitsFrame(manta, camera))
    assert.equal(view.inspect(0).stars, 0)
    camera.zoom = 1
    camera.updateProjectionMatrix()
    view.animals[1].root.position.copy(camera.position).lerp(manta.root.position, 1.32)
    view.scene.updateMatrixWorld()
    assert(view.inspect(1).blocked)
    assert.equal(photoSubject(view, 1, true).stars, 0)
    assert.equal(photoSubject(view, 1, false).i, 0)
  }
  // Exercise the actual camera, sight lines, fins, shutter and steering together.
  // Stop kicking as soon as the journal prompt appears.
  Object.assign(view, {
    trail: false, zoom: 1, state: {motion:true}, host: {}, actor: {root:new T.Group()},
    dive: {site:sites[reserves[zone].site]}, school() {}, particles: {},
    renderer: {render() { view.scene.updateMatrixWorld(); camera.updateMatrixWorld() }},
    // Route through the mock renderer to update every animated world matrix.
    horizon: {uniforms: {north:{}}, expose: () => false}, budget: {sample: () => false},
  })
  view.shadows[3] = vec()
  view.sea.update = () => {}
  view.sea.shelf = zone === 3
  for (const [subject, name] of reserves[zone].species.entries()) {
    assert.match(fieldNote(zone, name)[2], /^https:\/\//)
    assert.match(silhouette(fieldNote(zone, name)[0]), / d="M/)
    for (const aspect of [390/844, 1, 16/9]) {
      const swimmer = view.swimmer = new Swim(zone, {}, subject)
      swimmer.resize(camera.aspect = aspect)
      const start = swimmer.pos.clone()
      view.zoom = 1
      view.render(0)
      const first = view.inspect(subject)
      assert(first.centered && !first.blocked && fitsFrame(view.animals[subject], camera),
        'Journal entry framing ' + name)
      const focalLength = camera.projectionMatrix.elements[0]
      view.zoom = 2.25
      view.render(0)
      assert(swimmer.pos.equals(start))
      assert(Math.abs(camera.projectionMatrix.elements[0] / focalLength - 2.25) < .0001)
      if (first.clear) {
        assert(first.fill > 0)
        assert(Math.abs(view.inspect(subject).fill - first.fill * 2.25) < .0001)
      }
      const observation = new Observation()
      const input = { ...swim, subject, swim: 0 }
      while (swimmer.t < 40 && observation.progress < 1) {
        swimmer.tick(1/30, input)
        view.render(1/30)
        const photo = photoSubject(view, subject, true)
        if (photo.cropped) assert.equal(photo.stars, 0)
        observation.tick(1/30, photo, swimmer, input.swim || input.back, false)
        input.back = Number(photo.cropped || photo.fill >= .68 || observation.close)
        input.swim = Number(!input.back && !observation.visible)
        assert(!swimmer.surface, 'Back up surfaced the diver')
      }
      assert.equal(observation.progress, 1, 'Cannot frame ' + name + ' at 2.25×')
      zoomShots++
    }
    view.zoom = 1
    for (const aspect of [320/568, 390/844, 16/9]) for (const dt of [1/30, .11]) {
      const swimmer = view.swimmer = new Swim(zone, {}, subject)
      swimmer.resize(camera.aspect = aspect)
      const observation = new Observation()
      const input = {...swim, subject}
      while (swimmer.t < 45 && observation.progress < 1) {
        swimmer.tick(dt, input)
        view.render(dt)
        const photo = photoSubject(view, subject, true)
        observation.tick(dt, photo, swimmer, input.swim, false)
        input.swim = Number(!observation.visible)
      }
      assert.equal(observation.progress, 1, name + ' not observable at ' + aspect + ' / ' + dt)
      sightings++
    }
  }
}
assert.equal(sightings, 90)
assert.equal(zoomShots, 45)
console.log('PASS · 45 maximum-zoom journal shots, deep links, manual hints and phone rotation')
console.log('PASS · ' + openings + ' opening views, one for every animal in every reserve on three screens')
console.log('PASS · 90 quiet shots using the game camera at three aspect ratios and two frame rates')
assert(mantaMin > 7 && mantaMin < 9)
console.log('PASS · ' + frames + ' free swim frames, 15 animated bounds, reverse, occlusion, framing and a ' +
  mantaMin.toFixed(2) + ' m closest tracked portrait manta pass')

// Exercise the actual chase transform without a GPU. Both repros used to
// snap more than a metre in a single frame at 60 Hz.
function chase(zone, hz) {
  const surfacing = zone === 2
  const s = new Swim(zone, surfacing ? {} : { speed: .11 })
  const camera = new T.PerspectiveCamera(61, surfacing ? portrait : 1.8, .035, 160)
  s.resize(camera.aspect)
  const view = Object.assign(Object.create(CameraReef.prototype), {
    zone, camera, swimmer: s, trail: true, host: {}, state: { motion: true },
    actor: { root: new T.Group(), animate() {} }, swim() {}, school() {},
    shadows: [vec(), vec(), vec(), vec()], sea: { update() {} }, particles: {},
    renderer: { render() {} }, horizon: { uniforms: { north: {} }, expose: () => true, render() {} },
    budget: { sample: () => false },
  })
  const input = { ...swim }
  const lastEye = vec(), lastRotation = new T.Quaternion()
  let crossed = false, passedShark = false
  for (let j = 0; j < hz * (surfacing ? 19 : 57); j++) {
    if (surfacing) {
      // Rise and switch subjects twice as the lens approaches the water.
      if (j === Math.round(16.4 * hz)) {
        s.ascending = true
        s.aim = .14
        input.track = false
      }
      if (j === Math.round(17.3 * hz) || j === Math.round(17.42 * hz)) {
        input.subject++
        input.track = true
      }
      if (s.surface) input.swim = 0
    } else {
      // A shark swims over the lens where the Coral garden floor rises.
      // Switch every 18 s to meet the accelerating shark near the lens.
      input.subject = Math.floor(s.t / 18) % 3
      input.swim = Number(s.t % 7 < 6)
      input.back = Number(s.t % 16 > 15)
      input.track = s.t % 13 < 8
      input.right = Number(s.t % 23 > 16)
      input.down = Number(s.t % 11 < 4)
      input.up = Number(s.t % 13 > 12)
    }
    const before = s.pos.y
    s.tick(1 / hz, input)
    view.render(1 / hz)
    const eye = camera.position
    if (before <= -1.85 && s.pos.y > -1.85 && s.t > 17) crossed = true
    if (s.t > 54 && eye.distanceTo(s.subjects[2].pos) < 2.4) passedShark = true
    if (j) {
      assert(eye.distanceTo(lastEye) * hz < 14, 'Chase camera jumped at ' + s.t)
      assert(camera.quaternion.angleTo(lastRotation) * hz < 6, 'Chase camera spun at ' + s.t)
    }
    assert(eye.y + bottom(eye.x, eye.z, zone) >= .749)
    for (const body of s.subjects) assert(eye.distanceTo(body.pos) > body.clearance - .08)
    lastEye.copy(eye)
    lastRotation.copy(camera.quaternion)
  }
  assert(surfacing ? crossed && s.surface : passedShark)
}
for (const hz of [30, 60, 120]) {
  chase(2, hz)
  chase(1, hz)
}
console.log('PASS · Chase camera through subject changes, surfacing and a shark crossing a reef slope')

// Track holds a moving animal in the middle of the longest lens on a phone.
// A change of subject gathers speed instead of starting with a jolt.
let widest = 0
for (const [zone, reserve] of reserves.entries()) for (const hz of [30, 60, 120]) {
  const s = new Swim(zone, {}), camera = new T.PerspectiveCamera(74, portrait, .035, 160), at = vec(), gaze = vec()
  s.resize(portrait)
  camera.zoom = 2.25
  camera.updateProjectionMatrix()
  const input = { ...swim }, offsets: number[] = []
  let pan = 0
  for (let j = 0; j < 75 * hz; j++) {
    const t = j / hz, since = t % 25
    input.subject = Math.floor(t / 25)
    input.swim = Number(t % 12 < 7)
    gaze.copy(s.forward)
    s.tick(1 / hz, input)
    const now = s.forward.angleTo(gaze) * hz
    if (t > .5) assert(now - pan < 25 / hz, reserve.name + ' view jolts at ' + t.toFixed(2))
    pan = now
    if (since < 3) continue
    camera.position.copy(s.pos)
    camera.lookAt(at.copy(s.pos).add(s.forward))
    camera.updateMatrixWorld()
    at.copy(s.subjects[input.subject].pos).project(camera)
    offsets.push(Math.hypot(at.x, at.y))
  }
  offsets.sort((a, b) => a - b)
  widest = Math.max(widest, offsets[Math.floor(.95 * offsets.length)])
}
assert(widest < .12, 'Track trails its subject by ' + widest.toFixed(2))
// Turning by hand slows down with the magnification. The zoom itself glides.
const turned = [1, 2.25].map(zoom => {
  const s = new Swim(0, {}), start = s.bearing
  for (let j = 0; j < 30; j++) s.tick(1 / 60, { ...swim, swim: 0, track: false, right: 1, zoom })
  return s.bearing - start
})
assert(Math.abs(turned[0] / turned[1] - 2.25) < .001)
for (const hz of [24, 60, 120]) for (const [from, to] of [[1, 2.25], [2.25, 1], [1, 1.5]]) {
  let zoom = from, last = from, elapsed = 0
  while (zoom !== to) {
    zoom = glideZoom(zoom, to, 1 / hz)
    elapsed += 1 / hz
    assert((zoom - last) * (to - from) >= 0 && Math.abs(Math.log(zoom / last)) < 8 / hz, 'Zoom cuts')
    last = zoom
    assert(elapsed < .8, 'Zoom crawls')
  }
}
console.log('PASS · Track within ' + widest.toFixed(2) + ' of the centre at 2.25×, eased subject changes and zoom')

const observer = new Observation(), diver = new Swim(0, {})
const shot = {i:0, clear:true, detail:.4, distance:6, stars:3}
for (const obstruction of [{blocked:true}, {cropped:true}, {distance:1}, {stars:0}, {i:1}]) {
  assert(observer.tick(1.7, shot, diver, false, false))
  assert(!observer.tick(.1, {...shot, ...obstruction}, diver, false, false))
}
assert(!observer.tick(2, shot, diver, true, false))
assert(!observer.tick(2, shot, diver, false, true))
diver.subjects[0].alarm = .6
assert(!observer.tick(2, shot, diver, false, false))
diver.subjects[0].alarm = 0
diver.kick()
assert(!observer.tick(2, shot, diver, false, false))
const idle = {...swim, track:false, swim:0}
for (let i = 0; i < 30; i++) diver.tick(1/60, idle)
assert(diver.speed > .5 && diver.power > .5)
const lastPos = diver.pos.clone()
for (let i = 0; i < 60; i++) diver.tick(1/60, idle)
assert(diver.power < .15 && lastPos.distanceTo(diver.pos) > .2)

// The shark at Dahab's Coral garden is the whitetip of the Red Sea, with white
// tips on its dorsal fins and tail. Nobody reports blacktips there.
assert.equal(reserves[1].species[2], 'Whitetip reef shark')
assert(/white tips/i.test(fieldNote(1, 'Whitetip reef shark')[1]))
for (const [zone, { species }] of reserves.entries()) for (const name of species) assert(!/blacktip/i.test(fieldNote(zone, name)[1]))

let profile: Pick<import('../src/equipment.ts').PlayerState, 'credits' | 'sightings' | 'surveyDay'> = {credits:0}
for (let day = 0; day < 30; day++) {
  const now = Date.UTC(2026, 0, day + 1)
  const {key, zone, subject} = dailySubject(now)
  assert(reserves[zone].species[subject])
  assert.notEqual(dailySubject(now - 86400000).zone, zone)
  assert.equal(dailySubject(now + 15 * 86400000).key, key)
  assert.equal(recordSighting(profile, key, shot, 4, now).gain, day < 15 ? 120 : 80)
  profile = JSON.parse(JSON.stringify(profile))
  assert.equal(recordSighting(profile, key, shot, 4, now + 86399999).gain, 0)
}
assert.equal(Object.keys(profile.sightings).length, 15)
assert.equal(profile.credits, 3000)
console.log('PASS · Fin impulse, quiet framing, interruptions and two daily rotations without duplicate awards')
