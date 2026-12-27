// Who the athlete answers at the surface.
//
// In training the safety swimmer comes round the open side of the float and
// waits face to face. In an official attempt a judge takes that place, hands
// off, and the safety stays close by. Seen from outside, the safety swimmer
// stops square to the athlete's chest, so that the lens can look past their
// shoulder at the face and the hand that are meant for them. Positions and
// glances follow the dive clock. A replay seek has no earlier frame to catch
// up with.
import * as T from 'three'
import { Outfit } from './companion.ts'
import { Athlete } from './diver.ts'
import { clamp, mix, smooth, type Dive } from './engine.ts'
import { floatCover } from './float-fit.ts'
import { blinks, sightline } from './gaze.ts'
import { V } from './ocean.ts'
import { holdPost } from './static.ts'
import { afterword, signals } from './surface.ts'
import { displacement } from './swell.ts'
import { printed } from './tags.ts'

const { PI, abs, atan2, cos, log, max, min, sin } = Math

export const official = (d: Dive) => !!d.opts.mode && d.opts.mode !== 'Training'

// Officials keep to the next lane. The rope is at 1.25 m, so wherever the
// swimmer comes up nobody has to pass through it. A buddy needs room to
// raise a hand on their own side of it. A judge only treads water.
const nextLane = (d: Dive) => official(d) ? 1.98 : 2.12
// Side on, a shoulder and a sculling hand fit between here and the wall.
const wallMark = 24.56
const direction = (d: Dive) => !d.sta && d.laps % 2 ? -1 : 1
// Square to the athlete, a buddy's arms need more room at the near wall.
const reach = (d: Dive) => official(d) || direction(d) > 0 ? wallMark : 24.29
// A little further along the lane than the swimmer, clear of the raised
// hand. At the far wall that hand comes down across the lane, so there
// the better place is just behind the shoulder.
const ahead = (d: Dive, dir = direction(d)) => d.sta ? .75 : dir > 0 ? 1.5 : -1.9
const beyond = -.32
// How far a buddy at the end of a length turns their shoulders from the line
// to the athlete. The lens stands behind them after a way out and across from
// them after a way back. Either way the hand that answers clears their hood
// and its circle stays open to the lens, and to the athlete's own eyes.
const shoulders = (d: Dive) => direction(d) > 0 ? -.8 : 0
const returningBuddy = (d: Dive) => d.pool && !official(d) && direction(d) < 0

// Open water in training. There is one way round and one place to stop, for the
// athlete's own eyes and for every other camera. It stays close to the line, or
// the safety swimmer leaves the picture on a phone. They come up `near`, clear
// of the athlete's last pull, and ease back to their `post` over the first
// breaths. There both faces and both raised hands fit side by side, and the
// mask in the athlete's other hand shows between their hood and the answer. `turn`
// brings the shoulders round until the hand that answers clears their own hood. `orbit` is as far as
// the lens can go before the athlete's hand covers the athlete's cheek.
export const outside = {
  near: { x: .84, z: .52, turn: -.55 }, post: { x: .99, z: .78, turn: -.85 }, answer: -1.15, roll: .4,
  from: 4.3, over: 3.6, orbit: .125, bend: [V(-.9, 0, .3), V(.7, 0, .95)],
}
const easedBack = (d: Dive, k: 'x' | 'z' | 'turn') => mix(outside.near[k], outside.post[k], smooth(onSurface(d) / 1.8))
/** How far their shoulders are turned from the line to the athlete. The arm that
 * goes up to answer brings its shoulder further round, clear of the mask. The
 * wrist makes up for it with a `roll`, so that the circle still faces them. */
export const shoulderTurn = (d: Dive) => mix(easedBack(d, 'turn'), outside.answer, reply(d))

/** Where the person being answered ends up, in metres on the surface. */
export function station(d: Dive, root: T.Vector3, to = V()) {
  if (d.pool) {
    if (d.sta && !official(d)) return to.set(holdPost(d).x, 0, holdPost(d).z)
    const along = root.z + ahead(d)
    const z = along > wallMark ? root.z + beyond : max(along, -reach(d))
    // Side by side at a wall, a buddy moves over to the middle of the lane.
    // The two are then as far apart as anywhere else, for the lens as well.
    const apart = official(d) ? 0 : Math.sqrt(max(0, 2.6 ** 2 - (z - root.z) ** 2))
    return to.set(max(nextLane(d), apart), 0, z)
  }
  // Clear of the float, a little over an arm's length from both of them.
  const cover = floatCover(d.gear), judged = official(d)
  return to.set((judged ? 1.53 : easedBack(d, 'x')) + (cover?.shiftX || 0), 0, (judged ? .48 : easedBack(d, 'z')) + (cover?.shiftZ || 0))
}

