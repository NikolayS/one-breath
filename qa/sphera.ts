// The Aqualung Sphera X has to be itself in the shop, on the face and in
// a saved kit: two lenses that turn back to the temples in one curve.
import assert from 'node:assert/strict'
import { Group, Mesh, MeshBasicMaterial, DoubleSide, Vector3, type BufferGeometry } from 'three'
import { existsSync } from 'node:fs'
import { cameraScene } from './camera-scene.ts'
import { SurfacePlan } from '../src/at-buoy.ts'
import { brands } from '../src/brands.ts'
import { Dive, events } from '../src/engine.ts'
import { buy, creditPrice, fresh, gear, loadout } from '../src/equipment.ts'
import { MASK, SWIM, facePreview } from '../src/eyewear.ts'
import { faceShell } from '../src/hardware.ts'
import { demo, timeline } from '../src/film.ts'
import { brandDetails } from '../src/research.ts'
import { restoreProfile } from '../src/profile.ts'
import { sites } from '../src/world.ts'

const page = 'https://us.aqualung.com/products/sphera-x-freediving-mask'
const item = gear.find(g => g.brand === 'Aqualung' && g.name === 'Sphera X')
assert(item, 'The Sphera X is missing from the shop')
assert.equal(item.s, 2)
assert.equal(item.price, creditPrice({ amount: 79, currency: 'USD' }))
assert.equal(item.price, 150)
assert.equal(item.listing.source, page)
// What the maker claims is told as a claim.
assert.match(item.ref.note, /Aqualung (claims|describes)/)
assert.doesNotMatch(item.ref.note + item.listing.note, /cm³|\bcc\b/, 'Two retailers disagree about the volume')
assert(brands.find(b => b.name === 'Aqualung').categories.includes('Masks'))
assert.equal(brandDetails.Aqualung[1], page)

// Bought once, worn at depth, left in the bag at the pool, kept in a save.
const state = { ...fresh(), credits: item.price }
assert(buy(state, item.id))
assert.equal(state.credits, 0)
const { perks } = loadout(state, events.CWT)
const stock = loadout(fresh(), events.CWT).perks
assert.equal(perks.optic, MASK)
assert(perks.maskModel > 0)
assert(!stock.maskModel, 'Kits recorded before keep the first mask')
const swim = loadout(state, events.DYN).perks
assert.equal(swim.optic, SWIM)
assert(!swim.maskModel)
assert.equal(facePreview(item).maskModel, perks.maskModel)
assert.equal(restoreProfile(fresh(), JSON.parse(JSON.stringify(state))).equipped[2], item.id)
assert.equal(new Dive({ code: 'CWT', target: 20, site: sites[0], perks: JSON.parse(JSON.stringify(perks)) }).gear.maskModel, perks.maskModel)
const plan = new SurfacePlan(new Dive({ code: 'CWT', target: 20, site: sites[0], perks: stock }), { ...state, equipped: fresh().equipped })
plan.face(item.id)
assert.equal(plan.build().next.gear.maskModel, perks.maskModel)

const mat = (hex: number, _shine?: number, _glow?: number, pattern = 0) =>
  Object.assign(new MeshBasicMaterial({ side: DoubleSide }), { hex, pattern })
type Part = Mesh<BufferGeometry, ReturnType<typeof mat>>
function build(kit: object) {
  const root = new Group(), parts: Part[] = []
  faceShell(root, { mat }, kit)
  root.updateMatrixWorld(true)
  root.traverse(o => { if (o instanceof Mesh && o.geometry.attributes.position?.count) parts.push(o as Part) })
  return parts
}
// How the glass turns between the nose and the temple, on one side. Each
// entry is the distance out from the nose, the depth and the bearing.
function sweep(kit: object) {
  const panes = build(kit).filter(o => o.material.pattern > 2.5)
  assert(panes.length)
  const points: number[][] = []
  for (const { geometry: { attributes: { position, normal } } } of panes) for (let i = 0; i < position.count; i++)
    if (position.getX(i) > 0) points.push([position.getX(i), position.getZ(i), Math.atan2(normal.getX(i), normal.getZ(i)) * 180 / Math.PI])
  return points.sort((a, b) => a[0] - b[0])
}
const flat = sweep(stock), curved = sweep(perks)
const turn = (row: number[][]) => Math.max(...row.map(p => p[2])) - Math.min(...row.map(p => p[2]))
assert(turn(flat) < 1, 'The first mask has flat panes')
assert(turn(curved) > 35, 'The lens turns only ' + turn(curved).toFixed(1) + '° towards the temple')
assert(curved.at(-1)[0] > flat.at(-1)[0] + .002, 'The lens does not reach the temple')
assert(flat.at(-1)[1] - curved.at(-1)[1] > .008, 'The lens does not wrap back')
// One smooth curve. No step in it may turn by more than a few degrees.
for (let i = 1; i < curved.length; i++) {
  const gap = curved[i][0] - curved[i - 1][0]
  assert(curved[i][2] - curved[i - 1][2] > -2.5 && curved[i][2] - curved[i - 1][2] < 7 + 3000 * gap, 'Kink in the lens at ' + curved[i])
}
// Not the first mask in another colour. Only the strap is shared.
const outline = (kit: object, pattern: number) => build(kit).filter(o => o.material.pattern === pattern)
  .reduce((n, o) => n + o.geometry.attributes.position.count, 0)
