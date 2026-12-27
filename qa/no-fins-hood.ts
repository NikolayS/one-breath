// The near thumb can cut into the hood for just a few frames as the palms
// stack. Test the moving skin on both sides of the face, including ascent.
import assert from 'node:assert/strict'
import { Box3, Triangle } from 'three'
import { Dive, events } from '../src/engine.ts'
import { fresh, loadout } from '../src/equipment.ts'
import { strokeControl } from '../src/glide.ts'
import { V } from '../src/ocean.ts'
import type { Suit } from '../src/suit.ts'
import { eliteProfile } from '../src/training.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

function sampleThumbs(suit: Suit) {
  const { attributes, index } = suit.mesh.geometry
  const name = (i: number) => suit.list[attributes.joints.getX(i)].name
  const vertices = Array.from({ length: attributes.position.count }, (_, i) => i)
  const thumbs = ['Right', 'Left'].map(side => vertices.filter(i => name(i).startsWith(side + 'HandThumb')))
  const hood: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const face = [index.getX(i), index.getX(i + 1), index.getX(i + 2)]
    if (face.every(j => name(j) === 'Head')) hood.push(...face)
  }
  assert(hood.length && thumbs.every(group => group.length))
  const clearance = .004, xyz = new Float32Array(vertices.length * 3)
  const tri = new Triangle(), bounds = new Box3(), nearby = new Box3(), p = V(), nearest = V()
  const { a, b, c } = tri
  return (t: number) => {
    skin(suit, null, xyz)
    for (const hand of thumbs) {
      bounds.makeEmpty()
      for (const id of hand) bounds.expandByPoint(p.fromArray(xyz, id * 3))
      bounds.expandByScalar(clearance)
      for (let j = 0; j < hood.length; j += 3) {
        a.fromArray(xyz, hood[j] * 3)
        b.fromArray(xyz, hood[j + 1] * 3)
        c.fromArray(xyz, hood[j + 2] * 3)
        nearby.makeEmpty().expandByPoint(a).expandByPoint(b).expandByPoint(c)
        if (!nearby.intersectsBox(bounds)) continue
        for (const id of hand) {
          p.fromArray(xyz, id * 3)
          if (p.distanceToSquared(tri.closestPointToPoint(p, nearest)) < clearance ** 2)
            assert.fail(name(id) + ' too close to hood at ' + t.toFixed(3) + ' s')
        }
      }
    }
  }
}

for (const [code, target] of [['CNF', 20], ['CNF', 40], ['DNF', 100]] as const) {
  const site = sites[code === 'DNF' ? 4 : 0]
  const dive = new Dive({
    code, site, target, mode: 'Training', assist: true, training: eliteProfile(code),
    perks: loadout(fresh(), events[code], site).perks,
  })
  const scene = cameraScene(0, dive.gear)
  scene.dive = dive
  const check = sampleThumbs(scene.player.suit), stroke = strokeControl(dive)
  let outward = 0, back = 0
  dive.start()
  for (let frame = 0; frame < 140 * 90 && !dive.finished; frame++) {
    if (dive.fillDue) dive.chargeFill()
    if (dive.phase === 'plate' && dive.atPlateTime > .22) dive.turn()
    if (dive.phase === 'wall' && dive.t - dive.wallTouch > .22) dive.turn()
    stroke.tick(dive, 1 / 90, true)
    if (dive.phase === 'protocol') break
    // First recoveries on both lengths in the pool, and beside the
    // float on the descent and return in open water.
    const phase = dive.cycle % 1, distance = dive.pool ? dive.d % 50 : dive.d
    if (phase < .51 || phase > .64 || distance < 2 || distance > 5) continue
    scene.time = dive.t + 3.1039
    scene.render(0)
    check(dive.t)
    if (dive.pool ? dive.laps : dive.up) back++
    else outward++
  }
  assert(outward && back, 'Missing recovery samples')
  console.log(code, 'thumb clearance at least 4 mm', { target, outward, back })
}
