// Residents of the Egyptian reefs. A giant moray keeps to its crevice and
// lionfish hang beside the rock, at the sites where dive centres report
// them. Positions within each site are the game's own.
// https://www.happyunderpressure.com/dive-sites/blue-hole/
// https://www.sinaidivers.com/en/backpackers-dahab/dive-sites/
// https://www.cdws.travel/divesites/dahab
import * as T from 'three'
import { group, V } from './ocean.ts'
import { clamp, mix, smooth } from './engine.ts'
import { archRimDepth, cliffRimDepth, dahabAxis } from './reef-light.ts'
import { lionfishes } from './lionfish.ts'
import { lay, moray, type Species } from './moray.ts'
import { reefDen, underneath, type Den } from './reef-den.ts'
import { nightfall, reefLife, type Ground, type Home, type Sight } from './reef-life.ts'
import { indexed, rockAhead, rockAround, rockThrough, room, twigsAround } from './reef-rock.ts'

const { sin, cos, PI, max, min, abs, hypot } = Math
const up = V(0,1,0)

// x and depth on the reef in metres. Off the Lighthouse there is only sand,
// so `z` and the height above it take the place of a face and a depth.
type Spot = { x: number, z?: number, depth: number }
// `rise` is how steeply the neck climbs out, for a den that is seen from
// above. In radians.
type Crevice = Spot & { species: Species, size: number, rise?: number, den?: Partial<Den> }
// `turned` is how far its nose points away from the rock, in radians. The
// shallow ones show their side to a swimmer who comes from the buoy.
type Hover = Spot & { off: number, length: number, facing: number, seed: number, turned?: number }
type Reef = { dens: Crevice[], lions: Hover[], homes: Home[] }
export type Refuge = { pos: T.Vector3, clearance: number, velocity: T.Vector3 }
// An animal that can be photographed by name: where it is just now, how
// much of it shows, a place in open water to take its picture from, and
// whether rock hides it from an eye anywhere else.
export type Portrait = { key: string, name: string, note: string, pos: T.Vector3, length: number, stand: T.Vector3, clear: (eye: T.Vector3) => boolean }
export const residents: Record<number, Reef> = {
  // On the shallow rim beside the Saddle, where a surface swim passes over.
  1: { dens: [{ x: 6.2, depth: 3.9, species: 'giant', size: 1.05, rise: .34, den: { foot: .75, below: 2, above: .70, shoulders: .55, light: .70 } }],
    lions: [{ x: 4.4, depth: 4.2, off: .50, length: .34, facing: 1, seed: 1, turned: 1.4 }, { x: 7.7, depth: 3.7, off: .48, length: .32, facing: -1, seed: 4 }],
    homes: [{ x: 4.5, depth: 3.7, goldies: [60,28], males: 7, size: 1, pair: true, grazers: true }] },
  9: { dens: [{ x: -2.95, z: -1.95, depth: .68, species: 'giant', size: 1,
      den: { above: .74, below: 1.75, foot: 1, sweep: PI } }],
    lions: [{ x: -2.55, z: -3.35, depth: 1.15, off: 0, length: .34, facing: 1, seed: 2 }],
    homes: [{ x: -2.95, z: -1.95, depth: 1.25, goldies: [14,8], males: 2, size: .72 }] },
  // A moray and a lionfish live just under the crest, next to the corals and
  // the goldies that a swim from the buoy comes to first. The second lionfish
  // hunts deeper, on the part of the wall nearest to the line.
  24: { dens: [{ x: -1.9, depth: 2.35, species: 'giant', size: 1.05, rise: .50, den: { above: .72, shoulders: .45 } }],
    lions: [{ x: -.7, depth: 1.9, off: .55, length: .34, facing: 1, seed: 3, turned: 1.1 }, { x: -1.1, depth: 7.8, off: .60, length: .35, facing: -1, seed: 6 }],
    homes: [{ x: .4, depth: 1.8, goldies: [54,25], males: 7, size: 1, pair: true, grazers: true }, { x: -2.2, depth: 6.9, goldies: [28,14], males: 3, size: .8 }] },
  45: { dens: [{ x: -1.9, depth: 2.35, species: 'giant', size: 1.08, rise: .50, den: { above: .72, shoulders: .60, seed: 58 } }],
    lions: [{ x: -.7, depth: 1.9, off: .55, length: .33, facing: 1, seed: 5, turned: 1.1 }, { x: -1.1, depth: 7.9, off: .60, length: .35, facing: 1, seed: 8 }],
    homes: [{ x: .4, depth: 1.9, goldies: [54,26], males: 7, size: 1.05, pair: true, grazers: true }, { x: -2.2, depth: 6.9, goldies: [27,13], males: 3, size: .8 }] },
}
// The photo swim over the coral garden. Close enough for a portrait.
export const garden: Reef = {
  dens: [{ x: 1.5, depth: 8.3, species: 'giant', size: 1.05, den: { sweep: PI } },
    { x: -1.9, depth: 8.5, species: 'geometric', size: .42,
      den: { radius: .80, above: .55, below: .95, width: .165, height: .064, depth: .40, sweep: PI, shoulders: .2, seed: 23 } }],
  lions: [{ x: -.35, depth: 7.9, off: .50, length: .34, facing: 1, seed: 7 }, { x: 3.5, depth: 7.4, off: .48, length: .30, facing: -1, seed: 9 }],
  homes: [{ x: .05, depth: 7.4, goldies: [48,24], males: 6, size: .95, pair: true, grazers: true }],
}
const standard: Den = { radius: 1, above: .92, below: 1.45, width: .31, height: .130, depth: .66, tail: 2.1, climb: .22, sweep: 2.3, foot: 0, seed: 7 }

