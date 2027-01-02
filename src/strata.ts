// The bank and the layered water of the deep cenotes. The cloud is marched
// once at half width and height without the scene, and leaves its light,
// distance, spread and cover for each sight line. A second pass weighs that
// against the depth of every full-size pixel, so thin branches stay sharp
// where they emerge and the line can disappear. Depths come from layers.ts.
// Colour, wisps, drift, wake and beams are an interpretation of them.
import * as T from 'three'
import { clamp, mix, smooth } from './engine.ts'
import { V, cloudLight, common, group, limestone, mesh, randGen, torchLight } from './ocean.ts'
import { cloudLoss, daylight, suspended } from './layers.ts'
import { fallenTrees, saltTorch } from './deadwood.ts'
import { beamFoot } from './landmarks.ts'

// Lattice noise for modelling the bank. Smooth, repeatable and centred on 0.
function lumps(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z)
  const u = smooth(x - i), v = smooth(y - j), w = smooth(z - k)
  const h = (a: number, b: number, c: number) => {
    let n = Math.imul(i + a, 374761393) ^ Math.imul(j + b, 668265263) ^ Math.imul(k + c, 1274126177)
    n = Math.imul(n ^ n >>> 13, 1103515245)
    return ((n ^ n >>> 16) >>> 0) / 2147483648 - 1
  }
  return mix(mix(mix(h(0, 0, 0), h(1, 0, 0), u), mix(h(0, 1, 0), h(1, 1, 0), u), v),
    mix(mix(h(0, 0, 1), h(1, 0, 1), u), mix(h(0, 1, 1), h(1, 1, 1), u), v), w)
}
// The debris cone. Soil, leaves and stone slid off the jungle floor and
// piled against the far wall. On the side facing the line it ends in a
// scarp, so the rope and the ascent stay in open water below the cloud.
function slope(q: number, angle: number) {
  const toward = Math.sin(angle)
  const scarp = smooth((toward + .30) / 1.02)
  // The crest leans back from the line. Soil lies at its angle of rest
  // down to the cloud, then the bank breaks away.
  let r = mix(11.6 * q ** 1.2, 2.42 * (1 - Math.exp(-4.1 * q)), scarp)
  r *= 1 + .10 * Math.sin(3 * angle + 1.1) * (1 - scarp)
  const drop = mix(.40 * r + .042 * r * r, .34 * r + .24 * r * r + 17.6 * Math.max(0, q - .19) ** 1.12, scarp)
  const x = r * toward - .98, z = r * Math.cos(angle) * mix(1, 1.34, scarp)
  // Slabs and gullies on the scarp, slumped folds on the slope.
  const y = -drop
  const steep = scarp * smooth((q - .14) / .2)
  const broad = lumps(.62 * x + 3, .5 * y, .62 * z)
  const stones = Math.max(0, lumps(1.5 * x, 1.5 * y + 9, 1.5 * z)) ** .8
  const rough = .5 * lumps(3.6 * x, 3.6 * y, 3.6 * z + 4)
  const seam = Math.sin(2.7 * y + 2.8 * broad + .5 * x)
  const relief = .58 * broad + (.17 + .22 * steep) * stones + .11 * rough + steep * .19 * Math.tanh(2.2 * seam)
  const ease = smooth(q / .07)
  return V(x + relief * steep * toward * .9 * ease, y + relief * (1 - .55 * steep) * ease,
    z + relief * steep * Math.cos(angle) * ease)
}
const litter = `
varying vec3 P,N;
varying vec2 vUv;
void main(){
  vec3 n=normalize(N);
  if(!gl_FrontFacing)n=-n;
  vec3 v=normalize(cameraPosition-P);
  // Leaf litter fades out before it reaches the pixel grid.
  float pixel=length(fwidth(P));
  float near=1.-smoothstep(.007,.034,pixel);
  float grain=mix(.40,dot(stoneAlbedo(P*.8,n),vec3(.34,.40,.26)),.68);
  float leaves=noise(P.xz*8.3+P.y*3.1);
  float flecks=noise(P.xz*vec2(23.,17.)+P.y*vec2(9.,-7.)+3.*leaves);
  vec2 bed=P.xz+P.y*vec2(.31,-.43);
  float flake=mix(hash(floor(mat2(.8,.6,-.6,.8)*bed*27.)),hash(floor(mat2(.28,.96,-.96,.28)*bed*19.+7.)),step(.5,flecks));
  float relief=.34*grain+near*(.10*flecks+.30*leaves);
  vec3 dx=dFdx(P), dy=dFdy(P);
  vec3 r1=cross(dy,n), r2=cross(n,dx);
  float det=dot(dx,r1);
  vec3 bump=normalize(abs(det)*n-.052*(1.-smoothstep(.012,.05,pixel))*sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2));
  // Fine silt and leaves rest on the shelves. Steep faces are stained
  // limestone and packed soil.
  float shelf=smoothstep(.34,.80,n.y+.30*(grain-.4)+.16*(leaves-.5));
  vec3 soil=mix(vec3(.105,.083,.055),vec3(.385,.325,.225),clamp(.18+.95*grain+.28*(flecks-.5),0.,1.));
  soil=mix(soil,mix(vec3(.105,.062,.034),vec3(.36,.255,.150),flake),near*.78*smoothstep(.34,.62,leaves+.3*grain));
  vec3 stoneFace=mix(vec3(.075,.068,.054),vec3(.52,.48,.38),smoothstep(.10,.74,grain));
  vec3 paint=mix(stoneFace,soil,shelf);
  float leaf=step(.01,vUv.y);
  paint=mix(paint,mix(vec3(.115,.066,.034),vec3(.40,.275,.135),vUv.y)*(.72+.5*leaves),leaf);
  paint*=.42+.58*vUv.x;
  float up=.5+.5*bump.y;
  float key=max(0.,dot(bump,normalize(vec3(-.47,1.,-.26))));
  float bounce=smoothstep(26.6,29.2,-P.y)*(1.-smoothstep(29.6,30.8,-P.y))*(1.-.6*up)*(1.-dusk);
  vec3 lit=paint*mix(vec3(.28,.52,.56),vec3(.66,1.,.92),up)*(.34+.66*up+.84*key);
  lit+=paint*vec3(.70,1.05,.95)*bounce*.8;
  ownLight=saltTorch(paint,bump,P);
  gl_FragColor=vec4(fogMix(lit*(1.-.46*fade),P),1.);
}`
function island({ scene, sea, low }, cloud) {
  const rnd = randGen(20107)
  // Look past the flank of the mound in the tracking camera. Keep the
  // centre of the ascent clear of rock and overhanging branches.
  const bank = group(scene, -4.47, -cloud + 1.87, .06)
  bank.rotation.y = -.598
  bank.position.applyAxisAngle(V(0,1,0), bank.rotation.y)
  const edges = low ? 44 : 84,
    rings = low ? 34 : 68
  const shape = new T.PlaneGeometry(1, 1, edges, rings)
  const pos = shape.attributes.position, shade = shape.attributes.uv
  const at = (i: number, j: number) => slope(.012 + .988 * (i / rings) ** 1.25, j * 2 * Math.PI / edges)
  for (let i = 0; i <= rings; i++) for (let j = 0; j <= edges; j++) {
    const p = at(i, j % edges)
    pos.setXYZ(i * (edges + 1) + j, p.x, p.y, p.z)
  }
  shape.computeVertexNormals()
  // The seam shares its normals, and hollows collect shadow and dark soil.
  const { normal } = shape.attributes, n = V(), other = V(), p = V(), sum = V()
  for (let i = 0; i <= rings; i++) {
    const a = i * (edges + 1), b = a + edges
    n.fromBufferAttribute(normal, a).add(other.fromBufferAttribute(normal, b)).normalize()
    normal.setXYZ(a, n.x, n.y, n.z)
    normal.setXYZ(b, n.x, n.y, n.z)
    for (let j = 0; j <= edges; j++) {
      const k = a + j
      p.fromBufferAttribute(pos, k)
      n.fromBufferAttribute(normal, k)
      sum.set(0, 0, 0)
      for (const [di, dj] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) {
        const row = Math.min(rings, Math.max(0, i + di)), col = (j + dj + edges) % edges
        sum.add(other.fromBufferAttribute(pos, row * (edges + 1) + col))
      }
      const hollow = sum.multiplyScalar(.25).sub(p).dot(n)
      shade.setXY(k, clamp(.80 - 3.1 * hollow), 0)
    }
  }
  // Loose leaves share the soil's mesh and draw. Each is folded once along
  // the midrib. The second texture coordinate marks a leaf and its tone.
  const count = low ? 340 : 1400
  const corner = [[0, 0, -1], [.42, .16, -.1], [0, 0, 1], [-.42, .16, -.1]] as const
  const soil = pos.count, size = soil + 4 * count
  const place = new Float32Array(size * 3), facing = new Float32Array(size * 3), look = new Float32Array(size * 2)
  place.set(pos.array)
  facing.set(normal.array)
  look.set(shade.array)
  const index = Array.from(shape.index.array)
  const spin = new T.Quaternion(), tilt = new T.Quaternion(), up = V(0, 1, 0)
  for (let i = 0; i < count; i++) {
    const q = .02 + .42 * rnd() ** 1.2, angle = 2 * Math.PI * rnd()
    const here = slope(q, angle)
    const a = slope(q + .01, angle).sub(here), b = slope(q, angle + .05).sub(here)
    a.cross(b).normalize()
    if (a.y < 0) a.negate()
    a.x += .34 * (rnd() - .5)
    a.z += .34 * (rnd() - .5)
    a.normalize()
    spin.setFromAxisAngle(up, 6.283 * rnd()).premultiply(tilt.setFromUnitVectors(up, a))
    const length = .022 + .036 * rnd(), tone = .3 + .7 * rnd(), first = soil + 4 * i
    for (let k = 0; k < 4; k++) {
      const [x, y, z] = corner[k]
      p.set(x, y, z).multiplyScalar(length).applyQuaternion(spin).add(here).addScaledVector(a, .008)
      p.toArray(place, 3 * (first + k))
      a.toArray(facing, 3 * (first + k))
      look.set([.92, tone], 2 * (first + k))
    }
    index.push(first, first + 2, first + 1, first, first + 3, first + 2)
  }
  shape.setAttribute('position', new T.BufferAttribute(place, 3))
  shape.setAttribute('normal', new T.BufferAttribute(facing, 3))
  shape.setAttribute('uv', new T.BufferAttribute(look, 2))
  shape.setIndex(index)
  const mat = sea.reefMaterial()
  // This mound lies under 27 m of water. It cannot blend with the
  // shoreline, even at its highest point.
  mat.defines.SUBMERGED_REEF = 1
  sea.rimMaterials?.delete(mat)
  mat.fragmentShader = common + limestone + saltTorch + litter
  mesh(bank, shape, mat)
  fallenTrees(bank, sea, low, rnd, slope)
  return bank
}

