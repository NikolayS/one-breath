// An outcrop of old coral heads with a deep crevice under its brow. The
// rock is lit and coloured like the reef it grows from. The origin is the
// middle of the opening and +Z points out of it, so a tenant shares its frame.
import * as T from 'three'
import { mesh } from './ocean.ts'

const { sin, cos, max, min, sqrt, abs } = Math
const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b)
const mix = T.MathUtils.lerp

export type Den = {
  // Metres: how far the rock stands out, its reach above and below the
  // opening, and half the width, half the height and depth of the opening.
  radius: number, above: number, below: number, width: number, height: number, depth: number
  // The crack thins out towards one side, this many times as far, and
  // climbs as it goes.
  tail: number, climb: number
  // Half the angle covered round the vertical axis, and the spread of the
  // foot. A foot of zero tapers back into a wall.
  sweep: number, foot: number, seed: number
  // How much further uneven shoulders run out to either side. A head that
  // is seen from above would otherwise be round.
  shoulders?: number
  // How much daylight reaches the stone. Where bleached rock throws it about
  // the opening has to be darker still, or nobody would notice it.
  light?: number
}

function noise3(seed: number) {
  const hash = (x: number, y: number, z: number) => {
    let n = Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(z,1274126177)^Math.imul(seed,144665)
    n = Math.imul(n^n>>>13,1103515245)
    return ((n^n>>>16)>>>0)/4294967296
  }
  return (x: number, y: number, z: number) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
    const f = (t: number) => t*t*(3-2*t), a = f(x-i), b = f(y-j), c = f(z-k)
    const row = (dy: number, dz: number) => mix(hash(i,j+dy,k+dz),hash(i+1,j+dy,k+dz),a)
    return 2*mix(mix(row(0,0),row(1,0),b),mix(row(0,1),row(1,1),b),c)-1
  }
}

// Down the face, over the brow, into the pocket and out along the sill.
// v, distance from the axis in radii, height, light. Heights beyond the
// lips are shares of the reach above or below the opening.
const face = [
  [0,.02,1,1.05],[.07,.34,.97,1.05],[.15,.66,.82,1.04],[.23,.88,.60,1.02],[.31,1.00,.36,1.],[.37,1.05,.15,.98],
]
const foot = [[.72,1.09,.09,1.],[.78,1.10,.26,.97],[.84,1.02,.46,.94],[.90,.82,.67,.90],[.955,.50,.86,.84],[1,.08,1,.80]]
// Rows crowd round the lips. The stone turns there in a few centimetres.
const tall = [0,.03,.06,.09,.12,.15,.18,.21,.24,.27,.30,.33,.355,.38,.40,.415,.428,.44,.45,.46,.47,.485,.50,.515,.53,.545,.56,.575,.59,.605,.62,
  .635,.647,.657,.667,.677,.69,.705,.72,.74,.76,.78,.80,.82,.84,.86,.88,.90,.925,.95,.975,1]
const brief = tall.filter((v,i) => i === 0 || i === tall.length-1 || (v > .38 && v < .70 ? i%3 !== 0 : i%2 === 0))

