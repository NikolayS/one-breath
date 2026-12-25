// The fins of the athlete at the surface, and of everyone who swims along. A
// blade has to give way to the water behind its own leg, as much as that leg
// is working.
import assert from 'node:assert/strict'
import { Group, MeshBasicMaterial, Quaternion, Vector3 } from 'three'
import { Athlete } from '../src/diver.ts'
import { Dive } from '../src/engine.ts'
import { publicDemo, timeline } from '../src/film.ts'
import { DeepSafety } from '../src/safety.ts'
import { cloth, freediver, scubaDiver } from '../src/team-figure.ts'
import { bone, field, leg, legStep, Skeleton } from '../src/team-motion.ts'
import { actor, Course, crewMember, cycle, lineTeam, scubaBuddy, tour } from '../src/team-plan.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

const { max, min, abs, atan2, sqrt, PI } = Math
const deg = 180 / PI, hz = 30, V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z)

// One blade at one moment. Angles are taken from the foot. Positive bends
// towards the instep, and `v` is the speed of the blade that way.
interface Blade { t: number, tip: number, mid: number, v: number }
type Pair = [Blade[], Blade[]]
const mean = (a: number[]) => a.reduce((s, x) => s + x, 0) / a.length
const range = (a: number[]) => max(...a) - min(...a)
function corr(a: number[], b: number[]) {
  const p = mean(a), q = mean(b)
  let s = 0, x = 0, y = 0
  a.forEach((v, i) => { s += (v - p) * (b[i] - q); x += (v - p) ** 2; y += (b[i] - q) ** 2 })
  return s / sqrt(x * y + 1e-12)
}
const slope = (a: number[]) => a.slice(1, -1).map((_, i) => a[i + 2] - a[i])
const inner = (a: number[]) => a.slice(1, -1)

interface Want { swing: [number, number], together?: boolean }
const failures: string[] = []
function stroke(name: string, pair: Pair, { swing, together = false }: Want) {
  const lines = pair.map((rows, side) => {
    const tip = rows.map(r => r.tip * deg), push = rows.map(r => -r.v), bend = range(tip)
    // Zero follows the resistance of the water at once. A quarter of a
    // stroke would still be fully bent as the leg changes direction, and
    // anything beyond that bends against the water.
    const lead = corr(slope(tip), inner(push)), level = corr(tip, push)
    const late = atan2(lead, level) * deg, tied = Math.hypot(lead, level)
    const share = range(rows.map(r => r.mid * deg)) / (bend || 1)
    const where = name + (side ? ' right' : ' left')
    if (bend < swing[0] || bend > swing[1]) failures.push(`${where} tip swings ${bend.toFixed(1)}°, expected ${swing.join('–')}°`)
    if (!(late > 8 && late < 88)) failures.push(`${where} bends ${late.toFixed(0)}° of a stroke behind the leg`)
    if (tied < .8) failures.push(`${where} keeps its own time: ${tied.toFixed(2)}`)
    if (!(share > .15 && share < .85)) failures.push(`${where} does not curve from the pocket to the tip: ${share.toFixed(2)}`)
    return `${bend.toFixed(0).padStart(4)}°/${late.toFixed(0)}°/${tied.toFixed(2)}`
  })
  const [a, b] = pair, legs = corr(a.map(r => r.v), b.map(r => r.v)), tips = corr(a.map(r => r.tip), b.map(r => r.tip))
  if (together ? tips < .9 : !(legs < -.3 && tips < -.3)) failures.push(`${name} legs ${legs.toFixed(2)} and blades ${tips.toFixed(2)} are out of step`)
  console.log(name.padEnd(30), 'tip swing/lag/tie', ...lines, ' left against right', tips.toFixed(2))
}

