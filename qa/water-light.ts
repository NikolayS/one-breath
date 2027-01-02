// bun qa/water-light.ts
// Colour of the open water in every direction, from the shaders themselves.
import assert from 'node:assert/strict'
import { type BufferGeometry, type Mesh, PerspectiveCamera, Scene, type ShaderMaterial, Texture, TextureLoader } from 'three'
import { landmarks } from '../src/landmarks.ts'
import { common, Sea } from '../src/ocean.ts'
import { releaseTree } from '../src/scene.ts'
import { shelfWater } from '../src/shelf-light.ts'
import { sites } from '../src/world.ts'
import { shader } from './shader.ts'

const load = TextureLoader.prototype.load
TextureLoader.prototype.load = () => new Texture()
const failed: string[] = []
const expect = (fine: boolean, text: string) => { if (!fine) failed.push(text) }
const light = ([r, g, b]: number[]) => 255 * (.2126 * r + .7152 * g + .0722 * b)
const rgb = (c: number[]) => '(' + c.map(v => Math.round(255 * v)).join(', ') + ')'
const mean = (list: number[][]) => list[0].map((_, i) => list.reduce((t, c) => t + c[i], 0) / list.length)

// What the diver sees around the horizon at one angle above or below it. An
// average of many bearings leaves the shafts of sunlight out of the reading.
const water = shader(common)
const lens = (depth: number) => ({ cameraPosition: [0, -depth, 0], gl_FragCoord: [0, 0, 0, 1],
  viewMatrix: [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]] })
function look(id: number, depth: number, hour = 0, sea = new Sea(new Scene(), sites[id])) {
  const camera = new PerspectiveCamera()
  camera.position.y = -depth
  sea.evening = sea.u.dusk.value = hour
  sea.update(3, depth, camera)
  const run = water(sea.u, lens(depth))
  return (degrees: number) => {
    const pitch = degrees * Math.PI / 180
    return mean(Array.from({ length: 8 }, (_, i) =>
      run.underwater([Math.cos(pitch) * Math.cos(i * Math.PI / 4 + .3), Math.sin(pitch), Math.cos(pitch) * Math.sin(i * Math.PI / 4 + .3)])))
  }
}

// Follow a sun ray backwards through the opening from below. A ray
// blocked by the throat at Dean's still sees the sky in the wide
// basin at Belize. Overcast skies must take out the bright shafts.
{
  const lightAt = (id: number, cover: number) => {
    const scene = new Scene()
    const sea = new Sea(scene, { ...sites[id], weather: { cover } })
    const run = water(sea.u, lens(6))
    const lit = run.rimSun([0,0], 30)
    const shade = run.rimSun([-20,-20], 30)
    const sun = light(run.daylight([-.54, .8, -.26], 9))
    releaseTree(scene)
    return { lit, shade, sun }
  }
  const deans = lightAt(0, 0), belize = lightAt(42, 0)
  assert(deans.lit > .99 && deans.shade < .01 && belize.shade > .99)
  assert(deans.sun > 1.2 * lightAt(0, 100).sun, 'No change in shafts with cloud cover')
}

// Water sends light back up. Looking down into a clear sea the display value
// is about half of the value level with the eye, and a deeper blue. The
// radiance from below is a few times smaller than the one from the side:
// https://www.oceanopticsbook.info/view/light-and-radiometry/visualizing-radiances
function upwelling() {
  // Kelp forests, caves and the shelf at the Shores have a light of their own.
  const open = sites.filter(site => !site.pool && !site.indoor && site.feature !== 'canyon' && !['kelp', 'lake', 'cenote'].includes(site.water))
  assert(open.length > 25)
  for (const site of open) for (const depth of [6, 25]) {
    const at = look(site.id, depth), level = at(0), down = at(-80), where = `${site.name} at ${depth} m: `
    const share = light(down) / light(level)
    expect(share > .45 && share < .8, where + `down ${rgb(down)} is ${(100 * share).toFixed(0)}% of level ${rgb(level)}`)
    expect(down[2] / down[1] > level[2] / level[1] - .02, where + 'the light from below is not as blue as the light from the side')
    // No band. The fall is spread over the whole lower half of the view.
    const steps = Array.from({ length: 10 }, (_, i) => light(at(-8 * i)) - light(at(-8 * i - 8)))
    expect(steps.every(step => step > -.3), where + 'brighter further down')
    expect(Math.max(...steps) < .36 * (light(level) - light(down)) + .5, where + 'most of the light goes within 8 degrees')
  }
  // The same light still ends with depth and with the day.
  for (const id of [0, 1, 5, 42]) {
    const [near, mid, far] = [6, 30, 75].map(depth => light(look(id, depth)(-80)))
    expect(near > 1.5 * mid && mid > 1.5 * far && far < 14, `${sites[id].name} down at 6, 30 and 75 m: ${[near, mid, far].map(v => v.toFixed(0)).join(', ')}`)
    const night = look(id, 6, 1)
    expect(light(night(-80)) < 11 && light(night(0)) < 22, `${sites[id].name} at night: down ${rgb(night(-80))}, level ${rgb(night(0))}`)
  }
}

