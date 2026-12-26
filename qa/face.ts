import assert from 'node:assert/strict'
import { DoubleSide, Group, Mesh, MeshBasicMaterial, Raycaster } from 'three'
import { EYE, globe, kinds, LASH, opening, SKIN, throatLine, TOOTH } from '../src/face.ts'
import { V } from '../src/ocean.ts'
import { Suit } from '../src/suit.ts'
import { skin } from './skin.ts'

// Both divers in the bind pose, straight from the game's own mesh.
const sea: any = { u: {}, mat: () => ({}) }
const player = new Suit(new Group(), sea, {}, false), safety = new Suit(new Group(), sea, {}, true)
const geo = player.mesh.geometry, { position, trait, detail, horizonA } = geo.attributes
const P = position.array, index = geo.index!.array, count = position.count
const kind = (v: number) => Math.round(trait.getZ(v) * kinds)
const height = (v: number) => P[3 * v + 1]

// The face trades hidden geometry for visible geometry. The whole diver
// stays below the 27,380 triangles and 13,692 vertices it had before. The points that
// round the hands from close by are counted in hand-outline.ts. Low does without them.
const plain = new Suit(new Group(), { ...sea, u: { closeUp: { value: 0 } } }, {}, false).mesh.geometry.index!.array
const triangles = plain.length / 3, used = new Set(plain).size
assert(triangles <= 27380, triangles + ' triangles')
assert(used <= 13692, used + ' vertices')
for (const [name, { array }] of Object.entries(geo.attributes))
  for (const v of array) assert(Number.isFinite(v), name + ' is not finite')
for (const v of index) assert(v < count)

// A fragment reads its kind from the varying, so a triangle has only one.
// Lashes blend over all the rest and come last.
let lashes = 0
const loose = new Set<number>()
for (let i = 0; i < index.length; i += 3) {
  const k = kind(index[i])
  assert(k === kind(index[i + 1]) && k === kind(index[i + 2]), 'Triangle of two kinds')
  if (k === LASH) lashes++
  else assert(!lashes, 'Something is drawn after the lashes')
}
assert(lashes > 200)
for (let v = 0; v < count; v++) {
  if (kind(v) !== SKIN && kind(v) !== EYE) continue
  assert(Math.abs(P[3 * v]) < .09 && P[3 * v + 2] > .05, 'Stray vertex on the face')
  if (horizonA.getX(v) + horizonA.getY(v) === 0) loose.add(v)
}
assert.equal(loose.size, 0, 'Skin without baked shadows')

// Look straight at the head through a fine grid. Nothing may gape
// between the lids, at the corners of the mouth or along the hood.
const both = new MeshBasicMaterial({ side: DoubleSide })
const ray = new Raycaster()
// Only the triangles that reach into the view can be hit by its rays.
const probe = (at: Float32Array | ArrayLike<number>, wide = .066, low = .628, high = .79) => {
  const g = geo.clone(), near: number[] = []
  g.setAttribute('position', position.clone())
  ;(g.attributes.position.array as Float32Array).set(at)
  for (let i = 0; i < index.length; i += 3) {
    const t = [index[i], index[i + 1], index[i + 2]], x = t.map(v => at[3 * v]), y = t.map(v => at[3 * v + 1])
    if (Math.min(...x) < wide && Math.max(...x) > -wide && Math.min(...y) < high && Math.max(...y) > low) near.push(...t)
  }
  g.setIndex(near)
  const target = new Mesh(g, both)
  return (x: number, y: number) => {
    ray.set(V(x, y, .4), V(0, 0, -1))
    const hit = ray.intersectObject(target, false)[0]
    return hit && { z: hit.point.z, kind: kind(hit.face!.a), depth: .4 - hit.distance }
  }
}
const rest = probe(P)
let seen = 0
const found = [0, 0, 0, 0, 0]
for (let y = opening.at - .075; y < opening.at + .075; y += .0031) for (let x = -.063; x < .064; x += .0031) {
  const around = Math.hypot(x / opening.x, (y - opening.at) / opening.y)
  if (around > 1.14) continue
  const hit = rest(x, y)
  assert(hit && hit.z > .07, 'Hole in the head at ' + [x, y])
  if (around < .93) assert(hit.kind !== 0, 'Hood over the face at ' + [x, y])
  if (around > 1.09) assert(hit.kind === 0, 'Skin over the hood at ' + [x, y])
  found[hit.kind]++
  seen++
}
assert(found[SKIN] > .8 * found.reduce((a, b) => a + b, 0) - found[0])

