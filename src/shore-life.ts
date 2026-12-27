// La Jolla Shores. Colonies share a single draw and remain fixed to the
// same bottom as the animal paths and camera.
import * as T from 'three'
import { common, diffuseCaustic, randGen, vertex, V } from './ocean.ts'
import { smooth } from './engine.ts'

const { PI, sin, cos } = Math
const tau = 2 * PI

const surveyPatches = [
  [-1.9,-1.3], [-4.2,1.68], [-8.35,-1.44],
  [-6.4,4.5], [-8.1,-6.3], [-12.2,-8.4],
]

function sandDollars(w, floor, line = false) {
  const rng = randGen(3400)
  // Spend the close photo view's triangles along the rim of the thin disc.
  const sides = w.low ? 9 : line ? 13 : 15
  const shell = new T.SphereGeometry(1, sides, w.low && !line ? 3 : 4)
  const { position, normal, uv } = shell.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    const rim = Math.abs(y) < .6
    const radius = Math.hypot(x,z)
    const width = radius < .01 ? 0 : (rim ? 1 : .887)/radius
    uv.setXY(i, x*width, z*width)
    position.setXYZ(i, x*width, y*.138, z*width)
    const outward = rim ? 1 : .29
    normal.setXYZ(i, x*outward, y, z*outward)
  }
  const skin = new T.ShaderMaterial({
    uniforms: w.sea.u,
    defines: { PACIFIC_BED: 1 },
    vertexShader: 'varying float tone,height;\n' + vertex.replace('p=instanceMatrix*p;', `
      p=instanceMatrix*p;
      float size=length(instanceMatrix[0].xyz);
      // A slightly thicker coat catches more light. Keep this attribute
      // with the shell even when the camera culls and reorders instances.
      tone=clamp(4.*(length(instanceMatrix[1].xyz)/size-.75),0.,1.);
      height=(p.y-instanceMatrix[3].y)/size;`),
    fragmentShader:
      common + diffuseCaustic +
      `
    varying vec3 P,N;
    varying float tone,height;
    varying vec2 vUv;
    void main(){
      // The living animal's short grey-purple spines soften the five
      // petals. Let that fine detail disappear as a disc gets smaller.
      vec2 q=vUv+vec2(.0,.12);
      float r=length(q);
      // cos(5a) directly from cos(a), avoiding two trigonometric calls.
      float u=q.x/max(.0001,r);
      float petals=u*(u*u*(16.*u*u-20.)+5.);
      float groove=abs(petals-.30-r*.83);
      float detail=1.-smoothstep(.077,.38,length(fwidth(vUv)));
      float star=(1.-smoothstep(.065,.35,groove))*(1.-smoothstep(.68,.78,r))*smoothstep(.03,.21,r);
      float grain=noise(vUv*17.+tone);
      vec3 shell=mix(vec3(.251,.212,.267),vec3(.388,.37,.331),tone*tone);
      vec3 c=shell*(.96+detail*(.32*star+.25*(grain-.5))+.12*height);
      float sand=1.-smoothstep(.0,.31,height+.1*(grain-.5));
      c=mix(c,vec3(.40,.45,.30),detail*sand*.42*smoothstep(.46,.87,grain));
      float light=max(0.,dot(N,vec3(.45,.85,.28)));
      c*=.79+.38*light+.45*shelfCaustic(P);
      c*=.5+.50*smoothstep(.015,.43,height);
      gl_FragColor=vec4(fogMix(c*(1.-.74*dusk),P),1.);
    }`,
  })
  const count = line ? (w.low ? 82 : 128) : w.low ? 250 : 590
  const field = new T.InstancedMesh(shell, skin, count)
  field.name = 'Sand dollar bed'
  field.userData.sceneryMargin = .005
  const p = new T.Object3D()
  const patches = line ? [
    [-1.41, -1.14], [.47, -1.63], [1.8, .61], [-2.1, 1.25],
  ] : surveyPatches
  // Start small pockets on the sand and settle most animals next to
  // an existing one. Equal areas of the shelf can be busy or bare.
  // The first part of the same seeded sequence forms the Low bed.
  const patchesPlaced = patches.map(() => [] as [number,number,number][])
  const up = V(0,1,0), slope = V(), bank = new T.Quaternion()
  let placed = 0
  for (let i = 0; i < count; i++) {
    const [cx, cz] = patches[i % patches.length]
    const occupied = patchesPlaced[i % patches.length]
    const size = .024 + .021 * Math.sqrt(rng())
    for (let attempt = 0; attempt < 32; attempt++) {
      const a = tau * rng()
      const neighbour = occupied.length && rng() < .86 ? occupied[Math.floor(rng()*occupied.length)] : null
      const gap = neighbour ? size + neighbour[2] + .043 * rng() ** 2 : 0
      const x = neighbour ? neighbour[0] + gap*cos(a) : cx + (line ? .68 : 1.12)*rng()*cos(a)
      const z = neighbour ? neighbour[1] + gap*sin(a) : cz + (line ? .45 : .69)*rng()*sin(a)
      if ((x-cx)**2 + (z-cz)**2 > (line ? .89 : 1.41)**2) continue
      if (occupied.some(([px,pz,r]) => (x-px)**2 + (z-pz)**2 < (size+r)**2)) continue
      occupied.push([x,z,size])
      // Tilt across the local flow. Leave a few low along the margins,
      // with the edge buried against the slope of the rendered sand.
      const d = floor(x,z)
      slope.set(floor(x+size,z)-floor(x-size,z), 2*size, floor(x,z+size)-floor(x,z-size)).normalize()
      const flow = .36 + .47*sin(1.05*x-.65*z) + .21*cos(2.85*z+x)
      const tilt = !neighbour && rng() < .73 ? .14 + .49*rng() : .58 + .87*rng()
      // A flatter animal has less vertical reach to bury in the sand.
      const limit = .49*sin(tilt)
      const exposure = T.MathUtils.clamp(.14*sin(5.1*x+3.3*z) + .23*rng() - .09,-limit,limit)
      p.position.set(x, -d + size*exposure, z)
      p.scale.set(size, size*(.75+.25*rng()), size*.955)
      p.rotation.set(tilt, flow + .47*(rng()-.5), .24*(rng()-.5), 'YXZ')
      p.quaternion.premultiply(bank.setFromUnitVectors(up,slope))
      p.updateMatrix()
      field.setMatrixAt(placed++, p.matrix)
      break
    }
  }
  field.count = placed
  w.scene.add(field)
}

