// Somebody has to be there for the OK signal. Follow the people around the
// athlete through their own eyes, from the way up to the end of the protocol.
// Then watch the same sign from outside, on a phone and on a wide screen.
import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial, Quaternion, Vector3 } from 'three'
import { Athlete, strokePose } from '../src/diver.ts'
import { Dive } from '../src/engine.ts'
import { FLUID } from '../src/eyewear.ts'
import { ascentDemo, timeline } from '../src/film.ts'
import { floatCover, tubeRadii } from '../src/float-fit.ts'
import { Officials, official, reply } from '../src/observer.ts'
import { DeepSafety, scooterTeam } from '../src/safety.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const material = new MeshBasicMaterial()
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const phone = [390, 764], small = [320, 690], wide = [1280, 720]
type Case = { code: string, site: number, target: number, mode: string, system: string, early?: number, gear?: object, card?: string }

function stage({ code, site, target, mode, system, gear, card }: Case) {
  const log = ascentDemo({ code, site, target, system } as Parameters<typeof ascentDemo>[0])
  Object.assign(log.kit, gear)
  if (card) Object.assign(log, { mode, card })
  const rig: any = cameraScene(2, log.kit)
  const d = rig.dive = new Dive({ site: sites[site], code, target, perks: log.kit, system, mode })
  const movie = timeline(log)
  const scene = new Group()
  const sea = { ...rig.sea, mat: () => material }
  if (!d.pool) rig.safety = new Athlete(scene, sea, { snorkelColor: 0xffdc33 }, true)
  if (scooterTeam(d)) rig.deepSafety = new DeepSafety(scene, sea)
  if (d.pool || official(d)) rig.officials = new Officials(scene, sea, d)
  const screen = ([w, h]: number[]) => {
    rig.w = rig.host.clientWidth = w
    rig.h = rig.host.clientHeight = h
    rig.camera.aspect = w / h
    rig.camera.updateProjectionMatrix()
  }
  const at = (t: number, later = 0) => {
    movie.sample(d, t)
    rig.time = t - movie.start + later
    rig.render(0)
    rig.camera.updateMatrixWorld()
    scene.updateMatrixWorld(true)
    return strokePose(d, 0, rig.time)
  }
  const lead = (): Athlete => rig.officials?.lead ?? rig.safety
  const team = (): Athlete[] => [...rig.officials?.team ?? [], ...d.pool ? [] : [rig.safety], ...rig.deepSafety ? [rig.deepSafety.diver] : []]
  return { rig, d, movie, screen, at, lead, team, athlete: rig.player as Athlete }
}
const world = (who: Athlete, p: Vector3) => who.root.localToWorld(p.clone())
const eyes = (who: Athlete) => who.head.localToWorld(V(0, .09, .10))
const fingers = (who: Athlete, hand: number) => who.arms[hand].fingers.flatMap(f => [world(who, f[2].to), world(who, f[1].pos), world(who, f[0].pos)])
const limits = (points: Vector3[], axis: 'x' | 'y') => [Math.min(...points.map(p => p[axis])), Math.max(...points.map(p => p[axis]))]

