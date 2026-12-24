import { Dive } from '../../src/engine.ts'
import { fresh } from '../../src/equipment.ts'
import { DiveScene } from '../../src/scene.ts'
import { sites } from '../../src/world.ts'

// Compare the same patch of moving water on the left of the swimmer
// before and after a shader change. A soft, static sea could score
// perfectly for flicker, so report local contrast alongside the jumps.
export async function checkSwell(host: HTMLElement) {
  const lines: string[] = []
  const width = 216, height = 51, count = width * height
  const rgba = new Uint8Array(count * 4)
  const previous = new Uint8Array(count)
  const frames = 38
  const view = document.createElement('div')
  view.style.cssText = 'width:640px;height:340px'
  host.appendChild(view)
  try {
    for (const id of [31, 30]) {
      const site = sites[id]
      const dive = new Dive({ site, code: 'CWT', target: 10 })
      const world = new DiveScene(view, dive, { ...fresh(), sound: false, lighting: 'Daylight', quality: 'High', view: 0 })
      try {
        const { loaded, offshore } = world.horizon.texture
        const timeout = performance.now() + 15000
        while (!loaded.value || !offshore.value) {
          if (performance.now() > timeout) throw Error('Missing shore at ' + site.name)
          await new Promise(requestAnimationFrame)
        }
        const gl = world.renderer.getContext()
        world.renderer.setDrawingBufferSize(640, 340, 1)
        world.yaw = 5 * Math.PI / 4
        world.time = 2.5 - 1 / 24
        const changes = new Uint32Array(256)
        let contrast = 0
        for (let frame = 0; frame < frames; frame++) {
          await new Promise(requestAnimationFrame)
          world.render(1 / 24)
          gl.readPixels(16, 340 - 63 - height, width, height, gl.RGBA, gl.UNSIGNED_BYTE, rgba)
          if (gl.getError() !== gl.NO_ERROR || gl.drawingBufferWidth !== 640 || gl.drawingBufferHeight !== 340)
            throw Error('Unexpected water sample size or WebGL error')
          let sum = 0, squares = 0
          for (let i = 0; i < count; i++) {
            const j = 4 * i
            const value = Math.round(.21 * rgba[j] + .72 * rgba[j + 1] + .07 * rgba[j + 2])
            if (frame) changes[Math.abs(value - previous[i])]++
            previous[i] = value
            sum += value
            squares += value * value
          }
          contrast += Math.sqrt(squares / count - (sum / count) ** 2)
        }
        let total = 0
        const p99 = changes.findIndex(n => (total += n) >= .99 * count * (frames - 1))
        if (p99 < 1 || contrast < frames) throw Error('No visible moving waves at ' + site.name)
        lines.push(site.name + ' · 24 Hz · P99 brightness change ' + p99 +
          ' · mean contrast ' + (contrast / frames).toFixed(1))
      } finally {
        world.dispose()
      }
    }
  } finally {
    view.remove()
  }
  return lines.join('\n')
}
