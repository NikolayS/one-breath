import { waterColumn } from './layers.ts'
import { archReef } from './arch.ts'
import { dahabAxis } from './reef-light.ts'
import { sandfalls } from './sandfall.ts'
import { localReef } from './reef-visits.ts'
import { tarpon } from './tarpon.ts'
import { offshore } from './offshore.ts'
import { lilyPond } from './lily-pond.ts'
import * as T from 'three'
import { V, mesh, group, cube, cyl, ell, line, randGen, limestone } from './ocean.ts'
import { kelp } from './kelp.ts'
import { casinoLife } from './catalina-life.ts'
import { shoreBed, lighthouseSlope } from './habitat.ts'
import { passingAnimal, shoreAnimals } from './wildlife.ts'
import { coastalTraffic } from './pacific-surface.ts'
import { harborSeal } from './sea-lion.ts'
import { sandstoneLedges } from './shore-life.ts'
import { forestSites, bankRadius } from './drift.ts'
import { smooth } from './engine.ts'
const { PI, sin, cos, abs } = Math
const tau = 2 * PI

// The deformers displace even the duplicated edge vertices. Join the
// ring before computing normals and average the two face fans there.
function closedRows(g, segments) {
  const p = g.attributes.position
  for (let i = 0; i < p.count; i += segments + 1) p.setXYZ(i + segments, p.getX(i), p.getY(i), p.getZ(i))
  g.computeVertexNormals()
  const n = g.attributes.normal
  for (let i = 0; i < n.count; i += segments + 1) {
    const avg = V()
      .fromBufferAttribute(n, i)
      .add(V().fromBufferAttribute(n, i + segments))
      .normalize()
    for (const j of [i, i + segments]) n.setXYZ(j, avg.x, avg.y, avg.z)
  }
}
// Belize is about 300 m across. Put the line by one wall and spend
// most of the angular samples on that wall. The opposite side is out
// of sight. Keep the closed mesh so reflections never see a cut edge.
const belizeOffset = 136
const aroundRim = u => .27*u + (PI-.27)*u**7