const onSurface = (d: Dive) => d.surfaceTime + (d.presentation || 0)
const signed = (d: Dive) => {
  const { sign, voice } = signals(d.maskAt, d.signalAt, d.deadline, d.rules, d.clipAt)
  return { age: d.protocol >= 2 ? onSurface(d) - sign : -Infinity, words: d.protocol >= 3 ? voice - sign : Infinity }
}

// It takes a moment to read the sign before giving the same one back. Then
// the hand stays up for as long as the athlete's does: until the words are
// out, or to the end where the sign is all there is.
export const reply = (d: Dive) => {
  const { age, words } = signed(d)
  const until = d.rules.handOnly ? Infinity : words < 2.5 ? max(2.5, words + 1.25) : 2.5
  return smooth((age - .5) / .44) * (1 - smooth((age - until) / .6))
}

// The judge sees the protocol out before a hand comes up with the card.
const verdict = (d: Dive, acknowledged: number) => official(d) && d.card
  ? smooth((acknowledged - 1.32) / .7) * (1 - smooth((acknowledged - afterword(d.opts.mode)) / .5)) : 0
const cardColours: Record<string, number> = { white: 0xf6f8f7, yellow: 0xffd21c, red: 0xe5222b }

// Quick taps overlap the lift of the mask with the raised hand. Pan at a
// nearly steady rate there, with a short start and stop.
const steady = (x: number) => {
  const p = clamp(x)
  return p < .15 ? p * p / .255 : p > .85 ? 1 - (1 - p) ** 2 / .255 : (p - .075) / .85
}
// The same bearing on the turn of the circle nearest to a swimmer's heading.
const beside = (angle: number, heading: number) => angle + 2 * PI * Math.round((heading - angle) / (2 * PI))

// Use the same turn of the circle for framing and for looking at the face.
export const faceBearing = (root: T.Object3D, eye: T.Vector3, person: { x: number, z: number }) =>
  beside(atan2(person.x - eye.x, person.z - eye.z), root.rotation.y)

const at = V()
// Bearings of the fingertips, as the hand is right now.
const tips = (rig: Athlete, eye: T.Vector3) => rig.arms[1].fingers.map(finger => {
  rig.root.localToWorld(at.copy(finger[2].to))
  return atan2(at.x - eye.x, at.z - eye.z)
})

/** Between two lengths of a sprint, with nobody to answer yet. */
export const restsAhead = (d: Dive) => !!d.sprint && (d.laps + 1) * 50 < d.target

/** On a phone held upright the people in a pool keep to lanes far behind the
 * athlete. For the end of the last length the lens makes room for the one who
 * gets the sign. Zero until then, one at the surface. */
export const gather = (d: Dive, water: { rising: number }) => !d.pool || d.sta || d.drift || restsAhead(d) ? 0 : water.rising

/** World yaw of the athlete's gaze from the last metres to the end of the
 * protocol. It settles on the person in front, follows the mask up and out,
 * then comes back to them along with the hand. `half` is the angle from the
 * middle of the picture to its side. Only a buddy answers by hand. */