// Project the submerged island and the actual forks of each dead tree
// onto the upper face of the layer. Accumulating projected triangle area
// retains even narrow twigs after filtering. Both meshes are static in
// the bank's local frame, so a single-channel map can serve every view.
const shadowSpan = 16
function bankShade(bank: T.Group, cloud: number) {
  const n = 192, k = n / shadowSpan
  const data = new Uint8Array(n*n)
  // Split large faces along the longest projected edge. A centroid
  // alone misses most of the mound at Low detail. The weight of each
  // child is half the area of its parent, including subpixel twigs.
  function deposit(ax: number, ay: number, bx: number, by: number, cx: number, cy: number, weight: number): void {
    if (weight > 110) {
      const ab = (ax-bx)**2 + (ay-by)**2, bc = (bx-cx)**2 + (by-cy)**2, ca = (cx-ax)**2 + (cy-ay)**2
      if (bc > ab && bc > ca) return deposit(bx, by, cx, cy, ax, ay, weight)
      if (ca > ab) return deposit(cx, cy, ax, ay, bx, by, weight)
      const x = .5*(ax+bx), y = .5*(ay+by)
      deposit(ax, ay, x, y, cx, cy, weight*.5)
      deposit(x, y, bx, by, cx, cy, weight*.5)
      return
    }
    const x = Math.floor((ax+bx+cx)/3), y = Math.floor((ay+by+cy)/3)
    if (x < 1 || y < 1 || x >= n-1 || y >= n-1) return
    const p = x+n*y
    data[p] = Math.min(255, data[p]+Math.round(weight))
  }
  bank.updateMatrixWorld(true)
  const a = V(), b = V(), c = V()
  for (const child of bank.children) {
    if (!(child instanceof T.Mesh)) continue
    const { index, attributes: { position } } = child.geometry
    const project = (v: T.Vector3, i: number) => {
      v.fromBufferAttribute(position, i).applyMatrix4(child.matrixWorld)
      v.y += cloud
      v.x = (v.x - bank.position.x + .47*v.y)*k + .5*n
      v.z = (v.z - bank.position.z + .26*v.y)*k + .5*n
    }
    for (let i = 0; i < index.count; i += 3) {
      project(a, index.getX(i))
      project(b, index.getX(i+1))
      project(c, index.getX(i+2))
      const h = (a.y+b.y+c.y)/3
      if (h <= -.35) continue
      const area = .5*Math.abs((b.x-a.x)*(c.z-a.z) - (b.z-a.z)*(c.x-a.x))
      deposit(a.x, a.z, b.x, b.z, c.x, c.z, 213*area*smooth((h+.35)/.91))
    }
  }
  const map = new T.DataTexture(data,n,n,T.RedFormat)
  map.generateMipmaps = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}