// Nothing solid in the way. Two blades that keep to their own side of the
// body can pass each other between any two frames without touching. The
// shins and the line are measured from every part of a blade.
const near = (p: Vector3, a: Vector3, b: Vector3) => {
  const d = b.clone().sub(a), k = min(1, max(0, p.clone().sub(a).dot(d) / d.lengthSq()))
  return p.distanceTo(d.multiplyScalar(k).add(a))
}
class Gap {
  blade = Infinity; calf = Infinity; line = Infinity
  add(blades: Vector3[][], shins: [Vector3, Vector3][], line: Vector3, across: Vector3) {
    const [a, b] = blades.map(list => list.map(p => p.dot(across)))
    this.blade = min(this.blade, max(min(...a) - max(...b), min(...b) - max(...a)))
    for (const p of blades.flat()) {
      for (const [a, b] of shins) this.calf = min(this.calf, near(p, a, b))
      this.line = min(this.line, Math.hypot(p.x - line.x, p.z - line.z))
    }
  }
  check(name: string) {
    console.log(name.padEnd(30), 'clear of fin, shin and line (mm)', ...[this.blade, this.calf, this.line].map(x => Math.round(x * 1000)))
    if (this.blade < .008) failures.push(`${name} blades cut through each other: ${this.blade}`)
    if (this.calf < .062) failures.push(`${name} blade in the calf: ${this.calf}`)
    if (this.line < .03) failures.push(`${name} blade on the line: ${this.line}`)
  }
}

// The safety divers, in the live scene.
const scene = new Group(), sea: any = { mat: () => new MeshBasicMaterial() }
const plan = { code: 'CWT', site: 31, target: 65, system: 'AIDA' as const }
const log = publicDemo(plan), movie = timeline(log), w: any = cameraScene(0, log.kit)
const partner: Athlete = w.safety = new Athlete(scene, sea, { snorkelColor: 0xffdc33 }, true)
const deep: DeepSafety = w.deepSafety = new DeepSafety(scene, sea)
const pilot = deep.diver
const swim = () => new Dive({ ...plan, site: sites[plan.site], perks: log.kit })
const d = w.dive = swim()
const waiting = (t: number) => { w.dive = swim(); w.time = t; w.render(0) }
const playing = (now: number) => { w.dive = d; movie.sample(d, now); w.time = 40 + now - movie.start; w.render(0) }
const angle = (body: Athlete, side: number, row: number) => {
  if (body.monoRoot.visible) {
    const { spine } = body.mono as unknown as { spine: Float32Array }, k = 8 * row - 4
    return atan2(-spine[k + 2], spine[k + 3] || 1)
  }
  const p = body.legs[side].blade.geo.attributes.position, i = row * 17 + 8, k = i - 34
  return atan2(p.getZ(i) - p.getZ(k), p.getY(i) - p.getY(k))
}
const station = V()
function motion(body: Athlete, side: number) {
  const mono = body.monoRoot.visible, end = mono ? body.monoRoot : body.legs[side].end
  end.updateMatrix()
  return { at: station.set(0, mono ? .5 : .35, 0).applyMatrix4(end.matrix).clone(), up: V(0, 0, 1).transformDirection(end.matrix) }
}
function watch(body: Athlete, show: (t: number) => void, from: number, seconds: number, gap?: Gap): Pair {
  const seen = [0, 1].map(() => [] as (ReturnType<typeof motion> & Omit<Blade, 'v'>)[])
  for (let i = 0; i <= seconds * hz; i++) {
    const t = from + i / hz
    show(t)
    for (const side of [0, 1]) seen[side].push({ t, ...motion(body, side), tip: angle(body, side, 32), mid: angle(body, side, 17) })
    if (gap && i % 3 === 0) {
      const { root } = body
      root.updateMatrixWorld(true)
      gap.add(body.legs.map(({ blade, end }) => {
        const p = blade.geo.attributes.position
        return Array.from({ length: 11 * 3 }, (_, n) => end.localToWorld(V().fromBufferAttribute(p, Math.floor(n / 3) * 3 * 17 + 34 + n % 3 * 8)))
      }), body.legs.map(l => [root.localToWorld(l.mid.pos.clone()), root.localToWorld(l.lo.pos.clone())]), V(0, 0, w.lineGroup.position.z), V(1).transformDirection(root.matrixWorld))
    }
  }
  return speeds(seen)
}
function speeds(seen: { t: number, at: Vector3, up: Vector3, tip: number, mid: number }[][]): Pair {
  return seen.map(rows => rows.slice(1, -1).map((r, i) => ({ t: r.t, tip: r.tip, mid: r.mid,
    v: rows[i + 2].at.clone().sub(rows[i].at).dot(r.up) / (rows[i + 2].t - rows[i].t) }))) as Pair
}
// The film second at which the athlete passes a depth on the way up.
const rising = (depth: number) => {
  for (let now = movie.finish; now > movie.start; now -= .1) { movie.sample(d, now); if (d.d > depth) return now }
  return movie.start
}
const [low, high] = [rising(19), rising(6)]
const gaps = { partner: new Gap(), pilot: new Gap() }
// Slight at the float, clear once they swim.
stroke('safety at the float', watch(partner, waiting, 20, 14, gaps.partner), { swing: [14, 34] })
stroke('safety escorting', watch(partner, playing, low, high - low, gaps.partner), { swing: [55, 105] })
stroke('safety after the dive', watch(partner, playing, movie.finish + 1.5, 9, gaps.partner), { swing: [14, 34] })
stroke('pilot at the float', watch(pilot, waiting, 20, 14, gaps.pilot), { swing: [14, 48] })
stroke('pilot waiting at depth', watch(pilot, playing, movie.start + 50, 9, gaps.pilot), { swing: [10, 40] })
stroke('pilot escorting', watch(pilot, playing, low, high - low, gaps.pilot), { swing: [8, 40] })
stroke('pilot after the dive', watch(pilot, playing, movie.finish + 1.5, 9, gaps.pilot), { swing: [14, 48] })
gaps.partner.check('safety')
gaps.pilot.check('pilot')

