import * as T from 'three'
import { V, mesh, vertex, valueNoise, common, diffuseCaustic, randGen, connect, vec } from './ocean.ts'
import { sceneImage } from './scene-image.ts'
import { coastalDepth } from './bathymetry.ts'
import { casinoSurveyDepth } from './catalina-bed.ts'
import { kelp } from './kelp.ts'
import { lighthouseBed } from './tether.ts'
import { canyonFans, colonyShadows, shoresColonies } from './shore-life.ts'
import { plateCorals, type Colony } from './plate-coral.ts'
import { rounds } from './wildlife.ts'
import { clamp, smooth } from './engine.ts'
import { reefCrust } from './reef-light.ts'
import { meadow } from './reef-visits.ts'
const { sin, cos, abs, PI, exp } = Math

// Metres below the surface. Casino Point uses a rounded collision surface
// over the boulders and wreck so the lens can glide between them.
export function bottom(x, z, zone = 0) {
  if (zone === 4) return casinoSurveyDepth(x, z)
  if (zone === 3) return shoreDepth(x, z)
  const axis = z + 2.2 * sin(0.24 * x + zone)
  const width = zone === 1 ? 4.5 : zone === 2 ? 7.5 : 6
  const bank = smooth((abs(axis) - width * 0.55) / (width * 0.85))
  const reef = 1.65 + 0.8 * cos(0.73 * x + sin(z)) + 0.35 * sin(1.1 * z + 0.4 * x)
  const swell = 0.49 * sin(0.34 * x + zone) + 0.47 * cos(0.42 * z) + 0.21 * sin(0.617 * x + 0.61 * z)
  const base = [10, 12.8, 14.1][zone] + 0.055 * -x
  return Math.max(
    5,
    base +
      swell -
      bank * (reef + [1.4, 4.4, 2.1][zone]) +
      0.08 * cos(x * 2.1 - z * 0.5) +
      0.05 * sin(3 * z + x),
  )
}
function sand(w, uniforms) {
  const count = w.low ? 100 : 190,
    surface = new T.PlaneGeometry(98, 98, count, count)
  surface.rotateX(-PI / 2)
  const p = surface.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, -bottom(p.getX(i), p.getZ(i), w.zone))
  surface.computeVertexNormals()
  const load = (file) => ({ value: sceneImage('assets/' + file + '.webp',
    { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: w.low ? 1 : 4 }) })
  const bottomMat = new T.ShaderMaterial({
    defines: w.zone === 1 ? { LIVING_ROCK: 1 } : {},
    vertexShader: vertex,
    uniforms: { ...w.sea.u, ...uniforms, grit: load('sand'), rock: load('stone') },
    fragmentShader:
      common + '\n#ifdef LIVING_ROCK\n' + reefCrust + '\n#endif' +
      `
 varying vec3 P,N; uniform sampler2D grit,rock;
 uniform vec3 swimmers[4];uniform float region;
 void main(){
  vec2 coord=P.xz+vec2(noise(P.xz*.49),noise(P.zx*.52))*.46;
  vec3 n=normalize(N);
  float reef=smoothstep(2.7,6.7,abs(P.z+2.2*sin(.24*P.x+region))+(noise(P.zx*.56)-.5)*5.);
  // Blend three projections to preserve detail on vertical channel walls.
  vec3 axis=pow(abs(n),vec3(4.));
  axis/=max(dot(axis,vec3(1.)),.001);
  vec3 warped=P+vec3(noise(P.xy*.42),noise(P.zy*.51),noise(P.xz*.39))*.39;
  vec3 coarse=texture2D(rock,warped.zy*.37).rgb*axis.x
             +texture2D(rock,warped.xz*.32).rgb*axis.y
             +texture2D(rock,warped.xy*.36).rgb*axis.z;
  vec3 grain=texture2D(rock,warped.xy*.89+warped.z*.33).rgb;
  float lichen=smoothstep(.35,.7,noise(warped.xy*1.9+P.z*.61)+.28*grain.g);
  coarse*=(.72+grain*1.35)*mix(vec3(.92,.88,1.08),vec3(1.29,1.12,.9),lichen);
  vec3 fine=texture2D(grit,coord*.31).rgb;
  fine=mix(fine,fine*texture2D(grit,coord.yx*.72+vec2(.24,.58)).rgb*1.45,.33);
  vec3 ground=mix(fine*vec3(.75,.99,1.14),coarse*vec3(.51,.79,.82),max(reef,1.-smoothstep(.52,.87,n.y)));
  float flash=caustic(P),sky=dot(n,normalize(vec3(.25,1.,.44)));
  #ifdef LIVING_ROCK
  // Off Sinai the banks are old coral, grown over from end to end. Between
  // them runs pale sand.
  float bank=max(reef,1.-smoothstep(.52,.87,n.y));
  ground=mix(1.2*fine*vec3(1.16,1.08,.96),1.35*reefCrust(P,n,coarse.g)*vec3(1.72,.96,.84),bank);
  #endif
  float shade=1.-.34*reef*smoothstep(.41,.93,noise(warped.zy*.95+P.x*.53));
  for(int i=0;i<4;i++){
    vec3 a=swimmers[i];float d=a.y-P.y;
    if(d<0.)continue;
    vec2 ad=(P.xz-a.xz-vec2(.17,.14)*d)/vec2(.85+d*.05,.54+d*.08);
    shade*=1.-.48*exp(-dot(ad,ad)*.8)*exp(-d*.12);
  }
  float illumination=(.51+.53*sky+.95*flash*sky)*shade;
  vec3 c=ground*illumination*vec3(.54,1.04,1.12)*exp(P.y*.029);
  c+=vec3(.01,.045,.057);
  gl_FragColor=vec4(fogMix(c*(1.-.79*dusk),P),1.);
 }`,
  })
  w.bed = mesh(w.scene, surface, bottomMat)
}
// Three.js gives every triangle corners of its own, which lights a boulder
// like cut glass. Share them and let the light run round its edges. A sixth of
// the corners is left to transform. `worn` blocks have broad lumps, the others
// keep the outline that the plate corals on them were fitted to.
function weathered(ball: T.IcosahedronGeometry, worn: boolean) {
  const { position } = ball.attributes, known = new Map<string, number>(), points: number[] = [], faces: number[] = []
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)], key = [x, y, z].map(v => Math.round(1e4 * v)).join()
    let at = known.get(key)
    if (at == null) {
      known.set(key, at = points.length / 3)
      const f = 0.96 + 0.07 * sin(x * 7 - y * 8) + (worn
        ? 0.11 * sin(x * 3.1 + z * 1.7 + 0.6) * cos(y * 3.7 + z * 2.3) + 0.04 * cos(z * 9 + x * 5)
        : 0.14 * sin(x * 11 + z * 4) * cos(y * 15 + z * 7))
      points.push(x * f, y * f, z * f)
    }
    faces.push(at)
  }
  ball.deleteAttribute('uv')
  ball.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  ball.deleteAttribute('normal')
  ball.setIndex(faces)
  ball.computeVertexNormals()
  ball.computeBoundingSphere()
  return ball
}
function formation(w) {
  const { sea, scene, low, zone } = w
  const rng = randGen(4438 + zone * 991)
  const hard = sea.reefMaterial()
  if (zone === 1) hard.defines = { ...hard.defines, BED_REEF: 1, LIVING_ROCK: 1 }
  const mats = [0xce5735, 0xde8526, 0xebb774, 0x9e5267, 0xe2aba0, 0x577b46].map((c, i) =>
    sea.mat(c, 0.13, 0.185),
  )
  const instances = mats.map(() => []),
    stone = [],
    colonies: Colony[] = [],
    grasses = [],
    fans = []
  const ob = new T.Object3D()
  const lay = (store, x, y, z, sx, sy, sz, turn = 0, pitch = 0, bank = 0) => {
    ob.position.set(x, y, z)
    ob.rotation.set(pitch, turn, bank)
    ob.scale.set(sx, sy, sz)
    ob.updateMatrix()
    store.push(ob.matrix.clone())
  }
  // On the Egyptian banks a boulder belongs to the reef. Let it sink back into
  // a steep face, or it sticks out like a ball on a wall.
  const settle = (x: number, z: number, h: number) => {
    if (zone !== 1) return [x, z]
    const dx = bottom(x + 0.6, z, zone) - bottom(x - 0.6, z, zone), dz = bottom(x, z + 0.6, zone) - bottom(x, z - 0.6, zone)
    const fall = Math.hypot(dx, dz) / 1.2, back = 0.52 * h * smooth((fall - 0.35) / 1.1) / Math.max(0.001, 1.2 * fall)
    return [x - dx * back, z - dz * back]
  }
  // Plate corals grow on the boulder that was laid last. Each colony takes a
  // fixed number of draws, so everything after it keeps its place.
  const shelf = (size: number, draws: number) => {
    let seed = 0
    for (let i = 0; i < draws; i++) seed = (seed * 31 + Math.floor(rng() * 65536)) % 2147483647
    colonies.push({ rock: stone.length - 1, size, seed })
  }
  const twig = (p, a, b, len, depth, shade) => {
    const tip = V(p.x + sin(a) * cos(b) * len, p.y + cos(a) * len, p.z + sin(a) * sin(b) * len)
    const r = 0.006 + depth * 0.005
    ob.scale.set(r, 1, r)
    connect(ob, p, tip)
    ob.updateMatrix()
    instances[shade].push(ob.matrix.clone())
    if (depth > 0)
      for (let dir of [-1, 1])
        twig(
          tip,
          a + dir * (0.19 + 0.37 * rng()),
          b + 0.18 * (rng() - 0.5),
          len * (0.6 + rng() * 0.38),
          depth - 1,
          shade,
        )
  }
  for (let j = 0; j < (low ? 155 : 350); j++) {
    const x = 70 * (rng() - 0.5),
      z = (rng() < 0.5 ? -1 : 1) * (4.5 + 21 * rng()) - 2.1 * sin(x * 0.24 + zone)
    const y = -bottom(x, z, zone)
    const h = 0.28 + 1.28 * rng() ** 2, [sx, sz] = settle(x, z, h)
    lay(
      stone,
      sx,
      y - 0.04,
      sz,
      h * (0.86 + rng()),
      h * 0.76,
      h * (0.76 + rng()),
      rng() * PI,
      rng() * 0.42,
      rng() * 0.26,
    )
    if (j % 5 === 0) {
      shelf(h, 24)
    } else if (j % 5 === 2) {
      for (let i = 0; i < 7; i++) {
        const a = rng() * 6.28,
          k = 0.09 + rng() * 0.125
        lay(
          fans,
          x + 0.29 * cos(a),
          y + 0.65 * h,
          z + 0.27 * sin(a),
          k,
          0.16 + rng() * 0.4,
          k,
          rng(),
          0.39 * sin(a),
          -0.46 * cos(a),
        )
      }
    } else if (j % 2) {
      const c = Math.floor(rng() * 5)
      const angle = rng() * PI * 2
      for (let dir = -2; dir <= 2; dir++) {
        twig(V(x, y + 0.48 * h, z), dir * 0.35, angle, 0.18 + rng() * 0.22, low ? 3 : 4, c)
      }
    }
  }
  // Smaller colonies along the lip of the channel, catching the lateral sun.
  const lip = [5.9, 4.96, 7.65][zone]
  for (let j = 0; j < (low ? 42 : 124); j++) {
    const x = (rng() - 0.5) * 33
    const side = j % 2 ? 1 : -1
    const z = side * (lip + (rng() - 0.55) * 2.68) - 2.2 * sin(x * 0.24 + zone)
    const y = -bottom(x, z, zone)
    const h = 0.26 + rng() * 0.61, [sx, sz] = settle(x, z, h)
    lay(stone, sx, y, sz, h * 1.17, h * 0.84, h, rng() * PI, 0.22, 0)
    const theta = rng() * PI
    if (j % 3 === 0) {
      const shade = Math.floor(rng() * 5)
      for (let k = -2; k <= 2; k++)
        twig(V(x, y + h * 0.57, z), k * 0.39, theta, 0.14 + rng() * 0.14, low ? 2 : 3, shade)
    } else if (j % 3 === 1) {
      shelf(h, 6)
    } else {
      for (let k = 0; k < 5; k++) {
        const a = k * 1.26,
          r = 0.036 + rng() * 0.081
        lay(
          fans,
          x + h * 0.26 * cos(a),
          y + h * 0.72,
          z + h * 0.26 * sin(a),
          r,
          0.26 + rng() * 0.3,
          r,
          a,
          0.25 * sin(a),
          -0.42 * cos(a),
        )
      }
    }
  }
  for (let i = 0; i < (low ? 78 : 185); i++) {
    const x = (rng() - 0.5) * 49,
      z = (rng() - 0.5) * 39
    if (abs(z) < 2 && rng() < 0.86) continue
    for (let j = 0; j < (low ? 23 : 56); j++) {
      const ax = x + (rng() - 0.5) * 2.66,
        az = z + (rng() - 0.5) * 2.31
      lay(
        grasses,
        ax,
        -bottom(ax, az, zone) + 0.07,
        az,
        0.015 + rng() * 0.022,
        0.24 + rng() * 0.42,
        0.13,
        rng() * PI * 2,
        0.18 * (rng() - 0.5),
        0.53 * (rng() - 0.5),
      )
    }
  }
  // On the Egyptian banks living-reef.ts plants the corals.
  if (zone === 1) for (const store of [colonies, fans, grasses, ...instances]) store.length = 0
  const batch = (geo, mat, arr) => {
    if (!arr.length) return
    const obj = new T.InstancedMesh(geo, mat, arr.length)
    arr.forEach((m, i) => obj.setMatrixAt(i, m))
    obj.computeBoundingSphere()
    scene.add(obj)
  }
  const rock = weathered(new T.IcosahedronGeometry(1, low ? 1 : 2), zone === 1)
  batch(rock, hard, stone)
  // They face the water over the channel and down the slope of the bank.
  if (colonies.length) plateCorals(w, {
    stone: rock.toNonIndexed(), rocks: stone, colonies,
    taken: rounds(zone),
    ground: (x, z) => -bottom(x, z, zone),
    open: (x, z) => V(
      bottom(x + 0.7, z, zone) - bottom(x - 0.7, z, zone), 0,
      bottom(x, z + 0.7, zone) - bottom(x, z - 0.7, zone) - 0.7 * Math.sign(z + 2.2 * sin(0.24 * x + zone)),
    ).normalize(),
  })
  batch(new T.CylinderGeometry(0.74, 1, 1, 12, 1, true), mats[0], fans)
  // The next twig covers the end of the one before, and the last is a few
  // millimetres wide. Closed ends would double their triangles.
  const branch = new T.CylinderGeometry(0.56, 1, 1, 5, 1, true)
  instances.forEach((a, i) => batch(branch, mats[i], a))
  const blade = new T.PlaneGeometry(1, 1, 1, 5).translate(0, 0.38, 0)
  const grass = sea.mat(0x739942, 0.15, 0.06)
  grass.vertexShader =
    'uniform float t;\n' +
    vertex.replace(
      'p=instanceMatrix*p;',
      `p=instanceMatrix*p;
  p.z+=sin(p.x*1.33+p.z+.91*t)*.134*uv.y*uv.y;
  p.x+=.13*uv.y*uv.y;
  `,
    )
  batch(blade, grass, grasses)
}
export function habitat(world) {
  const u = {
    swimmers: { value: Array.from({ length: 4 }, () => V(0, 85, 0)) },
    region: { value: world.zone },
  }
  world.shadows = u.swimmers.value
  if (world.zone === 4) return kelp(world, randGen(613 * world.dive.site.id))
  if (world.zone === 3) return shoreBed(world)
  sand(world, u)
  formation(world)
  if (world.zone === 1) meadow(world, (x,z) => bottom(x,z,1))
}

