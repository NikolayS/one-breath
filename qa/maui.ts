import assert from 'node:assert/strict'
import { sites } from '../src/world.ts'
import { matchesSite, shortcuts } from '../src/destinations.ts'
import { shoreRadius, shoreViews } from '../src/horizon.ts'
import * as T from 'three'
import { schools } from '../src/ecology.ts'
import { studies } from '../src/field-study.ts'
import { offshore } from '../src/offshore.ts'
import { Dive } from '../src/engine.ts'
import { Sea } from '../src/ocean.ts'
import { luma, pictures } from './picture.ts'

// The card says Molokini Crater. A player who thinks of Maui needs a way in
// that does not depend on knowing the name of the islet.
assert(shortcuts.includes('Maui'), 'No shortcut to Maui above the sites')
assert.deepEqual(sites.filter(s => matchesSite(s, 'Maui')).map(s => s.id), [40])

// From outside the rim the islet stands alone on the horizon. It is not a
// shore that runs on past both edges of the picture.
assert.equal(shoreRadius(sites[40]), 0, 'Molokini has an endless shoreline')
assert.equal(shoreViews(40).length, 0, 'Molokini still names a photographed shore')
const { islets } = await import('../src/islets.ts')
const { skyline, foot, split } = await import('../src/islet-paint.ts')
const { rim, haleakala } = await import('../src/molokini.ts')
assert(islets[40])
const top = (outline: typeof rim) => outline.reduce((a, b) => b[1] > a[1] ? b : a)
assert.equal(rim[0][1] + rim.at(-1)[1], 0, 'The rim floats')
// 161 feet at the highest point, and two unequal humps with a saddle between.
assert(Math.abs(top(rim)[1] - 49) < 1)
const left = skyline(rim, -140), saddle = skyline(rim, 5), right = skyline(rim, 135)
assert(left > right && right > saddle + 6 && saddle > 20)
assert(rim.at(-1)[0] - rim[0][0] < 700)

// Haleakalā, 3055 m high and 27 km away.
const [bearing, height] = top(haleakala)
assert(Math.abs(height - 3055 / 26800) < .004 && bearing > -.4 && bearing < .1)

// The line hangs off the outer wall, so the rim stands over the diver. Read it
// from the picture: how much of the horizon it fills and how high it reaches.
for (const low of [true, false]) {
  const { front: { from, to, lift } } = islets[40], { width, height: rows, colour } = islets[40].picture(low)
  const ahead = Math.round(rows * split), stands = (i: number) => {
    let j = ahead - 1
    while (j >= 0 && colour[4 * (j * width + i) + 3] < 128) j--
    return Math.atan((j + 1) / ahead * (lift + foot) - foot)
  }
  const crest = Array.from({ length: width }, (_, i) => stands(i)), wide = crest.filter(a => a > .02).length / width * (to - from)
  const highest = Math.max(...crest), at = (i: number) => from + (to - from) * (i + .5) / width
  assert(wide > 1.3, `Molokini fills ${(wide * 57.3).toFixed(0)}° of the horizon`)
  assert(highest > .35 && highest < .47, `The rim stands ${(highest * 57.3).toFixed(1)}° high`)
  // North of the line, over the wall that the diver sees below.
  assert(crest[Math.round((-Math.PI / 2 - from) / (to - from) * width)] > .3, 'The rim is not above its own wall')
  // The summit of Haleakalā stands clear of the end of the rim, and the rim
  // drops below it there.
  const end = at(crest.findLastIndex(a => a > .02))
  assert(end < bearing - .15 && end > bearing - .6, 'The rim hides Haleakalā or stands apart from it')
}
for (const low of [true, false]) {
  const { width, height: rows, colour } = islets[40].picture(low)
  assert.equal(colour.length, width * rows * 4)
  assert(colour.some((v, i) => i % 4 === 3 && v === 255) && colour.some((v, i) => i % 4 === 3 && v === 0))
}

// White water washes up along the whole foot of the rim. It thins out upwards,
// and no dark hole or torn block of white stands in it.
{
  const { wash, shoreAt } = await import('../src/molokini.ts')
  let least = 1, tallest = 0
  for (let x = -230; x < 230; x += .5) {
    least = Math.min(least, Math.max(wash(x, .05), wash(x, .25), wash(x, .45)))
    for (let y = 0; y < 9; y += .25) if (wash(x, y) > .3) tallest = Math.max(tallest, y)
  }
  assert(least > .10, `The white water breaks off at the foot, ${least.toFixed(2)}`)
  assert(tallest > 1 && tallest < 5, `The white water reaches ${tallest} m`)
  for (const low of [true, false]) {
    const { front: { from, to, lift } } = islets[40], { width, height: rows, colour } = islets[40].picture(low), ahead = Math.round(rows * split)
    const light = (i: number, j: number) => { const k = 4 * (j * width + i); return luma([colour[k], colour[k + 1], colour[k + 2]]) }
    let columns = 0, holes = 0, bare = 0
    for (let i = 0; i < width; i++) {
      const shore = shoreAt(from + (to - from) * (i + .5) / width)
      if (!shore || Math.abs(shore.x) > 200) continue
      columns++
      // Between the sea and the top of the white water, look for a dark gap.
      const metres = (j: number) => ((j + .5) / ahead * (lift + foot) - foot) * shore.range, white: number[] = []
      let peak = 0
      for (let j = 0; j < ahead && metres(j) < 5; j++) if (metres(j) > 0) {
        peak = Math.max(peak, light(i, j))
        if (light(i, j) > 165) white.push(j)
      }
      if (peak < 90) bare++
      for (let n = 1; n < white.length; n++) for (let j = white[n - 1] + 1; j < white[n]; j++) if (light(i, j) < 60) { holes++; n = white.length; break }
    }
    assert(columns > (low ? 500 : 1000) && holes < .005 * columns, `${holes} of ${columns} columns have a dark hole in the white water`)
    assert(bare < .01 * columns, `${bare} of ${columns} columns have no white water`)
  }
}

