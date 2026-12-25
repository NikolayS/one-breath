// bun qa/market-squid.ts
// The market squid of La Jolla Shores travel fins first on their own jets, at a
// true size, and make room for a swimmer who drifts into their path.
import assert from 'node:assert/strict'
import { InstancedMesh, Matrix4, Scene, Vector3 } from 'three'
import { bottom } from '../src/habitat.ts'
import { marketSquid, squidName } from '../src/market-squid.ts'
import { munkName, munkPass } from '../src/munk-rays.ts'
import { V } from '../src/ocean.ts'
import { withVisitors } from '../src/visibility.ts'

const { abs, acos, asin, cos, hypot, max, min, PI, sin, sqrt } = Math
const degrees = 180/PI, hz = 60, matrix = new Matrix4(), step = V()

function world(target: number, low = false) {
  const scene = new Scene(), swimmer = { pos: V(0,60,0), v: V(), forward: V(1,0,0) }
  const w: any = { scene, low, sea: { u: {} }, dive: { v: 0 } }
  if (target) w.player = { root: { position: V(0,60,0) } }
  else Object.assign(w, { zone: 3, swimmer })
  const squid = marketSquid(w, target), rays = target <= 15 && munkPass({ ...w, swimmer: undefined }, target)
  const pod = scene.getObjectByName(squidName) as InstancedMesh, school = scene.getObjectByName(munkName) as InstancedMesh
  return { w, swimmer, pod, school, gait: pod.geometry.attributes.gait, mood: pod.geometry.attributes.mood,
    pose(t: number) { squid(t); if (rays) rays(t) } }
}
type Squid = { at: Vector3, tip: Vector3, length: number }
const read = (mesh: InstancedMesh): Squid[] => Array.from({ length: mesh.instanceMatrix.count }, (_, i) => {
  matrix.fromArray(mesh.instanceMatrix.array, 16*i)
  const tip = V().setFromMatrixColumn(matrix, 0).negate(), length = tip.length()
  return { at: V().setFromMatrixPosition(matrix), tip: tip.normalize(), length }
})
const angle = (a: Vector3, b: Vector3) => acos(min(1, a.dot(b)))*degrees
function correlation(pairs: number[][]) {
  const n = pairs.length, mean = [0, 1].map(k => pairs.reduce((sum, p) => sum + p[k], 0)/n)
  let both = 0, a = 0, b = 0
  for (const [x, y] of pairs) {
    both += (x - mean[0])*(y - mean[1])
    a += (x - mean[0])**2
    b += (y - mean[1])**2
  }
  return both/sqrt(a*b)
}

// The opening of a line dive draws them once with everything else, so that no
// shader is left to build when the pod or the rays arrive.
for (const target of [10, 15, 41]) {
  const { w, pod, school } = world(target)
  let drawn = 0
  withVisitors(w.scene, () => drawn = +pod.visible + (school ? +school.visible : 1))
  assert.equal(drawn, 2, 'left out of the opening warm-up')
  assert(!pod.visible && !school?.visible)
}

// Proportions of Doryteuthis opalescens. The mantle is about two thirds of the
// animal with its arms, the fins a little under half of the mantle.
for (const low of [false, true]) {
  const { pod } = world(0, low), { position, normal, part } = pod.geometry.attributes, triangles = pod.geometry.index!.count/3
  assert(pod.isInstancedMesh && !Array.isArray(pod.material), 'one draw for the pod')
  assert(triangles <= (low ? 210 : 485) && triangles*pod.count <= 2512, `${triangles} triangles each`)
  const reach = (kind: number, axis: 'getX' | 'getZ') => {
    let from = Infinity, to = -Infinity
    for (let i = 0; i < position.count; i++) if (part.getX(i) === kind) {
      from = min(from, position[axis](i))
      to = max(to, position[axis](i))
    }
    return to - from
  }
  for (let i = 0; i < position.count; i++) {
    assert(abs(hypot(normal.getX(i), normal.getY(i), normal.getZ(i)) - 1) < .01, 'a facet without light')
    if (!part.getX(i)) assert(normal.getY(i)*position.getY(i) + normal.getZ(i)*position.getZ(i) > 0, 'the mantle is lit from inside')
  }
  const mantle = reach(0, 'getX')
  assert(mantle > .62 && mantle < .68, `mantle ${mantle.toFixed(2)} of the length`)
  assert(reach(0, 'getZ')/mantle > .17 && reach(0, 'getZ')/mantle < .23, 'girth')
  assert(reach(3, 'getX')/mantle > .40 && reach(3, 'getX')/mantle < .50, 'fin length')
  assert(reach(3, 'getZ')/mantle > .42 && reach(3, 'getZ')/mantle < .60, 'fin width')
}

