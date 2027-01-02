import * as T from 'three'
import { V, group, mesh, ell, line, common, vertex } from './ocean.ts'
import { bottom, shoreDepth } from './habitat.ts'
import { stationPass } from './shoals.ts'
import { clamp, smooth } from './engine.ts'
import { bassPortrait } from './catalina-life.ts'
import { sheepheadPortrait } from './sheephead.ts'
import { leopardShark } from './leopard-shark.ts'
import { along, beyond, clock, visit, type Visit } from './visitors.ts'
import { marketSquid } from './market-squid.ts'
import { munkPass } from './munk-rays.ts'
const { sin, cos, PI, abs, pow, sqrt } = Math
const tau = 2 * PI
export const reserves = [
  {
    site: 3,
    name: 'Turtle grass',
    brief:
      'A sunlit sandy channel between coral heads in West Bay. Start with the green turtle above the sand.',
    species: ['Green turtle', 'Spotted eagle ray', 'Reef shark'],
  },
  {
    site: 9,
    name: 'Coral garden',
    brief:
      'Red Sea coral towers on either side of a winding gully. Look for the hawksbill close to the seagrass. Morays watch from crevices in the bank and lionfish hang beside them.',
    species: ['Hawksbill turtle', 'Blue-spotted ray', 'Whitetip reef shark'],
  },
  {
    site: 8,
    name: 'Blue channel',
    brief:
      'Open water above two deep reef slopes. A manta circles above a pale channel with a stronger cross-current.',
    species: ['Reef manta', 'Green turtle', 'Whale shark'],
  },
  {
    site: 31,
    name: 'La Jolla Shores',
    brief:
      'Follow leopard sharks above the sand and look down for a camouflaged halibut. Watch the green water for passing squid and a rare V of Munk’s pygmy devil rays.',
    species: ['Leopard shark', 'Bat ray', 'California halibut'],
  },
  {
    site: 39,
    name: 'Casino Point',
    brief:
      'Look for the spotted flank of a giant sea bass along the kelp edge. A male sheephead patrols the shallows and a bat ray crosses the sandy channel.',
    species: ['Giant sea bass', 'California sheephead', 'Bat ray'],
  },
]
// Full span for the finder, then furthest reach from the moving origin
// in metres. The long tail of a ray or shark extends well past half its span.
// qa/reef.ts checks these bounds against the animated meshes.
const dimensions = {
  'Green turtle': [1.6, .93],
  'Spotted eagle ray': [2.49, 1.78],
  'Reef shark': [2.6, 1.7],
  'Whitetip reef shark': [1.86, 1.2],
  'Hawksbill turtle': [1.38, .81],
  'Blue-spotted ray': [.7, .55],
  'Reef manta': [4.21, 3.01],
  'Whale shark': [5.4, 3.5],
  'Leopard shark': [1.6, 1.04],
  'Bat ray': [1.41, 1.02],
  'California halibut': [0.92, 0.55],
  'Giant sea bass': [1.37, .76],
  'California sheephead': [.74, .41],
}
export function animalSize(name) {
  const [length, reach] = dimensions[name]
  return { length, reach }
}

// The photo subject and the tracker use exactly the same route. Take a
// rounded minimum across the reef below the ray's entire wingspan. Tracking
// the centre alone drags the uphill wing through the steep channel bank.
function rayDepth(x: number, z: number, zone: number) {
  let clear = bottom(x, z, zone)
  const r = zone === 1 ? 1.03 : 1.42
  for (let i = 0; i < 8; i++) {
    const a = i * PI / 4
    const h = bottom(x + r*cos(a), z + r*sin(a), zone)
    const overlap = Math.max(0, .48 - abs(h - clear))
    clear = Math.min(clear, h) - overlap * overlap / 1.92
  }
  return clear - (zone === 1 ? 1.03 : 1.39)
}

function reefTrack(zone: number, i: number, t: number, p: T.Vector3) {
  const drift = .13*sin(.073*t + i) + .087*sin(.169*t + zone)
  const angle = t * [.195, .152, .113][i] + [.35, .6, -1.8][i] + drift
  const x = [-5.4, -15, 8][i] + [2.6, 4.5, 6.25][i] * sin(angle) + .32*sin(.101*t + i)
  const z = [-1.5, 3.4, -5.5][i] + [1.68, 3, 4.35][i] * cos(angle) + .37*sin(.084*t + zone)
  return p.set(x, -([4.1, 6.6, 4.8][i] + zone*.64 + .61*cos(angle*1.4)), z)
}

// A cubic B-spline through depth samples anticipates the reef and lets the
// animal level out gradually. A hard min() on each frame could pitch the
// shark from level to 60 degrees in a single step at a bank.
const probe = V()
function depthSample(zone: number, i: number, t: number) {
  const { x, y, z } = reefTrack(zone, i, t, probe)
  if (i === 2) return Math.min(-y, bottom(x, z, zone) - 2.06)
  const aboveSand = rayDepth(x, z, zone)
  return zone === 1 ? Math.min(10.2, aboveSand) : Math.min(-y, aboveSand)
}
function contour(zone: number, i: number, time: number) {
  const step = i === 1 ? 2.64 : 2.2
  const t = Math.floor(time/step) * step
  const u = (time-t)/step, v = 1-u
  return (v*v*v * depthSample(zone, i, t-step) +
    (4 - 6*u*u + 3*u*u*u) * depthSample(zone, i, t) +
    (4 - 6*v*v + 3*v*v*v) * depthSample(zone, i, t+step) +
    u*u*u * depthSample(zone, i, t+2*step)) / 6
}