// Check the moving wash after lighting, in the diver's view. A ledge with
// a downward normal used to leave a dark cut in the foam. Watch for a
// travelling crest against the steady wet face just above it.
{
  const look = { site: 40, yaw: -1.13, pitch: .045, zoom: 2.6 }
  const times = [12, 13.6, 15.2, 16]
  const shots = (['High', 'Low'] as const).flatMap(quality => times.map(time => ({ ...look, quality, time })))
  const frames = await pictures(shots, [960, 540])
  if (!frames) console.log('Maui · no browser, so nobody checked the moving wash')
  else for (let i = 0; i < frames.length; i += times.length) {
    const { w, h, fov } = frames[i]
    const foot = Math.round(h * (.5 - Math.tan(look.pitch) * look.zoom / (2 * Math.tan(fov * Math.PI / 360))))
    const light = (frame: number, x: number, y: number) => {
      const k = 4 * (y * w + x), p = frames[frame].pixels
      return luma([p[k], p[k + 1], p[k + 2]])
    }
    let wash = 0, rock = 0, samples = 0, bare = 0, columns = 0
    for (let j = i; j < i + times.length; j++) for (let x = Math.floor(.1 * w); x < .9 * w; x++) {
      let peak = 0
      for (let y = foot; y < foot + .018 * h; y++) {
        const here = light(j, x, y), above = y + Math.round(.072 * h)
        peak = Math.max(peak, here)
        if (j === i) continue
        wash += Math.abs(here - light(i, x, y))
        rock += Math.abs(light(j, x, above) - light(i, x, above))
        samples++
      }
      if (peak < 90) bare++
      columns++
    }
    const report = `Maui ${shots[i].quality} · average change in wash ${(wash / samples).toFixed(1)}, stone ${(rock / samples).toFixed(1)}, gaps ${bare}/${columns}`
    assert(bare < .005 * columns && wash > 9 * samples && rock < 4 * samples, report)
    console.log(report)
  }
}

