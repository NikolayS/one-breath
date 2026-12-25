import * as T from 'three'

// Who stands in the surface, for the picture of it from below. Water seen
// from underneath hides everything above it, so a swimmer upright at the top
// would end in a clean cut at the neck. Give the underside the place where
// each of them goes through it, and it can show the body meeting its image.
export const waderSlots = 4
export type Wader = { x: number, z: number, width: number, colour: T.Color }

const crown = new T.Vector3(), chest = new T.Vector3()

/** Everybody but the athlete whose neck or shoulders cross the water now. */
export function waders(world): Wader[] {
  const list: Wader[] = []
  for (const one of [...world.officials?.team || [], world.safety, world.deepSafety?.diver]) {
    if (!one?.root.visible || !one.head || list.length === waderSlots) continue
    one.head.localToWorld(crown.set(0, .17, .02))
    one.root.localToWorld(chest.set(0, .36, 0))
    const level = one.suit?.uniforms.waterY.value ?? 0
    // Comes with the head through the water and goes with the chest out of it.
    const width = T.MathUtils.smoothstep(crown.y - level, .02, .16) * T.MathUtils.smoothstep(level - chest.y, -.05, .06)
    if (!width) continue
    const k = T.MathUtils.clamp((level - chest.y) / Math.max(.01, crown.y - chest.y), 0, 1)
    chest.lerp(crown, k)
    list.push({ x: chest.x, z: chest.z, width, colour: one.suit.uniforms.neoprene.value })
  }
  return list
}