// The survey is a fictional encounter. Slow variation of the route is
// independent of the stroke frequency and survives replay seeks.
export function animalAt(zone, i, t, p = V()) {
  if (zone === 4) {
    // Separate the subjects vertically in the park's open sand channel.
    // The bass and sheephead cross the initial sight line in profile.
    const sway = .12*sin(.16*t+i)
    if (i === 0) {
      const a = .154*t + sway
      return p.set(-.42-1.48*cos(a), -6.24+.28*sin(2*a), .45+3.15*sin(a))
    }
    if (i === 1) {
      const a = .246*t + sway
      return p.set(-.34+1.89*sin(a), -4.03+.32*cos(1.7*a), -4.08+1.39*cos(a))
    }
    // https://divingcatalina.com/scuba-tours/bat-ray/
    const a = .155*t + sway
    return p.set(.33+1.98*sin(a), -9.39+.36*cos(2*a), 4.88-3.05*cos(a))
  }
  if (zone === 3) {
    const drift = .13*sin(.073*t + i) + .087*sin(.169*t + zone)
    // The halibut settles over the sand while the leopard shark and bat
    // ray cruise through neighbouring troughs on each pass.
    const a = i === 2 ? .029*t - .4 + .53*sin(.046*t) :
      (i ? .119*t + 1.74 : .176*t + .08) + drift
    const x = [-4.86, -9.1, -3.75][i] + [3.68, 4.1, .6][i]*cos(a) + (i === 2 ? 0 : .47*sin(.137*t))
    const z = [-.22, -6.36, 5.4][i] + [2.83, 4.37, .27][i]*sin(a) + (i === 2 ? 0 : .42*cos(.073*t))
    const lift = [.343 + .035*sin(a*2), .9 + .14*cos(2*a), .086][i]
    return p.set(x, -bottom(x, z, zone) + lift, z)
  }
  reefTrack(zone, i, t, p)
  if (zone < 2 && i > 0) p.y = -contour(zone, i, t)
  return p
}
// The water that the animals of a reserve swim through, out to their fins and
// tails. Their rounds drift, so follow them for a quarter of an hour. Nothing
// on the reef may grow into it.
export function rounds(zone: number) {
  return reserves[zone].species.flatMap((name, i) => Array.from({ length: 900 }, (_, t) =>
    new T.Sphere(animalAt(zone, i, t), animalSize(name).reach + .05)))
}
function skin(w, pattern) {
  // Anchor markings to the rest mesh so a ray's spots stay fixed during every stroke.
  const vs = 'attribute vec3 skinRest;\n' + vertex
    .replace('varying vec3 P,N;', 'varying vec3 P,N,L;')
    .replace('vec4 p=vec4(position,1.);', 'L=dot(skinRest,skinRest)>0.?skinRest:position;vec4 p=vec4(position,1.);')
  const fs =
    common +
    `
 varying vec3 L,P,N;
 varying vec2 vUv;
 uniform float kind;
 // Closest two centres in a perturbed grid produce scute borders.
 vec2 cells(vec2 p){
  vec2 k=floor(p);vec2 d=vec2(3.);
  for(int i=-1;i<2;i++)for(int j=-1;j<2;j++){
   vec2 off=vec2(i,j);
   vec2 r=off+.5+.59*(vec2(hash(k+off),hash(k.yx+off.yx+8.))-.5)-fract(p);
   float ds=dot(r,r);d=vec2(min(ds,d.x),min(d.y,max(ds,d.x)));
  }
  return sqrt(d);
 }
 void main(){
   vec3 n=normalize(N),v=normalize(cameraPosition-P);
   if(dot(v,n)<0.)n=-n;
   vec3 base;
   vec2 q=L.xz+L.y*vec2(.21,.35);
   float speck=noise(q*61.);
   if(kind<0.){
    // The paired pale plates on the underside are visible when the
    // turtle passes overhead. Follow the taper of the lower shell.
    float mid=L.z+.018*sin(7.*L.x);
    float row=2.96*(L.x+.084*abs(mid)+.07*mid*mid)+.06*sign(mid);
    float seam=min(abs(mid),abs(fract(row)-.5)*.34);
    float edge=1.-smoothstep(.66,.96,dot(L.xz,L.xz));
    float join=(1.-smoothstep(.009,.021+min(.12,fwidth(row)*.22),seam))*edge;
    vec3 ivory=mix(vec3(.69,.54,.29),vec3(.96,.88,.64),.48*edge+.39*noise(4.*L.xz)+.13*speck);
    base=ivory*(1.-.28*join);
   }else if(kind<2.){
    vec2 c=cells(q*vec2(4.7,6.1));
    float border=smoothstep(.018,.053,c.y-c.x);
    float amber=.56*noise(q*16.)+.3*noise(q*49.)+.24*sin(c.x*27.+speck);
    base=mix(vec3(.185,.16,.086),kind<.5?vec3(.76,.55,.21):vec3(.98,.42,.14),amber);
    base=mix(vec3(.88,.71,.33),base,border);
   }else if(kind<3.){
    vec2 c=cells(vec2(vUv.x*16.,vUv.y*10.));
    base=mix(vec3(.84,.71,.45),vec3(.18,.20,.12)+.25*speck,smoothstep(.02,.09,c.y-c.x));
   }else if(kind>9.5){
      float sand=noise(q*22.)*.61+noise(q*59.)*.34;
      base=mix(vec3(.26,.22,.14),vec3(.74,.68,.44),sand);
      base*=.65+.46*smoothstep(.12,.25,length(fract(q*10.+vec2(.4,.31))-.5));
   }else if(kind>8.5){
      base=mix(vec3(.84,.84,.75),vec3(.24,.245,.215)+.077*speck,smoothstep(-.66,.09,n.y));
   }else if(kind<4.5){
    bool fan=kind>3.5;
    vec2 c=cells(L.xz*(fan?vec2(7.,3.3):vec2(6.6)));
    float spot=1.-smoothstep(.105,.175,c.x);
    if(fan){
      vec3 ochre=vec3(.71,.51,.23)*(.74+.24*noise(q*8.)+.17*speck);
      float stripe=smoothstep(.4,.56,-L.x)*smoothstep(.48,.86,abs(L.z)/max(.003,abs(L.y-.015)));
      base=mix(ochre,vec3(.02,.68,1.),max(spot,stripe));
    }else base=mix(vec3(.06,.13,.16),vec3(.92),spot);
    base=mix(vec3(.76,.82,.81),base,smoothstep(-.67,.04,n.y));
   }else if(kind<5.5){
    // Reef manta. Curved, pale shoulder patches and a spotted belly
    // between the gills. The centre seam of the wings stays dark.
    float side=abs(L.z);
    float arc=L.x+.71*side+.17*side*side-.055*noise(q*13.);
    float fadeOut=1.-smoothstep(.51,.82,side);
    float shoulder=(1.-smoothstep(.04,.14,abs(arc-.345)))*smoothstep(.024,.22,side)*fadeOut;
    vec3 back=mix(vec3(.039,.069,.083),vec3(.87,.91,.88),shoulder*(.7+.27*speck));
    vec2 uv=L.xz*21.;
    vec2 flecks=fract(uv)-.5+.29*(vec2(hash(floor(uv)),hash(floor(uv)+2.))-.5);
    float spot=(1.-smoothstep(.11,.18,length(flecks)))*smoothstep(.69,.78,hash(floor(uv)+6.));
    spot*=1.-smoothstep(.15,.29,length(L.xz-vec2(.012,0.)));
    float slit=abs(fract((L.x-.026+side*side*.67)*20.)-.5);
    float gill=smoothstep(.015,.032,L.x)*(1.-smoothstep(.237,.258,L.x));
    gill*=smoothstep(.066,.111,side)*(1.-smoothstep(.207,.23,side))*(1.-smoothstep(.044,.09,slit));
    vec3 belly=mix(vec3(.86,.87,.81),vec3(.06,.09,.11),max(spot,gill));
    base=mix(belly,back,smoothstep(-.32,.15,n.y));
   }else{
    float back=smoothstep(-.49,.04,n.y+.03*speck);
    vec3 dorsal=kind<6.05?vec3(.28,.39,.44):kind<6.45?vec3(.35,.37,.38):kind<7.?vec3(.37,.335,.285)*(.90+.16*noise(q*7.)):vec3(.13,.21,.25)+.6*(1.-smoothstep(.10,.15,length(fract(vec2(L.x,L.z+L.y*.69)*15.+.28*noise(q*15.))-.5)));
    base=mix(vec3(.83,.83,.78),dorsal,back);
    // Fins run from the root to the tip along v and around the edge along u,
    // with the trailing edge at one half. Black margin and dusky tips of the
    // grey reef shark, white tips of the whitetip.
    if(kind>6.05&&kind<7.){
      float tip=vUv.y, trailing=smoothstep(-.05,.30,-cos(6.2831853*vUv.x));
      if(kind>6.55)base=mix(base,vec3(1.95,1.85,1.75),smoothstep(.63,.70,tip+.03*(speck-.5)));
      else if(kind>6.25&&kind<6.45)base=mix(base,vec3(.022,.026,.030),max(trailing,smoothstep(.80,.92,tip)));
      else if(kind>6.15&&kind<6.45)base=mix(base,vec3(.045,.050,.055),smoothstep(.74,.95,tip));
    }
   }
   vec3 light=normalize(vec3(-.65,1.,.25));
   float shine=pow(max(.0,dot(normalize(v+light),n)),29.);
   float rim=pow(1.-clamp(dot(v,n),0.,1.),3.);
   vec3 lit=base*(.46+.52*max(.0,dot(n,light))+.13*speck)*vec3(.63,.93,1.);
   lit+=(.09+.33*base)*caustic(P)*max(.05,n.y)*exp(P.y*.05);
   lit+=vec3(.37,.78,.94)*(rim*.28+.36*shine);
   // Indirect light reflected up from the reef fills the shaded side
   // of the shell. Let the silhouette return as the water deepens.
   if(kind<3.) lit+=base*vec3(.14,.25,.32)*max(.0,-n.y)*exp(min(0.,P.y)*.075);
   if(kind>7.5) lit*=vec3(1.35,1.07,.846);
   gl_FragColor=vec4(fogMix(lit*(1.-fade*.32)*(1.-dusk*.72),P),1.);
 }`
  const material = new T.ShaderMaterial({
    uniforms: { ...w.sea.u, kind: { value: pattern } },
    side: T.DoubleSide,
    vertexShader: vs,
    fragmentShader: fs,
  })
  // The small static eye and lobe details use undeformed sphere vertices.
  Object.assign(material.defaultAttributeValues, { skinRest: [0, 0, 0] })
  return material
}
// Closed section mesh along the longitudinal axis. A stored rest pose avoids
// accumulating floating point deformation over long play sessions.
function sections(parent, mat, rows, n = 28) {
  const a = [],
    uv = [],
    index = []
  rows.forEach(([x, y, h, w], j) => {
    for (let i = 0; i <= n; i++) {
      const f = (i / n) * tau,
        id = a.length / 3
      a.push(x, y + cos(f) * h, sin(f) * w)
      uv.push(i / n, j / (rows.length - 1))
      if (j && i) index.push(id - 1, id, id - n - 1, id - 1, id - n - 1, id - n - 2)
    }
  })
  return surface(parent, mat, a, uv, index)
}
function surface(parent, mat, a, uv, index) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(a, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  const m = mesh(parent, g, mat)
  m.frustumCulled = false
  const p = g.attributes.position,
    rest = p.array.slice()
  g.setAttribute('skinRest', new T.BufferAttribute(rest, 3))
  m.deform = (f) => {
    for (let i = 0; i < p.count; i++) {
      const j = i * 3
      f(p, i, rest[j], rest[j + 1], rest[j + 2])
    }
    p.needsUpdate = true
    g.computeVertexNormals()
  }
  return m
}
function foil(parent, mat, sign, shape, segments = 28) {
  const a = [],
    uv = [],
    index = [],
    n = 14
  for (let j = 0; j <= segments; j++) {
    const u = j / segments,
      [x, y, z, w, h] = shape(u)
    for (let i = 0; i <= n; i++) {
      const f = (i / n) * tau,
        id = a.length / 3
      a.push(x + w * cos(f), y + h * sin(f), sign * z)
      uv.push(i / n, u)
      if (j && i) index.push(id - 1, id, id - n - 1, id - 1, id - n - 1, id - n - 2)
    }
  }
  return surface(parent, mat, a, uv, index)
}
function turtle(w, body, hawksbill) {
  const shell = skin(w, +hawksbill),
    hide = skin(w, 2),
    pale = w.sea.mat(0xddc684, 0.12, 0.08)
  const dark = w.sea.mat(0x161716, 0.87, 0.09)
  const carapace = sections(
    body,
    shell,
    [
      [-0.59, 0.009, 0.005, 0.004],
      [-0.51, 0.026, 0.054, 0.126],
      [-0.42, 0.063, 0.092, 0.245],
      [-0.29, 0.085, 0.142, 0.323],
      [-0.11, 0.102, 0.167, 0.374],
      [0.07, 0.1, 0.16, 0.375],
      [0.24, 0.079, 0.14, 0.335],
      [0.39, 0.06, 0.1, 0.243],
      [0.438, 0.044, 0.074, 0.139],
      [0.46, 0.042, 0.036, 0.004],
    ],
    40,
  )
  ell(body, skin(w,-1), -0.01, -0.024, 0, 0.465, 0.108, 0.338, 28)
  const head = group(body, 0.39, 0.02, 0)
  sections(head, hide, [
    [-0.12, 0.01, 0.04, 0.11],
    [-0.03, 0.02, 0.075, 0.125],
    [0.11, 0.044, 0.083, 0.094],
    [0.18, 0.068, 0.105, 0.106],
    [0.24, 0.055, 0.086, 0.097],
    [0.31, 0.037, 0.055, 0.069],
    [0.338, 0.022, 0.013, 0.003],
  ])
  ell(head, pale, 0.201, 0.008, 0, 0.119, 0.048, 0.089)
  for (const s of [-1, 1]) {
    ell(head, dark, 0.236, 0.077, s * 0.091, 0.023, 0.021, 0.013)
    ell(head, w.sea.mat(0xd2fbfa, 0.32, 0.63), 0.243, 0.084, s * 0.102, 0.005, 0.005, 0.004)
    line(head, dark, 0.003, [
      [0.332, 0.026, 0.012 * s],
      [0.305, 0.028, 0.064 * s],
      [0.258, 0.022, 0.089 * s],
      [0.23, 0.019, 0.092 * s],
    ])
  }
  const wings = []
  for (let s of [-1, 1]) {
    const fin = foil(body, hide, s, (u) => [
      0.265 - 0.49 * u * u,
      -0.028 + 0.049 * sin(PI * u),
      0.211 + 0.698 * u,
      0.003 + 0.131 * pow(1 - u, 0.54),
      0.003 + 0.052 * (1 - u),
    ])
    wings.push(fin)
    foil(
      body,
      hide,
      s,
      (u) => [
        -0.31 - 0.34 * u,
        -0.029 - 0.044 * u,
        0.147 + 0.122 * sin(u * 2.16),
        0.006 + 0.119 * pow(1 - u, 0.54),
        0.023 * (1 - u) + 0.008,
      ],
      14,
    )
  }
  // Size the head-to-rear-flipper silhouette first. The finder uses the
  // longer extended span above. See the NOAA accounts in encounters.ts.
  body.scale.setScalar(hawksbill ? .75 : .875)
  return (t, bank = 0, alarm = 0) => {
    // A quick downward sweep, a slower recovery and a pause in extension.
    // The outside flipper leads during a turn.
    const phase = t*2.13 + .37*sin(t*.83)
    const stroke = phase - (.64 - .42*alarm)*sin(phase)
    head.rotation.z = .062*sin(1.02*t) + .051*alarm
    head.rotation.y = .089*sin(.83*t) - .42*bank
    for (const a of wings)
      a.deform((p, i, x, y, z) => {
        const u = clamp((abs(z) - 0.21) / 0.7),
          f = stroke - u*.95 + Math.sign(z)*(.57*bank + .053)
        p.setXYZ(
          i,
          x + 0.124 * u * cos(f),
          y + 0.7 * u * sin(0.79 * sin(f)) - 0.13 * u * u,
          z * (1 - 0.19 * u * sin(f) ** 2),
        )
      })
  }
}
function ray(w, body, kind) {
  const manta = kind === 5, fan = kind === 4,
    mat = skin(w, kind),
    eyecolor = w.sea.mat(0x0d1f29, 1, 0.1),
    wings = []
  for (let side of [-1, 1]) {
    wings.push(
      foil(
        body,
        mat,
        side,
        (u) => fan ? [
          .018 - .059*u,
          .006 - .02*sin(PI*u),
          1.19*u,
          .003 + .524*sqrt(1 - u*u),
          .008 + .112*(1 - u*u)**1.6,
        ] : [
          0.03 - 0.45 * u ** 1.3,
          0.011 - 0.07 * sin(PI * u),
          1.19 * u,
          0.004 + 0.52 * (1 - u ** 1.2) ** 1.25,
          0.01 + 0.135 * (1 - u) ** 2.4,
        ],
        45,
      ),
    )
    if (manta) {
      ell(body, mat, .367, .027, side*.238, .101, .051, .071)
      ell(body, eyecolor, .412, .055, side*.288, .016, .014, .012)
    } else {
      ell(body, mat, .376, .064, side*.19, .094, .069, .074)
      ell(body, eyecolor, .415, .111, side*.209, .029, .022, .021)
    }
    if (manta) {
      const lobe = sections(
        body,
        mat,
        [
          [0.287, 0, 0.1, 0.085],
          [0.41, 0.027, 0.067, 0.066],
          [0.54, 0.047, 0.053, 0.048],
          [0.615, 0.033, 0.036, 0.038],
          [0.676, 0.006, 0.026, 0.031],
          [0.699, -0.039, 0.01, 0.002],
        ],
        16,
      )
      lobe.position.z = 0.206 * side
      lobe.rotation.y = -0.053 * side
    }
  }
  if (manta) {
    ell(body, w.sea.mat(0xcacfc3, .06, .09), .526, .005, 0, .058, .051, .203)
    ell(body, w.sea.mat(0x091116, .11, .01), .546, .014, 0, .042, .045, .18)
  }
  const tail = sections(
    body,
    mat,
    [
      [-1.69, 0.02, 0.002, 0.003],
      [-1.22, 0.018, 0.011, 0.009],
      [-0.64, 0, 0.018, 0.019],
      [-0.42, 0, 0.047, 0.042],
      [-0.21, -0.01, 0.081, 0.08],
    ],
    12,
  )
  // The Australian Museum account in encounters.ts gives 70 cm total
  // length and 30 cm disc width for a bluespotted fantail. Its disc is
  // oval, with shallower ripples along the margins than a manta's wings.
  if (fan) body.scale.set(.31, .245, .126)
  else body.scale.setScalar(manta ? 1.76 : kind === 9 ? .59 : 1.04)
  return (t, bank = 0, alarm = 0) => {
    // The crest runs out along the leading edge. The inside tip flattens
    // while the other wing keeps lifting through the bank.
    const wave = t * (manta ? 1.32 : 1.68) + .36*sin(.71*t)
    const beat = wave - (.26 - .18*alarm)*sin(2*wave)
    for (const a of wings)
      a.deform((p, i, x, y, z) => {
        const u = abs(z) / 1.19,
          amplitude = (fan ? .19 : .7) - .34*Math.max(0, Math.sign(z)*bank),
          angle = amplitude * sin(beat - u*1.6 + x*(fan ? 5 : .8) + bank*z)
        p.setXYZ(i, x, y + u ** 1.25 * angle, z * (1 - 0.14 * angle ** 2))
      })
    tail.deform((p, i, x, y, z) =>
      p.setXYZ(i, x, y + 0.064 * sin(1.5 * t + x * 2) * x, z + 0.062 * sin(t + x * 2) * x),
    )
  }
}
function shark(w, body, name: string) {
  const large = name.startsWith('Whale'), grey = name.startsWith('grey'), white = name.startsWith('Whitetip')
  const coat = large ? 7 : grey ? 6.1 : white ? 6.5 : 6
  const mat = skin(w, coat), tips = white ? skin(w, 6.6) : mat, dusky = grey ? skin(w, 6.2) : mat, margin = grey ? skin(w, 6.3) : tips,
    dark = w.sea.mat(0x0e2224, 0.91, 0.07)
  const g = sections(
    body,
    mat,
    [
      [-1.16, 0.066, 0.007, 0.004],
      [-1, 0.017, 0.051, 0.026],
      [-0.86, 0.007, 0.056, 0.067],
      [-0.55, -0.01, 0.123, 0.094],
      [-0.29, 0.01, 0.176, 0.147],
      [0.09, 0.012, 0.206, 0.18],
      [0.28, 0, 0.195, 0.175],
      [0.49, 0.006, 0.153, large ? 0.227 : 0.171],
      [0.72, 0.017, 0.119, large ? 0.226 : 0.146],
      // The whitetip has a short, broad and flattened snout.
      [0.84, 0.022, large ? 0.098 : 0.072, large ? 0.218 : white ? .136 : 0.113],
      [0.93, 0.012, large ? 0.064 : white ? .034 : 0.017, large ? 0.196 : white ? .096 : 0.039],
      [0.95, 0.012, 0.005, large ? 0.17 : white ? .060 : 0.008],
    ].map(([x, y, h, width]) => white ? [x, y, h*.84, width*(x > .6 ? 1 : .88)] : [x, y, h, width]),
    32,
  )
  // A small second dorsal over the anal fin, both close to the tail.
  const rear = large ? [] : [1, -1].map(side => {
    const s = white ? 1.35 : 1
    const fin = foil(body, side > 0 ? tips : dusky, 1, (u) => [-.045 - .13*s*u, .002, .125*s*u, .002 + .062*s*(1-u)**1.2, .003 + .011*(1-u)], 12)
    fin.rotation.set(-side*PI/2, 0, 0, 'YXZ')
    fin.position.set(-.60, side*(white ? .078 : .092), 0)
    return fin
  })
  const top = foil(body, tips, 1, (u) => [
    -0.033 - 0.256 * u,
    0.002,
    u * 0.375,
    0.002 + 0.163 * (1 - u) ** (white ? 1. : 1.3),
    0.004 + 0.028 * (1 - u),
  ])
  top.rotation.set(-PI/2, 0, 0, 'YXZ')
  top.position.y = 0.128
  const tail = group(body, -1, 0.025, 0)
  const pecs = []
  for (let side of [-1, 1]) {
    const lobe = foil(
      tail,
      side > 0 ? margin : grey ? margin : mat,
      side,
      (u) => [
        // The upper lobe of a reef shark is long and swept back.
        -(coat > 6 && coat < 7 && side > 0 ? .44 : .32)*u, 0, u*(side===1 ? grey ? .52 : .45 : .26),
        .003 + .123*pow(1-u,.67), .003 + .026*(1-u),
      ],
      17,
    )
    lobe.rotation.x = -PI / 2
    const base = group(body, 0, -.067, side*.134)
    pecs.push(base)
    foil(base, dusky, side, (u) => [
      0.272 - 0.493 * u,
      -0.165 * u,
      0.476 * u,
      0.005 + 0.126 * pow(1 - u, 0.78),
      0.003 + 0.027 * (1 - u),
    ])
    ell(body, dark, large ? 0.837 : 0.692, 0.042, side * (large ? 0.214 : 0.144), 0.02, 0.017, 0.014)
    if (large)
      line(body, dark, 0.009, [
        [0.93, -0.012, 0.188 * side],
        [0.952, -0.003, 0.117 * side],
        [0.954, 0.003, 0],
      ])
    else
      line(body, dark, 0.004, [
        [0.89, -0.015, 0.082 * side],
        [0.78, -0.023, 0.132 * side],
        [0.63, -0.042, 0.152 * side],
      ])
    for (let j = 0; j < 5; j++)
      line(body, dark, 0.004, [
        [0.434 - 0.034 * j, 0.07, 0.163 * side],
        [0.407 - 0.033 * j, 0.003, 0.178 * side],
        [0.428 - 0.035 * j, -0.052, 0.168 * side],
      ])
  }
  body.scale.setScalar(large ? 2.35 : white ? .75 : 1.14)
  return (t, bank = 0, alarm = 0) => {
    const f = t * (large ? 1.79 : 2.8) + .29*sin(.84*t)
    // Quieter beats between bursts. The dorsal and the fork share the
    // centreline's displacement and tangent through each sweep.
    const strength = .267 * (.82 + .18*alarm + .16*(1-alarm)*sin(t*.97))
    const bend = (x) => strength * clamp(.26 - x, 0, 1.25) ** 1.67 * sin(f + 2.99*x)
    const slope = (bend(-.085) - bend(-.105)) / .02
    top.position.z = bend(-.095) + slope*.095
    top.rotation.y = -Math.atan(slope)
    const aft = (bend(-.70) - bend(-.64)) / -.06
    for (const fin of rear) {
      fin.position.z = bend(-.60)
      fin.rotation.y = -Math.atan(aft)
    }
    const trim = .052*sin(.71*t) + .07*alarm
    pecs[0].rotation.x = -.56*bank + trim
    pecs[1].rotation.x = -.56*bank - trim
    g.deform((p, i, x, y, z) => p.setXYZ(i, x, y, z + bend(x)))
    tail.position.z = bend(-1)
    tail.rotation.y = -Math.atan((bend(-0.98) - bend(-1.02)) / 0.04)
  }
}
function photoAnimal(w, root: T.Group, name: string): (time: number, bank: number, alarm: number) => void {
  if (name === 'Giant sea bass') return bassPortrait(w, root)
  if (name === 'California sheephead') return sheepheadPortrait(w, root)
  if (name === 'Leopard shark') return leopardShark(w, root)
  if (name === 'California halibut') return halibut(w, root)
  if (name === 'Bat ray') return ray(w, root, 9)
  if (name.includes('turtle')) return turtle(w, root, name.startsWith('Hawksbill'))
  if (name.includes('shark')) return shark(w, root, name)
  return ray(w, root, name.startsWith('Reef') ? 5 : name.startsWith('Blue') ? 4 : 3)
}

