// Project through both sides of the actual worn pocket at ball and toe
// vertices. Merely checking the ankle anchor misses a second set of toes.
import assert from 'node:assert/strict'
import { DoubleSide, Group, Matrix4, MeshBasicMaterial, Raycaster, Ray } from 'three'
import { Dive, events } from '../src/engine.ts'
import { Bifin } from '../src/diver.ts'
import { gear } from '../src/equipment.ts'
import { demo, timeline } from '../src/film.ts'
import { pocket } from '../src/monofin.ts'
import { V } from '../src/ocean.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'

const mat = new MeshBasicMaterial({ side: DoubleSide })
const ray = new Raycaster(), local = new Matrix4(), point = V()
const directions = [V(0,0,-1), V(0,0,1)]
let samples = 0
for (const [code, variant] of [['CWT', 0], ['DYN', 5], ['DYN', 8], ['CWTB'], ['DYNB']] as const) {
  const kit = { suitMm: 7, beltKg: 3, finVariant: variant }
  const w = cameraScene(0, kit)
  const { suit, root, legs } = w.player
  const { position } = suit.mesh.geometry.attributes
  const bare = position.array
  const pool = events[code].pool, site = pool ? 4 : 0, target = pool ? 100 : 45
  const d = w.dive = new Dive({ code, target, site: sites[site], perks: kit })
  const log = demo(code, site, target, kit), movie = timeline(log)
  const mid = log.film.find(r => r[1] >= (pool ? 5000 : 4500))[0] / 1000
  for (const leg of legs) {
    const ids = []
    for (let i = 0; i < position.count; i++) {
      const [x,y,z] = bare.subarray(i*3, i*3+3)
      if (leg.side*x > 0 && y < -.89 && z > .105) ids.push(i)
    }
    assert(ids.length > 500)
    const holder = new Group()
    const mono = variant != null
    // Isolate the upper before it is merged with the blade and heel.
    if (mono) pocket(holder, -leg.side, () => mat, true, variant)
    const shell = mono ? holder.children[0] : leg.boot.children[0].clone()
    shell.material = mat
    shell.updateMatrixWorld(true)
    for (const t of [movie.start, .12, .86, 1.04, mid-.2, mid+.7, mid+1, movie.end-.2]) {
      movie.sample(d,t)
      w.time = t - movie.start
      w.render(0)
      root.updateMatrixWorld(true)
      const mount = mono ? w.player.mono.root : leg.boot
      local.copy(mount.matrixWorld).invert().multiply(root.matrixWorld)
      const xyz = skin(suit,ids)
      for (let i = 0; i < ids.length; i += 13) {
        point.fromArray(xyz, i*3).applyMatrix4(local)
        for (const direction of directions) {
          ray.set(point, direction)
          assert(ray.intersectObject(shell, false).length,
            code + ' exposed toe at ' + t + ' s, side ' + leg.side + ', vertex ' + ids[i])
        }
        samples++
      }
    }
  }
  // At the buoy a no-fin switch restores the original mesh. Another
  // swimmer sharing the same source geometry must remain unaffected.
  assert.notEqual(position.array, bare)
  assert.equal(cameraScene(0).player.suit.mesh.geometry.attributes.position.array, bare)
  w.dive = new Dive({ code: 'FIM', target: 20, site: sites[0] })
  w.render(0)
  assert.equal(position.array, bare)
}
console.log('Fin pockets ·', samples, 'forefoot samples through start, kick, turn and surfacing')

