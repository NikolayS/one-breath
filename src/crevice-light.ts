// Skylight and sun that reach into a small reef shelter, solved once as the
// scene is built. The animals on the ledge stand in one place, so their soft
// contact shadows need no shadow pass and no loop in the fragment shader.
import * as T from 'three'
import { V } from './ocean.ts'

const { sqrt, max, min, floor, ceil, cos, sin, abs } = Math

// The same refracted sun that draws the shafts and the caustics overhead.
export const reefSun = V(-.47, 1, -.26).normalize()

type Reach = { center: T.Vector3, radius: number, sun: T.Vector3, size?: number, rays?: number }

// Render the triangles to a depth map from each part of the sky, then ask
// which of those directions a point can still see.
export function creviceLight(pos: ArrayLike<number>, index: ArrayLike<number>, casts: (vertex: number) => boolean,
  { center, radius, sun, size = 128, rays = 15 }: Reach) {
  const count = pos.length / 3
  const px = new Float32Array(count), py = new Float32Array(count), pz = new Float32Array(count)
  const triangles: number[] = []
  for (let i = 0; i < index.length; i += 3) if (casts(index[i])) triangles.push(index[i], index[i+1], index[i+2])

  function view(d: T.Vector3) {
    const u = V(abs(d.y) > .9 ? 1 : 0, abs(d.y) > .9 ? 0 : 1, 0).cross(d).normalize(), v = d.clone().cross(u)
    const map = new Float32Array(size*size).fill(-9), scale = size/(2*radius)
    for (let i = 0; i < count; i++) {
      const x = pos[3*i]-center.x, y = pos[3*i+1]-center.y, z = pos[3*i+2]-center.z
      px[i] = (x*u.x+y*u.y+z*u.z+radius)*scale-.5
      py[i] = (x*v.x+y*v.y+z*v.z+radius)*scale-.5
      pz[i] = x*d.x+y*d.y+z*d.z
    }
    for (let i = 0; i < triangles.length; i += 3) {
      const a = triangles[i], b = triangles[i+1], c = triangles[i+2]
      const ax = px[a], ay = py[a], bx = px[b]-ax, by = py[b]-ay, cx = px[c]-ax, cy = py[c]-ay
      const area = bx*cy-by*cx
      if (abs(area) < 1e-9) continue
      const x0 = max(0, ceil(ax+min(0, bx, cx))), x1 = min(size-1, floor(ax+max(0, bx, cx)))
      const y0 = max(0, ceil(ay+min(0, by, cy))), y1 = min(size-1, floor(ay+max(0, by, cy)))
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const s = ((x-ax)*cy-(y-ay)*cx)/area, t = ((y-ay)*bx-(x-ax)*by)/area
        if (s < 0 || t < 0 || s+t > 1) continue
        const z = pz[a]+s*(pz[b]-pz[a])+t*(pz[c]-pz[a])
        if (z > map[y*size+x]) map[y*size+x] = z
      }
    }
    // Four comparisons around the texel soften the staircase of the map.
    return (x: number, y: number, z: number, bias: number) => {
      x -= center.x; y -= center.y; z -= center.z
      const s = (x*u.x+y*u.y+z*u.z+radius)*scale-.5, t = (x*v.x+y*v.y+z*v.z+radius)*scale-.5
      const depth = x*d.x+y*d.y+z*d.z+bias
      const i = floor(s), j = floor(t), f = s-i, g = t-j
      if (i < 0 || j < 0 || i >= size-1 || j >= size-1) return 1
      const k = j*size+i
      return (map[k] < depth ? (1-f)*(1-g) : 0)+(map[k+1] < depth ? f*(1-g) : 0)
        +(map[k+size] < depth ? (1-f)*g : 0)+(map[k+size+1] < depth ? f*g : 0)
    }
  }

  const sky = Array.from({ length: rays }, (_, i) => {
    // Even steps in height from just above the horizon to the zenith.
    const y = .1+.88*(i+.5)/rays, r = sqrt(1-y*y), a = i*2.39996
    const d = V(r*cos(a), y, r*sin(a))
    return { d, light: .35+.65*y, open: view(d) }
  })
  // The moving surface spreads the sun over a few degrees.
  const disc = [[0, 0], [.09, .02], [-.05, .08], [-.04, -.08]].map(([x, z]) =>
    view(sun.clone().add(V(x, 0, z)).normalize()))
  let full = 0
  for (const { d, light } of sky) full += d.y*light

  // Returns skylight on the surface (1 on open level ground) and sun.
  return (x: number, y: number, z: number, nx: number, ny: number, nz: number, bias = .0045): [number, number] => {
    x += nx*bias*.6; y += ny*bias*.6; z += nz*bias*.6
    let light = 0
    for (const ray of sky) {
      const facing = nx*ray.d.x+ny*ray.d.y+nz*ray.d.z
      if (facing > 0) light += facing*ray.light*ray.open(x, y, z, bias)
    }
    let direct = 0
    for (const open of disc) direct += open(x, y, z, bias)/disc.length
    return [light/full, direct]
  }
}

// Skylight in red and sun in green, with two channels to spare. The map covers
// the rectangle [x0, z0, width, depth] of the ledge, seen from above.
export function shadowMap(size: number, [x0, z0, w, d]: number[], sample: (x: number, z: number) => number[]) {
  const data = new Uint8Array(size*size*4)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const [sky, sun, more = 0, last = 1] = sample(x0+w*(i+.5)/size, z0+d*(j+.5)/size)
    data.set([sky, sun, more, last].map(v => 255*max(0, min(1, v))), 4*(j*size+i))
  }
  const map = new T.DataTexture(data, size, size)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Height of the drawn ledge, not of the function it was sampled from. Feet
// and shadows meet the triangles at both levels of detail.
export function surfaceUnder(pos: number[], index: number[]) {
  // Look only at the triangles that pass over the same small square.
  const bins = new Map<number, number[]>(), cell = .04
  const key = (i: number, j: number) => (i+500)*1000+j+500
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [3*index[i], 3*index[i+1], 3*index[i+2]]
    const x0 = floor(min(pos[a], pos[b], pos[c])/cell), x1 = floor(max(pos[a], pos[b], pos[c])/cell)
    const z0 = floor(min(pos[a+2], pos[b+2], pos[c+2])/cell), z1 = floor(max(pos[a+2], pos[b+2], pos[c+2])/cell)
    for (let u = x0; u <= x1; u++) for (let v = z0; v <= z1; v++) {
      const k = key(u, v), list = bins.get(k)
      if (list) list.push(a, b, c); else bins.set(k, [a, b, c])
    }
  }
  return (x: number, z: number) => {
    let best = -Infinity
    const list = bins.get(key(floor(x/cell), floor(z/cell))) ?? []
    for (let i = 0; i < list.length; i += 3) {
      const a = list[i], b = list[i+1], c = list[i+2]
      const ax = pos[a]-x, az = pos[a+2]-z, bx = pos[b]-x, bz = pos[b+2]-z, cx = pos[c]-x, cz = pos[c+2]-z
      const p = bx*cz-cx*bz, q = cx*az-ax*cz, r = ax*bz-bx*az, area = p+q+r
      if (abs(area) < 1e-12 || p*area < 0 || q*area < 0 || r*area < 0) continue
      best = max(best, (p*pos[a+1]+q*pos[b+1]+r*pos[c+1])/area)
    }
    return best
  }
}
