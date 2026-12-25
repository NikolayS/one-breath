// Panulirus interruptus at the mouth of its shelter. Metres, facing +Z.
// Spiny carapace with two horns over the eyes, no claws, thick spined
// antennal bases, six shingled tail plates and a fan with soft ribbed ends.
// The groove across each tail plate breaks at the midline, which is what
// gives the species its name.
// https://www.aquariumofpacific.org/reportcard/info/california_spiny_lobster
import * as T from 'three'
import { common, limestone, V, randGen } from './ocean.ts'
import { ease, lerp, curve, growth, rough, round, sculpt, steps, reefRock, type Four, type Pt } from './reef-sculpt.ts'
import { Cast, casters, creviceLight, heightMap, pack, place, reefSun, remember, shadowMap, slopes, spots, surfaceUnder, upTo } from './crevice-light.ts'

const { sin, cos, PI, exp, abs, sign, max, min, hypot, pow, sqrt } = Math

export const enum Lobster {
  Rock, Carapace, Tergite, Leg, Eye, Spine, Flagellum, Antennule, Peduncle, Fan, Under
}
const enum Rig { Still, Antenna, Antennule, Leg, Mouth, Tail }

// The part of the ledge that receives the detailed contact shadow.
export const lobsterGround = [-.25, -.27, .5, .5]

function profile(at: number, keys: number[], values: number[]) {
  let i = 1
  while (i < keys.length-1 && at > keys[i]) i++
  return lerp(values[i-1], values[i], ease((at-keys[i-1])/(keys[i]-keys[i-1]))*.45+.55*max(0, min(1, (at-keys[i-1])/(keys[i]-keys[i-1]))))
}

// Carapace outline from the horns to the rear margin.
const along = [0, .12, .3, .45, .6, .8, .93, 1]
const wide = [.0205, .0262, .0318, .0338, .0376, .0386, .0358, .034]
const crown = [.072, .0795, .0872, .0888, .0898, .0888, .0848, .083]
const keel = [.038, .031, .026, .024, .023, .024, .028, .032]
function carapace(u: number, a: number): Pt {
  const s = sin(a), c = cos(a), w = profile(u, along, wide)
  const top = profile(u, along, crown), low = profile(u, along, keel), mid = low+.43*(top-low)
  // The neck groove runs forward and down each side to the antennae.
  const neck = u-.475+.21*s*s, upper = ease((c+.35)/.5)
  const groove = .0027*exp(-((neck/.026)**2))*upper-.0012*exp(-(((neck-.06)/.04)**2))*upper
    +.0019*exp(-(((u-.935)/.013)**2))*upper
  // Paired swellings over the stomach and gills, with a hollow between.
  const flute = .0011*cos(3*a)*exp(-(((u-.7)/.2)**2))*max(0, c)+.0012*cos(5*a)*exp(-(((u-.26)/.13)**2))*max(0, c)
  const inset = 1-(groove-flute)/w
  const x = w*sign(s)*pow(abs(s), .88)*(c < 0 ? 1-.42*c*c : 1)*inset
  const y = mid+(c > 0 ? (top-mid)*pow(c, .94)*inset : -(mid-low)*pow(-c, .72))
  return [x, y, .113-.123*u]
}

function ledge(x: number, z: number) {
  const r = x*x+z*z
  // Long broken ribs cross the shelf. They stay low under the animal.
  const rib = 1-abs(rough(x*4.6+z*2.7+9, 2, z*5.4-x*2.1)), far = ease((sqrt(r)-.09)/.22)
  return .004-.17*r+(.008+.034*far)*(rib*rib-.55)+.0085*rough(x*9+3, 1, z*9)+.0058*rough(x*19, 4, z*19+2)+.0026*rough(x*41, 7, z*41)
}