export function wildlife(w) {
  const animals = reserves[w.zone].species.map((name, i) => {
    const root = group(w.scene)
    const swim = photoAnimal(w, root, name)
    return { name, root, ...animalSize(name), wings: name.endsWith('ray') || name === 'Reef manta', swim, i }
  })
  const tangent = V(), ahead = V()
  const squid = w.zone === 3 ? marketSquid(w, 0) : null
  const rays = w.zone === 3 ? munkPass(w, 0) : null
  w.animals = animals
  w.swim = (t) => {
    squid?.(t)
    rays?.(t)
    animals.forEach(({ root, swim, name }, i) => {
      const subject = w.swimmer?.subjects[i]
      const time = subject?.clock ?? t, alarm = subject?.alarm || 0
      animalAt(w.zone, i, time, root.position)
      animalAt(w.zone, i, time + 0.06, tangent)
        .sub(root.position)
        .normalize()
      // Anticipate the bend. A close, powered approach adds an evasive
      // bank away from the swimmer. Keeping the centre on its route
      // preserves the same clearance, silhouette and focus point.
      animalAt(w.zone, i, time + .91, ahead).sub(root.position).normalize()
      const turn = tangent.x * ahead.z - tangent.z * ahead.x
      const away = subject ? ahead.subVectors(root.position, w.swimmer.pos).normalize() : ahead.set(0, 0, 0)
      const evade = alarm * (tangent.x * away.z - tangent.z * away.x)
      const settle = name === 'California halibut' ? .08 : 1
      const bank = settle * clamp(1.52*turn + .24*evade + .044*sin(.76*time+i), -.39, .39)
      root.rotation.set(bank, Math.atan2(-tangent.z, tangent.x), Math.asin(tangent.y) +
        settle*.014*sin(time*1.72), 'YZX')
      w.shadows[i].copy(root.position)
      w.sandHeading?.[i].set(tangent.x, tangent.z)
      swim(time + i * 1.93, bank, alarm)
    })
  }
  w.swim(0)
}