// No activity may start or end with a snap, and a frame that is dropped or
// sought backwards draws the same blades.
{
  const all = [partner, pilot], shape = () => all.flatMap(b => b.legs.flatMap(l => Array.from(l.blade.geo.attributes.position.array.slice(-51)) as number[]))
  const visit = (from: number, to: number) => {
    const last = new Map<string, number>()
    let step = 0
    for (let now = from; now < to; now += 1 / 60) {
      playing(now)
      all.forEach((body, i) => [0, 1].forEach(side => {
        const key = i + ' ' + side, tip = angle(body, side, 32)
        if (body.root.visible && last.has(key)) step = max(step, abs(tip - last.get(key)!))
        body.root.visible ? last.set(key, tip) : last.delete(key)
      }))
    }
    return step * deg
  }
  const steps = [visit(movie.start, movie.start + 9), visit(rising(27), rising(22)), visit(rising(4.5), movie.finish + 3)]
  console.log('largest step of a tip in a frame', ...steps.map(s => s.toFixed(1) + '°'))
  if (max(...steps) > 6.5) failures.push('a blade snaps between activities: ' + steps)
  const moments = [movie.start + 2.2, rising(21), rising(9), rising(1), movie.finish + 2]
  const first = moments.map(now => { playing(now); return shape() })
  for (const i of [3, 0, 4, 1, 2]) { playing(moments[i]); assert.deepEqual(shape(), first[i], 'Seeking changed a blade') }
}