const steps = [-1,-.75,-.5,-.25,0,.25,.5,.75,1]
const bundle = steps.flatMap(i => steps.map(j => [i,j])).filter(([i,j]) => hypot(i,j) < 1.2)
const around = [-1,0,1].flatMap(x => [-1,0,1].flatMap(y => [-1,0,1].map(z => V(x,y,z)))).filter(d => d.lengthSq()).map(d => d.normalize())
const nearby = [[0,0],[-.3,0],[.3,0],[0,.3],[0,-.3],[-.6,0],[.6,0],[-.4,.5],[.4,.5],[-.9,0],[.9,0],[-.4,-.5],[.4,-.5],[0,-.8],[0,.8],
  [-.9,.5],[.9,.5],[-1.2,0],[1.2,0],[-.9,-.6],[.9,-.6],[-.7,.9],[.7,.9],[-1.2,.6],[1.2,.6],[-1.5,0],[1.5,0]]

// Where a resident lives: the middle of an opening or the centre of a
// patrol, the direction of open water, and how much room is behind it.
type Place = { at: T.Vector3, heading: number, room: number }
type Space = { solid: boolean, wide: number, tall: number, room: number, elbow: number }
function seats(w, rocks: T.Object3D[], twigs: T.InstancedMesh[], placed: Map<string, Float32Array>) {
  const { site } = w.dive, photo = w.zone != null, taken: T.Vector3[] = []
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
      // Nobody settles in the wash of the waves.
      if (spot.y > -1.5) continue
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
        // Nor may a twig cross the middle of a lionfish.
        return rockAhead(rock,from,look.divideScalar(far)) > far-.1 && (solid || !sprigs.some(p => {
          const a = local.copy(p).sub(from).dot(look)
          return a > .5 && a < far-.1 && local.addScaledVector(look,-a).length() < .08
        }))
      }).length
      const crowd = min(9,...taken.map(p => p.distanceTo(at)))
      const price = max(0,room-clear+stand)+2*max(0,elbow-near)+.12*(5-views)+(views < 4 ? .4 : 0)+.10*min(snags,5)+(solid ? 0 : max(0,1-crowd))
      if (price > cost-.02) continue
      cost = price
      best = { at, heading, room: clear-stand }
      if (cost < .01) break
    }
    // Nor does a lionfish hang in front of a moray.
    taken.push(solid ? best.at.clone().addScaledVector(out,.3) : best.at)
    return best
  }
}

