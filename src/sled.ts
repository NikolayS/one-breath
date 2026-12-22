import { Group, LatheGeometry, Vector2 } from 'three'
import { smooth } from './engine.ts'
import { batch } from './hardware.ts'
import { cyl, group, line, mesh, type Sea } from './ocean.ts'

// The stone and the two crossbar rigs share the line's coordinate
// system. Each rigid assembly is a single draw, including the fittings.
export function sledRig(parent: Group, sea: Sea, code: string) {
  const sled = group(parent)
  const steel = sea.mat(0x899ca0, .93, .15)
  const boot = sea.mat(0x111c23, .23)
  const enamel = sea.mat(0xeb5026, .38, .55)
  const section = (part: Group, mat, profile: number[][], steps = 32) =>
    mesh(part, new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), steps), mat)
  if (code === 'SKA') {
    // A broad, pale slab with a recessed rope eye. Preserve the rounded
    // side edges at the two handholds and flatten the faces inboard.
    const outline = []
    for (let i = 0; i <= 32; i++) {
      const angle = .14 + (Math.PI - .28) * i / 32
      const h = -Math.cos(angle)
      outline.push([Math.sin(angle), h * (.054 - .011 * h ** 4)])
    }
    const slab = section(sled, sea.mat(0xd3c8b4, .13, .08), outline, 64)
    slab.scale.set(.22, 1, .32)
    cyl(sled, boot, 0, 0, 0, .032, .088)
    cyl(sled, steel, 0, .047, 0, .024, .01)
    const { position, pigment } = batch(sled, sea).geometry.attributes
    // Veins follow the cut through the stone, independent of light
    // direction, camera drift and the depth of the moving rope.
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
      if (Math.hypot(x, z) < .033) continue
      const grain = 48 * x + 19 * y - 21 * z + Math.sin(27 * z + 9 * x) + .25 * Math.sin(79 * x + 24 * z)
      const value = .96 - .32 * Math.sin(grain) ** 12 - .08 * Math.cos(2.3 * grain)
      pigment.setXYZ(i, value * .91, value * .86, value * .76)
    }
    return { sled, bag: undefined }
  }

  // Rounded bumpers, a stack of dark ballast plates, a brake sleeve
  // and contrasting collars make the stationary bar visible from above.
  cyl(sled, steel, 0, 0, 0, .032, .64)
  for (const s of [-1, 1]) {
    cyl(sled, boot, 0, .3 * s, 0, .044, .05)
    cyl(sled, enamel, 0, .32 * s, 0, .046, .012)
  }
  cyl(sled, boot, 0, .032, 0, .048, .2)
  cyl(sled, steel, 0, .035, 0, .051, .122)
  cyl(sled, steel, 0, .22, 0, .018, .7).rotation.z = Math.PI / 2
  for (const s of [-1, 1]) {
    cyl(sled, boot, .22 * s, .22, 0, .021, .18).rotation.z = Math.PI / 2
    for (const [x, radius] of [[.125, .026], [.316, .021]]) {
      cyl(sled, enamel, x * s, .22, 0, radius, .013).rotation.z = Math.PI / 2
    }
    line(sled, steel, .01, [[0,.07,0],[.067*s,.13,0],[.109*s,.22,0]], 7, 8)
  }
  for (let i = 0; i < 3; i++) {
    const y = -.17 - .057 * i
    cyl(sled, boot, 0, y, 0, .123, .057)
    cyl(sled, i === 1 ? steel : enamel, 0, y, 0, .13, .043)
  }
  section(sled, boot, [[.034,-.348],[.106,-.348],[.13,-.329],[.13,-.315],[.041,-.315]])
  section(sled, enamel, [[.127,-.141],[.127,-.123],[.113,-.11],[.052,-.11],[.044,-.089]])
  batch(sled, sea)
  if (code !== 'NLT') return { sled, bag: undefined }

  // Four load straps make the connection to the sled legible. Their
  // lower ends share the inflation pivot at the top of the sleeve.
  const bag = group(sled, 0, .322, 0)
  const profile = [[.035,.39],[.145,.43],[.208,.58],[.25,.88],[.258,1.1],
    [.237,1.27],[.182,1.36],[.117,1.39],[.02,1.39]]
  section(bag, sea.mat(0xf27324, .24, .53), profile)
  for (let i = 0; i < 4; i++) {
    const a = Math.PI * (.25 + i / 2)
    const strap = [[.021,0], ...profile.slice(1,-1), [.026,1.395]]
    line(bag, boot, .012, strap.map(([r,y]) => [r*Math.cos(a), y, r*Math.sin(a)]), 26, 6)
  }
  cyl(bag, boot, 0, 1.397, 0, .071, .03)
  cyl(bag, steel, 0, 1.414, 0, .039, .013)
  batch(bag, sea)
  return { sled, bag }
}

export function liftBag(bag: Group, turn: number, depth: number) {
  // Unfurl first, then round out under tension. Use absolute game
  // time for reversible playback and vent as the swimmer lets go.
  const vent = smooth((depth - 2.45) / 1.8)
  const wide = .2 + .8 * smooth((turn - .93) / .87) * vent
  const long = .13 + .87 * smooth((turn - .62) / .96) * vent
  bag.scale.set(wide, long, wide)
}