// The survey gives the large-scale shape. Add small drifts on the shelf,
// then incised clay benches on the canyon wall. Keep their mean level
// close to the survey and preserve clearance around the drop line.
export function shoreDepth(x, z, target = 0, siteId = 31) {
  const crest = 0.042 * sin(1.13 * x + 0.4 * z) + 0.034 * cos(1.4 * z + 0.66 * x)
  const swell = 0.11 * sin(0.54 * z + 0.22 * x) + 0.1 * cos(0.72 * x + 0.32 * z)
  if (!target) return 5.75 - 0.064 * x + crest + swell + 0.24 * sin(0.23 * z)
  const chart = coastalDepth(siteId, target, x, z)
  const bed = chart + crest + swell
  if (siteId !== 31 || chart < 15) return bed
  const incised = smooth((chart - 15) / 6) * smooth((Math.hypot(x, z + 0.49) - 1.8) / 2.4)
  const seam = chart + 0.22 * sin(x * 0.71 + z * 0.24) + 0.14 * cos(z * 0.48 - x * 0.99)
  const phase = seam / 3.86 + 0.19 * sin(seam * 0.305)
  const row = phase - Math.floor(phase)
  const bench = 3.86 * (smooth((row - 0.28) / 0.44) - row)
  return bed + incised * (bench + 0.07 * sin(seam * 2.4 + 0.42 * x))
}
// Lighthouse faces the promenade along -Z. The gradient, ripples and
// scattered reef debris are an interpretation of the slope, not soundings.
export function lighthouseSlope(w, rng) {
  const { site, target } = w.dive
  const depth = lighthouseBed(site, target)
  const floor = (x, z) => {
    const along = z + .49
    const relief = .26 * sin(x * .51 + along * .33) + .19 * sin(along * .81 - x * .25)
      + .05 * sin(along * 2.14 + x * 1.13)
    return depth + smooth((Math.hypot(x, along) - .9) / 2.8) * (.46 * along + relief)
  }
  sandFloor(w, floor, target, site.id)
  // Small limestone fragments clustered to either side of the sandy run.
  const count = w.low ? 96 : 216
  const rubble = new T.InstancedMesh(new T.IcosahedronGeometry(1, 1), w.sea.reefMaterial(), count)
  const rock = new T.Object3D()
  let x0, z0
  for (let i = 0; i < count; i++) {
    if (i % 12 === 0) {
      x0 = (i % 24 ? -1 : 1) * (3.6 + 6 * rng())
      z0 = rng() * 12 - 8
    }
    const x = x0 + rng() * 3 - 1.5, z = z0 + rng() * 2 - 1
    const r = .032 + .42 * rng() ** 4
    rock.position.set(x, -floor(x, z), z)
    rock.scale.set(r, r * (.36 + .42 * rng()), .75 * r)
    rock.rotation.set(-.42, rng() * PI, rng() * .5)
    rock.updateMatrix()
    rubble.setMatrixAt(i, rock.matrix)
  }
  w.scene.add(rubble)
}

