// Residents of the Egyptian reefs. A giant moray keeps to its crevice and
// lionfish hang beside the rock, at the sites where dive centres report
// them. Positions within each site are the game's own.
// https://www.happyunderpressure.com/dive-sites/blue-hole/
// https://www.sinaidivers.com/en/backpackers-dahab/dive-sites/
// https://www.cdws.travel/divesites/dahab
import * as T from 'three'
import { group, V } from './ocean.ts'
import { clamp, mix, smooth } from './engine.ts'
import { dahabAxis } from './reef-light.ts'
import { lionfishes } from './lionfish.ts'
import { lay, moray, type Species } from './moray.ts'
import { reefDen, type Den } from './reef-den.ts'

const { sin, cos, PI, max, min, abs, hypot } = Math
const up = V(0,1,0)

// x and depth on the reef in metres. Off the Lighthouse there is only sand,
// so `z` and the height above it take the place of a face and a depth.
type Spot = { x: number, z?: number, depth: number }
type Crevice = Spot & { species: Species, size: number, den?: Partial<Den> }
type Hover = Spot & { off: number, length: number, facing: number, seed: number }
type Reef = { dens: Crevice[], lions: Hover[] }
export type Refuge = { pos: T.Vector3, clearance: number, velocity: T.Vector3 }
export const residents: Record<number, Reef> = {
  // Shallow enough to look down on from a surface swim to the Saddle.
  1: { dens: [{ x: 3.4, depth: 5.2, species: 'giant', size: 1.05, den: { foot: .75, below: 2, above: .70, shoulders: .55 } }],
    lions: [{ x: 2.1, depth: 5.5, off: .50, length: .34, facing: 1, seed: 1 }, { x: 4.9, depth: 4.6, off: .48, length: .32, facing: -1, seed: 4 }] },
  9: { dens: [{ x: -2.95, z: -1.95, depth: .68, species: 'giant', size: 1,
      den: { above: .74, below: 1.75, foot: 1, sweep: PI } }],
    lions: [{ x: -2.55, z: -3.35, depth: 1.15, off: 0, length: .34, facing: 1, seed: 2 }] },
  // In one glance from the line, on the part of the wall nearest to it.
  24: { dens: [{ x: -2.4, depth: 8.2, species: 'giant', size: 1.08 }],
    lions: [{ x: -1.1, depth: 7.8, off: .60, length: .35, facing: -1, seed: 3 }, { x: -3.8, depth: 9, off: .52, length: .32, facing: 1, seed: 6 }] },
  45: { dens: [{ x: -2.4, depth: 8.2, species: 'giant', size: 1.08 }],
    lions: [{ x: -1.1, depth: 7.9, off: .60, length: .35, facing: 1, seed: 5 }, { x: -3.8, depth: 9.1, off: .52, length: .31, facing: -1, seed: 8 }] },
}
// The photo swim over the coral garden. Close enough for a portrait.
export const garden: Reef = {
  dens: [{ x: 1.5, depth: 8.3, species: 'giant', size: 1.05, den: { sweep: PI } },
    { x: -1.9, depth: 8.5, species: 'geometric', size: .42,
      den: { radius: .64, above: .52, below: .95, width: .155, height: .062, depth: .38, sweep: PI } }],
  lions: [{ x: -.35, depth: 7.9, off: .50, length: .34, facing: 1, seed: 7 }, { x: 3.5, depth: 7.4, off: .48, length: .30, facing: -1, seed: 9 }],
}
const standard: Den = { radius: 1, above: .92, below: 1.45, width: .31, height: .130, depth: .66, tail: 2.1, climb: .22, sweep: 2.3, foot: 0, seed: 7 }

// Whether a triangle lies wholly on one side of a slab, by its three corners.
const beyond = (a: number, b: number, c: number, middle: number, reach: number) =>
  min(a,b,c) > middle+reach || max(a,b,c) < middle-reach
