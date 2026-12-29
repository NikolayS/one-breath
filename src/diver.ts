import type { Kit } from './engine.ts'
import { laneStroke } from './pool-motion.ts'
import { urge } from './static.ts'
import { waterline, signals, duckDive } from './surface.ts'
import { restPhase, recoveryPhase } from './vitals.ts'
import { resurface } from './resurface.ts'
import { Suit } from './suit.ts'
import { articulate, limb } from './articulation.ts'
import { ascentStroke, descentStroke } from './cnf.ts'
import { accessories, batch, finBoot, fitLanyard, fitSnorkel } from './hardware.ts'
import * as T from 'three'
import { Monofin } from './monofin.ts'
import { compactFloat } from './float-fit.ts'
import { group, mesh, line, V } from './ocean.ts'
import { turnAge, mix, smooth, pinchAmount } from './engine.ts'
import { strokeEffort } from './fin-stroke.ts'
import { midwaterTurn, plateTurn } from './plate-turn.ts'
import { haul } from './immersion.ts'
const { sin, cos, PI } = Math
function grid(rows, cols) {
  const geo = new T.BufferGeometry(),
    pos = new Float32Array(rows * cols * 3),
    uv = [],
    ix = []
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < cols; j++) {
      uv.push(j / (cols - 1), i / (rows - 1))
      const k = i * cols + j
      if (j && i) ix.push(k - cols - 1, k - 1, k, k - cols - 1, k, k - cols)
    }
  geo.setAttribute('position', new T.BufferAttribute(pos, 3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('normal', new T.BufferAttribute(pos.slice(), 3).setUsage(T.DynamicDrawUsage))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(ix)
  return geo
}
// Metres from the blade root. The first 15 cm are bonded to the foot.
// Where sources measure from the bend, include the sole exactly once.
// Tip curvature, finish and pocket transitions are artist's fits.
const cuts = {
  // reach, width, centre notch, blade colour, shoulder transition
  // https://apneapassion.com/equipment/dossier-and-xrays/seac-motus-fins/
  // https://b2b.seacsub.com/seacsub/176/apnea-pinne/0710034/talent-camo-marrone.html
  1:  [.77, .22, .030, 0x181f26, .91],
  42: [.64, .22, .030, 0x1a2023, .88],
  6:  [.77, .19, .035, 0x1c222a, .29],
  // https://alchemy.gr/products/alchemy-v3-30 and /products/alchemy-v3-30-pro
  7:  [.80, .195, .024, 0x161923, .27],
  43: [.57, .195, .024, 0x161923, .38],
  25: [.48, .20, .013, 0x2f8f9c, .55],
  26: [.64, .19, .026, 0x788fa0, .37],
  27: [.64, .19, .026, 0x1b2330, .37],
  28: [.57, .20, .026, 0x19232b, .41],
  29: [.77, .19, .035, 0x727e8e, .29],
  30: [.73, .19, .019, 0x181d26, .42],
  31: [.73, .19, .019, 0x647783, .42],
  // https://apneapassion.com/equipment/dossier-and-xrays/cressi-gara-modular-impulse-fins/
  33: [.78, .20, .040, 0x19212a, .68],
  // https://apneapassion.com/news-and-advices/novelties/mares-pure-passion-fins-online-exclusive-offer/
  37: [.75, .19, .022, 0x171a20, .32],
  38: [.713, .19, .022, 0x164763, .35],
  // Standard length. https://www.leaderfins.com/us/100-carbon-bi-fins.html
  40: [.80, .20, .031, 0x161d25, .31],
  41: [.80, .20, .031, 0x191b22, .31],
}
// Keep shared training shapes unbranded. The old colour lookup reused
// performance tiers, so several unrelated carbon blades came out as ICE.
const bladeFinish: Record<number, number> = {
  2: 0x16181d, 3: 0x9dbac7, 8: 0x18202b,
  9: 0x151c24, 10: 0x182029, 14: 0x16181e, 15: 0x164469, 17: 0x17222a,
  19: 0x9cabb3, 20: 0x152234, 23: 0x141820, 24: 0x17232f,
  35: 0x171c23, 36: 0x465665,
}
export class Bifin {
  readonly fullHeel: boolean
  declare geo: T.BufferGeometry
  declare model: number
  declare length: number
  declare cut: Float32Array
  private readonly profile = new Float32Array(33 * 4)
  declare rail: number
  declare object: T.Mesh
  declare stripes: T.Mesh[]
  declare deformed: boolean
  declare lastForce: number
  declare lastTurn: number

  constructor(body, foot) {
    this.geo = grid(33, 17)
    const id = body.kit.bifinVariant
    const cut = cuts[id]
    this.fullHeel = !(id === 6 || (id >= 25 && id <= 31))
    this.model = body.kit.finModel || 0
    this.length = cut ? cut[0] : .745 * (1 + (this.model % 4) * .022)
    // Vertices in a row share a bending plane. Store the foot-to-tip cut,
    // centre notch and blade camber once, independently of the kick phase.
    this.cut = new Float32Array(33 * 17 * 4)
    for (let j = 0; j <= 32; j++) {
      const t = j / 32
      const w = cut ? .048 + (cut[1] / 2 - .048) * smooth(t / cut[4]) :
        .048 + .057 * smooth(t * 3) + .006 * sin(t * PI)
      for (let col = 0; col <= 16; col++) {
        const a = col / 8 - 1
        this.cut.set(
          [w * a, -(cut?.[2] ?? .032) * t ** 9 * (1 - Math.abs(a)), 0.011 * a * a, (0.022 * a) / w],
          4 * (17 * j + col),
        )
      }
    }
    // The first 15 cm lie along the rigid sole. Delay and load grow
    // along the free span. Store the sine and cosine coefficients
    // once per cut so seeking a replay needs no simulation history.
    const response = .71 - .016 * this.model - .126 * (body.kit.flex || 0)
    for (let j = 0; j <= 32; j++) {
      const along = (j - .5) * this.length / 32
      const u = Math.max(0, (along - .15) / (this.length - .15))
      const gain = response * u * (1.76 - .76 * u)
      this.profile.set([.30 - .392 * smooth(u / .37),
        gain * cos(1.58 * u), gain * sin(1.58 * u), .48 * u], 4 * j)
    }
    const color = cut?.[3] ?? bladeFinish[body.kit.bifinVariant] ?? 0x0b2539
    this.rail = .005
    this.object = mesh(foot, this.geo, body.sea.mat(color, 0.8, 0.067, 1))
    this.object.frustumCulled = false
    this.stripes = [-1, 1].map(() => {
      const m = mesh(foot, grid(33, 2), body.finTrim)
      m.frustumCulled = false
      return m
    })
  }
  flex(phase, force, turn) {
    if (!force && !turn && !this.lastForce && !this.lastTurn && this.deformed) return
    this.deformed = true
    this.lastForce = force
    this.lastTurn = turn
    const { position, normal } = this.geo.attributes
    const left = this.stripes[0].geometry.attributes,
      right = this.stripes[1].geometry.attributes
    // Integrate the tangent along the blade. Each station keeps
    // its distance from the next even on the first hard upstroke.
    const ds = this.length / 32
    const a = force * sin(phase), b = force * cos(phase)
    let y = .106, z = .006
    for (let j = 0; j <= 32; j++) {
      const r = j * 4
      const bend = this.profile[r] + a * this.profile[r+1] -
        b * this.profile[r+2] + turn * this.profile[r+3]
      const c = cos(bend), s = sin(bend)
      if (j) {
        y += ds * c
        z += ds * s
      }
      for (let col = 0; col <= 16; col++) {
        const v = j * 17 + col,
          k = 4 * v
        const x = this.cut[k],
          dy = this.cut[k + 1],
          h = this.cut[k + 2]
        const py = y + dy * c - h * s,
          pz = z + dy * s + h * c
        position.setXYZ(v, x, py, pz)
        normal.setXYZ(v, -this.cut[k + 3], -s, c)
        if (col === 0 || col === 16) {
          const rail = col ? right : left
          // A raised water rail follows the local normal as the tip bends.
          rail.position.setXYZ(2 * j, x, py, pz)
          rail.position.setXYZ(2 * j + 1, x + (col ? this.rail : -this.rail), py - .006 * s, pz + .006 * c)
          rail.normal.setXYZ(2 * j, 0, -s, c)
          rail.normal.setXYZ(2 * j + 1, 0, -s, c)
        }
      }
    }
    for (const data of [this.geo.attributes, left, right])
      data.position.needsUpdate = data.normal.needsUpdate = true
  }
}

// Use the same blade cuts and foot pockets as the worn pair. A short
// keeper through the heels hangs them beside the resting hand.
export function stowFins(world) {
  const { dive, sea } = world
  const kit = dive.gear.stowed
  const compact = compactFloat(dive.gear)
  const mount = dive.pool ? group(world.scene, -.72, .06, -24.85) :
    group(world.buoy, compact ? .065 : .035, compact ? .092 : .142, compact ? .427 : .720)
  // Hang the blades off the forward ring, away from the shoulder
  // and the arm sweep at the start of a duck dive.
  if (!dive.pool) mount.rotation.y = .04
  const hook = group(mount)
  const keeper = sea.mat(0x111923, .46)
  const steel = sea.mat(0xc6dae5, .98, .26)
  const webbing = sea.mat(kit.fin || 0x55efdd, .47)
  const back = dive.pool ? -.15 : compact ? -.08 : -.115
  const eye = dive.pool ? 0 : compact ? -.062 : -.03
  if (!dive.pool && compact) {
    line(hook, keeper, .008, [[eye-.016,-.02,back-.035],[eye,-.016,back],[eye+.016,-.02,back-.035]])
    line(hook, steel, .004, [[eye-.012,-.021,back],[eye,-.036,back+.012],[eye+.012,-.021,back]])
  }
  line(hook, steel, .005, [
    [eye-.008,-.037,back], [eye-.014,-.014,back-.009], [eye*.53,.013,back*.55],
    [-.016,.024,-.021], [0,.02,.01], [.016,.003,0], [eye+.013,-.036,back], [eye-.008,-.037,back],
  ])
  const swing = group(mount)
  const body = { sea, kit, finTrim: sea.mat(kit.fin || 0x8dfaff, .47, .15) }
  for (const side of [-1, 1]) {
    line(hook, keeper, .008, [[0,.01,0], [side*.064,.013,.01], [side*.08,-.033,.015]])
    line(hook, webbing, .004, [[0,.014,.007], [side*.064,.018,.018], [side*.08,-.035,.022]])
    if (!kit.mono) {
      const end = group(swing, side * .076, -.015, 0)
      end.rotation.z = PI + side * .092
      const blade = new Bifin(body, end)
      blade.flex(0, 0, 0)
      finBoot({ end }, body)
    }
  }
  batch(hook, sea)
  if (kit.mono) {
    const blade = new Monofin(swing, sea, kit, false)
    blade.root.rotation.z = PI
    blade.root.position.y = -.018
    blade.flex(0, 0, 0)
  }
  return (t, depth) => {
    mount.visible = depth < 14
    swing.rotation.x = -.089 + .064 * sin(t * 1.67)
    swing.rotation.z = .048 * sin(t * 1.23 + .31)
  }
}

export class Athlete {
  declare root: T.Group
  declare heldMask: T.Group
  // Fog on the inside of the lenses.
  declare mist?: T.IUniform<number>
  declare kit: Kit
  declare lineFittings: Record<string, { mount: T.Group, eye: T.Group }>
  declare sea: import('./ocean.ts').Sea
  declare safety: boolean
  declare suit: Suit
  declare arms: ReturnType<typeof limb>[]
  declare legs: ReturnType<typeof limb>[]
  declare finTrim: T.Material
  declare monoRoot: T.Group
  declare mono: Monofin
  declare head: T.Group
  declare facegear: T.Group
  declare clipMount?: T.Group
  declare clipCord: T.Object3D
  declare tube?: T.Group
  declare snorkelTip?: T.Group
  declare waist: T.Group
  declare neck: T.Group
  declare linePoint: string
  declare beltAt: T.Vector3
  declare gone?: boolean

  constructor(scene, sea, kit: Kit = {}, safety = false) {
    this.root = group(scene)
    this.kit = kit
    this.sea = sea
    this.safety = safety
    this.suit = new Suit(this.root, sea, kit, safety)
    this.arms = [limb(this, 0, true), limb(this, 1, true)]
    this.legs = [limb(this, 0, false), limb(this, 1, false)]
    this.finTrim = sea.mat(safety ? 0xffcf21 : kit.fin || 0x8dfaff, 0.47, kit.livery ? 0.8 : 0.52)
    for (const leg of this.legs) {
      leg.blade = new Bifin(this, leg.end)
      finBoot(leg, this)
    }
    this.monoRoot = group(this.root)
    this.mono = null
    accessories(this)
    if (safety) fitSnorkel(this, 1)
  }
  animate(pose) {
    if (!this.safety) fitSnorkel(this, pose.tube || 0)
    articulate(this, pose)
    if (this.kit.suitMm != null) {
      const compression = 1 + 0.6 * ((pose.pressure || 1) - 1)
      this.suit.uniforms.foamOffset.value = (this.kit.suitMm / compression - 3) / 1000
    }
    this.waist.visible = !pose.pool || this.kit.beltKg > 0
    fitLanyard(this, pose.lanyard)
  }
  firstPerson(enabled) {
    this.head.visible = !enabled
    this.suit.uniforms.firstPerson.value = enabled ? 1 : 0
    // Hide the clip only while it sits on the nose. A centimetre of travel
    // this close to the eye would already take it well into the picture.
    if (this.clipMount) {
      const nose = this.suit.bones.Head.point(V(0, .703, .195))
      this.clipMount.visible = !enabled || nose.distanceTo(this.clipMount.position) > .001
      this.clipCord.visible &&= this.clipMount.visible
    }
    // While the rim is peeling away it is still parented to the hood,
    // which is hidden from the eyes. Show the hand-held copy in exactly
    // the same pose until the fingers take over in articulate().
    if (enabled && this.facegear.visible && this.facegear.position.z > .012) {
      const frame = this.heldMask
      frame.position.copy(this.facegear.position).applyQuaternion(this.head.quaternion).add(this.head.position)
      frame.quaternion.multiplyQuaternions(this.head.quaternion, this.facegear.quaternion)
      frame.visible = true
      this.facegear.visible = false
    }
  }
  // A free lens can turn further than any neck and would see the shoulders end
  // where the head is left out. Leave out the whole body before that point comes
  // into the picture, at once: a lens can rest at any angle, and half a body is
  // worse than none. Returns whether the body is gone.
  unseen(cam?: T.PerspectiveCamera) {
    const { suit, root } = this
    let gone = false
    if (cam) {
      root.updateMatrixWorld()
      cam.updateMatrixWorld()
      const { elements: e } = cam.projectionMatrix
      const wide = Math.atan(1 / e[0]), tall = Math.atan(1 / e[5])
      let clear = PI
      for (let i = 0; i < 16; i++) {
        const bone = i < 8 ? suit.bones.Spine2 : suit.bones.Head, a = i * PI / 4
        // The suit flares out where the collar meets the shoulders.
        // Cover those two points on the chest without widening the hood.
        const radius = i === 0 || i === 4 ? .10 : .075
        const rim = cam.worldToLocal(root.localToWorld(bone.point(V(radius * cos(a), .592, .02 + radius * sin(a)))))
        clear = Math.min(clear, Math.max(Math.atan2(Math.abs(rim.x), -rim.z) - wide, Math.atan2(Math.abs(rim.y), -rim.z) - tall))
      }
      gone = clear < .16
    }
    suit.uniforms.veil.value = Number(gone)
    if (gone !== !!this.gone) {
      // Fins, belt and watch go with it.
      this.gone = gone
      root.traverse(part => { if (part !== suit.mesh) part.layers.set(gone ? 2 : 0) })
    }
    return gone
  }
}

// A stand-in for a straight vertical line in the kit studio.
export function straightGrip(point: T.Vector3, offset = 0): NonNullable<PoseTargets['rope']> {
  return {
    axis: V(0, 1, 0), tilt: new T.Quaternion(), point, offset, grip: 1,
    lead: point.clone().setY(1.16),
  }
}

interface PoseTargets {
  stoneRide?: import('./sled.ts').StoneRide
  rest?: number
  tube?: number
  grasp?: number
  snorkel?: number
  supportLoad?: number
  balance?: number
  heave?: number
  wash?: T.Vector3
  checkTag?: number
  lineSight?: number
  focus?: T.Vector3
  attention?: number
  torch?: boolean
  coil?: number
  lineHold?: number
  arrival?: number
  tab?: T.Vector3
  tagCarry?: import('./plate-turn.ts').TagCarry | null
  // Which arm takes it, and how far the hand has closed on it, 0..1.
  tagCode?: string
  tagClose?: number
  handle?: { center: T.Vector3, axis: T.Vector3, load: number, returning: boolean }
  turnGrip?: T.Vector3
  brace?: T.Vector3
  braceAxis?: T.Vector3
  braceShift?: number
  // How far the wrist rolls to keep the circle of an OK sign open to someone
  // the shoulders are turned away from.
  signalRoll?: number
  pivotPalm?: T.Vector3
  pivotPole?: T.Vector3
  anchor?: T.Vector3
  tubeBasis?: T.Quaternion
  gripFrame?: T.Quaternion
  rope?: { axis: T.Vector3, tilt: T.Quaternion, point: T.Vector3, lead: T.Vector3, offset: number, grip: number }
  harnessClearance?: number
  stopperClearance?: number
  lane?: { heading: number, side: number, landing: number, shoulderTurn: number }
}
// Keep the sign up until the judge has heard the words. A replay knows when
// they come. Live, the arm tires after a moment unless they arrive first.
function lowerSign(age: number, voice: number, reply?: number) {
  const answered = smooth((voice - .62) / .67)
  if (reply < 2.4) return answered
  const tired = smooth((age - 1.27) / .62)
  return mix(tired, answered, smooth(voice / .2) * (1 - smooth((age - voice - 1.3) / .1)))
}
// Derive the pose directly from simulation time, including the independently
// timed surface protocol. Sampling an earlier frame does not carry residual state.
export function strokePose(d, cycle: number, time: number): ReturnType<typeof basePose> & PoseTargets {
  return basePose(d, cycle, time)
}
function basePose(d, cycle: number, time: number) {
  const water = waterline(d)
  const { ready, surface, air, prep, depart } = water
  const lane = d.pool ? laneStroke(d, water) : null
  const duck = duckDive(d)
  const early = d.earlyTurn
  const elapsed = turnAge(d)
  const reverse = midwaterTurn(d)
  const since = d.surfaceTime + (d.presentation || 0)
  const up = d.up || early || (surface && !d.pool),
    turn = turnAge(d)
  // An early turn can interrupt the roll, the initial reach, or a
  // loaded grip. Release from the pose that was actually on screen.
  const leaving = d.sled && early
  const launch = leaving ? d.turnAt : depart
  const carry = leaving ? 1 - smooth(turn / .48) : up || ready || surface ? 0 : 1
  const {
    clip: clipTime,
    mask: maskTime,
    sign: handTime,
    voice: voiceTime,
  } = signals(d.maskAt, d.signalAt, d.deadline, d.rules, d.clipAt)
  const remove = d.protocol > 0 ? Math.max(0, (since - maskTime) / 1.11) : 0
  const voice = d.protocol === 3 ? Math.max(0, since - voiceTime) : 0
  const final = d.phase === 'count' ? smooth(1 - d.count / 2.56) : 0
  const filled = ready ? final : !up && !surface ? 1 - smooth(depart / 1.05) : 0
  const rhythm = restPhase(d, time)
  const rest = 0.12 + (0.36 + .037*Math.sin(.54*time)) * Math.sin(rhythm + .14*Math.sin(rhythm))
  const restMouth = 0.1 + 0.11 * Math.cos(rhythm)
  const finish = surface ? resurface(d, since, maskTime, handTime, voice, d.rules.handOnly) : null
  const recovery = d.recover ? Math.sin(recoveryPhase(d.wallTime)) : 0
  // The resting rhythm belongs to the preparation. On the way up the lips stay
  // shut and the ribs still, so the first breath starts from there in the air.
  const breath = finish?.chest ?? (d.recover ? 0.28 + 0.47 * recovery : prep * (rest * (1 - filled) + filled * 1.23))
  // Match the local recording. Seal the lips on /m/, round and
  // advance them on /oʊ/, then widen through the last diphthong.
  const vowel = (peak, width) => Math.exp(-(((voice - peak) / width) ** 2))
  const rounded = voice > 0 ? vowel(0.283, 0.076) - 0.59 * vowel(0.571, 0.127) : 0
  const speech = (0.57 * vowel(0.088, 0.064) + 0.52 * vowel(0.283, 0.059) +
    0.13 * vowel(0.422, 0.043) + 0.64 * vowel(0.523, 0.089) + 0.16 * vowel(0.639, 0.072)) *
    (1 - vowel(0.193, 0.029))
  const breathing = finish?.breathing ?? (0.25 + 0.245 * recovery)
  const mouth =
    voice > 0
      ? breathing + (speech - breathing) * smooth(voice / 0.052)
      : surface || d.recover
        ? breathing
        : prep * (restMouth * (1 - filled) + 0.79 * Math.sin(Math.PI * final))
  // A small, uneven abdominal contraction during a stalled deep turn.
  // Tie it to the dive clock so a pause or seek preserves the pose.
  const strain = smooth(((d.deepStrain || 0) - .15) / .7)
  const cycleTime = d.t * .43 + .09 * sin(d.t * .71) + .04 * sin(d.t * 1.37)
  const beat = cycleTime - Math.floor(cycleTime)
  const contraction = d.sta ? urge(d) * (1 - air) :
    strain * smooth(beat / .095) * (1 - smooth((beat - .095) / .21)) *
    (1 - .75 * d.drive) * (1 - air)
  return {
    style: d.e.style,
    reverse,
    // Both turns lead the hands past the folded thighs in a way of their own.
    laps: up ? Math.max(1 - smooth(turn / .2), smooth((turn - 1.9) / .6)) : 1,
    plant: plateTurn(d),
    // Only blend in differences during uninterrupted swimming. Leave
    // contacts at the float, plate, wall and entry exactly as rehearsed.
    learning: d.drift || surface || ready ? 0 : (1 - (d.form ?? 1)) * (d.sta ?
      smooth(depart / 2) : d.pool ? smooth((d.d % 50 - 2) / 3) * smooth((48 - d.d % 50) / 3) *
        smooth((d.target - d.d - 1) / 3) :
      smooth((d.d - 2) / 2.5) * smooth((d.target - d.d - 1.8) / 2) * (early ? 1 - smooth(turn / .42) + smooth((turn - 1.85) / 1.3) : up ? smooth((turn - 1.85) / 1.3) : 1)),
    // A full plate turn has a different path from an early reversal.
    // Keep this clock in the replay so the first loaded stroke can start
    // immediately or several seconds after the diver has turned upright.
    pivot: up && d.tag && d.e.style === 'mono' && turn < 1.94 ? Math.max(0, turn) : null,
    // Load the hips as the hand takes the line. The ankles follow later.
    finnedDepth: d.finnedDepth,
    // On a variable-weight dive the blade only works after sled release.
    effort: (d.finnedDepth || (d.e.finReturn && up)) && !surface && !ready
      ? strokeEffort(d, up, turn) : undefined,
    gatherLoad: d.finnedDepth && !surface && (!up || d.tag || early)
      ? smooth(1 - (d.target - d.d) / .58) * (up ? 1 - smooth(turn / .72) : 1) : 0,
    noFinsTurn: up && d.code === 'CNF' && turn < 1.78 ? Math.max(0, turn) : null,
    // A stroke cut short by an early turn fades into the tuck.
    noFinsSpan: d.code !== 'CNF' || surface || ready || d.drift ? 0 :
      (d.up ? ascentStroke(turn, d.d, d.b, d.energy, d.kickAccent) : 0) +
      (early ? 1 - smooth(turn / .9) : up ? 0 : 1) * descentStroke(d.t, d.d, d.b, d.freefall || 0),
    contraction,
    haul: d.e.style === 'pull' && !d.drift ? haul(d, cycle) : undefined,
    firstPull: d.e.style === 'pull' && up ? smooth(turn / .15) * (1 - smooth((turn - 1.72) / .27)) : 0,
    response: d.sta && d.lastEq >= 0 ? Math.max(0, d.t - d.lastEq) : 0,
    pressure: ready || surface ? 1 : d.pressure,
    lanyard: d.drift ? undefined : d.e.lanyard,
    freefall: smooth(d.freefall || 0) * smooth((d.target - d.d - 1) / 1.25),
    cheek:
      d.fillTime == null || surface
        ? 0
        : Math.sqrt(d.mouthfill) * smooth((d.t - d.fillTime) / 0.39) * (up ? 1 - smooth(turn / 0.8) : 1),
    duck,
    // On the first downbeat, press the sternum before the feet start
    // sweeping. The same input still controls the stroke and the glide.
    preload: duck && d.e.style === 'mono'
      ? d.drive * smooth((duck.time - 1.57) / .46) * (1 - duck.kick) * duck.blend
      : 0,
    // The athlete looks toward the safety swimmer before facing the line.
    finish,
    glance: ready ? -0.37 * (1 - final) * smooth((Math.sin(time * 0.86 - 0.94 + .62*Math.sin(time*.43)) - 0.34) / 0.61) : finish?.glance ?? 0,
    unhook: d.sled ? carry * smooth((launch - .11) / .56) : 0,
    sledEntry: d.code === 'SKA' || (d.sled && d.e.style === 'mono')
      ? carry * smooth((launch - .85) / .5) * (1 - smooth((launch - 1.55) / .57)) : 0,
    sledGrip: d.sled ? carry * smooth((launch - .74) / .72) : 0,
    rideBlend: d.code === 'VWT' ? (up ? 1 - smooth(turn / 1.22) : 1) : 0,
    stepOff: d.code === 'SKA' && up && !surface
      ? smooth((turn - 1.21) / .92) * smooth((4.4 - d.d) / 1.87) * (1 - air) : 0,
    // With no words to follow, the sign is the last thing the judge needs. It
    // stays up and only settles a little as the answer comes.
    handRelease: d.protocol < 2 ? 0 : d.rules.handOnly ? .1 * smooth((since - handTime - .84) / .3) : lowerSign(since - handTime, voice, d.reply),
    signal: d.protocol >= 2 ? smooth((since - handTime) / 0.55) : 0,
    cycle,
    kick: d.kickAccent || 0,
    laneStroke: lane,
    power: (lane?.power ?? 1) * (surface
      ? (d.finalDrive ?? 0) * (1 - smooth(since / 0.88))
      : (d.armDrive ?? d.drive) * (duck ? 1 - duck.blend * (1 - duck.kick) : 1)),
    // The drive falls ahead of the arms when a pull is let go, and leads
    // them into the next one. Replays keep both.
    easing: d.e.style === 'pull' && !surface ? smooth(((d.armDrive ?? d.drive) - d.drive) / .2) : 0,
    flow: smooth(Math.abs(d.v) / 1.2) * (1 - air),
    time,
    up,
    breath,
    // The ribcage follows the simulated volume after entry. Blend it
    // separately so the shoulder, wrist and buoy stay in contact.
    chest: d.breath ? breath * (1 + filled * (d.startLitres / 6 - 1)) +
      (1 - air) * (d.lungVolume / 6 - 0.42) * 1.35 : undefined,
    // A race clock can stop while the mouth is still under the surface.
    mouth: water.pad && (d.recover || water.pad.final) ? mouth * smooth((air - .88) / .12) : mouth,
    rounded,
    voice,
    entry: duck
      ? duck.fold * duck.blend
      : carry * sin(PI * smooth(launch / (d.pool ? 1.26 : 1.82))),
    eq: d.pool || surface || d.gear?.clip ? 0 : pinchAmount(d) *
      (d.sled ? 1 : smooth((d.target - d.d) / 1.14)),
    pinchSide: d.pinchSide,
    turn: sin(PI * (reverse?.rotation ?? smooth(turn / (d.pool ? 1.11 : 1.73)))),
    pose: duck ? air + (1 - duck.release - air) * duck.blend : air,
    reach: d.pool ? 0 : smooth((d.d - d.target + 1.65) / 1.65) * (up ? 1 - smooth(turn / 0.69) : 1),
    pool: d.pool,
    unclip: Math.max(0, since - clipTime),
    mask: remove < 0.86,
    remove,
    // The fins hang loose at the buoy. They are still by the official top
    // and stay with the stroke until the surface protocol.
    idle: d.pool ? 0 : ready ? d.phase === 'count' ? smooth(d.count / 1.4) : 1 : surface ? smooth(since / 1.6) : 0,
  }
}