// The rock and the open water round the home of the smaller fish.
function ground(w, rocks: T.Object3D[], plates: T.Object3D | undefined, h: Home, taken: Ground['taken'], placed: Map<string, Float32Array>): Ground {
  const { site } = w.dive, photo = w.zone != null, hole = site.id === 1 && !photo, sand = site.id === 9 && !photo
  const heading = sand ? Math.atan2(-h.x,-.49-h.z!) : hole ? dahabAxis : PI
  const out = V(sin(heading),0,cos(heading)), side = V(out.z,0,-out.x), into = out.clone().negate()
  // Metres from the line to the rock face, and to the camera's rail.
  const far = hole ? 10 : photo ? 3.6 : h.pair ? 6.6 : 5, at = sand ? V(h.x,h.depth-w.shoreFloor(h.x,h.z),h.z) :
    side.clone().multiplyScalar(hole ? h.x : -h.x).addScaledVector(into,far).addScaledVector(up,-h.depth)
  const beside = (along: number, rise: number) => {
    const from = at.clone().addScaledVector(side,along).addScaledVector(up,rise), near = rockAround(rocks,from,2.2,placed,true)
    return max(...[-.9,-.45,0,.45,.9].flatMap(x => [-.3,.1,.5].map(y =>
      from.dot(out)+far-rockAhead(near,b.copy(from).addScaledVector(out,far).addScaledVector(side,x).addScaledVector(up,y),into))),at.dot(out)-1.6)
  }
  const reach = hole ? 3.8 : 4.2, stone = indexed(rockAround(rocks.filter(o => o !== plates),at,reach,placed,true))
  return { at, out, side, stone, rock: plates ? indexed(stone.concat(rockAround([plates],at,reach,placed))) : stone, rail: photo ? -1 : sand ? at.dot(out)+1.6 : hole ? -6 : -3.62, taken,
    beside: sand || hole ? undefined : beside }
}

// Whether an eye sees an animal past the rock. The last hand's breadth is
// the stone that it rests on.
const plain = (rock: number[], pos: T.Vector3) => (from: T.Vector3) => {
  const far = b.copy(pos).sub(from).length()
  return rockAhead(rock,from,b.divideScalar(far)) > far-.16
}
// About level with the animal and `beside` radians to one side, with
// nothing in the way and elbow room all round.
function vantage(rock: number[], twigs: T.Vector3[], taken: Refuge[], home: T.Vector3, out: T.Vector3, length: number, away: number, beside: number) {
  const side = V(out.z,0,-out.x), at = V(), ray = V(), p = V(), best = home.clone().addScaledVector(out,away).addScaledVector(up,.3)
  let least = Infinity
  for (const far of [away,1.18*away,1.4*away]) for (const turn of [.35,-.35,.1,-.1,.6,-.6,.85,-.85,1.1,-1.1,1.3,-1.3]) for (const rise of [.16,.32,.04,.50]) {
    at.copy(home).addScaledVector(out,far*cos(turn)*cos(rise)).addScaledVector(side,far*sin(turn)*cos(rise)).addScaledVector(up,far*sin(rise))
    let price = .5*(far/away-1)+.45*abs(abs(turn)-beside)+.22*abs(rise-.16)
    for (const o of taken) price += 6*max(0,o.clearance+.06-o.pos.distanceTo(at))
    if (price >= least) continue
    price += 1.2*max(0,.62-room(rock,at,.62))
    // Both ends of the animal, and above and below it.
    for (const [x,y] of [[0,0],[.45,0],[-.45,0],[0,.4],[0,-.3]]) {
      const reach = p.copy(home).addScaledVector(side,x*length).addScaledVector(up,y*length).sub(at).length()
      if (rockAhead(rock,at,ray.copy(p).divideScalar(reach)) < reach-.06) price += x || y ? .35 : 2
      for (const twig of twigs) { const a = local.copy(twig).sub(at).dot(ray); if (a > .2 && a < reach-.1 && local.addScaledVector(ray,-a).length() < .05) price += .05 }
    }
    if (price < least) { least = price; best.copy(at) }
  }
  return best
}