const cases: Case[] = [
  ...['Training', 'Competition'].flatMap(mode => ['AIDA', 'CMAS'].flatMap(system => [
    { code: 'CWT', site: 0, target: 30, mode, system },
    { code: 'DYN', site: 4, target: 50, mode, system },
    { code: 'DYN', site: 4, target: 75, mode, system },
    { code: 'DYN', site: 4, target: 100, mode, system },
    { code: 'DNF', site: 4, target: 25, mode, system },
    { code: 'STA', site: 4, target: 45, mode, system },
  ])),
  { code: 'CWT', site: 0, target: 60, mode: 'Training', system: 'AIDA' },
  { code: 'CWT', site: 0, target: 60, mode: 'Competition', system: 'CMAS' },
  { code: 'CNF', site: 1, target: 30, mode: 'World tour', system: 'AIDA' },
  { code: 'FIM', site: 1, target: 30, mode: 'Training', system: 'CMAS', gear: { buoyModel: 2 } },
]
const part = process.argv.find(a => a.startsWith('--part='))?.slice(7).split('/').map(Number)
let frames = 0, fastest = 0, spin = 0, nearest = 9, clear = 9
for (const [index, o] of cases.entries()) {
  if (part && index % part[1] !== part[0]) continue
  const name = [o.code, o.target, o.mode, o.system].join(' ')
  const { rig, d, movie, screen, at, lead, team, athlete } = stage(o)
  const { camera } = rig
  const judged = o.mode !== 'Training'

  // Who is there.
  at(movie.finish + .5)
  assert.equal(team().length, (d.pool ? 1 : judged ? 2 : 1) + Number(d.pool && judged) + Number(!!rig.deepSafety), name + ' has the wrong number of people')
  assert.equal(lead().suit.uniforms.rescue.value > .5, !judged, name + ' answers to the wrong person')
  if (judged) assert.notDeepEqual(lead().suit.uniforms.hoodColor.value.toArray(), team()[1].suit.uniforms.hoodColor.value.toArray(), name + ' judge dressed as a safety diver')

  // Nobody jumps, spins, touches anything or comes within reach.
  const step = 1 / 30
  const from = d.pool ? movie.start + .1 : movie.finish - 14
  let last: { at: Vector3, yaw: number, seen: boolean }[] | null = null
  const [major, minor] = tubeRadii(d.gear), cover = floatCover(d.gear)
  for (let t = from; t <= movie.end; t += step) {
    at(t)
    const now = team().map(who => ({ at: who.root.position.clone(), yaw: who.root.rotation.y, seen: who.root.visible }))
    const surface = t > movie.finish - 1.5
    now.forEach((who, i) => {
      const before = last?.[i]
      const label = `${name} person ${i} at ${(t - movie.finish).toFixed(2)}`
      if (before && who.seen && before.seen && team()[i] !== rig.deepSafety?.diver) {
        const speed = who.at.distanceTo(before.at) / step
        const turn = Math.abs(Math.atan2(Math.sin(who.yaw - before.yaw), Math.cos(who.yaw - before.yaw))) / step
        assert(speed < 2.4, label + ' jumped ' + speed.toFixed(2) + ' m/s')
        assert(turn < 3.2, label + ' spun ' + turn.toFixed(2))
        fastest = Math.max(fastest, speed)
        spin = Math.max(spin, turn)
      }
      if (!who.seen || !surface && frames % 3) return
      const body = team()[i]
      const points = [...fingers(body, 0), ...fingers(body, 1), eyes(body), ...body.legs.map(l => world(body, l.lo.pos)), ...body.arms.map(a => world(body, a.mid.pos))]
      for (const p of points) {
        if (d.pool) {
          assert(25 - Math.abs(p.z) > .01, label + ' in the wall')
          if (surface) assert(Math.hypot(p.x - 1.25, p.y) > .075, label + ' in the lane rope')
        } else if (body !== rig.deepSafety?.diver) {
          const ring = Math.hypot(Math.hypot(p.x, p.z + .49) - major, p.y) - minor
          assert(ring > .05, label + ' in the float')
          clear = Math.min(clear, ring)
        }
      }
      if (surface) {
        const gap = Math.min(...points.map(p => p.distanceTo(eyes(athlete))))
        // The deep safety passes below on the way to a place behind.
        if (body !== rig.deepSafety?.diver) {
          assert(gap > .85, label + ' within reach of the athlete')
          nearest = Math.min(nearest, gap)
        }
      }
    })
    last = now
    frames++
  }

  // Face to face, in frame with the raised hand, and answered.
  for (const size of [phone, small, wide]) {
    screen(size)
    const label = name + ' at ' + size[0]
    let previous: Quaternion | null = null, carried = 0, shown = 0, whole = 0, met = 0, answered = 0
    const nod: number[] = []
    for (let i = -130; movie.finish + i / 60 <= movie.end; i++) {
      const pose = at(movie.finish + i / 60)
      const who = lead(), eye = camera.position.clone(), face = eyes(who)
      const toMe = eye.clone().sub(face)
      const distance = toMe.length()
      const raised = pose.signal * (1 - pose.handRelease)
      const when = `${label} at ${(i / 60).toFixed(2)}`
      // Slower still on the way up, when nothing has happened yet.
      if (previous) assert(previous.angleTo(camera.quaternion) < (i < 30 ? .03 : .065), when + ' the view whipped round')
      previous = camera.quaternion.clone()
      if (i < 0) continue
      assert(Math.abs(toMe.y) < .2, when + ' not at eye level')
      if (i > 66) {
        assert(distance > 1.3 && distance < 3, when + ' stands ' + distance.toFixed(2) + ' m away')
        // Head and pupils both turn to the athlete.
        const ahead = V(0, 0, 1).transformDirection(who.head.matrixWorld)
        const turned = Math.atan2(ahead.x, ahead.z) - Math.atan2(toMe.x, toMe.z)
        assert(Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned))) < .16, when + ' looks away')
        assert(Math.abs(Math.asin(ahead.y)) < .27, when + ' looks up or down')
        assert(Math.abs(who.suit.uniforms.expression.value.y) < 1.1, when + ' eyes rolled aside')
        met++
      }
      const cheeks = [-.085, .085].map(x => who.head.localToWorld(V(x, .05, .05)).project(camera))
      const head = eyes(who).project(camera)
      const inside = cheeks.every(p => p.z < 1 && Math.abs(p.x) < .985) && Math.abs(head.y) < .9
      // In view a moment after the first breath, and for the whole sign.
      if (i > 60 && !pose.remove || raised > .98) assert(inside, when + ' face out of frame')
      else if (i > 18 && !pose.remove) assert(head.z < 1 && Math.abs(head.x) < 1, when + ' nobody in view')
      // At either wall the nose clip can be visible on the rig but off
      // the side of a phone. See it in the grip before it drops on its cord.
      if (d.pool && pose.unclip >= .58 && pose.unclip <= .75) {
        const clip = athlete.clipMount
        assert(clip?.visible, when + ' clip missing from hand')
        const p = clip.getWorldPosition(V()).project(camera)
        assert(Math.abs(p.z) < 1 && Math.max(Math.abs(p.x), Math.abs(p.y)) < .94, when + ' clip out of frame')
        if (size[0] < size[1] && pose.unclip >= .62 && pose.unclip <= .68)
          assert(p.y > -.30, when + ' clip behind the protocol prompt')
        carried++
      }
      const [handLow, handHigh] = limits(fingers(who, 1), 'y')
      if (raised > .98) {
        const tips = athlete.arms[1].fingers.slice(1).map(f => world(athlete, f[2].to).project(camera))
        const [x0, x1] = limits(tips, 'x')
        // On the way back along a pool the free hand comes up across the lane,
        // as far as it gets from the buddy's. A phone shows all of it first,
        // then makes room for the answer and still holds most of it.
        const edge = Math.max(Math.abs(x0), Math.abs(x1))
        const crossing = d.pool && !judged && d.laps % 2 === 1 && size[0] < size[1]
        assert(edge < .97 || crossing && reply(d) > .7 && Math.abs(x0 + x1) / 2 < .85, when + ' the signal is cropped')
        if (edge < .97) whole++
        const [a, b] = limits(cheeks, 'x')
        assert(x0 > b || x1 < a, when + ' the hand hides the face')
        // The sign goes to one person. Nobody else is closer to its middle.
        const off = (p: Athlete) => { const n = eyes(p).project(camera); return n.z < 1 ? Math.abs(n.x) : 9 }
        for (const other of team()) if (other !== who && other.root.visible) assert(off(other) > off(who), when + ' looks past the person in front')
        shown++
      }
      nod.push(tilt(who))
      if (judged) assert(limits([...fingers(who, 0), ...fingers(who, 1)], 'y')[1] < .1, when + ' the judge raised a hand')
      else if (reply(d) > .98) {
        assert(handLow > .05 && handHigh < .5, when + ' reply not beside the face')
        const own = fingers(who, 1).map(p => p.project(camera))
        if (!d.pool) {
          const [left, right] = limits(own, 'x')
          assert(left > limits(cheeks, 'x')[1], when + ' the reply crosses the safety diver’s mask')
          assert(right < 1, when + ' the reply is off screen')
        }
        if (own.every(p => Math.abs(p.x) < 1 && Math.abs(p.y) < 1)) answered++
      }
    }
    if (d.pool && !d.rules.handOnly) assert(carried >= 9, label + ' nose clip removal not seen')
    assert(shown > 15 && met > 60, label + ' protocol not seen')
    assert(whole > 14, label + ' all of the signal seen for ' + whole + ' frames')
    if (judged) assert(Math.max(...nod.slice(66)) - Math.min(...nod.slice(66)) > .16, label + ' the judge did not nod')
    else assert(answered > 9, label + ' reply seen for ' + answered + ' frames')
  }

  // The same picture after a seek, and the same people from outside.
  screen(wide)
  const picture = (t: number) => { at(t); return [...team().flatMap(who => [...who.root.position.toArray(), who.root.rotation.y]), ...camera.quaternion.toArray()] }
  const times = [-3, -.5, .6, 1.4, 2.4].map(s => movie.finish + s)
  const first = times.map(picture)
  times.toReversed().forEach((t, i) => picture(t).forEach((n, k) => assert(Math.abs(n - first[times.length - 1 - i][k]) < 1e-6, name + ' moved after a seek')))
  for (const view of [0, 1, 3]) {
    rig.state.view = view
    at(movie.finish + 1)
    assert(team().every(who => who.root.visible), name + ' somebody left when the camera changed')
  }
  rig.state.view = 2
  at(movie.finish + 1)
  assert(lead().root.visible, name + ' nobody left after changing the view')

  // No sign in time, or the wrong one first. The red card comes up over the
  // same picture, with the same people, from every camera.
  for (const wrong of d.rules.handOnly ? [false] : [false, true]) for (const view of [2, 0, 1, 3]) {
    rig.state.view = view
    at(movie.finish + .8)
    assert(d.phase === 'protocol' && !d.protocol, name + ' signalled too early for this check')
    if (!wrong) d.deadline = .01
    const now = () => {
      rig.render(0)
      return [...athlete.root.position.toArray(), ...camera.position.toArray(), ...camera.quaternion.toArray(),
        ...team().flatMap(who => [...who.root.position.toArray(), Number(who.root.visible)])]
    }
    const before = now()
    if (wrong) d.signal(1)
    else d.tick(.02, false)
    assert.equal(d.card, 'red')
    now().forEach((n, i) => assert(Math.abs(n - before[i]) < .01, `${name} view ${view} jumped as the ${wrong ? 'wrong signal' : 'window'} ended it`))
  }
  rig.state.view = 2
}

