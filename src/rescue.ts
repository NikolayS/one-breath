import { smooth, type Dive } from './engine.ts'
import { block, blockRun } from './speed-apnea.ts'
import type { Object3D } from 'three'

// What happens after a blackout, for the picture only. The attempt is over
// and stays as it was recorded; the scene plays on with a copy of the diver,
// who drifts for a moment until the safety diver has a hold and swims up.
const length = 6.4, reach = 1.9
export class Rescue {
  age = 0
  readonly view: Dive & { exitBlend?: number }
  readonly onBlock: boolean
  private readonly landing: boolean
  constructor(dive: Dive) {
    const up = !dive.pool && dive.failurePhase !== 'up'
    this.onBlock = dive.blockStart && dive.t < block.release
    this.landing = dive.blockStart && dive.t < block.kick
    this.view = Object.assign(Object.create(dive), {
      phase: dive.pool ? dive.sta ? 'static' : 'swim' : 'up',
      drive: 0, load: 0, kick: 0, v: 0, drift: undefined,
      // On the way down the diver first comes round, head up.
      ...(up ? { turnAt: dive.t, turnDepth: dive.d } : {}),
    })
  }
  get done() { return this.age >= (this.onBlock ? reach : length) }
  // How far the safety diver has come: 1 is a firm hold.
  get near() { return smooth(this.age / reach) }
  step(dt: number) {
    const { view } = this, last = view.d
    this.age += dt
    // No launch after a stop on the platform. In the air the body
    // still has momentum. Keep the entry on its arc, then coast to a
    // stop without ever starting a kick or adding to the result.
    if (this.onBlock) return
    view.t += dt
    if (this.landing) {
      const start = blockRun(view.t)
      const coast = block.level - block.kick
      const t = Math.max(0, Math.min(coast, view.t - block.kick))
      view.d = start.d + start.v * t * (1 - .5 * t / coast)
    }
    const lift = smooth((this.age - reach + .3) / 1.5)
    const since = this.landing ? Math.min(this.age - .5, view.t - block.level) : this.age - .5
    if (view.pool) view.exitBlend = Math.max(view.exitBlend || 0, smooth(since / 2.2))
    // Face up, close under the light. Nobody is hurried.
    else if (last > .95) view.d = Math.max(.95, last - dt * .92 * lift * smooth((last - .7) / 1.4))
    view.v = dt > 0 ? (view.d - last) / dt : 0
  }
  // Limp arms and a head that has sunk a little.
  settle(pose: { power?: number, tuckHead?: number, kick?: number, effort?: number, freefall?: number }) {
    pose.power = pose.kick = pose.effort = 0
    if (!this.view.pool) pose.freefall = Math.max(pose.freefall || 0, smooth(this.age / 1.8))
    pose.tuckHead = (pose.tuckHead || 0) + .34 * smooth(this.age / 1.4)
  }
  // In the sea behind the diver, a little lower, both hands under the
  // shoulders. In a pool beside them, face to face at the surface.
  place(helper: Object3D, diver: Object3D) {
    if (this.landing && this.view.t < block.level) {
      helper.visible = false
      return
    }
    const away = 1 - this.near, { pool } = this.view
    if (pool) helper.position.set(.47 + 1.4 * away, .02, .10 + .4 * away)
    else helper.position.set(.02 - 1.7 * away, -.62 - 1.1 * away, -.30 - .9 * away)
    helper.position.applyQuaternion(diver.quaternion).add(diver.position)
    helper.quaternion.copy(diver.quaternion)
    if (pool) helper.rotateY(-1.3)
    helper.visible = true
  }
}
