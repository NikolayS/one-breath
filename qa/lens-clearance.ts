// bun qa/lens-clearance.ts
// Film dives among the wildlife with the real cameras. A lens can hold the
// athlete in the middle of the frame from inside a sea bass.
import assert from 'node:assert/strict'
import { InstancedMesh, Matrix4, Mesh, Object3D, Scene, ShaderMaterial, Vector3 } from 'three'
import { Dive, clamp } from '../src/engine.ts'
import { publicDemo, timeline } from '../src/film.ts'
import { landmarks } from '../src/landmarks.ts'
import { lensClearance, type Girth } from '../src/lens-clearance.ts'
import { Sea, V } from '../src/ocean.ts'
import { fishSchool } from '../src/scene.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

function world(site: number, code: string, target: number, view = 0) {
  const w: any = cameraScene(view)
  const scene = new Scene(), sea = Object.create(Sea.prototype)
  sea.u = { t: { value: 0 }, laneA: { value: V() } }
  sea.mats = new Map()
  sea.update = () => {}
  sea.reefMaterial = () => new ShaderMaterial()
  sea.mat = () => new ShaderMaterial({ fragmentShader: '', uniforms: {} })
  const log = publicDemo({ code, site, target, system: 'AIDA' })
  Object.assign(w, { scene, sea, low: true,
    dive: new Dive({ code, target, site: sites[site], perks: log.kit, breath: log.breath, system: log.system }) })
  const movie = timeline(log)
  movie.sample(w.dive, 0)
  landmarks(w)
  fishSchool(w)
  const animals: Object3D[] = []
  scene.traverse(node => { if (node.userData.girth) animals.push(node) })
  const steer = { clearAnimals: lensClearance(scene), clearPod: lensClearance(scene) }
  // Without the clearance the same instant gives the ordinary framing.
  function frame(at: number, wait: number, clear = true) {
    movie.sample(w.dive, at)
    w.time = at + wait
    Object.assign(w, clear ? steer : { clearAnimals: undefined, clearPod: undefined })
    w.render(0)
    return w.camera.position.clone() as Vector3
  }
  return { w, scene, movie, animals, frame, steer }
}

const matrix = new Matrix4(), inverse = new Matrix4(), point = V(), scale = V()
function poses(node: Object3D, visit: (matrix: Matrix4) => void) {
  for (let n: Object3D | null = node; n; n = n.parent) if (!n.visible) return
  node.updateWorldMatrix(true, false)
  if (node instanceof InstancedMesh) for (let i = 0; i < node.instanceMatrix.count; i++) {
    node.getMatrixAt(i, matrix)
    visit(matrix)
  } else visit(matrix.copy(node.matrixWorld))
}
// Metres to the nearest skin, and whether the lens is within the body itself.
function gap(lens: Vector3, animals: Object3D[]) {
  let nearest = Infinity, inside = false
  for (const node of animals) poses(node, pose => {
    const { half, centre = 0 } = node.userData.girth as Girth
    point.copy(lens).applyMatrix4(inverse.copy(pose).invert())
    scale.setFromMatrixScale(pose)
    if (Math.hypot((point.x - centre)/half[0], point.y/half[1], point.z/half[2]) < 1) inside = true
    if (!(node instanceof Mesh) || Math.hypot(point.x*scale.x, point.y*scale.y, point.z*scale.z) > 2.6) return
    const { array } = node.geometry.attributes.position
    for (let i = 0; i < array.length; i += 3) nearest = Math.min(nearest, Math.hypot(
      (array[i] - point.x)*scale.x, (array[i+1] - point.y)*scale.y, (array[i+2] - point.z)*scale.z))
  })
  return { nearest, inside }
}

