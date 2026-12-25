// Skylight and sun that reach into a small reef shelter, solved once as the
// scene is built. The animals on the ledge stand in one place, so their soft
// contact shadows need no shadow pass and no loop in the fragment shader.
import * as T from 'three'
import { V } from './ocean.ts'

const { sqrt, max, min, floor, ceil, cos, sin, abs } = Math

// The same refracted sun that draws the shafts and the caustics overhead.
export const reefSun = V(-.47, 1, -.26).normalize()

type Reach = { center: T.Vector3, radius: number, sun: T.Vector3 }
// Points that ask for light, six numbers each: the place, already lifted off
// its own surface, and the normal there.
export type Spots = { at: Float32Array, bias: number, sky: Float32Array, sun: Float32Array }
export const spots = (count: number, bias: number): Spots =>
  ({ at: new Float32Array(6*count), bias, sky: new Float32Array(count), sun: new Float32Array(count) })
export function place({ at, bias }: Spots, i: number, x: number, y: number, z: number, nx: number, ny: number, nz: number) {
  const lift = .6*bias
  i *= 6
  at[i] = x+nx*lift; at[i+1] = y+ny*lift; at[i+2] = z+nz*lift
  at[i+3] = nx; at[i+4] = ny; at[i+5] = nz
}

// How a triangle blocks light. Faces of a closed body that look away from the
// light can never be the nearest ones, so only open sheets keep both sides.
// Fine parts are thinner than a texel of the sky and block only the sun.
export const enum Cast { None, Closed, Open, Fine }
export function casters(index: Uint16Array, cast: (vertex: number) => Cast) {
  const lists: number[][] = [[], [], [], []]
  for (let i = 0; i < index.length; i += 3) lists[cast(index[i])].push(index[i], index[i+1], index[i+2])
  return lists.map(list => new Uint16Array(list))
}