// How far to one side of the opening a moray lies, in sizes.
const LEAN = -.075
const b = V(), eye = V(), local = V(), hole = V(), nape = V(), face = V(), outward = V(), aim = V()
const pulse = (x: number, a: number, b: number, c: number, d: number) => smooth((x-a)/(b-a))*(1-smooth((x-c)/(d-c)))
const fract = (x: number) => x-Math.floor(x)

export function redSeaLife(w, reefFace?: { wall: T.Mesh, rocks: T.InstancedMesh } | void, flat?: T.Mesh) {
  if (w.zone == null ? !residents[w.dive.site.id] : w.zone !== 1) return
  // The Saddle is the only rock near the line at the Blue Hole.
  const formation = reefFace || undefined
  const saddle = w.arch?.getObjectByName('Saddle') as T.Mesh | undefined
  // The rim of a wall and its boulders are meshes of their own. Their stone
  // melts into the light at the surface.
  const lip = (w.arch?.getObjectByName('Refracting rim') ?? formation?.wall.children[0]) as T.Mesh<T.BufferGeometry, T.ShaderMaterial> | undefined
  const rocks: T.Object3D[] = saddle ? [saddle,...lip ? [lip] : []] : formation ?
    [formation.wall,...formation.wall.children,formation.rocks,...formation.rocks.children] : []
  // The bank of the garden, its boulders and the broader corals.
  if (w.zone === 1) rocks.push(w.bed,...w.scene.children.filter(o => o instanceof T.InstancedMesh &&
    (o.geometry.type === 'IcosahedronGeometry' || o.geometry.parameters?.radialSegments > 6)))
  const plates = w.scene.getObjectByName('Sponge and plate colonies')
  if (plates) rocks.push(plates)
  let material = (saddle ?? formation?.wall)?.material as T.ShaderMaterial | undefined
  const reef = w.zone === 1 ? garden : residents[w.dive.site.id]
  const twigs = w.scene.children.filter(o => o instanceof T.InstancedMesh && o.geometry.parameters?.radialSegments === 5)
  const placed = new Map<string, Float32Array>(), seat = seats(w,rocks,twigs,placed), home = group(w.scene)
  home.name = 'Red Sea residents'
  // Water that belongs to a moray or a lionfish. No coral grows there.
  const act: ((t: number, near: T.Vector3) => void)[] = [], refuges: Refuge[] = [], taken: Ground['taken'] = []
  const sights: (Sight & { out: T.Vector3, size: number })[] = []
  if (!material) {
    material = w.sea.reefMaterial()
    material.defines = { ...material.defines, CLIFF_LIGHT: 1, REEF_DEN: 1, ...(w.zone === 1 && { BED_REEF: 1, LIVING_ROCK: 1 }) }
  }
  for (const [n,c] of reef.dens.entries()) {
    const shape = { ...standard, seed: 7+w.dive.site.id+n, ...c.den }
    // The rock behind must not show inside, so it sets the depth.
    const { at, heading, room } = seat(c,{ solid: true, wide: 1.3*shape.width, tall: 1.5*shape.height, room: shape.depth+.06, elbow: 0 })
    shape.depth = clamp(room-.06,.30,shape.depth)
    const rig = group(home,at.x,at.y,at.z)
    rig.rotation.y = heading
    // A den that reaches into the rim has to fade with it.
    const rock = reefDen(rig,shape,w.low,lip && at.y+shape.above > -(saddle ? archRimDepth : cliffRimDepth) ? lip.material : material)
    rocks.push(rock)
    rig.updateMatrixWorld()
    const out = V(0,0,1).transformDirection(rig.matrixWorld), snout = at.clone()
    act.push(morayInDen(w,rig,c,rock,shape,snout))
    // Keep a swimmer's lens in open water, an arm's length from the snout.
    // From the side it can come close enough for a portrait.
    refuges.push({ pos: V(0,0,-.45*shape.radius).applyMatrix4(rig.matrixWorld), clearance: .45*shape.radius+.40+.70*c.size, velocity: V() })
    taken.push({ pos: V(0,-.05,.40).applyMatrix4(rig.matrixWorld), reach: .30+.48*c.size })
    sights.push({ key: 'moray', name: c.species === 'giant' ? 'Giant moray' : 'Geometric moray', home: at, pos: snout, front: at.clone().addScaledVector(out,.95), out, size: c.size, length: .30*c.size })
  }
  const add = lionfishes(w)
  for (const c of reef.lions) {
    const { at, heading } = seat(c,{ solid: false, wide: .42, tall: .34, room: c.off, elbow: .30+.5*c.length })
    const pos = at.clone()
    act.push(hover(w,add,home,at,heading,c,pos))
    refuges.push({ pos: at, clearance: .52+c.length, velocity: V() })
    taken.push({ pos: at, reach: .30+c.length })
    const out = V(sin(heading),0,cos(heading))
    sights.push({ key: 'lionfish', name: 'Red Sea lionfish', home: at, pos, front: at.clone().addScaledVector(out,.35), out, size: c.length, length: c.length })
  }
  const life = reefLife(w,reef.homes.map(h => ({ home: h, ground: ground(w,flat ? [...rocks,flat] : rocks,plates,h,taken,placed) })))
  if (life) refuges.push(...life.refuges)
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
  // Whether the reef hides one of them, for those that anybody comes near.
  // Only a photo swim looks for them one by one: the nearer lionfish, then
  // each of the morays.
  const portraits: Portrait[] = [], met = sights.filter(s => w.zone != null || s.home.y > -7).sort((a,b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
  const centre = met.reduce((sum,s) => sum.addScaledVector(s.home,1/met.length),V()), wide = 4.6+max(0,...met.map(s => s.home.distanceTo(centre)))
  const rock = met.length ? indexed(rockAround([...rocks,...flat?.parent?.children ?? [],...life?.growth ? [life.growth] : []],centre,wide,placed)) : []
  for (const s of met) {
    const { size, out, pos } = s, lion = s.key === 'lionfish', giant = s.name === 'Giant moray', snout = plain(rock,pos), throat = V(), neck = plain(rock,throat)
    // The tip of a snout above a coral does not show anybody a moray.
    const clear = s.clear = lion ? snout : (from) => snout(from) && (throat.lerpVectors(pos,s.home,.4), neck(from))
    s.room = (at,near) => room(rock,at,.8,near)
    if (w.zone == null || lion && portraits.length) continue
    // A moray at rest shows its head and neck, best seen half from the side.
    const middle = lion ? s.home : s.home.clone().addScaledVector(out,.30*size).addScaledVector(local.set(out.z,0,-out.x),LEAN*size).setY(pos.y)
    const length = lion ? 1.25*size : .46*size, [away,beside] = lion ? [1.12,.1] : [.48+.42*size,.95]
    portraits.push({ key: lion ? 'lionfish' : giant ? 'moray' : 'geometric', name: s.name, pos, length, clear,
      note: lion ? 'Its spines are venomous. It spreads them when you come close.' : 'It opens and closes its mouth to breathe.',
      stand: vantage(rock,twigsAround(twigs,middle,2.4),refuges,middle,out,length,away,beside) })
  }
  return Object.assign((t: number, diver: T.Vector3) => {
    home.visible = middle.distanceTo(diver) < range
    if (home.visible) for (const step of act) step(t,diver)
    life?.step(t,diver)
  }, { refuges, portraits, sights: [...life?.sights ?? [],...sights], colonies: life?.colonies ?? [], taken, rocks, placed })
}

// The moray rests on the sill with its head in the light. Every few breaths
// it reaches further out, looks about and settles back.
export function morayInDen(w, rig: T.Group, { species, size, rise = 0 }: Pick<Crevice,'species'|'size'|'rise'>, rock: T.Mesh, shape: Den, snout = V()) {
  const stone = underneath(rock,shape,LEAN*size)
  // The belly sinks a little where it carries the weight of the neck. It
  // lies along the closed end of the crack, never in the middle.
  const eel = moray(w,rig,species,size), lift = stone.height+.057*size, lean = LEAN*size
  eel.outward.value.set(0,0,1).applyQuaternion(rig.quaternion)
  local.set(0,0,-.05*size).applyMatrix4(rig.matrixWorld)
  eel.shelter.value.set(local.x,local.y,local.z,.23*size)
  eel.sill.value.set(rig.position.y+stone.height,.05*size+.11)
  const inverse = rig.matrixWorld.clone().invert(), k = rig.position.x*1.7+rig.position.y
  return (t: number, diver: T.Vector3) => {
    eye.copy(diver).applyMatrix4(inverse)
    // Metres from where its snout rests. Divers are used to morays that
    // stay put until a hand would reach them.
    const distance = max(.01,hypot(eye.x-lean,eye.y,eye.z-.4*size)), front = smooth((eye.z-.1)/.5)
    const heed = smooth((5.6-distance)/3)*front, alarm = smooth((.72-distance)/.42)*front
    const cycle = fract(t/27+.13*k), curious = pulse(cycle,.10,.30,.62,.86)
    // They hunt by smell after dark, and hardly draw back between looks.
    const late = nightfall(w), reach = mix(.36+.05*late+(.145-.05*late)*curious+.018*sin(.83*t+k),.07,alarm)
    // Slow sweeps of the free neck, wider the further it is out.
    const free = smooth((reach-.05)/.3)
    nape.set((.018+.055*free)*sin(.29*t+k)+.014*free*sin(.77*t),.016*free*(1+sin(.41*t+1.3*k))+.030*curious*free,reach-.10)
      .multiplyScalar(size)
    nape.x += lean*(1-.35*free)
    nape.y += lift+.26*rise*free*size
    const yaw = (1+.30*late)*(.34*sin(.23*t+2*k)+.16*sin(.59*t))
    aim.copy(eye).sub(nape)
    // Its eyes are on the sides of its head, so it watches a visitor half
    // in profile and only turns part of the way.
    const turn = mix(yaw,.38*clamp(Math.atan2(aim.x,max(.05,aim.z)),-1.1,1.1),.80*heed)
    // It looks up at whoever swims above.
    const tilt = mix(.05+.05*sin(.37*t+k)+rise*free,clamp(Math.atan2(aim.y,hypot(aim.x,aim.z)),-.30,.34+.7*rise),.6*heed)
    face.set(sin(turn)*cos(tilt),sin(tilt),cos(turn)*cos(tilt))
    hole.set(lean,lift,-.12*size)
    lay(eel,hole,outward.set(0,0,1),nape,face,size)
    snout.copy(nape).addScaledVector(face,.07*size).applyMatrix4(rig.matrixWorld)
    // Four to five seconds a breath. The jaws part slowly and shut faster.
    // The throat fills behind them, then empties through the gills.
    const breath = t/4.4+.10*sin(.31*t+k), s = fract(breath+.09*sin(2*PI*breath)), wave = (late: number) => .5-.5*cos(2*PI*(s-late))
    const yawn = pulse(fract(t/53+.21*k),.40,.425,.44,.475)
    eel.gape.value = .045+.185*wave(0)+.34*yawn+.26*alarm
    eel.breath.value = wave(.20)
    eel.vent.value = wave(.52)**2
    eel.ripple.value = 1.7*t
    // Too far off to make out, the shadow can wait.
    if (distance < 9) stone.shade(eel.joints,7,.060*size)
  }
}

// Lionfish barely swim. They hang nose down on slow fans, drift a hand's
// breadth, then turn. Approached, they spread every fin and lean the spines
// of the back towards the visitor.
function hover(w, add: ReturnType<typeof lionfishes>, home: T.Group, at: T.Vector3, heading: number, c: Hover, pos: T.Vector3) {
  const body = group(home), own = add(body), scale = c.length/1.29, k = c.seed*2.17
  body.name = 'Red Sea lionfish'
  body.scale.setScalar(scale)
  const out = V(sin(heading),0,cos(heading)), side = V(out.z,0,-out.x)
  // Nose along +X. Swim along the rock, showing a flank to open water.
  local.copy(side).multiplyScalar(c.facing*cos(c.turned ?? 0)).addScaledVector(out,sin(c.turned ?? 0))
  const base = Math.atan2(-local.z,local.x)
  let was = -1, yawWas = 0
  return (t: number, diver: T.Vector3) => {
    const slow = .11*t+k, sway = sin(slow)+.35*sin(2.3*slow+1.1), late = nightfall(w)
    body.position.copy(at).addScaledVector(side,(.24+.06*late)*sway*c.facing).addScaledVector(out,.055*sin(1.7*slow+.6))
    body.position.y += .075*sin(.83*slow+k)+.012*sin(.9*t+k)
    // About once a minute it hunts: fans spread to either side like a net,
    // nose down, it creeps along the rock and herds small fish against it.
    // From dusk on that takes up most of its time.
    const cycle = fract(t/61+.23*k), hunt = pulse(cycle,.30-.18*late,.37-.18*late,.47+.32*late,.56+.32*late)
    body.position.addScaledVector(side,.20*hunt*c.facing).addScaledVector(out,-.05*hunt)
    pos.copy(body.position)
    const distance = local.copy(diver).sub(body.position).length()
    const heed = smooth((2.7-distance)/1.5)
    // It idles along the rock. Whoever comes near is shown a flank and the
    // spines, turned away from as little as it takes.
    const idle = base+.40*sin(.77*slow+.4)+.22*sin(1.9*slow+k), level = 1/hypot(local.x,local.z,1)
    const nose = (cos(idle)*local.x-sin(idle)*local.z)*level, flank = (-sin(idle)*local.x-cos(idle)*local.z)*level
    const yaw = idle-.95*nose*flank*smooth((6.5-distance)/3)
    // Spines lean towards whoever is close.
    const across = local.dot(out) > 0 ? 1 : -1
    const facing = cos(yaw)*-side.z+sin(yaw)*-side.x > 0 ? 1 : -1
    body.rotation.set(.10*sin(.6*slow+2)+.34*heed*across*facing,yaw,-.16+.07*sin(1.3*slow)-.20*heed-.17*hunt,'YZX')
    const dt = t-was, spin = was >= 0 && dt > 0 && dt < .25 ? (yaw-yawWas)/dt : 0
    was = t
    yawWas = yaw
    own.turn.value += (clamp(-spin*.9,-.35,.35)-own.turn.value)*min(1,max(0,dt < .25 && dt > 0 ? dt*2 : 1))
    const effort = .16+.20*(.5+.5*cos(slow))+.18*heed
    own.scull.value = 1.55*t+.5*sin(.23*t+k)+k+2*PI*smooth((cycle-.30+.18*late)/.26)
    own.beat.value = 1.9*t+.4*sin(.31*t)+k
    own.power.value = .010+.050*effort
    own.flare.value = min(1.04,.75+.09*sin(.47*slow+k)+.22*max(heed,hunt))
  }
}
