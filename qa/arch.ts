import assert from 'node:assert/strict'
import * as T from 'three'
import { Athlete } from '../src/diver.ts'
import { ArchSwim, ArchView, archFov, confine, discoverArch } from '../src/arch-swim.ts'
import { archReef, archRimDepth, archSpan, section } from '../src/arch.ts'
import { randGen, V } from '../src/ocean.ts'
import { cameraScene } from './camera-scene.ts'
import { sceneryView } from '../src/visibility.ts'
import { ascentDemo, timeline } from '../src/film.ts'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { dahabAxis } from '../src/reef-light.ts'
import { pilot } from '../src/broadcast.ts'

const { near, far } = archSpan
let samples = 0
// The line dive approaches the opening from above. Keep its far lip
// inside the central third even at phone width. A close turn must
// still defer to the plate camera.
{
  const scene = cameraScene(0)
  const dive = scene.dive = new Dive({code:'CWT', site:sites[1], target:80})
  const movie = timeline(ascentDemo({code:'CWT', site:1, target:80, system:'AIDA'}))
  const camera = scene.camera
  scene.w = scene.host.clientWidth = 390
  scene.h = scene.host.clientHeight = 764
  camera.aspect = scene.w / scene.h
  camera.updateProjectionMatrix()
  const last = new T.Quaternion()
  for (let step=0; step<=30*30; step++) {
    const t=50+step/30
    movie.sample(dive,t)
    scene.time=t
    scene.render(0)
    camera.updateMatrixWorld()
    if (step) assert(last.angleTo(camera.quaternion)<.02, 'Arch approach camera jumps at '+t)
    last.copy(camera.quaternion)
    if (dive.d<49 || dive.d>63) continue
    const roof=V(-far*Math.sin(dahabAxis),-54,-far*Math.cos(dahabAxis)).project(camera)
    assert(Math.abs(roof.x)<.33 && Math.abs(roof.y)<.33, 'Arch slips out of view at '+dive.d)
    const rig=pilot(dive,null,scene.state.motion,t).location
    const right=V(1,0,0).applyQuaternion(camera.quaternion)
    for (const side of [-1,1]) {
      const edge=rig.clone().addScaledVector(right,.23*side).project(camera)
      assert(Math.abs(edge.x)<.96, 'Cropped tracking camera at '+dive.d)
    }
  }
}
for (const fps of [15, 30, 60, 90, 120, 144]) {
  // Both kick patterns carry momentum between strokes. The monofin
  // should show the stronger pulse without changing average travel.
  for (const style of ['mono', 'bi']) {
    const run = new ArchSwim(style)
    const speeds = []
    for (let i = 0; i < fps * 12; i++) {
      run.step(1/fps, 1)
      if (i >= fps * 4) speeds.push(run.velocity.length())
    }
    const variation = Math.max(...speeds) - Math.min(...speeds)
    assert(variation > (style === 'mono' ? .14 : .06))
    assert(variation < (style === 'mono' ? .21 : .10))
    assert(Math.abs(speeds.reduce((a,b) => a + b) / speeds.length - 1.84) < .01)
    const before = run.velocity.length()
    for (let i = 0; i < fps; i++) run.step(1/fps)
    assert(Math.abs(run.velocity.length() - before * Math.exp(-1.06)) < 1e-5)
  }
  const swim = new ArchSwim()
  for (const side of ['sea', 'hole']) {
    swim.toggleCruise()
    const t = swim.t
    let hit = ''
    while (!hit && swim.t - t < 32) {
      hit = swim.step(1 / fps)
      assert.ok(confine(swim.pos.clone()) < 0.93)
      assert.ok(Math.abs(swim.forward.length() - 1) < 0.00001)
      samples++
    }
    assert.equal(hit, side)
    assert.equal(swim.cruise, 0)
    assert.equal(swim.progress, side === 'sea' ? 1 : 0)
    assert.ok(Math.abs(swim.t - t - (side === 'sea' ? 25.1 : 25.43)) < 0.06)
    for (let i = 0; i < 3 * fps; i++) assert.equal(swim.step(1 / fps), '')
  }
  const manual = new ArchSwim()
  for (let i = 0; i < fps * 26; i++) manual.step(1 / fps, 1)
  assert.ok(manual.crossed)
  manual.toggleCruise()
  manual.steer(0.2, 0)
  assert.equal(manual.cruise, 0)
  manual.reverse()
  for (let i = 0; i < fps * 2; i++) manual.step(1 / fps)
  assert.ok(manual.forward.z > 0.95)
  const stopped = new ArchSwim()
  for (let i = 0; i < fps * 3; i++) stopped.step(1 / fps)
  assert.equal(stopped.launchAge, 0)
  for (let i = 0; i < fps * 33; i++) stopped.step(1 / fps, 1)
  assert.equal(stopped.readyAngle, 0)
  assert.ok(stopped.stalled > 2 && stopped.power < 0.01 && stopped.velocity.length() < 0.001)
  stopped.toggleCruise()
  for (let i = 0; i < fps * 4; i++) stopped.step(1 / fps)
  assert.ok(stopped.velocity.length() > 1.7 && stopped.stalled === 0)
}