// Below, the wall runs out of sight both ways. Life covers it: coral heads in
// the light, black coral in the shade below 30 m, and the fish of Hawaii.
const { craterReef, craterFish, blackCoralDepth } = await import('../src/molokini-reef.ts')
for (const low of [true, false]) {
  const scene = new T.Scene(), sea = Object.create(Sea.prototype), site = sites[40]
  sea.mats = new Map()
  sea.u = { t: { value: 0 }, fade: { value: 0 }, dusk: { value: 0 } }
  sea.reefMaterial = () => new T.ShaderMaterial({ side: T.DoubleSide })
  const dive = new Dive({ site, code: 'CWTB', target: 55 })
  const world: any = { scene, sea, low, dive, camera: new T.PerspectiveCamera(), school() {} }
  offshore(world)
  craterReef(world)
  const wall = scene.getObjectByName('Offshore relief') as T.Mesh<T.BufferGeometry>
  const ray = new T.Raycaster(), eye = new T.Vector3(), aim = new T.Vector3()
  for (const depth of [9, 20, 40]) for (const side of [-1, 1]) for (const lean of [.8, 1.1, 1.3]) {
    // Along the wall, almost parallel to it, there is still rock to see.
    ray.set(eye.set(0, -depth, 0), aim.set(-Math.cos(lean), 0, side * Math.sin(lean)))
    const hit = ray.intersectObject(wall, false)[0]
    if (hit) assert(hit.distance > 8)
    else assert(Math.abs(11 * Math.tan(lean)) > site.vis, `The wall ends ${(11 * Math.tan(lean)).toFixed(0)} m to the side at ${depth} m`)
  }
  const box = new T.Box3().setFromObject(wall)
  assert(box.min.z < -1.6 * site.vis && box.max.z > 1.6 * site.vis, `The wall is ${(box.max.z - box.min.z).toFixed(0)} m long`)
  const roots = (name: string) => {
    const mesh = scene.getObjectByName(name) as T.InstancedMesh | undefined, at = new T.Matrix4()
    return Array.from({ length: mesh?.count ?? 0 }, (_, i) => (mesh.getMatrixAt(i, at), new T.Vector3().setFromMatrixPosition(at)))
  }
  const heads = roots('Coral heads'), trees = roots('Black coral')
  assert(heads.length >= (low ? 150 : 420) && heads.every(p => p.y > -30), 'Coral heads out of the light')
  assert(blackCoralDepth >= 25 && trees.length >= (low ? 12 : 28) && trees.every(p => p.y < -blackCoralDepth), 'Black coral in the sun')
  let triangles = 0
  scene.traverse(o => { if (o instanceof T.Mesh) triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3 * (o instanceof T.InstancedMesh ? o.count : 1) })
  assert(triangles <= (low ? 34_000 : 110_000), triangles + ' triangles at Molokini')
  craterFish(world)
  const fishes = scene.children.filter(o => o instanceof T.InstancedMesh && o.name === 'School') as T.InstancedMesh[], at = new T.Matrix4(), p = new T.Vector3()
  assert(fishes.reduce((n, f) => n + f.count, schools[40][2]) >= (low ? 90 : 190), 'Few fish on the wall')
  for (const t of [0, 9.3, 31, 64, 118]) {
    world.school(t, 20)
    for (const f of fishes) for (let i = 0; i < f.count; i++) {
      f.getMatrixAt(i, at)
      p.setFromMatrixPosition(at)
      assert(p.y < -1 && Math.hypot(p.x, p.z + .49) > 1.4, 'Fish on the line')
      ray.set(aim.set(0, p.y, p.z), eye.set(-1, 0, 0))
      const rock = ray.intersectObject(wall, false)[0]
      if (rock) assert(p.x > rock.point.x + .05, 'Fish inside the rock at ' + p.toArray().map(x => x.toFixed(2)))
    }
  }
}
// Grey reef sharks visit this wall, and a black margin on the tail tells them
// apart. The one that passes stays between the rock and the line.
const { transits } = await import('../src/landmarks.ts'), { passingAnimal } = await import('../src/wildlife.ts')
assert.equal(transits[40][0], 'grey reef shark')
{
  const scene = new T.Scene(), sea = Object.create(Sea.prototype), site = sites[40]
  sea.mats = new Map()
  sea.u = { t: { value: 0 }, fade: { value: 0 }, dusk: { value: 0 } }
  sea.reefMaterial = () => new T.ShaderMaterial({ side: T.DoubleSide })
  const world: any = { scene, sea, low: false, dive: new Dive({ site, code: 'CWTB', target: 30 }), school() {} }
  offshore(world)
  const wall = scene.getObjectByName('Offshore relief'), pass = passingAnimal(world, ...transits[40]), shark = scene.getObjectByName('Passing shark')
  const ray = new T.Raycaster(), box = new T.Box3(), size = new T.Vector3()
  for (let t = 0; t < 240; t += 1.5) {
    pass(t, 16)
    shark.updateMatrixWorld(true)
    const { x, y, z } = shark.position
    assert(Math.hypot(x, z + .49) > 1.6, 'Shark on the line')
    ray.set(new T.Vector3(0, y, z), new T.Vector3(-1, 0, 0))
    const rock = ray.intersectObject(wall, false)[0]
    if (rock) assert(x > rock.point.x + .5, `Shark in the rock at ${x.toFixed(1)}, ${y.toFixed(1)}, ${z.toFixed(1)}`)
  }
  shark.rotation.set(0, 0, 0)
  shark.updateMatrixWorld(true)
  const { x } = box.setFromObject(shark).getSize(size)
  assert(x > 1.5 && x < 2.4, `A grey reef shark of ${x.toFixed(1)} m`)
  const margins = new Set<number>()
  shark.traverse((o: any) => o.material?.uniforms?.kind && margins.add(o.material.uniforms.kind.value))
  assert(margins.size >= 3, 'No markings on the fins')
}
assert(/grey reef shark/i.test(studies[40].flat().join(' ')))
// Native to these islands or seen on this wall, and nothing from elsewhere.
assert.deepEqual(schools[40].slice(0, 2), ['pyramid', 'durgon'])
assert(/drift/i.test(sites[40].note + studies[40].flat().join(' ')) && /inside the crater/i.test(sites[40].note + studies[40].flat().join(' ')), 'The guide does not say where the real boats lie')

// The light on the wall, measured in the real scene. A diver at 8 m sees rock,
// and at 20 m it still stands out from the shade.
const shots = [{ site: 40, depth: 8, yaw: -Math.PI / 2 }, { site: 40, depth: 20, yaw: -Math.PI / 2 }, { site: 40, depth: 8, yaw: -2.5 }]
const seen = await pictures(shots)
if (seen) {
  const light = seen.map(p => luma(p.mean([0, .1, .72, .75])))
  assert(light[0] > 62 && light[1] > 36, 'The wall lies in the dark: ' + light.map(Math.round))
} else console.log('Maui · no browser, so nobody measured the light on the wall')
console.log('Maui · shortcut, the rim of Molokini over its wall, Haleakalā beyond, coral, black coral and Hawaiian fish')