// The three inner loops stand alone and take plain numbers, so that browsers
// compile them once, on the first ledge.
function project(pos: Float32Array, first: number, frame: Float64Array, px: Float32Array, py: Float32Array, pz: Float32Array) {
  const ux = frame[0], uz = frame[2], uo = frame[3], vx = frame[4], vy = frame[5], vz = frame[6], vo = frame[7]
  const dx = frame[8], dy = frame[9], dz = frame[10], lift = frame[11]
  for (let i = 0, k = 3*first; i < px.length; i++, k += 3) {
    const x = pos[k], y = pos[k+1], z = pos[k+2]
    px[i] = x*ux+z*uz+uo
    py[i] = x*vx+y*vy+z*vz+vo
    pz[i] = x*dx+y*dy+z*dz+lift
  }
}
function draw(list: Uint16Array, first: number, both: boolean, px: Float32Array, py: Float32Array, pz: Float32Array, map: Float32Array, size: number) {
  for (let i = 0; i < list.length; i += 3) {
    const a = list[i]-first, b = list[i+1]-first, c = list[i+2]-first
    const ax = px[a], ay = py[a], bx = px[b]-ax, by = py[b]-ay, cx = px[c]-ax, cy = py[c]-ay
    const area = bx*cy-by*cx
    if (area < 1e-9 && (!both || area > -1e-9)) continue
    // Most triangles of an animal fall between the texels and stop here.
    let low = ay+(by < cy ? by < 0 ? by : 0 : cy < 0 ? cy : 0), high = ay+(by > cy ? by > 0 ? by : 0 : cy > 0 ? cy : 0)
    const y0 = low > 0 ? ceil(low) : 0, y1 = high < size-1 ? floor(high) : size-1
    if (y0 > y1) continue
    low = ax+(bx < cx ? bx < 0 ? bx : 0 : cx < 0 ? cx : 0); high = ax+(bx > cx ? bx > 0 ? bx : 0 : cx > 0 ? cx : 0)
    const x0 = low > 0 ? ceil(low) : 0, x1 = high < size-1 ? floor(high) : size-1
    if (x0 > x1) continue
    const za = pz[a], zb = pz[b]-za, zc = pz[c]-za, sx = cy/area, tx = -by/area, rx = -sx-tx, step = sx*zb+tx*zc
    for (let y = y0; y <= y1; y++) {
      // Each edge trims the row, and only the span between them is filled.
      const s = ((x0-ax)*cy-(y-ay)*cx)/area, t = ((y-ay)*bx-(x0-ax)*by)/area, rest = 1-s-t
      let from = 0, to = x1-x0
      if (sx > 0) from = max(from, -s/sx); else if (sx < 0) to = min(to, -s/sx); else if (s < 0) continue
      if (tx > 0) from = max(from, -t/tx); else if (tx < 0) to = min(to, -t/tx); else if (t < 0) continue
      if (rx > 0) from = max(from, -rest/rx); else if (rx < 0) to = min(to, -rest/rx); else if (rest < 0) continue
      from = ceil(from)|0
      let z = za+(s+sx*from)*zb+(t+tx*from)*zc
      for (let k = y*size+x0+from, end = y*size+x0+floor(to); k <= end; k++) {
        if (z > map[k]) map[k] = z
        z += step
      }
    }
  }
}
// frame holds the axes of the map as rows [x, y, z, offset], in texels for
// the first two and in metres along the light for the third.
function gather(at: Float32Array, light: Float32Array, frame: Float64Array, bias: number, weight: number, sky: boolean, map: Float32Array, size: number) {
  const ux = frame[0], uz = frame[2], uo = frame[3], vx = frame[4], vy = frame[5], vz = frame[6], vo = frame[7]
  const dx = frame[8], dy = frame[9], dz = frame[10], lift = frame[11]+bias, edge = size-1
  for (let i = 0, k = 0; i < light.length; i++, k += 6) {
    let w = weight
    if (sky) {
      const facing = at[k+3]*dx+at[k+4]*dy+at[k+5]*dz
      if (facing <= 0) continue
      w *= facing
    }
    const x = at[k], y = at[k+1], z = at[k+2], s = x*ux+z*uz+uo, t = x*vx+y*vy+z*vz+vo
    if (s >= 0 && t >= 0 && s < edge && t < edge) {
      // Four comparisons around the texel soften the staircase of the map.
      const depth = x*dx+y*dy+z*dz+lift, u = s|0, v = t|0, m = v*size+u
      const seen = (map[m] < depth ? 1 : 0)|(map[m+1] < depth ? 2 : 0)|(map[m+size] < depth ? 4 : 0)|(map[m+size+1] < depth ? 8 : 0)
      if (!seen) continue
      if (seen !== 15) {
        const f = s-u, g = t-v
        w *= (seen&1 ? (1-f)*(1-g) : 0)+(seen&2 ? f*(1-g) : 0)+(seen&4 ? (1-f)*g : 0)+(seen&8 ? f*g : 0)
      }
    }
    light[i] += w
  }
}

// Render the triangles to a depth map from one part of the sky, answer every
// point that can face it, then draw the next direction into the same map.
export function creviceLight(pos: Float32Array, lists: Uint16Array[], { center, radius, sun }: Reach) {
  let first = Infinity, last = -1
  for (const list of lists.slice(1)) for (let i = 0; i < list.length; i++) { first = min(first, list[i]); last = max(last, list[i]) }
  const count = max(0, last-first+1), px = new Float32Array(count), py = new Float32Array(count), pz = new Float32Array(count)
  const frame = new Float64Array(12)
  let map = new Float32Array(0)

  // Adds weight to every spot that sees the direction d. Sky counts by the
  // angle at which it lands, sun is left to the shader.
  function view(d: T.Vector3, size: number, weight: number, part: 'sky' | 'sun', asked: Spots[]) {
    // A level axis u and its partner v, so that u, v and d are right handed.
    const scale = size/(2*radius), u = V(d.z, 0, -d.x).normalize(), v = d.clone().cross(u)
    ;[u, v, d].forEach((axis, i) => {
      const k = i < 2 ? scale : 1
      frame.set([axis.x*k, axis.y*k, axis.z*k, -axis.dot(center)*k+(i < 2 ? radius*scale-.5 : 0)], 4*i)
    })
    project(pos, first, frame, px, py, pz)
    if (map.length !== size*size) map = new Float32Array(size*size)
    map.fill(-9)
    draw(lists[Cast.Closed], first, false, px, py, pz, map, size)
    draw(lists[Cast.Open], first, true, px, py, pz, map, size)
    if (part === 'sun') draw(lists[Cast.Fine], first, false, px, py, pz, map, size)
    for (const list of asked) gather(list.at, list[part], frame, list.bias, weight, part === 'sky', map, size)
  }
  return {
    // Skylight on the surface, 1 on open level ground. Half of the
    // directions spread evenly for the walls, half crowd where the water is
    // high and bright, which is where level ground finds its light.
    sky(rays: number, size: number, ...asked: Spots[]) {
      const bright = (y: number) => .35+.65*y, sum = (y: number) => y*y*(.175+.65/3*y), full = sum(.98)-sum(.1)
      const share = (y: number) => .5*(y-.1)/.88+.5*(sum(y)-sum(.1))/full, density = (y: number) => .5/.88+.5*y*bright(y)/full
      for (let i = 0, y = .3; i < rays; i++) {
        for (let k = 0; k < 6; k++) y -= (share(y)-(i+.5)/rays)/density(y)
        const r = sqrt(1-y*y), a = i*2.39996
        view(V(r*cos(a), y, r*sin(a)), size, bright(y)/(rays*density(y)*full), 'sky', asked)
      }
    },
    // The moving surface spreads the sun over a few degrees.
    sun(size: number, ...asked: Spots[]) {
      for (const [x, z] of [[0, 0], [.09, .02], [-.05, .08], [-.04, -.08]])
        view(V(sun.x+x, sun.y, sun.z+z).normalize(), size, .25, 'sun', asked)
    }
  }
}