// Feed the same sharp turns to the rendered athlete as in the game. Test
// the actual bent blades in screen space, not just the avatar's centre.
function cameraTest(style, aspect) {
  const noop = () => {}
  const material = new T.MeshBasicMaterial()
  material.side = T.DoubleSide
  const actor = new Athlete(new T.Group(), { mat: () => material })
  const restFov = archFov(aspect)
  const camera = new T.PerspectiveCamera(restFov, aspect, 0.035, 160)
  const view = Object.assign(Object.create(ArchView.prototype), {
    actor,
    style,
    restFov,
    camera,
    host: {},
    state: { motion: true },
    school: noop,
    sea: { update: noop, top: {} },
    particles: {},
    lens: { render: noop },
    budget: { sample: noop },
  })
  const point = V()
  const sight = new T.Raycaster()
  const frame = (swim, mode, outbound = false) => {
    view.mode = mode
    view.render(swim)
    actor.root.updateMatrixWorld(true)
    camera.updateMatrixWorld(true)
    assert.ok(confine(camera.position.clone(), 0.22) <= 1.00001)
    const blades = style === 'mono' ? [actor.mono.object] : actor.legs.map((leg) => leg.blade.object)
    if (outbound) {
      const towardHead = actor.head.getWorldPosition(point).sub(camera.position)
      sight.far = towardHead.length()
      sight.set(camera.position, towardHead.normalize())
    }
    for (const blade of blades) {
      if (outbound && swim.launchAge >= 2.25) {
        // Both kinds of blade flex on the CPU, so invalidate the old bounds.
        blade.geometry.computeBoundingSphere()
        assert.equal(sight.intersectObject(blade, false).length, 0,
          'blade over hood at ' + [style, aspect, swim.t])
      }
      const p = blade.geometry.attributes.position
      for (let i = 0; i < p.count; i += 4) {
        point.fromBufferAttribute(p, i).applyMatrix4(blade.matrixWorld).project(camera)
        assert.ok(
          Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) <= 1,
          'blade cropped at ' + [style, aspect, mode, swim.t, point.x, point.y],
        )
      }
    }
    samples++
  }
  const cruise = new ArchSwim(style)
  for (const goal of ['sea', 'hole']) {
    cruise.toggleCruise()
    let milestone = ''
    for (let i = 0; i < 60 * 30 && !milestone; i++) {
      milestone = cruise.step(1 / 60)
      if (i % (goal === 'sea' ? 3 : 12) === 0) frame(cruise, 0, goal === 'sea')
    }
    assert.equal(milestone, goal)
  }
  const swim = new ArchSwim(style)
  for (let i = 0; i < 60 * 21; i++) {
    if (i === 600) swim.steer(Math.PI / 2, 0)
    if (i === 1000) swim.steer(-Math.PI, 0)
    swim.step(1 / 60, 1)
    if ((i < 130 && i % 8 === 0) || (i >= 980 && i % 5 === 0)) {
      frame(swim, 0)
      frame(swim, 2)
    }
  }
  // A vertical turn just outside the mouth shifts the camera laterally
  // without necessarily changing the distance to the athlete.
  const erratic = new ArchSwim(style),
    rng = randGen(61423)
  for (let i = 0; i < 14400; i++) {
    if (i % 118 === 0) erratic.steer(2 * Math.PI * (rng() - 0.5), 4 * (rng() - 0.5))
    erratic.step(1 / 60, 1)
    if (i % 200 === 0 || (i > 14260 && i % 3 === 0)) frame(erratic, 0)
    if (Math.abs(i - 4906) < 12) frame(erratic, 2)
    if (Math.abs(i - 9484) < 18) frame(erratic, 0)
  }
}
for (const style of ['bi', 'mono'])
  for (const aspect of [0.3, 0.36, 0.46, 0.65, 1.78]) cameraTest(style, aspect)