// Clear Red Sea water keeps blue light far down: about 4% of it goes with each
// metre. At 50 m the mouth of the Blue Hole is still a soft bright patch right
// overhead, and the pale reef around it lights the water at its sides.
function blueHole() {
  const at = look(1, 50), up = at(88), level = at(0), rows = [20, 35, 50, 77].map(depth => look(1, depth))
  console.log('  Blue Hole at 50 m · up', rgb(up), ' 35° off', rgb(at(55)), ' level', rgb(level), ' up at 20, 35 and 77 m', [0, 1, 3].map(i => rgb(rows[i](88))).join(' '))
  expect(light(up) > 58 && light(up) < 100 && up[2] > 1.6 * up[1], 'Blue Hole overhead at 50 m ' + rgb(up))
  expect(light(at(55)) < .62 * light(up), 'no patch of light over the Blue Hole: ' + rgb(at(55)) + ' beside ' + rgb(up))
  expect(light(level) > 18 && light(level) < .4 * light(up), 'Blue Hole beside the diver at 50 m ' + rgb(level))
  rows.forEach((row, i) => { if (i) for (const pitch of [0, 45, 88])
    expect(light(row(pitch)) < .85 * light(rows[i - 1](pitch)), `Blue Hole ${pitch}° hardly darkens to ${[20, 35, 50, 77][i]} m`) })
  expect(light(rows[3](0)) < 13, 'Blue Hole beside the diver at 77 m ' + rgb(rows[3](0)))
}

// The Shores integrates its light in a buffer of its own.
const shelf = shader(shelfWater)
function shores(depth: number, hour = 0, time = 3) {
  const camera = new PerspectiveCamera(), sea = new Sea(new Scene(), sites[31])
  camera.position.y = -depth
  sea.evening = sea.u.dusk.value = hour
  sea.update(time, depth, camera)
  return (direction: number[]) => shelf({ ...sea.u, forecast: { value: 0 }, eye: { value: camera.position } }, { forecast: [0, 0], gl_FragCoord: [0, 0, 0, 1], direction }).pixel().slice(0, 3) as number[]
}
const around = (pitch: number, view: (rd: number[]) => number[], turns = 12) => mean(Array.from({ length: turns }, (_, i) => {
  const a = pitch * Math.PI / 180, b = 2 * Math.PI * i / turns
  return view([Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)])
}))

// The low sun reddens the first metres only. Green water takes the red out
// before it takes the green, so at 8 m the evening is a dim blue green. It is
// darker than the clearer water off Catalina at the same hour.
function shoresDusk() {
  const at = shores(8, .53), top = shores(1.5, .53), night = shores(8, 1)
  const kelp = shader(common, { FOREST_LIGHT: 1 }), sea = new Sea(new Scene(), sites[39]), camera = new PerspectiveCamera()
  camera.position.y = -8
  sea.evening = sea.u.dusk.value = .53
  sea.update(3, 8, camera)
  const casino = around(0, kelp(sea.u, { ...lens(8), canopyShade: () => [0, 0, 0, 0], forestLight: () => [0, 0, 0, 1], canopyFrame: [0, 0, 1, 1], forestScale: [0, 0], forestReach: [1, 2, 3] }).openWater)
  for (const pitch of [-40, 0, 45, 80]) {
    const c = around(pitch, at)
    expect(c[0] < .62 * c[1] && c[2] > .85 * c[1] && c[2] < 1.3 * c[1], `La Jolla Shores at dusk, 8 m, ${pitch}°: ${rgb(c)} is not a blue green`)
    expect(light(c) < 48 && light(c) > 14, `La Jolla Shores at dusk, 8 m, ${pitch}°: ${rgb(c)} is ${light(c).toFixed(0)} bright`)
  }
  const level = around(0, at), up = around(60, top)
  console.log('  La Jolla Shores at dusk, 8 m · level', rgb(level), ' up', rgb(around(60, at)), ' up at 1.5 m', rgb(up), ' Casino Point level', rgb(casino))
  expect(light(level) < light(casino), `La Jolla Shores at dusk ${rgb(level)} is brighter than Casino Point ${rgb(casino)}`)
  expect(up[0] / up[1] > 1.4 * level[0] / level[1], 'no warm light left at the surface ' + rgb(up))
  expect(light(around(0, night)) < 24, 'La Jolla Shores at night ' + rgb(around(0, night)))
}