export function shoreBed(w, target = 0) {
  const site = w.dive?.site?.id === 70 ? 70 : 31
  const floor = (x, z) => shoreDepth(x, z, target, site)
  if (site === 31) {
    if (target >= 20) canyonFans(w, floor)
  } else {
    // Outside Casa Beach the broken shelf still has Pacific water. Match
    // distant reef silhouettes to the fog instead of a blue-ocean photo.
    w.sea.shelf = true
    if (w.sea.u.sandyShelf) w.sea.u.sandyShelf.value = 1
    w.sea.u.tint?.value.copy(vec(0x64c9ae))
    w.sea.u.abyss?.value.copy(vec(0x0e4750))
  }
  sandFloor(w, floor, target, site)
  if (site === 31) {
    shoresColonies(w, target)
    colonyShadows(w, target)
    // Slots 0 and 1 follow the leopard sharks. Reuse the remaining
    // survey slots for the disc and athlete during line dives.
    if (target && w.plate) {
      w.bed.onBeforeRender = () => {
        if (w.lineGroup.visible && w.plate.visible) w.shadows[2].setFromMatrixPosition(w.plate.matrixWorld)
        else w.shadows[2].set(0,85,0)
        w.shadows[3].setFromMatrixPosition(w.player.root.matrixWorld)
      }
    }
  }
}