const state = { credits: 475 }
assert.equal(discoverArch(state), 120)
const saved = JSON.parse(JSON.stringify(state))
assert.equal(discoverArch(saved), 0)
assert.equal(saved.credits, 595)

const rng = randGen(623737)
for (let s = near - 5; s < far + 6; s += 0.57) {
  const swimmer = new ArchSwim()
  swimmer.pos.set(0, -63.9, -s)
  for (let i = 0; i < 750; i++) {
    if (i % 51 === 0) swimmer.steer((rng() - 0.5) * 5, (rng() - 0.5) * 2.6)
    swimmer.step(0.05, 1)
    assert.ok(confine(swimmer.pos.clone()) <= 1.000001)
    assert.ok(swimmer.pos.z >= -52 && swimmer.pos.z <= 3)
    samples++
  }
}
// The shelf leans away above the overhang. A clump can share the
// bounding box of the wall but still hover in front of it. Require a
// real mesh edge to pass through the stone at each colony.
function checkRoots(field: T.InstancedMesh, surface: T.BufferGeometry) {
  const growth = field.geometry
  const transform = new T.Matrix4(), box = new T.Box3()
  const ray = new T.Ray(), tri = new T.Triangle(), hit = V()
  const points = Array.from({ length: growth.attributes.position.count }, () => V())
  const rock = surface.attributes.position, sheets = surface.index!, edges = growth.index!
  function contact() {
    for (let i = 0; i < sheets.count; i += 3) {
      tri.a.fromBufferAttribute(rock, sheets.getX(i))
      tri.b.fromBufferAttribute(rock, sheets.getX(i+1))
      tri.c.fromBufferAttribute(rock, sheets.getX(i+2))
      if (!box.intersectsTriangle(tri)) continue
      for (let j = 0; j < edges.count; j++) {
        const a = points[edges.getX(j)], b = points[edges.getX(j % 3 === 2 ? j-2 : j+1)]
        ray.origin.copy(a)
        ray.direction.subVectors(b, a).normalize()
        if (ray.intersectTriangle(tri.a, tri.b, tri.c, false, hit) &&
            hit.distanceToSquared(a) <= a.distanceToSquared(b)) return true
      }
    }
    return false
  }
  for (let i = 0; i < field.count; i++) {
    field.getMatrixAt(i, transform)
    points.forEach((v,j) => v.fromBufferAttribute(growth.attributes.position,j).applyMatrix4(transform))
    box.setFromPoints(points)
    assert(contact(), field.name + ' detached colony ' + i)
  }
}