// On the incised slope, the coarse mesh can miss the continuous depth
// function by more than the height of a shell. Sample the two rendered
// PlaneGeometry triangles directly so both quality settings stay grounded.
export function shoresColonies(w, target: number) {
  const bed = w.bed.geometry
  const { width, widthSegments: n } = bed.parameters
  const p = bed.attributes.position
  const floor = (x: number, z: number) => {
    const u = n * (x / width + .5), v = n * (z / width + .5)
    const i = Math.floor(v) * (n + 1) + Math.floor(u)
    const s = u % 1, t = v % 1
    return s + t < 1
      ? -p.getY(i) * (1-s-t) - p.getY(i+1) * s - p.getY(i+n+1) * t
      : -p.getY(i+n+2) * (s+t-1) - p.getY(i+1) * (1-t) - p.getY(i+n+1) * (1-s)
  }
  if (target <= 15) return sandDollars(w, floor, !!target)
  // The Shores canyon has tube anemones in the sediment between gorgonians.
  // https://www.lajollafreediveclub.com/map (North Wall)
  const rng = randGen(17914)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: w.sea.u,
    vertexShader: 'uniform float t; varying float morph;\n' + vertex.replace(
      'p=instanceMatrix*p;', `
      p=instanceMatrix*p;
      vec3 base=instanceMatrix[3].xyz;
      morph=.5+.5*sin(base.x*13.+base.z*16.);
      float reach=uv.x*uv.x;
      p.x+=.024*smoothstep(.0,.16,position.y)*sin(7.*base.x+base.z);
      float wave=t*1.37+base.z*.71+position.x*14.-uv.x*2.6;
      p.xz+=reach*vec2(.029*sin(wave)+.013,.016*cos(wave+.73));
      p.y+=reach*.012*sin(wave+3.7*uv.x);`),
    fragmentShader: common + `
      varying vec3 P,N;
      varying vec2 vUv;
      varying float morph;
      void main(){
        vec3 tentacle=mix(vec3(.35,.148,.34),vec3(.99,.451,.163),smoothstep(.25,.57,morph));
        tentacle=mix(tentacle,vec3(.95,.84,.74),smoothstep(.68,.93,morph));
        vec3 tube=mix(vec3(.26,.19,.144),vec3(.54,.45,.32),noise(P.xz*143.+P.y*41.));
        vec3 tissue=mix(tube,tentacle,vUv.y);
        float sun=.76+.31*abs(N.y)+.29*sunPatch(P)+.27*N.x+.38*caustic(P);
        vec3 filterLight=mix(vec3(.74,.89,.83),vec3(.24,.57,.72),smoothstep(17.,50.,-P.y));
        vec3 lit=tissue*(filterLight*sun*(1.-.63*fade)*(1.-.81*dusk)+lamp(P));
        gl_FragColor=vec4(fogMix(lit,P),1.);
      }`,
  })
  const bedLife = new T.InstancedMesh(tubeAnemone(w.low, rng), material, w.low ? 10 : 12)
  bedLife.name = 'Tube anemones'
  bedLife.userData.sceneryMargin = .06
  const o = new T.Object3D()
  let placed = 0
  for (let i = 0; placed < bedLife.count && i < 140; i++) {
    const a = (i + .45) * 2.39996
    const r = 1.12 + 2.69*rng()
    const x = r*cos(a), z = r*sin(a)-.49
    const d = floor(x,z)
    if (d < 16 || d > 69 || Math.hypot(floor(x+.1,z)-d,floor(x,z+.1)-d) > .069) continue
    o.position.set(x,-d,z)
    const size = .69+.38*rng()
    o.scale.set(size, size*(.74+.22*rng()), size)
    o.rotation.y = rng()*tau
    o.updateMatrix()
    bedLife.setMatrixAt(placed++,o.matrix)
  }
  bedLife.count = placed
  w.scene.add(bedLife)
}

