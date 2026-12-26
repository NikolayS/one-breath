import * as T from 'three'
import { asset } from './media.ts'

// WebGL decodes an <img> on the page thread at every upload, and Three.js
// uploads a texture on first use. One of these photographs holds the page
// for 25 to 50 ms, even on a fast desktop. A pool's backdrop shows only
// underwater, so that pause fell on the frame where the lens met the water.
// Decode in the background, then upload while the diver is at the surface.
type Frame = ImageBitmap | ImageData
type Sampling = Partial<Pick<T.Texture, 'wrapS' | 'wrapT' | 'minFilter' | 'generateMipmaps' | 'anisotropy'>>
type Picture = { key: string, url: string, ready?: () => void }
// A photograph on its way to every handle that still wants it.
type Arrival = Picture & { wanted: () => T.Texture[], frame: Frame }
const arrivals: Arrival[] = []
const released = new WeakSet<T.Texture>()
// The newest handle on every photograph the GPU holds.
const shown = new Map<string, T.Texture>()
// Every handle whose pixels are only there.
const freed = new Map<T.Texture, Picture>()
const stripRows = 64
let renderer: T.WebGLRenderer, spent: ImageData

export function uploadWith(shared: T.WebGLRenderer) {
  renderer = shared
  shared.domElement?.addEventListener('webglcontextrestored', () => { if (renderer === shared) reload() })
}

// Like TextureLoader.load, but `ready` runs once the picture is on the GPU.
// Changing gear at the buoy builds the next scene before the last one
// closes. A photograph they share then has its image from the start.
// Sampling belongs to the upload, so don't change it on the result.
export function sceneImage(path: string, sampling: Sampling = {}, ready?: () => void): T.Texture {
  const url = asset(path)
  const decode = decoder()
  if (!decode) return Object.assign(new T.TextureLoader().load(url, ready), sampling)
  const key = url + JSON.stringify(sampling)
  const twin = shown.get(key)
  if (twin && uploaded(twin)) {
    if (ready) queueMicrotask(ready)
    const copy = shareImage(twin)
    free(copy, { key, url, ready })
    return keep(key, copy)
  }
  const texture = Object.assign(new T.Texture(), sampling)
  // Both kinds of frame already start with the bottom row.
  texture.flipY = false
  texture.addEventListener('dispose', () => released.add(texture))
  request({ key, url, ready }, () => released.has(texture) ? [] : [texture])
  return texture
}

function request(picture: Picture, wanted: () => T.Texture[]) {
  const { url, ready } = picture
  decoder()(url, () => wanted().length > 0).then(frame => {
    if (!frame) return
    arrivals.push({ ...picture, wanted, frame })
    if (arrivals.length === 1) requestAnimationFrame(deliver)
  }, () => {
    // Show the picture even where the page may not fetch or copy it.
    new T.ImageLoader().load(url, image => {
      const textures = wanted()
      for (const texture of textures) {
        texture.flipY = true
        texture.image = image
        texture.needsUpdate = true
      }
      if (textures.length) ready?.()
      // These keep their pixels.
      for (const texture of textures) freed.delete(texture)
    })
  })
}

// The browser took the graphics context and gave it back empty. Three.js
// sends every picture again, but of these it has only the stand-in. The
// first upload fixes the size, so hold it back until the picture is here.
function reload() {
  shown.clear()
  for (const texture of freed.keys()) texture.version = 0
  for (const source of new Set([...freed.keys()].map(texture => texture.source))) {
    const wanted = () => [...freed.keys()].filter(texture => texture.source === source)
    const textures = wanted(), { key, url } = freed.get(textures[0])
    request({ key, url, ready: () => { for (const texture of textures) freed.get(texture)?.ready?.() } }, wanted)
  }
}

function free(texture: T.Texture, picture: Picture) {
  if (!freed.has(texture)) texture.addEventListener('dispose', () => freed.delete(texture))
  freed.set(texture, picture)
}

