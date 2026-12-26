// bun qa/grip-skin.ts
// The skin of a hand moves with the grip. The game's own shaders draw one finger
// straight and bent: folds over its knuckle lie loose, then pull flat, and the
// knuckle at its base rises. From far away none of it is worked out.
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Quaternion, Scene, type ShaderMaterial, Texture, TextureLoader } from 'three'
import { Sea, V } from '../src/ocean.ts'
import { Suit } from '../src/suit.ts'
import { sites } from '../src/world.ts'
import { shader } from './shader.ts'

TextureLoader.prototype.load = () => new Texture()
const sea = new Sea(new Scene(), sites[30]), camera = new PerspectiveCamera()
const suit = new Suit(new Group(), sea, {}, false), { vertexShader, fragmentShader } = suit.mesh.material as ShaderMaterial
const vertex = shader(vertexShader), fragment = shader(fragmentShader), attributes = suit.mesh.geometry.attributes, index = suit.mesh.geometry.index!.array
const unit = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]]
const read = (name: string, i: number) => { const a = attributes[name]; return Array.from({ length: a.itemSize }, (_, k) => a.getComponent(i, k)) }

// Close the finger about the axis across the palm, half at the knuckle.
const digit = ['LeftHandIndex1', 'LeftHandIndex2', 'LeftHandIndex3'].map(name => suit.bones[name])
const back = V(.749, .663, -.007), across = V().crossVectors(digit[0].unit, back).normalize()
function pose(angle: number) {
  for (const bone of suit.list) bone.set(bone.start, new Quaternion())
  let parent = suit.bones.LeftHand
  digit.forEach((bone, k) => {
    bone.child(parent, new Quaternion().setFromAxisAngle(across, -angle * Math.min(2, k + 1)))
    parent = bone
  })
  suit.upload()
}
const pack = (all: Float32Array) => Array.from({ length: all.length / 4 }, (_, i) => Array.from(all.slice(4 * i, 4 * i + 4)))
const uniforms = { ...suit.uniforms, torsoQ: { value: [0, 0, 0, 1] }, headQ: { value: [0, 0, 0, 1] } }
const varyings = (i: number) => vertex({ ...uniforms, realQ: { value: pack(suit.real) }, dualQ: { value: pack(suit.dual) } }, {
  ...Object.fromEntries(Object.keys(attributes).map(name => [name, read(name, i)])), modelMatrix: unit, viewMatrix: unit, projectionMatrix: unit, cameraPosition: [0, 0, 1],
}).vertex()

// Triangles on the back of the finger within 7 mm of the middle knuckle.
const p = V(), joint = digit[1].start
const own = (i: number) => /LeftHand(Index[12])/.test(suit.list[attributes.joints.getX(i)].name)
const faces = Array.from({ length: index.length / 3 }, (_, i) => [index[3 * i], index[3 * i + 1], index[3 * i + 2]]).filter(f => f.every(own) && f.every(i =>
  p.fromBufferAttribute(attributes.position, i).sub(joint).dot(back) > .001 && Math.abs(p.dot(digit[1].unit)) < .009))
assert(faces.length > 5, 'No skin found over the knuckle')

const side = (axis: number, pixel: number) => (v: number | number[]) => Array.isArray(v) ? v.map((_, k) => k === axis ? pixel : 0) : 0
function skin(angle: number, pixel: number) {
  pose(angle)
  const luma: number[] = []
  for (const face of faces) {
    const [a, b, c] = face.map(varyings)
    for (let i = 1; i < 6; i++) for (let j = 1; i + j < 7; j++) {
      const w = [i / 7, j / 7, 1 - (i + j) / 7], blend = (key: string) => typeof a[key] === 'number'
        ? w[0] * a[key] + w[1] * b[key] + w[2] * c[key] : a[key].map((_: number, k: number) => w[0] * a[key][k] + w[1] * b[key][k] + w[2] * c[key][k])
      const given: Record<string, any> = Object.fromEntries(Object.keys(a).map(key => [key, blend(key)]))
      // Look straight at each point, in an even light: what is left is the skin.
      const N = V(0, .6, .8), P = [0, -4, 0]
      const run = fragment(uniforms, { ...given, P, N: N.toArray(), fabric: [.94, 1, 0, 0], portrait: () => [.77, .494, .362, 1],
        modelMatrix: unit, viewMatrix: unit, cameraPosition: [0, -3.8, .3], gl_FragCoord: [640, 360, 0, 1] },
      { dFdx: side(0, pixel), dFdy: side(1, pixel), fwidth: (v: any) => Array.isArray(v) ? v.map((_: number, k: number) => k ? 0 : pixel) : 0 })
      const col = run.pixel()
      luma.push(.2126 * col[0] + .7152 * col[1] + .0722 * col[2])
    }
  }
  assert(luma.every(Number.isFinite), 'No colour over the knuckle')
  const mean = luma.reduce((s, v) => s + v, 0) / luma.length
  return { mean, contrast: Math.sqrt(luma.reduce((s, v) => s + (v - mean) ** 2, 0) / luma.length) / mean }
}
// Skin over the head of the bone, at the base of the finger. Turning with the
// finger does not change how far it stands out from there.
const over = Array.from({ length: attributes.position.count }, (_, i) => i).filter(i => /^LeftHand(Index1)?$/.test(suit.list[attributes.joints.getX(i)].name) &&
  p.fromBufferAttribute(attributes.position, i).sub(digit[0].start).length() < .014 && p.dot(back) > .004)
const heights = (angle: number) => { pose(angle); return over.map(i => V(...varyings(i).P as [number, number, number]).distanceTo(digit[0].start)) }
const low = heights(0), high = heights(.7)
const straight = skin(0, 1e-4), bent = skin(.7, 1e-4), far = skin(0, .0025)
const rise = Math.max(...high.map((v, i) => v - low[i]))
console.log({ straight, bent, far, rise })
assert(straight.contrast > .035, `No folds over a straight knuckle: contrast ${straight.contrast.toFixed(3)}`)
assert(bent.contrast < .6 * straight.contrast, 'The folds stay as they were while the finger bends')
assert(bent.mean > straight.mean * 1.01, 'The skin does not turn pale over the bone')
assert(rise > .001 && rise < .005, `The knuckle rises ${(1000 * rise).toFixed(1)} mm as the finger closes`)
assert(far.contrast < .5 * straight.contrast, 'Folds are drawn that nobody can see')
