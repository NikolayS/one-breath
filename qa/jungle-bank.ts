import assert from 'node:assert/strict'
// The dry edge of the four open cenotes, checked on its real triangles.
import * as T from 'three'
import { forestBank } from '../src/bank.ts'
import { Dive } from '../src/engine.ts'
import { bankRadius, forestSites, SurfaceSwim } from '../src/drift.ts'
import { landmarks } from '../src/landmarks.ts'
import { cliff, releaseTree } from '../src/scene.ts'
import { restingCroc } from '../src/steve.ts'
import { sites } from '../src/world.ts'
import { V } from '../src/ocean.ts'
import { cameraScene } from './camera-scene.ts'

const [stone, wood, cord, twig, broad, vine, timber, wing] = [0, 1, 2, 3, 6, 8, 10, 11]
const plain = () => new T.MeshBasicMaterial({ side: T.DoubleSide })
const painted = () => new T.ShaderMaterial({ side: T.DoubleSide })

for (const id of forestSites) for (const low of [true, false]) {
  const name = sites[id].name + (low ? ' Low' : ' High')
  const dive = new Dive({ code: 'CWT', site: sites[id], target: 10 })
  const world: any = { scene: new T.Group(), dive, low, sea: { u: {}, mat: painted, reefMaterial: painted } }
  const bank = forestBank(world)
  const again = forestBank({ ...world, scene: new T.Group() })
  const g: T.BufferGeometry = bank.geometry, rim = bankRadius(id)
  const pos = g.attributes.position as T.BufferAttribute, kind = g.attributes.species as T.BufferAttribute
  assert.deepEqual(pos.array, again.geometry.attributes.position.array, name + ' changes between visits')

  // Solid parts stay clear of the swimmer, who stops 1.15 m from the edge,
  // and of the chase camera. The feet of the stairs stand deeper than hands.
  const reach = { [stone]: rim - .07, [timber]: rim - .7, [wood]: rim - .2 }
  for (let i = 0; i < pos.count; i++) {
    const limit = reach[kind.getX(i)]
    if (limit && pos.getY(i) < 1.7 && pos.getY(i) > -.6)
      assert(Math.hypot(pos.getX(i), pos.getZ(i)) > limit, name + ' has something solid in the pool')
  }

  // Keep the rock alone for the rays below. Its normals must point out of the
  // stone. Flipped ones under the overhang showed as sunlit slabs.
  const rock: number[] = [], flat = new T.Triangle(), side = V(), smoothed = V()
  let flipped = 0
  for (let i = 0; i < g.index.count; i += 3) {
    const face = [0, 1, 2].map((k) => g.index.getX(i + k))
    if (kind.getX(face[0]) !== stone) continue
    rock.push(...face)
    flat.setFromAttributeAndIndices(pos, face[0], face[1], face[2]).getNormal(side)
    for (const k of face)
      if (side.dot(smoothed.fromBufferAttribute(g.attributes.normal as T.BufferAttribute, k)) < -.1) flipped++
  }
  assert.equal(flipped, 0, name + ' has rock lit from the inside')
  const shell = new T.BufferGeometry().setAttribute('position', pos).setIndex(rock)
  const face = new T.Mesh(shell, plain())
  const outward = (a: number, y: number, r = rim - 1.15) =>
    new T.Raycaster(V(r * Math.sin(a), y, r * Math.cos(a)), V(Math.sin(a), 0, Math.cos(a)), 0, 12)

  // Hanging roots drape over the stone. None may start halfway up a wall.
  // On level ground the way out is up, so a point counts as buried only when
  // it is under the surface as well as behind it.
  let hanging = 0, buried = 0
  for (let i = 0; i < pos.count; i += 7) {
    const type = kind.getX(i), y = pos.getY(i), r = Math.hypot(pos.getX(i), pos.getZ(i))
    // The first joint is anchored inside the rock and does not sway.
    if ((type !== cord && type !== vine) || !kind.getW(i) || y < .1 || y > 1 || r > rim + .9) continue
    const a = Math.atan2(pos.getX(i), pos.getZ(i))
    const hit = outward(a, y).intersectObject(face, false)[0]
    hanging++
    if (!hit || hit.distance + rim - 1.15 >= r - .045) continue
    const lid = new T.Raycaster(V().fromBufferAttribute(pos, i), V(0, 1, 0), 0, 12).intersectObject(face, false)[0]
    if (lid && lid.distance > .045) buried++
  }
  assert(hanging > (low ? 25 : 70), name + ' has too few roots to check: ' + hanging)
  assert(buried <= hanging * .005, `${name}: ${buried} of ${hanging} root points are inside the rock`)

  // Every leaf grows from a stem. Loose ones once hung over the forest floor.
  const cell = (p: T.Vector3) => [p.x, p.y, p.z].map((x) => Math.round(x * 50)).join()
  const joints = new Set<string>(), joint = V()
  for (let i = 0; i < pos.count; i++) if (kind.getX(i) === cord) {
    joint.fromBufferAttribute(pos, i)
    // Neighbouring cells too, for a joint that lies on a border.
    for (const x of [-.01, .01]) for (const y of [-.01, .01]) for (const z of [-.01, .01]) joints.add(cell(V(x, y, z).add(joint)))
  }
  const uv = g.attributes.uv as T.BufferAttribute
  let leaves = 0
  for (let i = 0; i < pos.count; i++) {
    if (![twig, broad].includes(kind.getX(i)) || uv.getX(i) !== -1 || uv.getY(i) !== 0) continue
    joint.fromBufferAttribute(pos, i + 1)
    if (uv.getX(i + 1)) joint.lerp(V().fromBufferAttribute(pos, i), .5)
    leaves++
    assert(joints.has(cell(joint)), name + ' has a leaf without a stem at ' + joint.toArray().map((x) => x.toFixed(2)))
  }
  assert(leaves > (low ? 1000 : 3000), name + ' has only ' + leaves + ' leaves')

  // The rim of the flooded shaft may not show in front of the undercut.
  cliff(world)
  landmarks(world)
  world.scene.updateMatrixWorld(true)
  const shaft = world.scene.children.filter((o: T.Mesh) => o !== bank && o.isMesh && !(o as T.InstancedMesh).isInstancedMesh)
  let nearest = Infinity
  for (let i = 0; i < 64; i++) for (const y of [.02, .06]) {
    const ray = outward(i * Math.PI / 32, y)
    const dry = ray.intersectObject(face, false)[0]
    assert(dry, `${name} has no bank at the waterline on bearing ${i}`)
    const wet = ray.intersectObjects(shaft, false)[0]
    if (wet) nearest = Math.min(nearest, wet.distance - dry.distance)
  }
  assert(nearest > 0, `${name}: the shaft shows ${-nearest} m in front of the bank`)

  // The reflected outline follows the rock it stands for.
  const outline = bank.material.uniforms.bankLine.value as T.DataTexture
  for (let i = 0; i < 256; i += 5) {
    const a = (i + .5) * Math.PI / 128, r = rim + 1.9
    const from = new T.Raycaster(V(r * Math.sin(a), 9, r * Math.cos(a)), V(0, -1, 0))
    const top = from.intersectObject(face, false)[0]?.point.y
    assert(Math.abs(top - outline.image.data[i * 4] / 255 * 4) < .7, `${name} reflects a ledge that is not there at ${i}`)
  }

  // Patches of 96 triangles are culled on their own. Seen from the pool, most
  // of them should cover a narrow part of the ring.
  const bearing = (i: number) => Math.atan2(pos.getX(g.index.getX(i)), pos.getZ(g.index.getX(i)))
  let narrow = 0, patches = 0
  for (let i = 0; i + 288 <= g.index.count; i += 288) {
    let x = 0, z = 0, spread = 0
    for (let k = 0; k < 288; k++) { x += Math.sin(bearing(i + k)); z += Math.cos(bearing(i + k)) }
    const middle = Math.atan2(x, z)
    for (let k = 0; k < 288; k++) {
      const turn = bearing(i + k) - middle
      spread = Math.max(spread, Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))))
    }
    patches++
    if (spread < .5) narrow++
  }
  assert(narrow > patches * .85, `${name}: ${patches - narrow} of ${patches} patches span the clearing`)

  // Leaving the site releases the outline and the grain with the bank.
  let released = 0
  for (const map of [outline, bank.material.uniforms.lattice.value]) map.addEventListener('dispose', () => released++)
  releaseTree(world.scene)
  assert.equal(released, 2, name + ' keeps a texture of its bank')

  console.log(`${name} · ${g.index.count / 3} triangles · ${hanging} hanging root points · ${leaves} leaves on stems · shaft ${Number.isFinite(nearest) ? nearest.toFixed(2) + ' m behind' : 'below the surface'}`)
}

