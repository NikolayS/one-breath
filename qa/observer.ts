// Somebody has to be there for the OK signal. Follow the people around the
// athlete through their own eyes, from the way up to the end of the protocol.
import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial, Quaternion, Vector3 } from 'three'
import { Athlete, strokePose } from '../src/diver.ts'
import { Dive } from '../src/engine.ts'
import { ascentDemo, timeline } from '../src/film.ts'
import { floatCover, tubeRadii } from '../src/float-fit.ts'
import { Officials, official, reply } from '../src/observer.ts'
import { DeepSafety, scooterTeam } from '../src/safety.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const material = new MeshBasicMaterial()
const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)
const phone = [390, 764], small = [320, 690], wide = [1280, 720]
type Case = { code: string, site: number, target: number, mode: string, system: string, early?: number, gear?: object }

function stage({ code, site, target, mode, system, gear }: Case) {
  const log = ascentDemo({ code, site, target, system } as Parameters<typeof ascentDemo>[0])
  Object.assign(log.kit, gear)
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
  const at = (t: number) => {
    movie.sample(d, t)
    rig.time = t - movie.start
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
    let previous: Quaternion | null = null, shown = 0, whole = 0, met = 0, answered = 0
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
        if (own.every(p => Math.abs(p.x) < 1 && Math.abs(p.y) < 1)) answered++
      }
    }
    assert(shown > 15 && met > 60, label + ' protocol not seen')
    assert(whole > 14, label + ' all of the signal seen for ' + whole + ' frames')
    if (judged) assert(Math.max(...nod.slice(66)) - Math.min(...nod.slice(66)) > .16, label + ' the judge did not nod')
    else assert(answered > 9, label + ' reply seen for ' + answered + ' frames')
  }

  // The same picture after a seek, and nobody extra from outside.
  screen(wide)
  const picture = (t: number) => { at(t); return [...team().flatMap(who => [...who.root.position.toArray(), who.root.rotation.y]), ...camera.quaternion.toArray()] }
  const times = [-3, -.5, .6, 1.4, 2.4].map(s => movie.finish + s)
  const first = times.map(picture)
  times.toReversed().forEach((t, i) => picture(t).forEach((n, k) => assert(Math.abs(n - first[times.length - 1 - i][k]) < 1e-6, name + ' moved after a seek')))
  for (const view of [0, 1, 3]) {
    rig.state.view = view
    at(movie.finish + 1)
    assert(!rig.officials?.team.some((who: Athlete) => who.root.visible), name + ' extra people from outside')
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
function tilt(who: Athlete) {
  return Math.asin(V(0, 0, 1).transformDirection(who.head.matrixWorld).y)
}
console.log(frames, 'frames. Fastest swimmer', fastest.toFixed(2), 'm/s, fastest turn', spin.toFixed(2), 'rad/s, closest to the athlete', nearest.toFixed(2), 'm, to the float', clear.toFixed(2), 'm')