export function lobsterDen(world, stone: T.IUniform, x: number, y: number, z: number, bearing: number) {
  const small = world.low, rng = randGen(3185), lod = (full: number, low: number) => small ? low : full
  const { grid, limb, thorn, bead, boulder, finish, count: made, body: shape, faces } = sculpt(small)
  // Shelter. A broken shelf, two leaning blocks and a slab across them.
  // Boulders are cut by random planes and then weathered.
  grid(Lobster.Rock, steps(lod(17, 9)), round(lod(42, 24)), true, (u, a) => {
    const f = min(1, u/.72), fall = max(0, (u-.72)/.28)
    const edge = .47*(1+.13*sin(2*a+.7)+.09*sin(3*a+2.2)+.06*sin(7*a+1)+.035*sin(12*a))
    const r = edge*(f**.86+.3*fall**1.4), X = 1.04*r*cos(a), Z = 1.1*r*sin(a)
    // Undercut lip, then a buried skirt that meets the sloping reef.
    return [X, ledge(X, Z)-1.05*fall**1.7-.024*f**9, Z]
  }, () => 1, () => [0, 0, 0, 0], (_u, _a, p) => growth(p))
  const shelf = made(), under = surfaceUnder(shape(), faces())
  const ground = (X: number, Z: number) => max(-.2, under(X, Z))
  boulder([-.285, .03, -.27], [.155, .165, .17], .5, .1, 11, lod(11, 6), lod(20, 11))
  boulder([.29, .03, -.35], [.19, .165, .15], -.4, -.08, 29, lod(11, 6), lod(20, 11))
  boulder([.02, .035, -.46], [.29, .15, .1], .1, 0, 5, lod(8, 5), lod(16, 9))
  boulder([-.02, .205, -.4], [.43, .125, .2], -.16, .16, 47, lod(13, 7), lod(26, 14))
  boulder([-.262, -.02, -.02], [.095, .075, .125], .3, .1, 71, lod(9, 5), lod(17, 9))
  const animal = made()

  // Carapace, closed in front by the plate between the antennae.
  grid(Lobster.Carapace, small ? [-.06, 0, .12, .25, .35, .42, .47, .53, .66, .82, .92, .95, 1]
    : [-.06, -.02, 0, .05, .11, .17, .22, .27, .31, .35, .39, .43, .46, .49, .52, .57, .65, .73, .81, .88, .915, .935, .955, 1],
    round(lod(34, 18)), true, (u, a) => {
      const p = carapace(max(0, u), a)
      if (u < 0) { const s = 1+u/.06*.96; return [p[0]*s, .056+(p[1]-.056)*s, .113-.05*u] }
      return p
    }, (_, a) => cos(a), undefined, (u, a) => [(a > PI ? a-2*PI : a)*.034, .123*u])

  // Forward leaning spines in rows that spread behind the horns. Each has
  // its own size. The longest line the neck and the edges of the back.
  const row = (a: number, from: number, to: number, n: number, size: number) => {
    for (let i = 0; i < n; i++) for (const side of [-1, 1]) {
      const jitter = rng(), u = lerp(from, to, (i+.24*jitter)/max(1, n-1)), at = side*(a+.09*(rng()-.5))
      if (small && (i%2 || size < .7)) continue
      const p = carapace(u, at), q = carapace(u, at+.05), h = carapace(u+.012, at)
      const n1 = V(q[0]-p[0], q[1]-p[1], q[2]-p[2]).cross(V(h[0]-p[0], h[1]-p[1], h[2]-p[2])).normalize()
      const tall = size*(.0042+.0022*rng())*(1-.35*u)
      thorn(Lobster.Spine, p, [n1.x, n1.y+.12, n1.z+1.05], tall*1.25, tall*.36)
    }
  }
  row(.2, .13, .4, 4, 1.05)
  row(.24, .55, .87, 5, .85)
  row(.52, .09, .3, 4, 1.15)
  row(.62, .5, .88, 6, .95)
  row(.95, .13, .87, 9, .92)
  row(1.27, .1, .9, 9, .8)
  row(1.58, .2, .88, 8, .66)
  row(.4, .5, .85, 6, .55)

  // The tail swings slightly to one side as it follows the body out.
  const swing = (p: Pt): Pt => p[2] < 0 ? [p[0]+.95*p[2]*p[2], p[1], p[2]] : p
  const tail = (z: number): Four => [1, Rig.Tail, max(0, -z)/.2, 0]
  // Tail rings. Each overlaps the next and ends in a hooked side plate.
  for (let i = 0; i < 6; i++) {
    const g = i/5, w = lerp(.0338, .0242, g**1.25), h = lerp(.0475, .029, g**1.1), z0 = -.0035-.0222*i
    const base = lerp(.0358, .0235, g**.9), length = i === 5 ? .0285 : .0275
    const wing = small ? [.72, .86, 1] : [.72, .775, .83, .9, 1], ridge = lod(10, 5)
    const plate = [...wing.map(f => -f).reverse(), ...steps(ridge).slice(1, -1).map(f => 1.44*f-.72), ...wing]
    grid(Lobster.Tergite, small ? [0, .22, .86, 1] : [0, .16, .34, .42, .5, .84, .95, 1], plate, false, (f, b) => {
      const s = abs(b), arch = min(1, s/.72), q = max(0, (s-.72)/.28), a = arch*1.67
      const cut = ease((s-.1)/.07)*(1-ease((s-.68)/.1))
      const r = (.9+.1*ease(f/.24)-.042*cut*exp(-(((f-.42)/.055)**2))+.022*exp(-(((f-.86)/.1)**2))-.02*f**14)
      const X = w*r*sin(a)*(1+.09*sin(2.4*q)), Y = base+h*r*cos(a)-(.0215-.0085*g)*q
      return swing([sign(b)*X, Y-.0035*f*(.4+g), z0-length*lerp(f, .93, q**1.15)-.0085*q*q])
    }, (_, b) => b, f => tail(z0-length*f), (f, b) => [b*.052, i*.03+f*length])
  }
  // The last ring closes over the root of the fan.
  bead(Lobster.Under, swing([0, .0315, -.1375]), [.0185, .0125, .006], tail(-.139), lod(5, 3), lod(10, 6))
  // Pale soft belly between the plates, with the swimmerets folded on it.
  grid(Lobster.Under, steps(lod(6, 3)), round(lod(8, 5)), true, (f, a) => {
    const w = lerp(.03, .018, f), z = .004-.142*f
    return swing([w*sin(a), lerp(.037, .025, f)+lerp(.013, .0085, f)*cos(a), z])
  }, () => 0, f => tail(.004-.142*f))
  if (!small) for (let i = 1; i < 5; i++) for (const side of [-1, 1]) {
    const z = -.012-.0222*i, Y = lerp(.026, .018, i/5)
    grid(Lobster.Under, [0, .5, 1], [-1, 1], false, (f, c) =>
      swing([side*(.013+.008*f), Y-.009*f, z-.013*f+c*.0045*(1-.7*f*f)]), () => 1, () => tail(z))
  }

  // Tail fan. Hard spiny roots, then flexible ribs that settle on the rock.
  const fan = (side: number, yaw: number, length: number, width: number, root: Pt, lift: number) => {
    grid(Lobster.Fan, steps(lod(7, 4)), steps(lod(6, 4)).map(f => 2*f-1), false, (f, c) => {
      const open = width*(.4+.6*ease(f/.6))*sqrt(1-.62*max(0, (f-.62)/.38)**2.4)
      const reach = length*f*(1-.11*c*c*f), l = c*open
      const p = swing([root[0]+l*cos(yaw)*1+reach*sin(yaw)*side, 0, root[2]-reach*cos(yaw)+l*sin(yaw)*side])
      const floor = ground(p[0], p[2])+.0025+lift, rise = root[1]+lift-.1*l*l/width
      p[1] = max(floor, lerp(rise, floor+.0025*sin(c*4.2+yaw)*f, ease(f*1.12)))
      return p
    }, (_, c) => c, f => tail(root[2]-length*f), (f, c) => [c*width, f*length])
  }
  const stem = swing([0, 0, -.139])[0]
  for (const side of [-1, 1]) {
    fan(side, .86, .054, .0165, [stem*.6+side*.013, .026, -.136], 0)
    fan(side, .4, .058, .0155, [stem*.6+side*.0075, .0285, -.139], .0016)
    limb(Lobster.Tergite, [[stem*.6+side*.008, .03, -.128], [stem*.6+side*.015, .028, -.138], [stem*.6+side*.021, .024, -.147]],
      [.006, .0066, .003], lod(7, 5), 1.1, () => tail(-.138), f => .3+.5*f)
  }
  fan(1, 0, .057, .0145, [stem*.55, .034, -.135], .0034)

  for (const side of [-1, 1]) {
    // Five walking legs, none with a claw. Merus up to the knee, a short
    // wrist, then a long shin down to a hooked toe that bites the stone.
    const feet = side > 0 ? [[.064, .158], [.106, .131], [.129, .064], [.118, -.014], [.086, -.07]]
      : [[.077, .147], [.099, .136], [.131, .049], [.122, -.004], [.079, -.06]]
    feet.forEach(([fx, fz], i) => {
      const X = side*fx, from: Pt = [side*.0225, .0305, .086-.0172*i], knee = [.058, .0645, .067, .064, .055][i]+.003*side*cos(i*2)
      const toe = ground(X, fz)
      const thick = [1.17, 1.06, 1, .94, .84][i]
      const at = (f: number, h: number): Pt => [lerp(from[0], X, f), h, lerp(from[2], fz, f)]
      const points = small
        ? [from, at(.17, .038), at(.52, knee), at(.61, knee-.002), at(.69, knee-.012), at(.915, toe+.0165), at(.975, toe+.007), at(1, toe-.0012)]
        : [from, at(.12, .0335), at(.17, .0385), at(.32, lerp(.0385, knee, .56)), at(.505, knee-.0022), at(.54, knee+.0005), at(.575, knee+.0005),
          at(.635, knee-.0052), at(.66, knee-.0085), at(.7, knee-.0145), at(.9, toe+.0195), at(.925, toe+.0145), at(.945, toe+.0115), at(.985, toe+.0045), at(1, toe-.0012)]
      const radii = (small ? [.0066, .0052, .0052, .0047, .0039, .0028, .002, .0001]
        : [.0066, .0058, .0041, .0052, .0056, .0035, .005, .0043, .003, .0039, .0029, .0019, .0024, .0015, .0001]).map(r => r*thick)
      limb(Lobster.Leg, points, radii, lod(7, 5), .82, f => {
        const free = ease((f-.02)/.98)
        return [1-free, Rig.Leg, free, side*(i+1)]
      })
      if (!small) {
        const [kx, ky, kz] = at(.51, knee+.004)
        thorn(Lobster.Spine, [kx, ky-.001, kz], [side*.8, .5, .2], .0062, .0017, [.6, Rig.Leg, .4, side*(i+1)])
      }
    })

    // Horns curve forward over the eyes, flattened from side to side.
    limb(Lobster.Spine, small ? [[.0125*side, .073, .098], [.0165*side, .0845, .118], [.0195*side, .096, .1345]]
      : curve([[.0118*side, .073, .094], [.0145*side, .0805, .111], [.0172*side, .0862, .1255], [.0186*side, .0945, .1385]], 5),
      small ? [.0068, .0046, .0002] : [.0068, .006, .0048, .0034, .0019, .0002], lod(7, 4), .66)
    // Eyes stand out sideways on short stalks, dark right around.
    limb(Lobster.Under, [[.011*side, .067, .1005], [.0205*side, .0705, .1085]], [.0042, .0038], lod(6, 4))
    bead(Lobster.Eye, [side*.0238, .0716, .1105], [.0047, .005, .0058])
    for (const [h, l, s] of [[.0615, .114, .0062], [.052, .1165, .0048]])
      thorn(Lobster.Spine, [side*.0085, h, l], [side*.25, .25, 1], s, .0017)

    // Antennal base in three stout, thorny segments.
    const joints: Pt[] = [[.0145*side, .05, .099], [.0255*side, .0525, .1255], [.0355*side, .0595, .1475], [.0425*side, .0685, .1675]]
    const steer = (p: number): Four => [1, Rig.Antenna, p, side]
    const sizes = [.0138, .0122, .0098]
    for (let i = 0; i < 3; i++) {
      const a = V(...joints[i]), d = V(...joints[i+1]).sub(a), r = sizes[i], turn = i === 2 ? steer(.008) : steer(0)
      const ends = small ? [0, .55, 1] : [-.02, .1, .5, .86, 1]
      const fat = small ? [.94, 1.05, .82] : [.8, .98, 1.05, 1, .74]
      limb(Lobster.Peduncle, ends.map(f => a.clone().addScaledVector(d, f).toArray() as Pt), fat.map(f => f*r), lod(11, 7), .95, () => turn)
      for (let k = 0; k < lod(7, 3); k++) {
        const f = .3+.6*((k*.618)%1), up = -.35+k*(lod(.42, .8)), o = a.clone().addScaledVector(d, f)
        const out = V(cos(up)*side*(k%3 === 2 ? -1 : 1), sin(up)+.25, 0).normalize()
        const at = o.addScaledVector(out, r*.94)
        thorn(Lobster.Spine, at.toArray() as Pt, [out.x+.4*side, out.y, 1.0], (.0036+.0036*rng())*(1.2-.12*i), .00135, turn)
      }
    }
    // The flagellum is longer than the body, stiff and evenly tapered.
    const whip = curve(side > 0
      ? [[.0415, .067, .165], [.078, .092, .215], [.156, .13, .318], [.285, .166, .478]]
      : [[-.0415, .067, .165], [-.07, .1, .22], [-.118, .165, .33], [-.158, .266, .497]], lod(21, 12))
    limb(Lobster.Flagellum, whip, whip.map((_, i) => .0002+.0049*(1-i/(whip.length-1))**.82), lod(9, 4), 1, f => steer(f*.42))

    // Antennules: a jointed stalk, then two fine branches that flick.
    limb(Lobster.Antennule, [[.0062*side, .058, .112], [.0075*side, .0625, .135], [.0098*side, .0675, .158]], [.0024, .002, .0017], lod(5, 3), 1,
      f => [1, Rig.Antennule, .25*f, side])
    for (const twig of [0, 1]) {
      const reach = curve([[.0098*side, .0675, .157], [side*(.0125+.006*twig), .076+.004*twig, .185], [side*(.018+.021*twig), .078+.017*twig, .236]], lod(7, 4))
      limb(Lobster.Antennule, reach, reach.map((_, i) => .0014*(1-.88*i/(reach.length-1))*(twig ? 1 : .78)), lod(4, 3), 1,
        f => [1, Rig.Antennule, .25+.75*f, side*(1+twig)])
    }
    // Mouthparts work under the head like a folded pair of short legs.
    limb(Lobster.Leg, curve([[.013*side, .03, .088], [.0165*side, .029, .107], [.0145*side, .0235, .123], [.0068*side, .0215, .1175], [.0045*side, .028, .109]], lod(8, 4)),
      small ? [.0045, .0043, .0036, .0028, .001] : [.0046, .0047, .0045, .0043, .0039, .0034, .003, .0023, .0008], lod(6, 4), 1,
      f => [1, Rig.Mouth, f, side])
  }

  const { geo: g, at, normal: n, index, part } = finish()
  // Sun direction in the frame of the den, then light at every vertex and a
  // finer map of the ledge between the feet.
  const { glow, map } = remember('den', [bearing, small].join(), at, index, () => {
    const sun = reefSun.clone().applyAxisAngle(V(0, 1, 0), -bearing)
    const light = creviceLight(at, casters(index, i => {
      const kind = part[3*i]
      return kind === Lobster.Flagellum || kind === Lobster.Antennule ? Cast.None : kind === Lobster.Spine ? Cast.Fine
        : kind === Lobster.Tergite || kind === Lobster.Fan || kind === Lobster.Under ? Cast.Open : Cast.Closed
    }), { center: V(0, .05, -.06), radius: .36, sun })
    const count = made()
    const rock = spots(animal, .008), body = spots(count-animal, .0048)
    for (let i = 0, k = 0; i < count; i++, k += 3)
      place(i < animal ? rock : body, i < animal ? i : i-animal, at[k], at[k+1], at[k+2], n[k], n[k+1], n[k+2])
    // Skylight is soft, so it takes one point for every four texels. Its slope
    // comes from the finer function that the drawn rock was cut from.
    const size = lod(144, 88), half = size/2, [x0, z0, width, depth] = lobsterGround, floor = upTo(shelf, index)
    const low = heightMap(at, floor, half, lobsterGround, -.2), high = heightMap(at, floor, size, lobsterGround, -.2)
    const soft = spots(half*half, .0032), sharp = spots(size*size, .0032)
    slopes(half, lobsterGround, ledge, (k, X, Z, ...normal) => place(soft, k, X, low[k], Z, ...normal))
    for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k++)
      place(sharp, k, x0+width*(i+.5)/size, high[k], z0+depth*(j+.5)/size, 0, 1, 0)
    light.sky(lod(13, 10), lod(112, 80), rock, body, soft)
    light.sun(lod(192, 128), rock, body, sharp)
    const glow = new Float32Array(2*count)
    for (let i = 0; i < count; i++) {
      const list = i < animal ? rock : body, k = i < animal ? i : i-animal
      glow[2*i] = list.sky[k]
      glow[2*i+1] = list.sun[k]
    }
    return { glow, map: pack(size, [soft.sky, sharp.sun]) }
  })
  g.setAttribute('glow', new T.BufferAttribute(glow, 2))

  const den = new T.Mesh(g, new T.ShaderMaterial({
    uniforms: { ...world.sea.u, stone: stone ?? { value: null }, shade: { value: shadowMap(map) }, sunward: { value: reefSun } },
    side: T.DoubleSide, vertexShader: pose, fragmentShader: common+limestone+reefRock+paint
  }))
  den.name = 'California spiny lobster'
  den.position.set(x, y, z)
  den.rotation.y = bearing
  den.userData.sceneryMargin = .12
  world.scene.add(den)
}

