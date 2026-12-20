// Numeric values keep the compact replay kit backwards-compatible.
export const MASK = 0, SWIM = 1, FLUID = 2, MEMBRANE = 3
export const clubGoggles = '2-29'
const optics = { '2-6': FLUID, '2-7': MEMBRANE, '2-10': MEMBRANE, [clubGoggles]: FLUID }
export const lensStyle = id => optics[id] ?? MASK
export const faceItem = g => g.s === 6 || ['2-0', '2-30', '2-31'].includes(g.id) || !!lensStyle(g.id)

export function legacySwimKit(perks) {
  // Recordings used only the stock palette before clip models were saved.
  const clipModel = perks.clip === 0xf2704f ? 2 : perks.clip ? 1 : 0
  return { ...perks, optic: SWIM, clip: perks.clip || 0x48e0e0, clipModel }
}

// A depth mask has its own nose pocket. In the pool the standard kit
// substitutes open-nose swim goggles, leaving the depth mask in the bag.
export function eyewear(mask, clip, pool) {
  const optic = lensStyle(mask.id) || (pool ? SWIM : MASK)
  return {
    optic, mask: optic === SWIM ? 0x48e0e0 : mask.color,
    clip: optic ? clip.color : null,
    clipModel: optic ? clip.model : null,
  }
}
export function facePreview(g) {
  if (g.s === 6) return { showClip: true, clip: g.color, clipModel: g.model }
  if (g.s === 2) return { showFace: true, mask: g.color, optic: lensStyle(g.id), clip: null }
  return {}
}