export function regard(d: Dive, root: T.Object3D, eye: T.Vector3, pose, narrow: number, rising: number, half: number,
  face: number, buddy?: Athlete, unclip = 0) {
  const heading = root.rotation.y
  const arriving = heading - (d.pool ? 0 : .25 * narrow)
  // Look for them already as the head comes up for the last time. The
  // breaths between the lengths of a sprint are not addressed to anybody.
  const resting = restsAhead(d)
  const settle = smooth((onSurface(d) + (resting ? 0 : .8 * rising)) / 1.75)
  const lane = pose.lane
  // About the middle of the raised hand, whichever way the shoulders face.
  const hand = heading + (d.pool ? mix(.55, lane?.side > 0 ? -.03 : .28, lane?.landing || 0) : .64)
  // The hand's side of the face. The shoulders still turn on the way up,
  // so pass through the middle instead of changing sides in one frame.
  const toward = clamp((hand - face) / .25, -1, 1)
  // In competition the safety keeps to the far side of the judge. Look
  // between them, so that both fit on a phone.
  const rest = face - (official(d) ? toward * mix(.05, .15, narrow) : 0)
  // The clip comes away in front of the chest. A narrow screen needs
  // almost the midpoint between the hand and the person across the lane.
  const glance = mix(heading, face, mix(.71, .51, narrow))
  const restingYaw = mix(mix(arriving, rest, settle), glance, unclip)
  // A wide screen has room for the hand beside the face. On a phone let
  // the two share the frame, the hand taking the larger part.
  const answer = mix(mix(face, hand, .4), (face + hand) / 2 + toward * .08, narrow)
  const mask = heading + (d.pool ? (lane?.shoulderTurn || 0) - mix(.58, .79, narrow) : -mix(.40, .85, narrow))
  const lift = smooth(pose.remove / .78) * (1 - smooth((pose.remove - .844) / .78))
  const { age } = signed(d)
  // A buddy gives the sign back with the hand on the far side of their face.
  // Once the athlete's own has been seen, move over if the picture ends
  // before it.
  const back = buddy?.arms && age > .7 ? min(answer, beside(min(...tips(buddy, eye)), face) + .97 * half) : answer
  const sign = mix(answer, back, smooth((age - .74) / .4))
  // Stay with the hand for as long as it is up, then be with them a little
  // before it is down.
  const shown = steady(age / .55) * (1 - smooth(pose.handRelease / .7))
  return mix(mix(restingYaw, mask, lift), sign, shown)
}

/** The person to look at, where they are right now. After an early turn or
 * a finish between the walls they may still be on their way. */
export const answerer = (d: Dive, root: T.Vector3, sinceTurn: number, safety?: Athlete): { x: number, z: number } =>
  d.pool ? laneEscort(d, root, 1) : official(d) ? judgePost(d, root, sinceTurn) : safety.root.position

/** How far the escort has come round to the front. The last metres go by
 * depth and by time, whichever is later, so an early turn never rushes it. */
export const roundFront = (d: Dive, depth: number, sinceTurn: number) =>
  smooth(((official(d) ? 6.3 : outside.from) - depth) / (official(d) ? 5.5 : outside.over)) * smooth(sinceTurn / 4.2) * (official(d) ? .75 : 1)

// Out past the float, across open water, then in to the station. The curve
// stays about a metre from the line and further than that from the athlete.
const bend = [V(-1.15, 0, .95), V(.35, 0, 1.75)]
export function comeRound(d: Dive, w: number, side: number, fore: number) {
  const { x, z } = station(d, at, at)
  const [first, second] = official(d) ? bend : outside.bend
  const v = 1 - w
  const a = v * v * v, b = 3 * v * v * w, c = 3 * v * w * w, e = w * w * w
  return [
    a * side + b * first.x + c * second.x + e * x,
    a * fore + b * first.z + c * second.z + e * z,
  ]
}
/** Bearing toward the athlete, without a seam along the escort's way round. */
export const turnTo = (dx: number, dz: number) => atan2(dx, dz) + (dx < 0 ? 2 * PI : 0)

const nodAt = (x: number) => smooth((x - .55) / .3) * (1 - smooth((x - .88) / .4))
/** Turn the eyes the last few degrees, after the neck has done its share. */
export function meetEyes(rig: Athlete, eye: T.Vector3, t: number, attention = 1, warmth = 0) {
  const { uniforms } = rig.suit, { aside, down, convergence } = sightline(rig, eye)
  uniforms.expression.value.x = blinks(t, 7)
  uniforms.expression.value.y = attention * aside
  // Outdoors the lids stay a little narrowed.
  uniforms.focus.value.set(attention * down, .20, attention * convergence)
  uniforms.relief.value = .34 + warmth
}

