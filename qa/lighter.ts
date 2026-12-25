// bun qa/lighter.ts [--write]
// A body in the middle distance is drawn with fewer triangles over the same
// vertices. This works out which ones, and checks that the stored answer still
// belongs to the bodies and the gear of the game. Run it with --write after a
// change to their shape.
import assert from 'node:assert/strict'
import { openPage } from './counting-gl.ts'
import type { BufferGeometry, Mesh } from 'three'

/** For each vertex the one that takes its place. A vertex goes as long as the
 * planes that met in it stay within `error` metres of the new corner. */
export function lighter(position: ArrayLike<number>, index: ArrayLike<number>, error: number,
  apart: (from: number, to: number) => boolean = () => false, slack: (from: number) => number = () => 1) {
  const n = position.length / 3, planes = new Float64Array(10 * n), limit = error * error
  const final = Uint16Array.from({ length: n }, (_, i) => i)
  let triangles = Uint32Array.from(index)
  const at = (i: number) => [position[3 * i], position[3 * i + 1], position[3 * i + 2]]
  const cross = (u: number[], v: number[]) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const less = (a: number[], b: number[]) => a.map((v, k) => v - b[k])
  const normal = (a: number[], b: number[], c: number[]) => cross(less(b, a), less(c, a))
  // The square of the distance to all planes of a corner is one matrix.
  const remember = (i: number, [x, y, z]: number[], d: number) => {
    for (const [k, v] of [x * x, x * y, x * z, x * d, y * y, y * z, y * d, z * z, z * d, d * d].entries()) planes[10 * i + k] += v
  }
  const plane = (corners: number[], m: number[], weight = 1) => {
    const size = Math.hypot(...m)
    if (!size) return
    const unit = m.map(v => weight * v / size), p = at(corners[0]), d = -unit.reduce((sum, v, k) => sum + v * p[k], 0)
    for (const i of corners) remember(i, unit, d)
  }
  const edges = new Map<number, number>()
  for (let t = 0; t < triangles.length; t += 3) {
    const [a, b, c] = triangles.subarray(t, t + 3)
    plane([a, b, c], normal(at(a), at(b), at(c)))
    for (const [i, j] of [[a, b], [b, c], [c, a]]) edges.set(i * n + j, t)
  }
  // An open edge, as on an eyelid, also stays in line with itself.
  const open = new Uint8Array(n)
  for (const [edge, t] of edges) {
    const i = Math.floor(edge / n), j = edge % n
    if (edges.has(j * n + i)) continue
    plane([i, j], cross(less(at(j), at(i)), normal(at(triangles[t]), at(triangles[t + 1]), at(triangles[t + 2]))), 3)
    open[i] = open[j] = 1
  }
  const miss = (i: number, [x, y, z]: number[]) => {
    const q = planes.subarray(10 * i, 10 * i + 10)
    return x * x * q[0] + 2 * x * y * q[1] + 2 * x * z * q[2] + 2 * x * q[3] + y * y * q[4] + 2 * y * z * q[5] + 2 * y * q[6] + z * z * q[7] + 2 * z * q[8] + q[9]
  }
  for (let left = 1; left > 0;) {
    const around: number[][] = Array.from({ length: n }, () => [])
    triangles.forEach((i, k) => around[i].push(k - k % 3))
    const steps: [cost: number, from: number, to: number][] = []
    for (let t = 0; t < triangles.length; t += 3) for (let k = 0; k < 3; k++) {
      const a = triangles[t + k], b = triangles[t + (k + 1) % 3]
      for (const [from, to] of [[a, b], [b, a]]) {
        if (open[from] && !open[to] || apart(from, to)) continue
        const cost = miss(from, at(to))
        if (cost < limit * slack(from) ** 2) steps.push([cost, from, to])
      }
    }
    steps.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2])
    const goes = Uint32Array.from({ length: n }, (_, i) => i), busy = new Uint8Array(n)
    left = 0
    for (const [, from, to] of steps) {
      if (busy[from] || busy[to]) continue
      // No triangle may turn over on the way.
      const turned = around[from].some(t => {
        const corners = [...triangles.subarray(t, t + 3)]
        if (corners.includes(to)) return false
        const m = normal(...corners.map(at) as [number[], number[], number[]]), w = normal(...corners.map(i => at(i === from ? to : i)) as [number[], number[], number[]])
        return m[0] * w[0] + m[1] * w[1] + m[2] * w[2] <= .35 * Math.hypot(...m) * Math.hypot(...w)
      })
      if (turned) continue
      for (const i of [from, to]) for (const t of around[i]) for (let c = 0; c < 3; c++) busy[triangles[t + c]] = 1
      for (let k = 0; k < 10; k++) planes[10 * to + k] += planes[10 * from + k]
      goes[from] = to
      left++
    }
    for (let i = 0; i < n; i++) final[i] = goes[final[i]]
    const kept: number[] = []
    for (let t = 0; t < triangles.length; t += 3) {
      const [a, b, c] = [goes[triangles[t]], goes[triangles[t + 1]], goes[triangles[t + 2]]]
      if (a !== b && b !== c && c !== a) kept.push(a, b, c)
    }
    triangles = Uint32Array.from(kept)
  }
  return final
}

