// The living cover of an Egyptian reef: clumps of finger coral, tables, fire
// coral, massive heads and soft corals. A handful of shapes, each shared by
// hundreds of colonies. They crowd together from three to nine metres, where
// the light and the current are, and thin out with depth.
// https://www.coralsoftheworld.org/page/overview-of-coral-distributions/
// https://commons.wikimedia.org/wiki/File:Millepora_dichotoma_463.JPG
import * as T from 'three'
import { smooth } from './engine.ts'
import { snorkelPose } from './surface.ts'
import { reefSites } from './drift.ts'
import { bottom } from './habitat.ts'
import { common, group, randGen, V } from './ocean.ts'
import { lipCover } from './reef-light.ts'
import { indexed, rockAhead, rockAround } from './reef-rock.ts'
import { glare, reefSkin } from './reef-skin.ts'
import { rounds } from './wildlife.ts'

const { sin, cos, PI, sqrt, max, min, hypot, floor, atan2, abs } = Math
const TAU = 2*PI, mix = T.MathUtils.lerp, up = V(0,1,0)
export const forms = ['finger','table','fire','head','soft'] as const
export type Form = typeof forms[number]
export const livingSites = [1, 24, 45]
export type Planted = { form: Form, at: T.Vector3, size: number, matrix: T.Matrix4 }