// The athlete at the buoy, before the dive and after it. Treading works the
// blades as it does for the safety diver. With the legs at rest only the
// water and the rocking body move them.
for (const code of ['CWTB', 'CWT'] as const) {
  const plan = { code, site: 31, target: 40, system: 'AIDA' as const }, log = publicDemo(plan), film = timeline(log)
  const mono = code === 'CWT', name = mono ? 'monofin' : 'bifins', site = sites[plan.site]
  const buoy = (show?: (pose: any) => void) => {
    const w: any = cameraScene(0, log.kit), body: Athlete = w.player, animate = body.animate.bind(body)
    if (show) body.animate = pose => { show(pose); animate(pose) }
    const dive = new Dive({ ...plan, site, perks: log.kit })
    return { w, body, dive, play(now: number) { w.dive = dive; film.sample(dive, now); w.time = 40 + now; w.render(0) } }
  }
  const one = buoy(), { w, body } = one, gap = new Gap()
  const ready = (stance: '' | 'rest' | 'snorkel') => (t: number) => {
    const d = w.dive = new Dive({ ...plan, site, perks: log.kit })
    if (stance === 'rest') d.reclining = true
    if (stance === 'snorkel') d.snorkeling = true
    if (stance) d[stance] = 1
    w.time = t; w.render(0)
  }
  stroke(`athlete treading, ${name}`, watch(body, ready(''), 20, 14, mono ? undefined : gap), { swing: mono ? [10, 28] : [14, 38], together: mono })
  if (!mono) gap.check('athlete')
  const still: [string, (t: number) => void, number][] = [['reclining', ready('rest'), 20], ['on the snorkel', ready('snorkel'), 20], ['after the dive', one.play, film.finish + 2.5]]
  for (const [stance, show, from] of still) {
    const swings = watch(body, show, from, 12).map(rows => range(rows.map(r => r.tip)) * deg)
    console.log(`athlete ${stance}, ${name}`.padEnd(30), 'tip swing', ...swings.map(x => x.toFixed(1) + '°'))
    for (const x of swings) if (x < 3 || x > 16) failures.push(`athlete ${stance}, ${name}: tip swings ${x.toFixed(1)}°, expected 3–16°`)
  }
  // The blades come to rest before the duck dive and wake up again after
  // the ascent, without a snap at either end.
  for (const [from, to] of [[-4.5, 0], [film.finish - .2, film.finish + 4]]) {
    let last: number | undefined, step = 0
    for (let now = from; now <= to; now += 1 / 60) {
      one.play(now)
      const tip = angle(body, 0, 32)
      if (last != null) step = max(step, abs(tip - last) * deg)
      last = tip
    }
    console.log(`athlete ${from < 0 ? 'counting down' : 'surfacing'}, ${name}`.padEnd(30), 'largest step', step.toFixed(2) + '°')
    if (step > 1.6) failures.push(`athlete ${name}: the blade snaps by ${step.toFixed(1)}° at the surface`)
  }
  const moments = [-3.1, -.6, film.finish + .7, film.finish + 6], shape = () => {
    const out: number[][] = []
    const parts = mono ? [body.monoRoot] : body.legs.map(l => l.end)
    for (const part of parts) part.traverse((m: any) => { if (m.geometry) for (const k of ['position', 'normal']) out.push(Array.from(m.geometry.attributes[k].array)) })
    return out
  }
  const first = moments.map(now => { one.play(now); return shape() })
  // Nothing else may notice. Strip these loads from the pose of a second
  // athlete: the same body at every moment, and the same blades from the
  // official top until the surface protocol, on a second dive as well.
  const twin = buoy(pose => { pose.idle = 0; pose.wash = null })
  const blades = (b: Athlete) => {
    const out: ArrayLike<number>[] = []
    const parts = mono ? [b.monoRoot] : b.legs.map(l => l.end)
    for (const part of parts) part.traverse((m: any) => { if (m.geometry) out.push(m.geometry.attributes.position.array, m.geometry.attributes.normal.array) })
    return out
  }
  const frame = (b: Athlete) => [b.root, b.monoRoot, ...b.legs.map(l => l.end), ...b.arms.map(l => l.end)].flatMap(o => [...o.position.toArray(), ...o.quaternion.toArray()])
    .concat(Object.values(b.suit.bones).flatMap(o => [...o.pos.toArray(), ...o.q.toArray()]))
  const same = (a: ArrayLike<number>, b: ArrayLike<number>) => { for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return a.length === b.length }
  const fresh = buoy()
  let under = 0
  for (let round = 0; round < 2; round++) for (let now = -3; now < film.finish + 5; now += now > 2 && now < film.finish - 2 ? .27 : 1 / 30) {
    fresh.play(now); twin.play(now)
    const { phase } = fresh.dive, at = `${name} at ${now.toFixed(2)} s`
    assert(same(frame(fresh.body), frame(twin.body)), 'The blades moved the body, ' + at)
    if (['ready', 'count', 'protocol', 'done'].includes(phase)) continue
    const a = blades(fresh.body), b = blades(twin.body)
    assert(a.length === b.length && a.every((list, i) => same(list, b[i])), 'Another blade under water, ' + at)
    under++
  }
  assert(under > 400, 'Only ' + under + ' moments under water')
  for (const i of [2, 0, 3, 1]) { one.play(moments[i]); assert.deepEqual(shape(), first[i], 'Seeking changed a blade at the surface') }
}

