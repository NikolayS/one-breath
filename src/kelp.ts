import * as T from 'three'
import { mesh, common, vertex, randGen } from './ocean.ts'
import { smooth } from './engine.ts'
import { coastalDepth } from './bathymetry.ts'
import { rockpool } from './california-benthos.ts'
import { lobsterDen } from './spiny-lobster.ts'
import { seaLion } from './sea-lion.ts'
import { sheephead } from './sheephead.ts'
import { seaState } from './swell.ts'
import { casinoClumps, casinoDepth, casinoMarkers, casinoMarkersMesh, casinoMaterial, casinoRail, casinoSand } from './catalina-bed.ts'

const { PI, sin, cos, pow, hypot } = Math
const tau = 2 * PI

// The swell propagates through stipes, floats and blades together. The local
// flex term starts at zero at the petiole and increases towards the tip.
const surge =
  `
  uniform float t;
  attribute vec2 blade;
  #ifdef AVALON
    attribute float rootY;
  #endif
  varying float hue;
  uniform vec4 trainA,trainB;
` +
  vertex.replace(
    'P=(modelMatrix*p).xyz;',
    `
  hue=blade.y;
  float freeEnd=blade.x*blade.x;
  bool floating=hue>2.;
  if(floating){
    hue-=2.;
    freeEnd*=.11;
  }
  if(hue<0.) freeEnd*=.12;
  float surge=.73*t+p.z*.22+.32*p.y;
  float drag=.44*sin(surge)+.21*sin(.49*t+.15*p.x-p.y*.31);
  float crossFlow=.24*sin(.55*t+p.y*.38+p.x*.31);
  float bend=sin(2.8*t+3.4*p.z+3.2*p.y-3.8*blade.x);
  #ifdef AVALON
  float height=smoothstep(rootY+.63,rootY+5.4,p.y);
  #else
  float height=smoothstep(-BOTTOM,-BOTTOM+6.,p.y);
  #endif
  p.x+=drag*height+freeEnd*(.17*sin(surge)+.05*bend);
  p.z+=crossFlow*height+freeEnd*(.13*cos(surge)+.055*bend);
  p.y+=freeEnd*(.105*bend+.19*cos(surge)+.045*uv.y*sin(5.3*t+p.z*4.));
  if(floating){
    // Follow the same long waves as the diver and float. The flexible
    // tips ride on top while the stronger stipe stays just submerged.
    float lift=trainA.w*sin(dot(p.xz,trainA.xy)-t*trainA.z)
              +trainB.w*sin(dot(p.xz,trainB.xy)-t*trainB.z);
    p.y+=smoothstep(-.15,-.027,position.y)*lift;
  }else p.y=min(p.y,-.111+.018*cos(t+position.x));
  n.y-=.16*height*cos(surge)*n.x;
  n.x+=freeEnd*.34*bend*n.y;
  P=(modelMatrix*p).xyz;`,
  )