// Six metres of visibility leave an even haze. Any pattern that spans a good
// part of the view turns the water into a painted dome with grain and rings.
// Take the smooth gradient out of a picture and measure what is left. A
// polynomial of the fifth order follows the light, but no ring or strand.
function shoresHaze() {
  const w = 60, h = 36, worst: [number, string] = [0, '']
  const terms = Array.from({ length: w * h }, (_, i) => {
    const x = 2 * (i % w + .5) / w - 1, y = 2 * (Math.floor(i / w) + .5) / h - 1
    const row = []
    for (let a = 0; a < 6; a++) for (let b = 0; a + b < 6; b++) row.push(x ** a * y ** b)
    return row
  })
  // Make the terms independent once. Then each picture needs one pass.
  const basis: number[][] = []
  terms[0].forEach((_, k) => {
    const column = terms.map(row => row[k])
    for (let again = 0; again < 2; again++) for (const other of basis) {
      const share = other.reduce((t, v, i) => t + v * column[i], 0)
      other.forEach((v, i) => { column[i] -= share * v })
    }
    const size = Math.hypot(...column)
    basis.push(column.map(v => v / size))
  })
  for (const depth of [4, 10, 17]) {
    const at = shores(depth, 0, 20 + depth)
    for (const yaw of [0, 1.2, 2.4, 3.6, 4.8]) for (const pitch of [0, .2]) {
      const picture = Array.from({ length: w * h }, (_, i) => {
        // A lens of 52 degrees from top to bottom.
        const x = (i % w + .5 - w / 2) / h * .975, y = (h / 2 - .5 - Math.floor(i / w)) / h * .975
        const up = y * Math.cos(pitch) + Math.sin(pitch), ahead = Math.cos(pitch) - y * Math.sin(pitch), l = Math.hypot(x, up, ahead)
        return light(at([(x * Math.cos(yaw) - ahead * Math.sin(yaw)) / l, up / l, (-x * Math.sin(yaw) - ahead * Math.cos(yaw)) / l]))
      })
      const rest = picture.slice()
      for (const column of basis) {
        const share = column.reduce((t, v, i) => t + v * picture[i], 0)
        column.forEach((v, i) => { rest[i] -= share * v })
      }
      const contrast = 100 * Math.sqrt(rest.reduce((t, v, i) => t + (v / picture[i]) ** 2, 0) / rest.length)
      if (contrast > worst[0]) { worst[0] = contrast; worst[1] = `at ${depth} m, ${Math.round(yaw * 57.3)}° round and ${Math.round(pitch * 57.3)}° up` }
    }
  }
  console.log('  La Jolla Shores · grain in the haze', worst[0].toFixed(2) + '% ' + worst[1], ' level at 4, 10 and 17 m', [4, 10, 17].map(depth => rgb(around(0, shores(depth)))).join(' '))
  expect(worst[0] < 1, `La Jolla Shores has a pattern of ${worst[0].toFixed(1)}% in open water ${worst[1]}`)
}