// Bake contact darkening into the sediment beneath the actual colony
// transforms. One filtered lookup resolves roots and half-buried discs
// even when the sand grid has a spacing of almost seventy centimetres.
export function colonyShadows(w, target: number) {
  // Photo swim patches each get a 3.2 m tile in the same small map.
  // Each four-vector stores a centre in world XZ and in texture UV.
  const span = !target ? 9.6 : target > 15 ? 20 : 7
  const centre = new T.Vector4(0,0,.5,.5)
  const tiles = target ? [] : surveyPatches.map(([x,z],i) => new T.Vector4(x,z,(i%3+.5)/3,i<3 ? .25 : .75))
  function nearest(x: number, z: number) {
    let index = 0, best = Infinity
    for (let i=0; i<tiles.length; i++) {
      const d = (x-tiles[i].x)**2 + (z-tiles[i].y)**2
      if (d < best) {
        best = d
        index = i
      }
    }
    return index
  }
  if (!target) {
    // Reuse the sand vertices' spare UVs. Around each colony all three
    // corners select the same tile, so only bare sand changes tiles.
    const { position, uv } = w.bed.geometry.attributes
    for (let i=0; i<position.count; i++) uv.setX(i,nearest(position.getX(i),position.getZ(i)))
    w.bed.material.uniforms.sandPatches = { value: tiles }
    w.bed.material.defines.SAND_PATCHES = tiles.length
  }
  const n = w.low ? 256 : 512
  const pixels = new Uint8Array(n*n).fill(255)
  const transform = new T.Matrix4()
  const anchor = V()
  for (const [name, size] of [['Sand dollar bed', 1.76], ['Tube anemones', .13], ['Canyon sea fans', .23]] as const) {
    const group = w.scene.getObjectByName(name)
    if (!group) continue
    const shell = name === 'Sand dollar bed'
    for (let i=0; i<group.count; i++) {
      group.getMatrixAt(i, transform)
      anchor.setFromMatrixPosition(transform)
      const tile = target ? centre : tiles[nearest(anchor.x,anchor.z)]
      const scale = transform.getMaxScaleOnAxis()
      const r = Math.max(shell ? 1.05 : 1.5, size*scale*n/span)
      // A nearly vertical disc casts a thin contact, while an animal
      // lying flatter shades the sand under its exposed upper half.
      const e = transform.elements
      const cx = n*(tile.z+(anchor.x-tile.x)/span) - .5 + (shell ? .05 - .17*e[8]/scale : .21)*r
      const cz = n*(tile.w+(anchor.z-tile.y)/span) - .5 + (shell ? .02 - .17*e[10]/scale : .11)*r
      const width = shell ? Math.max(1/r,.46+.54*Math.abs(e[5])/scale) : 1
      const narrow = (1/(width*width) - 1) / (scale*scale)
      for (let z=Math.max(0,Math.ceil(cz-r)); z<=cz+r && z<n; z++) {
        for (let x=Math.max(0,Math.ceil(cx-r)); x<=cx+r && x<n; x++) {
          const across = (x-cx)*e[2] - (z-cz)*e[0]
          const d = ((x-cx)**2 + (z-cz)**2 + narrow*across*across)/(r*r)
          if (d<1) pixels[z*n+x] = Math.min(pixels[z*n+x], 255-(shell ? 198 : 123)*(1-d)**2)
        }
      }
    }
  }
  const map = new T.DataTexture(pixels,n,n,T.RedFormat)
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  w.bed.material.uniforms.colonyShade = { value: map }
  w.bed.material.uniforms.colonySpan = { value: span }
}