const pose = `
  uniform float t;
  attribute vec3 part;
  attribute vec4 rig;
  attribute vec2 skin, glow;
  varying vec3 P,N,q,kind,side; varying vec2 cloth,lit;
  // A short, soft event once per period. Zero for the rest of the time.
  float bout(float clock,float share){
    float f=fract(clock)/share;
    return f<1. ? pow(sin(3.14159*f),2.) : 0.;
  }
  void main(){
    q=position; side=normal; kind=part; cloth=skin; lit=glow;
    vec3 p=position;
    float s=sign(rig.w), a=rig.z;
    // The trunk shifts its weight over planted feet.
    float lean=sin(t*.43)+.42*sin(t*.97+1.3);
    p+=rig.x*vec3(.0021*sin(t*.31+.6)+.012*p.z*lean*.35, .0011*sin(t*1.25)+.0009*lean, .0026*lean);
    if(rig.y>4.5){
      p.y+=a*a*(.0028*sin(t*.83)+.0012*sin(t*1.25+.8));
      p.x+=a*a*.0045*sin(t*.37+2.);
    }else if(rig.y>3.5){
      p.x+=a*.0024*sin(t*5.1+s*1.4)*(.35+.65*bout(t*.13,.6));
      p.y+=a*.0016*cos(t*5.1+s*1.4);
    }else if(rig.y>2.5){
      // Now and then one leg tests the rock and settles in the same hold.
      // The first pair does it most often, out in front of the mouth.
      float leg=abs(rig.w), first=step(leg,1.5);
      float probe=bout(t*mix(.041,.093,first)+leg*.29+s*.17,mix(.045,.21,first));
      float tap=probe*(.7+.3*first*sin(t*7.));
      p+=a*tap*vec3(-.004*s,.0105+.006*first,.009*(leg<3.5?1.:-1.));
    }else if(rig.y>1.5){
      // Antennules sample the water with quick downward flicks.
      float flick=bout(t*(1.1+.13*s)+.2*rig.w,.24)*(.4+.6*step(.45,fract(t*.17+.3*s)));
      p.y-=a*a*(.013*flick-.003*sin(t*1.7+rig.w));
      p.x+=a*a*s*(.0045*sin(t*1.3+rig.w)+.004*flick);
    }else if(rig.y>.5){
      // Both feelers sweep from the base. The tips trail and stay soft.
      float clock=t*(.47+.06*s)+s*1.7-2.1*a;
      float yaw=.13*sin(clock)+.055*sin(clock*2.63+.8)+.035*sin(t*2.2-6.*a+s);
      float rise=.075*sin(clock*1.37+1.1*s)+.035*sin(clock*3.1);
      p+=a*yaw*vec3(.88,0.,-.42*s);
      p.y+=a*rise+a*a*.13*sin(clock*1.9+s);
    }
    P=(modelMatrix*vec4(p,1.)).xyz;
    N=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`