// At the buoy the first-person view must keep the grip above the prompt
// without losing either face. On a short landscape screen the prompt is
// hidden but the countdown sits just below the middle of the picture.
if (!part || part[0] === 2 % part[1]) for (const mode of ['Training', 'Competition']) {
  const { rig, movie, screen, at, team, athlete } = stage({
    code: 'FIM', site: 30, target: 10, mode, system: 'AIDA', gear: { optic: FLUID, clip: 0x48e0e0 },
  })
  for (const [w, h] of [small, [320, 568], [390, 844], [740, 360]]) {
    screen([w, h])
    let seen = 0
    for (let i = 0; i < 120; i++) {
      const pose = at(movie.finish + i / 60)
      if (pose.unclip < .60 || pose.unclip > .69) continue
      const label = `FIM ${mode} ${w}×${h} at ${pose.unclip.toFixed(2)}`
      assert(athlete.clipMount?.visible, label + ' clip missing from hand')
      const grip = athlete.clipMount.getWorldPosition(V()).project(rig.camera)
      assert(Math.abs(grip.z) < 1 && Math.abs(grip.x) < .9 && grip.y < .8 && grip.y > (h <= 568 ? 0 : -.2),
        label + ' clip outside the clear area')
      for (const who of team()) {
        const face = eyes(who).project(rig.camera)
        assert(Math.abs(face.z) < 1 && Math.abs(face.x) < .96 && Math.abs(face.y) < .8, label + ' face lost while looking down')
      }
      seen++
    }
    assert(seen >= 5, 'open-water clip removal missing')
  }
}