// Milk stirred into still water. Fold a smooth field along the streamlines
// of a periodic flow, so its filaments curl around the eddies. Channels hold
// the height, the finer wisps and both slopes of the height.
const cells = 256
function gradientNoise(sum: Float32Array, k: number, weight: number, random: () => number) {
  const gx = new Float32Array(k * k), gy = new Float32Array(k * k)
  for (let i = 0; i < gx.length; i++) {
    const a = 2 * Math.PI * random()
    gx[i] = weight * Math.cos(a)
    gy[i] = weight * Math.sin(a)
  }
  const cell = new Int32Array(cells), next = new Int32Array(cells)
  const part = new Float32Array(cells), ease = new Float32Array(cells)
  for (let x = 0; x < cells; x++) {
    const u = x * k / cells, f = u - Math.floor(u)
    cell[x] = Math.floor(u)
    next[x] = (cell[x] + 1) % k
    part[x] = f
    ease[x] = f * f * f * (f * (6 * f - 15) + 10)
  }
  for (let y = 0, at = 0; y < cells; y++) {
    const j = cell[y] * k, j1 = next[y] * k, fy = part[y], wy = ease[y]
    for (let x = 0; x < cells; x++, at++) {
      const i = cell[x], i1 = next[x], fx = part[x], wx = ease[x]
      const top = (gx[j + i] * fx + gy[j + i] * fy) * (1 - wx) + (gx[j + i1] * (fx - 1) + gy[j + i1] * fy) * wx
      const low = (gx[j1 + i] * fx + gy[j1 + i] * (fy - 1)) * (1 - wx) + (gx[j1 + i1] * (fx - 1) + gy[j1 + i1] * (fy - 1)) * wx
      sum[at] += top * (1 - wy) + low * wy
    }
  }
}
function octaves(bands: [number, number][], random: () => number) {
  const sum = new Float32Array(cells * cells)
  for (const [k, weight] of bands) gradientNoise(sum, k, weight, random)
  return sum
}
export function stirredField() {
  const random = randGen(802), wrap = cells - 1
  const flow = octaves([[3, 1], [6, .52], [12, .2]], random)
  const broad = octaves([[4, 1], [8, .5], [17, .2]], random)
  const fine = octaves([[7, 1], [14, .62], [29, .4], [53, .23]], random)
  const lookup = (field: Float32Array, x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j
    const a = (j & wrap) * cells, b = (j + 1 & wrap) * cells, l = i & wrap, r = i + 1 & wrap
    return (field[a + l] * (1 - u) + field[a + r] * u) * (1 - v) + (field[b + l] * (1 - u) + field[b + r] * u) * v
  }
  // The displacement is smooth. Trace every fourth streamline and
  // interpolate the rest.
  const coarse = cells / 4, turn = coarse - 1
  const early = [new Float32Array(coarse * coarse), new Float32Array(coarse * coarse)]
  const late = [new Float32Array(coarse * coarse), new Float32Array(coarse * coarse)]
  for (let y = 0, i = 0; y < coarse; y++) for (let x = 0; x < coarse; x++, i++) {
    let px = 4 * x, py = 4 * y
    for (let step = 0; step < 9; step++) {
      const a = Math.round(px), b = Math.round(py), row = (b & wrap) * cells, column = a & wrap
      px += 68 * (flow[(b + 1 & wrap) * cells + column] - flow[(b - 1 & wrap) * cells + column])
      py += 68 * (flow[row + (a - 1 & wrap)] - flow[row + (a + 1 & wrap)])
      if (step !== 3) continue
      early[0][i] = px - 4 * x
      early[1][i] = py - 4 * y
    }
    late[0][i] = px - 4 * x
    late[1][i] = py - 4 * y
  }
  const height = new Float32Array(cells * cells), wisps = new Float32Array(cells * cells)
  for (let y = 0, i = 0; y < cells; y++) {
    const j = y >> 2, v = (y & 3) / 4, a = j * coarse, b = (j + 1 & turn) * coarse
    for (let x = 0; x < cells; x++, i++) {
      const l = x >> 2, r = l + 1 & turn, u = (x & 3) / 4
      const p = (1 - u) * (1 - v), q = u * (1 - v), s = (1 - u) * v, w = u * v
      const shift = (f: Float32Array) => f[a + l] * p + f[a + r] * q + f[b + l] * s + f[b + r] * w
      height[i] = lookup(broad, x + shift(early[0]), y + shift(early[1]))
      wisps[i] = lookup(fine, x + shift(late[0]), y + shift(late[1]))
    }
  }
  const level = (field: Float32Array) => {
    let mean = 0, spread = 0
    for (const v of field) mean += v / field.length
    for (const v of field) spread += (v - mean) ** 2 / field.length
    const scale = .21 / Math.sqrt(spread)
    for (let i = 0; i < field.length; i++) field[i] = Math.min(1, Math.max(0, .5 + (field[i] - mean) * scale))
  }
  level(height)
  level(wisps)
  const pixels = new Uint8Array(cells * cells * 4)
  for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) {
    const i = y * cells + x
    const dx = height[y * cells + (x + 2 & wrap)] - height[y * cells + (x - 2 & wrap)]
    const dy = height[(y + 2 & wrap) * cells + x] - height[(y - 2 & wrap) * cells + x]
    pixels[4 * i] = 255 * height[i]
    pixels[4 * i + 1] = 255 * wisps[i]
    pixels[4 * i + 2] = 127.5 + 127.5 * Math.max(-1, Math.min(1, 3.4 * dx))
    pixels[4 * i + 3] = 127.5 + 127.5 * Math.max(-1, Math.min(1, 3.4 * dy))
  }
  const field = new T.DataTexture(pixels, cells, cells)
  field.wrapS = field.wrapT = T.RepeatWrapping
  field.magFilter = T.LinearFilter
  field.minFilter = T.LinearMipmapLinearFilter
  field.generateMipmaps = true
  field.needsUpdate = true
  return field
}

// Both passes share the geometry of the layer. Distances and light travel
// between them as square roots, which keeps precision near the lens and in
// the dark even where only eight bits per channel can be rendered.
const sight = `
uniform vec3 eye;
uniform vec4 layers;
uniform mat4 rays;
uniform float dusk,mixing;
// Drift of the refracted key per metre of height. Matches the materials.
const vec2 key=vec2(.47,.26);
` + torchLight + cloudLight

