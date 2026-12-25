// The first wet frame of every pool dive used to stop for a photograph.
// Drive the loader without a browser: decode off the page thread, send
// one image a frame, share what the GPU already holds and keep the
// picture on every fallback.
import assert from 'node:assert/strict'
import { ImageLoader, RepeatWrapping, Texture, TextureLoader } from 'three'

const page = globalThis as any
const width = 5, height = 150
// Every row carries its own number, so a flipped or missing strip shows.
const pixel = (x: number, row: number) => [row, x, 255 - row, 255]
const frames: Array<() => void> = []
const settle = async () => { for (let i = 0; i < 12; i++) await new Promise(r => setTimeout(r)) }
const frame = () => { for (const tick of frames.splice(0)) tick() }

// Three.js sends a source again whenever its version moves, or when a new
// handle asks for different sampling.
const uploads: Texture[] = []
const gpu = () => {
  const handles = new WeakMap<Texture, { __version?: number }>(), sources = new Map<string, number>(), rows = new Map<string, number>()
  const name = ({ source, wrapS, wrapT, minFilter, anisotropy, flipY, generateMipmaps }: Texture) =>
    [source.uuid, wrapS, wrapT, minFilter, anisotropy, flipY, generateMipmaps].join()
  return {
    // How many rows of the picture the GPU has for this handle.
    holds: (texture: Texture) => handles.has(texture) ? rows.get(name(texture)) : 0,
    initTexture(texture: Texture) {
      if (texture.version === 0 || handles.get(texture)?.__version === texture.version) return
      const { source } = texture, key = name(texture)
      if (sources.get(key) !== source.version) {
        uploads.push(texture)
        // The first upload fixes the size. A larger picture does not go in later.
        if (!rows.has(key)) rows.set(key, (source.data as { height: number }).height)
      }
      sources.set(key, source.version)
      handles.set(texture, { __version: texture.version })
    },
    properties: { get: (texture: Texture) => handles.get(texture) ?? {} },
  }
}
const renderer = gpu()
const requests: string[] = []
let online = true, open = 0
const bitmapOptions: unknown[] = []
page.ImageData ??= class {
  data: Uint8ClampedArray
  constructor(public width: number, public height: number) { this.data = new Uint8ClampedArray(4 * width * height) }
}
page.requestAnimationFrame = (tick: () => void) => frames.push(tick)
page.fetch = async (url: string) => {
  requests.push(url)
  if (!online) throw TypeError('Offline')
  return { ok: !url.includes('missing'), status: 404, blob: async () => ({}) }
}
page.createImageBitmap = async (_: unknown, options: unknown) => {
  bitmapOptions.push(options)
  open++
  return { width, height, close() { open-- } }
}
let decoded = 0, tallest = 0, unlock: (() => void) | undefined
page.Image = class {
  src = ''
  naturalWidth = width
  naturalHeight = height
  async decode() { decoded++ }
}
page.document = {
  createElement: () => {
    const strip = { width: 0, height: 0, rows: [] as number[], getContext: () => pen }
    let up = 0
    const pen = {
      setTransform: (a: number, b: number, c: number, d: number, e: number, f: number) => {
        assert.deepEqual([a, b, c, d, e], [1, 0, 0, -1, 0])
        up = f
      },
      drawImage: (_: unknown, sx: number, sy: number, sw: number, sh: number, dx: number, dy: number, dw: number, dh: number) => {
        assert.deepEqual([sx, sw, dx, dy, dw], [0, width, 0, 0, width])
        assert.equal(sh, dh, 'A strip must never be scaled')
        for (let y = 0; y < sh; y++) strip.rows[up - 1 - y] = sy + y
      },
      getImageData: (_x: number, _y: number, w: number, h: number) => {
        tallest = Math.max(tallest, h)
        const part = new page.ImageData(w, h)
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) part.data.set(pixel(x, strip.rows[y]), 4 * (y * w + x))
        return part
      },
    }
    return strip
  },
}
const agent = (value: string) => Object.defineProperty(page, 'navigator', { configurable: true, value: { userAgent: value } })
const chrome = 'Mozilla/5.0 (Macintosh) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const firefox = 'Mozilla/5.0 (Macintosh; rv:140.0) Gecko/20100101 Firefox/140.0'
const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const iphoneChrome = safari.replace('Version/18.0', 'CriOS/140.0.0.0')