// Printed across the forehead, the one part that is always out of the water.
// Lay the band on the hood itself, a hair above the rubber.
function judgeBand(rig: Athlete, sea) {
  if (typeof document === 'undefined') return
  const { position, correction } = rig.suit.mesh.geometry.attributes
  const { index } = rig.suit.mesh.geometry
  const shape = rig.suit.uniforms.rescue.value
  const point = (i: number) => V().fromBufferAttribute(position, i).addScaledVector(V().fromBufferAttribute(correction, i), shape)
  const cloth: T.Vector3[][] = []
  for (let i = 0; i < index.count; i += 3) {
    const corners = [0, 1, 2].map(k => point(index.getX(i + k)))
    if (corners.every(v => v.y > .77 && v.z > .03)) cloth.push(corners)
  }
  const width = 1.52, columns = 20, rows = 4
  const g = new T.PlaneGeometry(1, 1, columns, rows)
  const ray = new T.Ray(), hit = V()
  for (let i = 0; i < g.attributes.position.count; i++) {
    const a = g.attributes.position.getX(i) * width
    ray.origin.set(0, .797 + .041 * (g.attributes.position.getY(i) + .5), .05)
    ray.direction.set(sin(a), .06, cos(a)).normalize()
    let far = 0
    for (const [u, v, w] of cloth)
      if (ray.intersectTriangle(u, v, w, false, hit)) far = max(far, hit.distanceTo(ray.origin))
    ray.at(far + .0016, hit).sub(rig.suit.bones.Head.start)
    g.attributes.position.setXYZ(i, hit.x, hit.y, hit.z)
  }
  g.computeVertexNormals()
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const ink = canvas.getContext('2d')
  ink.fillStyle = '#f3f6f4'
  ink.fillRect(0, 0, 512, 128)
  ink.fillStyle = '#0c2f73'
  ink.textAlign = 'center'
  ink.textBaseline = 'middle'
  ink.font = '900 104px Arial'
  ink.fillText('JUDGE', 256, 69, 380)
  rig.head.add(new T.Mesh(g, printed(sea, canvas)))
}

const softMin = (a: number, b: number, k: number) => b + (a - b) / 2 - k * log(2 * Math.cosh((a - b) / (2 * k)))
const softMax = (a: number, b: number, k: number) => -softMin(-a, -b, k)

// Wherever the swimmer stops, close the last gap at a swimmer's pace.
const settled = (d: Dive) => smooth(onSurface(d) / 3.2)

/** Where the officials are along the pool. One waits a few metres down the
 * next lane, goes along with the swimmer and stops short of a turn. */
export function laneEscort(d: Dive, root: T.Vector3, air: number) {
  // Nobody has to swim to a static hold. The judge waits in the next lane.
  if (d.sta) return { ...(official(d) ? { x: nextLane(d), z: -23.88 } : holdPost(d)), swim: 0, dir: 1 }
  const dir = direction(d)
  const last = d.target <= (d.laps + 1) * 50
  const swing = d.laps && !d.sta ? smooth((d.t - d.turnAt) / 5.2) : 1
  const facing = mix(-dir, dir, swing)
  // Let the swimmer catch up on the way in to the far wall.
  const wait = last && dir > 0 && !d.sta ? (ahead(d) - beyond) * smooth((root.z - 21.4) / 3) : 0
  const along = root.z + mix(ahead(d, -dir), ahead(d), swing) - wait
  let z = along, swim = 0
  const room = mix(wallMark - 3, reach(d), last ? smooth((dir * root.z + 17) / 28) : 0)
  if (!d.laps) z = softMax(z, -15, .25)
  z = softMin(softMax(z, -room, .8), room, .8)
  swim = (1 - smooth(abs(z - along) / 1.6)) * (1 - air)
  const close = settled(d)
  const post = station(d, root, at)
  z = mix(z, post.z, close)
  // An arm's stroke further from the rope until the swimming is done.
  return { x: mix(nextLane(d) + .27, post.x, close), z, swim, dir: facing }
}

// The lens looks over the judge's other shoulder on the way back, and at a
// static hold.
const lensSide = (d: Dive) => d.sta || direction(d) < 0 ? -1 : 1

/** Where the lens stands for the two of them in a pool, as an angle from the
 * x axis. However far along the lane the swimmer stops, the one who answers
 * is the same step to the side of them in the picture. It is a longer one
 * while the hands of both still reach across the water between them. */
export function pairBearing(d: Dive, root: T.Vector3) {
  const { x, z } = laneEscort(d, root, 1), away = z - root.z
  // Looking back up the lane, leave room for the buddy's sculling arm
  // until the athlete has turned upright and both have settled.
  const step = 1.3 + (returningBuddy(d) ? .43 : .35) * (1 - settled(d))
  return atan2(away, x) - direction(d) * Math.asin(step / Math.hypot(x, away))
}

// A judge at the line keeps back until the athlete is on the way up.
function judgePost(d: Dive, root: T.Vector3, sinceTurn: number) {
  const near = sinceTurn > 0 ? smooth((4.4 - d.depth) / 4) * smooth(sinceTurn / 3.6) : 0
  const { x, z } = station(d, root, at)
  return { x: mix(2.85, x, near), z: mix(1.62, z, near), near }
}