// 1. The declared sizes have to match the bodies that are drawn. A lens on the
// padded outline must be outside every part except the end of a ray's tail.
const seen = new Set<string>()
for (const [site, target] of [[39, 10], [30, 15], [31, 10], [70, 10], [1, 20], [25, 20], [40, 25], [43, 18]]) {
  const { animals, w } = world(site, 'CWT', target)
  w.animalPass?.(20, 8)
  for (const node of animals) {
    const { half, centre = 0, margin = .35, pace } = node.userData.girth as Girth
    assert(half.every(v => v > 0) && margin >= .2 && Math.abs(pace) > .1, node.name + ' has no usable size')
    if (!node.name) continue
    seen.add(node.name)
    // Pose the parts in the animal's own frame.
    node.updateWorldMatrix(true, true)
    inverse.copy(node.matrixWorld).invert()
    let total = 0, beyond = 0, length = 0
    // Every member of a school at its own size.
    for (let k = 0; k < (node instanceof InstancedMesh ? node.instanceMatrix.count : 1); k++) node.traverse(part => {
      if (node instanceof InstancedMesh) scale.setFromMatrixScale(matrix.fromArray(node.instanceMatrix.array, 16*k))
      else scale.copy(node.scale)
      if (!(part instanceof Mesh)) return
      const { position } = part.geometry.attributes
      if (part !== node) matrix.multiplyMatrices(inverse, part.matrixWorld)
      else matrix.identity()
      for (let i = 0; i < position.count; i++) {
        point.fromBufferAttribute(position, i).applyMatrix4(matrix)
        const r = Math.hypot((point.x - centre)/(half[0] + margin/scale.x),
          point.y/(half[1] + margin/scale.y), point.z/(half[2] + margin/scale.z))
        total++
        length = Math.max(length, Math.abs(point.x - centre)/half[0])
        if (r > 1) beyond++
      }
    })
    assert(total > 200 && beyond/total < (/ray|manta/.test(node.name) ? .05 : .001),
      `${node.name} is larger than its declared size: ${beyond} of ${total}`)
    assert(length > .8, `${node.name} is much shorter than its declared size: ${length.toFixed(2)}`)
  }
}
for (const name of ['Giant sea bass', 'California sheephead', 'Garibaldi', 'California sea lion', 'California sea lion bull',
  'Pacific harbor seal', 'Leopard shark', 'Market squid', 'Passing hawksbill', 'Passing eagle ray', 'Passing shark', 'Passing manta'])
  assert(seen.has(name), name + ' is invisible to the camera clearance')

// 2. These framings used to be inside or against an animal. The first two were
// the broadcast camera in the head of the sea bass and a photograph of its eyes.
// The last three are within the blend with the camera at the surface.
const casino = world(39, 'CWT', 10), cove = world(30, 'CNF', 15), coveFins = world(30, 'CWT', 15)
const beach = world(70, 'CNF', 10)
const framings = [
  [casino, 3, 8.6, 77, 0, 0, 1], [casino, 3, 9.2, 77, 0, 0, 1], [casino, 0, 13.5, 77, 4.712, -.4, .8],
  [casino, 0, 7.14, 77, 3.534, -.2, 1], [casino, 0, 7.02, 84.24, 3.004, -.55, 1.65], [cove, 0, 4.28, 40.5, 3.302, 0, 1],
  [cove, 0, 32.29, 9, 4.127, .4, .57], [coveFins, 0, 6, 35, 2.197, 0, .57], [coveFins, 0, 29.29, 40, 2.365, .4, .8],
  // Met on the way up, at the same depths as before the turn took longer.
  [casino, 0, 13.34, 76.44, 4.712, -.55, .8], [cove, 0, 18.62, 103.38, 0, 0, 1], [coveFins, 0, 28.44, 105.5, 2.356, .4, .8],
  [coveFins, 0, 2.5, 42, 1.468, -.2, 1], [coveFins, 0, 3.52, 9, 1.35, 0, .8], [casino, 0, 17.8, 7.88, 3.465, -.55, 1.65],
] as const
let tightest = Infinity
framings.forEach(([set, view, at, wait, yaw, pitch, distance], i) => {
  Object.assign(set.w, { yaw, pitch, distance })
  set.w.state.view = view
  const before = gap(set.frame(at, wait, false), set.animals)
  assert(before.nearest < .3 || before.inside, `framing ${i} no longer meets an animal: ${before.nearest.toFixed(2)}`)
  const lens = set.frame(at, wait), after = gap(lens, set.animals)
  tightest = Math.min(tightest, after.nearest)
  assert(!after.inside && after.nearest > .22, `framing ${i} has its lens ${after.nearest.toFixed(2)} m from an animal`)
  assert(lens.y < -.2 && lens.y > .5 - set.w.shoreFloor(lens.x, lens.z), 'the detour left the water')
  // The athlete stays in the middle, at close to the usual size.
  const aim = set.w.camera.getWorldDirection(V()), body = set.w.player.root.position.clone().sub(lens)
  assert(aim.angleTo(body) < .32, `framing ${i} lost the athlete`)
  // A paused picture is a still picture, and a seek always finds it again.
  for (let k = 0; k < 3; k++) {
    set.w.render(0)
    assert(set.w.camera.position.distanceTo(lens) < 1e-9, 'the lens crept while the clock stood still')
  }
  set.frame(at + 6, wait)
  assert(set.frame(at, wait).distanceTo(lens) < 1e-9, 'a seek gave another framing')
  Object.assign(set.w, { yaw: 0, pitch: 0, distance: 1 })
})
console.log(`${framings.length} framings from inside and against animals are clear, nearest ${tightest.toFixed(2)} m`)