function encode(to: Uint16Array) {
  const bytes: number[] = []
  to.forEach((v, i) => {
    let step = v < i ? 2 * (i - v) - 1 : 2 * (v - i)
    for (; step > 127; step >>= 7) bytes.push(step & 127 | 128)
    bytes.push(step)
  })
  return Buffer.from(bytes).toString('base64')
}

openPage(390, 844, 2)
const { Athlete } = await import('../src/diver.ts'), { Group } = await import('three'), { Sea } = await import('../src/ocean.ts'), { sites } = await import('../src/world.ts')
const scene = new Group(), rig = new Athlete(scene, new Sea(scene, sites[4]), { snorkelColor: 0xffdc33 }, true)
const only = (carrier: { children: unknown[] }) => (carrier.children as Mesh[]).find(o => o.isMesh)!.geometry
const body = rig.suit.mesh.geometry, { joints, weights, trait } = body.attributes
const alike = (i: number, j: number) => {
  let shared = 0
  for (let k = 0; k < 4; k++) for (let m = 0; m < 4; m++)
    if (joints.array[4 * i + k] === joints.array[4 * j + m]) shared += Math.min(weights.array[4 * i + k], weights.array[4 * j + m])
  return shared
}
// Skin stays skin and an eye an eye, and nobody loses an elbow.
// The feet are in the boots, or far from any lens that shows a light body.
const foot = rig.suit.list.map(({ name }) => /Foot|Toe/.test(name))
const parts: Record<string, [BufferGeometry, number, ((from: number, to: number) => boolean)?, ((from: number) => number)?]> = {
  suit: [body, .003, (i, j) => Math.abs(trait.array[4 * i + 2] - trait.array[4 * j + 2]) > 200 || alike(i, j) < 120, i => foot[joints.array[4 * i]] ? 2.5 : 1],
  belt: [only(rig.waist), .004], snorkel: [only(rig.tube!), .003], boot: [only(rig.legs[0].boot!), .006],
  watch: [only(rig.arms[1].mount!), .003], mask: [only(rig.facegear.children[0]), .003],
}
const lists: Record<string, { vertices: number, steps: string }> = {}
for (const [name, [g, error, apart, slack]] of Object.entries(parts)) {
  const to = lighter(g.attributes.position.array, g.index!.array, error, apart, slack)
  lists[name] = { vertices: to.length, steps: encode(to) }
}
const file = import.meta.dir + '/../src/assets/lighter.ts'
if (process.argv.includes('--write')) await Bun.write(file, '// Generated by qa/lighter.ts --write from the meshes of the game.\nexport const lists = ' + JSON.stringify(lists, null, 1).replace(/"(\w+)":/g, '$1:').replace(/"/g, "'") + '\n')
const { lightIndex } = await import('../src/companion.ts')
const stored = (await import('../src/assets/lighter.ts')).lists as typeof lists
for (const [name, [g]] of Object.entries(parts)) {
  const left = lightIndex(name as never, g).count / 3
  console.log(name, g.index!.count / 3, '->', left, 'triangles')
  assert(stored[name].vertices === lists[name].vertices && stored[name].steps === lists[name].steps, name + ' has another shape now. Run bun qa/lighter.ts --write')
}
process.exit(0)