// The ankle can follow the shin even while the blade separates from
// its pocket. Cast through the real boot along the bonded sole, then
// measure the centre strip between its rails throughout each reversal.
{
  const actor = cameraScene(0).player
  const leg = actor.legs[0]
  const shell = leg.boot.children[0].clone()
  shell.material = mat
  shell.updateMatrixWorld(true)
  const probes = [.13, .18, .215, .236].map(y => {
    ray.set(V(0, y, -.15), V(0, 0, 1))
    const hits = ray.intersectObject(shell, false)
    return { y, bottom: hits[0].point.z, top: hits.at(-1).point.z }
  })
  const sea = { mat: () => mat }
  let gap = 0, slip = 0, checks = 0
  for (const item of gear.filter(item => item.s === 0)) {
    const kit = { bifinVariant: Number(item.id.split('-')[1]), finModel: item.model }
    const blade = new Bifin({ kit, sea, finTrim: mat }, new Group())
    const pos = blade.geo.attributes.position
    const at = (y: number) => {
      for (let j = 8; j + 17 < pos.count; j += 17) {
        if (pos.getY(j + 17) < y) continue
        const t = (y - pos.getY(j)) / (pos.getY(j + 17) - pos.getY(j))
        return pos.getZ(j) + t * (pos.getZ(j + 17) - pos.getZ(j))
      }
      throw Error('Missing bifin sole ' + item.id)
    }
    blade.flex(0, 0, 0)
    const rest = probes.map(p => at(p.y))
    for (let i = 0; i < 48; i++) {
      blade.flex(i * Math.PI / 12, i < 24 ? 1.1 : .2, i < 24 ? 0 : 1)
      probes.forEach(({ y, bottom, top }, j) => {
        const z = at(y)
        gap = Math.max(gap, bottom - z, z - top)
        slip = Math.max(slip, Math.abs(z - rest[j]))
        checks++
      })
    }
  }
  console.log('Bifin bond', checks, 'samples · separation and slip (mm)', 1000 * gap, 1000 * slip)
  assert(gap < .001 && slip < .0002, 'Blade detached from the boot')
}

// Check the top of the collar against both moving shoulders. The padding
// can touch the suit, but the visible crown must remain above its surface.
let clearance = Infinity, hits = 0
for (const [code, neckKg] of [['DYN', 5], ['DYNB', 3.75], ['DNF', .25]] as const) {
  const kit = { collar: 0xffcc00, neckKg, suitMm: 7 }
  const w = cameraScene(0, kit)
  const { neck, suit } = w.player
  const d = w.dive = new Dive({ code, target: 100, site: sites[4], perks: kit })
  const movie = timeline(demo(code, 4, 100, kit))
  const { path, radius } = neck.children[0].geometry.parameters
  const probes = path.getPoints(14).filter(p => Math.abs(p.x) > .08)
  assert.equal(probes.length, 6)
  const { attributes: { position }, index } = suit.mesh.geometry
  const ids = []
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    if (y > .385 && y < .602 && Math.abs(position.getX(i)) < .25) ids.push(i)
  }
  const remap = new Map(ids.map((i,j) => [i, j*3]))
  const triangles = []
  for (let i = 0; i < index.count; i += 3) {
    const tri = [i,i+1,i+2].map(j => remap.get(index.getX(j)))
    if (tri.every(j => j != null)) triangles.push(tri)
  }
  const points = skin(suit,ids), inverse = neck.quaternion.clone()
  const a = V(), b = V(), c = V(), hit = V(), down = new Ray(V(), V(0,-1,0))
  for (let t = movie.start; t < movie.end; t += .25) {
    movie.sample(d,t)
    w.time = t - movie.start
    w.render(0)
    skin(suit,ids,points)
    inverse.copy(neck.quaternion).invert()
    for (let j = 0; j < points.length; j += 3)
      point.fromArray(points,j).sub(neck.position).applyQuaternion(inverse).toArray(points,j)
    for (const [i,j,k] of triangles) {
      a.fromArray(points,i)
      b.fromArray(points,j)
      c.fromArray(points,k)
      if (Math.min(a.z,b.z,c.z) > .04 || Math.max(a.z,b.z,c.z) < -.04) continue
      for (const p of probes) {
        if (p.x < Math.min(a.x,b.x,c.x) || p.x > Math.max(a.x,b.x,c.x)) continue
        down.origin.set(p.x, .2, p.z)
        if (!down.intersectTriangle(a,b,c,false,hit)) continue
        hits++
        const gap = p.y + radius - hit.y
        assert(gap > .001, code + ' buried shoulder strap at ' + t)
        clearance = Math.min(clearance,gap)
      }
    }
  }
}
assert(hits > 1000)
console.log('Pool collars ·', hits, 'shoulder intersections, minimum crown clearance', (1000*clearance).toFixed(1), 'mm')
