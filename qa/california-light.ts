// Run with bun qa/california-light.ts from the repository root.
// Light, shade and pictured plants of the Cove and Casino Point, without a GPU.
import assert from 'node:assert/strict'
import * as T from 'three'
import { lightMap, randGen, Sea, V } from '../src/ocean.ts'
import { canopyShade, ForestLight, slant } from '../src/forest-light.ts'
import { frondAtlas, frondReach } from '../src/frond-atlas.ts'
import { habitat } from '../src/habitat.ts'
import { landmarks } from '../src/landmarks.ts'
import { releaseTree } from '../src/scene.ts'
import { sites } from '../src/world.ts'
import { shader } from './shader.ts'

// The game sums the caustics as a short series. Trace the same rays the slow
// way, wave by wave, and compare every texel.
function checkCaustics() {
  const n = 384, k = 4, dim = n * k, random = randGen()
  const { data } = lightMap().image
  for (const channel of [0, 1]) {
    const hits = new Float32Array(n * n), dx = new Float32Array(dim), dy = new Float32Array(dim)
    const waves = Array.from({ length: 17 }, () => {
      const a = Math.round(random() * 10 - 5), b = Math.round(random() * 10 - 5) || (a ? 0 : 2)
      const height = .033 * n / (a * a + b * b) ** .85, phase = random() * Math.PI * 2
      return { a, b, row: Float32Array.from({ length: dim }, (_, x) => Math.sin(Math.PI * 2 * x / dim + phase) * height) }
    })
    for (let y = 0; y < dim; y++) {
      dx.fill(0)
      dy.fill(0)
      for (const { a, b, row } of waves) for (let x = 0; x < dim; x++) {
        const lift = row[(y * b + x * a + dim * 10) % dim]
        dx[x] += a * lift
        dy[x] += b * lift
      }
      for (let x = 0; x < dim; x++)
        hits[((y / k + dy[x] + n * 2) | 0) % n * n + ((x / k + dx[x] + n * 2) | 0) % n]++
    }
    for (let i = 0; i < hits.length; i++) {
      const level = Math.max(0, Math.min(1, (hits[i] / (k * k) - .42) * .23))
      assert.equal(data[4 * i + channel], Math.floor(255 * level), 'caustic texel ' + i)
    }
  }
}

// A leaf that touches the frame of its picture ends in a straight cut, and
// one that reaches the next picture shows up as a stray speck there.
function checkAtlas(low: boolean) {
  const { data, width: n } = frondAtlas(low).image
  assert.equal(n, low ? 256 : 512)
  const cover = (x: number, y: number) => data[4 * (y * n + x) + 3] / 255
  const share = (left: number, right: number, top: number, bottom: number) => {
    let sum = 0
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) sum += cover(x, y)
    return sum / (right - left) / (bottom - top)
  }
  const box = n / 4, found: number[] = []
  for (let column = 0; column < 2; column++) {
    const left = column * box, inset = Math.floor(box / 2 * (1 - .97 * frondReach))
    assert.equal(share(left, left + inset, 0, n), 0, 'frond clipped on its left')
    assert.equal(share(left + box - inset, left + box, 0, n), 0, 'frond clipped on its right')
    // The picture repeats along the stipe, so both ends have to meet.
    for (let x = left; x < left + box; x++)
      if (cover(x, 0) > .9 && data[4 * x + 2] > 200)
        assert(Math.max(cover(x - 1, n - 1), cover(x, n - 1), cover(x + 1, n - 1)) > .3, 'broken stipe')
    found.push(share(left, left + box, 0, n))
  }
  assert.equal(share(n / 2, n / 2 + 2, 0, n / 2) + share(n - 2, n, 0, n / 2) + share(n / 2, n, 0, 2) + share(n / 2, n, n / 2 - 2, n / 2), 0)
  found.push(share(n / 2, n, 0, n / 2))
  for (let kind = 0; kind < 4; kind++) {
    const left = n / 2 + kind % 2 * box, base = n / 2 + (kind >> 1) * box
    assert.equal(share(left, left + 2, base, base + box) + share(left + box - 2, left + box, base, base + box), 0)
    let foot = 0
    for (let x = left + Math.ceil(box * .4); x < left + box * .6; x++) foot = Math.max(foot, cover(x, base + 3))
    // The shader cuts the outline at this cover.
    assert(foot > .46, 'bush without a foot')
    for (const edge of [-.118 * n, .118 * n - 1]) {
      let cut = 0
      for (let y = base; y < base + box; y++) if (cover(Math.floor(left + box / 2 + edge), y) > .46) cut++
      assert(cut < box * .12, 'bush cut off at the side')
    }
    found.push(share(left, left + box, base, base + box))
  }
  return found
}