// Compare the movement envelope to the actual rendered triangles, including
// both lips of the passage. The openings must also remain unobstructed.
for (const low of [false, true]) {
  const scene = new T.Scene()
  const rimMaterials = new Set<T.ShaderMaterial>()
  const sea = { rimMaterials, reefMaterial() {
    const m = new T.ShaderMaterial({ side: T.DoubleSide })
    rimMaterials.add(m)
    return m
  } }
  const reef = archReef({ scene, sea, low, dive: {site:{id:1}} })
  for (const part of reef.children) {
    assert.ok(new T.Box3().setFromObject(part, true).max.y < -.025, part.name+' crosses the surface')
  }
  const rock = reef.getObjectByName('Arch limestone')
  const saddle = reef.getObjectByName('Saddle')
  const rim = reef.getObjectByName('Refracting rim')
  // The entire face must follow its shallowest corner. Dropping a
  // straddling triangle opens pinholes in the wall at oblique angles.
  assert.equal(rimMaterials.size, 1)
  let triangles = 0
  for (const mesh of [rock, saddle, rim]) {
    const { index, attributes: { position } } = mesh.geometry
    const optical = mesh === rim
    assert.equal(rimMaterials.has(mesh.material), optical)
    assert.equal(mesh.material.fragmentShader.includes('openRay('), optical)
    const y = (k: number) => position.getY(index.getX(k))
    for (let j = 0; j < index.count; j += 3) {
      assert.equal(Math.max(y(j), y(j + 1), y(j + 2)) > -archRimDepth, optical)
      triangles++
    }
  }
  assert.equal(triangles, low ? 22800 + 3328 : 65856 + 10976)
  // Keep the vertical extent of each inner face small. Projecting the
  // same image down tall, thin faces used to leave streaks on the lip.
  const cap = saddle.geometry
  for (let i=0; i<cap.index.count; i+=3) {
    const p = cap.attributes.position
    const ids = [0,1,2].map(j=>cap.index.getX(i+j))
    if (ids.some(j=>p.getZ(j)<-12 || Math.abs(p.getX(j))>11)) continue
    const levels = ids.map(j=>p.getY(j))
    assert(Math.max(...levels)-Math.min(...levels)<(low ? 1.9 : 1.1))
  }
  let growth = 0
  for (const name of ['Saddle shelves','Saddle heads']) {
    const part = reef.getObjectByName(name)
    assert(part.count>0)
    checkRoots(part,cap)
    assert(new T.Box3().setFromObject(part,true).max.y < -archRimDepth)
    growth += part.count * part.geometry.index.count / 3
  }
  assert(growth <= (low ? 4200 : 7200), 'Saddle colony triangle budget')
  assert(rim.geometry.index.count / 3 <= (low ? 2285 : 7397), 'Exceeds previous sky-lookup budget')
  assert(rim.geometry.index.count / 3 < .10 * triangles)
  // Looking down at the saddle from inside the hole, the upper face
  // of the arch used to cut through the rock in the middle of the slot.
  const probe = new T.Raycaster(V(), V(0, -1, 0), 0, 12)
  let overlap = 0
  for (let z = 12; z <= 14; z += .25) for (let x = -2; x <= 2; x += .5) {
    probe.ray.origin.set(x, .01, -z)
    const [cap] = probe.intersectObject(saddle)
    const [wall] = probe.intersectObject(rock)
    assert(cap, 'Open seam in the centre of the saddle')
    if (wall) {
      assert(wall.distance > cap.distance + .25, 'The folded cliff crosses the saddle')
      overlap++
    }
  }
  assert(overlap >= 40)
  // Beyond the outer mouth, the skirt used to wrap around the
  // swimmer and occlude the open water with a dark vertical strip.
  assert(new T.Box3().setFromObject(rock, true).min.z > -far - 23)
  const fan = reef.getObjectByName('Sea fans')
  const colonies = [reef.getObjectByName('Encrusted reef')]
  if (!low) colonies.push(reef.getObjectByName('Small colonies'))
  assert.equal(colonies.reduce((n, m) => n + m.count, 0), low ? 954 : 1758)
  assert(colonies.reduce((n, m) => n + m.count * m.geometry.index.count / 3, 0) < (low ? 20000 : 90000))
  // The attachment lies a short distance along the colony's local Y.
  // Trace this against the indexed mesh to catch mismatched diagonals
  // or an instance floating in front of the cliff.
  const matrix = new T.Matrix4(), origin = V(), axis = V()
  for (const field of colonies) {
    assert(field.geometry.attributes.position.count <= 42)
    for (let i = 0; i < field.count; i += 37) {
      field.getMatrixAt(i, matrix)
      origin.setFromMatrixPosition(matrix)
      axis.setFromMatrixColumn(matrix, 1)
      const scale = axis.length()
      const ray = new T.Raycaster(origin, axis.normalize(), 0, .29 * scale)
      const hit = ray.intersectObject(rock).some(h =>
        h.distance >= .139 * scale && h.distance <= .281 * scale && h.face.normal.dot(axis) > .999)
      assert(hit, 'outcrop detached from the cliff at ' + [low, field.name, i])
    }
  }
  const fringe = reef.getObjectByName('Rim hydroids')
  for (const shape of [...colonies, fringe]) {
    assert.ok(shape.isInstancedMesh && shape.count > 100 && shape.instanceMatrix.array.every(Number.isFinite))
    assert(!shape.material.fragmentShader.includes('openRay('))
    const matrix = new T.Matrix4()
    const point = V()
    for (let i = 0; i < shape.count; i++) {
      shape.getMatrixAt(i, matrix)
      const p = shape.geometry.attributes.position
      for (let j = 0; j < p.count; j++) {
        point.fromBufferAttribute(p, j).applyMatrix4(matrix)
        assert(point.y <= -archRimDepth, 'reef growth needs the surface shader')
        assert.ok(confine(point, 0.22) > 1, 'reef growth inside camera envelope')
      }
      samples++
    }
  }
  for (const shape of [rock, saddle, rim, fan, ...colonies, fringe]) {
    const geometry = shape.geometry
    assert.ok(geometry.attributes.position.array.every(Number.isFinite))
    assert.ok(geometry.attributes.normal.array.every(Number.isFinite))
    const { lightAccess, position } = geometry.attributes
    if (!shape.isInstancedMesh) {
      const v = V()
      for (let i = 0; i < position.count; i++) {
        assert.ok(confine(v.fromBufferAttribute(position, i), 0.22) > 1, 'rock inside camera envelope')
      }
    }
    assert.equal(lightAccess.count, position.count)
    assert.ok(lightAccess.array.every((a) => a > 0 && a <= 1.2))
    if (geometry.index) assert.ok(geometry.index.array.every((i) => i < position.count))
    assert.ok((geometry.index?.count ?? position.count) < 200000)
  }
  const opening = new T.Raycaster(V(0, -63, 0), V(0, 0, -1), 0, 46)
  assert.equal(opening.intersectObject(reef).length, 0)
  const ray = new T.Raycaster()
  for (let s = near; s <= far; s += 2) {
    const { x, y } = section(s),
      p = V(x, y, -s)
    for (let i = 0; i < 16; i++) {
      const dir = V(Math.cos((i * Math.PI) / 8), Math.sin((i * Math.PI) / 8), 0)
      ray.set(p, dir)
      const [hit] = ray.intersectObject(rock)
      assert.ok(hit)
      const edge = p.clone().addScaledVector(dir, 35)
      confine(edge)
      assert.ok(hit.distance - edge.distanceTo(p) > 1.55, 'no fin clearance at ' + s)
      samples++
    }
  }
  // Check the sight lines to the actual rock used for occlusion.
  // Both resolutions must block the centre, corners and edges from
  // above and from an oblique camera approaching the opening.
  const { left, right, top, bottom, z } = rock.userData.rockScreen
  const cliff = [rock, saddle, rim]
  for (const eye of [V(0, .4, 0), V(8,-30,-7), V(-8,-10,-7), V(0, -20, 10)]) {
    for (let x = left; x <= right; x += (right-left)/4) {
      for (let y = bottom; y <= top; y += (top-bottom)/4) {
        const sight = V(x,y,z).sub(eye)
        ray.far = sight.length() - .25
        ray.set(eye, sight.normalize())
        assert(ray.intersectObjects(cliff).length > 0, 'Exposed occluder at ' + [low,x,y,z,eye.toArray()])
      }
    }
  }
  // Dive, rewind and zoom through the detail limits. The waterline
  // view should skip the tiny branches deep inside the opening.
  const reference = rock.clone()
  reference.geometry = rock.geometry.clone()
  delete reference.userData.rockScreen
  const draw = sceneryView(scene)
  const eye = new T.PerspectiveCamera(80, .75, .02, 150)
  function detail(depth: number, zoom = 1) {
    eye.position.set(0,-depth,0)
    eye.lookAt(0,-60,-14)
    eye.zoom = zoom
    eye.updateProjectionMatrix()
    draw(eye)
    return [fringe.count, fan.geometry.drawRange.count, ...colonies.map(m => m.count)]
  }
  const entry = detail(1)
  assert.deepEqual(entry.slice(0,2), [0,0])
  const close = detail(53)
  assert(close.every(n => n > 0))
  assert.deepEqual(detail(1), entry)
  assert(detail(1,2)[1] > 0)
  assert.deepEqual(detail(53), close)

  // Compare with frustum culling alone from the same rotated line.
  // The near view should save a substantial part of the tunnel. The
  // view into the passage must recover every index after each seek.
  reef.add(reference)
  reef.rotation.y = dahabAxis
  const original = sceneryView(reference)
  eye.aspect = 1.4
  eye.zoom = 1
  eye.updateProjectionMatrix()
  for (const depth of [1,62,21,55,1]) {
    eye.position.set(0,-depth,0)
    eye.lookAt(V(0,-64,-14).applyQuaternion(reef.quaternion))
    draw(eye)
    original(eye)
    const count = rock.geometry.drawRange.count
    const baseline = reference.geometry.drawRange.count
    if (depth === 1) assert(count < .66*baseline, 'Hidden passage still drawn')
    if (depth < 30) assert(count < baseline)
    else {
      assert.equal(count, baseline)
      assert.deepEqual(rock.geometry.index.array.subarray(0,count),reference.geometry.index.array.subarray(0,count))
    }
  }
}
console.log(
  'Arch passed · ' +
    samples.toLocaleString() +
    ' steering, cruise and mesh checks · two directions, single reward',
)