// Playing up to these moments shows the athlete turning at the plate with the
// sea bass under the lens. A jump there may pass the fish on another side, but
// not leave it in front of the athlete.
const body = V()
casino.w.state.view = 3
for (const at of [8.6, 8.8, 9, 9.2, 9.4]) {
  casino.frame(1, 77)
  const lens = casino.frame(at, 77)
  let covered = 0
  for (let k = 0; k < 9; k++) {
    body.copy(casino.w.player.root.position).y += (k/8 - .5)*1.7
    let hit = false
    for (const node of casino.animals) if (!(node instanceof InstancedMesh)) poses(node, pose => {
      const { half, centre = 0 } = node.userData.girth as Girth
      inverse.copy(pose).invert()
      point.copy(lens).applyMatrix4(inverse)
      scale.copy(body).applyMatrix4(inverse)
      const from = [point.x - centre, point.y, point.z].map((v, i) => v/half[i])
      const line = [scale.x - centre, scale.y, scale.z].map((v, i) => v/half[i] - from[i])
      const sum = (a: number[], b: number[]) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2]
      const near = clamp(-sum(from, line)/sum(line, line))
      if (sum(from, from) + 2*near*sum(from, line) + near*near*sum(line, line) < 1) hit = true
    })
    if (hit) covered++
  }
  assert(covered < 4, `a jump to ${at} s leaves an animal in front of the athlete, ${covered} of 9 points`)
}
casino.w.state.view = 0
console.log('Jumps into the turn at the plate keep the athlete in view')

// 3. Play through the closest encounters. The way round takes the same line at
// every frame rate, without a jump that the ordinary camera did not have.
for (const [set, view, from, to, wait] of [[casino, 3, 7.2, 11.2, 77], [cove, 0, 6, 10, 104], [cove, 0, 17.62, 19.32, 103.38]] as const) {
  set.w.state.view = view
  const paths = [30, 60, 120].map(hz => {
    const path: Vector3[] = [], detour = V(), last = V()
    set.frame(1, wait)
    for (let i = 0; i <= (to - from)*hz; i++) {
      const at = from + i/hz, plain = set.frame(at, wait, false), lens = set.frame(at, wait)
      detour.copy(lens).sub(plain)
      if (i) assert(detour.distanceTo(last)*hz < 3.6, `the lens jumped at ${at.toFixed(2)} s: ${(detour.distanceTo(last)*hz).toFixed(1)} m/s`)
      last.copy(detour)
      const { nearest, inside } = gap(lens, set.animals)
      assert(!inside && nearest > .22, `${hz} Hz lens ${nearest.toFixed(2)} m from an animal at ${at.toFixed(2)} s`)
      if (i % (hz/10) === 0) path.push(lens)
    }
    return path
  })
  for (const path of paths.slice(1)) path.forEach((lens, i) =>
    assert(lens.distanceTo(paths[0][i]) < .16, `the frame rate changed the way round: ${lens.distanceTo(paths[0][i]).toFixed(2)} m`))
  set.w.state.view = 0
}
console.log('Encounters in play passed at 30, 60 and 120 Hz')

// The same with the orbit turned by hand and held there. A fish that was long
// out of reach used to pull the lens four metres aside in one frame.
let quickest = 0
for (const [set, from, to, wait, yaw, pitch, distance] of [
  [coveFins, 13.2, 17.4, 134.2, 3.5, .1, .6], [coveFins, 13, 16.4, 135, 3.9, .1, .6], [coveFins, 11.4, 14.6, 104, 1.6, .1, .6],
  [beach, 8.6, 11.6, 104, .8, -.5, .6], [beach, 8.6, 11.6, 77, .8, -.5, .6], [casino, 8, 12, 77, 3.1, .1, 1.6],
  [coveFins, 29.2, 32, 16, 3.1, -.5, 1.6], [coveFins, 4.2, 7.8, 35, 2.197, 0, .57], [cove, 28.5, 31.5, 11, 4.127, .4, .57],
] as const) {
  const { w, animals, frame } = set, detour = V(), last = V(), before = V()
  Object.assign(w, { yaw, pitch, distance })
  frame(from, wait)
  for (let i = 0; i <= (to - from)*30; i++) {
    const at = from + i/30, plain = frame(at, wait, false), lens = frame(at, wait)
    detour.copy(lens).sub(plain)
    if (i) {
      const speed = 30*detour.distanceTo(last), own = 30*plain.distanceTo(before)
      quickest = Math.max(quickest, speed - own)
      assert(speed < 3.5 + own, `the lens leapt at ${at.toFixed(2)} s: ${speed.toFixed(1)} m/s, ${own.toFixed(1)} of its own`)
    }
    last.copy(detour)
    before.copy(plain)
    const { nearest, inside } = gap(lens, animals)
    assert(!inside && nearest > .2, `a held orbit came within ${nearest.toFixed(2)} m of an animal at ${at.toFixed(2)} s`)
  }
  Object.assign(w, { yaw: 0, pitch: 0, distance: 1 })
}
console.log(`Held orbits never leap, at most ${quickest.toFixed(1)} m/s faster than the camera itself`)