function build(id: number, target: number, low: boolean, zone?: number) {
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(57, 1, .05, 160)
  const site = sites[id]
  const world = {
    scene, camera, low, zone, dive: { site, target }, sea: new Sea(scene, site),
    renderer: undefined, canopyShade: undefined as ReturnType<typeof canopyShade> | undefined,
    shoreFloor: undefined as undefined | ((x: number, z: number) => number),
  }
  if (zone) habitat(world)
  else landmarks(world)
  scene.updateMatrixWorld()
  return world
}
type World = ReturnType<typeof build>
const forest = ({ scene }: World) => scene.getObjectByName('Giant kelp') as T.Mesh<T.BufferGeometry, T.ShaderMaterial>

// Leaves above a point, read from the map the way the shaders read it.
function thickness({ map, frame }: ReturnType<typeof canopyShade>, x: number, y: number, z: number) {
  const { data, width: n } = map.image
  const u = ((x + y * slant[0] - frame.x) * frame.z + .5) * n - .5, v = ((z + y * slant[1] - frame.y) * frame.z + .5) * n - .5
  const i = Math.floor(u), j = Math.floor(v)
  let sum = 0
  for (let layer = 0; layer < 4; layer++) {
    const depth = Math.max(0, Math.min(1, -y * frame.w - layer))
    for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
      const col = Math.max(0, Math.min(n - 1, i + a)), row = Math.max(0, Math.min(n - 1, j + b))
      sum += depth * (a ? u - i : 1 - u + i) * (b ? v - j : 1 - v + j) * data[4 * (row * n + col) + layer] / 255
    }
  }
  return 3.2 * sum
}

function checkShade(world: World) {
  const { canopyShade: shade, low, dive } = world
  const { data, width: n } = shade.map.image
  assert.equal(n, low ? 128 : 256)
  // Lookups outside the map repeat its last texel, and leaves outside it are
  // lost. Clear water has to surround the whole forest.
  const clear = Math.floor(.5 * shade.frame.z * n)
  assert(clear > 0)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++)
    if (Math.min(x, y, n - 1 - x, n - 1 - y) <= clear)
      for (let c = 0; c < 4; c++) assert.equal(data[4 * (y * n + x) + c], 0, 'shade cut off at the border')

  // Send real rays up along the sunbeams and count the leaves they meet.
  const { geometry } = forest(world), { blade } = geometry.attributes, index = geometry.index.array
  const leaves = new T.BufferGeometry()
  leaves.setAttribute('position', geometry.attributes.position)
  const modelled: number[] = []
  for (let i = 0; i < index.length; i += 3) if (blade.getY(index[i]) >= 0) modelled.push(index[i], index[i + 1], index[i + 2])
  leaves.setIndex(modelled)
  const mesh = new T.Mesh(leaves, new T.MeshBasicMaterial({ side: T.DoubleSide }))
  const own = canopyShade(geometry, dive.site.max + 3, low)
  const ray = new T.Raycaster(V(), V(-slant[0], 1, -slant[1]).normalize())
  const random = randGen(41), dark: number[] = [], bright: number[] = []
  for (let i = 0; i < 260; i++) {
    const [stem, y] = [Math.floor(random() * modelled.length), -8]
    // Half of the beams pass a leaf, the others start anywhere in the bay.
    const aim = i % 2 ? V().fromBufferAttribute(geometry.attributes.position as T.BufferAttribute, modelled[stem])
      : V(-9 + 14 * random(), y, -8 + 16 * random())
    const from = aim.clone().add(V(slant[0], -1, slant[1]).multiplyScalar(aim.y - y))
    ray.ray.origin.copy(from)
    const hits = ray.intersectObject(mesh).length
    ;(hits > 1 ? dark : hits ? [] : bright).push(thickness(own, from.x, from.y, from.z))
  }
  const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length
  assert(dark.length > 20 && bright.length > 20)
  assert(mean(dark) > 2.5 * mean(bright), `shade beside its leaves ${mean(dark)} ${mean(bright)}`)
  return mean(dark) / mean(bright)
}