const frond =
  common +
  `
  varying vec3 P,N;
  varying vec2 vUv;
  varying float hue;
  void main(){
    #ifdef SWIMMING
    // A passing frond should brush past the housing instead of filling
    // the whole view as the lens crosses the thin sheet.
    if(distance(P,cameraPosition)<.34) discard;
    #endif
    vec3 n=normalize(N);
    vec3 v=normalize(cameraPosition-P);
    if(dot(n,v)<0.) n=-n;
    float side=abs(vUv.y);
    float margin=smoothstep(.74,.99,side);
    float midrib=1.-smoothstep(.015,.1,side);
    float tissue=noise(P.xz*3.7+P.y*.71);
    // Fade the corrugations before a single pixel covers a full fold.
    // A fixed number of stripes shimmered on the receding fronds.
    vec2 footprint=fwidth(vUv);
    float veins=sin(vUv.x*46.-side*4.)*(1.-smoothstep(.02,.081,footprint.x));
    vec3 leaf=mix(vec3(.34,.27,.063),vec3(.82,.61,.119),hue);
    leaf*=.77+.36*tissue+.18*midrib+.068*veins+.27*margin;
    vec3 sun=normalize(vec3(-.47,1.,-.26));
    float transmission=max(0.,dot(-n,sun));
    float wrap=clamp(.53+.47*dot(n,sun),0.,1.);
    float shine=pow(max(dot(reflect(-v,n),sun),0.),23.);
    float surface=exp(min(0.,P.y)*.046);
    float caustics=caustic(P);
    float light=surface*(.36+.45*wrap+.47*caustics);
    vec3 col;
    // Corrugated golden blades, brighter air bladders and the olive
    // understorey all belong to a single batch.
    if(hue<0.) col=vec3(.19,.27,.078)*(.74+tissue*.48+.48*light);
    else if(hue>1.) col=vec3(.88,.58,.096)*(.29+.77*light+.44*wrap);
    else {
      float ribs=sin(23.*vUv.y+8.*vUv.x+4.5*tissue)*(1.-smoothstep(.04,.17,footprint.y));
      float sunward=smoothstep(.02,.93,dot(-v,sun));
      // Backlight glows through the thin outer edges. Older, thicker
      // tissue and the folded bases stay dark against the open water.
      float thin=.43+.43*tissue+.19*margin+.21*hue-.16*midrib+.083*ribs;
      float lit=surface*sunward*thin*(.19+.71*transmission+.32*light);
      col=leaf*(vec3(.18,.32,.26)+vec3(.98,.92,.69)*light*(.52+.59*wrap));
      col+=vec3(1.,.67,.081)*lit;
      col*=.8+.26*tissue+.08*ribs+.13*margin;
    }
    col+=vec3(.69,.92,.84)*shine*.24*surface;
    col*=1.-.7*dusk;
    if(dusk>.42) col+=lamp(P)*leaf*(.67+.33*abs(dot(n,v)));
    // Thin fronds catch the backlight much farther out than opaque rock.
    float path=max(0.,length(cameraPosition-P)-1.);
    float fogAmount=1.-exp(-pow(path*fog*.67,1.63));
    vec3 water=deep(-v)*(1.-.77*dusk);
    if(P.y>-.145 && cameraPosition.y>0.){
      vec3 exposed=col*vec3(.73,.63,.43)+vec3(.32,.38,.47)*shine;
      gl_FragColor=vec4(exposed,1.);
      return;
    }
    // Keep the blades luminous at the surface. Deep stipes lose the
    // orange-red component, and the same shafts cross plant and rock.
    col*=mix(vec3(1.),vec3(.48,.78,.94),smoothstep(2.,18.,-P.y));
    col*=.51+.93*sunPatch(P)+.14*smoothstep(4.,12.,-P.y);
    gl_FragColor=vec4(mix(col,water,fogAmount)+scatterLight(-v,path+1.),1.);
  }`

// Measure each transformed boulder once before visibility culling changes
// the draw list. The camera needs clearance over both the lens and the
// sight line. Keep these bounds out of the simulated bathymetry.
function cameraRail(rocks) {
  const vertices = rocks.geometry.attributes.position
  const matrix = new T.Matrix4(), p = new T.Vector3()
  const caps = []
  let ceiling = -Infinity
  for (let i = 0; i < rocks.count; i++) {
    rocks.getMatrixAt(i, matrix)
    const { x, z } = p.setFromMatrixPosition(matrix)
    let top = -Infinity, radius2 = 0
    for (let k = 0; k < vertices.count; k++) {
      p.fromBufferAttribute(vertices, k).applyMatrix4(matrix)
      top = Math.max(top, p.y)
      radius2 = Math.max(radius2, (p.x - x) ** 2 + (p.z - z) ** 2)
    }
    caps.push({ x, z, top: top + .24, radius: Math.sqrt(radius2) })
    ceiling = Math.max(ceiling, top + .24)
  }
  return (eye, aim) => {
    const y = eye.y, low = Math.min(y, aim.y)
    if (low > ceiling) return
    const dx = eye.x - aim.x, dz = eye.z - aim.z
    const span = Math.max(.01, hypot(dx, dz))
    for (const { x, z, top, radius } of caps) {
      if (top <= low) continue
      const u = x - aim.x, v = z - aim.z
      const along = (dx * u + dz * v) / span
      const t = Math.max(0, Math.min(1, along / span))
      const miss = hypot(u - t * dx, v - t * dz) - radius
      if (miss >= 1) continue
      // Raise the lens gradually over the last metre of approach.
      const edge = along + (top > aim.y ? -radius : radius)
      const fraction = Math.max(.15, Math.min(1, edge / span))
      const required = aim.y + (top - aim.y) / fraction
      eye.y = Math.max(eye.y, y + (required - y) * smooth(1 - miss))
    }
  }
}