// A surviving section of the old cave ceiling. The side of the hole
// visible from this line undercuts sharply just beneath the spires.
// The profile is an interpretation of the section in Dill et al. (1998),
// not a surveyed route. Project into metres along the visible arc.
function cavern(a: number, d: number) {
  const z = 146*cos(a)
  const brow = .59*sin(z*.47)+.24*sin(z*1.27+1)+.11*cos(z*3.73)
  const cut = smooth((d-33.7-brow)/3.8)
  const ribs = .82*cos(z*.65+.31*sin(.68*d))+.49*sin(z*1.54+.42*d)
  const face = .26*sin(3.1*z+.61*d)+.45*ribs+.4*brow
  // Leave intact root rock where the shelf carries the calcite.
  const root = smooth(Math.abs(d-33)/4)
  return face*root*smooth(d/4)+cut*(13+2.3*ribs+1.8*brow)*(1-smooth((d-45)/9))
}
function shaft(w, rng, feature) {
  const { scene, sea, low } = w
  const belize = feature === 'belize',
    pit = feature === 'pit',
    bells = feature === 'bells' || feature === 'kinha'
  const height = w.dive.site.max + (belize ? 20 : 7)
  const hard = sea.reefMaterial()
  hard.defines = { ...hard.defines, [belize ? 'BED_CHALK' : 'BED_CAVE']: 1 }
  if (feature === 'skylight') hard.defines = { ...hard.defines, SKYLIGHT: 1 }
  if (forestSites.includes(w.dive.site.id)) hard.defines = { ...hard.defines, FOREST_RIM: 1 }
  hard.fragmentShader = hard.fragmentShader.replace(
    'vec3 col=albedo*paint*',
    `
   float shine=max(.0,dot(normalize(cameraPosition-P),n));
   // Let the stone under the canopy match the rough lip. Keep the
   // brighter shaft deeper down where it outlines the density break.
   float light=1.;
   #ifdef FOREST_RIM
   light=smoothstep(.3,3.8,-P.y);
   #endif
   // The even glow of the shaft is light scattered from the water in it. It
   // ends with the daylight. Rock far below stays dark until a lamp finds it.
   float glow=light*min(1.,wallLight(P.y)*(1.-gloom));
   vec3 col=vec3(.02,.095,.10)*(1.-fade*.57)*glow+
     albedo*(paint+vec3(.09,.23,.2)*glow)*mix(.95,1.25+.42*shine,light)*`,
  )
  if (belize) hard.fragmentShader = hard.fragmentShader.replace('col*=1.-.86*fade;', `
    // Cool reflected light on the crumbling front edge, almost none
    // behind it. Fissures follow the bedding, across both meshes.
    float undercut=smoothstep(33.,36.,-P.y);
    float shelter=smoothstep(8.4,16.,-P.x)*undercut;
    float rills=noise(P.zy*vec2(1.8,.51))+.42*noise(P.zy*vec2(5.2,2.1));
    float crack=abs(sin(1.75*P.y+1.14*rills+.23*P.x));
    float pits=smoothstep(.54,1.,rills);
    col*=.64+.42*pits+.36*max(0.,n.y+.34*n.x);
    col*=1.-.49*(1.-smoothstep(.015,.21,crack))*pits;
    col*=mix(vec3(1.),vec3(.084,.16,.23),shelter);
    col*=1.-.86*fade;`)
  const wall = new T.CylinderGeometry(1, 1, height, low ? 80 : 150, low ? 75 : 160, true, PI * 0.83, tau)
  const pos = wall.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i),
      d = height / 2 - pos.getY(i),
      a = belize ? -PI/2 + aroundRim(2*wall.attributes.uv.getX(i)-1) : Math.atan2(x, z)
    const neck = 1 / (1 + Math.exp((d - (belize ? 30 : pit ? 4 : bells ? 10 : 6)) * -0.78))
    const radius =
      (belize ? 150 + 20 / (1 + Math.exp(-(d - 49) * 0.48)) : 6.25) +
      (pit ? 6 : belize ? -4 : bells ? 1.55 : 2.6) * neck +
      0.49 * sin(a * 7 + d * 0.41) +
      0.21 * cos(19 * a - d * 0.63) +
      0.15 * sin(d * 2.77 + 11 * a) +
      rng() * 0.2
    // Meet the surface shelf outside the swimming area, then narrow
    // gradually into the original cave neck.
    const lip = forestSites.includes(w.dive.site.id)
      ? (bankRadius(w.dive.site.id) + .71 - radius) * smooth((4.4 - d) / 3.21) : 0
    if (belize) {
      const r = radius + cavern(a, d)
      pos.setXYZ(i, belizeOffset + sin(a)*r, -d, cos(a)*r)
    } else pos.setXYZ(i, x * (radius+lip), -d, z * (radius+lip))
  }
  closedRows(wall, wall.parameters.radialSegments)
  mesh(scene, wall, hard).userData.sceneryMargin = .02
  const roof = feature === 'skylight' || feature === 'kinha' || pit
  if (roof) {
    // Keep the overhang attached to the rock wall. A horizontal sheet
    // across the camera's ascent path cut triangles out of the swimmer.
    const rim = bankRadius(w.dive.site.id)
    const inner = pit ? rim - .48 : 5.87
    const lip = new T.RingGeometry(inner, pit ? rim + 1.85 : 8, 96, 11)
    const p = lip.attributes.position
    for (let i = 0; i < p.count; i++) {
      const a = Math.atan2(p.getX(i), p.getY(i))
      const size = 1 + 0.026 * cos(4 * a) + 0.028 * sin(3 * a)
      const shelf = (Math.hypot(p.getX(i),p.getY(i))-inner)/(lip.parameters.outerRadius-inner)
      p.setXYZ(i, p.getX(i) * size, p.getY(i) * size, -0.39 - 0.68 * shelf - 0.24 * rng())
    }
    closedRows(lip, 96)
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
    // Broad eroded shoulders and stubs with a narrow drip at the end.
    // Put the triangle budget along the silhouette for these long columns.
    const flutes = [
      [.36,0],[.42,-.14],[.345,-.25],[.293,-.32],[.298,-.39],[.229,-.49],
      [.222,-.63],[.196,-.67],[.185,-.80],[.141,-.87],[.112,-.968],[.002,-1],
    ]
    const lathe = new T.LatheGeometry(
      (bells ? bellProfile : belize ? flutes : spikes).map((v) => new T.Vector2(...v)),
      belize ? 12 : 26,
    )
    const p = lathe.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i)
      const f = 1 + 0.055 * cos(11 * Math.atan2(x, z) + y) + rng() * 0.039
      p.setXYZ(i, x * f, y + 0.048 * sin(9 * x + 5 * z) + 0.09 * cos(5 * z - 4 * x) * y, z * f)
    }
    if (belize) closedRows(lathe, 12)
    else lathe.computeVertexNormals()
    const count = low ? 28 : 54
    const calcite = sea.mat(0xb4af84, 0.19, 0.31)
    calcite.fragmentShader = calcite.fragmentShader.replace(
      'vec3 paint=base;',
      `
      float rimStone=1.-smoothstep(.001,.045,abs(vUv.y-.5));
      float streak=.59+.36*noise(vec2(vUv.x*64.,vUv.y*5.))+.2*noise(P.xy*23.);
      // What light there is comes from above or from a lamp beside the eye. It
      // catches the shoulder of the stone and leaves the hollow below it dark.
      float above=smoothstep(-.62,.68,normalize(N).y), hollow=${bells ? 'smoothstep(.52,.9,vUv.y)' : '0.'};
      vec3 paint=base*streak*(.42+.95*above)*(1.-.56*hollow)*(.38+.76*abs(dot(n,v)))+.2*rimStone;
      // Lamps find the stone however little daylight reaches it. Calcite is
      // almost white and returns far more of them than the rock behind.
      float sky=min(1.,wallLight(P.y));
      ownLight=(1.-sky)*paint*(2.6*lamp(P)+(torchSource.w>0. ? 1.8*torchIrradiance(P) : 0.));
      paint*=sky;`,
    )
    if (belize) {
      calcite.uniforms.stone = hard.uniforms.stone ?? { value: null }
      calcite.vertexShader = calcite.vertexShader.replace('p=instanceMatrix*p;', `
        // Successive growth axes wander. Some columns broke off and
        // kept just their thicker shoulders. Don't displace the base.
        float id=instanceMatrix[3].z*6.2;
        float band=smoothstep(.03,.28,uv.y);
        float scar=smoothstep(-.26,.47,sin(id+2.));
        float drop=uv.y+sin(id);
        p.xz*=1.+band*(.29*sin(12.*drop)+.26*cos(id));
        p.xz+=band*vec2(.081*sin(7.*drop),.104*cos(5.*drop+id));
        p.y+=scar*.88*max(.0,-p.y-.52);
        p=instanceMatrix*p;`)
      calcite.fragmentShader = calcite.fragmentShader
        .replace('void main(){', limestone+'\nvoid main(){')
        .replace('vec3 result=fogMix(c,P);', `
      // Flutes follow the growth axis. The brightest side faces open
      // water, with a narrow blue return on the opposite flank.
      float wash=.5+.5*dot(n,normalize(vec3(.82,.31,-.53)));
      float vein=noise(vec2(22.*vUv.x+P.z,P.y*1.45))+.43*noise(P.zy*vec2(11.,4.));
      float chalk=stoneAlbedo(P*1.74,n).r;
      float flake=noise(vec2(P.z*4.1+P.x*.6,P.y*7.9));
      float exposure=smoothstep(.21,.86,vUv.y)*(.49+.51*smoothstep(-11.,-9.,P.x));
      c*=.26+.83*wash;
      c+=vec3(.35,.46,.48)*(.12+wash*wash*.57)*(.04+.86*vein)
        *(.31+.87*exposure)*sky*(1.-.94*dusk);
      c*=.29+.79*chalk+.47*flake;
      vec3 result=fogMix(c,P);`)
    }
    // In Belize a long pendant shares its flowstone shoulder with
    // smaller neighbouring spires. Keep every base inside the rim.
    const cluster = belize ? 3 : 1
    const out = new T.InstancedMesh(lathe, calcite, count*cluster),
      ob = new T.Object3D()
    const secondary = randGen(4219)
    const offsets = { kinha: 12, bells: 26, pit: 9, belize: 34 }
    const ledgeRadius = belize ? 146 : pit ? 10.5 : 6.6
    // World bearing is measured from +Z. The torus starts at +X, then
    // rotates in its own plane before it tips over into the horizontal.
    const twist = 0.33 * PI
    const relief = (a, z) => 0.85 * sin(5 * a) + 0.22 + 0.19 * cos(a * 31 + 3 * z)
    for (let i = 0; i < count; i++) {
      const f = (i + rng() * (belize ? .89 : .51)) / count
      const a = belize ? -PI/2 + (f - .5)*.36 : PI * .89 + tau*f,
        r = ledgeRadius - 0.23 + rng() * 0.42
      const h = offsets[feature] - relief(a - PI / 2 - twist, 0) + 0.18 + rng() * 0.28,
        k = 0.54 + rng() ** 1.2 * 1.2
      ob.position.set((belize ? belizeOffset : 0) + sin(a) * r, -h, cos(a) * r)
      ob.rotation.set(0.11 * cos(a), a, 0.09 * sin(a))
      ob.scale.set(1.2 * k, (bells ? 1.6 : belize ? 4.4 : 2.3) * k, 1.2 * k)
      if (belize) {
        const taper = 1+.1*cos(7.43*i)
        ob.scale.x *= taper
        ob.scale.z /= taper
        ob.position.y += .14
        ob.scale.y *= .92+.16*cos(3.74*i)
        ob.rotation.y += .37*i
        ob.rotation.z = .066*sin(3.74*i)
        ob.rotation.x = .035*cos(4.14*i)
      }
      ob.updateMatrix()
      out.setMatrixAt(i*cluster, ob.matrix)
      for (let j=1; j<cluster; j++) {
        const delta = (j===1 ? 1 : -1) * (.34+.52*secondary())
        const size = (.22+.38*secondary())*k
        ob.position.set(belizeOffset + sin(a)*r + .44 - .95*secondary(), -h+.18, cos(a)*r+delta)
        ob.rotation.set(.12*secondary()-.06,a+.32*j,.085*secondary()-.04)
        ob.scale.set(size*1.36, (3.9+2.1*secondary())*size, size*1.21)
        ob.updateMatrix()
        out.setMatrixAt(i*cluster+j,ob.matrix)
      }
    }
    scene.add(out)
    out.userData.sceneryMargin = .02
    const ledge = new T.TorusGeometry(ledgeRadius + 0.3, 1.65, 14, 116)
    const p2 = ledge.attributes.position
    for (let i = 0; i < p2.count; i++) {
      const x = p2.getX(i),
        y = p2.getY(i)
      let a = Math.atan2(y, x)
      if (belize) {
        const r = Math.hypot(x, y)
        a = PI - twist + aroundRim(2*ledge.attributes.uv.getX(i)-1)
        p2.setXY(i, r*cos(a), r*sin(a))
      }
      p2.setZ(i, p2.getZ(i) + relief(a, p2.getZ(i)) + 0.08 * sin(p2.getX(i) * 7 + p2.getY(i) * 9))
    }
    closedRows(ledge, 116)
    mesh(scene, ledge, hard, belize ? belizeOffset : 0, -offsets[feature], 0).rotation.set(-PI / 2, 0, twist)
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
// Illustrative encounters, with routes clear of the dive line. Keep
// baitfish in the upper bowl at Belize and the shark farther down.
export const transits: Record<number,[string,number]> = {
  1: ['hawksbill',8], 3: ['eagle ray',11], 24: ['hawksbill',6], 25: ['eagle ray',12],
  40: ['grey reef shark',16], 42: ['shark',21], 44: ['turtle',4],
}
export function landmarks(w) {
  const { site } = w.dive,
    f = site.feature
  if (site.id === 0) {
    sandfalls(w)
    const day = w.waterDay
    if (day && w.sea.u.dusk.value < .65) {
      const school = tarpon(w, day)
      const turtle = day.visit % 5 === 1 || w.dive.company?.tour ? passingAnimal(w, 'turtle', 6) : null
      w.animalPass = (t: number, depth: number) => {
        school(t, depth)
        turtle?.(t + day.phase, depth)
      }
    }
  }
  offshore(w)
  localReef(w)
  if (site.id === 1) w.arch = archReef(w, dahabAxis)
  const pass = transits[site.id]
  if (pass) {
    const swim = passingAnimal(w, ...pass)
    w.animalPass = w.waterDay ? (t: number, depth: number) =>
      swim(t + w.waterDay.phase, depth) : swim
  }
  if (!f) return
  const rng = randGen(613 * site.id)
  if (f === 'lighthouse') lighthouseSlope(w, rng)
  if (f === 'forest') kelp(w, rng)
  if (site.id === 39) w.animalPass = casinoLife(w)
  if (f === 'casa') {
    shoreBed(w, w.dive.target)
    w.animalPass = harborSeal(w)
    sandstoneLedges(w, rng)
  }
  if (f === 'canyon') {
    shoreBed(w, w.dive.target)
    w.animalPass = shoreAnimals(w)
  }
  if ([30, 31, 70].includes(site.id)) w.animalPass = coastalTraffic(w, w.animalPass)
  if (site.water === 'cenote' || f === 'belize') shaft(w, rng, f)
  if (site.water === 'cenote' && f !== 'lilies') lightShaft(w, f)
  if (f === 'lilies') lilyPond(w, rng)
  if (f === 'platform') platforms(w, rng)
  if (f === 'wreck') wreck(w, rng)
  if (['turtle', 'shark', 'manta'].includes(f)) {
    const swim = passingAnimal(w, site.id === 46 ? 'grey reef shark' : f)
    w.animalPass = w.waterDay ? (t: number, depth: number) => swim(t + w.waterDay.phase, depth) : swim
  }
}