// Pictures of plants have to stay where they pass for the real thing.
function checkPictures(world: World) {
  const { scene, shoreFloor, low, dive } = world
  const { position: p, blade, trait } = forest(world).geometry.attributes
  const ground = scene.children.filter(o => o instanceof T.InstancedMesh || o === scene.children.find(c => c instanceof T.Mesh && c.geometry instanceof T.PlaneGeometry))
  const park = dive.site.id === 39
  const at = V(), next = V(), ray = new T.Raycaster(V(), V(0, -1, 0))
  let fronds = 0, tips = 0, rafts = 0, bushes = 0, nearest = Infinity, looked = 0, covered = 0
  for (let i = 0; i < p.count; i++) {
    const hue = blade.getY(i)
    if (hue >= -1) continue
    at.fromBufferAttribute(p, i)
    const line = Math.hypot(at.x, at.z + .49)
    if (hue === -2) {
      nearest = Math.min(nearest, line - .7 * trait.getW(i))
      assert(at.y < -.08, 'a distant frond stands out of the water')
      // The last row of a strip narrows to the growing tip.
      if (blade.getX(i)) {
        assert(at.y > p.getY(i - 2) && !(blade.getY(i + 2) === -2 && p.getY(i + 2) > at.y), 'a tip below the top of its frond')
        tips++
      }
      if (blade.getY(i - 1) !== -2 || p.getY(i - 1) > at.y + 1) {
        assert(at.y < -shoreFloor(at.x, at.z), 'a distant frond floats above the bed')
        fronds++
      }
    } else if (hue === -3) {
      assert(at.y < -.008 && at.y > -.05 && line > 3.4 && !(park && at.x > -3.6), 'canopy over the lane')
      rafts++
    } else {
      assert.equal(hue, -4)
      if (blade.getX(i)) continue
      next.fromBufferAttribute(p, i + 2)
      const tall = next.distanceTo(at)
      assert(tall > .08 && tall < .75, 'low algae ' + tall + ' m tall')
      assert(!(park && Math.abs(at.x) < 2) && line > 1.05, 'algae below the plate')
      if (bushes++ % 6) continue
      ray.ray.origin.set(at.x, at.y + 3, at.z)
      const [hit] = ray.intersectObjects(ground, false)
      assert(hit && hit.point.y > at.y - .001, 'algae above the stone')
      looked++
      if (hit.point.y > at.y + tall / 2) covered++
    }
  }
  assert(fronds >= 12 && rafts === 9 * (low ? 9 : 17))
  // Seen from the line a distant plant is a bundle, not a single thin frond.
  assert(fronds >= (low ? 3 * 14 : 4 * 26), fronds + ' fronds in the distant forest')
  assert.equal(tips, 2 * fronds, 'a distant frond ends in a straight cut')
  // The deepest park station is a sand flat with few stones.
  assert(bushes / 2 >= (dive.target === 20 ? 10 : low ? 40 : 150), bushes / 2 + ' bushes')
  assert(covered <= looked * .1, `${covered} of ${looked} bushes inside a stone`)
  assert(nearest > 8, 'a flat picture within reach of the camera: ' + nearest)
  return fronds + rafts / 9 + bushes / 2
}