export class Officials {
  /** The one who answers comes first: a judge in competition, otherwise a
   * buddy. In a pool the safety beside a judge is second. */
  readonly team: Athlete[] = []
  private readonly scene: T.Object3D
  private readonly sea
  private readonly judged: boolean
  /** In the judge's hand at the end of an official attempt. */
  card?: T.Mesh & { width: number, height: number }
  private readonly outfits = new Map<Athlete, Outfit>()
  constructor(scene: T.Object3D, sea, d: Dive, light = false) {
    this.scene = scene
    this.sea = sea
    this.judged = official(d)
    this.assemble(d)
    // The parts of a real scene are painted by the vertex and can be joined.
    if (sea.mats) for (const rig of this.team) this.outfits.set(rig, new Outfit(rig, light))
  }
  get lead() { return this.team[0] }
  hide() {
    for (const { root } of this.team) root.visible = false
  }
  private assemble(d: Dive) {
    const buddy = { snorkelColor: 0xffdc33 }
    const lead = new Athlete(this.scene, this.sea, this.judged ? { suit: 0xe9f1f4 } : buddy, true)
    this.team.push(lead)
    if (!this.judged) return
    // Not another safety diver. An official in blue, with a face of their
    // own between the two we have, and nothing worn over it.
    const { uniforms } = lead.suit
    uniforms.rescue.value = .48
    uniforms.neoprene.value.set(.075, .225, .54)
    uniforms.hoodColor.value.set(.13, .42, .95)
    if (lead.tube) lead.tube.visible = false
    lead.facegear.removeFromParent()
    judgeBand(lead, this.sea)
    const width = .125, height = .18
    this.card = Object.assign(new T.Mesh(new T.BoxGeometry(width, height, .002)), { width, height })
    this.card.visible = false
    lead.root.add(this.card)
    if (d.pool) this.team.push(new Athlete(this.scene, this.sea, buddy, true))
  }
  // From outside, a phone held upright has room for one swimmer. `far` moves
  // the others to the lanes behind the athlete, out of the pacer's. The lens
  // that follows the feet looks along those lanes. There they come behind it.
  // The finish has room for two, so at the end everybody takes their station.
  update(d: Dive, t: number, root: T.Object3D, eye: T.Vector3, water, sinceTurn: number, pose, far?: 'side' | 'chase') {
    if (d.pool) {
      const lane = laneEscort(d, root.position, water.air)
      const near = gather(d, water)
      if (far && !d.sta && near < .9) {
        // The lens swings back over these lanes on the way up. By then they
        // are out of the picture. Once it breaks the surface they are at the
        // athlete's side, where every other camera has them already.
        if (near > .15 || far === 'chase' && water.air < .6) return this.hide()
        // Behind the shoulder, where the way in to the wall leaves them clear
        // of the distance and the time. For the finish they draw ahead in the
        // open lane, or drop back before a wall, whichever leaves the frame.
        const wall = smooth((abs(root.position.z) - 13) / 7)
        lane.x = -4.7
        lane.z = softMax(lane.z - (2.9 + mix(-1.4, 3, wall) * water.approach) * lane.dir, -22, .4)
        if (this.team[1]) this.swimmer(this.team[1], d, t + 2.6, root, eye, -7.2, lane.z, lane, pose)
        this.swimmer(this.lead, d, t, root, eye, lane.x, lane.z, lane, pose)
        return
      }
      this.swimmer(this.lead, d, t, root, eye, lane.x, lane.z, lane, pose, this.judged ? 0 : near)
      if (this.team[1]) {
        // In the lane on the other side of the athlete, a little behind, so
        // nobody is between them and the judge or the lens. Stop short of the
        // wall, where the athlete turns.
        const z = softMax(softMin(lane.z - 1.1 * lane.dir, 22.9, .4), -22.9, .4)
        const { x, z: beside } = d.sta ? holdPost(d) : { x: -nextLane(d), z }
        this.swimmer(this.team[1], d, t + 2.6, root, eye, x, beside, lane, pose)
      }
      return
    }
    // Hold off while the athlete leaves and returns, then drift in close
    // enough to see their face. No contact, and no hand on the float.
    this.lead.root.visible = d.depth < 12
    if (!this.lead.root.visible) return
    const { x, z, near } = judgePost(d, root.position, sinceTurn)
    this.tread(this.lead, d, t, x, z, root, eye, near, pose)
  }
  private tread(rig: Athlete, d: Dive, t: number, x: number, z: number, athlete: T.Object3D, eye: T.Vector3,
    attention: number, pose) {
    x += .03 * sin(t * .71)
    z += .03 * sin(t * .87 - .6)
    const swell = displacement(d.site, x, z, t)
    rig.suit.uniforms.waterY.value = swell
    const facing = atan2(athlete.position.x - x, athlete.position.z - z)
    const yaw = facing + .1 + .05 * sin(t * .58)
    rig.root.position.set(x, -.486 + swell + .017 * sin(t * 1.83), z)
    rig.root.rotation.set(.036 + .02 * cos(t * 1.31), yaw, .04 * sin(t * .93), 'YXZ')
    this.pose(rig, d, t, eye, { glance: facing - yaw, attention }, pose)
  }
  private swimmer(rig: Athlete, d: Dive, t: number, athlete: T.Object3D, eye: T.Vector3, x: number, z: number,
    { swim, dir }: { swim: number, dir: number }, pose, answering = 0) {
    rig.root.visible = true
    // Come upright with the wall still well out of reach, and turn round
    // on the spot before setting off the other way.
    swim *= (1 - smooth((abs(z) - 21) / 2.6)) * smooth((abs(dir) - .15) / .7)
    x += .025 * sin(t * .71)
    // The swimmer is always on the same side, so this has no seam either.
    const facing = atan2(athlete.position.x - x, athlete.position.z - z)
    // Right beside a wall, turn the chest away to leave the arms room.
    const side = Math.sign(x)
    const open = -.42 * side * Math.sign(z) * smooth((abs(z) - 24.1) / .5)
    const yaw = mix(facing + mix(open, shoulders(d), answering) + .05 * sin(t * .58), dir > 0 ? 0 : -PI * side, swim)
    rig.root.position.set(x, mix(-.486 + .017 * sin(t * 1.83), -.13, swim), z)
    rig.root.rotation.set(mix(.036 + .02 * cos(t * 1.31), 1.42, swim), yaw, .04 * sin(t * .93), 'YXZ')
    this.pose(rig, d, t, eye, { glance: (facing - yaw) * (1 - swim), attention: 1 - swim, swim }, pose)
  }
  private pose(rig: Athlete, d: Dive, t: number, eye: T.Vector3,
    { glance, attention, swim = 0 }: { glance: number, attention: number, swim?: number }, pose) {
    const answers = rig === this.lead && !!pose.finish
    const raise = answers && this.judged ? verdict(d, pose.finish.acknowledged) : 0
    rig.animate({
      cycle: t * .52, power: .5 * swim, time: t, up: true, pose: 1 - swim, balance: 1 - swim,
      glance, focus: attention ? rig.root.worldToLocal(V().copy(eye)) : undefined, attention,
      acknowledge: answers ? pose.finish.acknowledged : 0,
      // The neck holds the athlete's gaze and takes back most of a nod.
      // It is all a judge gives, so make it one that can be seen.
      tuckHead: answers && this.judged ? .34 * nodAt(pose.finish.acknowledged) : 0,
      signal: answers && !this.judged ? reply(d) : raise,
      // With shoulders square on the return length, turn the wrist a
      // little so the circle stays open through the sway of the chest.
      signalRoll: answers && returningBuddy(d) ? -.18 : 0,
      mask: !(this.judged && rig === this.lead),
      breath: .3 * (1 - swim) * sin(t * 1.28),
    })
    meetEyes(rig, eye, t, attention, answers && !this.judged ? .7 * reply(d) : 0)
    this.outfits.get(rig)?.update()
    if (rig === this.lead && this.card) this.show(rig, d, raise)
  }
  // Between finger and thumb, upright, the other fingers behind it. Turned a
  // little out of the athlete's line, it can be read from the side as well.
  private show(rig: Athlete, d: Dive, raise: number) {
    const card = this.card
    card.visible = raise > .04
    if (!card.visible) return
    const [thumb, index] = rig.arms[1].fingers
    card.position.lerpVectors(thumb[2].to, index[2].to, .5)
    card.position.y += .40 * card.height * smooth(raise * 2)
    card.rotation.set(-.12, .62 * lensSide(d), (1 - raise) * .9)
    card.material = this.sea.mat(cardColours[d.card] ?? cardColours.white, .9, .7)
  }
}
