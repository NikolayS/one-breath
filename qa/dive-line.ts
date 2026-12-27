// Check the actual flexed mesh, not just the ankle or one tip of the wing.
import assert from 'node:assert/strict'
import { Group, InstancedMesh, CylinderGeometry, Matrix4, MeshBasicMaterial, Mesh } from 'three'
import { cameraScene } from './camera-scene.ts'
import { Dive } from '../src/engine.ts'
import { sites } from '../src/world.ts'
import { V } from '../src/ocean.ts'
import { demo, timeline } from '../src/film.ts'
import { gear } from '../src/equipment.ts'
import { DiveLine } from '../src/dive-line.ts'

const line = new DiveLine(40)
const material = new MeshBasicMaterial()
const mount = new Group()
line.mount(mount, material)
const marks = new InstancedMesh(new CylinderGeometry(), material, 3)
line.tape(marks, [5, 20, 35])
const point = V(), rope = V(), matrix = new Matrix4()
const fim = new Dive({ code: 'FIM', site: sites[2], target: 40 })
Object.assign(fim, { phase: 'down', d: 19.5, drive: 1, plantDepth: 20 - 1.065 })
const catchAt = (cycle: number) => {
  fim.cycle = cycle
  line.update(fim, 0, 0, 0, 0, 0)
  line.draw()
  const grip = line.sample(20, V())
  marks.getMatrixAt(1, matrix)
  assert(point.setFromMatrixPosition(matrix).distanceTo(grip) < .00001)
  const pos = (mount.children[0] as Mesh).geometry.attributes.position
  const first = 20 * 8 * 11
  point.fromBufferAttribute(pos, first).lerp(rope.fromBufferAttribute(pos, first + 5), .5)
  assert(point.distanceTo(grip) < .00001, 'The rendered tube left the hand')
  assert.equal(line.sample(.5, point).z, 0)
  assert.equal(line.sample(39.9, point).x, 0)
  return grip
}
const idle = catchAt(0), right = catchAt(.15), left = catchAt(.65), release = catchAt(.33)
assert(right.x < idle.x - .03 && left.x > idle.x + .03)
assert(right.z > idle.z + .095 && release.z < idle.z - .022)
assert(right.equals(catchAt(.15)), 'Seeking changed the loaded station')
assert(idle.equals(catchAt(.49)), 'Line still under load at the next catch')

// Subtract the moving water and slider at the same time and speed. A
// stronger catch spreads along the span taking the load, which swaps
// ends after the turn. The first hand and second hand approach from
// opposite sides. A glide has no residual pull at the new station.
{
  const rest = new DiveLine(40)
  const d = new Dive({ code: 'FIM', site: sites[2], target: 40 })
  function bend(depth: number, speed: number, up: boolean, cycle = .15, gap = 0) {
    const dir = up ? -1 : 1
    Object.assign(d, { d: depth, phase: up ? 'up' : 'down', plantDepth: depth - dir * .43,
      v: dir * speed, cycle, drive: 1 })
    line.update(d, 0, +up, 0, 0, 0)
    d.drive = 0
    rest.update(d, 0, +up, 0, 0, 0)
    const station = line.station + gap
    return line.sample(station, V()).sub(rest.sample(station, V()))
  }
  const start = bend(8, .6, false), coast = bend(30, 1.42, false)
  const returnPull = bend(30, .6, true)
  assert(start.z > 1.5 * coast.z && -returnPull.z > 1.5 * coast.z)
  assert(start.z > bend(8, 1.48, false).z + .012, 'Speed has no effect on the loaded bend')
  for (const dir of [1, -1]) {
    const depth = dir > 0 ? 8 : 30
    const sample = (gap: number, cycle = .15) => bend(depth, .6, dir < 0, cycle, gap)
    assert(sample(1.6 * dir).length() > 1.3 * sample(-1.6 * dir).length(), 'Identical rope spans')
    // Both hands approach an unloaded line. The bend builds once the
    // fingers close around it, with water and slider drag still present.
    for (const hand of [0, .5]) {
      assert(sample(0, hand + .08).length() < .001, 'The line moved before the catch')
      assert(sample(0, hand + .125).length() > .035, 'No tension through the draw')
    }
    const loaded = sample(0)
    assert(loaded.x < 0 && sample(0, .65).x > 0, 'Same shoulder on consecutive pulls')
    assert(sample(0, .33).z * dir < 0 && sample(0, .49).length() === 0)
    assert(loaded.equals(sample(0)), 'Load depends on seek order')
  }
  console.log('FIM bend (mm) · shallow start, assisted descent, deep return',
    ...[start, coast, returnPull].map(v => (1000 * v.length()).toFixed(1)))
}

// The first ascent catch can bend the striped section but must leave
// the stopper fixed. Its spiral must stay attached on replay seeks too.
const stripe = line.wrap(mount, material, true)
Object.assign(fim, { phase: 'up', d: 39.8, plantDepth: 39.9 })
for (const cycle of [.15, .49, .15]) {
  fim.cycle = cycle
  line.update(fim, 0, 1, 0, 0, 0)
  line.draw()
  const grip = line.sample(39.125, point)
  if (cycle === .15) assert(grip.z < -.055, 'First ascent pull left the spiral rigid')
  for (let i = 0; i < stripe.attributes.position.count; i++) {
    rope.fromBufferAttribute(stripe.attributes.position, i)
    const axis = line.sample(-rope.y, point)
    if (-rope.y >= 39.75) assert.equal(axis.z, 0)
    const offset = rope.distanceTo(axis)
    assert(offset > .0105 && offset < .0108, 'Stripe lifted from the moving line')
  }
}
line.update(new Dive({ code: 'CWT', site: sites[2], target: 40 }), 0, 0, 0, 0, 0)
line.draw()
assert.equal(line.sample(39.125, point).length(), 39.125, 'Previous grip still bending the line')

