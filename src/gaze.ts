// A face that is alive for the length of one breath: when it blinks, what the
// eyes rest on, and how calm or strained it is. All of it follows from the clock
// and the state of the dive, so a replay or a seek shows the same face again.
import type { Object3D } from 'three'
import { InstancedMesh, Matrix4 } from 'three'
import type { Athlete } from './diver.ts'
import { type Dive, clamp, mix, pinchAmount, smooth, turnAge } from './engine.ts'
import { V } from './ocean.ts'
import { globe } from './face.ts'
import type { resurface } from './resurface.ts'
import { urge } from './static.ts'
import { finishLoad } from './vitals.ts'

type Point = ReturnType<typeof V>
export type Sight = { at: Point, weight: number }
type Finish = ReturnType<typeof resurface>

// The same number for the same moment on every machine.
function chance(n: number, seed: number) {
  let h = Math.imul(n ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(seed + 17, 0xc2b2ae35)
  h = Math.imul(h ^ h >>> 13, 0x5bd1e995)
  return ((h ^ h >>> 15) >>> 0) / 4294967296
}

// Lids fall faster than they rise.
const reopenAt = .11, reopen = .16
export const blinkDuration = reopenAt + reopen
const lid = (x: number) => smooth(x / .075) * (1 - smooth((x - reopenAt) / reopen))
/** How far the eyes are shut. One blink falls somewhere in every few seconds,
 * some come in pairs and some are half done. `haste` brings on more of them.
 * After the dive clock stops, finish only a blink that has already begun. */
export function blinks(t: number, seed: number, haste = 0, after = 0) {
  let shut = 0
  for (const [span, extra] of [[4.4, 0], [2.7, 40]]) for (let k = Math.floor(t / span) - 1; k <= t / span; k++) {
    if (extra && chance(k, seed + 41) >= haste) continue
    const x = t - (k + .9 * chance(k, seed + extra)) * span
    if (x >= 0) shut = Math.max(shut, lid(x + after) * (chance(k, seed + 3) < .18 ? .7 : 1))
    if (x >= .37 && chance(k, seed + 5) > .8) shut = Math.max(shut, lid(x + after - .37))
  }
  return shut
}

const line = V(), centre = V(0, globe.y, globe.z), nearFocus = .4
/** Turn the eyes of a rig towards a point: aside and down, in units of their
 * travel, and how squarely it lies in front of the face. */
export function sightline(rig: Athlete, at: Point) {
  rig.head.worldToLocal(line.copy(at)).add(rig.suit.bones.Head.start).sub(centre)
  // Stop increasing convergence once the target is as close as the lifted mask.
  const convergence = globe.x / Math.max(nearFocus, line.z)
  line.normalize()
  // Invert the axis of the eye in complexion.ts, which rests five degrees
  // below level, so the pupils end up on the point and not under it.
  const depth = .0806 * Math.max(.6, line.z)
  return {
    aside: clamp(line.x / depth / 3.55, -1.25, 1.25),
    down: clamp((-line.y / depth - 1.05) / 2.93, -1.1, 1.35),
    ahead: line.z, convergence,
  }
}

// The eyes rest on one thing for a third of a second up to two and a half, then
// jump. The next thing is drawn by its weight among all there is to see.
const pace = 1.45
const starts = (k: number, seed: number, every = pace) => (k + .76 * (chance(k, seed + 7) - .5)) * every
// Which rest of the eyes this is, and since when.
function resting(t: number, seed: number, every = pace) {
  let k = Math.round(t / every)
  if (t < starts(k, seed, every)) k--
  else if (t >= starts(k + 1, seed, every)) k++
  return { k, age: t - starts(k, seed, every) }
}
function gaze(rig: Athlete, t: number, seed: number, sights: Sight[]) {
  const { k, age } = resting(t, seed)
  const seen = sights.filter(s => s.weight > 0).map(s => ({ ...sightline(rig, s.at), weight: s.weight }))
  for (const s of seen) s.weight *= smooth((s.ahead - .25) / .3)
  const total = seen.reduce((sum, s) => sum + s.weight, 0)
  const pick = (k: number) => {
    let left = chance(k, seed + 11) * total
    const found = seen.find(s => (left -= s.weight) < 0) ?? { aside: 0, down: 0, convergence: 0 }
    return {
      aside: found.aside + .10 * (chance(k, seed + 13) - .5),
      down: found.down + .12 * (chance(k, seed + 19) - .5),
      convergence: found.convergence,
    }
  }
  const from = pick(k - 1), to = pick(k)
  const far = Math.hypot(to.aside - from.aside, to.down - from.down), jump = smooth(age / (.028 + .026 * far))
  // While they rest they still move a little.
  const beat = Math.floor(t / .47), slip = smooth((t / .47 - beat) / .06)
  const stir = (n: number) => .045 * (mix(chance(beat - 1, seed + n), chance(beat, seed + n), slip) - .5)
  return {
    convergence: mix(from.convergence, to.convergence, jump),
    aside: mix(from.aside, to.aside, jump) + stir(23), down: mix(from.down, to.down, jump) + stir(29),
    // A long look across often takes a blink along.
    blink: far > .85 && chance(k, seed + 31) > .6 ? lid(age + .03) : 0,
  }
}

/** What an effort of this size shows on the way: nothing on the way down, then
 * the climb, and near its end the pull of the diaphragm. */
export function mood(d: Dive, rising = d.up) {
  const swim = d.pool && !d.sta
  const since = d.sta ? d.t : swim ? Math.max(0, d.t - 12) : rising ? Math.max(0, turnAge(d)) : 0
  const climb = d.sta ? smooth((d.t / d.target - .45) / .5) : swim ? smooth((d.d / d.target - .3) / .6) : smooth((since - .5) / 5)
  // Nobody comes up from a dive without feeling the last of it. A hard one adds to that.
  const hard = finishLoad(d), load = hard + (1 - hard) * .42 * climb * smooth(d.t / 42)
  const want = climb * smooth((load - .22) / .5)
  const beats = since / 3.6 + Math.min(since, 50) ** 2 / 190, x = (beats - Math.floor(beats)) * 2.6
  const pull = d.sta ? urge(d) : want * smooth(x / .22) * (1 - smooth((x - .3) / .55))
  const calm = 1 - climb, deep = d.pool ? 0 : smooth((d.pressure - 1.5) / 3.4)
  const drowsy = calm * (.5 + .5 * smooth(d.freefall || 0))
  return { load, climb, want, pull, calm, deep, drowsy }
}

function lids(clock: number, blink: number, want: number, pull: number, after = 0) {
  const squeeze = Math.max(blink, .5 * pull * want) * (1 - smooth(after / reopen))
  return Math.max(blinks(clock, 1, .8 * want, after), squeeze)
}

/** Bring the face of the athlete to life until the surface protocol takes it. */
export function liveFace(rig: Athlete, d: Dive, t: number, waiting: boolean, sights: Sight[]) {
  const { expression, focus, relief, rounded, cheek } = rig.suit.uniforms
  const clock = waiting ? t : d.t, { climb, want, pull, calm, deep, drowsy, load } = mood(d)
  const look = gaze(rig, clock, 1, sights), pinch = waiting || d.pool ? 0 : pinchAmount(d)
  const lull = waiting ? .10 : .13 * drowsy
  const shut = lids(clock, look.blink, want, pull)
  expression.value.set(lull + (1 - lull) * shut, look.aside, climb * (.10 + .55 * load) + .28 * pull, 0)
  focus.value.set(look.down, .05 + climb * (.06 + .17 * load) + .22 * pull + .10 * pinch, look.convergence)
  relief.value = waiting ? .16 : calm * (.15 + .10 * drowsy)
  rounded.value = Math.max(rounded.value, climb * .12 + .30 * pull)
  // Pressure draws in the cheeks, unless the mouth is full of air for the ears.
  cheek.value += deep * (.16 * pinch - .42 * (1 - smooth(cheek.value * 4)))
}

// In a face the eyes go from one eye to the other, and now and then to the mouth.
const features = [[globe.x, 0], [-globe.x, 0], [globe.x, 0], [-globe.x, 0], [.004, -.06]]
function reading(t: number, seed: number) {
  const { k, age } = resting(t, seed, .68), jump = smooth(age / .04)
  const part = (k: number) => features[Math.floor(chance(k, seed + 37) * features.length)]
  const from = part(k - 1), to = part(k)
  return { x: mix(from[0], to[0], jump), y: mix(from[1], to[1], jump) }
}

/** Where the eyes rest, between the errands that the protocol sends them on: with
 * the person who answers, and for a moment on what else is there. `before` is
 * where they were when the surface came. */
export function recoveringFace(rig: Athlete, finish: Finish, t: number, who: Athlete | undefined, others: Sight[], before?: ReturnType<typeof glimpse>) {
  const { expression, focus, rounded } = rig.suit.uniforms, { free, judge, blink, sip } = finish
  const { x, y } = reading(t, 5)
  // Read the face between breaths. During the OK and the nod, keep to a
  // smaller area between the eyes and follow the actual responder.
  const span = 1 - .6 * judge
  const face = who?.head.localToWorld(V(span * x, globe.y + span * y, globe.z).sub(who.suit.bones.Head.start))
  const look = gaze(rig, t, 5, [...face ? [{ at: face, weight: 6 }] : [], ...others])
  const hold = face && judge ? sightline(rig, face) : look
  // The mask takes whichever part of the glance is left over.
  const mask = 1 - free - judge
  let aside = free * look.aside + judge * hold.aside + mask * expression.value.y
  let down = free * look.down + judge * hold.down + mask * focus.value.x
  let convergence = free * look.convergence + judge * hold.convergence + mask * globe.x / nearFocus
  if (before && t < .08) {
    const blend = smooth(t / .08)
    aside = mix(before.aside, aside, blend)
    down = mix(before.down, down, blend)
    convergence = mix(before.convergence, convergence, blend)
  }
  // A contraction can still be visible as the mouth clears the water.
  // Let the brow release over the first breath, including on a seek.
  if (before) focus.value.y = mix(before.brow, focus.value.y, smooth(t / blinkDuration))
  // Tired lids, in bright light. They never go back to wide open.
  const lull = mix(.08, .13, smooth((t - .9) / 1.2))
  const shut = Math.max(before?.blink ?? 0, blink, free * blinks(t, 5, .3), free * look.blink)
  expression.value.x = lull + (1 - lull) * shut
  expression.value.y = clamp(aside, -1.25, 1.25)
  focus.value.x = clamp(down, -1.1, 1.35)
  focus.value.z = convergence
  // The lips draw together a little round the air that rushes in.
  rounded.value = Math.max(rounded.value, .34 * sip)
}
/** What the eyes of a diver on the way up are on at this moment. */
export function glimpse(rig: Athlete, d: Dive, sights: Sight[], after = 0) {
  const look = gaze(rig, d.t, 1, sights)
  // Reconstruct the last effort even after the phase switches to protocol.
  // The eyes can open at their own pace while the gaze turns to the surface.
  const { want, pull, climb, load } = mood(d, true)
  look.blink = lids(d.t, look.blink, want, pull, after)
  return { ...look, brow: .05 + climb * (.06 + .17 * load) + .22 * pull }
}

/** The same for whoever looks after them, with an eye on the athlete. */
export function watchful(rig: Athlete, t: number, seed: number, athlete: Point, sights: Sight[] = []) {
  const { expression, focus, relief } = rig.suit.uniforms
  const look = gaze(rig, t, seed, [{ at: athlete, weight: 5 }, ...sights])
  expression.value.set(Math.max(.06, blinks(t, seed), look.blink), look.aside, 0, 0)
  focus.value.set(look.down, .12, look.convergence)
  relief.value = .14
}

const matrix = new Matrix4()
/** Everything alive in a scene that is worth a look, by how near it is. */
export function creatures(scene: Object3D) {
  const all: Object3D[] = []
  scene.traverse(node => { if (node.userData.girth) all.push(node) })
  return (eye: Point, reach = 9): Sight[] => {
    const near: Sight[] = []
    for (const node of all) {
      let shown = true
      for (let n: Object3D | null = node; n; n = n.parent) shown &&= n.visible
      if (!shown) continue
      for (let i = node instanceof InstancedMesh ? node.instanceMatrix.count - 1 : 0; i >= 0; i--) {
        const at = V()
        if (node instanceof InstancedMesh) {
          node.getMatrixAt(i, matrix)
          at.setFromMatrixPosition(matrix).applyMatrix4(node.matrixWorld)
        } else node.getWorldPosition(at)
        const far = at.distanceTo(eye)
        if (far < reach) near.push({ at, weight: 1.6 * (1 - far / reach) * node.userData.girth.half[0] ** .3 })
      }
    }
    return near.sort((a, b) => b.weight - a.weight).slice(0, 2)
  }
}
