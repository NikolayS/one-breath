import * as T from './assets/three.module.min.js'
import { V, mesh, group, cube, cyl, ell, line, vertex, randGen } from './ocean.js'
import { passingAnimal } from './wildlife.js'
const { PI, sin, cos, abs } = Math
const tau = 2 * PI

// A whole stand shares one indexed mesh. Stipes and blade roots use the same
// displacement, while the thin tips flutter independently in the current.
function kelp(w, rng, canyon) {
  const { sea, scene, low } = w
  const count = canyon ? 8 : low ? 13 : 28,
    depth = canyon ? 12 : w.dive.site.max + 3
  const verts = [],
    uv = [],
    indices = []
  function strip(sections, path) {
    let i = verts.length / 3
    for (let j = 0; j <= sections; j++) {
      const a = j / sections
      for (const k of [-1, 1]) {
        verts.push(...path(a, k))
        uv.push(a, k)
      }
      if (j) indices.push(i - 2, i, i - 1, i - 1, i, i + 1)
      i += 2
    }
  }
  for (let j = 0; j < count; j++) {
    const angle = (j + 0.8) * 2.4,
      rad = 5.2 + 6.1 * rng()
    const x = -6.8 + cos(angle) * rad * 0.62,
      z = sin(angle) * rad - 1
    if (Math.hypot(x, z) < 4.25) continue
    const phase = rng() * tau
    const stem = (y) => [x + 0.45 * sin(y * 0.54 + phase) + 0.08 * y, y, z + 0.25 * cos(y * 0.59 + phase)]
    const height = depth * (0.7 + 0.32 * rng())
    strip(56, (a, k) => {
      const [X, Y, Z] = stem(a * height - depth)
      return [X + k * 0.019, Y, Z - k * 0.014]
    })
    for (let h = 0.1; h < height; h += 0.14 + rng() * 0.2) {
      const [X, Y, Z] = stem(h - depth),
        az = h * 13 + j,
        span = 0.48 + 1.02 * rng(),
        size = 0.06 + 0.092 * rng()
      strip(low ? 7 : 14, (a, k) => {
        const breadth = k * size * Math.pow(Math.max(0, sin(a * PI)), 0.58) * (0.81 + 0.19 * sin(a * 41))
        const axis = a * span * (0.55 + 0.19 * a)
        return [
          X + cos(az) * axis + sin(az) * breadth + 0.27 * a * a,
          Y + a * span * (0.76 - 0.46 * a) + 0.047 * sin(a * 11) * a + cos(az + a * 7) * breadth,
          Z + sin(az) * axis - cos(az) * breadth,
        ]
      })
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  if (!canyon) {
    const reef = sea.reefMaterial()
    const ground = new T.PlaneGeometry(46, 46, 44, 44)
    ground.rotateX(-PI / 2)
    const p = ground.attributes.position
    for (let j = 0; j < p.count; j++)
      p.setY(j, 0.33 * sin(0.73 * p.getX(j)) + 0.17 * cos(p.getZ(j)) + 0.29 * rng())
    ground.computeVertexNormals()
    mesh(scene, ground, reef, 0, -depth + 0.28, 0)
  }
  const mat = sea.mat(0xbb9525, 0.24, 0.21)
  mat.vertexShader =
    'uniform float t;\n' +
    vertex.replace(
      'P=(modelMatrix*p).xyz;',
      `
   float sway=.42*sin(t*.81+p.y*.41+p.z*.17)+.23*sin(t*.49+.15*p.x-p.y*.32);
   p.x+=sway;
   p.z+=.21*sin(.5*t+p.y*.47+p.x*.12);
   p.y+=.075*uv.x*uv.x*sin(t*2.65+6.*p.z+3.*p.y);
   P=(modelMatrix*p).xyz;`,
    )
  mat.fragmentShader = mat.fragmentShader.replace(
    'vec3 paint=base;',
    `
   float rib=1.-smoothstep(0.,.12,abs(vUv.y));
   float veins=sin(vUv.x*103.-abs(vUv.y)*3.);
   vec3 paint=base*vec3(1.29,1.12,.78)*(.83+.34*noise(P.xz*2.)+.16*rib+.06*veins);
   paint+=vec3(.35,.26,.025)*smoothstep(.86,1.,abs(vUv.y));`,
  )
  mesh(scene, geo, mat)
}

// Rough limestone shaft, widening below the freshwater lens. Half-open so the
// default camera can see the diver at any depth without crossing the rock.
function shaft(w, rng, feature) {
  const { scene, sea, low } = w
  const belize = feature === 'belize',
    pit = feature === 'pit',
    bells = feature === 'bells' || feature === 'kinha'
  const height = belize ? 63 : w.dive.site.max + 5
  const hard = sea.reefMaterial()
  hard.fragmentShader = hard.fragmentShader.replace(
    'vec3 col=albedo*paint*',
    `
   float shine=max(.0,dot(normalize(cameraPosition-P),n));
   vec3 col=vec3(.02,.095,.10)*(1.-fade*.57)+albedo*(paint+vec3(.09,.23,.2))*(1.25+.42*shine)*`,
  )
  const wall = new T.CylinderGeometry(
    1,
    1,
    height,
    low ? 52 : 100,
    low ? 62 : 150,
    true,
    PI * 0.83,
    PI * 1.17,
  )
  const pos = wall.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      d = height / 2 - pos.getY(i),
      a = Math.atan2(x, z)
    const neck = 1 / (1 + Math.exp((d - (belize ? 30 : pit ? 4 : bells ? 10 : 6)) * -0.78))
    const radius =
      (belize ? 14 : 5.6) +
      (pit ? 6 : belize ? -4 : bells ? 1.55 : 2.6) * neck +
      0.49 * sin(a * 7 + d * 0.41) +
      0.21 * cos(19 * a - d * 0.63) +
      0.15 * sin(d * 2.77 + 11 * a) +
      rng() * 0.2
    pos.setXYZ(i, x * radius, -d, z * radius)
  }
  wall.computeVertexNormals()
  mesh(scene, wall, hard)
  const roof = feature === 'skylight' || feature === 'kinha' || pit
  if (roof) {
    const lip = new T.RingGeometry(pit ? 2.9 : 2.15, 11, 96, 11)
    const p = lip.attributes.position
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getY(i))
      const size = 1 + 0.09 * cos(4 * a) + 0.12 * sin(3 * a)
      p.setXYZ(i, p.getX(i) * size, p.getY(i) * size, -0.24 - 0.52 * rng())
    }
    lip.computeVertexNormals()
    mesh(scene, lip, hard, 0, 0, 0).rotation.x = -PI / 2
  }
  if (bells || belize || feature === 'kinha' || pit) {
    const bellProfile = [
      [0.04, 0],
      [0.15, -0.19],
      [0.2, -0.41],
      [0.25, -0.6],
      [0.36, -0.8],
      [0.54, -1],
      [0.49, -0.99],
      [0.35, -0.81],
      [0.24, -0.66],
      [0.16, -0.53],
      [0, -0.46],
    ]
    const spikes = [
      [0.39, 0],
      [0.31, -0.14],
      [0.24, -0.41],
      [0.16, -0.51],
      [0.13, -0.7],
      [0.012, -1],
    ]
    const lathe = new T.LatheGeometry(
      (bells ? bellProfile : spikes).map((v) => new T.Vector2(...v)),
      26,
    )
    const p = lathe.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      const f = 1 + 0.055 * cos(11 * Math.atan2(x, z) + y) + rng() * 0.039
      p.setXYZ(i, x * f, y + 0.048 * sin(9 * x + 5 * z) + 0.09 * cos(5 * z - 4 * x) * y, z * f)
    }
    lathe.computeVertexNormals()
    const count = low ? 17 : 31
    const calcite = sea.mat(0xb4af84, 0.19, 0.31)
    calcite.fragmentShader = calcite.fragmentShader.replace(
      'vec3 paint=base;',
      `
      float rimStone=1.-smoothstep(.001,.045,abs(vUv.y-.5));
      float streak=.59+.36*noise(vec2(vUv.x*64.,vUv.y*5.))+.2*noise(P.xy*23.);
      vec3 paint=base*streak*(.38+.68*smoothstep(.3,.55,vUv.y))*(.68+.43*abs(dot(n,v)))+.22*rimStone;`,
    )
    const out = new T.InstancedMesh(lathe, calcite, count),
      ob = new T.Object3D()
    const offsets = { kinha: 12, bells: 26, pit: 9, belize: 34 }
    const ledgeRadius = belize ? 10 : pit ? 10.5 : 6.6
    for (let i = 0; i < count; i++) {
      const a = PI * (0.89 + (1.06 * i) / count),
        r = ledgeRadius - 1.03 + rng() * 0.65
      const h = offsets[feature] + 1.04 * sin(a * 5) + rng() * 1.17,
        k = 0.54 + rng() ** 1.2 * 1.2
      ob.position.set(sin(a) * r, -h, cos(a) * r)
      ob.rotation.set(0.11 * cos(a), a, 0.09 * sin(a))
      ob.scale.set(1.2 * k, (bells ? 1.6 : belize ? 4.4 : 2.3) * k, 1.2 * k)
      ob.updateMatrix()
      out.setMatrixAt(i, ob.matrix)
    }
    scene.add(out)
    const ledge = new T.TorusGeometry(ledgeRadius + 0.3, 1.65, 14, 72, PI * 1.17)
    const p2 = ledge.attributes.position
    for (let i = 0; i < p2.count; i++) {
      const x = p2.getX(i),
        y = p2.getY(i)
      p2.setZ(i, p2.getZ(i) + 0.85 * sin(5 * Math.atan2(y, x)) + 0.45 * rng())
    }
    ledge.computeVertexNormals()
    mesh(scene, ledge, hard, 0, -offsets[feature], 0).rotation.set(-PI / 2, 0, 0.33 * PI)
  }
  if (feature === 'skylight' || feature === 'platform' || feature === 'lilies') {
    const y = -w.dive.site.max - 2.2
    const bed = mesh(scene, new T.CircleGeometry(16, 72), hard, 0, y, 0)
    bed.rotation.x = -PI / 2
    for (let i = 0; i < 17; i++) {
      const a = rng() * tau,
        r = 3.7 + rng() * 4.4
      const stone = mesh(
        scene,
        new T.IcosahedronGeometry(0.65 + rng() * 0.9, 1),
        hard,
        r * cos(a),
        y + 0.27,
        r * sin(a),
      )
      stone.scale.set(1.58, rng() + 0.5, 1.2)
    }
  }
}

