// California rocky reef. All measurements in metres. One indexed draw
// for the entire community, including the contact surface under it.
import * as T from 'three'
import { common, limestone, randGen, V } from './ocean.ts'
import { Cast, casters, creviceLight, heightMap, pack, place, reefSun, remember, shadowMap, slopes, spots, surfaceUnder, upTo } from './crevice-light.ts'
import { curve, ease, growth, lerp, reefRock, rough, round, sculpt, steps, type Four, type Pt } from './reef-sculpt.ts'

const { cos, sin, PI, sqrt, abs, sign, max, min, exp, pow } = Math

export const enum Part {
  Rock, Shell, Under, Leg, Claw, Tip, Orbit, Eye, Feelers,
  OrangeStar, MottledStar, Sieve, Purple, Red
}
const enum Rig { Still, Body, Leg, Claw, Feeler, Spine }

// The crab backs this far under the lip of the boulder and out again.
export const crabRetreat = [-.03, -.08]
const map = [-.36, -.3, .72, .56], rise = .09

export function rockpool(world, stone: T.IUniform, height: (x:number,z:number)=>number) {
  const park = world.dive.site.id === 39, small = world.low
  const rng = randGen(53427)
  const lod = (full:number, low:number) => small ? low : full
  const { grid, limb, thorn, bead, boulder, finish, retag, count: made, body: shape, faces } = sculpt(small)
  // The Catalina shelf inclines toward the sand runnel.
  const bed = (x:number,z:number) => {
    const r = x*x+z*z, rib = 1-abs(rough(x*4.1-z*2.9+3, 5, z*5.1+x*1.7)), far = ease((sqrt(r)-.13)/.25)
    return (park ? -.09*x+.14*z : -.035*z)-.1*r
      +(.006+.03*far)*(rib*rib-.55)+.0062*rough(x*11+7, 2, z*11)+.0042*rough(x*23, 6, z*23)
  }
  const px = park ? 1.42 : 1.78, pz = park ? -1.95 : -.87, bearing = park ? -2.47 : -1.24
  const py = height(px, pz)+(park ? .188 : .144), turnC = cos(bearing), turnS = sin(bearing)
  const still = (): Four => [0, 0, 0, 0]

  // Low broken outcrop. The outer rings turn down and run into the sand.
  grid(Part.Rock, steps(lod(16, 9)), round(lod(44, 24)), true, (u, a) => {
    const f = min(1, u/.72), fall = max(0, (u-.72)/.28)
    const edge = .5*(1+.12*sin(3*a+.5)+.08*sin(2*a+1.9)+.05*sin(7*a)+.034*sin(13*a+2))
    const r = edge*(f**.88+.34*fall**1.3), x = 1.24*r*cos(a), z = .98*r*sin(a)
    // The seabed falls away on the seaward side, so meet it where it is.
    const top = bed(x, z)-.026*f**9, foot = height(px+x*turnC+z*turnS, pz+z*turnC-x*turnS)-py-.05
    return [x, lerp(top, min(foot, top-.16), fall**1.35), z]
  }, () => 1, still, (_u, _a, p) => growth(p))
  const shelf = made(), under = surfaceUnder(shape(), faces())
  // Contacts use the drawn triangles, not the function they came from.
  const ground = (x:number, z:number) => { const y = under(x, z); return y > -9 ? y : bed(x, z)-.6 }
  boulder([-.17, .02, -.325], [.23, .16, .14], .22, .1, 23, lod(12, 7), lod(22, 12))
  boulder([-.07, .126, -.2], [.17, .05, .125], .34, .2, 61, lod(8, 5), lod(18, 10))
  const rocks = made()

  // Pacific rock crab. A broad fan of a shell with nine forward teeth on each
  // side, short flat legs, and heavy black-tipped claws folded at the front.
  // https://wildlife.ca.gov/Fishing/Ocean/Dungeness-Crab
  const crab = (): Four => [1, Rig.Body, 0, 0]
  const swell = (x:number,z:number,u:number,v:number,r:number) => exp(-((x-u)**2+(z-v)**2)/(r*r))
  const columns = lod(72, 36)
  const back = (f:number, a:number): Pt => {
    const s = sin(a), c = cos(a), k = Math.round(a*columns/(2*PI))
    // Alternate columns step out along the front corners. The brow has a
    // smaller set of points between the eyes.
    const corner = s > .04 && abs(c) > .3 ? 1 : 0, brow = s > 0 && abs(c) < .22 ? 1 : 0
    const tooth = (k%2 ? 1 : 0)*(corner*.062+brow*.03)*f**6
    const outline = 1+tooth-.055*(s > 0 && abs(abs(c)-.31) < .04 ? 1 : 0)*f**6
    const x = .0775*sign(c)*pow(abs(c), .93)*f*outline*(1-.36*ease(-s*1.05))
    const z = (s > 0 ? .047*pow(s, .9) : -.053*pow(-s, .84))*f*outline
    const dome = .029*pow(max(0, 1-f**2.3), .62)
    const X = abs(x), lobes = .0036*swell(X, z, 0, .013, .015)+.0031*swell(X, z, .036, .012, .015)
      +.0034*swell(X, z, .043, -.014, .019)+.0024*swell(X, z, 0, -.028, .012)-.0021*swell(X, z, .02, -.004, .008)
    return [x, .0355+dome+lobes*(1-f**4)+.0024*tooth*20*f, z]
  }
  grid(Part.Shell, steps(lod(10, 6)), round(columns).map(a => -a), true, back, () => 0, crab)
  grid(Part.Under, steps(3), round(columns).map(a => -a), true, (f, a) => {
    const [x, y, z] = back(1, a), r = 1-.1*f-.62*f**2.4
    return [x*r, y-.0185*sin(f*1.62), z*r]
  }, () => 0, crab)

  for (const s of [-1, 1]) {
    const feet = s > 0 ? [[.139, .066], [.164, .02], [.156, -.031], [.121, -.077]]
      : [[.147, .057], [.162, .028], [.151, -.04], [.126, -.071]]
    feet.forEach(([fx, fz], k) => {
      const x = s*fx, from: Pt = [s*(.055-.004*k), .0275, .022-.017*k], toe = ground(x, fz), knee = [.049, .054, .052, .047][k]
      const at = (f:number, h:number): Pt => [lerp(from[0], x, f), h, lerp(from[2], fz, f)]
      const points = small ? [from, at(.3, .043), at(.56, knee), at(.74, knee-.011), at(.88, toe+.017), at(1, toe-.0011)]
        : [from, at(.14, .034), at(.36, .0455), at(.53, knee), at(.565, knee-.0004), at(.63, knee-.001), at(.7, knee-.0085),
          at(.725, knee-.011), at(.79, toe+.0275), at(.87, toe+.0165), at(.885, toe+.0145), at(.945, toe+.006), at(1, toe-.0011)]
      const radii = small ? [.0066, .0088, .0066, .0068, .0043, .0002]
        : [.006, .0076, .0091, .0074, .0051, .0076, .0066, .005, .0068, .0051, .0035, .0031, .0002]
      limb(Part.Leg, points, radii.map(r => r === .0002 ? r : r*(1.05-.06*k)), lod(8, 5), .66,
        f => [1, Rig.Leg, ease((f-.05)/.95), s*(k+1)])
    })

    // The claws fold in under the front of the shell. One is a little larger.
    const big = s > 0 ? 1.1 : 1, floor = ground(.05*s, .085)
    const claw = (part: number) => (): Four => [1, Rig.Claw, part, s]
    const y = max(floor+.0165*big, .0225)
    limb(Part.Claw, [[.045*s, .027, .025], [.066*s, .0305, .04], [.0785*s, .0325, .0505]], [.009, .0115, .0085], lod(8, 5), .9, claw(0))
    limb(Part.Claw, [[.0775*s, .0325, .0465], [.0815*s, .0325, .057], [.0785*s, .031, .068], [.0705*s, y+.003, .0745]], [.0068, .0122, .0125, .0072], lod(9, 6), .88, claw(.3))
    thorn(Part.Claw, [.0885*s, .037, .066], [.6*s, .3, .7], .006, .0028, [1, Rig.Claw, .3, s])
    const hand: Pt[] = [[.0755*s, y+.002, .071], [.0695*s, y+.002, .0785], [.0585*s, y+.001, .0845], [.047*s, y, .0868], [.0385*s, y-.0005, .087]]
    limb(Part.Claw, small ? [hand[0], hand[1], hand[2], hand[4]] : hand,
      (small ? [.007, .0138, .0162, .0105] : [.007, .0132, .0163, .0148, .0102]).map(r => r*big), lod(11, 7), .62, claw(1))
    // Two blunt curved fingers meet at the tips with a gap behind them.
    const jaw = (h:number, lift:number, r:number, part:number) => {
      const line = curve([[.043*s, y+h, .087], [.031*s, y+h*1.16+lift*.4, .0895], [.0185*s, y+h*.72, .0885], [.0125*s, y+h*.18, .0865]], lod(6, 3))
      limb(Part.Tip, line, line.map((_, i) => r*big*(1-(i/(line.length-1))**2.2)+.0003), lod(7, 5), .74, claw(part))
    }
    jaw(-.0068, -.001, .0054, 1)
    jaw(.0068, .004, .0052, 2)

    limb(Part.Orbit, [[.0205*s, .0365, .037], [.0243*s, .0415, .0462]], [.0038, .0032], lod(6, 4), 1, crab)
    bead(Part.Eye, [.0249*s, .0427, .0476], [.0031, .0034, .0032], crab(), lod(5, 4), lod(8, 6))
    // Paired mouth plates and the short feelers under the brow.
    bead(Part.Under, [.0072*s, .0265, .041], [.0068, .0115, .0048], [1, Rig.Feeler, .12, s], lod(4, 3), lod(7, 5))
    limb(Part.Feelers, [[.0105*s, .0385, .0455], [.0135*s, .0435, .053], [.0175*s, .0465, .0625]], [.0013, .0009, .0002], 3, 1, f => [1, Rig.Feeler, f, s])
    limb(Part.Feelers, [[.0052*s, .0375, .046], [.0062*s, .0425, .053], [.0068*s, .0395, .0585]], [.0014, .0011, .0003], 3, 1, f => [1, Rig.Feeler, f, -s])
  }
  const crabEnd = made()

  // Bat stars have a wide web between short rays. No two rays match: each has
  // its own length, bearing and bend, and the whole animal sags over the rock.
  // https://www.aquariumofpacific.org/onlinelearningcenter/species/bat_star
  function star(kind: Part, x: number, z: number, r: number, turn: number, seed: number) {
    const odd = randGen(seed), arms = Array.from({ length: 5 }, (_, i) => ({
      a: turn+i*2*PI/5+.3*(odd()-.5), reach: r*(.87+.22*odd()), bend: .38*(odd()-.5), web: .56+.09*odd()
    }))
    const n = lod(12, 6)
    grid(kind, steps(lod(10, 6)).map(f => f**.92), Array.from({ length: 5*n }, (_, k) => -k), true, (f, k) => {
      const i = Math.floor(-k/n), q = (-k/n-i)*2-1, arm = arms[i]
      const next = arms[(i+(q > 0 ? 1 : 4))%5], span = Math.atan2(sin(next.a-arm.a), cos(next.a-arm.a))
      const web = r*.5*(arm.web+next.web), apex = pow(.5+.5*cos(q*PI), 1.55)
      const reach = lerp(web, arm.reach, apex), a = arm.a+span*.5*abs(q)+arm.bend*f*f*apex
      const X = x+f*reach*cos(a), Z = z+f*reach*sin(a)
      // Low domed disc, a blunt ridge down each ray and a thin edge that
      // tucks into the stone at both levels of detail.
      const h = r*(.15*pow(max(0, 1-f**1.6), .92)+.07*apex*f*(1-f**4)+.012*rough(X*90, 3, Z*90)*(1-f))
      return [X, ground(X, Z)+h-.0032*f**10, Z]
    }, (_, k) => cos(((-k/n)%1*2-1)*PI), still, (_f, _k, p) => [p[0]-x, p[2]-z])
    const X = x+.17*r, Z = z+.1*r
    bead(Part.Sieve, [X, ground(X, Z)+.158*r, Z], [r*.036, r*.02, r*.032], still(), 3, lod(8, 6))
  }
  star(Part.OrangeStar, -.302, .012, .106, .34, 77)
  star(Part.MottledStar, .239, .141, .088, 1.78, 912)

  // Catalina only. The red urchin has long, sparse spines and the purple one a
  // short dense coat. Both settle into the rock with their lower spines
  // braced against it, and no spine passes through the stone.
  // https://seanet.stanford.edu/Echinoidea
  const coats: Pt[] = [], quills = made()
  function urchin(kind: Part, x: number, z: number, r: number) {
    const red = kind === Part.Red, y = ground(x, z)+.52*r, first = made()
    bead(kind, [x, y, z], [r*.94, .66*r, r*.94], still(), lod(7, 4), lod(12, 8))
    retag(first, 0, 2)
    coats.push([x, z, r*(red ? 2.1 : 1.5)])
    const n = red ? lod(430, 178) : lod(330, 118), lean = V(rng()-.5, 0, rng()-.5).multiplyScalar(.35)
    for (let j = 0; j < n; j++) {
      const a = j*2.39996+.16*rng(), h = 1-1.42*(j+.5)/n, d = sqrt(1-h*h), u = d*sin(a), v = d*cos(a)
      const root: Pt = [x+u*r*.9, y+h*r*.62, z+v*r*.9]
      const long = red ? j%5 === 0 ? .6+.35*rng() : .95+.72*rng() : j%4 === 0 ? .3+.2*rng() : .55+.32*rng()
      const dir = V(u+lean.x+.24*(rng()-.5), h*.92+.12*(rng()-.5), v+lean.z+.24*(rng()-.5)).normalize()
      let length = r*long
      if (root[1] < ground(root[0], root[2])+.001) continue
      for (let i = 0; i < 5; i++) {
        const X = root[0]+dir.x*length, Z = root[2]+dir.z*length, over = ground(X, Z)+.0006-(root[1]+dir.y*length)
        if (over <= 0) break
        if (i === 4) { length *= .5; break }
        dir.y += over/length*1.05
        dir.normalize()
      }
      thorn(kind, root, dir.toArray() as Pt, length, r*(red ? .034 : .047), [0, Rig.Spine, length, j*2.4+x*40])
    }
  }
  if (park) {
    urchin(Part.Red, .222, -.15, .043)
    urchin(Part.Purple, .322, -.02, .028)
    urchin(Part.Purple, .028, -.222, .023)
  }

  const { geo, at, normal: n, index, rig } = finish()
  const light = remember('pool', [park, small].join(), at, index, () => {
    const sun = reefSun.clone().applyAxisAngle(V(0, 1, 0), -bearing)
    // The walking crab casts into its own channel, which travels with it.
    const walker = (i: number) => i >= rocks && i < crabEnd
    // Quills are finer than the map of the sky. They block the sun one by one
    // and dim the sky under their coat together.
    const quill = (i: number) => i >= quills && rig[4*i+1] === Rig.Spine
    const scene = creviceLight(at, casters(index, i => walker(i) ? Cast.None : quill(i) ? Cast.Fine : Cast.Closed), { center: V(0, .03, -.02), radius: .42, sun })
    const alone = creviceLight(at, casters(index, i => walker(i) ? Cast.Closed : Cast.None), { center: V(0, .03, 0), radius: .23, sun })
    const count = made(), sides = lod(5, 4)
    const rock = spots(rocks, .008), own = spots(crabEnd-rocks, .0045), life = spots(count-rocks, .004)
    // One answer serves a whole quill. Entry [vertex] says where to find it.
    const entry = new Uint16Array(count)
    let asked = 0
    for (let i = 0, k = 0; i < count; i++, k += 3) {
      if (i < rocks) place(rock, i, at[k], at[k+1], at[k+2], n[k], n[k+1], n[k+2])
      else if (quill(i)) {
        const tip = k+3*sides-3, dx = at[tip]-at[k], dy = at[tip+1]-at[k+1], dz = at[tip+2]-at[k+2], l = 1/sqrt(dx*dx+dy*dy+dz*dz)
        place(life, asked, at[k]+.7*dx, at[k+1]+.7*dy, at[k+2]+.7*dz, dx*l, dy*l, dz*l)
        entry.fill(asked++, i, i+sides)
        i += sides-1; k = 3*i
      }else {
        place(life, asked, at[k], at[k+1], at[k+2], n[k], n[k+1], n[k+2])
        if (walker(i)) place(own, i-rocks, at[k], at[k+1], at[k+2], n[k], n[k+1], n[k+2])
        entry[i] = asked++
      }
    }
    life.sky = life.sky.subarray(0, asked)
    life.sun = life.sun.subarray(0, asked)
    const coat = (X: number, Z: number) => coats.reduce((v, [x, z, r]) => v*(1-.52*exp(-((((X-x)**2+(Z-z)**2)/(r*r))**2))), 1)
    const size = lod(176, 112), half = size/2, floor = upTo(shelf, index)
    const low = heightMap(at, floor, half, map, -.6), high = heightMap(at, floor, size, map, -.6)
    const soft = spots(half*half, .003), sharp = spots(size*size, .003), dim = spots(half*half, .003), block = spots(size*size, .003)
    slopes(half, map, bed, (k, X, Z, ...normal) => {
      place(soft, k, X, low[k], Z, ...normal)
      place(dim, k, X, low[k], Z, 0, 1, 0)
    })
    for (let j = 0, k = 0; j < size; j++) for (let i = 0; i < size; i++, k++)
      place(sharp, k, map[0]+map[2]*(i+.5)/size, high[k], map[1]+map[3]*(j+.5)/size, 0, 1, 0)
    block.at.set(sharp.at)
    scene.sky(lod(12, 9), lod(112, 80), rock, life, soft)
    scene.sun(lod(192, 128), rock, life, sharp)
    alone.sky(lod(9, 7), lod(96, 64), own, dim)
    alone.sun(lod(144, 96), own, block)
    if (coats.length) for (let k = 0; k < soft.sky.length; k++) soft.sky[k] *= coat(soft.at[6*k], soft.at[6*k+2])
    const glow = new Float32Array(2*count)
    for (let i = 0; i < count; i++) {
      const list = i < rocks ? rock : life, k = i < rocks ? i : entry[i]
      glow[2*i] = walker(i) ? min(life.sky[k], own.sky[i-rocks]) : list.sky[k]*(i < rocks ? coat(at[3*i], at[3*i+2]) : 1)
      glow[2*i+1] = walker(i) ? life.sun[k]*own.sun[i-rocks] : list.sun[k]
    }
    // Blue holds the height of the rock, for the feet of the crab. Alpha is
    // the shadow of the crab alone, sky and sun together.
    const texels = pack(size, [soft.sky, sharp.sun, high.map(y => .5+y/(2*rise)), dim.sky])
    for (let k = 0; k < block.sun.length; k++) texels[4*k+3] = .55*texels[4*k+3]+.45*255*block.sun[k]
    return { glow, map: texels }
  })
  geo.setAttribute('glow', new T.BufferAttribute(light.glow, 2))
  const patch = new T.Mesh(geo, new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...world.sea.u, stone: stone ?? { value: null }, shade: { value: shadowMap(light.map) }, sunward: { value: reefSun } },
    vertexShader: motion,
    fragmentShader: common+limestone+reefRock+paint
  }))
  // Clear of the drop line, lobster den and seeded boulder crowns
  // in both levels of detail. Keep +Z facing the open channel.
  patch.position.set(px, py, pz)
  patch.rotation.y = bearing
  patch.name = 'California rockpool'
  patch.userData.sceneryMargin = .017
  world.scene.add(patch)
}