// One colony of each growth form, about a unit across and rooted at zero.
// `growth` holds the way from the root to the tip and how much of the sky
// gets in. `bud` lays the knobs of the skin out over the crown. A mound stands
// for any rounded colony that is too far off for its outline to tell. On the
// steep walls of the Blue Hole such mounds looked like loose pebbles. There a
// bush, a net, a shelf and a low knoll take over, all of them grown from a
// foot inside the rock, and staghorn where a swimmer comes close.
type Shape = Form | 'mound' | 'tuft' | 'cluster' | 'stag' | 'bush' | 'net' | 'shelf' | 'knoll'
export function colony(form: Shape, low: boolean, lean = false) {
  const position: number[] = [], normal: number[] = [], growth: number[] = [], bud: number[] = [], index: number[] = []
  const rng = randGen(61+19*forms.indexOf(form as Form)), p = V(), n = V(), d = V(), u = V(), v = V()
  const put = (along: number, light: number, a = 0, b = 0) => {
    position.push(p.x,p.y,p.z)
    n.normalize()
    normal.push(n.x,n.y,n.z)
    growth.push(along,light)
    bud.push(a,b)
    return position.length/3-1
  }
  // A tapering branch, blunt or drawn out to a point.
  const limb = (from: T.Vector3, to: T.Vector3, r0: number, r1: number, sides: number, a0: number, a1: number, l0: number, l1: number, end: 'open' | 'blunt' | 'point' = 'blunt') => {
    d.copy(to).sub(from).normalize()
    u.crossVectors(d,abs(d.y) < .9 ? up : V(1,0,0)).normalize()
    v.crossVectors(d,u)
    const first = position.length/3
    for (const [top,r] of (end === 'point' ? [r0] : [r0,r1]).entries()) for (let k = 0; k < sides; k++) {
      const a = TAU*(k+.5*top)/sides
      n.copy(u).multiplyScalar(cos(a)).addScaledVector(v,sin(a))
      p.copy(top ? to : from).addScaledVector(n,r)
      n.addScaledVector(up,.35)
      put(top ? end === 'open' ? a1 : mix(a0,a1,.8) : a0,top ? l1 : l0,9,9)
    }
    if (end !== 'open') { p.copy(to).addScaledVector(d,.8*r1); n.copy(d); put(a1,l1,9,9) }
    const tip = position.length/3-1
    for (let k = 0; k < sides; k++) {
      const a = first+k, b = first+(k+1)%sides, c = a+sides, e = b+sides
      if (end === 'point') index.push(a,b,tip)
      else { index.push(a,b,c, c,b,e); if (end === 'blunt') index.push(c,e,tip) }
    }
  }
  // Rings about an upright axis, from the edge in the rock to the top.
  const lathe = (rings: number[][], sides: number, at: T.Vector3, lump: (a: number, j: number) => number, buds = 0, peak = 1.06) => {
    const first = position.length/3
    for (const [j,[r,y,ny,along,light]] of rings.entries()) for (let k = 0; k < sides; k++) {
      const a = TAU*(k+.5*(j%2))/sides, w = r*lump(a,j), out = buds*(rings.length-j)/rings.length
      p.set(at.x+w*cos(a),at.y+y*(1+.35*(lump(a+1,j)-1)),at.z+w*sin(a))
      n.set(cos(a)*sqrt(1-ny*ny),ny,sin(a)*sqrt(1-ny*ny))
      const id = put(along,light,out*cos(a),out*sin(a))
      if (j) index.push(id-sides,id-k+(k+1)%sides-sides,id, id,id-k+(k+1)%sides-sides,id-k+(k+1)%sides)
    }
    const [,y,ny,along,light] = rings[rings.length-1], heart = rings.length > 1 || buds ? along : .25
    p.set(at.x,at.y+peak*y,at.z)
    n.set(0,ny < 0 ? -1 : 1,0)
    const top = put(heart,light), last = first+(rings.length-1)*sides
    for (let k = 0; k < sides; k++) index.push(last+k,last+(k+1)%sides,top)
  }
  // The foot of a colony narrows into the stone that it has grown out of. A
  // crown that ended at its widest ring showed a gap on every steep face.
  const foot = low || lean ? [] : [[.70,-.34,-.30,.16,.55]]
  // A flat twig that shows its face to the open water, for a single triangle.
  // It is lit as if it were round.
  const blade = (from: T.Vector3, to: T.Vector3, wide: number, face: T.Vector3, a0: number, a1: number, light: number) => {
    d.copy(to).sub(from).normalize()
    v.copy(face).addScaledVector(d,-face.dot(d)).normalize()
    u.crossVectors(d,v)
    const first = position.length/3
    for (const side of [-1,1]) {
      p.copy(from).addScaledVector(u,side*wide)
      n.copy(v).addScaledVector(u,.75*side)
      put(a0,light,9,9)
    }
    p.copy(to)
    n.copy(v).addScaledVector(d,.5)
    put(a1,1,9,9)
    index.push(first,first+1,first+2)
  }
  if (form === 'bush') {
    // Staghorn and finger corals from some way off. Forked twigs stand out of a
    // dark heart that ends in the stone, each at a height and an angle of its
    // own. One folded crown looked like a paper star, from above most of all.
    const heads = low ? lean ? [[0,0,1.27,6,5]] : [[-.26,-.18,.94,6,4],[.52,.36,.74,6,4]] : [[-.36,-.24,.84,8,5],[.48,-.06,.74,8,5],[-.04,.54,.68,8,5]]
    for (const [x,z,r,sides,mains] of heads) {
      const first = position.length/3, turn = 6*rng(), heart = V(x,0,z), face = V()
      for (let k = 0; k < sides; k++) {
        // Lobes of the stand between its longer twigs, high and low by turns.
        const a = turn+TAU*(k+.5*(rng()-.5))/sides, w = r*(k%2 ? .58+.16*rng() : .84+.24*rng())
        p.set(x+w*cos(a),r*(k%2 ? -.22 : .10+.24*rng()),z+w*sin(a)); n.set(cos(a),.7,sin(a)); put(k%2 ? .24 : .78,k%2 ? .40 : .86,p.x,p.z)
      }
      p.set(x+.10*r,.44*r,z-.08*r); n.set(0,1,0); put(.46,.70,x,z)
      for (let k = 0; k < sides; k++) index.push(first+k,first+(k+1)%sides,first+sides)
      for (let i = 0; i < mains; i++) {
        const tilt = .16+1.10*sqrt((i+.4*rng()+.2)/mains), a = turn+i*2.39996+.7*(rng()-.5), b = a+2.2*(rng()-.5)
        const go = V(sin(tilt)*cos(a),cos(tilt),sin(tilt)*sin(a)), root = go.clone().multiplyScalar(.10*r).add(heart), tip = go.clone().multiplyScalar(r*(.84+.34*rng())).add(heart)
        blade(root,tip,.24*r,face.set(cos(b)*cos(tilt),.35+sin(tilt),sin(b)*cos(tilt)),.22,1,.42)
        // The fork leaves half way up, to alternate sides.
        const side = (i%2 ? 1 : -1)*(.55+.35*rng()), from = root.clone().lerp(tip,.36+.16*rng())
        go.set(sin(tilt+.25*rng())*cos(a+side),cos(tilt)+.12,sin(tilt)*sin(a+side)).normalize().multiplyScalar(r*(.46+.24*rng())).add(from)
        blade(from,go,.17*r,face.set(cos(b+.9)*cos(tilt),.5+sin(tilt),sin(b+.9)*cos(tilt)),.48,1,.66)
      }
    }
  } else if (form === 'cluster') {
    // Broad bases fuse before the branch tips reach the surface. Let a
    // cluster fill the spaces between taller colonies on the shallow lip.
    const arms = lean ? 6 : 10, sides = lean ? 6 : 8
    const bulge = (a: number, j: number) => 1+.12*sin(3*a+2*j)+.11*sin(5*a+1)
    lathe([[.81,-.31,.10,.04,.14],[.79,.22,.62,.49,.45]],sides,V(),bulge,.73,2.15)
    for (let k=0;k<arms;k++) {
      const a=k*2.39996+.42*rng(), r=sqrt((k+.06)/arms)
      const radial=V(cos(a),0,sin(a)), size=lean ? .105 : .087
      const base=radial.clone().multiplyScalar(.53*r), tip=radial.multiplyScalar(.90*r)
      base.y=.12+.10*(1-r)
      tip.y=.73-.23*r+.32*rng()
      limb(base,tip,size*1.23,size*.7,3,.26,1,.46,.96)
      if (k%4===0) continue
      const fork=base.clone().lerp(tip,.51)
      const bud=fork.clone().add(V(.19*cos(a+1.4),.22+.12*rng(),.19*sin(a+1.4)))
      limb(fork,bud,.85*size,.47*size,3,.46,1,.48,.88,'point')
    }
  } else if (form === 'stag') {
    // The same stand seen from an arm's length or two: round branches that fork
    // near their ends.
    lathe(lean ? [[.70,-.22,.42,.52,.56]] : [[.66,-.26,.10,.16,.20],[.56,.24,.62,.44,.52]],5,V(),a => 1+.16*sin(2*a+1),1,lean ? -1.7 : 1.5)
    const mains = lean ? 8 : 10
    for (let i = 0; i < mains; i++) {
      const share = (i+.5)/mains, tilt = 1.46*sqrt(share), a = i*2.39996+.7*rng()
      const go = V(sin(tilt)*cos(a),cos(tilt)*.86,sin(tilt)*sin(a)), root = go.clone().multiplyScalar(.30), tip = go.clone().multiplyScalar(.84+.24*rng())
      tip.y += .06+.10*rng()
      limb(root,tip,.150,.100,3,.46,1,.50,.84+.14*cos(tilt))
      // One side branch or two, short and stout.
      for (const side of lean || i%3 ? [i%2 ? 1 : -1] : [-1,1]) {
        const b = a+side*(.75+.5*rng())/max(.55,sin(tilt)), t = min(1.5,tilt+.5*(rng()-.5)), from = root.clone().lerp(tip,.42+.18*rng())
        limb(from,V(sin(t)*cos(b),cos(t)+.16,sin(t)*sin(b)).multiplyScalar(.30+.16*rng()).add(from),.120,.05,3,.62,1,.68,.90+.10*cos(tilt),'point')
      }
    }
  } else if (form === 'net') {
    // Fire coral and gorgonians stand across the current, a net of branches
    // in one plane that looks at the open water.
    const face = V(0,.12,1)
    const grow = (from: T.Vector3, angle: number, long: number, r: number, left: number, along: number) => {
      const to = from.clone().add(V(sin(angle)*long,cos(angle)*long,.22*(rng()-.4)*long)), end = left ? along+.28 : 1
      if (left === (low ? 1 : 2)) limb(from,to.clone().lerp(from,-.25),r,.3*r,3,along,end,.45,.8,'point')
      else blade(from,to,r,face,along,end,.4+.5*along)
      if (left) for (const side of low ? [-1,0,1] : [-1,1]) grow(to.clone().lerp(from,.22),angle+side*(.34+.24*rng()),long*(.78+.26*rng()),.80*r,left-1,end)
    }
    for (const angle of low ? lean ? [-.62,.10,.74] : [-.80,-.26,.30,.86] : [-.98,-.46,.02,.48,1.0]) grow(V(.16*angle,-.12,-.06),angle+.12*(rng()-.5),low ? .58 : .42,low ? .070 : .052,low ? 1 : 2,.08)
  } else if (form === 'shelf') {
    // Turn the back down into the wall. Spend the corners on the exposed
    // lobes, where the pale growing tips catch light. The two faces of a
    // lighter mesh still have to bend by the same amount along the rim.
    const whole = !low && !lean, sides = low ? 7 : lean ? 10 : 13, wave = 6*rng(), first = position.length/3
    // Project the branchlets across the plate. Keep their coordinates
    // below the marker for bare limbs, including on the largest plates.
    const plate = (along: number, light: number) => put(along,light,2.8*(p.x-1),2.8*p.z)
    for (let under = 0; under < 2; under++) for (let k = 0; k < sides; k++) {
      const t = TAU*(k+.11*sin(2.4*k+wave))/sides, a = t+.49*cos(t)
      const rim = .98+.07*sin(2*a+wave)+.08*sin(3*a+2*wave)+.06*sin(8*a+wave)
      const outer = smooth((sin(a)+.83)/1.42)
      p.set(rim*cos(a),-.055+.31*outer+.033*sin(4*a+wave)+.025*sin(11*a),.32+.89*rim*sin(a))
      if (under && whole) p.y -= .065
      n.set(cos(a),under ? -.9 : 1.9,sin(a))
      plate(.24+(under && whole ? .47 : .76)*outer,under ? .26+.38*outer : .30+.70*outer)
    }
    const hub = first+2*sides
    p.set(0,.145,.15); n.set(0,1,.1); plate(.41,.69)
    p.set(0,-.21,-.19); n.set(0,-.9,.5); plate(.08,.26)
    for (let k = 0; k < sides; k++) index.push(first+k,hub,first+(k+1)%sides)
    for (let k = 0; k < sides; k++) index.push(first+sides+k,first+sides+(k+1)%sides,hub+1)
    if (whole) for (let k = 0; k < sides; k++) {
      const a = first+k, b = first+(k+1)%sides
      index.push(a,b,a+sides, a+sides,b,b+sides)
    }
  } else if (form === 'knoll') {
    // Massive corals have spread over the stone and end in it all round.
    const wave = 5*rng(), lump = (a: number, j: number) => 1+.15*sin(3*a+wave+j)+.10*sin(2*a-wave)
    lathe(low ? [[1.02,-.34,.10,0,.16],[.72,.24,.66,.6,.84]] : [[1.06,-.40,.10,0,.14],[.94,.04,.40,.35,.62],[.58,.34,.78,.85,.96]],low ? lean ? 5 : 6 : 9,V(),lump,1,low ? 1.5 : 1.3)
  } else if (form === 'mound') {
    // A few heads of unequal size that have grown into each other, like the
    // lobes of old Porites and the domes of a Pocillopora stand.
    const lump = (a: number, j: number) => 1+.13*sin(2*a+1.1)+.10*cos((low ? 2 : 3)*a+2.2*j)
    // One seen from afar is a single wider head.
    if (low && lean) lathe([[.98,-.10,.10,.05,.18],[.74,.48,.58,.72,.85]],5,V(),lump,1,1.42)
    else lathe([...foot,[.84,-.12,.10,.05,.16],[.66,.36,.62,.70,.84]],low ? 5 : lean ? 7 : 8,V(-.06,0,-.04),lump,1,1.36)
    for (const [x,z,r,h] of low ? lean ? [] : [[.60,.22,.44,.30],[-.34,.58,.42,.36]] : [[.56,.20,.44,.30],[-.24,.56,.42,.40],[-.30,-.56,.40,.28]])
      lathe(low ? [[r,-.20,.45,.55,.62]] : [[r,-.26,.12,.05,.14],[.74*r,h,.66,.70,.80]],low || lean ? 4 : 5,V(x,0,z),lump,1,low ? -(h+.42*r)/.20 : 1+.42*r/h)
  } else if (form === 'tuft') {
    // A clump of finger coral from a few metres off, with slimmer branches.
    lathe([...foot,[.80,-.12,.10,.10,.18],[.68,.42,.60,.62,.70]],7,V(),a => 1+.12*sin(2*a+1),1,1.42)
    const twigs = lean ? 12 : 15
    for (let i = 0; i < twigs; i++) {
      const share = (i+.5)/twigs, tilt = 1.42*sqrt(share), a = i*2.39996+.5*rng(), go = V(sin(tilt)*cos(a),cos(tilt)*.90,sin(tilt)*sin(a)), root = go.clone().multiplyScalar(.34)
      limb(root,go.multiplyScalar(.84+.16*rng()),.27,.07,3,.50,1,.56,.88+.12*cos(tilt),'point')
    }
  } else if (form === 'finger') {
    // A rounded clump of blunt fingers, all about as long.
    const wave = 4*rng(), lump = (a: number) => .80*(1+.10*sin(2*a+wave))
    lathe([...foot,[.84,-.12,.10,.20,.48],[.84,.50,.55,.80,.86]],7,V(),lump,1)
    for (let i = 0; i < 13; i++) {
      const share = (i+.4)/13, tilt = 1.42*sqrt(share), a = i*2.39996+.4*rng(), long = .92+.20*rng()
      const go = V(sin(tilt)*cos(a),cos(tilt)*.88,sin(tilt)*sin(a)), root = go.clone().multiplyScalar(.58)
      go.multiplyScalar(long).add(V(.12*(rng()-.5),.05,.12*(rng()-.5)))
      limb(root,go,.150,.120,low || lean ? 3 : 4,.45,1,.55,.86+.14*cos(tilt))
    }
  } else if (form === 'table') {
    // Level plates on a stalk that stands behind them. The rim is lobed.
    for (const [x,y,z,r] of low ? [[0,.34,.42,.92]] : [[0,.40,.45,.92],[.52,.20,.30,.55]]) {
      const hub = V(x,y,z), sides = low ? 12 : 17, wave = 6*rng()
      const lump = (a: number) => 1+.10*sin(2*a+wave)+.08*sin(3*a+2*wave)+.07*sin(5*a-wave)
      limb(V(.2*x,-.12,-.05),hub.clone().addScaledVector(up,-.05),.17*r,.12*r,3,.1,.3,.3,.5,'open')
      lathe(low ? [[r,.11,.8,1,1]] : [[r,.05,.7,1,1],[.55*r,.012,.97,.5,.92]],sides,hub,lump)
      lathe(low ? [[r,.045,-.6,.9,.55]] : [[r,.045,-.5,.95,.62],[.30*r,-.06,-.95,.2,.30]],sides,hub,lump)
    }
  } else if (form === 'fire') {
    // Net fire coral. Branches fork in one plane, set across the current.
    const grow = (from: T.Vector3, angle: number, long: number, r: number, left: number, along: number) => {
      const to = from.clone().add(V(sin(angle)*long,cos(angle)*long,.16*(rng()-.5)*long)), end = left ? along+.24 : 1
      limb(from,to,r,left ? .84*r : .4*r,3,along,end,.35+.6*along,.35+.6*min(1,end),left && !low ? 'open' : 'point')
      if (left) for (const side of [-1,1]) grow(to,angle+side*(.26+.24*rng()),long*(.70+.26*rng()),.84*r,left-1,end)
    }
    for (const angle of low ? [-.85,-.3,.25,.80] : [-1.05,-.52,0,.46,.98]) grow(V(.12*angle,-.05,0),angle+.14*(rng()-.5),low ? .55 : .38,low ? .085 : .050,low ? 1 : 2,.06)
  } else if (form === 'head') {
    // Massive corals grow a few millimetres a year into knolls and lobes.
    const wave = 5*rng(), lump = (a: number, j: number) => 1+.13*sin(3*a+wave+j)+.09*sin(5*a-wave)+.05*sin(8*a+2*j)
    lathe(low ? [[.94,-.12,.15,0,.30],[.94,.30,.50,.5,.82],[.52,.62,.86,.9,1]] : [...foot,[.92,-.14,.1,0,.20],[.98,.24,.42,.4,.70],[.62,.60,.80,.85,.98]],low ? 8 : 11,V(),lump,1)
  } else {
    // A soft coral stands on water pressure alone: a pale trunk that bears
    // bunches of polyps.
    limb(V(0,-.08,0),V(.02,.52,.03),.15,.09,3,0,.30,.5,.75,'open')
    const bunches = low ? 8 : 14
    for (let i = 0; i < bunches; i++) {
      const share = (i+.5)/bunches, tilt = 1.42*sqrt(share), a = i*2.39996+.5*rng(), r = (low ? .26 : .165)*(.8+.45*rng()), sides = low ? 4 : 5
      const heart = V(sin(tilt)*cos(a)*.62,.40+.50*cos(tilt)*(.85+.3*rng()),sin(tilt)*sin(a)*.62), first = position.length/3
      for (const [end,at] of [V(-heart.x*.6,-r,-heart.z*.6),V(0,1.05*r,0)].entries()) {
        p.copy(heart).add(at)
        n.copy(at)
        put(end ? 1 : .35,end ? 1 : .35)
      }
      for (let k = 0; k < sides; k++) {
        const angle = TAU*k/sides, w = r*(.85+.3*rng())
        p.set(heart.x+w*cos(angle),heart.y+.10*r*sin(2*angle),heart.z+w*sin(angle))
        n.set(cos(angle),.4,sin(angle))
        put(.78,.80)
        index.push(first,first+2+(k+1)%sides,first+2+k, first+1,first+2+k,first+2+(k+1)%sides)
      }
    }
  }
  // Every face looks outward, so that only the near side has to be drawn.
  for (let i = 0; i < index.length; i += 3) {
    const [a,b,c] = [index[i],index[i+1],index[i+2]]
    p.fromArray(position,3*a); u.fromArray(position,3*b).sub(p); v.fromArray(position,3*c).sub(p)
    d.fromArray(normal,3*a).add(n.fromArray(normal,3*b)).add(p.fromArray(normal,3*c))
    if (u.cross(v).dot(d) < 0) { index[i+1] = c; index[i+2] = b }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('growth',new T.Float32BufferAttribute(growth,2))
  g.setAttribute('bud',new T.Float32BufferAttribute(bud,2))
  g.setIndex(index)
  return g
}

const lipRange = 9, outerLip = 18
const dry = 'if(mirrorPass>.5&&p.y<-.01) discard;'
const material = (w) => new T.ShaderMaterial({
  uniforms: w.arch?.userData?.growth ? { ...w.sea.u, ...w.arch.userData.growth } : w.sea.u,
  // At the Blue Hole flat twigs are looked at from the line, from the swim above
  // and from the Gulf. Seen from behind they were not there.
  side: glare(w).PALE_GROUND ? T.DoubleSide : T.FrontSide,
  defines: { ...(w.zone == null && reefSites.includes(w.dive.site.id) ? { REEF_CREST: 1 } : glare(w)) },
  vertexShader: `
uniform float t,mirrorPass;
#ifdef PALE_GROUND
uniform float reefTop;
#endif
uniform sampler2D lightField;
attribute vec2 growth,bud;
attribute float kind;
varying vec3 P,N,G,flesh;
varying vec2 own,B,sunny,rough;
vec4 field(vec2 at){return textureLod(lightField,at,1.);}
vec2 lot(vec3 p){return fract(sin(vec2(dot(p,vec3(12.99,78.23,37.72)),dot(p,vec3(39.35,11.14,83.16))))*4375.85);}
void main(){
  G=vec3(kind,growth);
  B=bud.x>8.?bud:bud*(kind<.5?10.5:kind>3.5?6.2:4.6)*(1.+.8*smoothstep(.25,.9,length(instanceMatrix[0].xyz)));
  vec3 root=instanceMatrix[3].xyz,shape=position;
  #ifdef PALE_GROUND
  // One mould for hundreds of colonies. Each bends its branches and lobes in
  // its own way, the more the further out. Neighbours were plain copies.
  if(kind<1.5){
    vec2 bent=6.283*lot(root+5.);
    shape+=G.y*(kind<.5?vec3(.16,.13,.16):vec3(.08,.05,.08))*sin(2.7*position.zxy+vec3(bent,bent.x+bent.y));
    if(kind<.5&&root.y>-3.5){
      // A low cushion and a narrow branching head can spring from
      // the same stock. Keep the feet fixed, including on a slope.
      float crown=smoothstep(-.1,.46,position.y);
      float stock=.5+.5*cos(bent.x+2.*bent.y);
      shape.xz*=1.+crown*(.22-.32*stock);
      shape.y*=1.+crown*(.38*stock-.29);
    }
  }
  // Tables have a scalloped edge, with adjacent shelves curling in
  // different directions. Both surfaces still meet along the same rim.
  if(kind>.5&&kind<1.5){
    vec2 salt=lot(root+7.);
    vec2 fan=position.xz-vec2(0.,.36);
    float r=length(fan);
    float nick=sin(12.*fan.x+7.*salt.x)*sin(7.*fan.y+6.*salt.y);
    shape.xz+=fan*(.161*nick-.052);
    shape.y+=r*(.056*nick+.15*fan.x*(salt.y-.5));
  }
  // On the lip they come up out of the stone as a swimmer comes near. From the
  // line the rim there has gone into the water behind it.
  if(root.y>-3.5){
    float reach=mix(${lipRange}.,${outerLip}.,smoothstep(4.,11.,length(cameraPosition.xz)));
    shape*=1.-smoothstep(.68*reach,reach,distance(cameraPosition,root));
  }
  #endif
  vec4 at=instanceMatrix*vec4(shape,1.);
  P=at.xyz;
  // Neighbours are often one kind, spread from the same parent.
  own=lot(root);
  own.x=fract(lot(floor(root*.72+.8*sin(root.zxy))).x+.16*(own.x-.5));
  // Only the soft ones give way to the surge.
  if(G.x>3.5)P.xz+=G.y*G.y*length(instanceMatrix[1].xyz)*vec2(.10*sin(t*1.43+.89*P.z+.65*P.x),.07*cos(t*1.24+.65*P.x));
  N=mat3(instanceMatrix)*normal;
  // Uneven from one corner to the next, and one colour to a colony.
  rough=lot(root+3.1*position);
  float deep=step(.5,smoothstep(6.,17.,-root.y)+.3*(own.y-.5));
  if(kind<.5){
    // Mostly tan and cream clumps, some rose or lilac, with pale growing tips.
    flesh=own.x<.56?mix(vec3(.620,.410,.220),vec3(.800,.600,.380),own.y):own.x<.72?mix(vec3(.700,.270,.300),vec3(.740,.400,.440),own.y):
      own.x<.84?mix(vec3(.470,.390,.520),vec3(.560,.470,.560),own.y):mix(vec3(.500,.400,.180),vec3(.560,.480,.260),own.y);
  }else if(kind<1.5){
    flesh=own.x<.6?mix(vec3(.500,.340,.200),vec3(.620,.450,.280),own.y):mix(vec3(.440,.370,.210),vec3(.520,.390,.300),own.y);
  }else if(kind<2.5){
    // Fire coral is mustard with bare white tips. Below the reach of the
    // sun its place is taken by crimson and violet gorgonians.
    flesh=mix(mix(vec3(.600,.290,.060),vec3(.930,.560,.150),smoothstep(.1,.70,G.y)),own.x<.5?vec3(.640,.130,.170):vec3(.520,.220,.500),deep);
  }else if(kind<3.5){
    // Lobed Porites, lavender-grey or khaki, and brain corals.
    flesh=own.x<.42?mix(vec3(.540,.440,.460),vec3(.640,.560,.570),own.y):own.x<.84?mix(vec3(.600,.440,.270),vec3(.720,.570,.370),own.y):mix(vec3(.500,.470,.260),vec3(.600,.540,.330),own.y);
  }else{
    // In the bright shallows cream and pale green, further down the reds and
    // pinks of Dendronephthya.
    vec3 bright=own.x<.5?vec3(.780,.700,.520):vec3(.620,.680,.480);
    vec3 rich=own.x<.34?vec3(.660,.200,.230):own.x<.67?vec3(.780,.380,.230):vec3(.600,.310,.450);
    flesh=mix(bright,rich,step(.44,own.y+.55*smoothstep(3.5,9.,-root.y)-.25));
  }
  #ifdef PALE_GROUND
  float ledge=reefTop*smoothstep(-12.,-4.,root.y);
  vec3 chalk=mix(flesh,vec3(.38,.41,.39),.41);
  flesh=mix(flesh,chalk*mix(.44,.92,smoothstep(.08,.80,G.y)),ledge);
  G.z*=mix(1.,.72+.24*G.y,ledge);
  #endif
  // The corners of a coral lie close enough together to carry the moving
  // sunlight, the same patches and ripples as on the rock around it.
  vec2 hit=P.xz+P.y*vec2(.47,.26),uv=(P.xz+P.y*vec2(.37,.23))*.46;
  sunny.x=smoothstep(.32,.88,field(vec2(.92*hit.x+.39*hit.y,hit.y-.3*hit.x)*vec2(.058,.036)+vec2(.0047,-.0073)*t).a);
  vec2 a=field(uv+vec2(t*.033,t*.017)).rg,b=field(uv*1.4-vec2(t*.019,t*.028)+a*.034).rg;
  sunny.y=field(uv+b.gr*.049+vec2(-.013,.021)*t).r*.95+b.g*.65;
  // Corals never show in the mirror of the surface. Without a discard the
  // graphics chip shades only the nearest of many that overlap.
  gl_Position=mirrorPass>.5?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(P,1.);
}`, fragmentShader: common.replace(dry,'')+`
varying vec3 P,N,G,flesh;
varying vec2 own,B,sunny,rough;
#ifdef PALE_GROUND
uniform sampler2D livingStone;
uniform float grainReady,reefTop;
#endif
#define sunPatch(p) sunny.x
#define caustic(p) sunny.y
`+reefSkin+lipCover+`
void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  #ifdef DOUBLE_SIDED
  if(!gl_FrontFacing)n=-n;
  #endif
  vec3 face=abs(n);
  vec2 q=face.y>.6?P.xz:face.x>face.z?P.zy:P.xy;
  float pixel=max(length(dFdx(q)),length(dFdy(q))),near=1.-smoothstep(.0016,.0075,pixel);
  float cup=near>0.?noise(q*230.)*near+.5*(1.-near):.5,patch_=rough.x,tip=smoothstep(.66,1.,G.y);
  vec3 skin;
  // Fingers or lobes over the crown, each paler on top, with shade between.
  float fine=1.-smoothstep(.22,.8,length(fwidth(B))),knob=1.;
  if(B.x<8.&&fine>0.){
    // Knuckles of any size and outline. A dot in every cell of a grid made
    // knitted balls out of them.
    vec2 bent=1.25*B+.55*sin(B.yx*.9+7.*own)+19.*own;
    knob=smoothstep(.24,.72,.72*noise(bent)+.28*noise(bent*2.3+5.));
  }
  if(G.x<.5){
    float peak=B.x>8.?tip:knob;
    skin=mix(flesh*.42,flesh,smoothstep(.02,.55,G.y)*mix(.80,.56+.50*knob,fine)*(.72+.56*patch_));
    skin=mix(skin,mix(flesh,vec3(1.,.93,.82),.66),mix(.16,(B.x>8.?.62:.26)*smoothstep(.35,1.,peak),fine)*smoothstep(.2,.7,G.y));
    n=normalize(n+.55*fine*(knob-.4)*vec3(0.,1.,0.));
  }else if(G.x<1.5){
    // Branchlets a centimetre or two apart. Further off they run together.
    float broad=rough.y,clear=1.-smoothstep(.003,.012,pixel),twig=clear>0.?noise(P.xz*92.):.5;
    float whorl=pixel<.05?mix(noise(P.xz*vec2(17.,13.)+9.*own),.5,smoothstep(.015,.05,pixel)):.5;
    skin=flesh*(.40+.62*mix(broad,twig,.65*clear)+.40*whorl);
    skin=mix(skin,mix(flesh,vec3(.96,.88,.76),.62),smoothstep(.86,1.04,G.y+.16*(broad-.5)));
    if(clear>0.)n=normalize(n+clear*.5*vec3(twig-.5,0.,noise(P.zx*92.+7.)-.5));
  }else if(G.x<2.5){
    skin=mix(flesh,vec3(1.,.95,.80),.88*smoothstep(.74,1.,G.y)*(1.-smoothstep(6.,17.,-P.y)));
  }else if(G.x<3.5){
    float cells=own.x>.42?1.-smoothstep(.004,.018,pixel):0.,lobes=rough.y;
    skin=flesh*(.62+.40*lobes)*mix(.95,.91+.10*knob,fine);
    if(cells>0.){
      vec2 g=q*38.,f=fract(g+.6*vec2(noise(g*.7),noise(g*.7+5.)))-.5;
      skin*=mix(1.,.76+.45*smoothstep(.20,.50,length(f)),cells);
    }
    n=normalize(n+.45*(lobes-.5)*vec3(1.,0.,-1.)+.4*fine*(knob-.4)*vec3(0.,1.,0.));
  }else{
    skin=mix(mix(flesh,vec3(.93,.84,.80),.68),flesh*(.72+.6*(pixel<.01?noise(q*70.):.5)),smoothstep(.05,.42,G.y))*mix(1.,.66+.50*knob,fine);
    skin=mix(skin,mix(flesh,vec3(1.,.90,.86),.42),tip*(B.x*B.x+B.y*B.y>0.?.10:1.));
  }
  #ifdef PALE_GROUND
  bool table=G.x>.5&&G.x<1.5;
  float vein=grainReady*reefTop*(1.-smoothstep(6.,13.,distance(cameraPosition,P)))*smoothstep(-13.,-6.,P.y);
  if(vein>0.){
    vec3 weights=abs(n)*n*n;
    weights/=max(.001,weights.x+weights.y+weights.z);
    vec3 st=.35*P+vec3(own,own.x);
    vec3 crown=texture2D(livingStone,st.zy).rgb*weights.x
      +texture2D(livingStone,st.xz).rgb*weights.y
      +texture2D(livingStone,st.xy).rgb*weights.z;
    vec3 crust=skin*(.08+4.30*crown.g*crown.g)+.46*crown*crown;
    // Grow light tips on the exposed edge of the plate, with low
    // brown ridges further in.
    if(table){
      float buds=fine*(knob-.5);
      float edge=smoothstep(.81,1.06,G.y+.20*(crown.g-.38)+.27*buds);
      vec3 cap=mix(vec3(.55,.32,.16),vec3(.27,.31,.18),own.x);
      crust=mix(cap,vec3(.94,.86,.64),edge)*(.14+2.94*crown.g*crown.g);
    }
    skin=mix(skin,crust,vein);
  }
  // Irregular branchlets and gaps are still visible after the smallest
  // polyps disappear. Dampen both before they fall below a pixel.
  float nearWall=(1.-vein)*(1.-smoothstep(.006,.023,pixel))*smoothstep(-12.,-5.,P.y);
  if (nearWall>0.) {
    vec2 tree=vec2(P.x+.46*P.z,P.y-.79*P.z)*24.+own*7.;
    vec2 grains=vec2(noise(tree),noise(vec2(P.z-.74*P.x,P.x+.8*P.y)*38.+9.))-.5;
    float cavities=smoothstep(-.27,.24,grains.x+.64*grains.y);
    float edge=smoothstep(.18,.96,G.y);
    skin=mix(skin,mix(skin*.54,skin*1.28+vec3(.09,.09,.079)*edge,cavities),nearWall);
    n=normalize(n+nearWall*vec3(grains.y,grains.x,grains.x-grains.y)*.82);
  }
  if(table)skin*=1.+.62*fine*(knob-.5);
  #endif
  skin*=(.80+.36*patch_)*(.74+.52*cup);
  // Red goes first. Within a few metres of the surface it is all still there.
  skin*=mix(vec3(1.30,1.,.84),vec3(1.),smoothstep(4.5,15.,-P.y));
  n=normalize(n+.35*(cup-.5)*near*v);
  float web=G.x>3.5?.45*G.y:0.;
  vec3 c=submerged(daylit(skin,n,web,G.z*(.78+.22*smoothstep(0.,.5,dot(n,v)))));
  // Beside a swimmer in the shallows the sun rolls off before white, as it
  // does on the stone.
  float hot=max(.66,max(c.r,max(c.g,c.b)));
  c*=(.66+(hot-.66)/(1.+2.6*(hot-.66)))/hot;
  #ifdef REEF_CREST
  float lip=P.y>-5.2?lipCover(P):1.;
  if(lip<1.)c=mix(underwater(-v),c,lip);
  #endif
  gl_FragColor=vec4(c,1.);
}` })

// Reach of a colony in metres, how it leans, and the share it takes of the
// reef at a depth.
const span: Record<Form, [number, number]> = { finger: [.14,.38], table: [.28,.66], fire: [.26,.60], head: [.16,.44], soft: [.16,.40] }
const share = (depth: number): Record<Form, number> => {
  const fall = smooth((depth-6)/12)
  return { finger: mix(.44,.18,fall), table: mix(.13,.10,fall), fire: mix(.15,.14,fall), head: mix(.18,.16,fall), soft: mix(.10,.42,fall) }
}
// Walls that drop into the blue belong to branches, nets and plates.
const steep = (depth: number): Record<Form, number> => {
  const fall = smooth((depth-6)/12)
  return { finger: mix(.43,.24,fall), table: mix(.24,.18,fall), fire: mix(.18,.24,fall), head: mix(.05,.06,fall), soft: mix(.09,.28,fall) }
}
export const cover = (depth: number) => smooth((depth-1.2)/2.2)*(.07+.93*(1-smooth((depth-8)/13)))

// The small colonies a swimmer sees along the shallow rim can live
// above the start of the deeper stands. Leave the very top bare.
const shelfCover = (depth: number) => smooth((depth-1.05)/.8)

type Glance = { from: T.Vector3, along: T.Vector3 }
type Ask = { look?: (rng: () => number) => Glance, spot?: (rng: () => number, at: T.Vector3, normal: T.Vector3) => boolean, count: number, sectors: number, sector: (p: T.Vector3) => number, plain: (p: T.Vector3) => number, grow?: number, thicket?: (p: T.Vector3) => number, wall?: boolean, shelf?: boolean }
function plant(w, rock: number[], ask: Ask, taken: { pos: T.Vector3, reach: number }[], quiet: { pos: T.Vector3, reach: number }[], clear: (p: T.Vector3, reach: number) => boolean) {
  const rng = randGen(877+131*w.dive.site.id+7*(w.zone ?? 9)), list: (Planted & { matrix: T.Matrix4, sector: number, plain: number })[] = []
  const density = ask.shelf ? shelfCover : cover
  const cells = new Map<number, Planted[]>(), key = (x: number, y: number, z: number) => (floor(x)+64)*16384+(floor(y)+64)*128+floor(z)+64
  const normal = V(), at = V(), x = V(), y = V(), z = V(), out = V()
  for (let i = 0; i < 9*ask.count && list.length < ask.count; i++) {
    if (ask.spot) { if (!ask.spot(rng,at,normal)) continue } else {
    const ray = ask.look!(rng)
    const far = rockAhead(rock,ray.from,ray.along,normal)
    if (!(far < 40)) continue
    at.copy(ray.from).addScaledVector(ray.along,far)
    }
    const depth = -at.y, patchy = .55+.45*sin(1.7*at.x+.8*at.y+1.1*at.z)*sin(.9*at.z-1.3*at.y+.6*at.x)
    // Larvae settle where others have. Dense stands, with bare rock between.
    const stands = .28+.98*smooth((patchy-.20)/.46)
    if (normal.y < -.30 || rng() > density(depth)*(.45+.55*smooth((normal.y+.3)/.7))*stands) continue
    // Kinds grow in stands a metre or two across.
    const odds = (ask.wall ? steep : share)(depth), stand = sin(127.1*floor(.8*at.x+.4*at.y)+311.7*floor(.8*at.z-.5*at.y)+74.7*floor(.7*at.y))*4375.5
    const patch = stand-floor(stand), pick = rng() < .55 ? patch : rng()
    let form: Form = 'finger', sum = 0
    for (const f of forms) { sum += odds[f]; if (pick < sum) { form = f; break } }
    if (form === 'table' && normal.y > .97 && depth > 12) form = ask.wall ? 'finger' : 'head'
    // A bracket has no wall to grow from on level ground, and lay there like a leaf.
    if (ask.shelf) form = pick < .77 ? 'finger' : pick < .93 ? 'head' : 'fire'
    // Knolls only where a swimmer can come close enough to know them for corals.
    if (ask.wall && form === 'head' && ask.plain(at)) form = 'finger'
    const [least,most] = span[form]
    // Far from everybody a thicket of many colonies is drawn as one.
    let size = min(ask.shelf ? .52 : w.low ? 1.3 : 1.2,(least+(most-least)*rng()**1.7)*(ask.grow ?? 1)*(ask.thicket?.(at) ?? 1))
    if (ask.wall && form === 'table') size = min(size,.95)
    const near = quiet.reduce((d,o) => min(d,o.pos.distanceTo(at)-o.reach),9)
    // Small, low ones where fish pass close to the rock.
    if (near < 0) { if (form !== 'finger' && form !== 'head') form = rng() < .5 || ask.wall ? 'finger' : 'head'; size = min(size,.10+.05*rng()) }
    if (taken.some(o => o.pos.distanceTo(at) < o.reach+1.05*size) || !clear(at,size)) continue
    let crowded = false
    for (let dx = -1; dx <= 1 && !crowded; dx++) for (let dy = -1; dy <= 1 && !crowded; dy++) for (let dz = -1; dz <= 1 && !crowded; dz++)
      crowded = !!cells.get(key(at.x+dx,at.y+dy,at.z+dz))?.some(o => o.at.distanceToSquared(at) < ((o.form === form && form !== 'table' ? .37 : .47)*(o.size+size))**2)
    if (crowded) continue
    // Corals lean out of the rock and up into the light.
    out.set(normal.x,0,normal.z)
    if (out.lengthSq() < .01) out.set(cos(i),0,sin(i))
    out.normalize()
    // A crown that stood too upright on a wall held its lower side off the rock.
    const lean = (ask.wall ? { finger: 1.25, table: .12+.24*patch, fire: .60, head: 3, soft: 1.5 } : { finger: .85, table: .10, fire: .50, head: 1.35, soft: 1.3 })[form]
    y.copy(normal).multiplyScalar(lean).addScaledVector(up,.62).normalize()
    z.copy(out).addScaledVector(y,-out.dot(y)).normalize()
    if (form !== 'table') z.applyAxisAngle(y,form === 'fire' ? .9*(rng()-.5) : TAU*rng())
    const tall = min(1.3,size*(form === 'head' ? .62+.5*rng() : .86+.28*rng()))
    let width = size, reach = size
    if (ask.wall && form === 'table') {
      // Neighbours share the slope of their stand, but fan out to either
      // side. Vary their proportions without reseeding the rest of the wall.
      const spread = sin(4.3*at.x-7.1*at.y+2.3*at.z), sweep = tall/size-1
      z.applyAxisAngle(y,4*sweep)
      width *= .93+.14*spread
      reach *= .95+.67*sweep
    }
    x.crossVectors(y,z)
    const foot = ask.shelf ? .19 : form === 'head' || form === 'finger' || ask.wall ? .10 : .03
    const root = at.clone().addScaledVector(normal,-foot*size)
    const matrix = new T.Matrix4().makeBasis(x.clone().multiplyScalar(width),y.clone().multiplyScalar(tall),z.clone().multiplyScalar(reach)).setPosition(root)
    const one = { form, at: root, size, matrix, sector: ask.sector(root), plain: ask.plain(root) }
    list.push(one)
    const k = key(root.x,root.y,root.z)
    if (!cells.has(k)) cells.set(k,[])
    cells.get(k)!.push(one)
  }
  return list
}
// How far out the first rock stands, by bearing and depth. What lies behind it
// is out of sight from the line.
const bearing = (p: T.Vector3) => 64*floor(-2*max(-31,p.y))+min(63,floor((atan2(p.z,p.x)/TAU+.5)*64))
function nearest(meshes: T.Mesh[]) {
  const front = new Float32Array(64*64).fill(99), p = V()
  for (const { geometry: { attributes: { position } }, matrixWorld } of meshes) for (let i = 0; i < position.count; i++) {
    const y = position.getY(i)
    if (y > 0 || y < -31) continue
    const k = bearing(p.fromBufferAttribute(position,i).applyMatrix4(matrixWorld))
    front[k] = min(front[k],hypot(p.x,p.z))
  }
  return front
}
// The faces of a surface between two depths, picked by their size and by how
// much grows at that depth.
function faces(meshes: T.Mesh[], deepest: number, keep: (p: T.Vector3) => boolean, front: Float32Array, shelf = false) {
  const density = shelf ? shelfCover : cover
  const found: number[] = [], sums: number[] = [], a = V(), b = V(), c = V(), n = V()
  let sum = 0
  for (const { geometry: { index, attributes: { position } }, matrixWorld } of meshes) for (let i = 0; i < index!.count; i += 3) {
    const k = index!.getX(i), y = position.getY(k)
    if (y < deepest || y > (shelf ? -1 : -2)) continue
    a.fromBufferAttribute(position,k).applyMatrix4(matrixWorld)
    if (hypot(a.x,a.z) > front[bearing(a)]+1.1 || !keep(a)) continue
    b.fromBufferAttribute(position,index!.getX(i+1)).applyMatrix4(matrixWorld)
    c.fromBufferAttribute(position,index!.getX(i+2)).applyMatrix4(matrixWorld)
    found.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
    // Growth favours the open faces that a swimmer sees over the folds.
    n.crossVectors(b.sub(a),c.sub(a))
    sums.push(sum += (.12*n.length()+.25*abs(n.y)+abs(n.x*a.x+n.z*a.z)/hypot(a.x,a.z))*(.03+density(-a.y)**1.4))
  }
  return (rng: () => number, at: T.Vector3, normal: T.Vector3) => {
    const want = rng()*sum
    let lo = 0, hi = sums.length-1
    while (lo < hi) { const mid = (lo+hi) >> 1; if (sums[mid] < want) lo = mid+1; else hi = mid }
    let u = rng(), v = rng()
    if (u+v > 1) { u = 1-u; v = 1-v }
    a.fromArray(found,9*lo); b.fromArray(found,9*lo+3).sub(a); c.fromArray(found,9*lo+6).sub(a)
    at.copy(a).addScaledVector(b,u).addScaledVector(c,v)
    normal.crossVectors(b,c).normalize()
    // Level ground looks up and a wall looks at the line in the middle.
    if (abs(normal.y) > .5 ? normal.y < 0 : normal.x*at.x+normal.z*at.z > 0) normal.negate()
    return true
  }
}
// Shade the stone at the root on both halves of the optically split crest.
// A table shelters the rock just below it. Bake that into the same vertex
// light as the lip, so no shadow pass is needed during the dive.
function shadeCrown(rocks: T.Object3D[], wall: T.Mesh, crowns: Planted[]) {
  // The shelf roots are sampled down to 26 m. Keep that many rows distinct.
  const key = (x: number,y: number,z: number) => (floor(x)*128+floor(z))*32+floor(y)
  const neighbours = new Map<number,{ at: T.Vector3, radiusSq: number }[]>()
  let bottom = 0
  for (const c of crowns) {
    const table = c.form === 'table', at = table ? c.at.clone().addScaledVector(up,-.22*c.size) : c.at
    const { x,y,z } = at, r = (table ? .64 : .8)*c.size+.34, foot = { at, radiusSq: r*r }
    bottom = min(bottom,y-r)
    for(let i=floor(x-r);i<=x+r;i++) for(let k=floor(z-r);k<=z+r;k++) for(let j=floor(y-r);j<=y+r;j++) {
      const cell=key(i,j,k)
      if (!neighbours.has(cell)) neighbours.set(cell,[])
      neighbours.get(cell)!.push(foot)
    }
  }
  const at=V()
  for (const o of new Set(rocks)) if (o instanceof T.Mesh && (o === wall || ['Refracting rim','Saddle','Arch limestone'].includes(o.name))) {
    const {position,lightAccess}=o.geometry.attributes
    for(let i=0;i<position.count;i++){
      if (position.getY(i)<bottom) continue
      at.fromBufferAttribute(position,i).applyMatrix4(o.matrixWorld)
      const row=neighbours.get(key(at.x,at.y,at.z))
      if(!row) continue
      let shade=0
      for(const c of row) shade=max(shade,smooth(1-at.distanceToSquared(c.at)/c.radiusSq))
      lightAccess.setX(i,lightAccess.getX(i)*(1-.81*shade))
    }
  }
}
// A sector draws each shape once, and all of them share a shader. Close to
// where people swim every form has a shape of its own. Elsewhere the rounded
// ones share the mound, and so does a near sector until somebody comes close.
// At the Blue Hole, with corals all round, those at middle distance and the
// ones across the shaft are leaner still, as all of them are on Low.
function raise(w, list: ReturnType<typeof plant>, sectors: number, swap = 0, lip: ReturnType<typeof plant> = []) {
  const reef = group(w.scene), skin = material(w), shapes = new Map<string, T.BufferGeometry>()
  reef.name = 'Living reef'
  const field = (own: ReturnType<typeof plant>, shape: Shape, plain: number) => {
    const key = shape+plain, base = shapes.get(key) ?? colony(shape,plain > (shape === 'mound' || shape === 'table' && !w.low && !swap || swap && !w.low && walls.includes(shape) ? 1 : 0),swap > 0 && (shape === 'bush' ? w.low && plain > 2 : w.low || plain === 1 || plain > 2))
    shapes.set(key,base)
    // The buffers of a shape are shared. Only the list of kinds is new.
    const g = new T.BufferGeometry().setIndex(base.index)
    for (const [name,part] of Object.entries(base.attributes)) g.setAttribute(name,part)
    g.setAttribute('kind',new T.InstancedBufferAttribute(Float32Array.from(own,o => forms.indexOf(seen(shape,o.form))),1))
    const mesh = new T.InstancedMesh(g,skin,own.length), m = new T.Matrix4()
    own.forEach((o,i) => mesh.setMatrixAt(i,shape === 'mound' && o.form === 'table' ? m.multiplyMatrices(o.matrix,flat) : o.matrix))
    mesh.name = 'Living '+shape
    mesh.userData.forms = [...new Set(own.map(o => seen(shape,o.form)))]
    // Detail seen by a swimmer surrounds the whole shaft. Only pack
    // batches of one kind, so the instanced pigment never changes owner.
    // Allow for the bent tips, the surge and growth out of the rock.
    if (swap && !plain && own.length >= 18 && mesh.userData.forms.length === 1) mesh.userData.sceneryMargin = .55
    // After the rock, which hides the far side of every coral.
    mesh.renderOrder = 1
    mesh.computeBoundingSphere()
    return mesh
  }
  // Which shape stands for a form at this distance.
  const shape = (form: Form, plain: number): Shape => swap ? form === 'table' ? 'shelf' : form === 'head' && !(plain && w.low) ? 'knoll' : !plain && !(w.low && form === 'fire') ? form === 'finger' ? 'stag' : form : form === 'fire' ? 'net' : 'bush' : !plain ? form : w.low ? 'mound' : form === 'fire' || form === 'table' ? form : form === 'finger' && plain === 1 ? 'tuft' : 'mound'
  const fields = (own: ReturnType<typeof plant>, plain: number) => [...new Set(own.map(o => shape(o.form,plain)))].map(one => field(own.filter(o => shape(o.form,plain) === one),one,plain))
  // Keep the same silhouettes throughout a swim, including a face-down
  // release and return at the buoy. Only a line dive needs the lighter reef.
  const swim = () => !!(w.dive.drift || w.dive.snorkel && snorkelPose(w.dive).prone)
  if (lip.length) {
    const edge = new T.Group()
    edge.name = 'Corals on the lip'
    // A smaller group in front can be visible while a whole bank across
    // the shaft has shrunk to zero. Omit even small batches beyond the
    // shader's outer limit. Each field here has a single kind of pigment.
    const crowns = lip.filter(o => o.form === 'finger')
    const patches = fields(lip.filter(o => o.form !== 'finger'),0)
    if (crowns.length) patches.push(field(crowns,'cluster',0))
    for (const mesh of patches) {
      if (mesh.userData.forms.length === 1) {
        mesh.userData.sceneryMargin = .55
        mesh.userData.detailRange = outerLip
      }
      edge.add(mesh)
    }
    const lod = new T.LOD().addLevel(new T.Group(),0).addLevel(edge,1e9)
    // Skip this batch only while the vertex shader has shrunk every
    // colony into the rock. The lens can be metres behind the swimmer.
    const eye = V()
    lod.update = camera => {
      eye.setFromMatrixPosition(camera.matrixWorld)
      const reach = mix(lipRange,outerLip,smooth((hypot(eye.x,eye.z)-4)/7))
      edge.visible = swim() && lip.some(o => o.at.distanceToSquared(eye) < reach**2)
      lod.levels[0].object.visible = !edge.visible
    }
    edge.visible = false
    reef.add(lod)
  }
  for (let s = 0; s < sectors; s++) for (const plain of [0,1,2,3]) {
    const own = list.filter(o => o.sector === s && o.plain === plain)
    if (!own.length) continue
    // What a swimmer passes over beyond the Saddle is drawn in full only while
    // somebody is out there. From the line it is the far side of the shaft.
    const beside = plain && swap ? own.filter(o => {
      // A Low stand represents several colonies. The large stands beyond
      // the 15 m swimming radius can still fill much of the view.
      const range = hypot(max(0,hypot(o.at.x,o.at.z)-15),o.at.y)
      return (o.at.y > -7.5 && range < (w.low ? 6.5 : 5.5)) ||
        (w.low && o.at.y > -12 && range < 9.5*o.size)
    }) : []
    if (plain && !beside.length || !swap) { reef.add(...fields(own,plain)); continue }
    const lod = new T.LOD()
    for (const o of own) lod.position.addScaledVector(o.at,1/own.length)
    lod.update = camera => {
      lod.levels[1].distance = swim() ? 99 : plain ? 0 : swap
      T.LOD.prototype.update.call(lod,camera)
    }
    for (const [level,distance] of [[0,0],[plain || (w.low ? 3 : 1),plain ? 0 : swap]]) {
      const part = new T.Group()
      if (plain && !level) part.add(...fields(beside,0),...fields(own.filter(o => !beside.includes(o)),plain))
      else part.add(...fields(own,level))
      // Every coral already has its place in the world.
      part.position.copy(lod.position).negate()
      lod.addLevel(part,distance,.06)
    }
    reef.add(lod)
  }
  return reef
}
// A lump cannot be fire coral, nor a bush a massive one.
const seen = (shape: Shape, form: Form): Form => shape === 'mound' && form === 'fire' || shape === 'bush' && form === 'head' ? 'finger' : form
const walls: Shape[] = ['bush','net','shelf','knoll']
// A plate, for a mound that stands in for a table.
const flat = new T.Matrix4().makeScale(1,.26,.92).setPosition(0,.07,.12)

export function livingReef(w, formation?: any) {
  const { low, zone, dive: { site } } = w, life = w.residents
  if (zone == null ? !livingSites.includes(site.id) : zone !== 1) return
  // Room for the animals that live here, and for their own corals.
  const taken = [...life?.taken ?? [],...(life?.colonies ?? []).map(o => ({ pos: o.at, reach: 1.1*o.size }))]
  const quiet = (life?.sights ?? []).filter(o => o.key === 'goldie').map(o => ({ pos: o.home, reach: 1.5 }))
  // Where the lens waits beside the bank for the shark to come round. The
  // plate of a table reaches well past the length that it is spaced by.
  if (zone === 1) taken.push({ pos: V(-7.85,-8.6,4.35), reach: 1.05 })
  let rocks: T.Object3D[] = life?.rocks ?? []
  if (site.id === 1 && zone == null) {
    // The corals stand on the stone itself, in place of loose shelves.
    const m = new T.Matrix4(), loose: T.InstancedMesh = formation!.rocks
    let kept = 0
    for (let i = 0; i < loose.count; i++) { loose.getMatrixAt(i,m); if (m.elements[13] < -17) loose.setMatrixAt(kept++,m) }
    loose.count = kept
    for (const fringe of loose.children) fringe.visible = false
    for (const name of ['Saddle shelves','Saddle heads']) { const part = w.arch.getObjectByName(name); if (part) part.visible = false }
    rocks = [formation!.wall,...formation!.wall.children,...['Saddle','Refracting rim','Arch limestone'].map(n => w.arch.getObjectByName(n)),...rocks]
  }
  let list: ReturnType<typeof plant>, lip: ReturnType<typeof plant> | undefined, sectors = 1
  // The residents have already moved most of the rock into the world.
  const placed: Map<string, Float32Array> = life?.placed ?? new Map()
  if (zone === 1) {
    // Both banks of the channel, and the bommies on them.
    const rock = indexed(rockAround(rocks,V(0,-8,0),23,placed))
    sectors = 6
    // The turtle, the shark and the ray keep the water they swim through.
    const paths = rounds(zone)
    list = plant(w,rock,{ count: low ? 1700 : 3300, sectors, sector: p => 2*min(2,max(0,floor((p.x+22)/15)))+ +(p.z > 0),
      plain: p => abs(p.x) > 14 || abs(p.z) > 11 ? low ? 2 : 1 : 0, grow: low ? 1.3 : 1.2,
      look: rng => { const side = rng() < .5 ? -1 : 1, x = 42*(rng()-.5), z = side*(1.8+13*rng()**1.3)-2.2*sin(.24*x+zone); return { from: V(x,-2.2,z-side*2.4), along: V(.25*(rng()-.5),-.86,side*.45).normalize() } } },taken,quiet,
      (p,reach) => !paths.some(o => o.distanceToPoint(p) < 1.05*reach+.06))
  } else if (site.id === 1) {
    // All round the shaft. The Saddle is what a swimmer comes close to.
    const saddle = atan2(-.809,.588), off = (p: T.Vector3) => atan2(sin(atan2(p.x,p.z)-saddle),cos(atan2(p.x,p.z)-saddle))
    w.scene.updateMatrixWorld(true)
    const deepest = low ? -14 : -26, front = nearest(rocks as T.Mesh[]), near = faces(rocks as T.Mesh[],deepest,p => abs(off(p)) < .95 && hypot(p.x,p.z) < 17,front), round = faces(rocks as T.Mesh[],deepest,p => abs(off(p)) >= .95 && hypot(p.x,p.z) < 26,front)
    sectors = low ? 1 : 7
    const inner = (p: T.Vector3) => abs(off(p)) < .52 && p.y > -10.5
    const ask: Ask = { count: low ? 250 : 2900, sectors, sector: p => inner(p) || low ? 0 : abs(off(p)) < 1.05 ? off(p) > 0 ? 1 : 2 : 3+min(3,floor(((off(p)+TAU)%TAU-1.05)/(TAU-2.1)*4)), plain: p => inner(p) ? 0 : !low && abs(off(p)) < 1.05 ? 1 : !low && abs(off(p)) < (PI+1.05)/2 ? 2 : 3, grow: 1.42, thicket: p => abs(off(p)) < 1.05 ? low ? 1.9 : 1.12 : low ? 3.2 : 1.75, wall: true,
      spot: (rng,at,normal) => (rng() < .5 ? near : round)(rng,at,normal) }
    list = plant(w,[],ask,taken,quiet,p => p.y < -3.6 && !(low && inner(p)))
    if (low) list.push(...plant(w,[],{ ...ask, count: 330, grow: 1.42, spot: near },taken,quiet,p => p.y < -3.6 && inner(p)))
    // Bare, the lip was one hard ridge to whoever swims along it.
    const out = faces(rocks as T.Mesh[],-4,p => hypot(p.x,p.z) < 21 && abs(off(p)) < 1.52,new Float32Array(64*64).fill(99),true)
    lip = plant(w,[],{ ...ask, count: low ? 309 : 471, grow: 1.91, thicket: undefined, shelf: true, sector: () => 0, plain: () => 0, spot: out },taken,quiet,(p,reach) => p.y > -3.4 && p.y+1.1*reach < -1.05)
    shadeCrown(rocks,formation!.wall,lip.concat(list.filter(o => o.form === 'table')))
  } else {
    const rock = indexed(rockAround(rocks,V(-2,-11,7),19,placed,true))
    sectors = 3
    list = plant(w,rock,{ count: low ? 460 : 1350, sectors, sector: p => min(2,max(0,floor((p.x+15)/10))), plain: p => hypot(p.x,p.z) > (low ? 6.4 : 5.2) || p.y < -18 ? low || abs(p.x) > 9 ? 2 : 1 : 0, grow: low ? 1.6 : 1.46,
      look: rng => { const x = 29*(rng()-.5), y = -1.4-22*rng()**1.8; return { from: V(x,y+2,1.5), along: V(.3*(rng()-.5),-.25-.5*rng(),1).normalize() } } },taken,quiet,
      // Nothing reaches over the camera's rail.
      (p,reach) => p.z-1.1*reach > 3.75 && p.y+reach < -.9)
  }
  // Nobody else asks. The corners don't have to stay for the whole dive.
  placed.clear()
  const reef = raise(w,list,sectors,site.id === 1 && zone == null ? 8 : 0,lip)
  return { reef, colonies: list as Planted[] }
}