let gap = Infinity, projected = Infinity, angle = 0, frames = 0
const diver = V(), forward = V(), screen = V(), basis = V()
function check(w: ReturnType<typeof cameraScene>, checkView: boolean) {
  w.render(0)
  frames++
  const { root, mono, suit } = w.player
  const { camera, dive: d, diveLine, lineGroup } = w
  if (d.phase === 'down' && d.freefall === 1 && d.d < d.target - 2.25) {
    const chest = suit.bones.Spine2
    root.localToWorld(diver.copy(chest.pos))
    forward.set(0, 0, 1).applyQuaternion(chest.q).applyQuaternion(root.quaternion).setY(0)
    diveLine.sample(-diver.y, rope).add(lineGroup.position).sub(diver).setY(0)
    angle = Math.max(angle, forward.angleTo(rope) * 180 / Math.PI)
  }
  camera.updateMatrixWorld()
  basis.set(1, 0, 0).applyQuaternion(camera.quaternion)
  for (const piece of mono.flexible) {
    const pos = piece.geometry.attributes.position
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(pos, i).applyMatrix4(mono.object.matrixWorld)
      if (point.y > 0 || point.y < -d.target - 1) continue
      diveLine.sample(-point.y, rope).add(lineGroup.position)
      const separation = point.distanceTo(rope) - .0121
      if (separation < gap) gap = separation
      if (checkView) {
        const x = screen.copy(point).project(camera).x
        rope.addScaledVector(basis, d.up ? .0121 : -.0121).project(camera)
        projected = Math.min(projected, (rope.x - x) * (d.up ? -1 : 1) * w.w / 2)
      }
    }
  }
}

for (const fin of gear.filter(g => g.s === 1)) {
  const variant = Number(fin.id.split('-')[1])
  const w = cameraScene(0, { finVariant: variant, finModel: fin.model })
  w.host.clientWidth = w.w = 390
  w.host.clientHeight = w.h = 844
  w.camera.aspect = w.w / w.h
  w.camera.updateProjectionMatrix()
  const d = w.dive = new Dive({ code: 'CWT', target: 40, site: sites[variant % 2 ? 1 : 2] })
  for (const phase of ['down', 'up']) for (const drive of [0, .5, 1]) {
    Object.assign(d, { d: 21, best: phase === 'up' ? 40 : 21, phase, v: phase === 'up' ? -1 : 1,
      turnAt: 11, drive, freefall: Number(phase === 'down' && drive < 1) })
    for (let i = 0; i < 36; i++) {
      d.cycle = i / 36
      w.time = d.t = 21 + d.cycle * d.e.period + variant
      check(w, true)
    }
  }
  // Keep the clock, depth and speed fixed. Only the position of the
  // flexed wing should move the line on this stroke.
  Object.assign(d, { phase: 'down', drive: 1, v: 1, cycle: 0, turnAt: -100 })
  w.render(0)
  const before = w.diveLine.sample(d.d - 1.4, V())
  d.cycle = .42
  w.render(0)
  assert(before.distanceTo(w.diveLine.sample(d.d - 1.4, point)) > .02, 'Missing fin response ' + fin.id)
  // Follow the regular phone camera through the approach to Dahab's
  // arch and the first high-load kick off the plate. During the actual
  // pivot the athlete changes sides, so check only physical clearance.
  if (variant === 4) for (const target of [55, 60, 80]) {
    const dive = w.dive = new Dive({ code: 'CWT', site: sites[1], target })
    const movie = timeline(demo('CWT', 1, target))
    for (let i = 0; i < movie.finish * 30; i++) {
      const t = i / 30
      movie.sample(dive, t)
      if (dive.d < 34) continue
      w.time = t - movie.start
      check(w, dive.phase === 'down' || (dive.up && t - dive.turnAt > 1.35))
    }
  }
  // A broad trailing edge used to cut through the line 0.27 s into
  // a reversal just short of the plate. Also cover the unweighted turn
  // mid-dive and the hand-supported pivot at the bottom.
  for (const depth of [23, 39.1, 40]) for (const cycle of [.1, .3, .55, .8]) {
    const dive = w.dive = new Dive({ code: 'CWT', site: sites[2], target: 40 })
    Object.assign(dive, { phase: depth === 40 ? 'plate' : 'down', d: depth, best: depth,
      t: 22, v: depth === 40 ? 0 : 1.25, cycle, drive: 1 })
    dive.turn()
    for (let j = 0; j < 30; j++) {
      w.time = dive.t
      check(w, false)
      dive.tick(1 / 30, true)
    }
  }
}
console.log('Line ·', frames, 'frames · chest error', angle.toFixed(1), 'deg · clearance',
  (gap * 1000).toFixed(1), 'mm · phone gap', projected.toFixed(1), 'px')
assert(angle < 4)
assert(gap > .03)
assert(projected > 3)