// A distant frond is flat. It must stand in the water like the plants around
// it and not turn after a lens that swims past, and one frond of every plant
// has to stay broad from wherever it is seen.
function checkBearings(world: World) {
  const { geometry: { attributes }, material } = forest(world), { position, blade, uv } = attributes
  const bend = shader(material.vertexShader, material.defines), unit = [0, 1, 2, 3].map(i => [0, 1, 2, 3].map(k => +(i === k)))
  world.sea.update(3, 6, world.camera)
  const place = (v: number, eye: T.Vector3): T.Vector3 => V(...bend(material.uniforms, {
    cameraPosition: eye.toArray(), viewMatrix: unit, modelMatrix: unit, modelViewMatrix: unit, projectionMatrix: unit, rootY: 0,
    ...Object.fromEntries(Object.entries(attributes).map(([name, a]) => [name, a.itemSize === 1 ? a.getX(v) : Array.from({ length: a.itemSize }, (_, i) => a.getComponent(v, i))])),
  }).vertex().P as [number, number, number])
  // The middle row of each strip, in the order of the plants.
  const strips: number[][] = []
  for (let i = 0; i < position.count; i += 2) if (blade.getY(i) === -2) {
    assert(uv.getY(i) < 0 && uv.getY(i + 1) > 0)
    if (!strips.length || blade.getY(i - 1) !== -2 || blade.getX(i - 1) === 1) strips.push([])
    strips.at(-1).push(i)
  }
  const bundle = world.low ? 3 : 4, shown = Array.from({ length: 12 }, () => [] as number[])
  assert.equal(strips.length % bundle, 0)
  let turned = 0
  strips.forEach((rows, n) => {
    const row = rows[rows.length >> 1], at = V().fromBufferAttribute(position as T.BufferAttribute, row)
    const across = shown.map((_, i) => {
      const eye = at.clone().add(V(4 * Math.cos(i * Math.PI / 6), .5, 4 * Math.sin(i * Math.PI / 6)))
      return place(row + 1, eye).sub(place(row, eye))
    })
    across.forEach((way, i) => {
      turned = Math.max(turned, way.angleTo(across[0]) * 180 / Math.PI)
      const view = V(Math.cos(i * Math.PI / 6), 0, Math.sin(i * Math.PI / 6))
      const broad = way.clone().cross(view).length() / across[0].length()
      if (n % bundle) shown[i][shown[i].length - 1] = Math.max(shown[i].at(-1), broad)
      else shown[i].push(broad)
    })
  })
  assert(turned < 1, `a distant frond turns ${turned.toFixed(0)}° with the camera`)
  const slim = Math.min(...shown.flat())
  assert(slim > .5, `a distant plant thins out to ${slim.toFixed(2)} of a frond`)
  return slim
}

// The leaves cut their outline into the coverage of a pixel. That must not
// reach the alpha of the canvas, and must not leak into the next object.
function checkMask(plants: T.Mesh) {
  const calls: boolean[][] = []
  const renderer = { getContext: () => ({ colorMask: (...x: boolean[]) => calls.push(x) }) }
  const hook = plants as unknown as Record<'onBeforeRender' | 'onAfterRender', (r: typeof renderer) => void>
  hook.onBeforeRender(renderer)
  hook.onAfterRender(renderer)
  assert.deepEqual(calls, [[true, true, true, false], [true, true, true, true]])
}

// The den and the pool stand on stones of their own. A renamed mesh or a lost
// switch would quietly leave those bare in the middle of a green reef.
function checkStones(world: World) {
  let reef: T.ShaderMaterial | undefined
  world.scene.traverse(o => { if (o instanceof T.Mesh && o.material.defines?.COVE_FLOOR) reef = o.material })
  for (const name of ['California spiny lobster', 'California rockpool']) {
    const { material } = world.scene.getObjectByName(name) as T.Mesh<T.BufferGeometry, T.ShaderMaterial>
    assert.equal(material.defines.REEF_COVER, 1, name + ' lost the cover of the reef')
    // Declared once and laid on once, where the stone gets its colour.
    assert.equal(material.fragmentShader.split('vec3 reefCover(').length, 2, name)
    assert.equal(material.fragmentShader.split('=reefCover(').length, 2, name)
    assert.equal(material.fragmentShader.split('col=reefRock(').length, 2, name)
    assert(material.uniforms.cover.value instanceof T.DataTexture, name)
    assert.equal(material.uniforms.cover, reef.uniforms.cover, name + ' wears the cover of another reef')
    assert(!material.fragmentShader.includes('.84*smoothstep(.68,.84,f)'), name + ' has a black skirt')
  }
}