const { sceneImage, shareImage, uploadWith } = await import('../src/scene-image.ts')

// Two photographs that finish together take two frames, and `ready` means
// that the picture is on the GPU.
uploadWith(renderer as any)
for (const [name, value] of Object.entries({ chrome, firefox })) {
  agent(value)
  uploads.length = 0
  const seen: string[] = []
  const a = sceneImage('assets/pool.webp', {}, () => { seen.push('a'); assert(uploads.includes(a)) })
  const b = sceneImage('assets/stone.webp', {}, () => seen.push('b'))
  assert(!a.image && a.flipY === false, 'The scene must be able to tell that nothing has arrived')
  await settle()
  assert.equal(uploads.length, 0, 'Uploads wait for a frame')
  frame()
  assert.deepEqual(seen, ['a'], name)
  frame()
  assert.deepEqual(seen, ['a', 'b'], name)
  frame()
  assert.deepEqual(uploads, [a, b], 'One upload each, never in the same frame')
  assert(a.image && b.image, 'Readiness checks still see an image')
  assert.equal(open, 0, 'Bitmaps go back once the GPU has them')
  a.dispose()
  b.dispose()
}
assert.deepEqual(bitmapOptions[0], { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' },
  'The bytes on the GPU must match those of an <img>')

// WebKit copies a decoded <img> in short strips, bottom row first. That
// includes Chrome on an iPhone.
for (const value of [safari, iphoneChrome]) {
  agent(value)
  const before = bitmapOptions.length, was = decoded
  let picture: { width: number, height: number, data: Uint8ClampedArray }
  const keep = renderer.initTexture
  renderer.initTexture = texture => { picture = texture.image as typeof picture; keep(texture) }
  const texture = sceneImage('assets/pool.webp')
  await settle()
  frame()
  renderer.initTexture = keep
  assert.equal(decoded, was + 1)
  assert.equal(bitmapOptions.length, before, 'WebKit makes bitmaps on the page thread')
  assert(tallest <= 64, 'A strip should take about a millisecond')
  assert.deepEqual([picture.width, picture.height], [width, height])
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++)
    assert.deepEqual([...picture.data.subarray(4 * (y * width + x), 4 * (y * width + x) + 4)], pixel(x, height - 1 - y))
  assert(texture.image !== picture, 'Free the 6 MB copy')
  texture.dispose()
}

// Changing gear builds the next scene before the last one closes. The new
// skin, sand and backdrop must be there in its first frame, without a
// download, a decode or an upload.
agent(chrome)
const stone = { wrapS: RepeatWrapping, wrapT: RepeatWrapping, anisotropy: 2 }
const worn = sceneImage('assets/stone.webp', stone)
await settle()
frame()
uploads.length = requests.length = 0
let ready = 0
const next = sceneImage('assets/stone.webp', stone, () => ready++)
assert(next !== worn && next.source === worn.source && next.image && next.anisotropy === 2)
assert.equal(ready, 0, 'The caller has not stored the result yet')
worn.dispose()
await settle()
frame()
assert.equal(ready, 1)
const third = sceneImage('assets/stone.webp', stone)
assert.equal(third.source, next.source, 'The next change of gear still finds it')
assert.deepEqual([uploads.length, requests.length], [0, 0])

// The cable hall asks for the same stone with other sampling.
const fine = sceneImage('assets/stone.webp', { ...stone, anisotropy: 1 })
assert(!fine.image && fine.source !== next.source, 'Sampling belongs to the upload')
await settle()
frame()
assert.deepEqual(uploads, [fine])

// Both rock faces at Dahab ask before the first answer arrives.
uploads.length = requests.length = 0
const [face, cliff] = [0, 1].map(() => sceneImage('assets/twice.webp', stone))
await settle()
assert.equal(requests.length, 1, 'The same photograph comes over the network twice')
frame()
frame()
assert(face.image && cliff.image && face !== cliff)
assert.deepEqual(uploads, [face], 'One photograph takes one place on the GPU')
assert.equal(open, 0)