// Wildlife transits sit to one side of the line, leaving the return route clear.
export function passingAnimal(w, kind, transitDepth?: number) {
  const node = group(w.scene)
  node.name = 'Passing ' + (kind.endsWith('shark') ? 'shark' : kind)
  const shelled = kind === 'turtle' || kind === 'hawksbill', toothed = kind.endsWith('shark'), grey = kind.startsWith('grey')
  const flap = shelled ? turtle(w, node, kind === 'hawksbill') :
    toothed ? shark(w, node, kind) : ray(w, node, kind === 'manta' ? 5 : 3)
  const base = transitDepth ?? (shelled ? 5 : kind === 'manta' ? 10 : 14)
  const speed = shelled ? 0.111 : toothed ? .18 : .142
  const scale = kind === 'manta' ? 1.6 : shelled ? .78 : kind === 'eagle ray' ? 1.02 : grey ? .76 : 1.24
  node.scale.setScalar(scale)
  // Room for the beating wings, but not for the last thin half of a ray's tail.
  node.userData.girth = shelled ? { half: [.7, .5, .78], pace: .33 } :
    toothed ? { half: [1.3, .54, .72], centre: -.16, pace: .69 } :
    kind === 'manta' ? { half: [1.01, .82, 1.29], centre: -.29, pace: .48 } :
      { half: [.93, .38, 1.14], centre: -.3, pace: .57 }
  const tangent = V()
  function guide(t: number, p: T.Vector3) {
    if (w.dive.site.id === 43 && kind === 'manta') {
      // Cruise around the cleaning station, slow over its crown and
      // glide away on the open side. Do not carry a wing under the line.
      stationPass(t,p)
      return 0
    }
    const a = t*speed + w.dive.site.id*.82 + .18*sin(.231*t)
    p.set(-6.38 + 3.19*cos(a) + .48*cos(.141*t), -base + .7*sin(a*1.42), -4 + 4.16*sin(a) + .62*sin(.127*t))
    if (transitDepth) {
      // Curve from the shoulder of the wall into open water. The animal
      // spends most of each pass outside the cone of the tracking camera.
      const phase = (t - 6 - base*.91)*speed
      const length = shelled ? 3.2 : 5.5
      p.set(-5.82 + 2.25*cos(phase) + .46*sin(.19*t),
        -base + .66*sin(1.42*a) + .26*sin(.53*t),
        1.38 - length + length*cos(phase+.45) + .37*sin(.32*t))
    }
    const range = w.player ? p.distanceTo(w.player.root.position) : 10
    const bank = smooth(1 - range/6)
    p.x -= .68*bank
    return bank
  }
  return (t, d) => {
    node.visible = abs(d - base) < 22
    if (!node.visible) return
    const veer = guide(t, node.position)
    guide(t+.06, tangent)
    tangent.sub(node.position).normalize()
    const station = w.dive.site.id === 43 && kind === 'manta'
    const approach = station ? cos(.183*(t-9)) : 0
    const bank = station ? -.14*(1-approach) : .13 + .054*sin(.97*t) + .28*veer
    node.rotation.set(bank, Math.atan2(-tangent.z, tangent.x), Math.asin(tangent.y), 'YZX')
    flap(station ? .84*t - 1.54*sin(.183*(t-9)) : t, bank, veer)
  }
}