// The cloud along one sight line, without any reference to the solid scene.
// Its opacity is summarised by the mean and spread of the distance at which
// light is scattered to the lens. The layer is soft, so a quarter of the
// pixels is enough, and thin branches still cut it at full resolution.
const volume = `
precision highp float;
in vec2 at;
layout(location=0) out vec4 cloudOut;
layout(location=1) out vec4 lightOut;
uniform sampler2D silk;
#ifdef DROWNED_BANK
uniform sampler2D timber;
#endif
uniform vec3 island;
uniform vec4 wake;
uniform vec2 shaftSize;
uniform float t,texel;
uniform vec2 suspension;
` + sight + `
const mat2 turn=mat2(.8,.6,-.6,.8);
// Mean of smoothstep(0,w,x). Exact between samples, so long grazing
// steps leave no terraces in the soft upper face.
float mean(float a,float b,float w){
 float d=b-a;
 d=d<0.?min(d,-.006):max(d,.006);
 return (gathered(a+d,w)-gathered(a,w))/d;
}
// The suspension swallows a lamp within a couple of metres and turns the
// beam into one soft glow. A sharp cone would show the steps of the march.
float swallowed(vec3 point,float share){
 vec3 d=point-torchSource.xyz;
 float r=length(d), ahead=dot(d,torchAxis.xyz)/max(.02,r);
 float lobe=smoothstep(.55,1.,ahead);
 return .42*torchSource.w*lobe*lobe*exp(-1.5*r*share)*(1.-smoothstep(4.,6.5,r))/(1.+1.9*r*r);
}
// Around a lens inside the layer the lamp is summed over distances that are
// the same for every sight line, so its glow cannot break into bands.
float halo(vec3 dir,float s0,float fall,float lift,float above,float below){
 float sum=0., clear=1., from=0., to=.09, thick=layers.z;
 for(int i=0;i<9;i++){
   float A=s0+fall*from+lift+.2, B=s0+fall*to+lift+.2;
   float mass=max(0.,mean(A,B,1.3)-mean(A-thick+.1,B-thick+.1,1.));
   float gone=clear*(1.-exp(-layers.w*1.81*mass*(to-from)));
   float r=mix(from,to,.45), inside=max(0.,mix(A,B,.45)-.2);
   float into=.02+(below>0.?max(0.,thick-inside):inside);
   sum+=gone*swallowed(eye+dir*r,into/(into+above+below));
   clear-=gone;
   from=to;
   to*=1.62;
 }
 return sum;
}
float level(float blur,float scale){return log2(max(1.,scale*blur));}
void main(){
 vec3 dir=normalize((rays*vec4(at*2.-1.,1.,1.)).xyz);
 float basin=island.z, cloud=layers.y, thick=layers.z, swell=min(1.,.5*thick);
 // The flow curves along the bank. The thin top layer follows a
 // lighter current than the heavy liquid below the interface.
 vec2 drift=vec2(.0023,-.0014)*t+basin*vec2(.016*sin(.063*t),.014*cos(.047*t));
 float loose=basin*(suspension.y-.5);
 vec2 shear=basin*vec2(.027*cos(.052*t),.026*sin(.074*t));
 // Metres below the mean top of the suspension, at the lens and per metre.
 float s0=-eye.y-cloud, fall=-dir.y;
 float slope=fall<0.?min(fall,-.0004):max(fall,.0004);
 // The march needs headroom for the column behind an ascending swimmer.
 float lid=1.3*swell+.75*max(0.,wake.z)+.4*basin;
 float a=(-lid-s0)/slope, b=(thick+3.2-s0)/slope;
 float near=max(0.,min(a,b)), far=min(max(a,b),32.);
 float clear=1., lum=0., torch=0., weight=0., where=0., square=0., deepest=0.;
 float pockets=0., under=basin*smoothstep(thick-.6,thick+.8,s0);
 float grazing=texel/max(.09,abs(fall));
 // Clear water between the lamp and either face of the cloud.
 float above=max(0.,torchSource.y+cloud), below=max(0.,-torchSource.y-cloud-thick);
 if(far>near){
   // Ease into the longest march. A plain limit draws a line across the
   // haze where the lower face comes within reach.
   float room=(far-near)*.0625, span=(far-near)*pow(1.+room*room*room*room,-.25);
   // Within the haze the first metre holds nearly all of the light.
   float within=smoothstep(-1.6,.3,s0)*smoothstep(thick+3.2,thick+1.,s0);
   float lift=0., previous=near, s=s0+fall*near, here=0., base=0.;
   for(int i=0;i<=STEPS;i++){
     float q=float(i)/float(STEPS);
     float next=near+span*mix(q*mix(.12,1.,q),q*mix(.03,1.,q*q),within);
     float len=next-previous, end=s0+fall*next;
     vec3 p=eye+dir*next;
     // Filter the field over the pixel and over the length of the step.
     float blur=max(next*grazing,i==0?.02:.24*len);
     vec4 broad=textureLod(silk,p.xz*.068+drift,level(blur,17.4));
     vec4 small=textureLod(silk,turn*p.xz*.197-1.9*drift+(.085+shear)*(broad.xy-.5)+.020*end,level(blur,50.));
     // The bank lifts the water that laps against it, and the swimmer
     // draws a column through the layer.
     float shore=basin*(1.-smoothstep(1.1,4.4,length(p.xz-island.xy)));
     vec2 away=p.xz-wake.xy;
     float there=swell*(1.12*(broad.x-.5)+.50*(small.x-.5)+shore*(.16+.5*(small.y-.5)));
     // In the broad basin tufts of suspension drift up the flanks of
     // the mound. The underside hangs in different folds from the top.
     float tuft=smoothstep(.30,.86,small.y+basin*(.06+.45*(broad.y-small.y)));
     there+=shore*(.15+.31*tuft);
     // Round the column off below that lid, or the march slices it flat.
     float rise=wake.z*exp(-dot(away,away)*wake.w)*(.55+.9*small.y);
     float head=max(.05,lid-.12-there);
     there+=rise>0.?rise*head/(rise+head):rise;
     // In a trough, or under a descending diver, push both faces down.
     // Compressing more than 25 cm can leave a window through to the sun.
     float skirt=.35*there;
     skirt=mix(skirt,max(skirt+.84*(tuft-.5),-.25-there),basin);
     if(i>0){
       float A=s+here+.2, B=end+there+.2;
       float upper=mean(A,B,1.3);
       float mass=upper-mean(s-base-thick+.3,end-skirt-thick+.3,1.);
       // Loose haze above the dense water softens every silhouette. Below
       // it the water clears over the next three metres.
       float thin=min(1.,mean(s-thick,end-thick,3.));
       float high=.10*tuft+(.2*basin+.36*shore)*tuft*tuft;
       float low=mix(.13*(.55+.9*small.y),.036+.21*tuft*tuft,basin);
       float loft=mean(A+1.15-basin*.51*here,B+1.15-basin*.51*there,1.7);
       mass=max(0.,mass)*1.12+(high*loft+low*upper)*(1.-thin)*(1.+.75*loose);
       float gone=clear*(1.-exp(-layers.w*1.62*mass*len));
       // Light the segment one free path beyond the point of entry.
       float cross=clamp(-A/(abs(B-A)<.004?.004:B-A),0.,1.);
       float first=A<0.?cross:0., last=A>0.&&B<0.?cross:1.;
       float u=first+(last-first)*min(.5,.42/max(.2,layers.w*len*(last-first)));
       float inside=max(0.,mix(A,B,u)-.2), path=previous+len*u;
       vec3 lit=eye+dir*path;
       // Daylight arrives through the opening above and is lost on the way
       // through, exactly as it is for the rope and the swimmer.
       // It also spreads sideways on the way, so a dip in the upper face
       // is no window in the lower one. The topmost haze has light on one
       // side only.
       float level=max(0.,mix(s,end,u));
       lum+=gone*cloudGreen(mix(inside,level,smoothstep(.4,1.5,level)))*(.72+.28*smoothstep(0.,.9,inside))
         *(1.-.62*smoothstep(shaftSize.x,shaftSize.y,length(lit.xz)));
       pockets+=gone*tuft;
       if(torchSource.w>0.){
         float into=.02+(below>0.?max(0.,thick-inside):inside);
         torch+=gone*swallowed(lit,into/(into+above+below));
       }
       where+=gone*path;
       square+=gone*path*path;
       deepest+=gone*inside;
       weight+=gone;
       clear-=gone;
       if(clear<.012)break;
     }
     else lift=there;
     previous=next;
     s=end;
     here=there;
     base=skirt;
   }
   if(torchSource.w>0.&&within>0.)torch=mix(torch,halo(dir,s0,fall,lift,above,below),within);
 }
 float inv=1./max(.0001,weight);
 lum*=inv; torch*=inv; where*=inv; deepest*=inv;
 float spread=sqrt(max(0.,square*inv-where*where));
 if(weight>.004){
   // Shade the resolved surface once. The slope of the stirred sheet turns
   // its folds toward the light, and pools of sun wander over the top.
   // At close range sample one free path ahead of the lens. Without
   // this the whole field dwindles to a single colour on entry.
   vec3 q=eye+dir*max(where,.70*basin);
   float blur=mix(.34,.05,smoothstep(1.5,10.,where));
   if(basin>0.)blur=mix(.16,.07,smoothstep(.45,3.55,where));
   blur=max(blur,where*grazing);
   vec4 broad=textureLod(silk,q.xz*.068+drift,level(blur,17.4));
   vec4 small=textureLod(silk,turn*q.xz*.197-1.9*drift+(.085+shear)*(broad.xy-.5)+.020*(-q.y-cloud),level(blur,50.));
   vec4 curl=textureLod(silk,q.xz*.47+.11*(small.xy-.5)+3.1*drift+basin*vec2(.12,-.38)*(-q.y-cloud),level(blur,120.));
   float sun=textureLod(silk,(q.xz+q.y*key)*.031+vec2(-.0016,.0023)*t,1.).x;
   float relief=dot(broad.zw-.5,key)*.62+dot((small.zw-.5)*turn,key)*.36+dot(curl.zw-.5,key)*.16;
   float wisps=.30*(broad.y-.5)+.46*(small.y-.5)+.34*(curl.y-.5);
   // The folds of the base churn in the last of the light.
   float folds=mix(exp(-.4*deepest),1.3,smoothstep(thick,thick+1.5,s0));
   lum*=max(.15,.90+(relief+wisps)*folds*mix(1.,.6-.26*under,basin))*(.74+.62*smoothstep(.28,.76,sun));
   if(basin>0.){
     // A dense fold reflects the lamp but lets less daylight through.
     // Average it along the ray, or the lamp picks out false rings as
     // the nearest fold passes the lens.
     float density=pockets*inv, view=smoothstep(.15,1.5,where);
     float diffuse=.76+.31*density;
     float brown=1.+2.5*(1.-density);
     float nearby=1.-smoothstep(2.8,7.5,where);
     // Short paths on the upper face otherwise catch the entire pool
     // of reflected sun at once. Soften that last metre of approach.
     float glare=(1.-smoothstep(1.,6.,where))*(1.-smoothstep(-.4,.4,s0));
     lum*=mix(1.,mix(diffuse,brown,under),view*nearby)*(.62+.42*suspension.x)*(1.-.09*glare);
     #ifdef DROWNED_BANK
     // Scud blows around the roots. The visible shadow moves over its
     // folds, then diffuses within the first metre of suspension.
     float skin=(1.-under)*view*(1.-smoothstep(-.44,.56,s0));
     vec2 entry=q.xz-island.xy+(q.y+cloud)*key;
     vec2 uv=.5+(entry+.085*(small.xy-.5))/${shadowSpan.toFixed(1)};
     float umbra=textureLod(timber,uv,1.12+min(1.6,where*.10)).r;
     float soft=textureLod(timber,uv,3.34).r;
     float shadow=min(1.,1.74*umbra+.89*soft);
     // Wispy streaks curl along the surface. Integrate them here at the
     // volume resolution so the line and branches retain their edges.
     vec2 drifted=turn*q.xz*.75+4.1*drift+.21*(curl.xy-.5)+.23*(small.xy-.5);
     vec4 thread=textureLod(silk,drifted,level(blur,192.));
     float fleece=dot(thread.zw-.5,vec2(.62,.26))+.38*(thread.x-.5);
     float roll=clamp(.66+1.65*relief+.65*wisps+.53*fleece,-.3,1.5);
     lum*=mix(1.,(.69+.54*roll)*(1.-.59*shadow),skin);
     #endif
     torch*=mix(1.+.4*wisps,.64+1.66*density,view);
   }
 }
 // The march stops at the last hundredth. Do not let the sun through it.
 float cover=min(1.,(1.-clear)*1.0125);
 cloudOut=vec4(sqrt(max(0.,lum)*.5),sqrt(where*.03125),sqrt(spread*.0625),cover);
 // One sight line crosses the shafts of light at a fixed bearing and
 // offset, so two lookups stand in for the integral. The beams stay
 // straight and converge on the sun.
 vec2 across=dir.xz+dir.y*key;
 float rate=length(across);
 vec2 n=across/max(rate,.0001), hit=eye.xz+eye.y*key;
 float bearing=atan(n.y,n.x)*.1591549, offset=hit.x*n.y-hit.y*n.x;
 float shafts=textureLod(silk,vec2(bearing*3.+.021*offset,.043*offset+.0021*t),1.2).x*.62
   +textureLod(silk,vec2(bearing*8.-.034*offset,.31+.071*offset-.0037*t),2.).x*.38;
 shafts=smoothstep(.40,.86,shafts)*smoothstep(.10,.85,rate);
 // Schlieren where fresh and salt water mix.
 vec2 bend=vec2(0.);
 if(abs(-eye.y-layers.x)<4.){
   vec3 p=eye+dir*1.9;
   vec2 q=vec2(dot(p.xz,vec2(.83,.56)),p.y*2.3+dot(p.xz,vec2(-.31,.46)));
   vec4 one=textureLod(silk,q*.16+vec2(.011,-.006)*t,1.);
   vec4 two=textureLod(silk,q.yx*.31-vec2(.007,.013)*t+.09*one.xy,1.5);
   bend=(one.zw-.5)*.63+(two.zw-.5)*.37;
 }
 lightOut=vec4(sqrt(max(0.,torch)*.5),shafts,bend+.5);
}`

