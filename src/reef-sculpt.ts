// Small procedural sculpting kit for the animals of the rocky reef. Everything
// on one ledge goes into a single indexed mesh with a tag per material.
import * as T from 'three'
import { V, randGen } from './ocean.ts'

const { sin, cos, PI, max, min, sqrt } = Math
export type Pt = [number, number, number]
export type Four = [number, number, number, number]

export const lerp = (a: number, b: number, f: number) => a+(b-a)*f
export const ease = (f: number) => { f = max(0, min(1, f)); return f*f*(3-2*f) }
export const steps = (n: number) => Array.from({ length: n+1 }, (_, i) => i/n)
export const round = (n: number) => Array.from({ length: n }, (_, i) => i*2*PI/n)
export const curve = (points: Pt[], n: number) => new T.CatmullRomCurve3(points.map(p => V(...p)), false, 'centripetal')
  .getPoints(n).map(p => p.toArray() as Pt)

// Value noise from -1 to 1 for weathered relief.
const cell = (x: number, y: number, z: number) => { const h = sin(x*127.1+y*311.7+z*74.7)*43758.5453; return h-Math.floor(h) }
export function rough(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = ease(x-i), g = ease(y-j), h = ease(z-k)
  const row = (b: number, c: number) => lerp(cell(i, b, c), cell(i+1, b, c), f)
  // Height functions slice the field at a whole number. Skip the far half.
  if (!g) return lerp(row(j, k), row(j, k+1), h)*2-1
  return lerp(lerp(row(j, k), row(j+1, k), g), lerp(row(j, k+1), row(j+1, k+1), g), h)*2-1
}