function halibut(w, body) {
  const sand = skin(w, 10),
    pupil = w.sea.mat(0x171810, 0.93, 0.04)
  const trunk = sections(body, sand, [
    [-0.53, 0, 0.002, 0.117],
    [-0.48, 0, 0.009, 0.095],
    [-0.36, 0, 0.022, 0.033],
    [-0.31, 0, 0.029, 0.061],
    [-0.23, 0, 0.043, 0.132],
    [-0.095, 0, 0.059, 0.188],
    [0.06, 0, 0.062, 0.2],
    [0.212, 0.005, 0.052, 0.168],
    [0.298, 0.012, 0.043, 0.089],
    [0.384, 0.002, 0.021, 0.035],
    [0.395, 0, 0.002, 0.008],
  ])
  for (const side of [-1, 1]) {
    ell(body, pupil, 0.275 + 0.018 * side, 0.054, side * 0.037, 0.014, 0.008, 0.013, 10)
    foil(
      body,
      sand,
      side,
      (u) => [
        0.16 - 0.134 * u,
        0.05 + 0.018 * sin(u * PI),
        0.084 + 0.077 * u,
        0.003 + 0.036 * sin(PI * u),
        0.004,
      ],
      12,
    )
    line(body, pupil, 0.002, [
      [0.303, 0.002, 0.086 * side],
      [0.362, -0.003, 0.047 * side],
      [0.39, 0, 0],
    ])
  }
  return (t) =>
    trunk.deform((p, i, x, y, z) =>
      p.setXYZ(i, x, y + 0.056 * Math.max(0, -x) ** 2 * sin(t * 2.4 + x * 9), z),
    )
}