// California tube anemones have two whorls. Long, curling outer tentacles
// drape around a dense short crown, all on a narrow buried parchment tube.
function tubeAnemone(low: boolean, rng: () => number) {
  const xyz: number[] = [], uv: number[] = [], indices: number[] = []
  const stem = 10
  for (let i=0; i<=stem; i++) {
    const a = tau*i/stem, j = 2*i
    xyz.push(.016*cos(a),-.06,.016*sin(a),.021*cos(a),.16,.021*sin(a))
    uv.push(0,0,0,.18)
    if (i) indices.push(j-2,j-1,j,j,j-1,j+1)
  }
  for (const inner of [false,true]) {
    const count = inner ? (low ? 15 : 24) : (low ? 30 : 53)
    const steps = inner ? 3 : low ? 4 : 6
    for (let i=0; i<count; i++) {
      const a = tau*i/count
      const spread = (inner ? .022 : .124)*(.58+.53*rng())
      const lift = inner ? .045+.03*rng() : .084+.123*rng()
      const curl = .53*(rng()-.5)
      for (let k=0; k<=steps; k++) {
        const u=k/steps, j=xyz.length/3
        const radius = (inner ? .005 : .017)+spread*u
        const h = .15 + lift*u*(inner ? 1 : 1.82-(1.44+curl)*u)
        const angle = a+curl*u+.078*sin(6*u+a)
        for (const side of [-1,1]) {
          const edge=side*(inner ? .0035 : .0042)*(1-.89*u)
          xyz.push(radius*cos(angle)+edge*sin(angle), h, radius*sin(angle)-edge*cos(angle))
          uv.push(inner ? .34*u : u,.67+.33*u)
        }
        if(k) indices.push(j-2,j-1,j,j,j-1,j+1)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// A loose planar fan of branching sea whips. Adjacent branches share a
// base point, so the current can bend the whole colony without gaps.
function fanGeometry(rng) {
  const coords = [],
    indices = []
  function grow(base, tilt, length, width, rank) {
    const points = [base]
    let angle = tilt
    const n = rank === 0 ? 3 : 6
    for (let i = 1; i <= n; i++) {
      angle += 0.41 * (rng() - 0.5) - angle * 0.081
      const step = V(sin(angle), cos(angle), 0.32 * (rng() - 0.5)).multiplyScalar(length / n)
      points.push(points[i - 1].clone().add(step))
    }
    for (let j = 0; j <= n; j++) {
      const axis = points[Math.min(j + 1, n)]
        .clone()
        .sub(points[Math.max(0, j - 1)])
        .normalize()
      const across = V(-axis.y, axis.x, 0).normalize()
      const r = width * (1 - (0.72 * j) / n)
      const start = coords.length / 3
      for (let k = 0; k < 4; k++) {
        const point = points[j].clone().addScaledVector(across, r * cos(k * 0.5 * PI))
        point.z += r * sin(k * 0.5 * PI)
        coords.push(point.x, point.y, point.z)
        if (j) {
          const a = start + k,
            b = start + ((k + 1) % 4)
          indices.push(a - 4, b - 4, b, a - 4, b, a)
        }
      }
    }
    if (rank)
      for (let i = 1; i < n; i++) {
        const side = (i % 2 ? 1 : -1) * (0.6 + 0.48 * rng())
        const arc = tilt * 0.64 + side
        grow(points[i], arc, length * (0.49 + 0.33 * rng() - 0.046 * i), width * 0.56, rank - 1)
      }
  }
  grow(V(), -0.15, 0.85, 0.023, 2)
  grow(V(), 0.74, 0.65, 0.018, 1)
  grow(V(), -0.82, 0.56, 0.017, 1)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function canyonFans(w, floor) {
  const rng = randGen(7491)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: w.sea.u,
    vertexShader:
      'uniform float t;\n' +
      vertex.replace(
        'p=instanceMatrix*p;',
        `
      p=instanceMatrix*p;
      float tip=max(position.y,0.);
      p.z+=tip*tip*(.056*sin(1.09*t+p.x)+.037*sin(1.76*t+p.y));`,
      ),
    fragmentShader:
      common +
      `
    varying vec3 P,N;
    void main(){
      float polyps=noise(P.xy*191.);
      vec3 c=mix(vec3(.4,.127,.074),vec3(.61,.34,.275),polyps);
      c*=vec3(.47,.74,.86)*(.66+.17*N.y+.44*caustic(P));
      c*=1.-.59*fade;
      gl_FragColor=vec4(fogMix(c*(1.-.73*dusk),P),1.);
    }`,
  })
  const colony = new T.InstancedMesh(fanGeometry(rng), material, w.low ? 8 : 15)
  colony.name = 'Canyon sea fans'
  const p = new T.Object3D()
  let count = 0
  for (let i = 0; i < 125 && count < colony.count; i++) {
    const radius = 2.25 + 6.6 * rng()
    const a = tau * rng()
    const x = radius * cos(a),
      z = radius * sin(a)
    const d = floor(x, z)
    // Attach only to an exposed canyon face within the observed range.
    if (d < 19 || d > 64 || Math.hypot(floor(x + 0.38, z) - d, floor(x, z + 0.38) - d) < 0.135) continue
    p.position.set(x, -d - 0.058, z)
    const size = 0.33 + 0.61 * rng()
    p.scale.set(size * (0.71 + 0.57 * rng()), size, size)
    p.rotation.set(0.24 * rng(), tau * rng(), 0.19 * (rng() - 0.5))
    p.updateMatrix()
    colony.setMatrixAt(count++, p.matrix)
  }
  colony.count = count
  w.scene.add(colony)
}

// Casa Beach, offshore. Large tabular outcrops are broken by narrow sand
// channels. All the strata, chips and loose stones use one geometry and draw.
export function sandstoneLedges(w, rng) {
  const rock = new T.IcosahedronGeometry(1, w.low ? 1 : 2)
  const vertices = rock.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const x = vertices.getX(i),
      y = vertices.getY(i),
      z = vertices.getZ(i)
    // Stepped bedding planes, chipped caps and a harder lip above a notch.
    const h = Math.sign(y) * Math.abs(y) ** 0.75
    const cap = 0.89 * h + 0.069 * Math.round(3.54 * h)
    const split = 0.15 * Math.exp(-((z + 0.25 * x - 0.38) ** 2) / 0.021)
    const notch = 0.13 * Math.exp(-((y + 0.06) ** 2) / 0.034)
    const r = 1.01 + 0.109 * sin(7.8 * x + z) * cos(5.42 * z + 2 * y) - notch - split
    vertices.setXYZ(i, x * r + 0.123 * h, cap + 0.079 * sin(8 * z + 4 * x), z * r + 0.117 * x)
  }
  rock.computeVertexNormals()
  const stone = w.sea.reefMaterial()
  stone.defines = { ...stone.defines, PACIFIC_BED: 1 }
  // Proper inverse scale for the compressed vertical axis of each slab.
  stone.vertexShader = stone.vertexShader.replace(
    'n=mat3(instanceMatrix)*n;',
    `
    mat3 m=mat3(instanceMatrix);
    n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));`,
  )
  stone.fragmentShader = stone.fragmentShader.replace(
    'vec3 rock=fogMix(',
    `
    float level=20.1*P.y+2.48*P.x-.88*P.z+1.36*noise(P.xz*1.93);
    float tier=sin(level)+.41*cos(2.06*level);
    float cleft=1.-smoothstep(.0,.43,abs(tier+.79));
    float turf=smoothstep(.41,.76,noise(P.xz*2.12)+.15*n.y+.18*albedo.r);
    vec3 sandstone=vec3(.54,.46,.319)*(.74+.55*albedo.g+.154*tier);
    vec3 algae=mix(vec3(.165,.247,.093),vec3(.54,.232,.211),noise(P.xy*2.61));
    vec3 cover=mix(sandstone,algae,turf)*(1.-.36*cleft);
    col=mix(.81*col,cover,.68)*(1.19+.34*n.y+.78*caustic(P));
    vec3 rock=fogMix(`,
  )

  // A baked falloff around the bases costs a single interpolated value
  // per fragment. This bed uses world-space textures, leaving UVs free.
  const grid = w.bed.geometry
  const { width, widthSegments: n } = grid.parameters
  const { position, uv } = grid.attributes
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1)
  const stride = width / n
  const shade = (x, z, radius, heading) => {
    const u = n / 2 + x / stride,
      v = n / 2 + z / stride
    const extent = Math.ceil((1.88 * radius) / stride)
    const c = cos(heading),
      s = sin(heading)
    for (let j = Math.max(0, Math.ceil(v - extent)); j <= Math.min(n, v + extent); j++)
      for (let k = Math.max(0, Math.ceil(u - extent)); k <= Math.min(n, u + extent); k++) {
        const i = j * (n + 1) + k
        const dx = (position.getX(i) - x) / radius,
          dz = (position.getZ(i) - z) / radius
        const d = (dx * c - dz * s) ** 2 + ((dz * c + dx * s) * 1.41) ** 2
        uv.setX(i, Math.min(uv.getX(i), 0.33 + 0.67 * smooth((d - 0.51) / 1.64)))
      }
  }
  const outcrops = [
    [0.21, -2.95, 1.54],
    [-0.74, -2.66, 1.12],
    [1.39, -2.53, 0.82],
    [1.9, -2.02, 0.61],
    [2.6, -1.88, 1.14],
    [1.21, -1.73, 0.42],
    [-2.36, 0.1, 1.03],
    [-2.81, 0.42, 1.41],
    [-2.19, 1.46, 0.86],
    [0.7, -2.26, 0.68],
    [1.5, -1.71, 0.33],
    [0.56, -1.89, 0.42],
  ]
  const count = w.low ? 62 : 136
  const slabs = new T.InstancedMesh(rock, stone, count)
  slabs.name = 'Casa sandstone'
  const o = new T.Object3D()
  for (let i = 0; i < count; i++) {
    const a = rng() * tau,
      r = 4.5 + rng() * 8.3
    let [x, z, size] = outcrops[i] || [r * cos(a), r * sin(a), (0.28 + 1.5 * rng()) * (i < 30 ? 1.48 : 0.76)]
    if (i > 29 && i % 2 === 0) {
      const [ox, oz, k] = outcrops[(rng() * outcrops.length) | 0]
      const distance = k * (0.76 + 0.67 * rng())
      x = ox + cos(a) * distance
      z = oz + sin(a) * distance
      size = 0.058 + 0.21 * rng() ** 2
    }
    const heading = 0.29 + 0.175 * sin(a) + 0.39 * (rng() - 0.5)
    const thick = 0.241 + 0.273 * rng()
    o.position.set(x, -w.shoreFloor(x, z) + 0.617 * thick * size, z)
    o.rotation.set(-0.13 + 0.16 * rng(), heading, -0.086 + 0.18 * rng(), 'YXZ')
    o.scale.set(size, thick * size, size * (0.56 + 0.22 * rng()))
    o.updateMatrix()
    slabs.setMatrixAt(i, o.matrix)
    shade(x, z, size, heading)
  }
  w.scene.add(slabs)
}