// The freediving team and the scuba pair, posed as the shader poses them.
const quaternion = new Quaternion()
function skin(geometry: ReturnType<typeof freediver>) {
  const { position, coat, tie } = geometry.attributes, out: [number[], number, number, number][][] = [[], []]
  for (let i = 0; i < position.count; i++) if (Math.round(coat.getX(i)) === cloth.blade)
    out[tie.getX(i) >= bone.thigh + legStep ? 1 : 0].push([[position.getX(i), position.getY(i), position.getZ(i)], tie.getX(i), tie.getY(i), tie.getZ(i)])
  return (bones: Skeleton) => out.map(list => list.map(([p, a, b, k]) => {
    const [x, y, z] = p, q = bones.point(a, x, y, z)
    return k ? q.lerp(bones.point(b, x, y, z), k) : q
  }))
}
function follow(pose: (t: number) => ReturnType<typeof actor>, from: number, seconds: number, blades: ReturnType<typeof skin>, gap?: Gap, line?: Vector3): Pair {
  const bones = new Skeleton(), seen = [[], []] as Parameters<typeof speeds>[0]
  for (let i = 0; i <= seconds * hz; i++) {
    const t = from + i / hz, one = pose(t), back = quaternion.copy(one.turn).invert()
    bones.pose(one.root, one.turn, one.pose)
    for (const side of [0, 1]) {
      const foot = bone.foot + side * legStep, k = field.leg + side * leg.count
      // A twist about X turns these blades to the sole.
      const mid = -one.pose[k + leg.blade]
      seen[side].push({ t, mid, tip: mid - one.pose[k + leg.tip], up: V(0, 1, 0).applyQuaternion(bones.turn[foot]).applyQuaternion(back),
        at: bones.point(foot, side ? -.209 : .209, -.99, .45).sub(one.root).applyQuaternion(back) })
    }
    if (gap && i % 6 === 0) gap.add(blades(bones), [0, 1].map(s => [bones.at[bone.shin + s * legStep], bones.at[bone.foot + s * legStep]] as [Vector3, Vector3]), line!, V(1).applyQuaternion(one.turn))
  }
  return speeds(seen)
}
const team = lineTeam(31, () => 95)!, rota = cycle(team), one = actor(), long = skin(freediver(true)), short = skin(scubaDiver(true))
const crew = (who: number) => (t: number) => { crewMember(team, rota, who, t, () => 0, one); return one }
const rope = V(team.x, 0, team.z), gap = { crew: new Gap(), scuba: new Gap() }
stroke('visitor at the float', follow(crew(2), 0, 22, long, gap.crew, rope), { swing: [14, 34] })
stroke('visitor kicking down', follow(crew(0), 4, 3.6, long, gap.crew, rope), { swing: [80, 100] })
stroke('visitor coming up', follow(crew(0), rota.turn + 3, 6.4, long, gap.crew, rope), { swing: [80, 100] })
stroke('visitor partner coming up', follow(crew(1), rota.up - 6, 3.4, long, gap.crew, rope), { swing: [40, 100] })
{
  // The legs whip up out of a duck dive. The blades hang back.
  const rows = follow(crew(0), .55, .8, long), sag = rows.map(r => max(...r.map(b => b.tip)) * deg)
  console.log('visitor duck diving'.padEnd(30), 'tips trail', ...sag.map(x => x.toFixed(0) + '°'))
  if (min(...sag) < 6) failures.push(`visitor lifts both blades ahead of the legs: ${sag}`)
  // One whole round, frame by frame.
  follow(crew(0), -16, rota.whole, long, gap.crew, rope)
  let step = 0
  for (const who of [0, 1, 2]) {
    let last: number[] | undefined
    for (let t = -18; t < rota.whole * 2 - 18; t += 1 / 60) {
      const { pose } = crew(who)(t), tips = [0, 1].map(s => pose[field.leg + s * leg.count + leg.blade] + pose[field.leg + s * leg.count + leg.tip])
      if (last) step = max(step, ...tips.map((x, i) => abs(x - last![i])))
      last = tips
    }
  }
  console.log('largest step of a visitor’s tip', (step * deg).toFixed(1) + '°')
  if (step * deg > 6.5) failures.push('a visitor’s blade snaps: ' + step * deg)
}
{
  // A long blade is one curve. Follow the middle of the drawn blade, row by
  // row, and compare how far it turns between rows with the whole bend.
  const { position, coat, tie } = freediver(false).attributes, bones = new Skeleton()
  const rows = [0, 1].map(side => {
    const found = new Map<number, number[]>()
    for (let i = 0; i < position.count; i++) if (Math.round(coat.getX(i)) === cloth.blade && coat.getZ(i) === 0 && (tie.getX(i) >= bone.thigh + legStep ? 1 : 0) === side) {
      const f = Math.round(coat.getY(i) * 1000)
      found.set(f, [...found.get(f) ?? [], i])
    }
    return [...found].sort((a, b) => a[0] - b[0]).map(([, list]) => list)
  })
  assert(rows.every(list => list.length === 9 && list.every(r => r.length === 2)), 'The middle of a blade was not found')
  const heading = (points: Vector3[]) => points.slice(1).map((p, i) => atan2(points[i].y - p.y, p.z - points[i].z))
  const middle = (at: (i: number) => Vector3) => rows.map(list => heading(list.map(([a, b]) => at(a).add(at(b)).multiplyScalar(.5))))
  const rest = middle(i => V().fromBufferAttribute(position, i)), seen: number[][] = []
  for (let t = 4; t < 7.6; t += 1 / hz) {
    const { root, turn, pose } = crew(0)(t)
    bones.pose(root, turn, pose)
    const drawn = [0, 1].map(side => {
      const back = quaternion.copy(bones.turn[bone.foot + side * legStep]).invert().clone()
      return (i: number) => {
        const p = V().fromBufferAttribute(position, i), a = bones.point(tie.getX(i), p.x, p.y, p.z), b = bones.point(tie.getY(i), p.x, p.y, p.z)
        return a.lerp(b, tie.getZ(i)).applyQuaternion(back)
      }
    })
    for (const side of [0, 1]) seen.push(middle(drawn[side])[side].map((x, i) => (x - rest[side][i]) * deg))
  }
  const most = max(...seen.map(b => abs(b.at(-1)!))), hard = seen.filter(b => abs(b.at(-1)!) > .75 * most)
  const share = max(...hard.map(b => max(...b.map((x, i) => abs(x - (b[i - 1] ?? 0)))) / abs(b.at(-1)!)))
  console.log('visitor’s blade as drawn'.padEnd(30), 'tip', most.toFixed(0) + '°', 'sharpest fold', (share * 100).toFixed(0) + '% of the bend')
  if (most > 50) failures.push(`a visitor’s blade curls ${most.toFixed(0)}° at the tip`)
  if (share > .25) failures.push(`a visitor’s blade folds: ${(share * 100).toFixed(0)}% of the bend in one place`)
}
const course = new Course(tour(31, 'CWT', 65, 0, () => 95)!)
const buddy = (who: number) => (t: number) => scubaBuddy(course, who, t, t, null, false, one)
// They stop to watch the athlete for a while. Look at them as they swim.
const swims = (from: number) => Array.from({ length: 33 }, (_, i) => course.going(from + i / 2)).every(going => going > .999)
const set = Array.from({ length: 400 }, (_, i) => i / 2).find(swims)!
assert(set != null, 'The pair never swims for a whole run of kicks')
const kick = follow(buddy(1), set, 14, short, gap.scuba, V()), frog = follow(buddy(0), set, 15.6, short, gap.scuba, V())
// Short, stiff blades. They give less than the long ones and answer sooner.
stroke('scuba flutter kick', kick, { swing: [30, 64] })
stroke('scuba frog kick', frog, { swing: [20, 50], together: true })
gap.crew.check('visitors')
gap.scuba.line = Infinity // They keep metres away from the line of the athlete.
gap.scuba.check('scuba')

assert.deepEqual(failures, [], 'Blades that do not follow the water')
