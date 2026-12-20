// Water-level detail for the four open jungle basins. The atlas supplies
// the higher forest. Everything here is in metres and reflects in the water.
import * as T from './assets/three.module.min.js'
import { V, common, mesh, randGen } from './ocean.js'
import { bankRadius } from './drift.js'
import { domeOptics } from './wave-optics.js'

const { PI, cos, sin, pow } = Math
const tau = 2 * PI
const stone = 0,
  wood = 1,
  foliage = 2,
  fallen = 3
const vert = `
uniform float t;
attribute vec2 species;
varying vec3 P,N;
varying vec2 leaf,kind;
void main(){
  P=position;
  N=normal;
  kind=species;
  leaf=uv;
  if(kind.x>2.5){
    float bob=t*.71+kind.y*23.;
    P.xz+=vec2(.084*sin(bob),.045*cos(.8*bob));
    P.y+=.004*sin(2.*bob);
  }else if(kind.x>1.5){
    float wind=sin(P.x*.74+P.z*.97+t*1.14)+.37*sin(2.61*t+P.z*4.);
    P.x+=.014*wind*leaf.y*leaf.y;
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const frag =
  common +
  domeOptics +
  `
varying vec3 P,N;
varying vec2 leaf,kind;
void main(){
  vec3 n=normalize(N), v=normalize(cameraPosition-P);
  // Match the wet half of the split-level lens. The submerged cliff
  // continues below the tree roots. Showing the dry bank there too
  // cuts a solid ring across the skylight just after a duck dive.
  if(mirrorPass<.5 && domeLine(-v)<0.)discard;
  if(kind.x>2.5 && distance(cameraPosition,P)<.35)discard;
  if(dot(n,v)<0.)n=-n;
  vec3 sun=normalize(vec3(-.55,.76,.25));
  vec2 q=P.xz+vec2(.27,1.27)*P.y;
  float shade=noise(q*1.75+.023*sin(t*.52))+.43*noise(q*5.6+t*.019)+.2*noise(q*24.);
  float shaft=smoothstep(.917,1.12,shade);
  float key=max(0.,dot(sun,n));
  float rim=pow(1.-abs(dot(n,v)),3.);
  vec3 paint;
  if(kind.x<1.5){
    float crag=noise(q*12.)+.49*noise(q*54.)+.276*noise(q*164.);
    float speck=noise(q*271.);
    float green=noise(q*5.3)+.45*noise(q*41.)+.27*crag;
    if(kind.x<.5){
      float ledge=noise(vec2(leaf.x*4.,P.y*44.)+crag*.36);
      paint=mix(vec3(.119,.109,.078),vec3(.446,.372,.278),smoothstep(.46,1.6,crag+.4*ledge));
      paint*=.46+.52*ledge+.29*speck;
    }else{
      float grain=noise(vec2(leaf.x*29.,leaf.y*12.+P.y*2.)+.33*crag);
      paint=mix(vec3(.152,.101,.073),vec3(.479,.383,.265),.12+.8*kind.y);
      paint*=.32+.97*grain+.31*speck;
    }
    float moss=smoothstep(.86,1.14,green+.24*n.y)*smoothstep(.0,.191,P.y)*(1.-smoothstep(.3,2.3,P.y));
    paint=mix(paint,mix(vec3(.083,.132,.035),vec3(.363,.442,.081),speck)*crag,moss);
    float wet=1.-smoothstep(.0,.105,P.y+.045*crag);
    paint*=(.46+.22*n.y+key*(.38+shaft*.73))*(1.-.49*wet);
    paint+=vec3(.17,.21,.22)*(rim+.28*speck)*wet;
  }else{
    float pale=kind.y;
    paint=mix(vec3(.047,.147,.083),vec3(.392,.521,.117),pale);
    if(kind.x>2.5)paint=mix(vec3(.23,.26,.07),vec3(.71,.392,.115),pale);
    float edge=abs(leaf.x);
    float grain=noise(q*149.);
    float rib=1.-smoothstep(.009,.058,edge);
    float vein=fract(leaf.y*12.-edge*2.+.11*grain);
    paint*=.79+.22*grain+.13*vein+.14*smoothstep(.83,.96,vein)+.32*rib;
    paint*=.57+.49*leaf.y;
    paint*=.63+.34*key+shaft*(.6+key*.6);
    float sheen=pow(max(.0,dot(reflect(-v,n),sun)),12.);
    paint+=vec3(.75,.97,.72)*(.057*rim+.18*sheen+.045*rib);
  }
  float grove=smoothstep(.45,4.15,length(P.xz)-shoreRadius);
  paint*=mix(vec3(.79,.9,.95),vec3(1.13,1.04,.83),shaft);
  paint*=1.-grove*(.42-.3*smoothstep(.6,3.5,P.y));
  paint*=1.-.78*dusk;
  paint=mix(paint,vec3(.049,.101,.082)*(1.-.69*dusk),smoothstep(4.,18.,length(cameraPosition-P))*.45);
  // The upper half is still in air even when the centre of the lens
  // dips a few millimetres below the waterline.
  gl_FragColor=vec4(P.y>-.18 && mirrorPass<.5 ? paint : fogMix(paint,P),1.);
}`

// A single indexed mesh for porous limestone, buttress roots, fronds
// and drifting leaves. UVs follow each branch and the midrib of each leaf.
export function forestBank({ scene, dive, sea, low }) {
  const rand = randGen(6234 + 981 * dive.site.id)
  const rim = bankRadius(dive.site.id)
  const position = [],
    uv = [],
    species = [],
    indices = []
  function emit(p, u, v, type, hue) {
    position.push(p.x, p.y, p.z)
    uv.push(u, v)
    species.push(type, hue)
  }
  function quad(a, b) {
    indices.push(a, a + 1, b, b, a + 1, b + 1)
  }
  const noise = rand() * 10
  const line = (a) => rim + 0.13 * sin(9 * a + noise) + 0.091 * cos(17 * a) + 0.061 * sin(31 * a)
  const height = (a) => 0.28 + 0.096 * sin(7 * a + noise) + 0.079 * cos(13 * a) + 0.048 * sin(33 * a)
  const point = (a, r, y) => V(r * sin(a), y, r * cos(a))
  const segments = low ? 256 : 480
  const profile = [
    [0.6, -1.64],
    [0.27, -0.48],
    [0.13, -0.15],
    [0.015, 0.016],
    [-0.028, 0.1],
    [0.036, 0.43],
    [0.32, 0.93],
    [0.81, 1],
    [1.47, 1.34],
    [2.83, 2.3],
    [4.7, 2.65],
  ]
  for (let i = 0; i <= segments; i++) {
    const angle = (i * tau) / segments
    for (let j = 0; j < profile.length; j++) {
      const [dr, h] = profile[j]
      const d = 0.044 * sin(155 * angle + 0.62 * j) + 0.031 * cos(67 * angle - 1.7 * j)
      const p = point(angle, line(angle) + dr + d, h < 0 ? h : h * height(angle) + 0.57 * d)
      emit(p, angle * rim, j, stone, 0)
      if (i > 0 && j > 0) {
        const k = position.length / 3 - 2
        quad(k - profile.length, k)
      }
    }
  }
  function root(path, width, hue, taper = 0.88) {
    const sides = width < 0.041 ? 4 : low ? 5 : 7
    const axis = V(),
      first = V(0.024, 1, 0.05),
      second = V()
    for (let n = 0; n < path.length; n++) {
      const fraction = n / (path.length - 1)
      axis.subVectors(path[Math.min(n + 1, path.length - 1)], path[Math.max(0, n - 1)]).normalize()
      first.addScaledVector(axis, -first.dot(axis)).normalize()
      second.crossVectors(axis, first)
      for (let i = 0; i <= sides; i++) {
        const a = (i * tau) / sides + 0.39 * fraction
        const r = width * (1 - taper * fraction) * (0.97 + 0.12 * cos(4 * a + fraction * 9))
        const p = path[n]
          .clone()
          .addScaledVector(first, r * cos(a))
          .addScaledVector(second, r * sin(a))
        emit(p, i / sides, fraction, wood, hue)
        if (i && n) {
          const k = position.length / 3 - 2
          quad(k - sides - 1, k)
        }
      }
    }
  }
  function leaf(p, heading, span, pitch, bend, width, hue, type = foliage) {
    const across = V(cos(heading), 0, -sin(heading))
    const dir = point(heading, 1, 0)
    const roll = (rand() - 0.5) * 0.64
    const blade = type === foliage && width < 0.032
    const steps = type === fallen || blade ? 3 : low ? 4 : 5
    for (let j = 0; j <= steps; j++) {
      const f = j / steps
      const mid = p.clone().addScaledVector(dir, span * f)
      mid.y += pitch * f + bend * f * (1 - f)
      const w = width * (0.014 + pow(sin(PI * f), 0.7) * (1.23 - 0.57 * f))
      for (let side = -1; side <= 1; side += blade ? 2 : 1) {
        const v = mid.clone().addScaledVector(across, w * side)
        v.y += w * (side * roll - 0.38 * Math.abs(side))
        emit(v, side, f, type, hue)
        if (j && side !== -1) {
          const k = position.length / 3 - 2
          quad(k - (blade ? 2 : 3), k)
        }
      }
    }
  }
  // Roots fan apart, follow the upper shelf, then turn down into water.
  for (let i = 0; i < 26; i++) {
    const a = ((i + rand() * 0.6) * tau) / 26
    const trunk = point(a, line(a) + 0.68, height(a) * 0.85)
    const hue = rand()
    for (let j = 0; j < (low ? 4 : 7); j++) {
      const swing = (rand() - 0.5) * 0.31
      const reach = rand() * 0.52
      const route = []
      for (let k = 0; k <= 10; k++) {
        const f = k / 10
        const b = a + swing * f + 0.011 * sin(12 * f + j)
        const r = line(b) + 0.46 - f * (0.5 + reach) + 0.047 * cos(j + 10 * f)
        const y = height(b) * (0.97 - 0.62 * f) + 0.109 * sin(j + f * 8) - 0.54 * pow(f, 4)
        route.push(k === 0 ? trunk : point(b, r, y))
      }
      root(route, 0.043 + rand() ** 2 * 0.165, hue)
      if (j % 2 === 0) {
        const v = route[5]
        const x = a + swing * 0.72
        const path = new T.CatmullRomCurve3([
          v,
          point(x, line(x) - 0.153, v.y - 0.01),
          point(x + 0.009, line(x) - 0.252, 0.43 * v.y),
          point(x + 0.013, line(x) - 0.31, -0.19),
        ])
        root(path.getPoints(7), 0.039, hue, 0.91)
      }
    }
  }
  // Alternating broad understory leaves and sprays of narrow palm blades.
  const clusters = low ? 69 : 119
  for (let i = 0; i < clusters; i++) {
    const a = ((i + rand()) * tau) / clusters
    const fan = rand() > 0.73
    const scale = 0.48 + rand() ** 2 * 1.2
    const from = point(a, line(a) + 0.17 + rand() * 0.34, 0.52 * height(a))
    const end = from.clone()
    end.y += scale * (fan ? 0.58 : 0.24)
    if (fan) {
      const v = point(a + 1.18, scale * (rand() - 0.5) * 0.68, 0)
      end.add(v)
      const knee = from.clone().lerp(end, 0.46).addScaledVector(v, 0.19)
      root([from, knee, end], 0.021, 0.24)
    }
    const count = fan ? 17 : low ? 6 : 10
    const tilt = 0.4 + rand() * 0.39
    for (let j = 0; j < count; j++) {
      const alpha = (j / (count - 1) - 0.5) * 2.64
      const len = scale * (0.22 + rand() * 0.38)
      const angle = a + PI + alpha
      if (fan) leaf(end, angle, len, tilt * len - 0.39 * alpha * alpha * len, 1.06 * len, 0.083 * len, rand())
      else
        leaf(
          from,
          angle,
          len,
          (rand() * 0.77 + 0.06) * len,
          1.34 * len,
          len * (0.077 + rand() * 0.17),
          rand(),
        )
    }
  }
  // A second plane of feather palms breaks up the join to the taller
  // canopy. Each pair of leaflets grows from a node on a curved rachis.
  for (let i = 0; i < (low ? 24 : 43); i++) {
    const a = ((i + rand()) * tau) / (low ? 24 : 43)
    const start = point(a, line(a) + 0.76 + rand() * 0.58, height(a) * 0.84)
    const size = 0.59 + rand() * 0.69
    for (let side = -1; side <= 1; side++) {
      const heading = a + PI + side * 0.89 + (rand() - 0.5) * 0.85
      const span = size * (0.41 + rand() * 0.72)
      const rise = size * (0.67 + rand() * 0.81 - 0.42 * Math.abs(side))
      const route = []
      for (let j = 0; j <= 10; j++) {
        const u = j / 10
        const here = point(heading, span * u * (0.51 + 0.49 * u), rise * u * (2.14 - 1.34 * u)).add(start)
        route.push(here)
        if (j < 3) continue
        const len = 0.34 * size * pow(1.04 - u, 0.44)
        for (const edge of [-1, 1]) {
          const direction = heading + edge * (1.16 - 0.39 * u)
          const pitch = len * (0.52 - u + rand() * 0.24)
          leaf(here, direction, len, pitch, len * 0.54, 0.021 * size, 0.12 + 0.79 * rand())
        }
      }
      root(route, 0.014, 0.27)
    }
  }
  for (let i = 0; i < (low ? 140 : 245); i++) {
    const a = rand() * tau
    const r = rim - 0.34 - 4.86 * rand() ** 2.65
    const len = 0.039 + 0.088 * rand()
    leaf(point(a, r, 0.009), rand() * tau, len, 0, 0.012, 0.272 * len, rand(), fallen)
  }
  // A second stand grows on the sloping shelf. The buttresses and the
  // taller trunks share a base, with an irregular line of saplings behind.
  const trees = low ? 35 : 53
  for (let i = 0; i < trees; i++) {
    const a = ((i + 0.9 * rand()) * tau) / trees
    const r = line(a) + 0.92 + rand() ** 1.5 * 2.42
    const base = point(a, r, height(a) * 0.58 - 0.11)
    const hue = 0.15 + 0.65 * rand()
    const width = 0.069 + 0.236 * rand() ** 1.5
    const lean = point(a + 2.25 * rand() - 1.125, rand() * 1.38 - 0.73, 0)
    const trunk = [base]
    const size = 5.24 + 3.71 * rand()
    for (const y of [0.38, 0.76, 1.53, 2.54, 4.12, size * 0.9, size]) {
      const p = base.clone().addScaledVector(lean, y * 0.36)
      p.y += y
      p.x += 0.091 * sin(y * 1.77 + i)
      p.z += 0.103 * cos(y * 1.13 - i)
      trunk.push(p)
    }
    root(trunk, width, hue, 0.63)
    for (const side of [-1, 1]) {
      const toe = point(a + side * 0.052, r - 0.48, 0.52 * height(a))
      root([trunk[2], trunk[1].clone().lerp(toe, 0.31), toe], width * 0.72, hue)
    }
    // A low fork, often carrying a cluster of epiphytes. Leaflets are
    // thin strips in the distance to leave more detail at water level.
    const fork = trunk[2 + (i % 3)]
    const dir = a + PI + (rand() - 0.5) * 2.4
    const elbow = point(dir, 0.41 + rand() * 0.41, rand() * 0.49 + 0.32).add(fork)
    const tip = point(dir + 0.46, rand() * 0.77 + 0.38, 1.1 + rand()).add(elbow)
    root([fork, elbow, tip], width * 0.48, hue)
    const centre = i % 2 ? elbow : fork
    for (let j = 0; j < (low ? 6 : 10); j++) {
      const length = 0.38 + rand() * 0.76
      leaf(
        centre,
        dir + 4.34 * (rand() - 0.5),
        length,
        (rand() - 0.62) * length,
        1.61 * length,
        0.021 + rand() * 0.08,
        0.18 + 0.7 * rand(),
      )
    }
    if (i % 3 === 0) {
      const x = elbow.x,
        z = elbow.z
      const line = []
      for (let j = 0; j <= 8; j++) {
        const f = j / 8
        const here = V(x + 0.13 * sin(7 * f), elbow.y * (1 - 0.93 * f), z + 0.085 * sin(13 * f))
        line.push(here)
        if (j > 0)
          leaf(
            here,
            dir + 1.16 * (j % 2 ? 1 : -1),
            0.17 + rand() * 0.24,
            -0.21,
            0.27,
            0.054,
            0.36 + rand() * 0.5,
          )
      }
      root(line, 0.016, hue, 0.64)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('species', new T.Float32BufferAttribute(species, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    uniforms: { ...sea.u, shoreRadius: { value: rim } },
    vertexShader: vert,
    fragmentShader: 'uniform float shoreRadius;\n' + frag,
    side: T.DoubleSide,
  })
  const bank = mesh(scene, geo, mat)
  bank.layers.enable(1)
  bank.userData.sceneryMargin = .11 // Include leaf flutter and bobbing litter.
  return bank
}
