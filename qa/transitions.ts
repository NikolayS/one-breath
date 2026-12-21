// Sample the same skinned surface as the vertex shader under a variety of
// manual, automatic and repeated equalizations, glides and turn timings.
// bun qa/transitions.ts 12 1 checks every vertex of 12 entries per event.
import { Mesh, Group, Vector3, MeshBasicMaterial } from 'three'
import { strict as assert } from 'node:assert'
import { Dive, events } from '../src/engine.ts'
import { Athlete, strokePose } from '../src/diver.ts'
import { sites } from '../src/world.ts'
import { gear, loadout, fresh, buy } from '../src/equipment.ts'
import { skin } from './skin.ts'
import { randGen } from '../src/ocean.ts'

const count = +process.argv[2] || 2
const stride = +process.argv[3] || 21
const mat = new MeshBasicMaterial()
const seed = randGen(9981)
let results = [],
  frames = 0
const hz = 60
for (const code of ['CWTB', 'CWT', 'CNF', 'FIM', 'VWT', 'SKA', 'NLT']) {
  let worst = 0,
    angle = 0,
    stamp = '',
    atJoint = ''
  let scene = new Group()
  for (let n = 0; n < count; n++) {
    const state = fresh()
    state.credits = 100000
    for (let slot = 0; slot < 12; slot++) {
      const items = gear.filter((g) => g.s === slot)
      buy(state, items[(n * 3 + slot) % items.length].id)
    }
    const perks = loadout(state, events[code], sites[n % 3]).perks
    const actor = new Athlete(scene, { mat: () => mat }, perks)
    const d = new Dive({ code, target: 23 + 2 * n, site: sites[n % 3], assist: n % 4 === 0, perks })
    const bones = actor.suit.list,
      prev = bones.map((b) => b.q.clone())
    const pos = actor.suit.mesh.geometry.attributes.position
    const ids = Array.from({ length: pos.count }, (_, i) => i).filter((i) => i % stride === 0)
    const tmp = new Float32Array(ids.length * 3)
    let last = null
    let nextEq = 0.36 + seed() * 1.8,
      nextPress = 1,
      held = true,
      plate = 0,
      turned = false,
      voice = 0
    d.start()
    for (let i = 0; i < hz * 255; i++) {
      if (d.elapsed > nextPress) {
        held = d.up || d.d < 14 || d.v < 0.4 || seed() > 0.68
        nextPress = d.elapsed + 0.25 + 1.6 * seed()
      }
      if (d.fillDue) d.chargeFill()
      if (d.phase === 'down' && (d.t >= nextEq || d.ears > 0.88)) {
        d.equalize()
        nextEq = d.t + 0.41 + seed() * (n % 3 === 1 ? 0.31 : 4.36)
      }
      if (d.phase === 'plate') plate += 1 / hz
      if ((n % 4 === 3 && d.d >= 13.6) || plate > 0.07 + (n % 3) * 0.6) {
        if (!turned) {
          d.turn()
          turned = true
        }
      }
      if (d.phase === 'protocol' && d.deadline <= 14.9 - (n % 4) * 0.32 * d.protocol) d.signal(d.protocol)
      if (d.finished) {
        voice += 1 / hz
        d.presentation = voice
        if (voice > 3.3) break
      } else d.tick(1 / hz, held)
      const pose = strokePose(d, d.cycle, i / hz)
      if (pose.style === 'pull') {
        const point = new Vector3(0, 0, 0.446 - 0.026 * Math.sin((i / hz) * 0.64))
        pose.rope = {
          point,
          lead: point.clone().setY(1.16),
          axis: new Vector3(0, 1, 0),
          offset: 0.84 + (d.up ? -1 : 1) * ((d.plantDepth ?? d.d) - d.d),
          grip: 1,
        }
      }
      actor.animate(pose)
      skin(actor.suit, ids, tmp)
      if (last) {
        for (let j = 0; j < bones.length; j++) {
          const delta = (prev[j].angleTo(bones[j].q) * 180) / Math.PI
          if (delta > angle) {
            angle = delta
            atJoint = [bones[j].name, n, d.t.toFixed(2), d.phase].join('/')
          }
        }
        for (let j = 0; j < tmp.length; j += 3) {
          const dx = tmp[j] - last[j],
            dy = tmp[j + 1] - last[j + 1],
            dz = tmp[j + 2] - last[j + 2]
          const sq = dx * dx + dy * dy + dz * dz
          if (sq > worst) {
            worst = sq
            stamp = [ids[j / 3], n, d.t.toFixed(2), d.phase, d.cycle.toFixed(2), pose.eq.toFixed(2)].join('/')
          }
        }
      } else last = tmp.slice()
      for (let j = 0; j < bones.length; j++) prev[j].copy(bones[j].q)
      last.set(tmp)
      frames++
    }
    assert.equal(
      d.protocol,
      3,
      code + ' at ' + d.target + ' m, ' + d.phase + ' after ' + d.t.toFixed(1) + ' s',
    )
    assert.equal(actor.facegear.visible, false)
    assert(tmp.every(Number.isFinite))
    scene.traverse((obj) => obj instanceof Mesh && obj.geometry.dispose())
    scene.clear()
  }
  const summary = {
    code,
    frames,
    velocity: Number((hz * Math.sqrt(worst)).toFixed(2)),
    stamp,
    angle: Number(angle.toFixed(1)),
    atJoint,
  }
  console.log(JSON.stringify(summary))
  results.push(summary)
}
assert(
  results.every((x) => x.angle < 65 && x.velocity < 12),
  'Check for a wrist flip or an abrupt pose transition',
)