// A passage with nobody in the way: the photo swim, two shallow lines and a deep one.
let samples = 0
for (const target of [0, 10, 15, 40]) {
  const set = world(target), { pod, school, gait, mood } = set, place = target ? `${target} m line` : 'photo swim'
  const speeds: number[] = [], stroke: number[][] = [], fold: number[][] = []
  let last: Squid[] | undefined, pace: number[] = [], girth: number[] = [], view: number[] = [], seen = 0, met = Infinity
  for (let k = 0; k < 149*hz; k++) {
    set.pose(k/hz)
    if (!pod.visible) {
      if (last) assert(view.every(v => v < .02), `${place}: the pod vanished in sight`)
      last = undefined
      pace = []
      continue
    }
    seen++
    const now = read(pod)
    now.forEach(({ at, tip, length }, i) => {
      // Adults measure 13 to 19 cm along the mantle.
      assert(.66*length > .13 && .66*length < .19, `${place}: a mantle of ${(66*length).toFixed(1)} cm`)
      const trim = asin(tip.y)*degrees
      assert(trim > -2 && trim < 18, `${place}: fins held at ${trim.toFixed(0)}°`)
      assert(at.y < -3.4 && (target ? at.y > -4.5 : at.y + bottom(at.x, at.z, 3) > 1.1), `${place}: squid ${i} at ${at.y.toFixed(2)} m`)
      // Clear of the rope and the athlete, and of the side where the safety works.
      if (target) assert(hypot(at.x, at.z + .49) > 1.2 && !(at.x < -.3 && at.z < 1.2), `${place}: squid ${i} among the divers at ${at.toArray()}`)
      for (let j = 0; j < i; j++) assert(at.distanceTo(now[j].at) > 1.4*length, `${place}: squid ${i} and ${j} touch`)
      if (!last) assert(mood.getY(i) < .02, `${place}: the pod appears out of nowhere`)
      else {
        const speed = step.subVectors(at, last[i].at).length()*hz, turn = angle(tip, last[i].tip)*hz
        assert(speed > .1 && speed < 1, `${place}: ${speed.toFixed(2)} m/s`)
        assert(turn < 45, `${place}: squid ${i} turns ${turn.toFixed(0)}°/s`)
        // Between jets they sink a little. Over ground the fins always lead.
        assert((step.x*tip.x + step.z*tip.z)/(hypot(step.x, step.z)*hypot(tip.x, tip.z)) > .95, `${place}: squid ${i} slides`)
        assert(abs(mood.getY(i) - view[i]) < .06, `${place}: squid ${i} flickers`)
        if (pace[i] != null) {
          stroke.push([(girth[i] - gait.getX(i))*hz, (speed - pace[i])*hz])
          fold.push([gait.getZ(i), (speed - pace[i])*hz])
        }
        pace[i] = speed
        speeds.push(speed)
      }
      girth[i] = gait.getX(i)
      view[i] = mood.getY(i)
      if (school?.visible) for (const ray of read(school)) met = min(met, at.distanceTo(ray.at))
      samples++
    })
    last = now
  }
  const usual = speeds.sort((a, b) => a - b)[speeds.length >> 1]
  assert(seen/hz > 30 && seen/hz < 42, `${place}: in sight for ${(seen/hz).toFixed(0)} s`)
  assert(usual > .45 && usual < .6, `${place}: ${usual.toFixed(2)} m/s`)
  assert(correlation(stroke) > .85, `${place}: they surge without a squeeze, ${correlation(stroke).toFixed(2)}`)
  assert(correlation(fold) < -.5, `${place}: the fins stay out in a jet, ${correlation(fold).toFixed(2)}`)
  assert(met > 5, `${place}: ${met.toFixed(1)} m from the rays`)
  if (!target) continue
  // A replay may jump anywhere and must find the same squid.
  const base = target === 15 ? 105 : 93, shots = [base - 11, base, base + 7.3]
  const first = shots.map(t => { set.pose(t); return pod.instanceMatrix.array.slice() })
  for (const i of [2, 0, 1]) {
    set.pose(5)
    assert(!pod.visible, `${place}: squid at 5 s`)
    set.pose(shots[i])
    assert.deepEqual(pod.instanceMatrix.array, first[i], `${place}: another pose after a seek`)
  }
  const other = world(target, true)
  other.pose(shots[1])
  assert.deepEqual(other.pod.instanceMatrix.array, first[1], `${place}: Low swims another course`)
}