function checkLight(world: World) {
  const { scene, sea, low, camera } = world
  const stranger = new T.ShaderMaterial({ uniforms: { sandyShelf: { value: 0 } } })
  scene.add(new T.Mesh(new T.PlaneGeometry(), stranger))
  const light = new ForestLight(world, world.canopyShade)
  let lit = 0
  const check = (m: T.ShaderMaterial) => {
    assert.equal(m.defines.FOREST_LIGHT, 1)
    assert.equal(m.uniforms.forestLight.value, light.field.texture)
    assert.equal(m.uniforms.canopyShade.value, world.canopyShade.map)
    assert.equal(m.uniforms.t, sea.u.t)
    lit++
  }
  scene.traverse(o => {
    if (o instanceof T.Mesh && o.material.uniforms?.sandyShelf === sea.u.sandyShelf) check(o.material)
  })
  assert(lit >= 5, 'reef, stones, plants, den and pool')
  assert(!stranger.defines.FOREST_LIGHT && !sea.u.forestLight)
  // Parts of the kit are made during the dive.
  check(sea.mat(0x222222))
  check(sea.laminate(0x181818, 0x00ffff, false))
  assert(!light.quad.material.uniforms.forestLight, 'the pass would read its own target')

  const initial = {}, renderer = {
    domElement: { width: 0, height: 0 }, calls: 0, active: initial as unknown,
    getRenderTarget: () => renderer.active,
    setRenderTarget: (target: unknown) => { renderer.active = target },
    render(quad: unknown) {
      assert(renderer.active === light.field && quad === light.quad)
      renderer.calls++
    },
  }
  const stage = { ...world, renderer }
  for (const [width, height] of [[390, 844], [844, 390], [3840, 2160]]) {
    renderer.domElement = { width, height }
    camera.aspect = width / height
    camera.updateProjectionMatrix()
    camera.position.set(1, -6, 3)
    camera.rotation.set(.57, renderer.calls * .56, -.35)
    light.render(stage, false)
    assert.equal(renderer.active, initial)
    const { width: w, height: h } = light.field
    assert(Math.max(w, h) <= (low ? 180 : 240) && Math.min(w, h) >= 60, `light buffer ${w} x ${h}`)
    assert(Math.abs(w / h - camera.aspect) < .03 * camera.aspect)
    assert.deepEqual(light.scale.toArray(), [1 / width, 1 / height])
    for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) {
      const ray = V(x, y, 1).applyMatrix4(light.axes).normalize()
      assert(ray.distanceTo(V(x, y, 1).unproject(camera).sub(camera.position).normalize()) < 1e-10)
    }
    // A lens above the water has no use for it.
    light.render(stage, true)
    assert.equal(light.scale.x, 0)
  }
  assert.equal(renderer.calls, 3)
  let freed = 0
  light.field.addEventListener('dispose', () => freed++)
  light.field.texture.addEventListener('dispose', () => assert.fail('shared field freed by the scene'))
  light.dispose()
  releaseTree(scene)
  assert.equal(freed, 1)
}

checkCaustics()
const [fine, coarse] = [checkAtlas(false), checkAtlas(true)]
fine.forEach((share, i) => {
  assert(share > .1 && share < .6, `picture ${i} covers ${share}`)
  assert(Math.abs(share - coarse[i]) < .05, `picture ${i} changes with the quality setting`)
})

const load = T.TextureLoader.prototype.load
let beams = Infinity, plants = 0, seen = 0, slim = 1
try {
  T.TextureLoader.prototype.load = () => new T.Texture()
  for (const low of [false, true]) for (const [id, target, zone] of [[30, 15], [39, 10], [39, 20], [39, 10, 4]]) {
    const world = build(id, target, low, zone)
    const shade = checkShade(world)
    const count = checkPictures(world)
    slim = Math.min(slim, checkBearings(world))
    checkMask(forest(world))
    if (target < 20) checkStones(world)
    // Patches of canopy dapple the water further down. The dive itself
    // starts in the sun, whatever stands around the line.
    for (let y = 0; y >= -7; y -= .5)
      assert(thickness(world.canopyShade, 0, y, -.49) < .1, 'the line is in the shade at ' + -y + ' m')
    beams = Math.min(beams, shade)
    plants += count
    seen++
    checkLight(world)
  }
  // No kelp, no forest light on the sand of the other California sites.
  for (const id of [31, 70]) for (const low of [false, true]) {
    const world = build(id, 10, low)
    assert(!world.canopyShade && !forest(world))
    world.scene.traverse(o => assert(!(o instanceof T.Mesh && o.material.uniforms?.cover), 'reef cover on the sand'))
    releaseTree(world.scene)
  }
} finally {
  T.TextureLoader.prototype.load = load
}
console.log('PASS · California light ·', seen, 'scenes ·', plants, 'pictured plants rooted, none turns with the lens · leaves shade their own beams', beams.toFixed(1), 'times more than open water')
