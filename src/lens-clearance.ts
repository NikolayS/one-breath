// Keep the outside cameras out of the wildlife. The animals follow the clock and
// never react to a lens, so the lens makes room for them. How far it steps
// aside depends on the present instant alone. Only a line straight through an
// animal needs a memory, to walk round it instead of changing sides at once.
import { InstancedMesh, Matrix4, Vector3, type Object3D } from 'three'
import { clamp, smooth } from './engine.ts'

// Half length, height and width of an animal in its own units, before scale.
// The snout points along +X and `centre` slides the middle along that axis.
// `pace` is the usual speed over ground, in metres a second.
export interface Girth {
  half: [length: number, height: number, width: number]
  pace: number
  centre?: number
  margin?: number
}
// The side on which the lens passes one animal, and where it last was.
interface Way { side: number[], was: number[], met: boolean, walking: boolean, gone: boolean }

// Start moving this many seconds before the animal arrives.
const lead = .9
// Radians round the animal for each half extent that the lens travels.
const swing = 1.1
const matrix = new Matrix4()
const at = [0, 0, 0], go = [0, 0, 0], to = [0, 0, 0], size = [0, 0, 0], across = [0, 0, 0]
const dot = (a: number[], b: number[]) => a[0]*b[0] + a[1]*b[1] + a[2]*b[2]

// Keep the side a unit vector across the line of the lens.
function square(side: number[]) {
  const lean = dot(side, go)
  for (let i = 0; i < 3; i++) side[i] -= lean*go[i]
  const span = Math.sqrt(dot(side, side)) || 1
  for (let i = 0; i < 3; i++) side[i] /= span
}

// Would the animal stand between a lens on this side and the athlete?
function covers(side: number[], wide: number, along: number) {
  let near = 0, view = 0, both = 0
  for (let i = 0; i < 3; i++) {
    const lens = side[i]*wide + along*go[i], sight = at[i] + along*go[i] + to[i] - lens
    near += lens*lens
    view += sight*sight
    both -= lens*sight
  }
  return both > 0 && both < view && near - both*both/view < 1
}

// Move the eye clear of the animal posed in `matrix`. `aim` is what the lens
// looks at. `offset` is the part of its position that is still settling after
// an earlier animal.
function pass(eye: Vector3, aim: Vector3, offset: Vector3, rise: number, wet: number, girth: Girth, way: Way) {
  const { half, pace, centre = 0, margin = .35 } = girth, { side, was } = way
  const m = matrix.elements
  const x = eye.x - m[12] - centre*m[0], y = eye.y - m[13] - centre*m[1], z = eye.z - m[14] - centre*m[2]
  // Measure in half extents, where the padded body is a unit sphere and the
  // lens passes it on a straight line. Shift the whole line sideways. It then
  // rounds the animal on one side, chosen long before the two are close.
  let moved = 0
  for (let i = 0; i < 3; i++) {
    const a = m[i*4], b = m[i*4+1], c = m[i*4+2]
    const scale = Math.sqrt(a*a + b*b + c*c)
    const reach = scale*(scale*half[i] + margin)
    // Undoes the scale of both the axis and the reach on the way back.
    size[i] = reach/(scale*scale)
    at[i] = (x*a + y*b + z*c)/reach
    go[i] = (rise*b - (i ? 0 : pace*scale))/reach
    to[i] = ((aim.x - eye.x)*a + (aim.y - eye.y)*b + (aim.z - eye.z)*c)/reach
    const here = at[i] - (offset.x*a + offset.y*b + offset.z*c)/reach
    moved += (here - was[i])**2
    was[i] = here
  }
  moved = Math.sqrt(moved)
  const rate = Math.sqrt(dot(go, go))
  for (let i = 0; i < 3; i++) go[i] /= rate
  const along = dot(at, go), length = Math.max(2, 1 + lead*rate)
  // Never less than the outline of the sphere, with a gentle start and end.
  const wide = Math.abs(along) < length ? wet*(1 - (along/length)**2)**2 : 0
  for (let i = 0; i < 3; i++) at[i] -= along*go[i]
  const miss = Math.sqrt(dot(at, at)), soft = .6*wide
  const fresh = !way.met || moved > 1
  way.gone &&= !fresh && along > 1
  way.met = miss < wide + soft || wide > 0 && way.walking && !fresh
  if (!way.met) return way.walking = way.gone = false
  if (way.gone) return false
  // Straight at the snout, go over the back.
  if (fresh) for (let i = 0; i < 3; i++) side[i] = miss > .001 ? at[i] : i === 1 ? 1 : 0
  square(side)
  // A jump into the middle of a pass has no side yet. If the near one puts the
  // animal in front of the athlete, go just far enough round to see past it.
  for (let i = 0; fresh && miss < wide && i < 12 && covers(side, wide, along); i++) {
    const turn = .25/Math.sqrt(dot(to, to))
    for (let k = 0; k < 3; k++) side[k] += turn*to[k]
    square(side)
  }
  // Stay on the side where the lens already is. When its line crosses the
  // middle, walk round to the other side instead of cutting over.
  let lag = 0
  if (miss > .001) {
    for (let i = 0; i < 3; i++) across[i] = go[(i+1)%3]*side[(i+2)%3] - go[(i+2)%3]*side[(i+1)%3]
    lag = Math.atan2(dot(at, across), dot(at, side))
    // Outside the body follow every move. Inside it ease into the walk, but
    // not to the far side of an animal that has already gone by.
    const follow = smooth((miss - .6)/.5)*1.1/miss
    const most = fresh ? 0 : moved*Math.max(follow, swing*Math.min(1, .25 + 2*Math.abs(lag))*(1 - smooth(2.5*along)))
    const turn = clamp(lag, -most, most)
    lag -= turn
    const c = Math.cos(turn), s = Math.sin(turn)
    for (let i = 0; i < 3; i++) side[i] = side[i]*c + across[i]*s
  }
  way.walking = lag !== 0
  const reach = miss*Math.cos(lag), blend = Math.max(0, soft - Math.abs(reach - wide))
  const radius = Math.max(reach, wide) + blend*blend/(4*soft)
  // Behind the tail the way back is open. Leave this animal alone and let
  // the detour that remains settle as an offset.
  way.gone = way.walking && along > 1.15
  for (let i = 0; i < 3; i++) {
    const shift = (side[i]*radius - at[i])*size[i]
    eye.x += shift*m[i*4]
    eye.y += shift*m[i*4+1]
    eye.z += shift*m[i*4+2]
    if (!way.gone) continue
    offset.x += shift*m[i*4]
    offset.y += shift*m[i*4+1]
    offset.z += shift*m[i*4+2]
  }
  return way.gone
}