// Someone who floats in their path, and thirty-six swims straight through.
let meetings = 0
for (let pass = 0; pass < 42; pass++) {
  const { swimmer, pod, mood, pose } = world(0, pass%2 === 1), waits = pass >= 36, meet = 36 + pass%36*.55
  const around = pass*2.399, speed = waits ? 0 : [.4, .9, 1.6][pass%3]
  pose(meet)
  const goal = read(pod)[pass%5].at
  swimmer.forward.set(cos(around), .25*(pass%4 - 1.5), sin(around)).normalize()
  swimmer.v.copy(swimmer.forward).multiplyScalar(speed)
  let last: Squid[] | undefined, flushed = 0, alone = 0, nearest = Infinity
  for (let k = -5*hz; k < 9*hz; k++) {
    swimmer.pos.copy(goal).addScaledVector(swimmer.v, k/hz)
    pose(meet + k/hz)
    if (!pod.visible) break
    const now = read(pod), at = `swim ${pass} at ${(k/hz).toFixed(2)} s`
    now.forEach((squid, i) => {
      const room = squid.at.distanceTo(swimmer.pos)
      assert(room > .6, `${at}: squid ${i} is ${room.toFixed(2)} m from the lens`)
      if (room < 3.5) alone = k
      nearest = min(nearest, room)
      if (last) {
        const turn = angle(squid.tip, last[i].tip)*hz, rush = squid.at.distanceTo(last[i].at)*hz
        assert(turn < 420 && rush < 2.6, `${at}: squid ${i} turns ${turn.toFixed(0)}°/s at ${rush.toFixed(1)} m/s`)
      }
      samples++
    })
    const colour = max(...now.map((_, i) => mood.getX(i)))
    flushed = max(flushed, colour)
    // They pale again within seconds of being left alone.
    if (k - alone > 5*hz) assert(colour < .3, `${at}: still flushed, ${colour.toFixed(2)}`)
    last = now
  }
  // A swimmer who hurries past at arm's length turns them dark. One who
  // floats does not.
  const rushed = speed > .5 && nearest < 1.2
  if (rushed) assert(flushed > .6, `swim ${pass}: ${nearest.toFixed(2)} m away and nobody flushed, ${flushed.toFixed(2)}`)
  if (waits) assert(flushed < .4, `swim ${pass}: they flush at someone who floats, ${flushed.toFixed(2)}`)
  if (rushed) meetings++
}
assert(meetings > 15, `only ${meetings} close meetings`)
console.log(`PASS · market squid in the photo swim and on three lines, 42 meetings with a swimmer, ${samples} samples`)