// World triangles of the rock within reach of a point, nine numbers each.
// Boulders have broad faces, so their corners alone would miss them. One is
// moved into the world once and `placed` keeps it for the next resident.
function rockAround(rocks: T.Object3D[], middle: T.Vector3, reach: number, placed: Map<string, Float32Array>) {
  const found: number[] = [], m = new T.Matrix4(), full = new T.Matrix4(), p = V()
  const read = (key: string, { index, attributes: { position } }: T.BufferGeometry, matrix: T.Matrix4) => {
    let at = placed.get(key)
    if (!at) {
      placed.set(key,at = new Float32Array(3*position.count))
      for (let i = 0; i < position.count; i++) p.fromBufferAttribute(position,i).applyMatrix4(matrix).toArray(at,3*i)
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
    const { center, radius } = rock.geometry.boundingSphere
    for (let i = 0; i < rock.count; i++) {
      rock.getMatrixAt(i,m)
      full.multiplyMatrices(rock.matrixWorld,m)
      if (p.copy(center).applyMatrix4(full).distanceTo(middle) < 1.74*reach+radius*full.getMaxScaleOnAxis()) read(rock.uuid+i,rock.geometry,full)
    }
  }
  return found
}
// The few in line with an upright window. Hundreds of rays pass through
// each one, and none of them can meet the rest of the reef.
function rockThrough(rock: number[], { x, y, z }: T.Vector3, side: T.Vector3, wide: number, tall: number) {
  const kept: number[] = [], along = (i: number) => side.x*(rock[i]-x)+side.z*(rock[i+2]-z)
  for (let i = 0; i < rock.length; i += 9) {
    if (beyond(rock[i+1],rock[i+4],rock[i+7],y,tall) || beyond(along(i),along(i+3),along(i+6),0,wide)) continue
    for (let k = i; k < i+9; k++) kept.push(rock[k])
  }
  return kept
}
// Distance along a ray to the nearest of those triangles.
function rockAhead(rock: number[], from: T.Vector3, along: T.Vector3) {
  const { x, y, z } = along
  let near = Infinity
  for (let i = 0; i < rock.length; i += 9) {
    const ax = rock[i], ay = rock[i+1], az = rock[i+2]
    const ux = rock[i+3]-ax, uy = rock[i+4]-ay, uz = rock[i+5]-az, vx = rock[i+6]-ax, vy = rock[i+7]-ay, vz = rock[i+8]-az
    const px = y*vz-z*vy, py = z*vx-x*vz, pz = x*vy-y*vx, det = ux*px+uy*py+uz*pz
    if (abs(det) < 1e-9) continue
    const sx = from.x-ax, sy = from.y-ay, sz = from.z-az, s = (sx*px+sy*py+sz*pz)/det
    if (s < 0 || s > 1) continue
    const qx = sy*uz-sz*uy, qy = sz*ux-sx*uz, qz = sx*uy-sy*ux, r = (x*qx+y*qy+z*qz)/det
    if (r < 0 || s+r > 1) continue
    const d = (vx*qx+vy*qy+vz*qz)/det
    if (d > 0 && d < near) near = d
  }
  return near
}
// Branching corals are thousands of thin twigs. Their joints will do.
function twigsAround(twigs: T.InstancedMesh[], middle: T.Vector3, reach: number) {
  const found: T.Vector3[] = [], m = new T.Matrix4(), p = V()
  for (const twig of twigs) for (let i = 0; i < twig.count; i++) {
    twig.getMatrixAt(i,m)
    if (p.setFromMatrixPosition(m).distanceTo(middle) < reach) for (const y of [-.5,0,.5]) found.push(V(0,y,0).applyMatrix4(m))
  }
  return found
}
const steps = [-1,-.75,-.5,-.25,0,.25,.5,.75,1]
const bundle = steps.flatMap(i => steps.map(j => [i,j])).filter(([i,j]) => hypot(i,j) < 1.2)
const around = [-1,0,1].flatMap(x => [-1,0,1].flatMap(y => [-1,0,1].map(z => V(x,y,z)))).filter(d => d.lengthSq()).map(d => d.normalize())
const nearby = [[0,0],[-.3,0],[.3,0],[0,.3],[0,-.3],[-.6,0],[.6,0],[-.4,.5],[.4,.5],[-.9,0],[.9,0],[-.4,-.5],[.4,-.5],[0,-.8],[0,.8],
  [-.9,.5],[.9,.5],[-1.2,0],[1.2,0],[-.9,-.6],[.9,-.6],[-.7,.9],[.7,.9],[-1.2,.6],[1.2,.6],[-1.5,0],[1.5,0]]

// Where a resident lives: the middle of an opening or the centre of a
// patrol, the direction of open water, and how much room is behind it.
type Place = { at: T.Vector3, heading: number, room: number }
type Space = { solid: boolean, wide: number, tall: number, room: number, elbow: number }
function seats(w, rocks: T.Object3D[], twigs: T.InstancedMesh[]) {
  const { site } = w.dive, photo = w.zone != null, taken: T.Vector3[] = [], placed = new Map<string, Float32Array>()
  // Boulders fall differently at every target depth and tier. Look around
  // the spot from open water for the nearest place with room in front of
  // the rock, clear of the camera's rail and in view of the line.
  return ({ x, z = 0, depth }: Spot, { solid, wide, tall, room, elbow }: Space): Place => {
    // Bare sand at the Lighthouse. The outcrop itself gives the fish a home.
    if (!photo && site.id === 9) return { at: V(x,depth-w.shoreFloor(x,z),z), heading: Math.atan2(-x,-.49-z), room }
    const hole = site.id === 1 && !photo, heading = hole ? dahabAxis : PI
    const out = V(sin(heading),0,cos(heading)), side = V(out.z,0,-out.x), into = out.clone().negate()
    // The Saddle lies ten metres out. The walls face the line along +Z.
    const start = hole ? 1 : 0, least = photo || hole ? 0 : solid ? 4.14 : 3.90
    const centre = side.clone().multiplyScalar(hole ? x : -x).addScaledVector(out,start).addScaledVector(up,-depth)
    const probe = centre.clone().addScaledVector(into,hole ? 11 : 4.6), rock = rockAround(rocks,probe,hole ? 4 : 3.4,placed)
    const sprigs = twigsAround(twigs,probe,3.4)
    const from = V(), look = V()
    let best: Place = { at: centre.clone().addScaledVector(into,least || 5), heading, room: .4 }, cost = Infinity
    for (const [dx,dy] of nearby) {
      const spot = centre.clone().addScaledVector(side,-dx).addScaledVector(up,dy)
      const ahead = rockThrough(rock,spot,side,wide+.01,tall+.01)
      const hits = bundle.map(([i,j]) => rockAhead(ahead,from.copy(spot).addScaledVector(side,i*wide).addScaledVector(up,j*tall),into))
      // Most of the reef has to be close behind. Never out in the blue.
      const clear = min(...hits)
      if (hits.filter(d => d < clear+1).length < .7*hits.length) continue
      const stand = max(least,clear-room), at = spot.addScaledVector(into,stand)
      const beside = elbow ? rockThrough(rock,at,side,elbow,elbow) : []
      const near = elbow ? min(...around.map(d => rockAhead(beside,at,d)),...sprigs.map(p => p.distanceTo(at)-.03)) : 0
      // Twigs across the mouth of a crevice.
      const snags = solid ? sprigs.filter(p => {
        const a = look.copy(p).sub(at).dot(out)
        return a > -room && a < 1 && abs(look.dot(side)) < wide+.05 && abs(look.y) < tall+.05
      }).length : 0
      // A snout or a flank, seen from the line or from mid channel.
      const seen = at.clone().addScaledVector(out,solid ? .3 : 0), views = [-1.4,-.7,0,.7,1.4].filter(k => {
        from.set(photo ? seen.x+.7*k : .3,seen.y+(photo ? .4 : k),photo ? 0 : -.8)
        const far = look.copy(seen).sub(from).length()
        return rockAhead(rock,from,look.divideScalar(far)) > far-.1
      }).length
      const crowd = min(9,...taken.map(p => p.distanceTo(at)))
      const price = max(0,room-clear+stand)+2*max(0,elbow-near)+.12*(5-views)+.10*min(snags,5)+(solid ? 0 : max(0,1-crowd))
      if (price > cost-.02) continue
      cost = price
      best = { at, heading, room: clear-stand }
      if (cost < .01) break
    }
    if (!solid) taken.push(best.at)
    return best
  }
}

const eye = V(), local = V(), hole = V(), nape = V(), face = V(), outward = V(), aim = V()
const pulse = (x: number, a: number, b: number, c: number, d: number) => smooth((x-a)/(b-a))*(1-smooth((x-c)/(d-c)))
const fract = (x: number) => x-Math.floor(x)

export function redSeaLife(w, reefFace?: { wall: T.Mesh, rocks: T.InstancedMesh } | void) {
  if (w.zone == null ? !residents[w.dive.site.id] : w.zone !== 1) return
  // The Saddle is the only rock near the line at the Blue Hole.
  const formation = reefFace || undefined
  const saddle = w.arch?.getObjectByName('Saddle') as T.Mesh | undefined
  const rocks: T.Object3D[] = saddle ? [saddle] : formation ? [formation.wall,formation.rocks,...formation.rocks.children] : []
  // The bank of the garden, its boulders and the broader corals.
  if (w.zone === 1) rocks.push(w.bed,...w.scene.children.filter(o => o instanceof T.InstancedMesh &&
    (o.geometry.type === 'IcosahedronGeometry' || o.geometry.parameters?.radialSegments > 6)))
  const plates = w.scene.getObjectByName('Sponge and plate colonies')
  if (plates) rocks.push(plates)
  let material = (saddle ?? formation?.wall)?.material as T.ShaderMaterial | undefined
  const reef = w.zone === 1 ? garden : residents[w.dive.site.id]
  const twigs = w.scene.children.filter(o => o instanceof T.InstancedMesh && o.geometry.parameters?.radialSegments === 5)
  const seat = seats(w,rocks,twigs), home = group(w.scene)
  home.name = 'Red Sea residents'
  const act: ((t: number, near: T.Vector3) => void)[] = [], refuges: Refuge[] = []
  if (!material) {
    material = w.sea.reefMaterial()
    material.defines = { ...material.defines, CLIFF_LIGHT: 1 }
  }
  for (const [n,c] of reef.dens.entries()) {
    const shape = { ...standard, seed: 7+w.dive.site.id+n, ...c.den }
    // The rock behind must not show inside, so it sets the depth.
    const { at, heading, room } = seat(c,{ solid: true, wide: 1.3*shape.width, tall: 1.5*shape.height, room: shape.depth+.06, elbow: 0 })
    shape.depth = clamp(room-.06,.30,shape.depth)
    const rig = group(home,at.x,at.y,at.z)
    rig.rotation.y = heading
    rocks.push(reefDen(rig,shape,w.low,material))
    rig.updateMatrixWorld()
    act.push(tenant(w,rig,c.species,c.size,shape))
    // Keep a swimmer's lens in open water, an arm's length from the snout.
    refuges.push({ pos: V(0,0,-shape.radius).applyMatrix4(rig.matrixWorld), clearance: shape.radius+.40+.70*c.size, velocity: V() })
  }
  const add = lionfishes(w)
  for (const c of reef.lions) {
    const { at, heading } = seat(c,{ solid: false, wide: .42, tall: .34, room: c.off, elbow: .30+.5*c.length })
    act.push(hover(add,home,at,heading,c))
    refuges.push({ pos: at, clearance: .52+c.length, velocity: V() })
  }
  // Past the range of the water nothing here can be seen, so skip it.
  const middle = V(), range = w.dive.site.vis+6
  for (const part of home.children) middle.addScaledVector(part.position,1/home.children.length)
  // The opening frame draws every part, wherever the lens points. No shader
  // is then left to build in the middle of a descent.
  home.traverse(o => {
    if (!(o instanceof T.Mesh)) return
    o.frustumCulled = false
    o.onAfterRender = () => { o.frustumCulled = true }
  })
  for (const step of act) step(0,middle.clone().setY(9))
  return Object.assign((t: number, diver: T.Vector3) => {
    home.visible = middle.distanceTo(diver) < range
    if (home.visible) for (const step of act) step(t,diver)
  }, { refuges })
}

// The moray rests on the sill with its head in the light. Every few breaths
// it reaches further out, looks about and settles back.
function tenant(w, rig: T.Group, species: Species, size: number, den: Den) {
  const eel = moray(w,rig,species,size), lift = -den.height+.080*size
  eel.outward.value.set(0,0,1).applyQuaternion(rig.quaternion)
  local.set(0,0,-.05*size).applyMatrix4(rig.matrixWorld)
  eel.shelter.value.set(local.x,local.y,local.z,.23*size)
  const inverse = rig.matrixWorld.clone().invert(), k = rig.position.x*1.7+rig.position.y
  return (t: number, diver: T.Vector3) => {
    eye.copy(diver).applyMatrix4(inverse)
    const distance = max(.01,hypot(eye.x,eye.y,eye.z-.3)), front = smooth((eye.z-.2)/.7)
    const heed = smooth((5.6-distance)/3)*front, alarm = smooth(((.7+.85*size)-distance)/.7)*front
    const cycle = fract(t/27+.13*k), curious = pulse(cycle,.10,.30,.62,.86)
    const reach = mix(.31+.19*curious+.018*sin(.83*t+k),.07,alarm)
    // Slow sweeps of the free neck, wider the further it is out.
    const free = smooth((reach-.05)/.3)
    nape.set((.018+.055*free)*sin(.29*t+k)+.014*free*sin(.77*t),.016*free*(1+sin(.41*t+1.3*k))+.030*curious*free,reach-.10)
      .multiplyScalar(size)
    nape.y += lift
    const yaw = .34*sin(.23*t+2*k)+.16*sin(.59*t)
    aim.copy(eye).sub(nape)
    const turn = mix(yaw,clamp(Math.atan2(aim.x,max(.05,aim.z)),-.85,.85),.72*heed)
    const tilt = mix(.05+.05*sin(.37*t+k),clamp(Math.atan2(aim.y,hypot(aim.x,aim.z)),-.30,.34),.6*heed)
    face.set(sin(turn)*cos(tilt),sin(tilt),cos(turn)*cos(tilt))
    hole.set(0,lift,-.12*size)
    lay(eel,hole,outward.set(0,0,1),nape,face,size)
    // Four to five seconds a breath. The jaws part slowly, and the gills
    // empty as they close.
    const breath = t/4.4+.10*sin(.31*t+k), s = fract(breath+.09*sin(2*PI*breath))
    const yawn = pulse(fract(t/53+.21*k),.40,.425,.44,.475)
    eel.gape.value = .050+.150*(.5-.5*cos(2*PI*s))+.34*yawn+.26*alarm
    eel.breath.value = .5-.5*cos(2*PI*(s-.40))
    eel.ripple.value = 1.7*t
  }
}

// Lionfish barely swim. They hang nose down on slow fans, drift a hand's
// breadth, then turn. Approached, they spread every fin and lean the spines
// of the back towards the visitor.
function hover(add: ReturnType<typeof lionfishes>, home: T.Group, at: T.Vector3, heading: number, c: Hover) {
  const body = group(home), own = add(body), scale = c.length/1.29, k = c.seed*2.17
  body.name = 'Red Sea lionfish'
  body.scale.setScalar(scale)
  const out = V(sin(heading),0,cos(heading)), side = V(out.z,0,-out.x)
  // Nose along +X. Swim along the rock, showing a flank to open water.
  const base = Math.atan2(-side.z,side.x)+(c.facing < 0 ? PI : 0)
  let was = -1, yawWas = 0
  return (t: number, diver: T.Vector3) => {
    const slow = .11*t+k, sway = sin(slow)+.35*sin(2.3*slow+1.1)
    body.position.copy(at).addScaledVector(side,.24*sway*c.facing).addScaledVector(out,.055*sin(1.7*slow+.6))
    body.position.y += .075*sin(.83*slow+k)+.012*sin(.9*t+k)
    const distance = local.copy(diver).sub(body.position).length()
    const heed = smooth((2.7-distance)/1.5)
    const yaw = base+.55*sin(.77*slow+.4)+.30*sin(1.9*slow+k)
    // Spines lean towards whoever is close.
    const across = local.dot(out) > 0 ? 1 : -1
    const facing = cos(yaw)*-side.z+sin(yaw)*-side.x > 0 ? 1 : -1
    body.rotation.set(.10*sin(.6*slow+2)+.34*heed*across*facing,yaw,-.16+.07*sin(1.3*slow)-.20*heed,'YZX')
    const dt = t-was, spin = was >= 0 && dt > 0 && dt < .25 ? (yaw-yawWas)/dt : 0
    was = t
    yawWas = yaw
    own.turn.value += (clamp(-spin*.9,-.35,.35)-own.turn.value)*min(1,max(0,dt < .25 && dt > 0 ? dt*2 : 1))
    const effort = .16+.20*(.5+.5*cos(slow))+.18*heed
    own.scull.value = 1.55*t+.5*sin(.23*t+k)+k
    own.beat.value = 1.9*t+.4*sin(.31*t)+k
    own.power.value = .010+.050*effort
    own.flare.value = .77+.09*sin(.47*slow+k)+.20*heed
  }
}