// The butterfly sits on Steve's snout, not in the air beside it.
for (const low of [true, false]) {
  const scene = new T.Group()
  const hide = new T.ShaderMaterial({ uniforms: {
    base: { value: new T.Color(.5, .5, .5) }, shine: { value: 0 }, glow: { value: 0 }, pattern: { value: 0 },
  } })
  const breathe = restingCroc({ scene, sea: { u: {}, mat: () => hide } })
  breathe(0, 0)
  scene.updateMatrixWorld(true)
  const steve = scene.children[0].children[1]
  const dive = new Dive({ code: 'CWT', site: sites[2], target: 10 })
  const { geometry: { attributes: { position, species } } } = forestBank({ scene: new T.Group(), dive, low, sea: { u: {} } })
  const perch: T.Vector3[] = []
  for (let i = 0; i < position.count; i++)
    if (species.getX(i) === wing && species.getW(i) === 0) perch.push(V().fromBufferAttribute(position, i))
  assert.equal(perch.length, 8)
  assert(perch[0].distanceTo(steve.localToWorld(V(.6, .06, -.015))) < .06, 'The butterfly lost Steve')
  const snout = new T.Raycaster(perch[0].clone().add(V(0, .1, 0)), V(0, -1, 0)).intersectObject(steve, true)[0]
  const lift = perch[0].y - snout.point.y
  assert(lift > -.004 && lift < .022, 'The butterfly rests ' + lift + ' m from the hide')
}