const vec = (v: number) => v.toFixed(5)
const mapped = `vec2 onMap(vec2 p){return (p-vec2(${vec(map[0])},${vec(map[1])}))/vec2(${vec(map[2])},${vec(map[3])});}`
const motion = `
  uniform float t;
  uniform sampler2D shade;
  attribute vec3 part;
  attribute vec4 rig;
  attribute vec2 skin, glow;
  varying vec3 P,N,q,kind,side;
  varying vec2 cloth,lit;
  varying vec3 walk;
  ${mapped}
  float rock(vec2 p){return (texture2D(shade,onMap(p)).b-.5)*${vec(2*rise)};}
  void main(){
    q=position; kind=part; side=normal; cloth=skin; lit=glow;
    vec3 p=position;
    float s=sign(rig.w),a=rig.z,role=rig.y;
    // About twice a minute the crab backs in under the boulder, waits there,
    // and comes back out by the same four steps.
    float clock=fract(t/34.);
    float stride=smoothstep(.36,.455,clock)-smoothstep(.72,.83,clock);
    vec2 path=vec2(${vec(crabRetreat[0])},${vec(crabRetreat[1])});
    walk=vec3(path*stride,stride);
    if(role>.5 && role<4.5){
      vec2 gone=path*stride;
      // Weight settles between steps, and the shell sinks in its shelter.
      p.y+=.0011*sin(t*1.1)-.0052*stride+rock(gone)-rock(vec2(0.));
      p.x+=.0012*sin(t*.47);
      p.xz+=gone;
      if(role>1.5 && role<2.5){
        // Every other leg swings while the rest hold their place on the rock.
        float leg=abs(rig.w),beat=stride*4.,whole=floor(beat),part=beat-whole;
        float early=step(.5,fract(leg*.5+.25*s+.25));
        float swing=clamp(part*2.-1.+early,0.,1.);
        vec2 foot=path*(whole+swing*swing*(3.-2.*swing))*.25;
        vec3 planted=position;
        planted.xz+=foot;
        planted.y+=rock(position.xz+foot)-rock(position.xz)+.0125*sin(3.14159*swing);
        p=mix(p,planted,a);
      }else if(role>2.5 && role<3.5){
        // The claws pick at the rock in turn and carry it to the mouth.
        float bite=t*(.52+.07*s)+1.9*s,busy=1.-stride;
        float reach=max(0.,sin(bite))*busy;
        p.y+=min(a,1.)*(.0036*reach-.001);
        p.x-=s*min(a,1.)*.003*reach;
        if(a>1.5)p.y+=smoothstep(.045,.014,abs(q.x))*.0042*pow(.5+.5*sin(bite*3.),3.)*(.35+.65*reach);
      }else if(role>3.5){
        p.x+=s*a*.0021*sin(t*6.1+s)*step(.3,fract(t*.21));
        p.y+=a*.0013*sin(t*7.3+2.*s);
      }
    }else if(role>4.5){
      // Spines lean on their sockets, slowly and never all together.
      float lean=part.y*a*.085;
      p.x+=lean*sin(t*.61+rig.w);
      p.z+=lean*cos(t*.53+rig.w*1.7);
    }
    P=(modelMatrix*vec4(p,1.)).xyz;
    N=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`