// The lids turn about the centre of the eye. Shut them the way the
// vertex shader does and look for the eye between them.
const blink = (shut: number) => {
  const out = Float32Array.from(P)
  for (let v = 0; v < count; v++) {
    const a = trait.getX(v) * shut
    if (!a) continue
    const c = Math.cos(a), s = Math.sin(a), y = P[3 * v + 1] - globe.y, z = P[3 * v + 2] - globe.z
    out[3 * v + 1] = globe.y + y * c - z * s
    out[3 * v + 2] = globe.z + z * c + y * s
  }
  return out
}
const looks: number[] = []
for (const shut of [0, .5, 1]) {
  const look = probe(blink(shut), .044, .73, .745)
  let eye = 0
  for (const side of [-1, 1]) for (let x = .0175; x < .0425; x += .0007) for (let y = .7305; y < .7445; y += .0004)
    if (look(side * x, y)?.kind === EYE) eye++
  looks.push(eye)
}
assert(looks[0] > 700, 'The eyes are not open')
assert(looks[1] < .75 * looks[0] && looks[1] > .1 * looks[0], 'A half blink is not half way')
assert.equal(looks[2], 0, 'The eye shows between closed lids: ' + looks)

// The jaw takes the lower lip and the lower teeth, never the upper ones.
const teeth = { up: 0, down: 0 }
for (let v = 0; v < count; v++) {
  const w = trait.getY(v), y = height(v)
  assert(w >= 0 && w <= 1)
  if (kind(v) === TOOTH) {
    assert.equal(w, y > .6642 ? 0 : 1)
    teeth[y > .6642 ? 'up' : 'down']++
  } else if (y > .70 || kind(v) === EYE || kind(v) === LASH) assert(w < .02, 'The jaw moves the upper face')
}
assert(teeth.up && teeth.down)
player.uniforms.mouth.value = 1
const parted = skin(player)
player.uniforms.mouth.value = 0
const calm = skin(player)
const speaking = probe(parted), silent = probe(calm)
for (const x of [-.012, 0, .012]) {
  const open = [.655, .66, .664].map(y => speaking(x, y)!), shut = silent(x, .6675)!
  assert(shut.kind === SKIN, 'Lips do not meet')
  assert(open.some(h => h.z < .160), 'The mouth does not open at ' + x)
}

// The safety diver shares every buffer. Their features live in the
// corrective above the neck and stay clear of the eyes and the mask.
for (const [name, a] of Object.entries(geo.attributes)) if (name !== 'normal')
  assert.equal(a.array, safety.mesh.geometry.attributes[name].array, name + ' is not shared')
const { correction, normalFix } = geo.attributes
let most = 0
for (let v = 0; v < count; v++) {
  if (height(v) < throatLine) continue
  const move = Math.hypot(correction.getX(v), correction.getY(v), correction.getZ(v))
  most = Math.max(most, move)
  if (height(v) > .7301 || height(v) < throatLine + .0005) assert(move < 1e-4, 'Features outside the lower face')
  assert(Math.hypot(normalFix.getX(v), normalFix.getY(v), normalFix.getZ(v)) < .7)
}
assert(most > .003 && most < .006, 'Safety features ' + most)
const a = skin(player), b = skin(safety)
let jaw = 0
for (let v = 0; v < count; v++) {
  const d = Math.hypot(a[3 * v] - b[3 * v], a[3 * v + 1] - b[3 * v + 1], a[3 * v + 2] - b[3 * v + 2])
  if (height(v) < throatLine) assert(d < 1e-6, 'The bodies differ')
  jaw = Math.max(jaw, d)
}
assert(Math.abs(jaw - most) < 1e-5)

// Occlusion is baked darker in the corner of the eye than on the cheek.
let nook = 0, cheek = 0, n = 0, m = 0
for (let v = 0; v < count; v++) if (kind(v) === SKIN) {
  const x = Math.abs(P[3 * v]), y = height(v)
  if (Math.hypot(x - .0165, y - .735) < .003) nook += detail.getX(v), n++
  if (Math.hypot(x - .042, y - .704) < .006) cheek += detail.getX(v), m++
}
assert(n && m && nook / n < .8 * cheek / m, 'No depth beside the nose')
console.log('Face', { triangles, vertices: count, rays: seen, found, eyeRays: looks, 'safety mm': +(1000 * most).toFixed(2) })
