// Warm breath and skin fog a lens that the water keeps cold. It is only a
// look. Nothing about the dive reads it, and it fades when the mask comes off.
import * as T from 'three'
import type { Dive } from './engine.ts'
import { FLUID } from './eyewear.ts'

// What a dive and its log keep: seconds of breathing before the top, and how
// well the lens was rinsed. Older logs have neither and stay clear.
export interface Lens { waited: number, luck: number }
const mix = (a: number, b: number, k: number) => a + (b - a) * k
const clamp = (x: number) => Math.max(0, Math.min(1, x))
const ease = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x))

export function breathe(d: Dive, dt: number) {
  d.lens ??= { waited: 0, luck: Math.random() }
  d.lens.waited += dt
}

// How far the fog has come in from the rim, from 0 to 1. Each person around
// the buoy has their own seat and so their own luck.
export function mist(d: Dive, kit: { optic?: number, antifog?: number } = d.gear, seat = 0) {
  if (!d.lens || kit.optic === FLUID) return 0
  // Four in ten were rinsed well enough.
  const share = ((d.lens.luck + .382 * seat) % 1 - .4) / .6
  if (share <= 0) return 0
  const cold = clamp((27 - (d.site.temp ?? 27)) / 12), slow = kit.antifog ? 1.7 : 1
  const from = slow * mix(24, 6, cold), whole = slow * mix(150, 50, cold)
  // Holding one's breath hardly adds to it.
  const breathed = d.lens.waited + .01 * d.t
  return ease((breathed - from) / (whole - from)) * mix(.6, 1, cold) * mix(.55, 1, share) * (kit.antifog ? .4 : 1)
}

// Mark how near each vertex of a lens is to its rim, for the shader. Rows run
// from the middle outwards, like those of the sheet itself.
export function rimward(lens: T.BufferGeometry, columns: number, near: number[]) {
  const at = new Float32Array(lens.attributes.position.count)
  for (let i = 0; i < at.length; i++) at[i] = .4 * near[Math.floor(i / columns) % near.length]
  lens.setAttribute('across', new T.BufferAttribute(at, 1))
  return lens
}