export function sculpt(small: boolean) {
  const lod = (full: number, low: number) => small ? low : full
  // Typed storage that doubles when it runs out, so a ledge of ten thousand
  // points leaves no short-lived arrays behind.
  let room = lod(12288, 4096), many = 0, faces = 0
  const grown = (from: Float32Array | null, n: number) => { const to = new Float32Array(n*room); if (from) to.set(from); return to }
  let pos = grown(null, 3), part = grown(null, 3), rig = grown(null, 4), skin = grown(null, 2), ix = new Uint16Array(6*room)
  function point(x: number, y: number, z: number, kind: number, f: number, c: number, m: Four, s: number, l: number) {
    if (many === room) {
      room *= 2
      pos = grown(pos, 3); part = grown(part, 3); rig = grown(rig, 4); skin = grown(skin, 2)
    }
    const i = 3*many, r = 4*many
    pos[i] = x; pos[i+1] = y; pos[i+2] = z
    part[i] = kind; part[i+1] = f; part[i+2] = c
    rig[r] = m[0]; rig[r+1] = m[1]; rig[r+2] = m[2]; rig[r+3] = m[3]
    skin[2*many] = s; skin[2*many+1] = l
    return many++
  }
  function face(a: number, b: number, c: number) {
    if (faces+3 > ix.length) { const more = new Uint16Array(2*ix.length); more.set(ix); ix = more }
    ix[faces++] = a; ix[faces++] = b; ix[faces++] = c
  }

  // rows run from the front backwards or from the root to the tip, columns
  // run around. Every closed surface comes out wound towards the water.
  function grid(kind: number, rows: number[], cols: number[], closed: boolean, at: (f: number, c: number) => Pt,
    tag: (f: number, c: number) => number = (_, c) => c, move: (f: number, c: number) => Four = () => [1, 0, 0, 0],
    cloth: (f: number, c: number, p: Pt) => [number, number] = (_f, _c, p) => [p[0], p[2]]) {
    const first = many, n = cols.length
    for (let j = 0, i = first; j < rows.length; j++) for (let k = 0; k < n; k++, i++) {
      const f = rows[j], c = cols[k], p = at(f, c), m = move(f, c), s = cloth(f, c, p), next = i+(k+1)%n-k
      point(p[0], p[1], p[2], kind, f, tag(f, c), m, s[0], s[1])
      if (j && (closed || k < n-1)) { face(i-n, next-n, i); face(next-n, next, i) }
    }
  }

  // Swept limb through a list of joints. The bending plane stays level, so
  // stripes and spines keep their place from one segment to the next.
  function limb(kind: number, points: Pt[], radii: number[], cols: number, flat = 1,
    move: (f: number) => Four = () => [1, 0, 0, 0], mark: (f: number) => number = f => f) {
    const p = points.map(o => V(...o)), last = p.length-1
    const u = V(0, 1, 0).cross(p[last].clone().sub(p[0])).normalize()
    const length = [0]
    for (let i = 1; i <= last; i++) length.push(length[i-1]+p[i].distanceTo(p[i-1]))
    const v = p.map((_, i) => p[min(last, i+1)].clone().sub(p[max(0, i-1)]).normalize().cross(u).normalize())
    grid(kind, steps(last).map((_, i) => i), round(cols), true, (i, a) => {
      const r = radii[i], c = r*flat*cos(a), s = r*sin(a)
      return [p[i].x+u.x*c+v[i].x*s, p[i].y+u.y*c+v[i].y*s, p[i].z+u.z*c+v[i].z*s]
    }, (_, a) => sin(a), i => move(length[i]/length[last]), (i, a) => [a*radii[i], length[i]])
    const base = 3*(many-(last+1)*cols)
    for (let i = 0; i <= last; i++) for (let k = 0; k < cols; k++) part[base+3*(i*cols+k)+1] = mark(length[i]/length[last])
  }
  // A four sided thorn with a shared point.
  function thorn(kind: number, root: Pt, lean: Pt, length: number, r: number, move: Four = [1, 0, 0, 0]) {
    const n = 3+lod(1, 0), l = 1/Math.hypot(lean[0], lean[1], lean[2]), dx = lean[0]*l, dy = lean[1]*l, dz = lean[2]*l
    const g = 1/sqrt(dy*dy+dx*dx+1e-4), ux = dy*g, uy = -dx*g, uz = .01*g
    const vx = dy*uz-dz*uy, vy = dz*ux-dx*uz, vz = dx*uy-dy*ux, first = many
    for (let k = 0; k <= n; k++) {
      const a = 2*PI*k/n, c = k === n ? 0 : r*cos(a), s = k === n ? 0 : r*sin(a), h = k === n ? length : -.25*r
      point(root[0]+ux*c+vx*s+dx*h, root[1]+uy*c+vy*s+dy*h, root[2]+uz*c+vz*s+dz*h, kind, k === n ? 1 : 0, cos(a), move, root[0]+c, root[2]+s)
      if (k < n) face(first+k, first+(k+1)%n, first+n)
    }
  }
  function bead(kind: number, o: Pt, r: Pt, move: Four = [1, 0, 0, 0], rows = lod(6, 4), cols = lod(10, 7)) {
    grid(kind, steps(rows), round(cols), true, (f, a) => {
      const v = (f-.5)*PI
      return [o[0]+r[0]*cos(a)*cos(v), o[1]+r[1]*sin(v), o[2]-r[2]*sin(a)*cos(v)]
    }, f => f, () => move)
  }

  // Boulders are cut by random planes and then weathered. Kind 0 is rock.
  function boulder(o: Pt, r: Pt, yaw: number, tilt: number, seed: number, rows: number, cols: number) {
    const cut = randGen(seed), planes = Array.from({ length: 15 }, (_, i) => {
      const h = 1-2*(i+.5)/15, a = i*2.39996+cut(), s = sqrt(1-h*h)
      return [s*cos(a), h, s*sin(a), .74+.25*cut()]
    })
    const turn = new T.Euler(tilt, yaw, .4*tilt), p = V()
    grid(0, steps(rows), round(cols), true, (f, a) => {
      const v = (f-.5)*PI, X = cos(a)*cos(v), Y = sin(v), Z = -sin(a)*cos(v)
      let sum = 0
      for (const c of planes) {
        const e = (X*c[0]+Y*c[1]+Z*c[2])/c[3]
        if (e > .4) sum += e**15
      }
      const chip = sum**(-1/15)*(1+.085*rough(X*2.6+seed, Y*2.6, Z*2.6)+.036*rough(X*7+seed, Y*7, Z*7))
      p.set(X*r[0]*chip, Y*r[1]*chip, Z*r[2]*chip).applyEuler(turn)
      return [o[0]+p.x, o[1]+p.y, o[2]+p.z]
    }, () => 0, () => [0, 0, 0, 0])
  }
  // Poles and closed tips leave triangles with two corners in one place.
  // Drop them, then hand over arrays of the exact size with smooth normals.
  function finish() {
    let n = 0
    // Most triangles leave on the first coordinate.
    const same = (a: number, b: number) => {
      const x = Math.abs(pos[3*a]-pos[3*b])
      return x < 1e-7 && (a === b || x+Math.abs(pos[3*a+1]-pos[3*b+1])+Math.abs(pos[3*a+2]-pos[3*b+2]) < 1e-7)
    }
    for (let i = 0; i < faces; i += 3) {
      const a = ix[i], b = ix[i+1], c = ix[i+2]
      if (same(a, b) || same(b, c) || same(a, c)) continue
      ix[n++] = a; ix[n++] = b; ix[n++] = c
    }
    const at = pos.slice(0, 3*many), index = ix.slice(0, n), normal = new Float32Array(3*many)
    for (let i = 0; i < n; i += 3) {
      const a = 3*index[i], b = 3*index[i+1], c = 3*index[i+2]
      const ux = at[b]-at[a], uy = at[b+1]-at[a+1], uz = at[b+2]-at[a+2], vx = at[c]-at[a], vy = at[c+1]-at[a+1], vz = at[c+2]-at[a+2]
      const x = uy*vz-uz*vy, y = uz*vx-ux*vz, z = ux*vy-uy*vx
      normal[a] += x; normal[a+1] += y; normal[a+2] += z
      normal[b] += x; normal[b+1] += y; normal[b+2] += z
      normal[c] += x; normal[c+1] += y; normal[c+2] += z
    }
    for (let i = 0; i < normal.length; i += 3) {
      const l = 1/(sqrt(normal[i]**2+normal[i+1]**2+normal[i+2]**2) || 1)
      normal[i] *= l; normal[i+1] *= l; normal[i+2] *= l
    }
    const geo = new T.BufferGeometry(), own = { part: part.slice(0, 3*many), rig: rig.slice(0, 4*many) }
    for (const [name, array, size] of [['position', at, 3], ['normal', normal, 3], ['part', own.part, 3], ['rig', own.rig, 4], ['skin', skin.slice(0, 2*many), 2]] as const)
      geo.setAttribute(name, new T.BufferAttribute(array, size))
    geo.setIndex(new T.BufferAttribute(index, 1))
    return { geo, at, normal, index, ...own }
  }
  return { grid, limb, thorn, bead, boulder, finish, count: () => many, body: () => pos.subarray(0, 3*many), faces: () => ix.subarray(0, faces),
    retag: (from: number, f: number, c: number) => { for (let i = 3*from; i < 3*many; i += 3) { part[i+1] = f; part[i+2] = c } } }
}