function platforms({ scene, sea }, rng) {
  const pipe = sea.mat(0x739aa1, 0.81, 0.12),
    top = sea.mat(0x365a6a, 0.38, 0.15)
  for (const [x, y, z] of [
    [-5, -4, -1.7],
    [-3, -8, -5.5],
  ]) {
    const base = group(scene, x, y, z)
    base.rotation.y = rng() * 0.6
    for (let j = -8; j <= 8; j++) cube(base, top, 0, 0, j * 0.126, 3.1, 0.098, 0.11)
    for (const a of [-1, 1]) {
      for (const b of [-1, 1]) cyl(base, pipe, 1.47 * a, -(12 + y) * 0.5, 0.93 * b, 0.047, 12 + y)
      cyl(base, pipe, 1.47 * a, 0.4, -0.93, 0.032, 0.95)
    }
    cube(base, pipe, 0, 0.87, -0.93, 3.02, 0.052, 0.052)
  }
}
function lilyPond({ scene, sea }, rng) {
  const pad = sea.mat(0x639440, 0.41, 0.28),
    stem = sea.mat(0x748054, 0.22, 0.11)
  const disc = new T.CircleGeometry(1, 24, 0, 5.94)
  for (let i = 0; i < 46; i++) {
    const x = -2 - 5 * rng(),
      z = -4 + 1.8 * cos(i) + rng() * 3
    const r = 0.09 + rng() * 0.18
    const leaf = mesh(scene, disc, pad, x, -0.081 - rng() * 0.23, z)
    leaf.scale.set(r, r * 0.88, r)
    leaf.rotation.set(PI / 2 + 0.14 * rng(), 0.14 * rng(), rng() * 6.28)
    if (i % 2 === 0)
      line(scene, stem, 0.012, [
        [x, -0.19, z],
        [x + 0.32, -2, z + 0.28],
        [x - 0.48, -5, z],
        [x - 0.76, -8, z + 0.14],
        [x, -12, z - 0.28],
      ])
  }
}
function wreck({ scene, sea }, rng) {
  const rust = sea.mat(0xa25e3f, 0.34, 0.31)
  rust.fragmentShader = rust.fragmentShader.replace(
    'vec3 paint=base;',
    'vec3 paint=mix(base,vec3(.41,.55,.51),smoothstep(.19,.68,noise(P.xy*2.)+.23*noise(P.zx*8.)))*(.56+.7*noise(P.xy*24.+P.z));',
  )
  const shadow = sea.mat(0x060e14, 0.16),
    steel = sea.mat(0x6c8c8c, 0.48, 0.28)
  const ship = group(scene, -5.6, -28, -10.9)
  ship.rotation.y = 0.47
  cube(ship, rust, 0, -6.6, 0, 79, 13, 15)
  cube(ship, steel, 0, 0.12, 0, 78, 0.26, 15.5)
  for (let j = -9; j <= 9; j++) {
    const p = group(ship, j * 2.08, -1.74, 7.51)
    mesh(p, new T.TorusGeometry(0.31, 0.064, 9, 28), steel)
    ell(p, shadow, 0, 0, 0, 0.296, 0.296, 0.024)
    cube(p, steel, 1, -0.83, 0, 0.045, 4.9, 0.069)
  }
  for (let j = 0; j < 4; j++) cube(ship, steel, 0, -0.51 - j * 2.2, 7.52, 78, 0.048, 0.09)
  for (let j = 0; j < 2; j++) {
    const x = -8 + j * 0.91
    cyl(ship, steel, x, -1.2, 7.82, 0.059, 5.19)
    if (!j)
      for (let n = 0; n < 10; n++) cube(ship, steel, x + 0.451, -3.7 + 0.39 * n, 7.8, 0.914, 0.045, 0.06)
  }
  for (let j = 0; j < 3; j++) {
    const y = 1.68 + j * 2.9,
      size = 22 - 5 * j,
      front = 4.6 - j * 0.76
    cube(ship, rust, 0, y, 0, size, 2.85, front * 2)
    cube(ship, steel, 0, y + 1.43, 0, size + 0.8, 0.26, front * 2 + 1.4)
    for (let x = -size * 0.5 + 1; x < size * 0.5; x += 1.48) {
      cube(ship, shadow, x, y + 0.12, front + 0.02, 0.98, 0.81, 0.05)
      cube(ship, steel, x, y - 0.3, front + 0.08, 1.09, 0.058, 0.12)
    }
  }
  for (let j = 0; j < 2; j++) {
    const h = j * 6.93 + 0.2,
      z = j ? 3.9 : 7.2
    for (let i = -14; i <= 14; i++) cyl(ship, steel, i * 0.82, h + 0.53, z, 0.035, 1.06, 0.03, 6)
    for (let i = 1; i <= 2; i++) cube(ship, steel, 0, h + i * 0.52, z, 23, 0.037, 0.037)
  }
  cyl(ship, rust, 1, 13.5, 0, 0.19, 9, 0.4)
  for (let y of [11.8, 14.9, 16.7]) {
    cube(ship, rust, 1, y, 0, 6.5 - y * 0.17, 0.12, 0.13)
    for (let k of [-1, 1]) cyl(ship, steel, 1 + k * (3.2 - y * 0.085), y + 0.61, 0, 0.051, 1.25)
  }
  for (let k of [-1, 1])
    line(ship, steel, 0.023, [
      [1, 17.8, 0],
      [2.8 * k, 13, 0.3],
      [7 * k, 8.1, 0.3],
      [12 * k, 4.2, 0],
      [16 * k, 0.4, 0],
    ])
  const crust = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), sea.mat(0x925e37, 0.15, 0.13), 220)
  const ob = new T.Object3D()
  for (let i = 0; i < 220; i++) {
    const p = (rng() * 3) | 0
    ob.position.set((rng() - 0.5) * (22 - 5 * p), 2.9 * p + 2.95 + rng() * 0.51, 5.18 - 0.76 * p)
    ob.scale.set(0.23 * rng(), 0.32 * rng(), 0.25 * rng())
    ob.updateMatrix()
    crust.setMatrixAt(i, ob.matrix)
  }
  ship.add(crust)
}
function cliffEdge({ scene, sea, dive }, rng) {
  const canyon = dive.site.feature === 'canyon'
  const hard = sea.reefMaterial()
  const formation = new T.InstancedMesh(new T.IcosahedronGeometry(1, 2), hard, 216),
    ob = new T.Object3D()
  for (let j = 0; j < 216; j++) {
    const y = rng() * (canyon ? 49 : 58)
    const x = -(canyon ? 6 : 7) - rng() * (canyon ? 4 : 8) - (canyon ? 0.16 * y : 0)
    ob.position.set(x, -y - (canyon ? 8 : 1), -17 + rng() * 25)
    ob.scale.set(1.2 + rng(), 0.52 + 2.3 * rng(), 1.35 + rng() * 2)
    ob.rotation.set(rng(), rng(), rng())
    ob.updateMatrix()
    formation.setMatrixAt(j, ob.matrix)
  }
  scene.add(formation)
}
export function landmarks(w) {
  const { site } = w.dive,
    f = site.feature
  if (site.id === 0 || site.id === 1) blueHole(w)
  if (!f) return
  const rng = randGen(613 * site.id)
  if (f === 'forest' || f === 'canyon') kelp(w, rng, f === 'canyon')
  if (f === 'canyon' || f === 'basalt') cliffEdge(w, rng)
  if (site.water === 'cenote' || f === 'belize') shaft(w, rng, f)
  if (site.water === 'cenote' && f !== 'lilies') lightShaft(w, rng, f)
  if (f === 'lilies') lilyPond(w, rng)
  if (f === 'platform') platforms(w, rng)
  if (f === 'wreck') wreck(w, rng)
  if (['turtle', 'shark', 'manta'].includes(f)) w.animalPass = passingAnimal(w, f)
}