const composite = `
varying vec2 at;
uniform sampler2D sceneColor,sceneDepth,cloudIn,lightIn;
uniform vec4 swimmer;
uniform vec3 tint,abyss,lampAxis;
uniform vec2 clipRange,shaftSize;
uniform vec3 foot;
uniform float arrive,basin,video,gloom,reaches;
` + sight + `
float range(vec2 uv,float stretch){
 float z=texture2D(sceneDepth,uv).r;
 return min(46.,stretch*clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x)));
}
void main(){
 vec3 ray=(rays*vec4(at*2.-1.,1.,1.)).xyz;
 float stretch=length(ray), dist=range(at,stretch);
 vec3 dir=normalize(ray);
 vec4 mist=texture2D(cloudIn,at), beams=texture2D(lightIn,at);
 float cloud=layers.y, thick=layers.z, day=1.-dusk;
 float s0=-eye.y-cloud, fall=-dir.y;
 float slope=fall<0.?min(fall,-.0004):max(fall,.0004);
 float where=mist.y*mist.y*32., spread=mist.z*mist.z*16.+.03;
 // Only the haze in front of this pixel counts.
 float from=where-1.8*spread, to=where+1.8*spread, cover=smoothstep(from,to,dist);
 // The colour of an edge is antialiased and its depth is not. Share the
 // haze with the neighbours, or branches wear a dashed outline.
 if(mist.w>.01){
   vec2 px=1./vec2(textureSize(sceneDepth,0));
   cover=.6*cover+.1*(smoothstep(from,to,range(at+vec2(px.x,0.),stretch))+smoothstep(from,to,range(at-vec2(px.x,0.),stretch))
    +smoothstep(from,to,range(at+vec2(0.,px.y),stretch))+smoothstep(from,to,range(at-vec2(0.,px.y),stretch)));
 }
 // Where the wall of the shaft comes up through the cloud, only the thin
 // haze that laps against it is in front of the stone. Look a little way
 // around as well, or every ledge would cut it off sharply.
 if(basin>0.&&mist.w>.01&&s0<0.){
   float lap=smoothstep(6.5,9.5,length((eye+dir*dist).xz)), own=clamp((dist-from)*.1,0.,1.), open=own;
   if(lap>0.){
     vec2 size=vec2(textureSize(sceneDepth,0)), wide=.019*vec2(size.y/size.x,1.);
     for(int i=0;i<6;i++){
       float a=1.0472*float(i);
       float there=range(at+wide*vec2(cos(a),sin(a)),stretch)-from;
       // An arm or the line beside this pixel says nothing about the wall.
       open+=there<-4.?own:clamp(there*.1,0.,1.);
     }
     open/=7.;
     cover*=mix(1.,open*open*(3.-2.*open),lap*smoothstep(0.,1.5,-s0));
   }
 }
 // The floor of the shaft is there before the beams have changed hands.
 cover*=mist.w*smoothstep(0.,.58,arrive);
 // A following lens keeps a murky outline of the swimmer inside the layer,
 // and a little more of it in the dark, where only the lamp finds them.
 // The water around them stays as closed as it is for everyone else.
 float figure=swimmer.w*(1.-smoothstep(1.5,2.5,length(eye+dir*dist-swimmer.xyz)));
 cover=mix(cover,min(cover,mix(.42,.70,cloudGreen(s0))),figure);
 where=min(where,dist);
 // Bend the picture where the sight line runs through the mixing layer
 // and soften it slightly, as through warm air.
 float top=max(cloud+thick*.55,layers.x-mixing), base=layers.x+mixing;
 float enter=clamp((top+eye.y)/slope,0.,dist), leave=clamp((base+eye.y)/slope,0.,dist);
 float shimmer=(1.-exp(-.62*min(6.,abs(leave-enter))))*(1.-smoothstep(1.4,4.,abs(-eye.y-layers.x)));
 vec3 c;
 if(shimmer>.01){
   vec2 bend=(beams.zw-.5)*.027*shimmer, smear=(beams.wz-.5)*.012*shimmer+vec2(.0009,.0006)*shimmer;
   c=.5*texture2D(sceneColor,clamp(at+bend,.001,.999)).rgb
    +.25*texture2D(sceneColor,clamp(at+bend+smear,.001,.999)).rgb
    +.25*texture2D(sceneColor,clamp(at+bend-smear,.001,.999)).rgb;
 }else c=texture2D(sceneColor,at).rgb;
 // Fresh water in front of the cloud, brightest in the column of light
 // below the opening.
 float under=smoothstep(cloud-.2,cloud+thick,-eye.y);
 float reach=min(24.,mix(dist,where,cover));
 vec3 middle=eye+dir*reach*.38;
 float column=1.-smoothstep(shaftSize.x,shaftSize.y,length(middle.xz+middle.y*key*.4));
 float light=exp(.043*min(0.,middle.y)-.027*reach)*(.24+.76*column)*1.72*(1.-exp(-.13*reach))*day;
 vec3 skyWater=mix(tint,vec3(.05,.60,.80),.70);
 float upward=smoothstep(-.6,.9,dir.y);
 // The eye settles as the opening recedes. Without this the water would
 // brighten on the way down through the first beams.
 float high=basin*(1.-smoothstep(11.,24.,-eye.y));
 vec3 veil=skyWater*light*(mix(.62,.26,high)+.5*upward)*
  (mix(.80,.34,high)+mix(.86,.62,high)*basin*beams.y*smoothstep(-.55,.35,dir.y));
 float glow=max(0.,dot(dir,vec3(-.2835,.9449,-.1606)));
 glow*=glow*glow;
 veil+=basin*vec3(.20,.42,.38)*glow*glow*exp(-.022*max(0.,-eye.y))*day;
 // Daylight returned by the pale surface below fills the water above it.
 float height=max(0.,-s0+min(0.,dir.y)*.5*reach);
 veil+=vec3(.055,.185,.180)*exp(-mix(.27,.12,basin*(1.-smoothstep(13.,27.,-eye.y)))*height)*(1.-exp(-.09*reach))*day*(1.-smoothstep(-.06,.72,dir.y));
 // Roll off the brightest beams before they bleach the upper water.
 veil=(1.-exp(-1.18*veil))*(1.-under)*arrive;
 // The haze of the narrower caves is already in every surface behind this.
 // They only add the light of the column below the opening, and not all at
 // once on the frame that first draws the cloud.
 veil*=mix(.30*(1.-gloom)*smoothstep(0.,1.,column),1.,basin);
 // Keep the outline that a following camera can see near the cloud.
 // Reduce the veil over the suit without opening up the water behind it.
 float close=basin*figure*(1.-smoothstep(3.,8.,abs(s0-.5*thick)));
 c=c*(1.-.35*basin*(1.-exp(-.05*reach))*(1.-under)*arrive)+veil*(1.-.32*close);
 float left=mist.x*mist.x*2.;
 // Relief shades the folds. Only the way down through the sulfur stains
 // what is left of the light.
 float depthLeft=cloudGreen(s0+fall*where);
 // A beam through a small opening leaves a bright patch in the dark.
 vec2 aside=(eye+dir*where).xz-foot.xy;
 float spot=foot.z>0.?exp(-dot(aside,aside)/(foot.z*foot.z)):0.;
 vec3 lit=vec3(.505,.66,.632)*mix(reaches,1.25,spot)*left*cloudTint(depthLeft)/depthLeft;
 lit*=mix(vec3(1.),vec3(.075,.185,.255),dusk);
 lit+=vec3(.80,.80,.70)*beams.x*beams.x*2.;
 // The camera's video light falls on the cloud as it does on the bank.
 // From below it finds brown water instead of the pale upper face. It sits
 // beside the lens and leaves the first haze in front of it dark.
 if(video>0.){
   float cone=dot(dir,lampAxis);
   float pool=video*(.58*smoothstep(.78,.968,cone)+.42*smoothstep(.903,.998,cone));
   // The camera light still picks out the nearby suit against the dark
   // underside. Its return crosses the same cloud as the original colour.
   c+=close*pool*.85*c*(1.-c);
   lit+=mix(vec3(.060,.052,.034),vec3(.34,.45,.44)*(.35+.5*left),smoothstep(.04,.6,left))
     *pool*smoothstep(.1,2.2,where)*(1.-smoothstep(5.,13.,where))/(1.+.05*where*where);
   // The clear water on the way there scatters as much as it does elsewhere.
   lit+=vec3(.013,.021,.020)*pool*under*(1.-exp(-.18*where));
 }
 // The far cloud recedes into the water it lies under.
 // Down a wide shaft the pale floor shows from high above.
 float reachDown=basin*(1.-smoothstep(13.,27.,-eye.y));
 float away=1.-exp(-mix(mix(.082,.017,reachDown),.115,under)*max(0.,where-1.4));
 vec3 distant=mix(abyss*.55+tint*.10,skyWater*.22,.5)*day*(1.-under)*reaches+veil*.55;
 lit+=basin*(1.-smoothstep(4.,27.,-eye.y))*day*vec3(.37,.57,.535)*left/(left+.28);
 lit=mix(lit,distant,away);
 gl_FragColor=vec4(mix(c,lit+veil*.35,cover)+dither(),1.);
}`
export class Strata {
  declare layer: ReturnType<typeof import('./layers.ts').waterColumn>
  declare bank?: ReturnType<typeof island>
  declare buffer: T.WebGLRenderTarget<T.Texture>
  declare mist: T.WebGLRenderTarget
  declare quad: T.Scene
  declare soft: T.Scene
  declare camera: T.OrthographicCamera
  declare u: Record<string, T.IUniform>
  declare sheet: T.Mesh<T.BufferGeometry, T.ShaderMaterial>

