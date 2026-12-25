// bun qa/topsmelt.ts
// The small silver shoals of La Jolla keep company at a true size, swim level
// and without hurry, and make way for the swimmer and every larger animal.
import assert from 'node:assert/strict'
import { InstancedMesh, Matrix4, PerspectiveCamera, Scene, ShaderMaterial, Vector3 } from 'three'
import { Dive } from '../src/engine.ts'
import { publicDemo } from '../src/film.ts'
import { bottom } from '../src/habitat.ts'
import { landmarks } from '../src/landmarks.ts'
import { Sea, V } from '../src/ocean.ts'
import { fishSchool } from '../src/scene.ts'
import { Swim } from '../src/survey.ts'
import { sceneryView } from '../src/visibility.ts'
import { reserves, wildlife } from '../src/wildlife.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const { abs, acos, asin, cos, hypot, max, min, PI, sin, sqrt } = Math
const degrees = 180/PI, matrix = new Matrix4(), inverse = new Matrix4(), point = V()

function world(id: number, target: number, low: boolean, zone?: number) {
  const scene = new Scene(), sea = Object.create(Sea.prototype)
  Object.assign(sea, { u: { t: { value: 0 }, laneA: { value: V() } }, mats: new Map(), update() {},
    reefMaterial: () => new ShaderMaterial(), mat: () => new ShaderMaterial({ uniforms: {}, fragmentShader: '' }) })
  let w: any
  if (zone == null) {
    const log = publicDemo({ code: 'CWT', site: id, target, system: 'AIDA' })
    w = Object.assign(cameraScene(0), { scene, sea, low,
      dive: new Dive({ code: 'CWT', target, site: sites[id], perks: log.kit, breath: log.breath, system: log.system }) })
    landmarks(w)
  } else {
    w = { scene, sea, low, zone, dive: { site: sites[id] }, shadows: Array.from({ length: 4 }, V), animals: [], swim() {},
      swimmer: { pos: V(0,60,0), v: V(), subjects: [0,1,2].map(() => ({ clock: 0, alarm: 0 })) } }
    wildlife(w)
  }
  fishSchool(w)
  const shoal = scene.getObjectByName('School') as InstancedMesh, garibaldi = scene.getObjectByName('Garibaldi') as InstancedMesh
  const swimmer: Vector3 = zone == null ? w.player.root.position : w.swimmer.pos
  swimmer.set(0, 60, 0)
  return {
    w, scene, shoal, garibaldi, swimmer, gait: shoal.geometry.attributes.gait,
    floor: (x: number, z: number): number => zone == null ? w.shoreFloor(x, z) : bottom(x, z, zone),
    // The order of the live scene: large animals first, then the shoal.
    pose(t: number) {
      if (zone == null) w.animalPass(t, 8)
      else {
        for (const subject of w.swimmer.subjects) subject.clock = t
        w.swim(t)
      }
      w.school(t, 8)
    },
  }
}

// One fish: place, heading and lean, read back from what is drawn.
type Fish = { at: Vector3, nose: Vector3, lean: number, length: number }
const read = (shoal: InstancedMesh): Fish[] => Array.from({ length: shoal.instanceMatrix.count }, (_, i) => {
  matrix.fromArray(shoal.instanceMatrix.array, 16*i)
  const nose = V().setFromMatrixColumn(matrix, 0).negate(), length = nose.length()
  // Local +Z is the left side, which drops when the fish leans left.
  return { at: V().setFromMatrixPosition(matrix), nose: nose.normalize(), length,
    lean: asin(max(-1, min(1, -point.setFromMatrixColumn(matrix, 2).normalize().y))) }
})
const angle = (a: Vector3, b: Vector3) => acos(min(1, a.dot(b)))*degrees
const correlation = (pairs: number[][]) => {
  const n = pairs.length, [x, y] = [0, 1].map(k => pairs.reduce((s, p) => s + p[k], 0)/n)
  let xy = 0, xx = 0, yy = 0
  for (const [a, b] of pairs) { xy += (a - x)*(b - y); xx += (a - x)**2; yy += (b - y)**2 }
  return xy/sqrt(xx*yy)
}