assert.notEqual(outline(stock, 0), outline(perks, 0))
assert.equal(outline(stock, 1.5), outline(perks, 1.5))
// What makes it a Sphera, measured on product photos with the overall width
// as the scale. Everything in millimetres, seen from the front.
{
  const parts = build(perks), name = (test: (o: Part) => boolean) => {
    const at: number[][] = []
    for (const o of parts.filter(test)) {
      const { position } = o.geometry.attributes, v = new Vector3()
      for (let i = 0; i < position.count; i++) at.push(v.fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld).multiplyScalar(1000).toArray())
    }
    assert(at.length)
    return at
  }
  const glass = name(o => o.material.pattern > 2.5).filter(p => p[0] > 0)
  const rim = name(o => (o.material as any).hex === item.color)
  const rubber = name(o => o.material.pattern === 2.1)
  // Height of the lens at a distance from the midline, from its outline.
  const outer = Math.max(...glass.map(p => p[0]))
  const middle = [40, 739], bearing = (p: number[]) => Math.atan2(p[1] - middle[1], p[0] - middle[0])
  const outline: number[][] = []
  for (const p of glass) {
    const k = Math.round((bearing(p) + Math.PI) / (2 * Math.PI) * 72) % 72, far = Math.hypot(p[0] - middle[0], p[1] - middle[1])
    if (!outline[k] || far > Math.hypot(outline[k][0] - middle[0], outline[k][1] - middle[1])) outline[k] = p
  }
  // A direction without a corner of the outline finds only a point well within.
  const from = (p: number[]) => Math.hypot(p[0] - middle[0], p[1] - middle[1]), found = Object.values(outline)
  const ring = found.filter((p, i) => from(p) > .75 * Math.min(from(found.at(i - 1)!), from(found[(i + 1) % found.length])))
  const side = (x: number, up: boolean) => {
    // Interpolated along the outline.
    let best = up ? -Infinity : Infinity
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]
      if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) return
      const y = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])
      best = up ? Math.max(best, y) : Math.min(best, y)
    })
    return best
  }
  const tall = Math.max(...glass.map(p => p[1])) - Math.min(...glass.map(p => p[1]))
  const height = (x: number) => side(x, true) - side(x, false)
  console.log('Lens', (2 * outer).toFixed(0), 'mm over both,', tall.toFixed(0), 'tall, at the outer end', height(.88 * outer).toFixed(0))
  assert(tall > 47 && outer > 71 && outer < 77, 'The lenses are too small')
  assert(height(.88 * outer) > .62 * tall, 'The lens tapers to a teardrop')
  assert(Math.abs(side(16, true) - side(56, true)) < 5.5, 'The upper edge is not straight')
  assert(side(.88 * outer, false) < middle[1] - 10, 'The lower outer corner is missing')
  // The lenses almost meet above and part downwards.
  const inner = (y: number) => Math.min(...ring.flatMap((a, i) => {
    const b = ring[(i + 1) % ring.length]
    return (a[1] - y) * (b[1] - y) > 0 || a[1] === b[1] ? [] : [a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])]
  }))
  assert(inner(757) < 10, 'The bridge is a block')
  assert(inner(720) - inner(757) > 13, 'The gap does not open into the nose')
  // One slim ring in the colour of the mask runs all the way round.
  const widths: number[] = []
  for (const p of ring) {
    if (p[0] > .9 * outer || p[0] < 16) continue
    const a = bearing(p), away = rim.filter(q => q[0] > 0 && Math.abs(Math.atan2(Math.sin(bearing(q) - a), Math.cos(bearing(q) - a))) < .09)
    assert(away.length, 'The ring is open at ' + p.map(v => v.toFixed(0)))
    widths.push(Math.max(...away.map(q => Math.hypot(q[0] - middle[0], q[1] - middle[1]))) - Math.hypot(p[0] - middle[0], p[1] - middle[1]))
  }
  console.log('Ring', Math.min(...widths).toFixed(1), 'to', Math.max(...widths).toFixed(1), 'mm wide')
  assert(Math.min(...widths) > 4.5 && Math.max(...widths) < 10.5, 'The rim is not an even ring')
  // Behind each outer end sits a large oval pod.
  const pod = name(o => (o.material as any).hex !== item.color && ![2.1, 1.5].includes(o.material.pattern) && o.material.pattern < 2.5).filter(p => p[0] > 77)
  const span = (k: number) => pod.length ? Math.max(...pod.map(p => p[k])) - Math.min(...pod.map(p => p[k])) : 0
  assert(span(1) > 23 && span(2) > 25 && Math.max(...pod.map(p => p[0])) > 81, 'No pods at the outer ends')
  // The skirt domes over the brow and hangs in full cheeks.
  const above = (x: number) => Math.max(...rubber.filter(p => Math.abs(Math.abs(p[0]) - x) < 5).map(p => p[1]))
  const below = (x: number) => Math.min(...rubber.filter(p => Math.abs(Math.abs(p[0]) - x) < 5).map(p => p[1]))
  console.log('Skirt up to', above(0).toFixed(0), 'and', above(38).toFixed(0), 'down to', below(38).toFixed(0), 'and', below(58).toFixed(0))
  assert(above(0) > 790 && above(38) > 781, 'No dome on the forehead')
  assert(below(38) < 685 && below(58) < 703, 'The cheeks are cut short')
  // The front of the nose is a narrow blade.
  const nose = rubber.filter(p => Math.abs(p[1] - 706) < 6), crest = Math.max(...nose.map(p => p[2]))
  assert(2 * Math.max(...nose.filter(p => p[2] > crest - 4).map(p => p[0])) < 19, 'A broad snout')
  // Fog gathers along this outline and nowhere else.
  const panes = parts.filter(o => o.material.pattern > 2.5)
  for (const { geometry: { attributes: { across, position } } } of panes) for (let i = 0; i < position.count; i++) {
    const p = [Math.abs(position.getX(i)) * 1000, position.getY(i) * 1000]
    const onEdge = ring.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < .3)
    if (onEdge) assert(across.getX(i) > .39, 'The fog misses the edge of the lens')
    else if (across.getX(i) > .39) assert(Math.min(...ring.map(q => Math.hypot(q[0] - p[0], q[1] - p[1]))) < 6)
  }
}
// Through the diver's eyes the wrapped lens opens the view a little to the
// sides. The eyes look the same way, and with the mask off it is all the same.
{
  const [first, wrapped] = [stock, perks].map(kit => {
    const scene = cameraScene(2)
    scene.eyeShare = { value: 0 }
    const dive = scene.dive = new Dive({ site: sites[0], code: 'CWT', target: 25, perks: kit }), film = timeline(demo('CWT', sites[0].id, 25))
    return (time: number) => {
      film.sample(dive, time)
      scene.time = time + 3
      scene.render(0)
      const { camera } = scene, across = 2 * Math.atan(Math.tan(camera.fov * Math.PI / 360) * camera.aspect) * 180 / Math.PI
      return { across, at: camera.position.clone(), look: camera.quaternion.clone(), off: scene.player.suit.uniforms.masked.value < .5, finish: film.finish }
    }
  })
  const { finish } = first(0), gains: number[] = []
  let bare = 0, last: number | undefined
  for (let time = -2; time <= finish + 8; time += .1) {
    const a = first(time), b = wrapped(time), gain = b.across - a.across
    assert(a.at.distanceTo(b.at) < 1e-6 && a.look.angleTo(b.look) < 1e-4, 'The mask turns the head at ' + time.toFixed(1))
    assert(last === undefined || Math.abs(gain - last) < .8, 'The view jumps at ' + time.toFixed(1))
    last = gain
    if (b.off) bare++, assert(gain < .01, 'The view stays wide without the mask at ' + time.toFixed(1))
    else gains.push(gain)
  }
  const wide = Math.max(...gains)
  console.log('View', first(5).across.toFixed(1), 'to', wrapped(5).across.toFixed(1), '° across under water, bare face in', bare, 'frames')
  assert(bare, 'The mask never came off')
  assert(wide > 2 && wide < 6 && wrapped(5).across - first(5).across > 2, 'The wrapped lens does not open the view')
}
// The picture in the list is an original render of this model.
assert(existsSync(new URL('../src/assets/sphera-tile.ts', import.meta.url)))
console.log('Sphera X ·', item.price, 'credits · lens turns', turn(curved).toFixed(1), '° and wraps',
  ((flat.at(-1)[1] - curved.at(-1)[1]) * 1000).toFixed(1), 'mm farther back')