// From outside, the sign still goes to somebody. In open-water training that is
// the safety diver, face to face, and in competition it is the judge. The lens
// looks past them at the athlete's face and hand, and at the hand that answers.
const eyesOn = (who: Athlete, at: Vector3) => {
  const ahead = V(0, 0, 1).transformDirection(who.head.matrixWorld), to = at.clone().sub(eyes(who))
  const off = Math.atan2(ahead.x, ahead.z) - Math.atan2(to.x, to.z)
  return Math.abs(Math.atan2(Math.sin(off), Math.cos(off)))
}
type Box = { x: number[], y: number[] }
let outside = 0
if (!part || part[0] === 0) for (const mode of ['Training', 'Competition']) for (const o of [
  { code: 'CWT', site: 0, target: 30, system: 'AIDA' }, { code: 'CWT', site: 1, target: 60, system: 'CMAS' },
  { code: 'CWTB', site: 0, target: 10, system: 'AIDA' }, { code: 'CNF', site: 1, target: 30, system: 'AIDA' },
  { code: 'FIM', site: 1, target: 30, system: 'CMAS', gear: { buoyModel: 2 } },
]) {
  const { rig, d, movie, screen, at, lead, athlete } = stage({ ...o, mode })
  const training = mode === 'Training'
  rig.state.view = 0
  for (const size of [phone, small, wide]) {
    screen(size)
    const [w, h] = size, box = (points: Vector3[]): Box => {
      const seen = points.map(p => p.clone().project(rig.camera)).map(p => V(p.x * w / 2, p.y * h / 2))
      return { x: limits(seen, 'x'), y: limits(seen, 'y') }
    }
    const inside = ({ x, y }: Box) => x[0] > -w / 2 && x[1] < w / 2 && y[0] > -h / 2 && y[1] < h / 2
    const apart = (a: Box, b: Box) => a.x[0] > b.x[1] || b.x[0] > a.x[1] || a.y[0] > b.y[1] || b.y[0] > a.y[1]
    const face = (who: Athlete) => box([-.05, .05].flatMap(x => [.03, .14].map(y => who.head.localToWorld(V(x, y, .1)))))
    const hood = (who: Athlete) => box(Array.from({ length: 24 }, (_, i) => i * Math.PI / 12).flatMap(a =>
      [.04, .12].map(y => who.head.localToWorld(V(.095 * Math.sin(a), y, .02 + .11 * Math.cos(a))))))
    let signs = 0, answers = 0
    for (let i = 0; movie.finish + i / 30 <= movie.end; i++) {
      const pose = at(movie.finish + i / 30), who = lead()
      const when = `${[o.code, o.target, mode, o.system].join(' ')} from outside at ${w}, ${(i / 30).toFixed(2)}`
      if (pose.signal * (1 - pose.handRelease) > .98) {
        // In front of the chest, not behind the back.
        const before = athlete.root.worldToLocal(eyes(who))
        assert(before.z > 1.2 && Math.abs(before.x) < .6, when + ' signs with nobody in front')
        if (training) {
          assert(eyesOn(athlete, eyes(who)) < .3 && eyesOn(who, eyes(athlete)) < .16, when + ' they do not face each other')
          const own = face(athlete), hand = box(fingers(athlete, 1)), other = hood(who)
          assert(inside(own) && inside(hand), when + ' the face or the sign is cropped')
          assert(apart(own, hand), when + ' the hand hides the face')
          assert(apart(own, other) && apart(hand, other), when + ' the safety diver is in the way')
          const n = V(0, 0, 1).transformDirection(athlete.head.matrixWorld)
          assert(n.dot(rig.camera.position.clone().sub(eyes(athlete)).normalize()) > .85, when + ' the athlete is in profile')
        }
        signs++
      }
      if (training && reply(d) > .98) {
        const hand = box(fingers(who, 1))
        assert(inside(hand) && apart(hand, hood(who)), when + ' the answer comes out from behind a hood')
        assert(hand.x[1] < hood(who).x[0], when + ' the safety reaches across their face')
        assert(apart(hand, face(athlete)), when + ' the answer hides the athlete')
        answers++
      }
      outside++
    }
    assert(signs > 5 && (!training || answers > 5), [o.code, mode, w, signs, answers].join(' ') + ' the sign was not seen')
  }
}
console.log(outside, 'frames from outside, with the sign and the answer in the picture')

