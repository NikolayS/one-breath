import { waterline, signals, duckDive } from './surface.js'
import { restPhase, recoveryPhase } from './vitals.js'
import { Suit } from './suit.js'
import { articulate, limb } from './articulation.js'
import { accessories, finBoot } from './hardware.js'
import * as T from './assets/three.module.min.js'
import { group, mesh } from './ocean.js'
import { smooth, pinchAmount } from './engine.js'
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
class Bifin {
  constructor(body, foot) {
    this.geo = grid(33, 17)
    // Vertices in a row share a bending plane. Store the foot-to-tip cut,
    // centre notch and blade camber once, independently of the kick phase.
    this.cut = new Float32Array(33 * 17 * 4)
    for (let j = 0; j <= 32; j++) {
      const t = j / 32
      const w = 0.048 + 0.057 * smooth(t * 3) + 0.006 * sin(t * PI)
      for (let col = 0; col <= 16; col++) {
        const a = col / 8 - 1
        this.cut.set(
          [w * a, -0.032 * t ** 9 * (1 - Math.abs(a)), 0.011 * a * a, (0.022 * a) / w],
          4 * (17 * j + col),
        )
      }
    }
    this.model = body.kit.finModel || 0
    this.stiffness = body.kit.flex || 0
    const color = [0x0b2539, 0x151f2b, 0x171522, 0x9dbac7, 0x0c2342, 0x192427, 0x305163, 0x15141e][this.model]
    this.rail = body.kit.livery ? 0.015 : 0.005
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
    const L = 0.745 * (1 + (this.model % 4) * 0.022)
    let y = 0.084,
      z = -0.019
    for (let j = 0; j <= 32; j++) {
      const t = j / 32
      const bend =
        0.11 -
        0.21 * t +
        force * (0.24 + (0.61 - 0.016 * this.model - 0.126 * this.stiffness) * t) * sin(phase - 2.28 * t) +
        turn * t * 0.48
      const c = cos(bend),
        s = sin(bend)
      y += (L / 32) * c
      z += (L / 32) * s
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
          rail.position.setXYZ(2 * j, x, py, pz - 0.001)
          rail.position.setXYZ(2 * j + 1, x + (col ? this.rail : -this.rail), py, pz + 0.001)
          rail.normal.setXYZ(2 * j, 0, -s, c)
          rail.normal.setXYZ(2 * j + 1, 0, -s, c)
        }
      }
    }
    for (const data of [this.geo.attributes, left, right])
      data.position.needsUpdate = data.normal.needsUpdate = true
  }
}

export class Athlete {
  constructor(scene, sea, kit = {}, safety = false) {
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
  }
  animate(pose) {
    articulate(this, pose)
    this.waist.visible = !pose.pool
  }
  firstPerson(enabled) {
    this.head.visible = !enabled
    this.suit.uniforms.firstPerson.value = enabled ? 1 : 0
  }
}
// Derive the pose directly from simulation time, including the independently
// timed surface protocol. Sampling an earlier frame does not carry residual state.
export function strokePose(d, cycle, time) {
  const { ready, surface, air, depart } = waterline(d)
  const duck = duckDive(d)
  const since = d.surfaceTime + (d.presentation || 0)
  const up = d.up || (surface && !d.pool),
    turn = d.t - d.turnAt
  const {
    mask: maskTime,
    sign: handTime,
    voice: voiceTime,
  } = signals(d.maskAt, d.signalAt, d.deadline, d.rules)
  const remove = d.protocol > 0 ? Math.max(0, (since - maskTime) / 1.11) : 0
  const voice = d.protocol === 3 ? Math.max(0, since - voiceTime) : 0
  const final = d.phase === 'count' ? smooth(1 - d.count / 2.56) : 0
  const filled = ready ? final : !up && !surface ? 1 - smooth(depart / 1.05) : 0
  const rhythm = restPhase(d, time)
  const rest = 0.12 + (0.36 + .037*Math.sin(.54*time)) * Math.sin(rhythm + .14*Math.sin(rhythm))
  const restMouth = 0.1 + 0.11 * Math.cos(rhythm)
  const recovery = Math.sin(recoveryPhase(d.recover ? d.wallTime : since))
  const breath = surface || d.recover ? 0.28 + 0.47 * recovery : air * (rest * (1 - filled) + filled * 1.23)
  // Match the local recording. Seal the lips on /m/, round and
  // advance them on /oʊ/, then widen through the last diphthong.
  const vowel = (peak, width) => Math.exp(-(((voice - peak) / width) ** 2))
  const rounded = voice > 0 ? vowel(0.283, 0.076) - 0.59 * vowel(0.571, 0.127) : 0
  const speech = (0.57 * vowel(0.088, 0.064) + 0.52 * vowel(0.283, 0.059) +
    0.13 * vowel(0.422, 0.043) + 0.64 * vowel(0.523, 0.089) + 0.16 * vowel(0.639, 0.072)) *
    (1 - vowel(0.193, 0.029))
  const breathing = 0.25 + 0.245 * recovery
  const mouth =
    voice > 0
      ? breathing + (speech - breathing) * smooth(voice / 0.052)
      : surface || d.recover
        ? breathing
        : air * (restMouth * (1 - filled) + 0.79 * Math.sin(Math.PI * final))
  return {
    style: d.e.style,
    freefall: smooth(d.freefall || 0) * smooth((d.target - d.d - 1) / 1.25),
    cheek:
      d.fillTime == null || surface
        ? 0
        : Math.sqrt(d.mouthfill) * smooth((d.t - d.fillTime) / 0.39) * (up ? 1 - smooth(turn / 0.8) : 1),
    duck,
    // The athlete looks toward the safety swimmer before facing the line.
    glance: ready ? -0.37 * (1 - final) * smooth((Math.sin(time * 0.86 - 0.94 + .62*Math.sin(time*.43)) - 0.34) / 0.61) : 0,
    rideBlend: d.code === 'VWT' ? (up ? 1 - smooth(turn / 1.22) : 1) : 0,
    handRelease: d.protocol >= 2 ? smooth((since - handTime - 0.88) / 0.67) : 0,
    signal: d.protocol >= 2 ? smooth((since - handTime) / 0.55) : 0,
    cycle,
    power: surface
      ? (d.finalDrive ?? 0) * (1 - smooth(since / 0.88))
      : (d.armDrive ?? d.drive) * (duck ? 1 - duck.blend * (1 - duck.kick) : 1),
    flow: smooth(Math.abs(d.v) / 1.2) * (1 - air),
    time,
    up,
    breath,
    mouth,
    rounded,
    voice,
    entry: duck
      ? duck.fold * duck.blend
      : !ready && !surface && !up
        ? sin(PI * smooth(depart / (d.pool ? 1.26 : 1.82)))
        : 0,
    eq: d.pool || surface ? 0 : pinchAmount(d),
    pinchSide: d.pinchSide,
    turn: sin(PI * smooth(turn / (d.pool ? 1.11 : 1.73))),
    pose: duck ? air + (1 - duck.release - air) * duck.blend : air,
    reach: d.pool ? 0 : smooth((d.d - d.target + 1.65) / 1.65) * (up ? 1 - smooth(turn / 0.69) : 1),
    pool: d.pool,
    mask: remove < 0.86,
    remove,
  }
}
