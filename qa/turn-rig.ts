import type { cameraScene } from './camera-scene.ts'
import { skin } from './skin.ts'
import type { Dive } from '../src/engine.ts'
import { type Film, inspect } from '../src/film.ts'
import { V } from '../src/ocean.ts'

// Joints in the water and drawn skin against the rope, for the two turns. The
// joints alone can look clear of a rope that passes through the glove.
export function turnRig(scene: ReturnType<typeof cameraScene>, parts: Record<string, RegExp>) {
  const { player } = scene, { suit } = player
  const { joints } = suit.mesh.geometry.attributes
  const picked = Object.fromEntries(Object.entries(parts).map(([key, names]) => {
    const list = Array.from({ length: joints.count }, (_, i) => i).filter(i => names.test(suit.list[joints.getX(i)].name))
    return [key, { list, at: new Float32Array(3 * list.length) }]
  }))
  const p = V(), c = V()
  const world = v => player.root.localToWorld(v.clone())
  const offLine = q => q.distanceTo(scene.diveLine.sample(-q.y, c))
  function* skinOf(part: string) {
    const { list, at } = picked[part]
    skin(suit, list, at)
    for (let i = 0; i < at.length; i += 3)
      yield p.fromArray(at, i).applyMatrix4(player.root.matrixWorld).sub(scene.lineGroup.position)
  }
  // Draw one moment of a dive and read the joints.
  function draw(d: Dive, time: number) {
    scene.dive = d
    scene.time = time
    scene.render(0)
    player.root.updateMatrixWorld(true)
    const [tag, hold] = player.arms, [near, far] = player.legs
    const pelvis = world(near.a).lerp(world(far.a), .5), chest = world(tag.a).lerp(world(hold.a), .5)
    const elbows = [world(tag.b), world(hold.b)], wrists = [world(tag.c), world(hold.c)], ankles = [world(near.c), world(far.c)]
    return { pelvis, chest, elbows, wrists, ankles, feet: ankles[0].clone().lerp(ankles[1], .5), trunk: chest.clone().sub(pelvis).normalize(),
      joints: [pelvis, chest, ...elbows, ...wrists, ...ankles],
      tips: [tag, hold].flatMap(arm => arm.fingers.map(digit => world(digit.at(-1).to))) }
  }
  // The hardest any joint is thrown from frame to frame, in m/s². A limb that
  // skips from one pose to the next can pass every other check.
  function shock(hz: number) {
    let a, b
    return (c: ReturnType<typeof draw>['joints']) => {
      const most = a ? Math.max(...c.map((q, i) => q.clone().addScaledVector(b[i], -2).add(a[i]).length() * hz * hz)) : 0
      ;[a, b] = [b, c]
      return most
    }
  }
  return {
    skinOf, draw, shock,
    // Distance of the nearest skin, or of one joint, to the centre of the rope.
    gap(part: string) {
      let least = Infinity
      for (const q of skinOf(part)) least = Math.min(least, offLine(q))
      return least
    },
    fromLine: (joint: ReturnType<typeof V>) => offLine(world(joint).sub(scene.lineGroup.position)),
    // Play a live turn on, then scrub its recording backward. The furthest any
    // joint lands from where the player saw it, and when.
    replay(d: Dive, copy: Dive, film: Film, hz = 90) {
      const seen = []
      for (let i = 1; i <= 1.8 * hz; i++) {
        d.tick(1 / hz, true)
        film.take(d, d.cycle)
        if (i % 12 === 0) seen.push({ t: d.t, ...draw(d, d.t) })
      }
      let off = 0, when = 0
      for (const { t, pelvis, wrists, ankles } of seen.reverse()) {
        inspect(copy, film.frames, t)
        const again = draw(copy, t)
        const error = Math.max(again.pelvis.distanceTo(pelvis),
          ...[0, 1].flatMap(k => [again.wrists[k].distanceTo(wrists[k]), again.ankles[k].distanceTo(ankles[k])]))
        if (error > off) [off, when] = [error, t - d.turnAt]
      }
      return { off, when }
    },
  }
}