function outcrop(o: Den, low: boolean) {
  const columns = low ? 26 : 48, levels = low ? brief : tall, rows = levels.length-1
  const position: number[] = [], light: number[] = [], index: number[] = []
  const rough = noise3(o.seed), half = Math.asin(min(.95,o.width/o.radius))
  const spline = (table: number[][], v: number) => {
    let i = 1
    while (i < table.length-1 && table[i][0] < v) i++
    const a = table[max(0,i-2)], b = table[i-1], c = table[i], d = table[min(table.length-1,i+1)]
    // The rows are far from evenly spaced, so weigh the slopes by distance.
    const span = c[0]-b[0], k = T.MathUtils.clamp((v-b[0])/span,0,1)
    return b.map((_,n) => {
      const enter = (c[n]-a[n])/(c[0]-a[0])*span, leave = (d[n]-b[n])/(d[0]-b[0])*span
      return b[n]+k*(enter+k*(3*(c[n]-b[n])-2*enter-leave+k*(2*(b[n]-c[n])+enter+leave)))
    })
  }
  const deep = o.depth/o.radius
  for (let i = 0; i <= columns; i++) {
    // Columns gather round the opening.
    const u = 2*i/columns-1, theta = o.sweep*(.42*u+.58*u**3)
    const across = min(1,theta < 0 ? -theta/half : theta/(half*o.tail))
    const open = theta < 0 ? sqrt(1-across*across) : (1-across*across)**1.35
    const broad = 1+(o.shoulders ?? 0)*smooth(2.2*half,1.5,abs(theta))*(1+.9*rough(theta*1.3,5.1,.7))
    const wander = .20*o.height*rough(theta*3.1,1.7,4.2)+o.climb*smooth(.4*half,2.4*half,theta)*theta*o.radius
    const pocket = smooth(0,.10,open)*open**.6
    // Broken stone, not lips: neither edge runs smooth for more than a hand.
    const brow = o.height*open*(1+.16*rough(theta*5.3,8.1,2.2)+.26*rough(theta*9.7,2.9,8.8))+wander
    const sill = -o.height*open*(1+.16*rough(theta*4.7,3.3,6.4)+.17*rough(theta*8.3,6.2,1.9))+wander
    const jut = .050*rough(theta*6.7,9.4,1.3)+.030*rough(theta*12.1,4.4,7.7), shelf = .060*rough(theta*5.9,1.2,3.6)+.035*rough(theta*11.3,7.1,5.2)
    // Away from the opening the same rows spread over unbroken rock.
    const closed = (v: number) => mix(o.above*.15,-o.below*.09,(v-.37)/.35)
    // The shade reaches further into the corners than the opening does.
    const row = (v: number, r: number, y: number, a: number) => [v,mix(1.07,r,pocket),mix(closed(v),y,pocket**.7),mix(.98,a,pocket**.45)]
    const lipped = [
      // The brow is a ledge with a sharp edge and a flat underside. The sill
      // runs out like a step before the rock falls away.
      [.31,1.00,o.above*.36,1.],row(.37,1.055+jut,brow+.118,1.),row(.40,1.092+jut,brow+.062,.97),row(.42,1.100+jut,brow+.022,.84),row(.44,1.068+jut,brow+.002,.50),
      row(.46,.995+.5*jut,brow,.36),row(.50,1.07-deep*.42,brow*.86,.15),row(.53,1.07-deep*.80,brow*.55,.040),row(.56,1.07-deep,.02,.018),
      row(.59,1.07-deep*.82,sill*.62,.045),row(.63,1.07-deep*.36,sill*.95,.25),row(.655,1.030,sill,.56),row(.675,1.098+shelf,sill-.014,.88),
      row(.70,1.128+shelf,sill-.050,1.),row(.72,1.118+shelf,sill-.105,.96),[.78,1.10,-o.below*.26,.94],
    ]
    for (let j = 0; j <= rows; j++) {
      const v = levels[j]
      let r: number, y: number, a: number
      if (v < .31) {
        const p = spline(face,v)
        r = p[1]; y = p[2]*o.above; a = p[3]
      } else if (v > .78) {
        const p = spline(foot,v), spread = smooth(.78,1,v)
        r = mix(p[1],1.10+.18*spread,o.foot); y = -p[2]*o.below; a = p[3]
      } else [,r,y,a] = spline(lipped,v)
      const inside = pocket*smooth(.40,.46,v)*(1-smooth(.655,.72,v))
      const x = sin(theta)*r*o.radius, z = cos(theta)*r*o.radius
      // Rounded heads with creases where they grew together, then knobs and
      // grain. The stone is smoother where the tenant lies.
      const head = abs(rough(x*1.65+3,y*1.9,z*1.65)), knob = abs(rough(x*4.1,y*4.7+7,z*4.1))
      const lump = .62*(head-.34)+.17*(knob-.34)+.050*rough(x*8.3,y*9.1,z*8.3+2)+.020*rough(x*19,y*21+3,z*19)
      const ledge = .050*sin(y*7.5+2.6*rough(x*1.3,y,z*1.3)+o.seed)
      const swell = (lump+ledge*(1-inside))*(1-.80*inside)*smooth(0,.10,v)
      const out = r+swell/o.radius*(1-.75*(1-o.foot)*smooth(.88,1,v))
      position.push(sin(theta)*out*o.radius*broad,y+.05*rough(x*2.7,y*2.7+5,z*2.7)*(1-inside),cos(theta)*out*o.radius)
      // Creases and hollows hold less light. The brow shades the sill.
      const crease = (1-.42*(1-smooth(0,.20,head)))*(1-.26*(1-smooth(0,.24,knob)))
      light.push((o.light ? o.light*(1-.74*inside) : 1)*T.MathUtils.clamp(a*mix(crease*(1+.55*lump),1,inside),max(.012,.44*(1-smooth(0,.4,inside))),1.15))
      if (i && j) {
        const k = i*(rows+1)+j
        index.push(k-rows-2,k-rows-1,k-1, k-1,k-rows-1,k)
      }
    }
  }
  // The deformed axis is metres behind the opening. Bring it to the front.
  for (let i = 2; i < position.length; i += 3) position[i] -= o.radius
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('lightAccess',new T.Float32BufferAttribute(light,1))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// The stone a tenant lies on, `lean` metres from the middle: its height just
// inside the lip of the sill, and a function that takes the daylight off the
// rock under a body. `spine` holds points along that body, `reach` is how
// thick it is.
export function underneath(rock: T.Mesh, o: Den, lean = 0) {
  const { position: p, lightAccess: light } = rock.geometry.attributes as Record<string, T.BufferAttribute>
  const open = Float32Array.from(light.array), near: number[] = []
  let height = -o.height
  for (let i = 0, found = -Infinity; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    if (y > .6*o.height || y < -.55*o.below || abs(x) > 2.1*o.width || z < -.7*o.depth || z > .62) continue
    near.push(i)
    if (y < -.3*o.height && y > -2.4*o.height && abs(x-lean) < .24*o.width && abs(z+.05) < .13) height = found = max(found,y)
  }
  light.setUsage(T.DynamicDrawUsage)
  // The key light of the reef, seen from the den.
  const sun = new T.Vector3(-.47,1,-.26).transformDirection(rock.matrixWorld.clone().invert())
  return { height, shade(spine: T.Vector3[], count: number, reach: number) {
    for (const i of near) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      let clear = 1
      for (let j = 0; j < 2*count-1; j++) {
        // Joints, and the points half way between them.
        const a = spine[j>>1], b = spine[j+1>>1], dx = (a.x+b.x)/2-x, dy = (a.y+b.y)/2-y, dz = (a.z+b.z)/2-z
        const up = dx*sun.x+dy*sun.y+dz*sun.z
        if (up < 0) continue
        const beside = sqrt(max(0,dx*dx+dy*dy+dz*dz-up*up)), blur = .30*reach+.42*up
        // Tight and dark where the body touches, wide and faint further down.
        clear = min(clear,1-(.80-.62*smooth(0,5.5*reach,up-reach))*(1-smooth(reach-blur,reach+blur,beside)))
      }
      light.array[i] = open[i]*clear
    }
    light.needsUpdate = true
  } }
}

// Rock in the same material as the reef around it.
export function reefDen(parent: T.Object3D, o: Den, low: boolean, material: T.ShaderMaterial) {
  const rock = mesh(parent,outcrop(o,low),material)
  rock.name = 'Reef den'
  rock.renderOrder = 5
  return rock
}
