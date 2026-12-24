import { Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, Vector4, WebGLRenderer } from 'three'
import { waterColumn } from '../../src/layers.ts'
import { Strata } from '../../src/strata.ts'

// Place the same light and dark reference card at two ranges. Measuring
// their difference isolates light from the card even in brightly lit fog.
export function cloudCheck() {
  const renderer = new WebGLRenderer({ antialias: false })
  const w = 240, h = 144
  renderer.setSize(w, h)
  const gl = renderer.getContext()
  const pixels = new Uint8Array(4 * w)
  const scene = new Scene(), camera = new PerspectiveCamera(45, w / h, .03, 80)
  const card = new Mesh(new PlaneGeometry(30, 30), new MeshBasicMaterial())
  scene.add(card)
  const u = {
    dusk: { value: 0 },
    torchSource: { value: new Vector4(0, 0, 0, 0) },
    torchAxis: { value: new Vector4(0, 0, -1, 6) },
  }
  const world = { scene, camera, renderer, state: { view: 2 }, time: 3, sea: { u } }
  const reports: string[] = []
  try {
    for (const id of [2, 35, 37]) {
      const profile = waterColumn(id)
      // Skip the real bank so no geometry can occlude the reference card.
      const layer = new Strata({ dive: { site: { id: -1 } } }, profile)
      const middle = profile.cloud + profile.width * .5
      function measure(depth: number, distance: number, reflectance: number) {
        card.material.color.setScalar(reflectance)
        camera.position.y = card.position.y = -depth
        card.position.z = -distance
        layer.render(world)
        gl.readPixels(0, h / 2, w, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
        let total = 0
        for (let i = 1; i < pixels.length; i += 4) total += pixels[i]
        return total / w
      }
      function signal(depth: number, distance: number) {
        return measure(depth, distance, .6) - measure(depth, distance, .1)
      }
      try {
        const initial = signal(middle - 4, 4)
        const near = signal(middle, .4)
        const distant = signal(middle, 4)
        const after = signal(middle + 4, 4)
        const day = measure(middle, 6, .05)
        u.dusk.value = 1
        const night = measure(middle, 6, .05)
        // Only water inside the torch cone should light up.
        u.torchSource.value.set(0, -middle, 0, 1)
        u.torchAxis.value.z = -1
        const lit = measure(middle, 6, .05)
        u.torchAxis.value.z = 1
        const away = measure(middle, 6, .05)
        u.torchSource.value.w = 0
        u.dusk.value = 0
        world.state.view = 0
        const tracking = signal(middle, 4)
        world.state.view = 2
        const report = 'Site ' + id + ' · card contrast above / near / far / below / tracking ' +
          [initial, near, distant, after, tracking].map(v => v.toFixed(1)).join(' / ') +
          ' · day / night / lit / away ' + [day, night, lit, away].map(v => v.toFixed(1)).join(' / ')
        reports.push(report)
        if (!(initial > near && near > distant && after > distant && tracking > distant &&
          night < day * .6 && lit > night + 5 && Math.abs(away - night) < 1) ||
          gl.getError() !== gl.NO_ERROR) throw Error(report)
      } finally {
        layer.dispose()
      }
    }
  } finally {
    card.material.dispose()
    card.geometry.dispose()
    renderer.dispose()
  }
  return reports.join('\n')
}
