import * as T from './assets/three.module.min.js'
import { V, group, mesh, ell, line, common, vertex } from './ocean.js'
import { bottom } from './habitat.js'
import { clamp, smooth } from './engine.js'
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
      'Red Sea coral towers on either side of a winding gully. Look for the hawksbill close to the seagrass.',
    species: ['Hawksbill turtle', 'Blue-spotted ray', 'Reef shark'],
  },
  {
    site: 8,
    name: 'Blue channel',
    brief:
      'Open water above two deep reef slopes. A manta circles above a pale channel with a stronger cross-current.',
    species: ['Reef manta', 'Green turtle', 'Whale shark'],
  },
]
// The survey is a fictional encounter. Motion paths are explicit functions of
// game time so photography, audio and waypoint guides share exact world positions.
export function animalAt(zone, i, t, p = V()) {
  const angle = t * [0.195, 0.152, 0.113][i] + [0.35, 0.6, -1.8][i]
  const x = [-5.4, -15, 8][i] + [2.6, 4.5, 6.25][i] * sin(angle)
  const z = [-1.5, 3.4, -5.5][i] + [1.68, 3, 4.35][i] * cos(angle)
  const depth =
    zone === 1 && i === 1
      ? bottom(x, z, zone) - 0.92
      : Math.min(bottom(x, z, zone) - 1.75, [4.1, 6.6, 4.8][i] + zone * 0.64 + 0.61 * cos(angle * 1.4))
  return p.set(x, -depth, z)
}
function skin(w, pattern) {
  const vs = vertex
    .replace('varying vec3 P,N;', 'varying vec3 P,N,L;')
    .replace('vec4 p=vec4(position,1.);', 'L=position;vec4 p=vec4(position,1.);')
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
   if(kind<2.){
    vec2 c=cells(q*vec2(4.7,6.1));
    float border=smoothstep(.018,.053,c.y-c.x);
    float amber=.56*noise(q*16.)+.3*noise(q*49.)+.24*sin(c.x*27.+speck);
    base=mix(vec3(.185,.16,.086),kind<.5?vec3(.76,.55,.21):vec3(.98,.42,.14),amber);
    base=mix(vec3(.88,.71,.33),base,border);
   }else if(kind<3.){
    vec2 c=cells(vec2(vUv.x*16.,vUv.y*10.));
    base=mix(vec3(.84,.71,.45),vec3(.18,.20,.12)+.25*speck,smoothstep(.02,.09,c.y-c.x));
   }else if(kind<6.){
    vec2 c=cells(q*6.6);
    float spot=1.-smoothstep(.10,.16,c.x);
    base=kind<4.?mix(vec3(.06,.13,.16),vec3(.92),spot):kind<5.?mix(vec3(.65,.48,.24),vec3(.02,.65,1.),spot):mix(vec3(.037,.078,.099),vec3(.63,.75,.8),smoothstep(.54,.76,abs(L.z))*(1.-smoothstep(.05,.35,abs(L.x-.39))));
    base=mix(vec3(.76,.82,.81),base,smoothstep(-.67,.04,n.y));
   }else{
    float back=smoothstep(-.49,.04,n.y+.03*speck);
    vec3 dorsal=kind<7.?vec3(.28,.39,.44):vec3(.13,.21,.25)+.6*(1.-smoothstep(.10,.15,length(fract(vec2(L.x,L.z+L.y*.69)*15.+.28*noise(q*15.))-.5)));
    base=mix(vec3(.83,.83,.78),dorsal,back);
   }
   vec3 light=normalize(vec3(-.65,1.,.25));
   float shine=pow(max(.0,dot(normalize(v+light),n)),29.);
   float rim=pow(1.-clamp(dot(v,n),0.,1.),3.);
   vec3 lit=base*(.46+.52*max(.0,dot(n,light))+.13*speck)*vec3(.63,.93,1.);
   lit+=(.09+.33*base)*caustic(P)*max(.05,n.y)*exp(P.y*.05);
   lit+=vec3(.37,.78,.94)*(rim*.28+.36*shine);
   gl_FragColor=vec4(fogMix(lit*(1.-fade*.32)*(1.-dusk*.72),P),1.);
 }`
  return new T.ShaderMaterial({
    uniforms: { ...w.sea.u, kind: { value: pattern } },
    side: T.DoubleSide,
    vertexShader: vs,
    fragmentShader: fs,
  })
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
  ell(body, pale, -0.01, -0.024, 0, 0.465, 0.108, 0.338, 28)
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
  body.scale.setScalar(hawksbill ? 1.18 : 1.37)
  return (t) => {
    head.rotation.z = 0.062 * sin(1.02 * t)
    head.rotation.y = 0.089 * sin(0.83 * t)
    for (const a of wings)
      a.deform((p, i, x, y, z) => {
        const u = clamp((abs(z) - 0.21) / 0.7),
          f = t * 2.13 - u * 0.95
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
  const manta = kind === 5,
    mat = skin(w, kind),
    eyecolor = w.sea.mat(0x0d1f29, 1, 0.1),
    wings = []
  for (let side of [-1, 1]) {
    wings.push(
      foil(
        body,
        mat,
        side,
        (u) => [
          0.03 - 0.45 * u ** 1.3,
          0.011 - 0.07 * sin(PI * u),
          1.19 * u,
          0.004 + 0.52 * (1 - u ** 1.2) ** 1.25,
          0.01 + 0.135 * (1 - u) ** 2.4,
        ],
        45,
      ),
    )
    ell(body, mat, 0.376, 0.064, side * 0.19, 0.094, 0.069, 0.074)
    ell(body, eyecolor, 0.415, 0.111, side * 0.209, 0.029, 0.022, 0.021)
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
  if (manta) ell(body, w.sea.mat(0x12151b, 0.14, 0.05), 0.489, 0.009, 0, 0.033, 0.048, 0.17)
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
  body.scale.setScalar(manta ? 1.76 : kind === 4 ? 0.65 : 1.04)
  return (t) => {
    for (const a of wings)
      a.deform((p, i, x, y, z) => {
        const u = abs(z) / 1.19,
          angle = 0.71 * sin(t * 1.45 - u * 1.6 + x * 0.8)
        p.setXYZ(i, x, y + u ** 1.25 * angle, z * (1 - 0.14 * angle ** 2))
      })
    tail.deform((p, i, x, y, z) =>
      p.setXYZ(i, x, y + 0.064 * sin(1.5 * t + x * 2) * x, z + 0.062 * sin(t + x * 2) * x),
    )
  }
}
function shark(w, body, large) {
  const mat = skin(w, large ? 7 : 6),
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
      [0.84, 0.022, large ? 0.098 : 0.072, large ? 0.218 : 0.113],
      [0.93, 0.012, large ? 0.064 : 0.017, large ? 0.196 : 0.039],
      [0.95, 0.012, 0.005, large ? 0.17 : 0.008],
    ],
    32,
  )
  const top = foil(body, mat, 1, (u) => [
    -0.033 - 0.256 * u,
    0.002,
    u * 0.375,
    0.002 + 0.163 * (1 - u) ** 1.3,
    0.004 + 0.028 * (1 - u),
  ])
  top.rotation.x = -PI / 2
  top.position.y = 0.128
  const tail = group(body, -1, 0.025, 0)
  for (let side of [-1, 1]) {
    const lobe = foil(
      tail,
      mat,
      side,
      (u) => [
        -0.32 * u,
        0.0,
        u * (side === 1 ? 0.45 : 0.26),
        0.003 + 0.123 * pow(1 - u, 0.67),
        0.003 + 0.026 * (1 - u),
      ],
      17,
    )
    lobe.rotation.x = -PI / 2
    foil(body, mat, side, (u) => [
      0.272 - 0.493 * u,
      -0.067 - 0.165 * u,
      0.134 + 0.476 * u,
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
  body.scale.setScalar(large ? 2.35 : 1.14)
  return (t) => {
    const f = t * (large ? 1.79 : 2.8)
    const bend = (x) => 0.267 * clamp(0.26 - x, 0, 1.25) ** 1.67 * sin(f + 2.99 * x)
    g.deform((p, i, x, y, z) => p.setXYZ(i, x, y, z + bend(x)))
    tail.position.z = bend(-1)
    tail.rotation.y = -Math.atan((bend(-0.98) - bend(-1.02)) / 0.04)
  }
}
export function wildlife(w) {
  const animals = reserves[w.zone].species.map((name, i) => {
    const root = group(w.scene)
    const swim = name.includes('turtle')
      ? turtle(w, root, name.startsWith('Hawksbill'))
      : name.includes('shark')
        ? shark(w, root, name.startsWith('Whale'))
        : ray(w, root, name.startsWith('Reef') ? 5 : name.startsWith('Blue') ? 4 : 3)
    const length = name.startsWith('Whale')
      ? 5.2
      : name.includes('manta')
        ? 4.2
        : name.includes('turtle')
          ? 1.65
          : name.startsWith('Blue')
            ? 1.26
            : 2.45
    return { name, root, length, swim, i }
  })
  const tangent = V()
  w.animals = animals
  w.swim = (t) => {
    animals.forEach(({ root, swim }, i) => {
      animalAt(w.zone, i, t, root.position)
      animalAt(w.zone, i, t + 0.06, tangent)
        .sub(root.position)
        .normalize()
      root.rotation.order = 'YXZ'
      root.rotation.set(
        0.088 * sin(0.75 * t + i),
        Math.atan2(-tangent.z, tangent.x),
        Math.asin(tangent.y) + 0.024 * sin(t * 1.72),
      )
      w.shadows[i].copy(root.position)
      swim(t + i * 1.93)
    })
  }
  w.swim(0)
}

// Wildlife transits sit to one side of the line, leaving the return route clear.
export function passingAnimal(w, kind) {
  const node = group(w.scene)
  const flap =
    kind === 'turtle' ? turtle(w, node, false) : kind === 'shark' ? shark(w, node, false) : ray(w, node, 5)
  const base = kind === 'turtle' ? 5 : kind === 'manta' ? 10 : 14
  const speed = kind === 'turtle' ? 0.111 : kind === 'manta' ? 0.142 : 0.18
  const scale = kind === 'manta' ? 1.6 : kind === 'turtle' ? 0.78 : 1.24
  node.scale.setScalar(scale)
  return (t, d) => {
    node.visible = abs(d - base) < 22
    if (!node.visible) return
    const a = t * speed + w.dive.site.id * 0.82
    node.position.set(-6.7 + 3.19 * cos(a), -base + 0.7 * sin(a * 1.42), -4.1 + 4.16 * sin(a))
    node.rotation.order = 'YXZ'
    node.rotation.set(0.1 * sin(a), Math.atan2(-4.16 * cos(a), -3.19 * sin(a)), 0.125 * cos(a * 1.42))
    flap(t)
  }
}