// On the way in the gaze rises from the water to the top of the bank.
for (const id of forestSites) for (const aspect of [390 / 844, 16 / 9]) {
  const w = cameraScene(0)
  const d = w.dive = new Dive({ site: sites[id], code: 'CWT', target: 10 })
  w.camera.aspect = aspect
  w.h = w.host.clientHeight = 844
  w.w = w.host.clientWidth = Math.round(844 * aspect)
  w.time = 0
  const s = d.drift = new SurfaceSwim(d, w)
  const gaze = V()
  const pitch = () => {
    w.render(0)
    return w.camera.getWorldDirection(gaze).y
  }
  for (let i = 0; i < 150; i++) s.step(1 / 60, true, 1.6)
  const start = pitch()
  let last = start, jerk = 0
  for (let i = 0; i < 1100; i++) {
    s.step(1 / 60, true, 1.6)
    w.time = i / 60
    const now = pitch()
    jerk = Math.max(jerk, Math.abs(now - last))
    last = now
  }
  assert(s.atBank)
  assert(start < -.1 && last > -.05 && last < .06, `${sites[id].name} gaze ${start} to ${last}`)
  assert(jerk < .006, `${sites[id].name} gaze jumped by ${jerk}`)
}
console.log('Butterfly, gaze and release checks passed.')
