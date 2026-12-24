import { Color, Vector3, WebGLRenderTarget } from 'three'
import { DiveScene } from '../../src/scene.ts'
import { Dive } from '../../src/engine.ts'
import { demo, timeline } from '../../src/film.ts'
import { fresh } from '../../src/equipment.ts'
import { sites } from '../../src/world.ts'

// Isolate the same shoreline material and eye pose as the real entry.
// A sliver of rock can otherwise hide behind the swimmer on one screen
// and appear to cut across the entire submerged image on another.
export async function waterline(host: HTMLElement, quality: string) {
  const reports: string[] = []
  for (const id of [1, 0]) {
    const site = sites[id]
    const d = new Dive({site, code:'CWT', target:10})
    const film = timeline(demo('CWT', id, 10))
    const world = new DiveScene(host, d, {...fresh(), quality, view:1})
    const {renderer:r, coastline, camera, sea, horizon} = world
    const {width, height} = r.domElement
    const target = new WebGLRenderTarget(width, height)
    const direct = new Uint8Array(width*height*4)
    const mirror = new Uint8Array(direct.length)
    const ray = new Vector3()
    const sky = r.getClearColor(new Color())
    const alpha = r.getClearAlpha()
    let exposed = 0, submerged = 0, missing = 0, leaking = 0
    try {
      if (!coastline) throw Error('Missing shore at ' + site.name)
      for (let i=0; i<16; i++) {
        const t = .46 + i/60
        film.sample(d,t)
        world.time = 3+t
        world.render(0)
        if (!horizon.prepareLens(world) || !coastline.visible) continue
        const plane = horizon.uniforms.lensPlane.value
        // Hold the eye still. The reflection pass is a positive control
        // because its copy of the shore must survive on both sides.
        r.setRenderTarget(target)
        r.setClearColor(0,0)
        for (const buffer of [direct, mirror]) {
          sea.u.mirrorPass.value = Number(buffer===mirror)
          r.render(coastline, camera)
          r.readRenderTargetPixels(target,0,0,width,height,buffer)
        }
        sea.u.mirrorPass.value = 0
        r.setRenderTarget(null)
        r.setClearColor(sky,alpha)
        for (let p=0; p<width*height; p++) {
          if (!mirror[4*p+3]) continue
          const x = (p%width+.5)/width, y = (Math.floor(p/width)+.5)/height
          ray.set(2*x-1,2*y-1,.5).unproject(camera).sub(camera.position).normalize()
          const level = plane.x*ray.x + plane.y*ray.y + plane.z*ray.z + plane.w
          // Meniscus ripples can deviate by up to 1.5 mm from the plane.
          if (level>.002) {
            exposed++
            if (!direct[4*p+3]) missing++
          } else if (level<-.002) {
            submerged++
            if (direct[4*p+3]) leaking++
          }
        }
      }
      const report = site.name + ' · ' + leaking + '/' + submerged +
        ' underwater leaks · ' + missing + '/' + exposed + ' missing in air'
      if (!exposed || !submerged || missing || leaking || r.getContext().getError()) throw Error(report)
      reports.push(report)
    } finally {
      target.dispose()
      world.dispose()
    }
    await new Promise(requestAnimationFrame)
  }
  return reports.join('\n')
}