// The cavern aperture casts a cluster of shafts. The falloff is calculated
// in view space for a soft cross section when viewed from the side.
// Length and lean of the beams that fall through a small opening.
const beams = (f: string) => ({ length: f === 'pit' ? 32 : f === 'skylight' ? 16 : 22, spread: f === 'pit' ? .142 : .19 })
// The middle of the patch of sunlight that they leave on a cloud, or nothing
// where they end above it.
export function beamFoot(f: string, depth: number) {
  const { length, spread } = beams(f)
  if (!['pit', 'skylight', 'bells', 'kinha'].includes(f) || depth > length) return null
  return { x: -.3 - spread * length / 2 - Math.tan(spread) * (depth - length * .49), z: -.25 }
}
// One bounding volume per opening. Integrate light along the actual
// sight line in the tilted frame of the shaft. The front and back of the
// cylinder are only limits, so neither can show up as a bright surface.
function lightShaft({ scene, sea, dive }, f: string) {
  const { length, spread } = beams(f)
  // Keep the exit face under the moving water. Otherwise its depth test
  // cuts a round hole out of the glow when seen from directly underneath.
  const trim = 1.37
  const extent = length-trim
  const salt = waterColumn(dive.site.id)?.salt ?? length+3
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.BackSide,
    uniforms: sea.u,
    vertexShader: `
      varying vec3 eye,exitPoint,up;
      void main(){
        // The support is built in metres and only rotated and translated.
        vec3 v=cameraPosition-modelMatrix[3].xyz;
        eye=v*mat3(modelMatrix);
        up=vec3(0.,1.,0.)*mat3(modelMatrix);
        exitPoint=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      uniform sampler2D lightField;
      uniform vec4 sunWater;
      uniform float t,dusk,fog;
      varying vec3 eye,exitPoint,up;
      const float shaft=${extent.toFixed(2)};
      void main(){
        float farEnd=length(exitPoint-eye);
        vec3 dir=(exitPoint-eye)/max(.001,farEnd);
        float span=length(dir.xz);
        vec2 along=dir.xz/max(.0001,span), crossRay=vec2(-along.y,along.x);
        float entry=0.;
        if(abs(dir.y)>.001)entry=max(.0,(-sign(dir.y)*.5*shaft-eye.y)/dir.y);
        float nearest=clamp(-dot(along,eye.xz)/max(.001,span),entry,farEnd);
        vec3 p=eye+dir*nearest;
        float fall=clamp(.5-p.y/shaft,0.,1.);
        float width=1.23+.28*fall;
        float reach=min(farEnd-entry,2.6*width/max(.001,span));
        float distance2=dot(p.xz,p.xz)/(width*width);
        float pool=exp(-.85*distance2);
        float veil=exp(-.31*distance2);
        // Integrating across adjacent ripples leaves the strongest streaks
        // perpendicular to the ray. Look straight up and they merge.
        float across=dot(crossRay,eye.xz)/width;
        vec2 q=.21*crossRay+.038*along;
        float clock=t*(.69+.45*sunWater.w);
        // Below El Pit's halocline the light has already crossed
        // the rippling interface. Its fine structure loses contrast.
        float depth=-cameraPosition.y-nearest*dot(dir,up);
        float mixed=smoothstep(${(salt-1).toFixed(1)},${(salt+2).toFixed(1)},depth);
        across+=mixed*.027*sin(clock*.96+across*5.73+p.z);
        float a=textureLod(lightField,q+vec2(across*.136,.008*clock),1.7+.65*mixed).a;
        float b=textureLod(lightField,q.yx+vec2(across*.327-.012*clock,.26+.005*clock),1.+1.3*mixed).a;
        float shimmer=smoothstep(.32,.82,.61*a+.39*b);
        shimmer=mix(.46,shimmer,smoothstep(.012,.21,span));
        float path=1.-exp(-reach*.34);
        float day=(1.-smoothstep(.05,.68,dusk))*sunWater.z;
        float atten=exp(-.46*fog*nearest)*(1.-.52*fall)*(1.-smoothstep(.84,1.,fall));
        float scatter=.67+.72*max(.0,dir.y);
        float alpha=path*day*atten*scatter*(.137*veil+(.21+.72*shimmer)*pool);
        gl_FragColor=vec4(.39,.84,1.,alpha);
      }`,
  })
  const beam = cyl(scene, mat, -.3-spread*length/2-.5*trim*Math.sin(spread),
    -length*.49-.5*trim*Math.cos(spread), -.25, 3.55, extent, 4.9, 24)
  beam.name = 'Cavern sunlight'
  beam.rotation.z = -spread
}
