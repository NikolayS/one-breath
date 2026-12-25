// The rock of a reef as plain triangles. Boulders fall differently at every
// target depth and tier, so residents look for their homes by casting rays.
import * as T from 'three'
import { V } from './ocean.ts'

const { min, max, abs, floor } = Math

// Whether a triangle lies wholly on one side of a slab, by its three corners.
export const beyond = (a: number, b: number, c: number, middle: number, reach: number) =>
  min(a,b,c) > middle+reach || max(a,b,c) < middle-reach
// World triangles of the rock within reach of a point, nine numbers each.
// Boulders have broad faces, so their corners alone would miss them. One is
// moved into the world once and `placed` keeps it for the next resident.
// `worn` takes the bite out of a boulder that its shader takes, for corals
// that have to stand on the stone as it is drawn.
export function rockAround(rocks: T.Object3D[], middle: T.Vector3, reach: number, placed: Map<string, Float32Array>, worn = false) {
  const found: number[] = [], m = new T.Matrix4(), full = new T.Matrix4(), p = V()
  const read = (key: string, { index, attributes: { position } }: T.BufferGeometry, matrix: T.Matrix4, boulder?: T.Matrix4) => {
    let at = placed.get(key)
    if (!at) {
      placed.set(key,at = new Float32Array(3*position.count))
      const seam = boulder ? .72*boulder.elements[12]+1.03*boulder.elements[13]+.84*boulder.elements[14] : 0
      for (let i = 0; i < position.count; i++) {
        p.fromBufferAttribute(position,i)
        if (boulder) p.multiplyScalar(.937+.063*Math.sin(seam+2.3*p.x+3.2*p.y-2*p.z))
        p.applyMatrix4(matrix).toArray(at,3*i)
      }
    }
    const count = index ? index.count : position.count, corner = (i: number) => 3*(index ? index.getX(i) : i)
    for (let i = 0; i < count; i += 3) {
      const a = corner(i), b = corner(i+1), c = corner(i+2)
      if (beyond(at[a],at[b],at[c],middle.x,reach) || beyond(at[a+1],at[b+1],at[c+1],middle.y,reach) ||
        beyond(at[a+2],at[b+2],at[c+2],middle.z,reach)) continue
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
      if (p.copy(center).applyMatrix4(full).distanceTo(middle) < 1.74*reach+radius*full.getMaxScaleOnAxis()) read(rock.uuid+i,rock.geometry,full,cut ? m : undefined)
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
  const lo = [Infinity,Infinity,Infinity], hi = [-Infinity,-Infinity,-Infinity]
  for (let i = 0; i < rock.length; i++) { lo[i%3] = min(lo[i%3],rock[i]); hi[i%3] = max(hi[i%3],rock[i]) }
  if (!rock.length) return rock
  const n = lo.map((v,k) => floor((hi[k]-v)/cell)+1), first = new Uint32Array(n[0]*n[1]*n[2]+1)
  const visit = (act: (at: number, i: number) => void) => {
    for (let i = 0; i < rock.length; i += 9) {
      const from = (k: number) => floor((min(rock[i+k],rock[i+3+k],rock[i+6+k])-lo[k])/cell), to = (k: number) => floor((max(rock[i+k],rock[i+3+k],rock[i+6+k])-lo[k])/cell)
      const x1 = to(0), y0 = from(1), y1 = to(1), z0 = from(2), z1 = to(2)
      for (let x = from(0); x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) act((x*n[1]+y)*n[2]+z,i)
    }
  }
  visit(at => first[at+1]++)
  for (let k = 1; k < first.length; k++) first[k] += first[k-1]
  const list = new Uint32Array(first[first.length-1]), next = first.slice()
  visit((at,i) => { list[next[at]++] = i })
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
    const { lo, n, first, list } = grid, at = [from.x,from.y,from.z], go = [x,y,z]
    let enter = 0, exit = Infinity
    for (let k = 0; k < 3; k++) {
      const top = lo[k]+n[k]*cell
      if (abs(go[k]) < 1e-12) { if (at[k] < lo[k] || at[k] > top) return Infinity; continue }
      const u = (lo[k]-at[k])/go[k], v = (top-at[k])/go[k]
      enter = max(enter,min(u,v))
      exit = min(exit,max(u,v))
    }
    if (enter > exit) return Infinity
    const c = at.map((v,k) => max(0,min(n[k]-1,floor((v+go[k]*enter-lo[k])/cell))))
    const next = go.map((g,k) => abs(g) < 1e-12 ? Infinity : (lo[k]+(c[k]+ +(g > 0))*cell-at[k])/g), pace = go.map(g => abs(g) < 1e-12 ? Infinity : cell/abs(g))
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