// Expects the shared water and limestone chunks. Projections follow the face
// in the frame of the model, so a rotated ledge is never streaked.
export const reefRock = `
uniform vec3 sunward;
varying vec3 P;
// Bend the normal by a height in metres without storing tangents.
vec3 relief(vec3 n,float h){
  vec3 dx=dFdx(P),dy=dFdy(P),r=cross(dy,n),u=cross(n,dx);
  float d=dot(dx,r);
  return normalize(abs(d)*n-sign(d)*(dFdx(h)*r+dFdy(h)*u));
}
vec3 reefRock(vec3 q,vec3 face,float open,inout vec3 n){
  vec3 axis=abs(face);
  vec2 uv=axis.y>.62 ? q.xz : (axis.x>axis.z ? q.zy : q.xy);
  vec3 stoneColor=stoneAlbedo(q*3.4,face);
  // Grain and relief fade out before they would shimmer. Skip them there.
  float close=1.-smoothstep(.0006,.0032,length(fwidth(uv)));
  float fine=close>.02 ? mix(.5,noise(uv*420.),close) : .5;
  float mid=noise(uv*96.+3.),broad=noise(uv*17.+.6*mid);
  // Turf in the hollows, pink crust on the worn faces, bare stone in
  // the shelter where little light arrives.
  vec3 turf=mix(vec3(.072,.07,.047),vec3(.212,.19,.118),fine*.6+.4*mid);
  vec3 crust=mix(vec3(.15,.082,.1),vec3(.325,.2,.218),mid*.55+.35*fine);
  vec3 bare=mix(vec3(.11,.1,.09),vec3(.29,.265,.225),.5*mid+.5*fine);
  float worn=smoothstep(.46,.72,broad+.3*(mid-.5)+.16*(fine-.5));
  vec3 col=mix(turf,crust,worn*.82);
  col=mix(bare,col,smoothstep(.18,.62,open)*(.55+.45*smoothstep(-.1,.5,n.y)));
  col*=.42+1.72*stoneColor.g;
  // Clumps of small orange cup corals under the overhang.
  if(open<.8){
    float clump=smoothstep(.52,.66,noise(uv*9.+5.))*(1.-smoothstep(.35,.8,open));
    if(clump>.05){
      vec2 spot=uv*74.+.4*mid,id=floor(spot);
      float cup=length(fract(spot)-.5-.4*(vec2(hash(id+21.),hash(id+14.))-.5));
      float size=.33*step(.62,hash(id+3.))*clump;
      col=mix(col,vec3(.74,.27,.07)*(.78+.3*smoothstep(0.,.2,cup)),.8*(1.-smoothstep(size*.7,size+.02,cup)));
    }
  }
  // Derivatives are taken for every pixel, so neighbours always agree.
  vec3 worked=relief(n,.0017*mid+.0007*fine*close+.0019*stoneColor.g);
  n=normalize(mix(n,worked,close));
  return col;
}
// Blue light from above, a green return from the reef, the moving sun where
// the overhang lets it in, and a weak light from the diver up close.
vec3 reefLight(vec3 col,vec3 n,vec3 eye,float range,vec2 seen,float gloss,float power,float through){
  float facing=dot(n,sunward);
  float direct=max(0.,facing)+through*max(0.,-facing);
  float ripple=seen.y>.01 ? caustic(P) : 0.;
  float near=1.-smoothstep(.5,2.6,range);
  vec3 sky=mix(vec3(.2,.27,.23),vec3(.62,.86,.92),.5+.5*n.y)*(.1+.9*seen.x);
  vec3 beamed=vec3(.97,1.,.89)*seen.y*(direct*(.66+.78*ripple)+.1*ripple);
  vec3 light=sky*.92+beamed;
  light=mix(light*vec3(.9,1.24,1.22),light*1.04+.2*max(0.,dot(n,eye))*(.35+.65*seen.x),near);
  float rim=1.-max(0.,dot(n,eye));
  float shine=gloss*(pow(max(0.,dot(n,normalize(sunward+eye))),power)*(.25+.75*seen.y)*2.2
    +.62*rim*rim*rim*seen.x*max(0.,.4+.6*n.y));
  return fogMix((col*light+shine*vec3(.8,.94,1.))*max(1.-.8*dusk,lamp(P)),P);
}
`
