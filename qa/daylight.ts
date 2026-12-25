// bun qa/daylight.ts
// Daylight on the way down, without a GL context. How far an object can be
// seen is a different matter and has its rendered check in qa/browser/depth.ts.
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene, Texture, TextureLoader } from 'three'
import { daylight, openings, skyShare, tuned } from '../src/layers.ts'
import { Sea } from '../src/ocean.ts'
import { releaseTree } from '../src/scene.ts'
import { sites } from '../src/world.ts'

const outdoors = sites.filter(site => !site.pool && !site.indoor)
const free = outdoors.filter(site => !tuned(site))
// What the shaders leave of a bright display value.
const left = (site: (typeof sites)[number], depth: number) => {
  const { fade, gloom } = daylight(site, depth)
  return (1 - .77 * fade) * (1 - gloom)
}

// A lit pool keeps its lamps. The coasts and the cenote with a light of their
// own must not get a second loss on top of it.
for (const site of sites) if (site.pool || site.indoor || tuned(site)) for (let depth = 0; depth < 80; depth += 1.7)
  assert.equal(daylight(site, depth).gloom, 0, site.name)

// The light ebbs without a step, never comes back, and is untouched in the
// first metres where the surface scenes were matched.
for (const site of outdoors) {
  const deepest = Math.max(60, site.max)
  let last = left(site, 0)
  assert(Math.abs(last - 1) < 1e-4)
  for (let depth = .1; depth <= deepest; depth += .1) {
    const now = left(site, depth)
    assert(now > 0 && now <= last + 1e-9, site.name + ' brightens at ' + depth.toFixed(1) + ' m')
    assert(last - now < .011, site.name + ' darkens by a step at ' + depth.toFixed(1) + ' m')
    if (depth < 1) assert(now > .9999)
    last = now
  }
}

// Clear water is brighter than murky water at the same depth. A small opening
// takes away light that has nothing to do with the clarity of the water.
const ordered = free.filter(site => !openings[site.id]).sort((a, b) => a.vis - b.vis)
for (const depth of [12, 25, 40, 70]) ordered.forEach((site, i) => {
  if (i) assert(left(site, depth) >= left(ordered[i - 1], depth) - 1e-9, site.name + ' at ' + depth + ' m')
})
for (const id of Object.keys(openings)) {
  const { neck, radius } = openings[+id], site = sites[+id]
  assert.equal(site.id, +id)
  assert(skyShare(+id, neck) > .94, site.name)
  let last = 1.01
  for (let depth = neck; depth < 200; depth += 1) {
    const now = skyShare(+id, depth)
    assert(now < last && now > 0)
    last = now
  }
  // The rock sets in once the hole is narrower than the cone of the whole sky.
  assert(skyShare(+id, neck + 3 * radius) < .55, site.name)
  assert(left(site, neck + 3 * radius) < left({ ...site, id: 3 }, neck + 3 * radius))
}
const [clear, murky] = [sites[1], sites[19]].map(site => left(site, 40))
assert(clear > 1.6 * murky, 'Garda is as bright as Dahab at 40 m')

// The depth of the lens alone sets the light, so a replay can run either way.
{
  const load = TextureLoader.prototype.load
  TextureLoader.prototype.load = () => new Texture()
  const scene = new Scene(), camera = new PerspectiveCamera()
  try {
    for (const id of [1, 0, 12, 21, 30, 35]) {
      const sea = new Sea(scene, sites[id]), { u } = sea
      const at = (depth: number) => {
        camera.position.y = -depth
        sea.update(0, depth, camera)
        return [u.fade.value, u.gloom.value, u.tint.value.r, u.tint.value.g, u.tint.value.b, u.waterStain.value.z, +sea.top.visible]
      }
      const record: number[][] = []
      for (let depth = -1; depth < 90; depth += .05) {
        const now = at(depth), before = record.at(-1)
        // Lift a hidden ceiling out of the comparison. It gets its own below.
        if (before) now.slice(0, -1).forEach((v, k) => assert(Number.isFinite(v) && Math.abs(v - before[k]) < .012,
          sites[id].name + ' steps in value ' + k + ' at ' + depth.toFixed(2) + ' m'))
        record.push(now)
      }
      for (const i of [1700, 40, 1204, 0, 803, 1601]) assert.deepEqual(at(-1 + .05 * i).map(v => +v.toFixed(5)), record[i].map(v => +v.toFixed(5)))

      // The surface image stops being drawn only where it has faded below half
      // a step of the display, straight up and in every direction beyond.
      const hidden = record.findIndex(row => !row.at(-1))
      if (hidden < 0) continue
      const path = -1 + .05 * hidden - .4
      assert(Math.exp(-((path * u.fog.value * .8) ** 1.3)) * 255 < .55, sites[id].name + ' loses a visible surface')
      assert(record.slice(hidden).every(row => !row.at(-1)))
    }
  } finally {
    TextureLoader.prototype.load = load
    releaseTree(scene)
  }
}
console.log('Light left at 10, 20, 40 and 70 m, per cent of the display value')
for (const id of [1, 0, 42, 40, 34, 21, 19, 12, 35, 37])
  console.log(' ', sites[id].name.padEnd(18), [10, 20, 40, 70].filter(d => d <= Math.max(40, sites[id].max)).map(d => (100 * left(sites[id], d)).toFixed(0).padStart(3)).join(' '))