// The end of a pool swim on a phone, held either way. Whoever answers is in the
// picture from the first breath. Both faces and both hands stay whole and apart
// from each other, and each circle of thumb and index finger is seen as one. In
// competition the card can be read past the fingers that hold it.
const ring = (who: Athlete) => {
  const [thumb, index] = who.arms[1].fingers
  return [thumb[0].pos, thumb[1].pos, thumb[2].pos, thumb[2].to, index[2].pos, index[1].pos, index[0].pos].map(p => world(who, p))
}
// One when the lens looks straight through the circle, zero from its edge.
const openness = (who: Athlete, eye: Vector3) => {
  const loop = ring(who), across = V(), middle = V()
  loop.forEach((p, i) => { across.add(p.clone().cross(loop[(i + 1) % loop.length])); middle.addScaledVector(p, 1 / loop.length) })
  return Math.abs(across.normalize().dot(eye.clone().sub(middle).normalize()))
}
// The share of the card with a finger between it and the lens.
const covered = (who: Athlete, card: any, eye: Vector3) => {
  const bones = who.arms[1].fingers.flatMap(f => f.map((s: any) => [world(who, s.pos), world(who, s.to)]))
  let hidden = 0
  for (let i = 0; i < 9; i++) for (let j = 0; j < 13; j++) {
    const spot = card.localToWorld(V((i / 8 - .5) * card.width, (j / 12 - .5) * card.height)), way = eye.clone().sub(spot).normalize()
    if (bones.some(([a, b]) => [0, .25, .5, .75, 1].some(k => {
      const off = a.clone().lerp(b, k).sub(spot), along = off.dot(way)
      return along > .001 && off.addScaledVector(way, -along).length() < .009
    }))) hidden++
  }
  return hidden / 117
}
// The mask is still in the athlete's other hand while the answer is up. It shows
// between the hood and the hand of whoever answers. Both people drift in the
// water by a clock of their own, so try the same moments at other points of that
// drift. In Dahab the lens looks past the pair from a bearing of its own.
const veiled = (who: Athlete, mask: Group, eye: Vector3) => {
  const arm = who.arms[1], wrist = world(who, arm.end.position), hood = who.head.localToWorld(V(0, .09, .01))
  const rods = [[hood, hood, .125], [world(who, arm.mid.pos), wrist, .036], ...arm.fingers.flatMap(f => [
    [wrist, world(who, f[0].pos), .014], ...f.map((s: any) => [world(who, s.pos), world(who, s.to), .009])])] as [Vector3, Vector3, number][]
  let hidden = 0, all = 0
  mask.traverse((part: any) => {
    const shape = part.geometry?.attributes.position
    if (!shape || !part.visible) return
    for (let i = 0; i < shape.count; i += Math.max(1, Math.floor(shape.count / 60))) {
      const spot = part.localToWorld(V().fromBufferAttribute(shape, i)), way = eye.clone().sub(spot).normalize()
      if (rods.some(([a, b, thick]) => [0, .2, .4, .6, .8, 1].some(k => {
        const off = a.clone().lerp(b, k).sub(spot), along = off.dot(way)
        return along > .001 && off.addScaledVector(way, -along).length() < thick
      }))) hidden++
      all++
    }
  })
  return hidden / all
}
let held = 0, veil = 0, facing = 1
if (!part || part[0] === 1 % part[1]) for (const [code, site, target] of [['CWTB', 0, 10], ['FIM', 30, 10], ['CWT', 1, 30], ['CWTB', 1, 10]] as const) {
  const { rig, d, movie, screen, at, lead, athlete } = stage({ code, site, target, mode: 'Training', system: 'AIDA' })
  for (const size of [[390, 844], small, wide]) for (const view of [0, 1]) {
    screen(size)
    rig.state.view = view
    let seen = 0
    for (let later = 0; later < 10.8; later += .9) for (let t = movie.finish + 1.5; t <= movie.end; t += .2) {
      at(t, later)
      if (!athlete.heldMask.visible || reply(d) < .02) continue
      const share = veiled(lead(), athlete.heldMask, rig.camera.position)
      assert(share < .03, `${code} at site ${site}, view ${view} at ${size[0]}, ${(t - movie.finish).toFixed(2)} drifting ${later.toFixed(1)}: the safety diver hides ${(share * 100).toFixed(0)}% of the mask`)
      veil = Math.max(veil, share)
      if (reply(d) > .98) for (const [whose, eye, least] of [['the lens', rig.camera.position, .7], ['the athlete', eyes(athlete), .75]] as const) {
        const open = openness(lead(), eye)
        assert(open > least, `${code} at site ${site}, view ${view} at ${size[0]}, ${(t - movie.finish).toFixed(2)} drifting ${later.toFixed(1)}: the answer is ${open.toFixed(2)} open to ${whose}`)
        facing = Math.min(facing, open)
      }
      seen++
    }
    assert(seen > 40, [code, view, size[0], seen].join(' ') + ' the mask and the answer were not seen together')
    held += seen
  }
}
console.log(held, 'moments with the mask in hand,', (veil * 100).toFixed(1) + '% of it behind the safety diver at most, the circle', facing.toFixed(2), 'open')
let finishes = 0, closest = 9, narrowest = 9, hidden = 0
if (!part || part[0] === part[1] - 1) for (const mode of ['Training', 'Competition']) for (const [code, target] of [['DYN', 50], ['DYN', 75], ['DYN', 100], ['DNF', 75], ['STA', 45]] as const) {
  const { rig, d, movie, screen, at, lead, athlete } = stage({ code, site: 4, target, mode, system: 'AIDA', card: mode === 'Training' ? undefined : 'white' })
  const training = mode === 'Training'
  for (const size of [[390, 760], [760, 390], [320, 690]]) for (const view of [0, 1]) {
    screen(size)
    const [w, h] = size, box = (points: Vector3[]): Box => {
      const seen = points.map(p => p.clone().project(rig.camera)).map(p => V(p.x * w / 2, p.y * h / 2))
      return { x: limits(seen, 'x'), y: limits(seen, 'y') }
    }
    const inside = ({ x, y }: Box) => x[0] > -w / 2 && x[1] < w / 2 && y[0] > -h / 2 && y[1] < h / 2
    const between = (a: Box, b: Box) => Math.max(a.x[0] - b.x[1], b.x[0] - a.x[1])
    const apart = (a: Box, b: Box) => between(a, b) > 0 || a.y[0] > b.y[1] || b.y[0] > a.y[1]
    const hood = (who: Athlete) => box(Array.from({ length: 24 }, (_, i) => i * Math.PI / 12).flatMap(a =>
      [0, .06, .12, .17].map(y => who.head.localToWorld(V(.1 * Math.sin(a), y, .02 + .11 * Math.cos(a))))))
    let signs = 0, answers = 0, cards = 0
    for (let i = 0; movie.finish + i / 15 <= movie.end; i++) {
      const t = movie.finish + i / 15
      const when = `${code} ${target} ${mode} finish in view ${view} at ${size.join(' x ')}, ${(i / 15).toFixed(2)}`
      // Changing the view moves the lens and nobody else.
      const places = (i % 4 ? [view] : [2, 3, 1 - view, view]).map(v => { rig.state.view = v; at(t); return [...lead().root.position.toArray(), lead().root.rotation.y] })
      for (const place of places) place.forEach((n, k) => assert(Math.abs(n - places[0][k]) < 1e-6, when + ' the one who answers moved with the view'))
      const pose = strokePose(d, 0, rig.time), who = lead(), eye = rig.camera.position
      const theirs = hood(who), own = hood(athlete)
      assert(who.root.visible && inside(theirs), when + ' nobody there to answer')
      assert(inside(own) && apart(own, theirs), when + ' the two faces do not fit side by side')
      const raised = pose.signal * (1 - pose.handRelease) > .98
      if (raised) {
        const hand = box(fingers(athlete, 1))
        assert(inside(hand) && between(hand, own) > 0 && apart(hand, theirs), when + ' the sign is cropped or covered')
        assert(openness(athlete, eye) > .5, when + ' the sign is seen from its edge')
        signs++
      }
      if (training && reply(d) > .98) {
        const hand = box(fingers(who, 1)), gap = between(hand, theirs) / (theirs.x[1] - theirs.x[0])
        assert(inside(hand) && apart(hand, own) && (!raised || apart(hand, box(fingers(athlete, 1)))), when + ' the answer is cropped or covered')
        assert(gap > .6, `${when} the answer is ${gap.toFixed(2)} of a hood away from the hood`)
        assert(openness(who, eye) > .35, `${when} the answer is seen from its edge, ${openness(who, eye).toFixed(2)}`)
        closest = Math.min(closest, gap)
        narrowest = Math.min(narrowest, openness(who, eye))
        answers++
      }
      const card: any = rig.officials.card
      if (!training && card.visible && Math.abs(card.rotation.z) < .02) {
        const share = covered(who, card, eye)
        assert(inside(box([-.5, .5].flatMap(x => [-.5, .5].map(y => card.localToWorld(V(x * card.width, y * card.height)))))), when + ' the card is cropped')
        assert(share < 1 / 3, `${when} fingers cover ${(share * 100).toFixed(0)}% of the card`)
        hidden = Math.max(hidden, share)
        cards++
      }
      finishes++
    }
    const seen = [code, target, mode, 'in view', view, 'at', w].join(' ')
    assert(signs > 5 && (training ? answers > 5 : cards > 5), `${seen}: ${signs} signs, ${answers} answers, ${cards} cards`)
  }
}
if (finishes) console.log(finishes, 'frames of a pool finish on a phone. The answer is at least', closest.toFixed(2), 'of a hood clear, its circle', narrowest.toFixed(2), 'open, the card', Math.round((1 - hidden) * 100) + '% clear')
function tilt(who: Athlete) {
  return Math.asin(V(0, 0, 1).transformDirection(who.head.matrixWorld).y)
}
console.log(frames, 'frames. Fastest swimmer', fastest.toFixed(2), 'm/s, fastest turn', spin.toFixed(2), 'rad/s, closest to the athlete', nearest.toFixed(2), 'm, to the float', clear.toFixed(2), 'm')