// Broken ledges slope down toward the blue. Keep the plate clear and place
// each rock on the same terrain sampled by the ground vertices.
function reef(world, rng, bottom, clumps?:number[][]) {
  const { scene, sea, low, dive } = world
  const mat = sea.reefMaterial()
  const cove = dive.site.id === 30
  const park = dive.site.id === 39
  const swimming = world.zone === 4
  const markers = park ? casinoMarkers(dive.target) : null
  if (cove || park) {
    // A continuous upward-facing height field and closed rock meshes.
    // Their reverse faces are behind the surface of the stone.
    mat.side = T.FrontSide
    mat.defines.COVE_FLOOR = 1
    if (park) casinoMaterial(mat,swimming)
    // All of this patch lies well below the surface. It never needs
    // to refract a view of the land or sample the reflection atlas.
    sea.rimMaterials?.delete(mat)
  }
  function height(x, z) {
    if (park) return -casinoDepth(dive.target,x,z)
    const r = hypot(x, z)
    const bank = smooth((r - 2.5) / 4)
    return (
      (cove ? -coastalDepth(30, dive.target, x, z) : -bottom) +
      0.26 +
      0.18 * sin(x * 1.75 + z) +
      0.07 * cos(3.7 * z - x) +
      bank * (0.91 + 0.87 * cos(z * 0.92 + x * 0.51) + 0.42 * sin(x * 1.83 + z * 2.2)) -
      (cove ? 0 : 5 * smooth((r - 9) / 8))
    )
  }
  const count = swimming ? (low ? 88 : 136) : park ? (low ? 70 : 108) : low ? 76 : 132
  const ground = new T.PlaneGeometry(40, 40, count, count)
  ground.rotateX(-PI / 2)
  const p = ground.attributes.position
  if(swimming) {
    // A 24 m swim radius plus the trailing camera and underwater haze.
    // Preserve local resolution and spend the last eight metres of the
    // grid on the distant continuation of the reef.
    const apron=(u:number)=>u+Math.sign(u)*.45*Math.max(0,Math.abs(u)-12)**2
    for(let j=0;j<p.count;j++)p.setXYZ(j,apron(p.getX(j)),0,apron(p.getZ(j)))
  }
  for (let j = 0; j < p.count; j++) p.setY(j, height(p.getX(j), p.getZ(j)))
  // Bake contact under each boulder into the unused terrain UV channel.
  // Only visit the handful of vertices inside each stone's footprint.
  const shade = ground.attributes.uv
  if (cove || park) for (let j = 0; j < p.count; j++) {
    shade.setX(j, 1)
    if (park) {
      const x=p.getX(j), z=p.getZ(j)
      shade.setY(j,casinoSand(dive.target,x,z,-p.getY(j)))
      const under=hypot(x-markers.bronze.x,z-markers.bronze.z)
      const below=hypot((x-markers.boat.x)*.86,(z-markers.boat.z)*.36)
      shade.setX(j,.41+.59*smooth((Math.min(under,below)-.81)/.95))
    }
  }
  ground.computeVertexNormals()
  const bed=mesh(scene, ground, mat, 0, 0, 0)
  bed.userData.sceneryMargin = .02
  if(swimming)world.bed=bed
  const geo = new T.IcosahedronGeometry(1, low ? 1 : 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const ripple = 1 + 0.17 * sin(x * 6 + y * 4) * cos(z * 5 + x * 3) + 0.065 * cos(y * 15 - x * 4)
    pos.setXYZ(i, x * ripple, y * ripple, z * ripple)
  }
  geo.computeVertexNormals()
  if (cove || park) {
    // This material reads UV.x as exposure on both meshes. Bake it
    // before instancing to avoid a dark longitude seam on each stone.
    const { uv, normal } = geo.attributes
    for (let j = 0; j < uv.count; j++){
      uv.setX(j, .65 + .52 * smooth((normal.getY(j) + .25) / .98))
      if(park)uv.setY(j,-1)
    }
  }
  const rocks = new T.InstancedMesh(geo, mat, low ? 80 : 190)
  const pivot = new T.Object3D()
  for (let i = 0; i < rocks.count; i++) {
    const az = rng() * tau
    const r = 1.45 + 10 * rng()
    let x = r * cos(az),
      z = r * sin(az)
    let size = (0.17 + 1.35 * pow(rng(), 2)) * (0.33 + 0.67 * smooth((r - 1.4) / 3))
    if (park) {
      const shelf = 1-casinoSand(dive.target,x,z,-height(x,z))
      const marker = Math.min(hypot(x-markers.bronze.x,z-markers.bronze.z),
        hypot(x-markers.boat.x,(z-markers.boat.z)*.45))
      size *= .11+1.02*shelf*smooth((marker-1.48)/1.08)
      // On the outer sand flat a small exposed rock provides the hard
      // substrate to which the haptera can attach below each stipe.
      if(i<clumps.length){
        x=clumps[i][0]
        z=clumps[i][1]
        size=.39+.16*sin(2.3*i)
      }
    }
    pivot.position.set(x, height(x, z) - 0.06, z)
    pivot.scale.set(size, 0.34 * size + 0.35 * rng() * size, size * (0.65 + 0.57 * rng()))
    pivot.rotation.set(rng() * 0.38, az + 0.6 * rng(), 0.43 * (rng() - 0.5))
    pivot.updateMatrix()
    rocks.setMatrixAt(i, pivot.matrix)
    if (cove || park) {
      const step = 40 / count
      const reach = 1.7 * size + step
      const left = Math.max(0, Math.ceil((x + 20 - reach) / step))
      const top = Math.max(0, Math.ceil((z + 20 - reach) / step))
      for (let row = top; row <= Math.min(count, (z + 20 + reach) / step); row++)
        for (let col = left; col <= Math.min(count, (x + 20 + reach) / step); col++) {
          const k = row * (count + 1) + col
          const d = hypot(x - p.getX(k), z - p.getZ(k))
          const contact = smooth((d - .42 * size) / (reach - .42 * size))
          shade.setX(k, Math.max(.32, shade.getX(k) * (.47 + .53 * contact)))
        }
    }
  }
  scene.add(rocks)
  // Keep the den on rock. The 20 m park station is a deeper sand flat.
  if (cove || (park && dive.target <= 15)) {
    const x = park ? 3.38 : -2.46, z = park ? -.86 : .72
    lobsterDen(world,mat.uniforms.stone,x,height(x,z)+.089,z,park ? -1.12 : 1.86)
    rockpool(world,mat.uniforms.stone,height)
  }
  if (cove) world.clearReef = cameraRail(rocks)
  if (park) {
    casinoMarkersMesh(world, mat)
    if (!swimming) world.clearReef = casinoRail(world,cameraRail(rocks))
  }
  rocks.userData.sceneryMargin = .02
  return height
}

