// A static apnea is held at the surface. Follow the athlete from the last
// breath to the OK sign and measure the skin against the water, the arms, the
// late contractions and the safety diver beside them.
import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial, Vector3 } from 'three'
import { Athlete, strokePose } from '../src/diver.ts'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { Officials } from '../src/observer.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

const material = new MeshBasicMaterial()
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const target = 180, log = demo('STA', 4, target, {})
let highest = 0, reach = 9, count = 0
for (const mode of ['Training', 'Competition']) {
  const rig: any = cameraScene(0, log.kit)
  const d = rig.dive = new Dive({ site: sites[4], code: 'STA', target, perks: log.kit, mode })
  const crowd = new Group()
  rig.officials = new Officials(crowd, { ...rig.sea, mat: () => material }, d)
  const movie = timeline(log)
  const body = rig.player as Athlete, { root, suit } = body
  const at = (t: number, view = 0) => {
    rig.state.view = view
    movie.sample(d, t)
    rig.time = t - movie.start
    rig.render(0)
    rig.camera.updateMatrixWorld()
    crowd.updateMatrixWorld(true)
    return strokePose(d, 0, rig.time)
  }
  const world = (p: Vector3) => root.localToWorld(p.clone())

  // Rows of skin across the back, picked in the rest pose.
  const { position } = suit.mesh.geometry.attributes
  const patch = (from: number, to: number) => Array.from({ length: position.count }, (_, i) => i)
    .filter(i => position.getY(i) > from && position.getY(i) < to && position.getZ(i) < -.03 && Math.abs(position.getX(i)) < .17)
  const rows = { hips: patch(-.12, .02), shoulders: patch(.36, .47), head: patch(.72, .86) }
  const crest = (list: number[]) => {
    const mesh = skin(suit, list), p = V()
    let y = -9
    for (let i = 0; i < mesh.length; i += 3) y = Math.max(y, p.fromArray(mesh, i).applyMatrix4(root.matrixWorld).y)
    return y
  }
  const mouth = () => body.head.localToWorld(V(0, .03, .11)).y
  const beside = () => rig.officials.team.filter((who: Athlete) => who.root.visible)
    .map((who: Athlete) => ({ who, gap: Math.min(...who.arms.map(a => who.root.localToWorld(a.hi.pos.clone())).flatMap(p =>
      body.arms.map(a => world(a.hi.pos).distanceTo(p)))) })).sort((a, b) => a.gap - b.gap)[0]

  // The hold itself.
  let low = V(99, 99, 99), high = V(-99, -99, -99)
  for (let t = 5; t <= target - 4; t += 2.5) {
    at(t)
    const when = `${mode} at ${t} s`
    for (const [name, list] of Object.entries(rows)) {
      const y = crest(list)
      assert(y > .006 && y < .13, `${when} ${name} ${(y * 100).toFixed(1)} cm above the water`)
      highest = Math.max(highest, y)
    }
    assert(mouth() < -.06, when + ' the mouth is out of the water')
    low.min(root.position)
    high.max(root.position)
    for (const { a, b, c } of body.arms) {
      const bend = b.clone().sub(a).angleTo(c.clone().sub(b)) * 180 / Math.PI
      assert(bend > 8 && bend < 95, `${when} elbow held at ${bend.toFixed(0)}`)
      assert(world(c).y < -.08, when + ' a hand is held up')
      assert(Math.abs(c.x) < .62, when + ' the arms are spread out')
    }
  }
  const moved = high.sub(low)
  assert(Math.max(moved.x, moved.z) > .03 && moved.length() < .3, mode + ' drift ' + moved.length().toFixed(3))

  // The urge to breathe comes late, and comes faster. A seek repeats it.
  const beats: number[] = []
  let before = 0, rising = false
  for (let t = 2; t < target - 3; t += .05) {
    movie.sample(d, t)
    const { contraction } = strokePose(d, 0, t - movie.start)
    if (contraction > before) rising = true
    else if (rising && contraction < before) {
      if (before > .15) beats.push(t)
      rising = false
    }
    before = contraction
  }
  assert(beats[0] > .4 * target, mode + ' first contraction at ' + beats[0])
  assert(beats.length > 8, mode + ' contractions ' + beats.length)
  assert(beats.at(-1)! - beats.at(-2)! < .75 * (beats[1] - beats[0]), mode + ' contractions keep one pace')
  count = beats.length

  // Someone is within an arm's length for the whole hold, in every camera.
  // They only give the athlete room to stand up at the very end.
  for (const view of [0, 1, 2, 3]) for (const t of [4, 20, 90, target - 6, target - 2]) {
    at(t, view)
    const near = beside()
    assert(near, `${mode} view ${view} at ${t} s nobody is there`)
    assert(near.who.suit.uniforms.rescue.value > .5, mode + ' the nearest person is not the safety diver')
    assert(near.gap < (t > target - 3 ? 1.3 : .8) && near.gap > .25, `${mode} view ${view} at ${t} s the safety is ${near.gap.toFixed(2)} m away`)
    reach = Math.min(reach, near.gap)
    if (view !== 2) for (const [name, p] of [['athlete', world(suit.bones.Spine2.pos)], ['safety', near.who.root.localToWorld(near.who.suit.bones.Head.pos.clone())]] as const) {
      const n = p.clone().project(rig.camera)
      assert(n.z < 1 && Math.abs(n.x) < .95 && Math.abs(n.y) < .95, `${mode} view ${view} at ${t} s ${name} out of the picture`)
    }
  }

  // Down to the water and up again without a jump. The face goes in soon
  // after the last breath and comes out as the clock stops.
  let last: Vector3 | null = null, under = NaN, out = NaN
  for (const [from, to] of [[-.5, 6], [target - 4.5, target + 1.5]]) {
    last = null
    for (let t = from; t < to; t += 1 / 30) {
      at(t)
      const hood = body.head.getWorldPosition(V())
      if (last) assert(last.distanceTo(hood) * 30 < 1.35, `${mode} head jumps at ${t.toFixed(2)}`)
      last = hood
      if (t > 0 && t < 6 && Number.isNaN(under) && mouth() < 0) under = t
      if (t > 6 && Number.isNaN(out) && mouth() > 0) out = t
    }
  }
  assert(under > .5 && under < 2.6, mode + ' the face goes under at ' + under)
  assert(Math.abs(out - movie.finish) < .6, mode + ' the face comes out at ' + (out - movie.finish))
  for (const arm of [0, 1]) assert(at(movie.finish + .4) && world(body.arms[arm].c).y > -.6)
}
console.log(`PASS · static float, back up to ${(highest * 100).toFixed(1)} cm out, ${count} contractions, safety from ${reach.toFixed(2)} m`)