// The triangles of the first bodies in a sculpted mesh.
export function upTo(vertex: number, index: Uint16Array) {
  let n = 0
  while (n < index.length && index[n] < vertex) n += 3
  return index.subarray(0, n)
}

// Heights of the drawn triangles at the texels of a map that covers the
// rectangle [x0, z0, width, depth] of the ledge, seen from above.
export function heightMap(pos: Float32Array, index: Uint16Array, size: number, [x0, z0, w, d]: number[], lowest: number) {
  const map = new Float32Array(size*size).fill(lowest), kx = size/w, kz = size/d
  for (let i = 0; i < index.length; i += 3) {
    const a = 3*index[i], b = 3*index[i+1], c = 3*index[i+2]
    const ax = (pos[a]-x0)*kx-.5, ay = (pos[a+2]-z0)*kz-.5, bx = (pos[b]-pos[a])*kx, by = (pos[b+2]-pos[a+2])*kz
    const cx = (pos[c]-pos[a])*kx, cy = (pos[c+2]-pos[a+2])*kz, area = bx*cy-by*cx
    if (abs(area) < 1e-9) continue
    const u0 = max(0, ceil(ax+min(0, bx, cx))), u1 = min(size-1, floor(ax+max(0, bx, cx)))
    const v0 = max(0, ceil(ay+min(0, by, cy))), v1 = min(size-1, floor(ay+max(0, by, cy)))
    for (let y = v0; y <= v1; y++) for (let x = u0; x <= u1; x++) {
      const s = ((x-ax)*cy-(y-ay)*cx)/area, t = ((y-ay)*bx-(x-ax)*by)/area
      if (s < -1e-6 || t < -1e-6 || s+t > 1.000001) continue
      map[y*size+x] = max(map[y*size+x], pos[a+1]+s*(pos[b+1]-pos[a+1])+t*(pos[c+1]-pos[a+1]))
    }
  }
  return map
}
// Visits the texel centres of a map with the slope of a height function. One
// shared lattice of heights serves every texel and both of its neighbours.
export function slopes(size: number, [x0, z0, w, d]: number[], height: (x: number, z: number) => number,
  at: (k: number, x: number, z: number, nx: number, ny: number, nz: number) => void) {
  const wide = size+2, h = new Float32Array(wide*wide), dx = w/size, dz = d/size
  const x = (i: number) => x0+(i-.5)*dx, z = (j: number) => z0+(j-.5)*dz
  for (let j = 0, k = 0; j < wide; j++) for (let i = 0; i < wide; i++) h[k++] = height(x(i), z(j))
  for (let j = 1; j <= size; j++) for (let i = 1; i <= size; i++) {
    const k = j*wide+i, u = (h[k-1]-h[k+1])/(2*dx), v = (h[k-wide]-h[k+wide])/(2*dz), l = 1/sqrt(1+u*u+v*v)
    at((j-1)*size+i-1, x(i), z(j), u*l, l, v*l)
  }
}
// Packs up to four channels from 0 to 1. A channel solved at half the size is
// stretched to the full one.
export function pack(size: number, channels: Float32Array[]) {
  const data = new Uint8Array(size*size*4).fill(255), half = size/2
  channels.forEach((from, c) => {
    if (from.length === size*size) for (let k = 0; k < from.length; k++) data[4*k+c] = 255*max(0, min(1, from[k]))
    else for (let j = 0, k = c; j < size; j++) {
      const y = max(0, min(half-1.001, j/2-.25)), v = y|0, g = y-v
      for (let i = 0; i < size; i++, k += 4) {
        const x = max(0, min(half-1.001, i/2-.25)), u = x|0, f = x-u, m = v*half+u
        data[k] = 255*max(0, min(1, (from[m]*(1-f)+from[m+1]*f)*(1-g)+(from[m+half]*(1-f)+from[m+half+1]*f)*g))
      }
    }
  })
  return data
}
export function shadowMap(data: Uint8Array<ArrayBuffer>) {
  const size = sqrt(data.length/4), map = new T.DataTexture(data, size, size)
  map.magFilter = map.minFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Diving the same site again builds the same ledge, so keep the last answer
// for each one. The key covers every vertex: if the terrain moves by a hair,
// the light is solved again. These are plain numbers. Each scene still makes
// and releases its own geometry and texture.
type Light = { glow: Float32Array<ArrayBuffer>, map: Uint8Array<ArrayBuffer> }
const last = new Map<string, Light & { key: string }>()
export function remember(ledge: string, setup: string, at: Float32Array, index: Uint16Array, solve: () => Light): Light {
  const bits = new Uint32Array(at.buffer, at.byteOffset, at.length)
  let a = index.length, b = 0x9e3779b9
  for (let i = 0; i < bits.length; i++) { a = Math.imul(a^bits[i], 0x01000193); b = Math.imul(b+bits[i]|0, 0x85ebca6b)^b>>>13 }
  const key = [setup, at.length, index.length, a, b].join(), kept = last.get(ledge)
  if (kept?.key === key) return kept
  const light = { key, ...solve() }
  last.set(ledge, light)
  return light
}

// Height of the drawn ledge, not of the function it was sampled from. Feet
// and shadows meet the triangles at both levels of detail.
export function surfaceUnder(pos: ArrayLike<number>, index: ArrayLike<number>) {
  // Look only at the triangles that pass over the same small square.
  const cell = .04, wide = 64, bins: (number[] | undefined)[] = Array(wide*wide).fill(undefined)
  const bin = (v: number) => max(0, min(wide-1, floor(v/cell)+wide/2))
  for (let i = 0; i < index.length; i += 3) {
    const a = 3*index[i], b = 3*index[i+1], c = 3*index[i+2]
    const u1 = bin(max(pos[a], pos[b], pos[c])), v0 = bin(min(pos[a+2], pos[b+2], pos[c+2])), v1 = bin(max(pos[a+2], pos[b+2], pos[c+2]))
    for (let u = bin(min(pos[a], pos[b], pos[c])); u <= u1; u++) for (let v = v0; v <= v1; v++) {
      const k = v*wide+u, list = bins[k]
      if (list) list.push(a, b, c); else bins[k] = [a, b, c]
    }
  }
  return (x: number, z: number) => {
    let best = -Infinity
    const list = bins[bin(z)*wide+bin(x)]
    if (list) for (let i = 0; i < list.length; i += 3) {
      const a = list[i], b = list[i+1], c = list[i+2]
      const ax = pos[a]-x, az = pos[a+2]-z, bx = pos[b]-x, bz = pos[b+2]-z, cx = pos[c]-x, cz = pos[c+2]-z
      const p = bx*cz-cx*bz, q = cx*az-ax*cz, r = ax*bz-bx*az, area = p+q+r
      if (abs(area) < 1e-12 || p*area < 0 || q*area < 0 || r*area < 0) continue
      best = max(best, (p*pos[a+1]+q*pos[b+1]+r*pos[c+1])/area)
    }
    return best
  }
}