// A plain clone sends the same photograph again.
uploads.length = 0
const { version } = face.source
const coast = shareImage(face)
assert(coast.source === face.source && face.source.version === version && !uploads.length)

// Nothing survives a lost graphics context.
uploadWith(gpu() as any)
const again = sceneImage('assets/stone.webp', stone)
assert(!again.image && again.source !== next.source)
await settle()
frame()
assert(uploads.includes(again))
uploadWith(renderer as any)
for (const texture of [next, third, fine, face, cliff, coast, again]) texture.dispose()

// Leaving before the download finishes must neither upload nor report.
uploads.length = 0
const left = sceneImage('assets/pool.webp', {}, () => assert.fail('The scene has closed'))
left.dispose()
await settle()
frame()
const late = sceneImage('assets/pool.webp', {}, () => assert.fail('The scene has closed'))
await settle()
late.dispose()
frame()
assert.equal(uploads.length, 0)
assert.equal(open, 0, 'A closed scene leaves no bitmap behind')

// The browser can take the graphics context and give it back. Three.js then
// sends every picture again, but the page has freed these. The diver's face
// in Tune kit turned black.
{
  let card = gpu(), shows = 0
  const canvas = new EventTarget()
  const shared = { domElement: canvas, initTexture: t => card.initTexture(t), properties: { get: t => card.properties.get(t) } }
  uploadWith(shared as any)
  const face = sceneImage('assets/complexion.webp', {}, () => shows++), sand = sceneImage('assets/sand.webp', stone)
  const closed = sceneImage('assets/closed.webp')
  const show = async () => { await settle(); for (let i = 0; i < 8; i++) frame() }
  await show()
  const copy = shareImage(face), twin = sceneImage('assets/sand.webp', stone)
  await show()
  closed.dispose()
  for (let time = 0; time < 2; time++) {
    const living = [face, copy, sand, twin]
    for (const texture of living) assert.equal(card.holds(texture), height)
    card = gpu()
    requests.length = 0
    canvas.dispatchEvent(new Event('webglcontextrestored'))
    // The view goes on drawing, and another one opens in the meantime.
    for (const texture of living) shared.initTexture(texture)
    const soon = sceneImage('assets/sand.webp', stone)
    await show()
    for (const texture of [...living, soon]) {
      shared.initTexture(texture)
      assert.equal(card.holds(texture), height, 'A picture is gone after the browser restored the 3D view')
      assert.equal(texture.image.height, 1, 'Free the 6 MB copy again')
    }
    assert(!requests.some(url => url.includes('closed')), 'A closed scene asks for nothing')
    soon.dispose()
  }
  assert.equal(shows, 3, 'A view that draws on demand hears about it')
  // Closed while the pictures are on their way back.
  canvas.dispatchEvent(new Event('webglcontextrestored'))
  for (const texture of [face, copy, sand, twin]) texture.dispose()
  uploads.length = 0
  await show()
  assert.deepEqual([uploads.length, open], [0, 0])
  uploadWith(renderer as any)
}

// The saved single-file game and an odd server can refuse fetch. A plain
// <img> still shows the picture there, right way up.
const original = ImageLoader.prototype.load, plain = TextureLoader.prototype.load
const image = { width, height } as HTMLImageElement
ImageLoader.prototype.load = function (_url, done) { done?.(image); return image }
for (const [path, connected] of [['assets/pool.webp', false], ['assets/missing.webp', true]] as const) {
  online = connected
  let ready = 0
  const texture = sceneImage(path, stone, () => ready++)
  await settle()
  assert(texture.image === image && texture.flipY && texture.version > 0 && ready === 1, path)
  assert.equal(texture.wrapS, RepeatWrapping)
}
ImageLoader.prototype.load = original

// Test rigs and very old browsers keep the Three.js loader.
let loads = 0
TextureLoader.prototype.load = function () { loads++; return new Texture() }
delete page.createImageBitmap
sceneImage('assets/pool.webp')
delete page.document
assert.equal(sceneImage('assets/pool.webp', stone).anisotropy, 2)
TextureLoader.prototype.load = plain
assert.equal(loads, 2)
console.log('Scene photographs decode in the background, upload one a frame and survive refits, exits and failed requests')