// Another handle on the same pixels. A plain clone marks the shared source
// as new, and every handle then uploads the photograph again.
export function shareImage(texture: T.Texture) {
  const { source } = texture
  const { version } = source
  const copy = texture.clone()
  source.version = version
  renderer?.initTexture(copy)
  if (freed.has(texture)) free(copy, { ...freed.get(texture), ready: undefined })
  return copy
}

// One photograph a frame. A fast connection can finish them all together.
function deliver() {
  const { wanted, frame, ...picture } = arrivals[0], { key, ready } = picture
  try {
    const textures = wanted(), [texture, ...others] = textures
    if (!texture) return close(frame)
    const twin = shown.get(key)
    if (twin && uploaded(twin)) {
      // Two rock faces at one site asked for the same stone.
      for (const texture of textures) {
        texture.source = twin.source
        texture.version++
        renderer.initTexture(texture)
        if (!freed.has(texture)) free(texture, picture)
      }
      close(frame)
    } else {
      texture.image = frame
      texture.needsUpdate = true
      renderer?.initTexture(texture)
      if (uploaded(texture)) {
        for (const other of others) {
          other.version++
          renderer.initTexture(other)
        }
        // A phone needs those 6 MB more than an idle second copy does.
        texture.source.data = spent ??= new ImageData(1, 1)
        close(frame)
        if (!freed.has(texture)) free(texture, picture)
        keep(key, texture)
      }
    }
    ready?.()
  } finally {
    arrivals.shift()
    if (arrivals.length) requestAnimationFrame(deliver)
  }
}

// False again after the browser has lost the graphics context.
function uploaded(texture: T.Texture) {
  const sent = renderer?.properties.get(texture) as { __version?: number }
  return sent?.__version === texture.version
}

function keep(key: string, texture: T.Texture) {
  shown.set(key, texture)
  texture.addEventListener('dispose', () => {
    if (shown.get(key) === texture) shown.delete(key)
  })
  return texture
}

function close(frame: Frame) {
  if ('close' in frame) frame.close()
}

function decoder() {
  if (typeof document === 'undefined' || typeof Image === 'undefined' || typeof fetch === 'undefined') return
  // Every browser on an iPhone is WebKit, including Chrome.
  const agent = navigator.userAgent
  if (/AppleWebKit\//.test(agent) && !/Chrome\//.test(agent)) return Image.prototype.decode && copied
  return typeof createImageBitmap === 'function' ? bitmap : undefined
}

// Two rock faces at one site ask for the same stone at the same time. It
// comes over the network once.
const coming = new Map<string, Promise<Blob>>()
function download(url: string) {
  if (!coming.has(url)) coming.set(url, fetch(url).then(response => {
    if (!response.ok) throw Error(response.status + ' ' + url)
    return response.blob()
  }).finally(() => coming.delete(url)))
  return coming.get(url)
}

async function bitmap(url: string, wanted: () => boolean): Promise<Frame | undefined> {
  const file = await download(url)
  if (!wanted()) return
  return createImageBitmap(file, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' })
}

// WebKit makes bitmaps on the page thread and converts them once more for
// WebGL, which is slower than the <img>. It does decode an <img> in the
// background. Copy that frame out in strips of about a millisecond.
async function copied(url: string, wanted: () => boolean): Promise<Frame | undefined> {
  const image = new Image()
  image.src = url
  await image.decode()
  const { naturalWidth: width, naturalHeight: height } = image
  const strip = document.createElement('canvas')
  strip.width = width
  strip.height = stripRows
  const pen = strip.getContext('2d', { alpha: false, willReadFrequently: true })
  const frame = new ImageData(width, height)
  for (let y = 0; y < height; y += stripRows) {
    if (!wanted()) return
    const rows = Math.min(stripRows, height - y)
    pen.setTransform(1, 0, 0, -1, 0, rows)
    pen.drawImage(image, 0, height - y - rows, width, rows, 0, 0, width, rows)
    frame.data.set(pen.getImageData(0, 0, width, rows).data, 4 * width * y)
    await new Promise(resume => setTimeout(resume))
  }
  // Safari holds canvas memory until a collection. Give it back now.
  strip.width = strip.height = 0
  return frame
}