function sandFloor(w, floor, target, site) {
  const span = target ? 48 : 78
  const n = (w.low ? 70 : 128) * (target ? 1 : 1.5)
  const surface = new T.PlaneGeometry(span, span, n, n)
  surface.rotateX(-PI / 2)
  const p = surface.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, -floor(p.getX(i), p.getZ(i)))
  surface.computeVertexNormals()
  w.shadows ??= Array.from({ length: 4 }, () => V(0, 85, 0))
  const grit = typeof document === 'undefined' ? null : sceneImage('assets/sand.webp',
    { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: w.low ? 1 : 4 })
  if (site === 31) w.sharkCast = [new T.Vector4(0,0,0,0), new T.Vector4(0,0,0,0)]
  w.sandHeading = Array.from({ length: 4 }, () => new T.Vector2(1, 0))
  const sand = new T.ShaderMaterial({
    defines: { PACIFIC_BED: 1, ...(site === 31 && { SHORES_BED: 1 }), ...(site === 70 && { CASA_REEF: 1 }), ...(site === 9 && { LIGHTHOUSE: 1 }) },
    uniforms: {
      ...w.sea.u,
      grit: { value: grit },
      canyon: { value: target && site === 31 ? 1 : 0 },
      swimmers: { value: w.shadows },
      bearing: { value: w.sandHeading },
      ...(site === 31 && { sharkCast: { value: w.sharkCast } }),
    },
    // Transport the slow variations in drift with the terrain. Only the
    // ripples, shell fragments and fine sand need pixel-scale detail.
    vertexShader:
      valueNoise + `
      varying vec4 driftBed; varying vec2 grains;
      #ifdef SAND_PATCHES
        uniform vec4 sandPatches[SAND_PATCHES];
        flat varying vec4 patchTile;
      #endif
      ` +
      vertex.replace('vUv=uv;', `vUv=uv;
        #ifdef SAND_PATCHES
          patchTile=sandPatches[int(uv.x)];
        #endif
        vec2 q=P.xz;
        vec2 s=q+vec2(noise(q*.72),noise(q.yx*.64))*.24;
        driftBed=vec4(s,noise(q*.97),noise(q*.61));
        grains=vec2(noise(s*vec2(.42,1.79)),noise(q*.94));`),
    fragmentShader:
      common + diffuseCaustic +
      `
    varying vec3 P,N;
    varying vec2 vUv;
    varying vec4 driftBed; varying vec2 grains;
    uniform sampler2D grit; uniform vec3 swimmers[4]; uniform vec2 bearing[4];
    uniform float canyon;
    #ifdef SHORES_BED
      uniform vec4 sharkCast[2];
      uniform sampler2D colonyShade;
      uniform float colonySpan;
      #ifdef SAND_PATCHES
        flat varying vec4 patchTile;
      #endif
    #endif
    void main(){
      // fogMix replaces the seabed completely by 17 metres, sooner
      // in turbid water. Avoid shading the hidden sand a second time.
      vec3 travel=P-cameraPosition;
      float distanceToBed=length(travel);
      vec2 q=P.xz;
      float footprint=max(length(dFdx(q)),length(dFdy(q)));
      if(mirrorPass<.5 && cameraPosition.y<0. && (distanceToBed>=17. ||
          (sandyShelf>.5 && (distanceToBed-1.-nearField)*fog>2.42))){
        gl_FragColor=vec4(underwater(travel/distanceToBed),1.);
        return;
      }
      vec2 s=driftBed.xy;
      float phase=15.1*s.x+4.3*s.y+driftBed.z*2.82;
      float clay=canyon*smoothstep(14.,21.,-P.y)*smoothstep(.03,.38,1.-N.y);
      // A second ripple train splits and rejoins crests across the
      // sand. Sediment in the lee of a ridge smooths out its trough.
      float crossing=smoothstep(.22,.78,driftBed.w);
      float wave=mix(sin(phase),sin(11.7*s.x+6.8*s.y+3.5*grains.x),crossing);
      float ripple=wave*(.29+.73*grains.x)*(1.-.85*clay);
      #ifdef SHORES_BED
        // The alternating crests on the shallow shelf break into
        // low drifts and silty pockets down the canyon slope.
        float wall=smoothstep(15.,23.,-P.y);
        float bedDetail=noise(q*4.4);
        float grainBed=noise(q.yx*11.63);
        float wake=sin(phase*1.94+driftBed.w*2.73+bedDetail*.82);
        float tide=(1.-wall)*(1.-smoothstep(.05,.129,footprint));
        ripple=tide*(ripple+.24*wake)*(.42+.43*bedDetail);
      #endif
      vec3 n=normalize(N+vec3(-.14*ripple,0.,-.036*ripple));
      float grain=texture2D(grit,s*.28).g*.74+texture2D(grit,s.yx*.79).r*.4;
      // Tiny reflective pieces resolve only when close enough. At
      // grazing angles the original bright chips sparkled on every frame.
      float chips=mix(.5,noise(q*82.),1.-smoothstep(.004,.023,footprint));
      vec3 sand=mix(vec3(.39,.34,.235),vec3(.87,.84,.67),grain);
      sand+=.16*smoothstep(.76,.96,chips)-.13*(1.-smoothstep(.02,.21,chips));
      if(canyon>.5){
        float drift=grains.x;
        float shell=smoothstep(.8,.94,chips)*smoothstep(.36,.67,drift);
        sand*=vec3(.92,.952,.997)*(.81+.32*drift);
        #ifdef SHORES_BED
          sand+=vec3(.09,.08,.07)*shell;
        #else
          sand+=vec3(.28,.24,.21)*shell;
        #endif
        if(clay>.0){
          float level=14.75*P.y+1.8*noise(s*.51);
          float strata=cos(level)*.12+sin(level*3.1+.83)*.09+cos(level*5.28)*.052;
          sand=mix(sand,vec3(.42,.381,.333)*(.68+.59*grain+strata),clay);
        }
      }
      float shade=.796+.159*grains.y+.164*ripple+.25*grain;
      shade*=1.-.09*smoothstep(.17,.87,-wave)*(1.-clay)*grains.x;
      #ifdef SHORES_BED
        // Delicate beds of darker grains and pale shell chips
        // accumulate in the troughs. Fade the grains at a distance.
        float leeward=smoothstep(-.53,.83,-wave+.8*(bedDetail-.5));
        float speck=(grainBed-.5)*(1.-smoothstep(.022,.087,footprint));
        float sediment=smoothstep(.31,.91,bedDetail+speck*.66);
        float deposit=sediment*mix(leeward,1.,wall);
        sand*=vec3(.91,.972,1.058)*(.94+.3*speck-.17*deposit);
        // A ripple has a steep, dark slip face and a long lit back.
        // As the two trains cross, break the ridge into short scallops.
        float crest=cos(phase+.52*wake);
        float edge=tide*(1.-.83*crossing)*(.46+.54*grains.x);
        float lip=smoothstep(.25,.94,crest);
        shade*=1.+edge*(.32*lip-.36*smoothstep(.04,.75,-crest))-.092*deposit;
        float fragments=smoothstep(.65,.89,chips)*sediment*leeward;
        sand+=vec3(.07,.075,.065)*fragments-.10*smoothstep(.76,.96,chips);
        #ifdef SAND_PATCHES
          // Each 3.2 m tile has bare sand around its edge. Keep the
          // next tile out of view, even in the coarser mip levels.
          vec2 local=q-patchTile.xy;
          vec2 stamp=patchTile.zw+local/colonySpan;
          float contact=texture2D(colonyShade,stamp).r;
          shade*=mix(contact,1.,smoothstep(2.1,2.5,dot(local,local)));
        #else
          shade*=texture2D(colonyShade,.5+q/colonySpan).r;
        #endif
        if(wall>.0){
          // Trace clay seams through the bench cut by the survey.
          float ledge=9.8*P.y+2.41*driftBed.z+.88*bedDetail+1.24*speck;
          float seam=smoothstep(.71,.99,cos(ledge));
          float lip=smoothstep(.53,1.,cos(ledge+.8));
          float cut=smoothstep(.001,.05,1.-N.y+.025*speck);
          shade*=1.+wall*cut*(.21*lip-.25*seam-.09*sediment);
        }
      #endif
      #ifdef CASA_REEF
        // Light lost near the base of each outcrop, baked on the CPU.
        shade*=vUv.x;
        sand=mix(sand,vec3(.41,.35,.28)*(.72+.51*chips),1.-vUv.x);
      #endif
      for(int i=0;i<4;i++){
        vec3 a=swimmers[i];
        float h=a.y-P.y;
        vec2 offset=q-a.xz-vec2(.33,.14)*h;
        vec2 d=vec2(dot(offset,bearing[i]),dot(offset,vec2(-bearing[i].y,bearing[i].x)));
        #ifdef SHORES_BED
          if(i<2){
            // The photo swim also uses this floor for the bat ray and
            // halibut. Only the tagged shark slots have a positive scale.
            vec4 tail=sharkCast[i];
            if(tail.w>0.){
              if(h>=0. && h<2.3 && dot(d,d)<1.9){
                vec2 p=d/tail.w;
                float s=clamp(-p.x/.314,0.,3.);
                float z=mix(mix(0.,tail.x,min(s,1.)),tail.y,clamp(s-1.,0.,1.));
                float blur=.03+.115*h;
                float across=abs(p.y-mix(z,tail.z,max(0.,s-2.)));
                float width=.093-.075*smoothstep(.0,.71,-p.x)-.069*smoothstep(.34,.59,p.x);
                float ends=max(max(p.x-.527,-.87-p.x),0.);
                float trunk=length(vec2(across,ends))-width;
                float fin=length((vec2(p.x+.6*across-.20,across-.15))*vec2(1.,.5))-.058;
                float ink=1.-smoothstep(-blur,1.6*blur,min(trunk,fin));
                shade*=1.-.66*ink*exp(-1.05*h)*(1.-smoothstep(1.15,2.3,h));
              }
              continue;
            }
          }
          // Soft penumbra at the plate. Let it broaden with the gap
          // to the sloping bed, then dissolve in the deeper murk.
          if(i>=2 && canyon>.5){
            float radius=(i==2?.275:.214)+.153*max(h,0.);
            float blur=exp(-dot(d,d)/(radius*radius)-.48*abs(h));
            shade*=1.-.60*blur*(1.-.68*wall);
            continue;
          }
        #endif
        d/=vec2(.51,.135)+.21*max(0.,h);
        shade*=1.-.64*exp(-dot(d,d)-.63*abs(h));
      }
      float sun=max(0.,dot(n,normalize(vec3(.53,1.,.33))));
      #ifdef SHORES_BED
        // Cast the shelf light from the same quarter as the sun in the haze.
        sun=max(0.,dot(n,normalize(vec3(-.607,1.,-.607))));
        float flash=shelfCaustic(P);
      #else
        float flash=caustic(P);
      #endif
      // Suspended sediment diffuses the sharp, high-frequency caustics
      // on the shelf. At depth broad moving light remains on the sand.
      if(canyon>.5){
        float scattered=smoothstep(.35,5.9,-P.y*fog);
        flash=mix(flash,.1+.64*sunPatch(P),scattered);
      }
      #ifdef LIGHTHOUSE
        // Dampen the sharp surface ripples on the deeper part of the slope.
        flash*=exp(.045*P.y);
        sand*=mix(vec3(1.),vec3(.28,.92,1.94),smoothstep(6.,39.,-P.y));
      #endif
      vec3 lit=sand*vec3(.85,1.,.81)*(.421+.51*sun+.47*flash*sun)*shade;
      // The pale sand and exposed clay keep their contrast against the
      // blue-green water as the view adapts to lower ambient light.
      float exposure=mix(exp(.036*P.y),.21+1.03*exp(.023*P.y),canyon);
      #ifdef CASA_REEF
        // This shelf is no deeper than the lit one at the Shores.
        exposure=.27+1.03*exp(.023*P.y);
      #endif
      lit*=exposure*(1.-.81*dusk);
      lit*=mix(vec3(1.),vec3(.54,.87,1.),canyon*smoothstep(9.,32.,-P.y));
      gl_FragColor=vec4(fogMix(lit,P),1.);
    }`,
  })
  w.bed = mesh(w.scene, surface, sand)
  w.bed.userData.sceneryMargin = .02
  if (target) w.shoreFloor = floor
}
