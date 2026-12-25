// Small procedural sculpting kit for the animals of the rocky reef. Everything
// on one ledge goes into a single indexed mesh with a tag per material.
import * as T from 'three'
import { V, randGen, reefCover } from './ocean.ts'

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

// Broad patches of growth change over a hand's width, so rock carries them on
// its vertices: crust in x, and how thickly the cup corals crowd in y.
export const growth = (p: Pt): [number, number] =>
  [.5+.5*rough(p[0]*6.3+4, p[1]*6.3, p[2]*6.3), .5+.5*rough(p[0]*9+5, p[1]*9, p[2]*9+8)]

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
    }, () => 0, () => [0, 0, 0, 0], (_f, _c, p) => growth(p))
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
// in the frame of the model, so a rotated ledge is never streaked. A ledge
// that stands in a kelp reef defines REEF_COVER and shares its cover map.
export const reefRock = `
uniform vec3 sunward;
varying vec3 P;
#ifdef REEF_COVER
${reefCover}
#endif
// Bend the normal by a height in metres without storing tangents.
vec3 relief(vec3 n,float h){
  vec3 dx=dFdx(P),dy=dFdy(P),r=cross(dy,n),u=cross(n,dx);
  float d=dot(dx,r);
  return normalize(abs(d)*n-sign(d)*(dFdx(h)*r+dFdy(h)*u));
}
// Noise through the solid, so a patch wraps an edge without a seam.
float solid(vec3 p){
  float k=floor(p.z),f=p.z-k;
  return mix(noise(p.xy+k*vec2(37.2,17.4)),noise(p.xy+(k+1.)*vec2(37.2,17.4)),f*f*(3.-2.*f));
}
// Rounded plates or grains that fill a surface. Returns the height of the
// one under the pixel, and a number that stays the same all over it.
vec2 plates(vec2 p){
  vec2 cell=floor(p),f=p-cell,owner=cell;
  float first=9.,second=9.;
  for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){
    vec2 g=vec2(float(i),float(j)),id=cell+g;
    vec2 d=g+.14+.72*vec2(hash(id+2.3),hash(id+7.9))-f;
    float far=dot(d,d);
    if(far<first){second=first;first=far;owner=id;}
    else second=min(second,far);
  }
  return vec2(sqrt(second)-sqrt(first),hash(owner+4.7));
}
vec3 reefRock(vec3 q,vec3 face,vec2 patches,float open,inout vec3 n){
  vec3 coarse=stoneAlbedo(q*3.4,face),dx=dFdx(q)*4.2,dy=dFdy(q)*4.2;
  float close=1.-smoothstep(.0006,.0032,length(fwidth(q)));
  // The photographed stone supplies both grains. It is blended over three
  // sides and filtered, so steep faces show neither streaks nor a lattice.
  float grain=clamp(coarse.g*2.1-.12,0.,1.),mid=grain;
  if(close>.02){
    vec3 p=q*4.2+.4,side=face*face;
    side*=side; side/=side.x+side.y+side.z;
    float fine=side.x*textureGrad(stone,p.zy,dx.zy,dy.zy).g+side.y*textureGrad(stone,p.xz,dx.xz,dy.xz).g+side.z*textureGrad(stone,p.xy,dx.xy,dy.xy).g;
    mid=mix(grain,clamp(fine*2.5-.12,0.,1.),close);
  }
  float broad=solid(q*15.5+.9*grain),wide=patches.x;
  // Turf in the hollows, pink crust on the worn faces, bare stone in
  // the shelter where little light arrives.
  vec3 turf=mix(vec3(.06,.063,.041),vec3(.178,.166,.1),mid*.6+.4*grain);
  vec3 crust=mix(vec3(.135,.076,.082),vec3(.275,.168,.172),mid*.6+.25*wide);
  vec3 bare=mix(vec3(.1,.092,.08),vec3(.3,.272,.23),mid);
  float worn=smoothstep(.44,.66,.55*broad+.45*wide+.24*(mid-.5));
  vec3 col=mix(turf,crust,worn*.8);
  float settled=smoothstep(.18,.62,open);
  col=mix(bare,col,settled*(.55+.45*smoothstep(-.1,.5,n.y)));
  col*=.56+1.3*coarse.g;
  #ifdef REEF_COVER
  // What covers the reef grows on across the ledge, but not into its shelter.
  // The factors make up for the difference between the light in here and the
  // light on the reef, close to the lens and further away.
  float range=length(cameraPosition-P),apart=smoothstep(.9,3.,range),growth;
  vec3 grown=reefCover(coarse,P,n,range,growth)*mix(vec3(.80,.71,.62),vec3(1.12,.93,.86),apart);
  col=mix(col,grown,mix(.55,.95,apart)*(.25+.75*settled));
  #endif
  // Clumps of small orange cup corals under the overhang.
  float cup=0.;
  if(open<.8){
    vec3 axis=abs(face);
    vec2 uv=axis.y>.62 ? q.xz : (axis.x>axis.z ? q.zy : q.xy);
    float clump=smoothstep(.42,.6,patches.y)*(1.-smoothstep(.35,.8,open))
      *smoothstep(.0,.07,axis.y>.62 ? axis.y-.62 : min(.62-axis.y,abs(axis.x-axis.z)));
    if(clump>.05){
      vec2 spot=uv*82.+.5*broad,id=floor(spot),d=fract(spot)-.5-.4*(vec2(hash(id+21.),hash(id+14.))-.5);
      float size=(.17+.2*hash(id+8.))*step(.55,hash(id+3.))*clump;
      float r=length(d)*(1.+.09*sin(atan(d.y,d.x)*9.));
      cup=1.-smoothstep(size*.72,size+.02,r);
      // A dark mouth, a pale ring of tentacle bases and a deep orange wall.
      vec3 polyp=mix(vec3(.3,.085,.02),vec3(.72,.27,.075),smoothstep(size*.12,size*.5,r));
      col=mix(col,polyp*(.72+.4*hash(id+31.)),.86*cup);
    }
  }
  // Derivatives are taken for every pixel, so neighbours always agree.
  vec3 worked=relief(n,.0006*mid+.0019*grain+.0003*worn+.0011*cup);
  n=normalize(mix(n,worked,close));
  return col;
}
// Blue light from above, a green return from the reef, the moving sun where
// the overhang and the kelp let it in, and a weak light from the diver up close.
vec3 reefLight(vec3 col,vec3 n,vec3 eye,float range,vec2 seen,float gloss,float power,float through){
  float near=1.-smoothstep(.5,2.6,range);
  #ifdef FOREST_LIGHT
  // Seen from the line the ledge lies in the same shade as its surroundings.
  seen.y*=mix(sunPatch(P),1.,.35+.65*near);
  #endif
  float facing=dot(n,sunward);
  float direct=max(0.,facing)+through*max(0.,-facing);
  float ripple=seen.y>.01 ? caustic(P) : 0.;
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