const paint = `
  uniform sampler2D shade;
  varying vec3 N,q,kind,side; varying vec2 cloth,lit;
  void main(){
    vec3 look=cameraPosition-P;
    float range=length(look);
    vec3 eye=look/range,n=normalize(N);
    if(!gl_FrontFacing)n=-n;
    if(dot(n,eye)<-.2)n=-n;
    float k=kind.x,f=kind.y,c=kind.z;
    vec2 seen=lit;
    vec3 col; float gloss=.05,power=28.,through=0.;
    if(k<.5){
      col=reefRock(q,normalize(side),cloth,lit.x,n);
      vec2 at=(q.xz-vec2(-.25,-.27))/vec2(.5,.5);
      vec2 rim=smoothstep(vec2(0.),vec2(.09),at)*smoothstep(vec2(0.),vec2(.09),1.-at);
      seen=mix(seen,texture2D(shade,at).rg,rim.x*rim.y*c*step(-.1,q.y));
      gloss=.02;
    }else if(k>3.5 && k<4.5){
      col=vec3(.022,.015,.015)+vec3(.13,.075,.04)*pow(1.-max(0.,dot(n,eye)),2.4);
      gloss=.95;power=90.;
    }else{
      float detail=1.-smoothstep(.0004,.0021,length(fwidth(cloth)));
      // Wear and growth follow the whole animal, not its separate plates,
      // and never match from side to side.
      float wear=noise(q.xz*vec2(33.,27.)+q.y*vec2(19.,-23.)+2.),stain=noise(q.zx*vec2(61.,74.)+q.y*51.+8.);
      float fine=detail>.02 ? noise(cloth*1500.) : .5,mid=noise(cloth*430.+7.),broad=noise(cloth*95.+.8*mid);
      vec3 brick=vec3(.6,.135,.054),maroon=vec3(.215,.042,.034),olive=vec3(.36,.225,.1),amber=vec3(.93,.47,.16);
      col=mix(maroon,brick,.25+.75*smoothstep(.2,.75,broad));
      float bump=.00022*mid+.00012*fine;
      if(k<1.5){
        // Small blunt tubercles lean forward out of a felt of short hairs.
        // They crowd and shrink towards the flanks and fade on the face.
        vec2 p=cloth*vec2(215.,200.)*(1.12-.2*c)+.8*wear;
        p.x+=.5*mod(floor(p.y),2.);
        vec2 id=floor(p),d=fract(p)-.5-.5*(vec2(hash(id),hash(id+9.))-.5);
        float dice=hash(id+4.),knob=length(d*vec2(1.,.8)),size=.09+.27*dice*sqrt(dice);
        float raised=(1.-smoothstep(size*.3,size+.1,knob))*smoothstep(-.004,.035,f);
        // Olive brown over the stomach and heart, brighter brick on the
        // cheeks, with dull worn areas between them.
        float back=smoothstep(.15,.95,c);
        col=mix(col*1.08,mix(vec3(.17,.062,.036),olive*.72,.75*stain),back*smoothstep(.34,.74,.6*wear+.4*broad)*.74);
        col=mix(col,vec3(.42,.21,.13),.5*smoothstep(.55,.78,stain)*(1.-back));
        col=mix(col,brick*1.25,.5*(1.-smoothstep(.0,.2,f)));
        col=mix(col,maroon*1.1,.5*smoothstep(.42,.62,noise(cloth*38.+2.))*smoothstep(-.3,.3,c));
        col*=1.-.5*detail*smoothstep(size+.24,size+.02,knob)*(1.-raised);
        col=mix(col,mix(col*1.7,mix(brick*1.3,amber,.75*hash(id+2.)),.25+.6*dice),raised*(.22+.4*detail));
        // A few old spots of pink crust and pale worm tubes on the shell.
        float crusty=smoothstep(.76,.9,noise(cloth*118.+31.)+.3*(mid-.5))*smoothstep(-.1,.3,c)*smoothstep(.08,.2,f);
        col=mix(col,mix(vec3(.27,.15,.14),vec3(.5,.31,.28),mid),crusty*.6);
        bump+=.0005*crusty;
        float neck=abs(f-.475+.21*(1.-c*c));
        col*=1.-.55*(1.-smoothstep(.0,.03,neck))*smoothstep(-.4,.0,c);
        col*=1.-.4*(1.-smoothstep(.0,.014,abs(f-.935)));
        col=mix(col,amber*.8,smoothstep(.965,.99,f)*.6);
        // Two pale streaks low on the flank, and a buff underside.
        col=mix(col,vec3(.74,.45,.25),smoothstep(-.12,-.62,c)*.75);
        bump+=.0011*raised*(.45+.9*dice);
        gloss=.13;power=22.;
      }else if(k<2.5){
        float b=abs(c),arch=1.-smoothstep(.66,.76,b);
        col=mix(maroon*.95,brick*.74,.12+.68*broad);
        // The back of the tail is nearly brown, no two rings alike.
        float ring=hash(vec2(floor(cloth.y/.03+.02),3.));
        col=mix(col,mix(vec3(.15,.05,.032),olive*.62,stain),(.3+.45*ring)*smoothstep(.62,.05,b)*smoothstep(.2,.62,wear+.3*(mid-.5)));
        col*=.86+.3*ring;
        col=mix(col,vec3(.47,.25,.16),.4*smoothstep(.62,.8,stain)*arch);
        float cut=smoothstep(.1,.17,b)*(1.-smoothstep(.64,.74,b));
        col=mix(col,maroon*.62,.5*(1.-smoothstep(.0,.16,b))*(1.-smoothstep(.7,.85,f)));
        // A paler, blurred patch sits on each shoulder of the ring.
        col=mix(col,vec3(.72,.33,.14),.5*(1.-smoothstep(.02,.13,length(vec2(b-.47,.35*(f-.66)))))*(.5+.5*mid));
        col*=1.-.62*cut*(1.-smoothstep(.0,.055,abs(f-.42)));
        col*=.55+.45*smoothstep(.0,.25,f);
        // Fine pale dots, a warm rear margin and amber side points.
        vec2 p=cloth*320.,id=floor(p);
        col=mix(col,vec3(.8,.5,.26),.55*detail*step(.8,hash(id))*(1.-smoothstep(.12,.24,length(fract(p)-.5))));
        col=mix(col,vec3(.66,.27,.085),smoothstep(.86,.93,f)*arch*.8);
        col=mix(col,amber*.86,(1.-arch)*smoothstep(.74,.98,b)*.75);
        col=mix(col,amber,(1.-smoothstep(.02,.05,abs(b-.735)))*smoothstep(.3,.42,f)*(1.-smoothstep(.6,.74,f))*.7);
        gloss=.24;power=34.;
      }else if(k<3.5){
        // Warm lines run the length of each darker segment.
        float line=smoothstep(.5,.86,c+.35*(mid-.5))+.5*smoothstep(.75,.95,-c);
        line*=.55+.6*smoothstep(.2,.7,stain);
        col*=.72+.5*wear;
        col=mix(col*.95,vec3(.77,.36,.115),line*.72);
        // Pale skin shows at the knee and wrist.
        col=mix(col,vec3(.79,.47,.23),.6*((1.-smoothstep(.0,.016,abs(f-.515)))+(1.-smoothstep(.0,.014,abs(f-.655)))+(1.-smoothstep(.0,.013,abs(f-.905)))));
        col=mix(col,vec3(.2,.09,.04),smoothstep(.93,.99,f)*.8);
        gloss=.17;power=30.;
      }else if(k<5.5){
        col=mix(maroon*1.2,vec3(.83,.36,.1),smoothstep(.12,.62,f+.15*mid));
        col=mix(col,vec3(.17,.05,.03),smoothstep(.8,1.,f)*.7);
        gloss=.2;
      }else if(k<6.5){
        // Hundreds of short rings, each with a fringe of fine bristles, under
        // slow bands of darker and paler shell.
        float ring=.5+.5*sin(cloth.y*2700.),band=noise(vec2(cloth.y*46.+20.*step(0.,q.x),1.7));
        col=mix(vec3(.24,.066,.034),vec3(.45,.165,.07),smoothstep(.25,.75,band)*.8+.2*mid);
        col=mix(col,vec3(.5,.27,.13),.55*f);
        col*=1.-.2*detail*ring;
        col=mix(col,vec3(.52,.3,.17),.32*detail*step(.72,hash(floor(cloth*vec2(2300.,860.))))*smoothstep(.2,.7,ring));
        bump=.00016*ring+.00008*fine;
        gloss=.1;power=20.;
      }else if(k<7.5){
        col=mix(vec3(.5,.17,.06),vec3(.76,.42,.18),f)*(.75+.25*step(.4,fract(cloth.y*110.)));
      }else if(k<8.5){
        // Swollen, thinner shell. Cream marbling lies over warm brick, with
        // low grains between the thorns and a soft pale joint.
        float speck=smoothstep(.4,.78,noise(cloth*170.+1.3*broad));
        col=mix(brick*.82,vec3(.6,.25,.115),smoothstep(.2,.8,.5*broad+.5*wear));
        col=mix(col,maroon*.95,speck*.5);
        col=mix(col,vec3(.68,.43,.27),.45*smoothstep(.6,.82,stain));
        vec2 grain=detail>.02 ? plates(cloth*380.) : vec2(.3,.5);
        float raised=smoothstep(.1,.5,grain.x)*step(.45,grain.y);
        col=mix(col,vec3(.7,.38,.19),raised*.35*detail);
        col=mix(col,vec3(.66,.38,.21),smoothstep(.9,1.,f)*.5);
        bump+=.00045*raised;
        gloss=.18;power=26.;
      }else if(k<9.5){
        float soft=smoothstep(.36,.47,f),rib=.5+.5*cos(c*34.+1.1*f)*(1.-smoothstep(.02,.07,fwidth(c)));
        col=mix(brick*.9,vec3(.34,.085,.035),broad);
        vec3 web=mix(vec3(.3,.07,.03),vec3(.72,.27,.085),.35+.65*rib);
        web*=(1.-.36*smoothstep(.14,.0,abs(f-.72-.05*broad)))*(.74+.5*wear);
        col=mix(col,web,soft);
        col=mix(col,vec3(.83,.55,.27),smoothstep(.93,.985,f)*.8);
        bump=mix(bump,.0004*rib,soft);
        through=.55*soft;
        gloss=.12;
      }else col=mix(vec3(.56,.33,.17),vec3(.35,.12,.06),.6*broad+.3*c);
      col*=.76+.3*fine*detail+.15*mid;
      n=relief(n,bump*detail);
    }
    gl_FragColor=vec4(reefLight(col,n,eye,range,seen,gloss,power,through),1.);
  }`