  declare light?: T.IUniform<number>
  arrive = 0
  reaches = 1
  foot = V()

  constructor(world, layer) {
    this.layer = layer
    // Angelita's wide shaft gets its own beams. The narrower caves keep the
    // open-water light and only share the cloud.
    const { site } = world.dive
    if (site.id === 2) this.light = world.sea?.u?.layered
    if (site.id === 2) this.bank = island(world, layer.cloud)
    else {
      this.arrive = 1
      // Exposed for a cloud 29 m below an opening as wide as Angelita's. A
      // shaft of twelve metres sends less than half of that down to its own.
      if (site.vis) {
        const { fade, gloom } = daylight(site, layer.cloud)
        this.reaches = Math.min(1, (1 - .77 * fade) * (1 - gloom) / .58)
        const sun = beamFoot(site.feature, layer.cloud)
        if (sun) this.foot.set(sun.x, sun.z, 2.1)
      }
    }
  }
  setup({ torchSource, torchAxis, tint, abyss, gloom }: Record<string, T.IUniform>, low = false, precise = true) {
    this.buffer = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1) })
    this.mist = new T.WebGLRenderTarget(1, 1, {
      count: 2, depthBuffer: false, type: precise ? T.HalfFloatType : T.UnsignedByteType,
    })
    this.quad = new T.Scene()
    this.soft = new T.Scene()
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const { salt, cloud, width, density, half } = this.layer
    this.u = {
      silk: { value: stirredField() },
      timber: { value: this.bank ? bankShade(this.bank, cloud) : null },
      suspension: { value: new T.Vector2(.9,.5) },
      island: { value: this.bank ? V(this.bank.position.x, this.bank.position.z, 1) : V() },
      torchSource,
      torchAxis,
      tint: tint || { value: new T.Color(.36, .73, .63) },
      abyss: abyss || { value: new T.Color(.016, .17, .17) },
      gloom: gloom || { value: 0 },
      // Share of the day on top of the cloud, against the wide cenote.
      reaches: { value: this.reaches },
      foot: { value: this.foot },
      sceneColor: { value: this.buffer.texture },
      sceneDepth: { value: this.buffer.depthTexture },
      cloudIn: { value: this.mist.textures[0] },
      lightIn: { value: this.mist.textures[1] },
      layers: { value: new T.Vector4(salt, cloud, width, density) },
      // Half the measured halocline, and the lit core of the open shaft.
      mixing: { value: half ?? .94 },
      shaftSize: { value: this.bank ? new T.Vector2(3.4, 14.6) : new T.Vector2(4.2, 13) },
      basin: { value: this.bank ? 1 : 0 },
      wake: { value: new T.Vector4(0, 0, 0, 1) },
      shroud: { value: new T.Vector4(cloud, width, cloudLoss(this.layer), 1) },
      lampAxis: { value: V(0, 0, -1) },
      eye: { value: V() },
      rays: { value: new T.Matrix4() },
      clipRange: { value: new T.Vector2() },
      texel: { value: .001 },
      // The swimmer, and how clearly a following lens may find them.
      swimmer: { value: new T.Vector4(0, 0, 0, 0) },
      arrive: { value: 1 },
      t: { value: 0 },
      dusk: { value: 0 },
      video: { value: 0 },
    }
    const screen = new T.PlaneGeometry(2, 2)
    const pass = { uniforms: this.u, depthTest: false, depthWrite: false }
    mesh(this.soft, screen, new T.ShaderMaterial({
      ...pass,
      glslVersion: T.GLSL3,
      defines: { STEPS: low ? 7 : 11, DROWNED_BANK: !!this.bank },
      vertexShader: 'out vec2 at; void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: volume,
    }))
    this.sheet = mesh(this.quad, screen, new T.ShaderMaterial({
      ...pass,
      vertexShader: 'varying vec2 at; void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: composite,
    }))
  }
  active(depth) {
    if (this.bank) this.bank.visible = depth > 7
    const start = this.bank ? 7 : Math.min(this.layer.salt - 4.22, this.layer.cloud - 18)
    // Hand the daylight over gradually. The open-water shader fades its
    // shafts out over the same metres.
    this.arrive = smooth((depth - start) / 6)
    if (this.light) this.light.value = this.arrive
    return depth > start
  }
  // The body pushes a dimple into the layer on the way down and draws a
  // column out of it on the way up. Everything follows from the current
  // pose and speed, so a replay can seek or rewind through the cloud.
  stir({ player, dive }) {
    const wake: T.Vector4 = this.u.wake.value
    if (!player || !dive) return
    const { x, y, z } = player.root.position
    const below = -y - this.layer.cloud, speed = clamp(dive.v || 0, -1.3, 1.3)
    const reach = speed > 0
      ? smooth((below + 1.7) / 2.1) * (1 - smooth((below - 1.4) / 6.2))
      : smooth((1.2 - below) / 2.2) * (1 - smooth((-below - 1.5) / 6.6))
    // The column spreads out and sinks back as the swimmer leaves.
    const age = smooth((Math.abs(below - 1) - .8) / 6)
    wake.set(x, z, -speed * reach * (speed > 0 ? .86 : 1.32), 2.3 - 1.5 * age)
  }
  // A following lens may make out the swimmer in the layer it shares with
  // them. Once most of the cloud lies in between, they are gone.
  found(lens: number, swimmer: number) {
    const share = Math.abs(suspended(this.layer, lens) - suspended(this.layer, swimmer)) / (this.layer.width - .25)
    return 1 - smooth((share - .5) / .45)
  }
  // The two passes of the cloud belong to no other scene. The horizon asks
  // for their shaders along with all the others, before anything is drawn.
  request(world) {
    this.prepare(world)
    for (const pass of [this.soft, this.quad]) world.renderer.compile(pass, this.camera)
  }
  // Bake the field, size both targets and draw everything the dive will
  // meet, unseen, behind the opening frame. Some drivers finish a pipeline
  // only at its first draw, which used to hold up the descent for a quarter
  // of a second on a cold shader cache.
  prime(world) {
    const { renderer: r, scene, camera } = world
    const viewport = r.getViewport(new T.Vector4()), target = r.getRenderTarget()
    const culled: T.Object3D[] = []
    this.prepare(world)
    try {
      scene.traverse((item: T.Object3D) => {
        if (!item.frustumCulled) return
        item.frustumCulled = false
        culled.push(item)
      })
      this.buffer.viewport.set(0, 0, 3, 3)
      for (const surface of [this.buffer, null]) {
        r.setRenderTarget(surface)
        if (!surface) r.setViewport(0, 0, 3, 3)
        r.compile(scene, camera)
        r.render(scene, camera)
      }
      r.setRenderTarget(this.mist)
      r.render(this.soft, this.camera)
      r.setRenderTarget(null)
      r.render(this.quad, this.camera)
    } finally {
      for (const item of culled) item.frustumCulled = true
      this.buffer.viewport.set(0, 0, this.buffer.width, this.buffer.height)
      r.setViewport(viewport)
      r.setRenderTarget(target)
    }
  }
  prepare({ renderer: r, sea, low }) {
    if (!this.buffer) this.setup(sea.u, low,
      r.extensions.has('EXT_color_buffer_half_float') || r.extensions.has('EXT_color_buffer_float'))
    const { width: w, height: h } = r.domElement
    if (this.buffer.width === w && this.buffer.height === h) return
    // Four samples on an ordinary screen. A dense one already resolves the
    // twigs, and the other two would cost it half a millisecond.
    this.buffer.samples = low || w * h > 2.6e6 ? 2 : 4
    this.buffer.setSize(w, h)
    this.mist.setSize(Math.max(1, w >> 1), Math.max(1, h >> 1))
  }
  render(world) {
    const { renderer: r, scene, camera: c, sea } = world
    this.prepare(world)
    const h = r.domElement.height
    const u = this.u
    // The sight lines must belong to this frame, not to the last one.
    c.updateMatrixWorld()
    u.eye.value.copy(c.position)
    u.lampAxis.value.set(.044, .041, -.9982).transformDirection(c.matrixWorld)
    u.rays.value.copy(c.matrixWorld).setPosition(0, 0, 0).multiply(c.projectionMatrixInverse)
    u.clipRange.value.set(c.near, c.far)
    // Width of one sample of the cloud, one metre in front of the lens.
    u.texel.value = 4 / (c.projectionMatrix.elements[5] * h)
    u.t.value = world.waterDay ? sea.u.visit.value.x + world.waterDay.phase : world.time
    if (world.waterDay) u.suspension.value.set(world.waterDay.sun,world.waterDay.load)
    // Daylight on the cloud follows the hour. The lamp of the camera also
    // comes on below the cloud, where the lens finds night at noon.
    u.dusk.value = sea.evening ?? sea.u.dusk.value
    const follow = world.state.view !== 2
    u.video.value = follow ? Math.max(smooth((sea.u.dusk.value - .42) / .52), sea.u.crewLight?.value ?? 0) : 0
    const swimmer = world.player?.root.position
    if (follow && swimmer)
      u.swimmer.value.set(swimmer.x, swimmer.y, swimmer.z, this.found(-c.position.y, -swimmer.y))
    else u.swimmer.value.w = 0
    u.arrive.value = this.arrive
    this.stir(world)
    const target = r.getRenderTarget()
    r.setRenderTarget(this.buffer)
    r.render(scene, c)
    r.setRenderTarget(this.mist)
    r.render(this.soft, this.camera)
    r.setRenderTarget(target)
    r.render(this.quad, this.camera)
  }
  dispose() {
    this.u?.silk.value.dispose()
    this.u?.timber.value?.dispose()
    this.buffer?.dispose()
    this.mist?.dispose()
    for (const pass of [this.soft, this.quad]) pass?.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      o.geometry.dispose()
      o.material.dispose()
    })
  }
}