const paint = `
  uniform sampler2D shade;
  varying vec3 N,q,kind,side;
  varying vec2 cloth,lit;
  varying vec3 walk;
  ${mapped}
  void main(){
    vec3 look=cameraPosition-P;
    float range=length(look);
    vec3 eye=look/range,n=normalize(N);
    if(!gl_FrontFacing)n=-n;
    float k=kind.x,f=kind.y,c=kind.z;
    vec2 seen=lit;
    vec3 col; float gloss=.05,power=28.;
    if(k<.5){
      col=reefRock(q,normalize(side),cloth,lit.x,n);
      vec2 at=onMap(q.xz),rim=smoothstep(vec2(0.),vec2(.08),at)*smoothstep(vec2(0.),vec2(.08),1.-at);
      vec4 fine=texture2D(shade,at);
      float flat_=rim.x*rim.y*c;
      seen=mix(seen,fine.rg,flat_)*mix(1.,texture2D(shade,onMap(q.xz-walk.xy)).a,flat_);
      gloss=.02;
    }else if(k>6.5 && k<7.5){
      col=vec3(.014,.011,.013);gloss=.9;power=80.;
    }else{
      vec2 uv=cloth;
      // Unfold the dome of the shell, so its steep brow is not streaked.
      if(k<2.5)uv=q.xz+normalize(q.xz+1e-5)*(.067-q.y);
      float pixel=length(fwidth(uv)),detail=1.-smoothstep(.0004,.0021,pixel);
      float fine=detail>.02 ? noise(uv*1500.) : .5,mid=noise(uv*390.+3.),broad=noise(uv*74.+.7*mid);
      float bump=.0002*mid+.00012*fine;
      if(k<8.5){
        // Dull brick and plum shell, buff joints and a cream, red-spotted
        // underside. The fingers are nearly black to the tip.
        vec3 plum=vec3(.135,.042,.05),brick=vec3(.41,.15,.088),cream=vec3(.79,.6,.4);
        float edge=smoothstep(.93,1.,f);
        if(k<1.5){
          // Both halves carry the same broad figure, broken by wear that
          // belongs to one side only.
          float figure=noise(vec2(abs(uv.x),uv.y)*52.+.5*broad),wear=noise(uv*31.+9.);
          col=mix(plum*1.15,brick,smoothstep(.22,.74,.62*figure+.38*broad));
          col=mix(col,vec3(.42,.235,.13),.6*smoothstep(.52,.78,wear)*(.4+.6*mid));
          vec2 grain=detail>.02 ? plates(uv*vec2(520.,560.)) : vec2(.3,.5);
          float raised=smoothstep(.04,.42,grain.x);
          col*=mix(1.,.66+.44*raised,detail);
          col=mix(col,vec3(.66,.36,.2),step(.7,grain.y)*raised*detail*(.25+.35*smoothstep(.45,.95,f)));
          col=mix(col,vec3(.66,.38,.23),edge*(.35+.3*mid));
          bump+=.00044*raised*(.5+.7*grain.y);
          // The branching groove behind the stomach.
          float line=abs(abs(q.x)-.0165-.2*max(0.,-q.z-.004));
          col*=1.-.36*(1.-smoothstep(.0,.0042,line))*(1.-smoothstep(.55,.8,f));
          gloss=.085;power=18.;
        }else if(k<2.5){
          col=mix(cream*.62,vec3(.46,.1,.05),smoothstep(.56,.76,noise(uv*300.+1.2*mid)));
          // Folded mouth plates are bristly and much darker than the belly.
          if(c>.001)col=mix(vec3(.16,.075,.045),vec3(.42,.21,.12),fine*.6+.4*smoothstep(.3,.9,c));
        }else if(k<3.5){
          col=mix(plum*1.25,brick*1.05,smoothstep(.12,.82,.55*broad+.45*noise(uv*vec2(150.,42.)+5.)));
          col=mix(col,vec3(.55,.31,.18),.5*smoothstep(.66,.82,mid)*detail);
          col=mix(col,vec3(.68,.4,.24),.55*smoothstep(-.35,-.9,c));
          // Short brown hair along the upper and lower edge of each segment.
          float hair=smoothstep(.55,.95,abs(c))*(.4+.6*noise(vec2(cloth.y*2100.,3.)));
          col=mix(col,vec3(.19,.11,.055),hair*.6*detail);
          col=mix(col,vec3(.66,.36,.2),.5*(1.-smoothstep(.0,.014,abs(f-.58))));
          col=mix(col,vec3(.07,.036,.03),smoothstep(.86,.95,f));
          gloss=.07;
        }else if(k<4.5){
          col=mix(plum*1.2,brick*1.12,smoothstep(.15,.8,broad+.2*c));
          col=mix(col,cream*.86,smoothstep(.1,-.75,c)*.85);
          float spots=smoothstep(.52,.76,noise(uv*330.+1.1*mid));
          col=mix(col,vec3(.41,.075,.045),spots*.65*smoothstep(.3,-.5,c));
          // Blunt grains in loose rows along the outside of the hand.
          vec2 grain=detail>.02 ? plates(uv*vec2(640.,560.)+.8*mid) : vec2(.3,.5);
          float raised=smoothstep(.05,.45,grain.x)*smoothstep(-.7,.1,c);
          col*=mix(1.,.86+.2*raised,detail);
          col=mix(col,vec3(.7,.42,.25),step(.72,grain.y)*raised*.45*detail);
          bump+=.0003*raised*grain.y;
          gloss=.12;power=24.;
        }else if(k<5.5){
          col=mix(cream*.62,vec3(.034,.024,.024),smoothstep(.02,.2,f+.05*mid));
          gloss=.26;power=40.;
        }else col=mix(brick,cream,.35);
      }else if(k<11.5){
        // Tightly packed plates on a leathery web, larger on the back than at
        // the rim. Each plate takes a single pigment, which breaks the edge
        // of every cloud into the mosaic seen on the living animal.
        float cloud=noise(cloth*46.+1.2*broad+k*9.),blot=.62*noise(cloth*31.+k*3.+.5*broad)+.38*noise(cloth*83.+k*5.);
        vec2 plate=detail>.02 ? plates(uv*vec2(560.,640.)+1.3*vec2(broad,mid)) : vec2(.3,.5);
        float dome=smoothstep(-.12,.5,plate.x),own=mix(.5,plate.y,detail);
        float ridge=smoothstep(-.2,.95,c)*(1.-smoothstep(.55,1.,f));
        if(k<9.5){
          float ripe=.5*cloud+.5*blot+.34*(own-.5);
          col=mix(vec3(.235,.05,.026),vec3(.56,.155,.047),smoothstep(.2,.62,ripe));
          col=mix(col,vec3(.63,.28,.11),smoothstep(.58,.82,ripe)*.8);
          col=mix(col,vec3(.21,.065,.04),.42*ridge*smoothstep(.35,.7,cloud));
        }else if(k<10.5){
          col=mix(vec3(.51,.31,.175),vec3(.34,.15,.095),smoothstep(.25,.8,cloud+.3*(own-.5)));
          col=mix(col,vec3(.235,.07,.11),smoothstep(.43,.6,blot+.2*(cloud-.5)+.2*(own-.5)));
          col=mix(col,vec3(.31,.27,.2),.4*smoothstep(.62,.8,noise(cloth*29.+20.)));
        }else col=mix(vec3(.37,.2,.115),vec3(.62,.43,.28),.5+.5*sin(18.*fine+uv.x*2600.));
        // Skin gills open in the dark seams between the plates.
        col*=mix(1.,.6+.5*dome,detail)*(.92+.2*(own-.5));
        col=mix(col,col*1.35+vec3(.06,.035,.018),.6*detail*step(.9,plate.y)*dome);
        // The rim is a row of small blocks, thin enough to glow a little.
        float rim=smoothstep(.9,.985,f);
        col=mix(col,col*1.22+vec3(.035,.022,.012),rim);
        col*=mix(1.,.8+.2*sin(atan(cloth.y,cloth.x)*210.),rim*detail*.7);
        bump+=.00058*dome*(.55+.6*own);
        gloss=.045;power=14.;
      }else{
        bool red=k>12.5;
        float body=step(1.5,c);
        vec3 deep_=red ? vec3(.085,.014,.024) : vec3(.075,.026,.105);
        vec3 shaft=red ? vec3(.44,.055,.066) : vec3(.3,.13,.4);
        vec3 tip=red ? vec3(.62,.2,.17) : vec3(.66,.5,.77);
        // Spines start dark in the crowded coat, take their colour along the
        // shaft and wear pale at the point.
        col=mix(deep_,shaft,smoothstep(.02,.5,f));
        col=mix(col,tip,smoothstep(.7,1.,f)*(red ? .55 : .75));
        // One tone for each quill, some worn grey, and shallow growth rings.
        float age=noise(cloth*900.);
        col*=.66+.6*age;
        col=mix(col,vec3(.3,.23,.22),.32*smoothstep(.7,.85,age)*smoothstep(.2,.7,f));
        col*=1.-.16*detail*(.5+.5*sin(f*54.+age*9.))*smoothstep(.15,.4,f);
        col=mix(col,deep_*(.8+.8*mid),body);
        seen*=mix(.3+.7*smoothstep(.0,.6,f),.4,body);
        gloss=.1;power=22.;
      }
      n=relief(n,bump*detail);
      if(k<8.5)seen*=mix(vec2(1.),texture2D(shade,onMap(q.xz+walk.xy)).rg/max(texture2D(shade,onMap(q.xz)).rg,vec2(.35)),walk.z*.85);
      seen=min(seen,vec2(1.));
    }
    gl_FragColor=vec4(reefLight(col,n,eye,range,seen,gloss,power,0.),1.);
  }`