// Children's Pool has a pale bottom of coarse sand a few metres under the plate.
// At noon it stands out from the water and is brighter than anything around
// it but the surface.
function casaSand() {
  const scene = new Scene(), sea = new Sea(scene, sites[70])
  const world = { scene, camera: new PerspectiveCamera(), low: true, dive: { site: sites[70], target: 10 }, sea,
    bed: undefined as Mesh<BufferGeometry, ShaderMaterial> | undefined, shoreFloor: undefined as undefined | ((x: number, z: number) => number) }
  landmarks(world)
  const at = look(70, 9, 0, sea), { uniforms, defines, fragmentShader } = world.bed.material, paint = shader(fragmentShader, defines)
  const sand = (range: number) => mean(Array.from({ length: 24 }, (_, i) => {
    const x = range * Math.cos(i * 2.4), z = range * Math.sin(i * 2.4), y = -world.shoreFloor(x, z)
    const run = paint({ ...uniforms, grit: { value: () => [.5, .5, .5, 1] } }, { ...lens(9), P: [x, y, z], N: [0, 1, 0], vUv: [1, 0],
      driftBed: [x, z, i % 5 / 4, i % 7 / 6], grains: [i % 3 / 2, i % 4 / 3] })
    return run.pixel().slice(0, 3)
  }))
  const near = sand(.8), away = sand(5.5), below = at(-75)
  console.log('  Children’s Pool at 9 m · sand below', rgb(near), ' 6 m away', rgb(away), ' water', rgb(below), 'to', rgb(at(0)))
  expect(light(near) > 92 && near[0] > .25, 'sand at noon ' + rgb(near))
  expect(near[1] > near[0] && near[1] > near[2] && near[1] - near[2] < .14, 'sand is not a grey green ' + rgb(near))
  expect(light(near) > 1.35 * light(below), 'sand ' + rgb(near) + ' is lost in the water ' + rgb(below))
  expect(light(away) < light(near) - 8 && light(away) > light(below), 'sand 6 m away ' + rgb(away))
  releaseTree(scene)
}

