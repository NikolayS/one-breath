// The page behind qa/picture.ts. One real scene at a time, seen from the
// diver's own eyes in any direction, and the pixels that came out of it.
import type { Mesh, ShaderMaterial, Texture } from 'three'
import { SurfaceSwim } from '../../src/drift.ts'
import { Dive, events } from '../../src/engine.ts'
import { fresh, loadout } from '../../src/equipment.ts'
import { demo, timeline } from '../../src/film.ts'
import { DiveScene } from '../../src/scene.ts'
import { sites } from '../../src/world.ts'
import type { Shot } from '../picture.ts'

const host = document.querySelector('main')!
const pause = (ms: number) => new Promise(done => setTimeout(done, ms))
let world: DiveScene, dive: Dive, film: ReturnType<typeof timeline>, open = ''

// Photographs arrive some frames after the scene.
function missing(surface: boolean) {
  const { loaded, offshore, forest } = world.horizon.texture
  let left = surface && !(loaded.value && offshore.value && (!world.horizon.canopy || forest.value)) ? 1 : 0
  world.scene.traverse(o => {
    for (const material of [(o as Mesh).material].flat()) for (const name of ['sky', 'stone', 'rock', 'grit']) {
      const picture = (material as ShaderMaterial)?.uniforms?.[name]?.value as Texture & { isDataTexture?: boolean }
      if (picture?.isTexture && !picture.isDataTexture && !picture.isRenderTargetTexture && !picture.image?.width) left++
    }
  })
  return left
}

async function shoot({ site: id, light = 'Daylight', quality = 'High', code = 'CWT', target = 30, depth, swim, up = false, torch = true, time = 12, yaw = 0, pitch = 0, zoom = 1 }: Shot) {
  const site = sites[id], line = Math.min(target, site.limit), surface = depth == null
  if (swim && !surface) throw Error('A free swim requires a surface view')
  const wanted = [id, light, quality, code, line, torch, !!swim].join()
  if (wanted !== open) {
    world?.dispose()
    const state = Object.assign(fresh(), { quality, view: 2, lighting: light, headTorch: torch })
    const { perks } = loadout(state, events[code])
    dive = new Dive({ site, code, target: line, perks })
    film = timeline(demo(code, id, line, perks))
    world = new DiveScene(host, dive, state)
    world.budget.sample = () => false
  }
  const { camera } = world
  world.framing = { free: true, yaw: 0, pitch: 0, orbit: 0, zoom }
  // Bearings from the middle of the shore, whatever the diver looks at.
  const face = () => (camera.rotation.set(pitch, -yaw, 0, 'YXZ'), camera)
  camera.rotateY = face
  camera.rotateX = () => camera
  if (surface) {
    film.sample(dive, -3)
    dive.phase = 'ready'
    dive.t = dive.d = dive.drive = dive.cycle = 0
    if (swim) {
      const [x, z] = swim, heading = Math.PI - yaw
      const drift = new SurfaceSwim(dive)
      if (Math.hypot(x, z) > drift.edge(x, z)) throw Error('Outside the swim area at ' + site.name)
      dive.drift = Object.assign(drift, { x, z, heading, gaze: heading, view: 2, eyes: true, age: time, away: 1 })
      // driftCamera turns about the vertical after placing the mask.
      camera.rotateOnWorldAxis = face
    }
  } else {
    let at = 0, least = Infinity
    for (let t = 0; t < film.finish; t += .1) {
      film.sample(dive, t)
      const miss = !!dive.up === up ? Math.abs(dive.d - depth) : Infinity
      if (miss < least) { least = miss; at = t }
    }
    film.sample(dive, at)
  }
  const draw = () => { world.time = time; world.render(0) }
  draw()
  if (wanted !== open) {
    let left = missing(surface), since = performance.now()
    while (left && performance.now() - since < 1500) {
      await pause(40)
      draw()
      const now = missing(surface)
      if (now !== left) { left = now; since = performance.now() }
    }
    if (surface && !world.horizon.texture.loaded.value) throw Error('No photograph at ' + site.name)
    open = wanted
  }
  draw()
  const gl = world.renderer.getContext(), { drawingBufferWidth: w, drawingBufferHeight: h } = gl
  const pixels = new Uint8Array(4 * w * h)
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
  if (gl.getError() !== gl.NO_ERROR) throw Error('WebGL error at ' + site.name)
  let text = ''
  for (let i = 0; i < pixels.length; i += 8192) text += String.fromCharCode(...pixels.subarray(i, i + 8192))
  return { w, h, fov: camera.fov, pixels: btoa(text) }
}
Object.assign(window, { shoot })