// Whatever they meet, they stay level, never flip over and never leap.
function watcher(place: string, turning: number, pull: number) {
  let last: Fish[] = [], before: Fish[] = []
  return (group: Fish[], hz: number) => {
    group.forEach((f, i) => {
      const pitch = asin(abs(f.nose.y))*degrees
      assert(pitch < 36, `${place}: fish ${i} stands on end, ${pitch.toFixed(0)}°`)
      if (last.length) {
        const turn = angle(f.nose, last[i].nose)*hz
        assert(turn < turning, `${place}: fish ${i} spins ${turn.toFixed(0)}°/s`)
      }
      if (before.length) {
        const change = abs(f.at.distanceTo(last[i].at) - last[i].at.distanceTo(before[i].at))*hz*hz
        assert(change < pull, `${place}: fish ${i} leaps, ${change.toFixed(1)} m/s²`)
      }
    })
    before = last
    last = group
  }
}

let samples = 0
for (const [id, target, count, animals, zone] of [
  [31,10,8,'devil ray'], [31,40,8,''], [70,10,17,'harbor seal'], [31,0,8,'',3],
] as const) for (const low of [false, true]) {
  const set = world(id, target, low, zone), { shoal, garibaldi, gait } = set
  const place = `${sites[id].name}${zone == null ? ` ${target} m` : ' photo swim'}`

  // The animal itself: a slender body, in one draw, within the old budget.
  const { position, part, normal } = shoal.geometry.attributes, triangles = shoal.geometry.index!.count/3
  assert.equal(shoal.count, count, place)
  assert(triangles <= (low ? 113 : 209) && triangles*count <= (count === 8 ? 1672 : 3762), `${place}: ${triangles} triangles a fish`)
  const span = [V(9,9,9), V(-9,-9,-9)]
  for (let i = 0; i < position.count; i++) {
    assert(abs(hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < .01, 'a facet without light')
    if (part.getX(i)) continue
    point.fromBufferAttribute(position, i)
    span[0].min(point)
    span[1].max(point)
  }
  const [, height, width] = span[1].clone().sub(span[0]).toArray()
  assert(height > .13 && height < .17 && width > .07 && width < .10, `proportions ${height.toFixed(3)} × ${width.toFixed(3)}`)

  // The quality level changes the model and never the motion.
  if (low) {
    const other = world(id, target, false, zone)
    for (const t of [0, 47.3, 189.8, 262]) {
      set.pose(t)
      other.pose(t)
      assert.deepEqual(shoal.instanceMatrix.array, other.shoal.instanceMatrix.array, `${place}: Low swims another course`)
    }
  }

  // Three minutes in calm water.
  const hz = 30, turning: number[][] = [], strokes: number[][] = []
  let last: Fish[] = [], beat: number[] = [], nearest = Infinity, together = 1
  for (let k = 0; k < (low ? 20 : 180)*hz; k++) {
    set.w.school(k/hz, 8)
    const group = read(shoal), phases = group.map((_, i) => gait.getX(i))
    const mean = group.reduce((sum, f) => sum.add(f.nose), V())
    together = min(together, mean.length()/count)
    group.forEach((f, i) => {
      const { at, nose, length, lean } = f
      assert(length > .15 && length < .2, `${place}: a fish of ${length.toFixed(3)} m`)
      assert(asin(abs(nose.y))*degrees < 17, `${place}: fish ${i} tips ${(asin(nose.y)*degrees).toFixed(0)}° at ${k/hz} s`)
      assert(at.y < -2 && at.y > .9 - set.floor(at.x, at.z), `${place}: fish ${i} left its water at ${at.toArray()}`)
      assert(zone != null || hypot(at.x, at.z + .49) > 1.6, `${place}: fish ${i} on the line`)
      for (let j = 0; j < i; j++) nearest = min(nearest, at.distanceTo(group[j].at)/length)
      for (let j = 0; garibaldi && j < garibaldi.instanceMatrix.count; j++)
        assert(at.distanceTo(point.fromArray(garibaldi.instanceMatrix.array, 16*j + 12)) > .3, `${place}: fish ${i} in a garibaldi`)
      const effort = gait.getY(i)
      assert(effort > .1 && effort < 1.35 && abs(gait.getZ(i)) <= .7, `${place}: gait`)
      if (k) {
        // Body lengths a second. The group presses on and eases, and the fish
        // on the outside of a turn have further to go.
        const before = last[i], step = point.subVectors(at, before.at), speed = step.length()*hz/length
        assert(speed > .2 && speed < 5, `${place}: fish ${i} at ${speed.toFixed(2)} lengths a second`)
        assert(step.normalize().dot(nose) > .9, `${place}: fish ${i} slides sideways`)
        const turn = angle(nose, before.nose)*hz
        assert(turn < 45, `${place}: fish ${i} turns ${turn.toFixed(0)}°/s at ${k/hz} s`)
        turning.push([(before.nose.z*nose.x - before.nose.x*nose.z)*hz, lean])
        const stroke = ((phases[i] - beat[i])/(2*PI) + 1)%1*hz
        assert(stroke > .6 && stroke < 6.5, `${place}: ${stroke.toFixed(1)} strokes a second`)
        strokes.push([speed, stroke])
      }
      samples++
    })
    last = group
    beat = phases
  }
  const sizes = last.map(f => f.length), usual = strokes.map(s => s[0]).sort((a, b) => a - b)[strokes.length >> 1]
  assert(nearest > .55, `${place}: fish ${nearest.toFixed(2)} lengths apart`)
  assert(together > .8, `${place}: the shoal broke up, ${together.toFixed(2)}`)
  if (!low) {
    assert(max(...sizes)/min(...sizes) < 1.22, `${place}: one shoal of mixed ages`)
    assert(usual > 1.5 && usual < 2.3, `${place}: ${usual.toFixed(2)} lengths a second`)
    assert(correlation(turning) > .5, `${place}: they lean out of their turns, ${correlation(turning).toFixed(2)}`)
    assert(correlation(strokes) > .6, `${place}: the tail ignores the speed, ${correlation(strokes).toFixed(2)}`)
  }

  // Five minutes among the larger animals. The shoal opens for them, nobody is
  // touched, and it closes again.
  if (!low) {
    const crowd: any[] = []
    set.scene.traverse(node => {
      if (node !== garibaldi && (node.userData.body || node.userData.girth) && !node.userData.formation) crowd.push(node)
    })
    assert(!animals || crowd.some(node => node.name.includes(animals)), `${place}: no ${animals} came by`)
    let closest = Infinity
    const watch = watcher(place, 360, 10)
    for (let k = 0; k < 300*hz; k++) {
      set.pose(k/hz)
      const group = read(shoal)
      watch(group, hz)
      for (const node of crowd) {
        const { half } = node.userData.body ?? node.userData.girth, flock = node instanceof InstancedMesh
        let shown = true
        for (let n = node; n; n = n.parent) shown &&= n.visible
        if (!shown) continue
        node.updateWorldMatrix(true, false)
        for (let j = 0; j < (flock ? node.instanceMatrix.count : 1); j++) {
          if (flock) node.getMatrixAt(j, matrix)
          else matrix.copy(node.matrixWorld)
          inverse.copy(matrix).invert()
          for (const { at } of group) {
            point.copy(at).applyMatrix4(inverse)
            closest = min(closest, hypot(point.x/half[0], point.y/half[1], point.z/half[2]))
          }
        }
      }
      samples += count
    }
    assert(closest > 1.4, `${place}: a fish at ${closest.toFixed(2)} of an animal's outline`)
  }

  // Seeking gives the same picture, whatever came before.
  set.pose(63.21)
  const saved = [shoal.instanceMatrix.array.slice(), gait.array.slice()]
  set.pose(151)
  set.pose(63.21)
  assert.deepEqual([shoal.instanceMatrix.array, gait.array], saved, `${place}: seek`)

  // Culling packs the visible fish. Each keeps its own size and stroke.
  const camera = new PerspectiveCamera(24, 1, .02, 100), ids = shoal.geometry.attributes.fishId
  camera.position.copy(last[0].at).add(V(.8, .3, .5))
  set.w.school(63.21, 8)
  const middle = V().setFromMatrixPosition(matrix.fromArray(saved[0], 0))
  camera.position.copy(middle).add(V(.45, .2, .35))
  camera.lookAt(middle)
  sceneryView(set.scene)!(camera)
  assert(shoal.count > 0 && shoal.count < count, `${place}: ${shoal.count} fish in a close view`)
  for (let n = 0; n < shoal.count; n++) {
    const i = ids.getX(n)
    assert.deepEqual(shoal.instanceMatrix.array.slice(16*n, 16*n + 16), saved[0].slice(16*i, 16*i + 16))
    assert.deepEqual(gait.array.slice(4*n, 4*n + 4), saved[1].slice(4*i, 4*i + 4), `fish ${i} borrowed another gait`)
  }
}
// A player can steer into any school at full speed, or follow it. The fish give
// way with momentum, keep off the whole body and return to their course.
let passes = 0
for (const zone of [0, 1, 2, 3, 4]) {
  const scene = new Scene(), sea = Object.create(Sea.prototype), site = sites[reserves[zone].site]
  Object.assign(sea, { u: {}, mats: new Map() })
  const w: any = { scene, sea, low: true, zone, dive: { site, target: site.id === 39 ? 10 : undefined },
    swimmer: { pos: V(0, 60, 0), v: V(), forward: V(0, 0, -1) }, school() {} }
  fishSchool(w)
  const { pos, v, forward } = w.swimmer
  for (const name of ['School', 'Garibaldi']) {
    const mesh = scene.getObjectByName(name) as InstancedMesh, where = `${site.name} photo swim ${name}`
    if (!mesh) continue
    for (let pass = 0; pass < 12; pass++) {
      const hz = [60, 24, 120, 60][pass >> 2 & 3], meet = 30 + 17.3*pass, around = 2.399*pass, speed = [.35, .9, 1.62][pass%3]
      pos.set(0, 60, 0)
      v.set(0, 0, 0)
      w.school(meet, 8)
      const settled = read(mesh), centre = settled[(5*pass)%settled.length].at
      forward.set(cos(around), .25*(pass%4 - 1.5), sin(around)).normalize()
      // Start far enough away that nobody has seen the swimmer yet.
      const watch = watcher(where, 620, 24), start = -max(5, 4.5/speed)
      v.copy(forward).multiplyScalar(speed)
      for (let k = 0; k <= -start*hz; k++) {
        const t = start + k/hz
        pos.copy(centre).addScaledVector(v, t)
        w.school(meet + t, 8)
        const group = read(mesh)
        if (k) watch(group, hz)
        for (const { at } of group) assert(at.distanceTo(pos) > .4, `${where}: a fish ${at.distanceTo(pos).toFixed(2)} m from the lens`)
        samples += group.length
      }
      // Eight seconds after the swimmer has gone everyone is back in place.
      for (let t = 1/hz; t < 8; t += 1/hz) {
        pos.y += 6/hz
        w.school(meet + t, 8)
      }
      const back = read(mesh)
      pos.set(0, 60, 0)
      w.school(0, 8)
      w.school(meet + 8 - 1/hz, 8)
      read(mesh).forEach((f, i) => assert(f.at.distanceTo(back[i].at) < .12, `${where}: fish ${i} never came back`))
      passes++
    }
  }
}
// The photo swim of the Shores opens on the leopard shark. The whole shoal is in
// the picture above it, and nothing crosses the outline of the subject.
for (const aspect of [1.78, .46]) for (const swim of [0, 1]) {
  const { w, shoal } = world(31, 0, false, 3), s = new Swim(3, {}, 0), camera = new PerspectiveCamera(61 + max(0, 1 - aspect)*31, aspect, .035, 160)
  const shark = w.animals[0].root, screen = (p: Vector3) => p.project(camera).setZ(0).setX(p.x*aspect)
  s.resize(aspect)
  w.swimmer = s
  for (let frame = 0; frame < 180; frame++) {
    s.tick(1/60, { subject: 0, swim, back: 0, left: 0, right: 0, up: 0, down: 0, lookUp: 0, lookDown: 0, track: true, zoom: 1 })
    w.swim(s.t)
    w.school(s.t, -s.pos.y)
    camera.position.copy(s.pos)
    camera.lookAt(V().copy(s.pos).add(s.forward))
    camera.updateMatrixWorld()
    const far = shark.position.distanceTo(s.pos), metre = 1/(far*Math.tan(camera.fov*PI/360))
    const body = (x: number) => screen(V(x,0,0).applyQuaternion(shark.quaternion).add(shark.position)), snout = body(.62), along = body(-.72).sub(snout)
    let shown = 0
    for (const { at, nose, length } of read(shoal)) for (const end of [.5, .25, 0, -.25, -.5]) {
      const q = screen(V().copy(nose).multiplyScalar(end*length).add(at)), seen = abs(q.x) < aspect && abs(q.y) < 1
      if (!end && seen) shown++
      const beside = q.sub(snout), u = max(0, min(1, beside.dot(along)/along.lengthSq()))
      assert(beside.addScaledVector(along, -u).length() > .13*metre, `a fish crosses the shark ${(frame/60).toFixed(1)} s into the photo swim`)
    }
    assert(shown === 8 || swim && frame > 60, `${shown} of the shoal in the opening picture`)
  }
}
console.log(`PASS · two shoals and the photo swim on both quality levels, ${passes} swims through the fish of five reserves, ${samples} samples`)