// Giant kelp is golden brown. Its brown pigment hides the green one, and a
// blade with the sun behind it glows like amber. The water between the lens
// and the plant takes that away over metres, not at once.
const hue = ([r, g, b]: number[]) => {
  const top = Math.max(r, g, b), span = top - Math.min(r, g, b) || 1e-9
  return (60 * (top === r ? (g - b) / span : top === g ? 2 + (b - r) / span : 4 + (r - g) / span) + 360) % 360
}
function kelpGold(id: number, faded: number) {
  const scene = new Scene(), camera = new PerspectiveCamera(), sea = new Sea(scene, sites[id])
  const world: any = { scene, camera, low: false, dive: { site: sites[id], target: 15 }, sea }
  landmarks(world)
  const { geometry: { attributes, index }, material } = scene.getObjectByName('Giant kelp') as Mesh<BufferGeometry, ShaderMaterial>
  const defines = { ...material.defines, FOREST_LIGHT: 1 }, bend = shader(material.vertexShader, defines), paint = shader(material.fragmentShader, defines)
  const uniforms = { ...material.uniforms, canopyShade: { value: world.canopyShade.map }, canopyFrame: { value: world.canopyShade.frame } }
  camera.position.y = -6
  sea.update(3, 6, camera)
  const unit = [0, 1, 2, 3].map(i => [0, 1, 2, 3].map(k => +(i === k)))
  const blades: number[] = []
  for (let i = 0; i < index.count; i += 3) {
    const v = index.getX(i), kind = attributes.blade.getY(v), y = attributes.position.getY(v)
    if (kind >= 0 && kind <= 1 && attributes.trait.getX(v) && y < -2 && y > -9) blades.push(i)
  }
  // The same leaves of the forest, from a lens at each of these distances.
  const read = (range: number) => {
    const seen: Record<string, number[][]> = { sunlit: [], glowing: [], shaded: [] }
    for (let k = 0; k < 700; k++) {
      const first = blades[Math.floor((k + .5) * blades.length / 700)], turn = 2.4 * k
      const corners = [0, 1, 2].map(i => index.getX(first + i)), at = [0, 1, 2].map(i => attributes.position.getComponent(corners[0], i))
      const eye = [at[0] + range * Math.cos(turn), Math.min(-1, at[1] - .3 * range * Math.sin(3 * k)), at[2] + range * Math.sin(turn)]
      const given = { cameraPosition: eye, viewMatrix: unit, modelMatrix: unit, modelViewMatrix: unit, projectionMatrix: unit, normalMatrix: unit.slice(0, 3).map(c => c.slice(0, 3)),
        gl_FragCoord: [0, 0, 0, 1], forestLight: () => [0, 0, 0, 1], forestScale: [0, 0], forestReach: [3, 7, 15] }
      const points = corners.map(v => bend(uniforms, { ...given, rootY: 0, ...Object.fromEntries(['position', 'normal', 'uv', 'blade', 'trait', 'rootY'].filter(n => attributes[n])
        .map(n => [n, attributes[n].itemSize === 1 ? attributes[n].getX(v) : Array.from({ length: attributes[n].itemSize }, (_, i) => attributes[n].getComponent(v, i))])) }).vertex())
      const middle = Object.fromEntries(['P', 'N', 'vUv', 'hue', 'lateral', 'tissue', 'veil', 'haze', 'key'].map(n =>
        [n, Array.isArray(points[0][n]) ? mean(points.map(p => p[n])) : (points[0][n] + points[1][n] + points[2][n]) / 3]))
      const sight = (middle.P as number[]).map((v, i) => v - eye[i]), sun = (-.5108 * sight[0] + .6915 * sight[1] - .5108 * sight[2]) / Math.hypot(...sight)
      const run = paint(uniforms, { ...given, ...middle }), direct = run.sunPatch(middle.P)
      const group = direct < .14 ? 'shaded' : direct < .32 ? '' : sun > .45 ? 'glowing' : sun < .1 ? 'sunlit' : ''
      if (!group) continue
      try { seen[group].push(run.pixel().slice(0, 3)) }
      catch (e) { if ((e as Error).message !== 'discard') throw e }
    }
    return Object.fromEntries(Object.entries(seen).map(([name, list]) => (assert(list.length > 7, `${list.length} ${name} leaves`), [name, mean(list)])))
  }
  const [near, next, far] = [3, 6, faded].map(read), open = paint(uniforms, { ...lens(6), canopyShade: () => [0, 0, 0, 0] }).openWater([0, 0, -1]) as number[]
  const say = (all: Record<string, number[]>) => Object.entries(all).map(([name, c]) => `${name} ${rgb(c)} ${hue(c).toFixed(0)}°`).join('  ')
  console.log(`  Kelp at ${sites[id].name} · 3 m`, say(near), '\n    6 m', say(next), `\n    ${faded} m`, say(far), ' water', rgb(open))
  const name = 'kelp at ' + sites[id].name
  expect(hue(near.sunlit) > 36 && hue(near.sunlit) < 50, `sunlit ${name} from 3 m ${say(near)}`)
  expect(light(near.sunlit) > 85 && light(near.sunlit) < 150, `sunlit ${name} from 3 m ${rgb(near.sunlit)}`)
  expect(hue(near.glowing) > 34 && hue(near.glowing) < 48 && light(near.glowing) > light(near.sunlit), `glowing ${name} from 3 m ${say(near)}`)
  expect(hue(near.shaded) < 52 && near.shaded[0] > near.shaded[1], `shaded ${name} from 3 m ${say(near)}`)
  expect(light(near.shaded) < .8 * light(near.sunlit), `no shade in the ${name}`)
  expect(hue(next.shaded) < 68 && hue(next.sunlit) < 62, `${name} from 6 m ${say(next)}`)
  for (const c of Object.values(far)) expect(c[2] > c[0] && Math.hypot(...c.map((v, i) => v - open[i])) < .15, `${name} from ${faded} m ${rgb(c)} stands out of the water ${rgb(open)}`)
  releaseTree(scene)
}

try {
  upwelling()
  blueHole()
  casaSand()
  shoresDusk()
  shoresHaze()
  kelpGold(30, 12)
  kelpGold(39, 15)
} finally {
  TextureLoader.prototype.load = load
}
for (const id of [0, 1, 5, 28, 43, 70]) {
  const at = look(id, 6)
  console.log(' ', sites[id].name.padEnd(20), 'level', rgb(at(0)), ' down', rgb(at(-80)), ` ${(100 * light(at(-80)) / light(at(0))).toFixed(0)}%`)
}
assert(!failed.length, failed.length + ' readings of the water are off\n  ' + failed.slice(0, 12).join('\n  '))