export function kelp(w, rng) {
  const { sea, scene, low } = w
  const bottom = w.dive.site.max + 3
  const cove = w.dive.site.id === 30
  const park = w.dive.site.id === 39
  const clumps = park ? casinoClumps(w.dive.target,low) : null
  const ground = reef(w, rng, bottom, clumps)
  if (park) {
    w.shoreFloor = (x, z) => -ground(x, z)
    if (sea.u.canopyVisibility) sea.u.canopyVisibility.value = .2
  }
  if (cove) {
    w.shoreFloor = (x, z) => -ground(x, z)
    const lion = seaLion(w), fish = sheephead(w)
    w.animalPass = (t, depth) => {
      lion(t, depth)
      fish(t, depth)
    }
  }
  const positions = [],
    uv = [],
    blade = [],
    indices = []
  const roots: number[] = []
  let rootY = 0
  // Each blade has a rolled edge and a raised central vein. The primary
  // stipe has a triangular cross section to keep it visible from the side.
  function strip(steps, hue, stipe, path, cols = stipe ? 4 : low ? 2 : 3) {
    let i = positions.length / 3
    for (let j = 0; j <= steps; j++) {
      const a = j / steps
      for (let k = 0; k < cols; k++, i++) {
        const side = (2 * k) / (cols - 1) - 1
        positions.push(...path(a, side))
        if (park) roots.push(rootY)
        uv.push(a, side)
        blade.push(stipe ? 0 : a, hue)
        if (j && k) indices.push(i - cols - 1, i - 1, i, i - cols - 1, i, i - cols)
      }
    }
  }
  const anchors = []
  const drift = randGen(4882)
  // A separate sequence leaves the positions of fish and neighbouring
  // holdfasts unchanged when a blade is shortened or missing.
  const growth = randGen(8975)
  for (let j = 0; j < (clumps?.length ?? (low ? 16 : 28)); j++) {
    const az = j * 2.39996 + 0.53
    const radius = 4.85 + rng() * 6.5
    let x = -1.5 - Math.abs(cos(az)) * radius,
      z = sin(az) * radius
    if (park) {
      x=clumps[j][0]
      z=clumps[j][1]
    } else if (cove) {
      // Neighbouring stipes emerge in groups from a common rocky patch.
      if (j % 3 === 2) {
        x = anchors[j - 1][0] + 0.17 * cos(az)
        z = anchors[j - 1][1] + 0.19 * sin(az)
      } else if (j % 5 === 0) {
        x = -4.08 - 0.95 * rng()
        z = (rng() - 0.5) * 9
      }
      if (Math.abs(z) < 3.2) x = Math.min(-4.15, x)
      anchors.push([x, z])
    }
    const root = ground(x, z) - 0.41
    rootY = root
    const phase = rng() * tau
    const height = j % 3 === 1 ? -root - 0.15 : -root * (j % 4 === 0 ? 0.38 + 0.36 * rng() : 0.8 + 0.2 * rng())
    const lean = park ? -.28 + .74*rng() : -0.93 + 2.42 * rng()
    const close = hypot(x, z) < (low ? 6.1 : 8)
    const sway = 0.84 + 1.47 * rng()
    const bow = 1.14 + .74 * cos(phase + x)
    const stem = (a: number) => {
      const pull = bow * sin(PI*a)
      return [
        x + 0.36 * (sin(height * a * 0.66 + phase) - sin(phase)) + a * lean - .47*pull,
        root + height * a,
        z + 0.43 * (cos(height * a * 0.44 + phase) - cos(phase)) + a * sway * sin(phase) + pull,
      ]
    }
    strip(36, 0.56, true, (a, k) => {
      const [X, Y, Z] = stem(a)
      const r = 0.012
      return [X + r * cos(k * PI), Y, Z + r * sin(k * PI)]
    })
    if (j % 3 === 1) {
      // Giant kelp turns along the surface once it reaches daylight.
      // Keep the crown connected to the last stipe ring in the same draw.
      // Values over 2 in the hue channel identify floating blades.
      const [startX, , startZ] = stem(1)
      const length = 1.76 + drift() * 1.87
      const azimuth = 2.36 + .94 * drift()
      const dx = cos(azimuth), dz = sin(azimuth)
      const tip = (a: number) => {
        const curve = .21 * sin(7.3 * a) + .14 * a * sin(4 * a + phase)
        return [
          startX + length * a * dx + curve * dz,
          -.15 + .139 * smooth(a * 6.4),
          startZ + length * a * dz - curve * dx,
        ]
      }
      strip(18, 2.42, true, (a, k) => {
        const [X, Y, Z] = tip(a)
        const roll = k * PI, width = .012 * cos(roll)
        return [X + width * dz, Y + .012 * sin(roll), Z - width * dx]
      })
      const pairs = low ? 10 : 13
      for (let i = 0; i < pairs; i++) {
        const [X, Y, Z] = tip(.13 + .87 * i / pairs)
        const side = i % 2 ? 1 : -1
        const length = .43 + drift() * .49
        const curl = drift() * tau
        const width = .037 + drift() * .043
        strip(4, 3.12, true, (a, k) => {
          const r = .003 + .019 * sin(PI * a)
          return [X + side * dz * .061 * a + dx * r * cos(k * PI),
            Y + r * sin(k * PI), Z - side * dx * .061 * a + dz * r * cos(k * PI)]
        })
        strip(low ? 7 : 9, 2.15 + .58 * drift(), false, (a, k) => {
          const rib = sin(PI * a ** .71)
          const fold = sin(14*a+curl)
          const near = (.061 + length*a*(.87-.36*a)) * side
          const wave = width*k*rib*(1+.26*fold)
          const run = length*a*a*.82
          return [X + dx*(run+wave) + dz*near,
            Y + .028*fold*a + .019*wave/width + .014*rib, Z + dz*(run+wave) - dx*near]
        })
      }
    }
    let angle = phase
    const length = .94 + .46 * growth()
    // Adjacent stipes at Casino Point vary in age and exposure. Short,
    // broad blades sit in the lee, narrower ribbons stream in the surge.
    const stream=park ? .5+.5*sin(phase*2.71+x*.4) : .5
    const vigor=park ? .5+.5*cos(phase+z*.42) : .5
    const spacing = park && !close ? .163 : .127
    for (let h = 0.17; h < height; h += spacing + 0.176 * rng()) {
      const [X, Y, Z] = stem(h / height)
      angle += 2.49 + 1.17 * rng() + (park ? .42*sin(1.68*h+phase) : 0)
      const width = (0.054 + 0.091 * rng())*(1.25-.5*stream),
        span = 0.46 + 0.58 * rng(),
        twist = 2.07 * rng() - 1
      const hue = 0.17 + 0.65 * rng()+.29*(vigor-.5)
      const lift = .19 + .57 * rng()
      const bend = .65 + rng() * 1.7
      const towards = cos(angle), across = sin(angle)
      // Bare sections vary with age, including short runs of missing
      // blades on the shaded lower stipe. Keep the growing tip dense.
      const patch = sin(h*2.13 + phase) + .58 * cos(h*3.84 + angle*.05)
      if (h < height-.46 && growth() < .035+.41*smooth((patch-.01)/1.15)) continue
      // Each lateral blade has a tiny pear-shaped gas bladder at its base.
      // Merge it with the frond, and elide the geometry on distant plants.
      if (close)
        strip(low ? 3 : 4, 1.12, true, (a, k) => {
          const r = 0.006 + 0.017 * sin(PI * pow(a, 1.36))
          return [
            X + 0.054 * a * towards + r * cos(PI * k),
            Y + 0.084 * a,
            Z + 0.054 * a * across + r * sin(PI * k),
          ]
        })
      // Cap long canopy detail to keep even the deep line on 16-bit indices.
      const steps = !close ? 6 : low ? 7 : park && height > 16 ? 9 : 11
      // A float lifts the blade at its base. Farther out, its weight
      // and the shared current fold the tip back through the clump.
      const reach = span * length * (.8+.4*stream)
      const sweep = .33 + .28 * cos(h*.93 + x*.61) + .44*(stream-.5)
      const drop = .405 + 1.24*lift - .14*patch + .65*(.5-vigor)
      const curl = growth() * tau
      strip(steps, hue, false, (a, k) => {
        const rib = sin(PI * a**.84)
        const edge = k * width * (.03 + rib**.75) * (1 + .16*sin(16*a+curl+k))
        const roll = twist + a*1.56*bend + .42*sin(5*a+angle)
        const ripple = .035 * a * sin(12*a+curl)
        const run = reach * a
        const axis = (close ? .054 : 0) + run*(.62+.22*sin(a*PI)) + ripple
        // Rotate across the curved midline rather than around a fixed
        // horizontal axis. Both margins can roll over the tip together.
        const slope = .97-2*drop*a
        const normal = (edge*sin(roll) - .024*rib*k*k) / hypot(.78, slope)
        const along = axis - slope*normal
        const wide = edge * cos(roll) + .059 * rib * sin(7*a+curl)
        return [
          X + towards*along + across*wide - .37*sweep*run*a,
          Math.min(-.03, Y + (close ? .084 : 0) + run*(.97-drop*a) +
            .78*normal + ripple),
          Z + across*along - towards*wide + sweep*run*a,
        ]
      }, close && !low ? 3 : 2)
    }
  }
  {
    // Short blades on the irregular reef, separate from the tall canopy.
    for (let j = 0; j < (low ? 54 : 112); j++) {
      const az = rng() * tau,
        r = 2.1 + 6.7 * rng()
      const x = r * cos(az),
        z = r * sin(az)
      const y = ground(x, z) - 0.037
      if(park && (Math.abs(x)<2.51 || y < -19.5))continue
      rootY = y
      for (let i = 0; i < 6; i++) {
        const direction = tau * rng(),
          h = 0.17 + 0.39 * rng()
        strip(
          4,
          -0.14,
          false,
          (a, k) => {
            const side = 0.026 * k * (1 - 0.77 * a)
            return [
              x + h * a * cos(direction) * 0.54 + side * sin(direction) + a * a * 0.13,
              y + h * a * (1 - 0.37 * a),
              z + h * a * sin(direction) * 0.61 - side * cos(direction),
            ]
          },
          2,
        )
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('blade', new T.Float32BufferAttribute(blade, 2))
  if (park) geo.setAttribute('rootY', new T.Float32BufferAttribute(roots, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const { trains, strength } = seaState(w.dive.site)
  const train = ([x, z, rate, lift]) => ({ value: new T.Vector4(x, z, rate, lift * strength) })
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...sea.u, trainA: train(trains[0]), trainB: train(trains[1]) },
    defines: { BOTTOM: bottom.toFixed(1), ...(park ? { AVALON: 1 } : {}), ...(w.zone===4 ? {SWIMMING:1} : {}) },
    vertexShader: surge,
    fragmentShader: frond,
  })
  const plants = mesh(scene, geo, material, 0, 0, 0)
  plants.name = 'Giant kelp'
  plants.userData.sceneryMargin = 1.1 // Include both surge and blade bend.
}