function shown(node: Object3D | null) {
  for (; node; node = node.parent) if (!node.visible) return false
  return true
}

// One lens. Call it once a frame after the animals have been posed. `aim` is
// the athlete in its frame, `rise` its climb in metres a second. Returns how
// far it had to move.
export function lensClearance(scene: Object3D) {
  const animals: { node: Object3D, girth: Girth, ways: Way[] }[] = []
  scene.traverse(node => {
    const girth = node.userData.girth
    if (girth) animals.push({ node, girth, ways: Array.from(
      // The visibility pass lowers `count`. Every pose is complete here.
      { length: node instanceof InstancedMesh ? node.instanceMatrix.count : 1 },
      () => ({ side: [0, 0, 0], was: [0, 0, 0], met: false, walking: false, gone: false })) })
  })
  if (!animals.length) return
  const from = new Vector3(), last = new Vector3(), pull = new Vector3()
  const offset = new Vector3(), speed = new Vector3(), detour = new Vector3()
  let clock = -Infinity
  return (eye: Vector3, aim: Vector3, rise: number, time: number) => {
    const step = Math.abs(time - clock), travel = eye.distanceTo(last)
    clock = time
    last.copy(from.copy(eye))
    // A seek or a cut starts again. Otherwise settle with time and with the
    // travel of the lens, so nothing moves in a paused picture until it does.
    const cut = step > .5 || travel > 1.5, h = 2.2*(step + travel/1.6)
    if (cut) {
      offset.set(0, 0, 0)
      speed.set(0, 0, 0)
    } else {
      const decay = Math.exp(-h)
      pull.copy(speed).add(offset)
      offset.addScaledVector(pull, h).multiplyScalar(decay)
      speed.addScaledVector(pull, -h).multiplyScalar(decay)
    }
    eye.add(offset)
    let settle = false
    const wet = smooth((-.5 - eye.y)/.9)
    for (const { node, girth, ways } of animals) {
      const near = wet && shown(node)
      if (near && !(node instanceof InstancedMesh)) node.updateMatrix()
      for (let i = 0; i < ways.length; i++) {
        if (cut || !near) ways[i].met = false
        if (!near) continue
        if (node instanceof InstancedMesh) node.getMatrixAt(i, matrix)
        else matrix.copy(node.matrix)
        if (pass(eye, aim, offset, rise, wet, girth, ways[i])) settle = true
      }
    }
    // Carry the pace of the walk into the way back.
    pull.copy(detour)
    detour.copy(eye).sub(from)
    if (settle && h) speed.copy(detour).sub(pull).divideScalar(h)
    return detour.length()
  }
}
