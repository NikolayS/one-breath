// The rock of a reef as plain triangles. Boulders fall differently at every
// target depth and tier, so residents look for their homes by casting rays.
import * as T from 'three'
import { V } from './ocean.ts'

const { min, max, abs, floor } = Math

// Whether a triangle lies wholly on one side of a slab, by its three corners.
export const beyond = (a: number, b: number, c: number, middle: number, reach: number) =>
  min(a,b,c) > middle+reach || max(a,b,c) < middle-reach
// The box round every few dozen triangles in a row. A question about one corner
// of a reef then passes over the rest of the wall without a look at it. A loose
// boulder is only read when it is near, so it does without.
const batch = 32, boxes = new WeakMap<Float32Array, Float32Array>()
function boxesOf(at: Float32Array, index: T.BufferAttribute | null, count: number) {
  let box = boxes.get(at)
  if (box || count < 24*batch) return box
  boxes.set(at,box = new Float32Array(6*Math.ceil(count/3/batch)))
  const corner = index?.array
  for (let b = 0, i = 0; b < box.length; b += 6) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity
    for (const end = min(count,i+3*batch); i < end; i++) {
      const k = 3*(corner ? corner[i] : i), x = at[k], y = at[k+1], z = at[k+2]
      if (x < x0) x0 = x; if (x > x1) x1 = x
      if (y < y0) y0 = y; if (y > y1) y1 = y
      if (z < z0) z0 = z; if (z > z1) z1 = z
    }
    box[b] = x0; box[b+1] = y0; box[b+2] = z0; box[b+3] = x1; box[b+4] = y1; box[b+5] = z1
  }
  return box
}
// World triangles of the rock within reach of a point, nine numbers each.
// Boulders have broad faces, so their corners alone would miss them. One is
// moved into the world once and `placed` keeps it for the next resident.
// `worn` takes the bite out of a boulder that its shader takes, for corals
// that have to stand on the stone as it is drawn. Both kinds share `placed`.
export function rockAround(rocks: T.Object3D[], middle: T.Vector3, reach: number, placed: Map<string, Float32Array>, worn = false) {
  const found: number[] = [], m = new T.Matrix4(), full = new T.Matrix4(), p = V()
  const read = (key: string, { index, attributes: { position } }: T.BufferGeometry, matrix: T.Matrix4, boulder?: T.Matrix4) => {
    let at = placed.get(key)
    if (!at) {
      placed.set(key,at = new Float32Array(3*position.count))
      const seam = boulder ? .72*boulder.elements[12]+1.03*boulder.elements[13]+.84*boulder.elements[14] : 0
      // Tens of thousands of corners, so without a vector for each of them.
      const e = matrix.elements
      for (let i = 0, k = 0; i < position.count; i++, k += 3) {
        let x = position.getX(i), y = position.getY(i), z = position.getZ(i)
        if (boulder) { const bite = .937+.063*Math.sin(seam+2.3*x+3.2*y-2*z); x *= bite; y *= bite; z *= bite }
        const w = 1/(e[3]*x+e[7]*y+e[11]*z+e[15])
        at[k] = (e[0]*x+e[4]*y+e[8]*z+e[12])*w
        at[k+1] = (e[1]*x+e[5]*y+e[9]*z+e[13])*w
        at[k+2] = (e[2]*x+e[6]*y+e[10]*z+e[14])*w
      }
    }
    const count = index ? index.count : position.count, box = boxesOf(at,index,count)
    const { x, y, z } = middle
    for (let i = 0; i < count; i += 3) {
      if (box && i%(3*batch) === 0) {
        const b = 2*i/batch
        if (box[b] > x+reach || box[b+3] < x-reach || box[b+1] > y+reach || box[b+4] < y-reach || box[b+2] > z+reach || box[b+5] < z-reach) { i += 3*batch-3; continue }
      }
      const a = 3*(index ? index.getX(i) : i), b = 3*(index ? index.getX(i+1) : i+1), c = 3*(index ? index.getX(i+2) : i+2)
      if (beyond(at[a],at[b],at[c],x,reach) || beyond(at[a+1],at[b+1],at[c+1],y,reach) || beyond(at[a+2],at[b+2],at[c+2],z,reach)) continue
      found.push(at[a],at[a+1],at[a+2],at[b],at[b+1],at[b+2],at[c],at[c+1],at[c+2])
    }
  }
  for (const rock of rocks) {
    if (!(rock instanceof T.Mesh)) continue
    rock.updateWorldMatrix(true,false)
    if (!(rock instanceof T.InstancedMesh)) { read(rock.uuid,rock.geometry,rock.matrixWorld); continue }
    if (!rock.geometry.boundingSphere) rock.geometry.computeBoundingSphere()
    const cut = worn && !!(rock.material as T.ShaderMaterial).defines?.CLIFF_LIGHT
    const { center, radius } = rock.geometry.boundingSphere
    for (let i = 0; i < rock.count; i++) {
      rock.getMatrixAt(i,m)
      full.multiplyMatrices(rock.matrixWorld,m)
      if (p.copy(center).applyMatrix4(full).distanceTo(middle) < 1.74*reach+radius*full.getMaxScaleOnAxis()) read(rock.uuid+i+(cut ? ' worn' : ''),rock.geometry,full,cut ? m : undefined)
    }
  }
  return found
}
// The few in line with an upright window. Hundreds of rays pass through
// each one, and none of them can meet the rest of the reef.
export function rockThrough(rock: number[], { x, y, z }: T.Vector3, side: T.Vector3, wide: number, tall: number) {
  const kept: number[] = [], along = (i: number) => side.x*(rock[i]-x)+side.z*(rock[i+2]-z)
  for (let i = 0; i < rock.length; i += 9) {
    if (beyond(rock[i+1],rock[i+4],rock[i+7],y,tall) || beyond(along(i),along(i+3),along(i+6),0,wide)) continue
    for (let k = i; k < i+9; k++) kept.push(rock[k])
  }
  return kept
}
// Cells over a set of triangles. A home asks for thousands of rays and
// distances, and each should only look at the rock near it.
type Cells = { lo: number[], n: number[], first: Uint32Array, list: Uint32Array }
const cell = .42, cells = new WeakMap<number[], Cells>()
export function indexed(rock: number[]) {
  if (!rock.length) return rock
  const lo = [Infinity,Infinity,Infinity], hi = [-Infinity,-Infinity,-Infinity]
  for (let k = 0; k < 3; k++) {
    let least = Infinity, most = -Infinity
    for (let i = k; i < rock.length; i += 3) { const v = rock[i]; if (v < least) least = v; if (v > most) most = v }
    lo[k] = least; hi[k] = most
  }
  const n = lo.map((v,k) => floor((hi[k]-v)/cell)+1), first = new Uint32Array(n[0]*n[1]*n[2]+1), ny = n[1], nz = n[2]
  // The first and the last cell of every triangle along each axis.
  const span = new Uint16Array(rock.length/9*6)
  for (let i = 0, s = 0; i < rock.length; i += 9, s += 6) for (let k = 0; k < 3; k++) {
    const a = rock[i+k], b = rock[i+3+k], c = rock[i+6+k]
    span[s+k] = floor((min(a,b,c)-lo[k])/cell)
    span[s+k+3] = floor((max(a,b,c)-lo[k])/cell)
  }
  for (let s = 0; s < span.length; s += 6)
    for (let x = span[s]; x <= span[s+3]; x++) for (let y = span[s+1]; y <= span[s+4]; y++) for (let z = span[s+2]; z <= span[s+5]; z++) first[(x*ny+y)*nz+z+1]++
  for (let k = 1; k < first.length; k++) first[k] += first[k-1]
  const list = new Uint32Array(first[first.length-1]), next = first.slice()
  for (let s = 0, i = 0; s < span.length; s += 6, i += 9)
    for (let x = span[s]; x <= span[s+3]; x++) for (let y = span[s+1]; y <= span[s+4]; y++) for (let z = span[s+2]; z <= span[s+5]; z++) list[next[(x*ny+y)*nz+z]++] = i
  cells.set(rock,{ lo, n, first, list })
  return rock
}
// Distance to the nearest rock, or `reach` if that is further. `near`
// receives the place it was measured to.
const triangle = new T.Triangle(), touch = V()
export function room(rock: number[], p: T.Vector3, reach: number, near?: T.Vector3) {
  let least = reach
  const look = (i: number) => {
    if (min(rock[i],rock[i+3],rock[i+6]) > p.x+least || max(rock[i],rock[i+3],rock[i+6]) < p.x-least ||
      min(rock[i+1],rock[i+4],rock[i+7]) > p.y+least || max(rock[i+1],rock[i+4],rock[i+7]) < p.y-least ||
      min(rock[i+2],rock[i+5],rock[i+8]) > p.z+least || max(rock[i+2],rock[i+5],rock[i+8]) < p.z-least) return
    triangle.a.fromArray(rock,i)
    triangle.b.fromArray(rock,i+3)
    triangle.c.fromArray(rock,i+6)
    const d = triangle.closestPointToPoint(p,touch).distanceTo(p)
    if (d < least) { least = d; near?.copy(touch) }
  }
  const grid = cells.get(rock)
  if (!grid) { for (let i = 0; i < rock.length; i += 9) look(i); return least }
  const { lo, n, first, list } = grid, at = [p.x,p.y,p.z]
  const from = at.map((v,k) => max(0,floor((v-reach-lo[k])/cell))), to = at.map((v,k) => min(n[k]-1,floor((v+reach-lo[k])/cell)))
  for (let x = from[0]; x <= to[0]; x++) for (let y = from[1]; y <= to[1]; y++) for (let z = from[2]; z <= to[2]; z++) {
    const c = (x*n[1]+y)*n[2]+z
    for (let k = first[c]; k < first[c+1]; k++) look(list[k])
  }
  return least
}
// Where a ray is on its way through the cells. Thousands of them ask in a row.
const start = new Float64Array(3), go = new Float64Array(3), next = new Float64Array(3), pace = new Float64Array(3), c = new Int32Array(3)
// Distance along a ray to the nearest of those triangles. `face` receives
// the direction it looks in, towards the start of the ray.
export function rockAhead(rock: number[], from: T.Vector3, along: T.Vector3, face?: T.Vector3) {
  const { x, y, z } = along
  let near = Infinity, struck = -1
  const meet = (i: number) => {
    const ax = rock[i], ay = rock[i+1], az = rock[i+2]
    const ux = rock[i+3]-ax, uy = rock[i+4]-ay, uz = rock[i+5]-az, vx = rock[i+6]-ax, vy = rock[i+7]-ay, vz = rock[i+8]-az
    const px = y*vz-z*vy, py = z*vx-x*vz, pz = x*vy-y*vx, det = ux*px+uy*py+uz*pz
    if (abs(det) < 1e-9) return
    const sx = from.x-ax, sy = from.y-ay, sz = from.z-az, s = (sx*px+sy*py+sz*pz)/det
    if (s < 0 || s > 1) return
    const qx = sy*uz-sz*uy, qy = sz*ux-sx*uz, qz = sx*uy-sy*ux, r = (x*qx+y*qy+z*qz)/det
    if (r < 0 || s+r > 1) return
    const d = (vx*qx+vy*qy+vz*qz)/det
    if (d > 0 && d < near) { near = d; struck = i }
  }
  const grid = cells.get(rock)
  if (!grid) for (let i = 0; i < rock.length; i += 9) meet(i)
  else {
    // From cell to cell along the ray, until the next begins behind a hit.
    const { lo, n, first, list } = grid
    from.toArray(start); along.toArray(go)
    let enter = 0, exit = Infinity
    for (let k = 0; k < 3; k++) {
      const top = lo[k]+n[k]*cell
      if (abs(go[k]) < 1e-12) { if (start[k] < lo[k] || start[k] > top) return Infinity; continue }
      const u = (lo[k]-start[k])/go[k], v = (top-start[k])/go[k]
      enter = max(enter,min(u,v))
      exit = min(exit,max(u,v))
    }
    if (enter > exit) return Infinity
    for (let k = 0; k < 3; k++) {
      const still = abs(go[k]) < 1e-12
      c[k] = max(0,min(n[k]-1,floor((start[k]+go[k]*enter-lo[k])/cell)))
      next[k] = still ? Infinity : (lo[k]+(c[k]+(go[k] > 0 ? 1 : 0))*cell-start[k])/go[k]
      pace[k] = still ? Infinity : cell/abs(go[k])
    }
    for (let reached = enter; reached <= near;) {
      const k = (c[0]*n[1]+c[1])*n[2]+c[2]
      for (let i = first[k]; i < first[k+1]; i++) meet(list[i])
      const axis = next[0] < next[1] ? next[0] < next[2] ? 0 : 2 : next[1] < next[2] ? 1 : 2
      reached = next[axis]
      next[axis] += pace[axis]
      c[axis] += go[axis] > 0 ? 1 : -1
      if (c[axis] < 0 || c[axis] >= n[axis]) break
    }
  }
  if (face && struck >= 0) {
    const [ax,ay,az,bx,by,bz,cx,cy,cz] = rock.slice(struck,struck+9)
    face.set((by-ay)*(cz-az)-(bz-az)*(cy-ay),(bz-az)*(cx-ax)-(bx-ax)*(cz-az),(bx-ax)*(cy-ay)-(by-ay)*(cx-ax)).normalize()
    if (face.dot(along) > 0) face.negate()
  }
  return near
}
// Branching corals are thousands of thin twigs. Their joints will do.
export function twigsAround(twigs: T.InstancedMesh[], middle: T.Vector3, reach: number) {
  const found: T.Vector3[] = [], m = new T.Matrix4(), p = V()
  for (const twig of twigs) for (let i = 0; i < twig.count; i++) {
    twig.getMatrixAt(i,m)
    if (p.setFromMatrixPosition(m).distanceTo(middle) < reach) for (const y of [-.5,0,.5]) found.push(V(0,y,0).applyMatrix4(m))
  }
  return found
}