// A calm lens sets off and comes to rest softly. It used to stop dead at the end
// of a walk round a fish, or twitch aside for a single frame.
let roughest = 0
for (const [set, from, to, wait, yaw, pitch, distance] of [
  [cove, 17.2, 18.4, 77, 1.6, .1, .6], [coveFins, 14.8, 16.2, 135, 1.05, .1, .6],
  [beach, 15.7, 16.9, 16, .8, -.5, .6], [casino, 9.2, 10.4, 77, 3.1, .1, 1.6],
] as const) {
  const { w, frame } = set, detour = V(), last = V(), pace = V()
  Object.assign(w, { yaw, pitch, distance })
  for (let i = 0; i <= (to - from)*60; i++) {
    const at = from + i/60, plain = frame(at, wait, false), lens = frame(at, wait)
    detour.copy(lens).sub(plain)
    const now = detour.clone().sub(last).multiplyScalar(60), change = now.distanceTo(pace)
    if (i > 1) roughest = Math.max(roughest, change)
    assert(i < 2 || change < 2, `the lens jolted by ${change.toFixed(1)} m/s at ${at.toFixed(2)} s, wait ${wait}`)
    last.copy(detour)
    pace.copy(now)
  }
  Object.assign(w, { yaw: 0, pitch: 0, distance: 1 })
}
console.log(`Walks start and end softly, at most ${roughest.toFixed(1)} m/s of change in a frame`)

// 4. Drag a paused orbit past an animal and back in small and large strokes:
// under the sea bass, then right round the athlete between several fish.
for (const [set, at, wait, yaw, reach, pitch, distance] of [
  [casino, 12.78, 77, 4.712, .95, -.55, 1], [casino, 13.34, 76.44, 4.712, .95, -.55, 1],
  [coveFins, 6.8, 16, 5.64, 3.2, .6, .6],
] as const) for (const stroke of [.012, .03, .08]) {
  const { w, animals, frame } = set
  const last = V(), plain = V()
  w.framing = { yaw: 0, pitch: 0, orbit: 0, zoom: 1, free: false }
  Object.assign(w, { pitch, distance })
  for (let i = 0; i < 4*reach/stroke; i++) {
    w.yaw = yaw - reach + (i < 2*reach/stroke ? i*stroke : 4*reach - i*stroke)
    const before = frame(at, wait, false), lens = frame(at, wait)
    if (i) {
      const step = lens.distanceTo(last), drag = before.distanceTo(plain)
      // Rounding the snout takes a longer line than the drag, never a jump.
      assert(step < 3.8*drag + .01, `a drag of ${drag.toFixed(3)} m moved the lens ${step.toFixed(3)} m`)
    }
    last.copy(lens)
    plain.copy(before)
    const { nearest, inside } = gap(lens, animals)
    assert(!inside && nearest > .22, `the orbit came within ${nearest.toFixed(2)} m of an animal`)
  }
  delete w.framing
  Object.assign(w, { yaw: 0, pitch: 0, distance: 1 })
}
console.log('Paused orbits slide round the animals')

// 5. With no animal near the lens nothing changes, down to the last bit.
let still = 0, frames = 0
for (const view of [0, 1, 3]) {
  casino.w.state.view = view
  for (let at = 1; at < casino.movie.finish - .5; at += .2) {
    const plain = casino.frame(at, 16, false), fov = casino.w.camera.fov, turn = casino.w.camera.quaternion.clone()
    const lens = casino.frame(at, 16)
    frames++
    if (gap(plain, casino.animals).nearest < 2.6) continue
    still++
    assert(lens.equals(plain) && casino.w.camera.fov === fov && casino.w.camera.quaternion.equals(turn), 'the clearance changed an open shot')
  }
}
assert(still > frames*.5)
assert.equal(lensClearance(new Scene()), undefined, 'an empty pool should not pay for a clearance')
// The eyes of the athlete are never moved.
casino.w.state.view = 2
assert(casino.frame(8.6, 77).equals(casino.frame(8.6, 77, false)))
casino.w.state.view = 0

const eye = V(), aim = V(1, -9.5, 0), began = performance.now()
for (let i = 0; i < 20000; i++) casino.steer.clearAnimals(eye.set(-1.7, -9.7, 3.3), aim, 0, i/60)
const cost = (performance.now() - began)/20000
assert(cost < .06, `the clearance took ${cost.toFixed(3)} ms`)
console.log(`${still} of ${frames} open shots unchanged; ${(cost*1000).toFixed(1)} µs for a frame beside the bass`)