export function shoreAnimals(w) {
  const target = w.dive.target
  const squid = marketSquid(w, target)
  // The deeper line stations are out over the canyon. Keep the leopards
  // over shallow sand rather than moving them down with the plate.
  if (target > 15) return squid
  const rays = munkPass(w, target)
  // Read on upload. The sharks are posed before the sea knows the lens depth.
  const sharkFog = { get value() { return (w.sea.u.fog?.value ?? .24)*.78 } }
  const row = [0, 1].map((i) => {
    const root = group(w.scene)
    root.name = 'Leopard shark'
    root.userData.girth = { half: [1.24, .34, .45], centre: -.34, pace: .5 }
    const swim = leopardShark(w, root, i)
    // Dark saddles remain legible against sunlit sand a little farther
    // than low-contrast shell grit. The visibility cycle still applies.
    root.traverse((part) => {
      const uniforms = part.material?.uniforms
      if (uniforms?.kind?.value === 8) {
        uniforms.fog = sharkFog
      }
    })
    if (i) root.scale.multiplyScalar(0.84)
    return { root, swim }
  })
  let met: Visit | null | undefined
  const at = (time, i, p, near) => {
    const t = met ? along(met, time) : time
    // The outer animal follows a broader arc. The nearer shark moves
    // out along the sand when the diver arrives at the bottom.
    const a = i
      ? .135*t + .624 - .199*(target - 10) + .21*sin(.46*t + .63)
      : .236*t + 2.04 - .19*(target - 10) + .15*sin(.33*t)
    const stretch = i ? .24*cos(.21*t) + .085*sin(.47*t) : .18 + .18*sin(.42*t) + .43*near
    // They come in over the sand from one side and leave it on the other.
    const out = met ? beyond(met, time, .55) : 0
    const x = ((i ? 3.28 : 1.68) + stretch + out)*cos(a)
    const z = -.49 + ((i ? 3.12 : 1.57) + stretch + out)*sin(a)
    return p.set(x, .357 + .030*sin(a*2.7), z)
  }
  // The charted slope is made of flat facets. Reading the sand at points
  // under the body, and never its gradient, carries the animal smoothly
  // over their edges. Offsets run along the heading, in metres.
  const sand = (p, along, across = 0) =>
    shoreDepth(p.x + along*delta.x - across*delta.z, p.z + along*delta.z + across*delta.x, target)
  const delta = V()
  return (t, d) => {
    squid(t)
    rays(t)
    met = visit(w, 'sharks')
    if (met) t = clock(met)
    row.forEach(({ root, swim }, i) => {
      const near = smooth(1 - abs(d-target)/4.7)
      const p = at(t, i, root.position, near)
      const below = shoreDepth(p.x, p.z, target)
      root.visible = met !== null && abs(d + p.y - below) < 10
      if (!root.visible) {
        p.y -= below
        // A hidden animal leaves no shadow behind on the sand.
        w.shadows[i].set(0, 85, 0)
        return
      }
      at(t + 0.06, i, delta, smooth(1 - abs(d + .06*(w.dive.v || 0) - target)/4.7))
        .sub(p)
        .setY(0)
      // Ease off the tail while the animal slows along its arc.
      const pace = Math.min(1.15, .56 + .73*delta.length()/.06)
      delta.normalize()
      let bed = 0
      for (let k = -3; k < 4; k++) bed += (4 - abs(k))*sand(p, .11*k)
      p.y -= bed/16
      w.shadows[i].copy(p)
      w.sandHeading[i].set(delta.x, delta.z)
      const bank = .091 + .054*sin(t*1.31 + i) + (i ? 0 : .081*near)
      // Lie along the sand from snout to tail, and roll with a cross slope
      // so the uphill pectoral does not drag through it.
      const climb = Math.atan((sand(p, -.70) - sand(p, .45))/1.15)
      const lean = .75*Math.atan((sand(p, 0, -.29) - sand(p, 0, .29))/.58)
      root.rotation.set(bank - lean, Math.atan2(-delta.z, delta.x), climb, 'YZX')
      swim(t + 1.8*i, bank, i ? 0 : near, pace)
    })
  }
}