// The cavern aperture casts a cluster of shafts. The falloff is calculated
// in view space for a soft cross section when viewed from the side.
function lightShaft({ scene, sea, low }, rng, f) {
  const length = f === 'pit' ? 32 : f === 'skylight' ? 16 : 22
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.BackSide,
    uniforms: sea.u,
    vertexShader: vertex,
    fragmentShader: `
    uniform float t,dusk;
    varying vec3 P,N;
    varying vec2 vUv;
    void main(){
       vec3 v=normalize(cameraPosition-P);
       float profile=pow(abs(dot(normalize(N),v)),1.75);
       float shimmer=.79+.12*sin(t*.83+P.x*3.)+.09*sin(t*.31+P.z*4.);
       float weight=mix(.14,1.,vUv.y)*smoothstep(.0,.13,vUv.y);
       float alpha=shimmer*profile*weight*.119*(1.-dusk*.94);
       gl_FragColor=vec4(.49,.98,1.,alpha);
    }`,
  })
  const count = low ? 5 : 10
  const spread = f === 'pit' ? 0.142 : 0.19
  for (let i = 0; i < count; i++) {
    const r = 0.055 + rng() ** 2 * 0.32
    const s = cyl(
      scene,
      mat,
      -1.2 + rng() * 1.8 - (spread * length) / 2,
      -length * 0.49,
      -1.1 + rng() * 1.7,
      r,
      length,
      r * 2.35,
      16,
    )
    s.rotation.z = -spread + 0.012 * rng()
  }
}
// Additional rock faces behind the line. The openings are visual landmarks,
// outside the playable trajectory of the vertical line.
function blueHole({ scene, sea, low, dive }) {
  const dahab = dive.site.id === 1
  const rng = randGen(dahab ? 88 : 172)
  const height = dahab ? 102 : 42
  const face = new T.CylinderGeometry(
    1,
    1,
    height,
    low ? 54 : 98,
    low ? 100 : 198,
    true,
    PI * 0.91,
    PI * 1.15,
  )
  const p = face.attributes.position,
    uv = face.attributes.uv
  const material = sea.reefMaterial()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      d = height * 0.5 - p.getY(i),
      a = Math.atan2(x, z)
    const width = dahab ? 14.5 + 0.77 * sin(2 * a + d * 0.17) : 10 + 23 / (1 + Math.exp(-(d - 18) * 0.4))
    const r = width + 0.78 * cos(5 * a - d * 0.23) + 0.39 * sin(15 * a + d * 0.41) + 0.67 * rng()
    p.setXYZ(i, x * r, -d, z * r)
  }
  if (dahab) {
    const before = face.index.array,
      after = []
    for (let k = 0; k < before.length; k += 3) {
      const i = before[k]
      const side = (uv.getX(i) - 0.395) * 49
      const d = -p.getY(i),
        edge = 55 + side * side * 0.115 + 0.35 * sin(side * 1.8) + 0.37 * rng()
      if (d > edge && Math.abs(side) < 7.9 + 0.73 * cos(0.8 * d) && d < 83) continue
      after.push(before[k], before[k + 1], before[k + 2])
    }
    face.setIndex(after)
    // Recessed wall thickness at the edge of the blue opening.
    const c = PI * (0.91 + 1.15 * 0.395)
    const tunnel = group(scene)
    tunnel.rotation.y = c
    // Blue light reaching the cutout from the offshore side. Set it beyond
    // the tunnel so the mineral rim remains in silhouette from any angle.
    const beyond = new T.ShaderMaterial({
      uniforms: sea.u,
      side: T.DoubleSide,
      vertexShader: vertex,
      fragmentShader: `
       varying vec2 vUv;
       uniform float t,dusk;
       void main(){
         float q=smoothstep(.08,.89,vUv.y);
         float fleck=sin(32.*vUv.x+.45*t)*sin(44.*vUv.x+.18*t);
         vec3 c=mix(vec3(.003,.024,.067),vec3(.04,.34,.57),q*q);
         gl_FragColor=vec4(c*(.93+.07*fleck)*(1.-dusk*.84),1.);
       }`,
    })
    mesh(tunnel, new T.PlaneGeometry(36, 47), beyond, 0, -68, 31)
    material.fragmentShader = material.fragmentShader.replace(
      'gl_FragColor=vec4(fogMix(col',
      'col+=vec3(.02,.09,.14)*exp(-abs(P.y+61.)*.16);gl_FragColor=vec4(fogMix(col',
    )
    const arch = new T.CylinderGeometry(7, 6.1, 13, low ? 42 : 80, 10, true, -PI * 0.5, PI)
    const b = arch.attributes.position
    for (let i = 0; i < b.count; i++)
      b.setXYZ(i, b.getX(i) + 0.44 * rng(), b.getY(i), b.getZ(i) + 0.51 * rng())
    arch.computeVertexNormals()
    mesh(tunnel, arch, material, 0, -62.5, 18.2).rotation.x = -PI / 2
    for (const side of [-1, 1]) cube(tunnel, material, side * 7.3, -72, 18.5, 1.28, 19, 13)
  }
  face.computeVertexNormals()
  mesh(scene, face, material)
}
