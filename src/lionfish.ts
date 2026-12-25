// Pterois miles, the lionfish of the Red Sea. Spine and ray counts, size
// and markings: https://www.fishbase.se/summary/Pterois-miles.html
import * as T from 'three'
import { common, group, mesh, randGen, V } from './ocean.ts'
import { glare, reefSkin } from './reef-skin.ts'

const { sin, cos, PI, min, max, sqrt, sign, abs } = Math
const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b)

// Nose along +X, in standard lengths. The jaws are at .5 and the tail fin
// starts at -.5. Columns: x, back, belly, half width, fullness.
const trunk = [
  [ .505, .012,-.004,.008,1.00],[ .497, .032,-.036,.032,.92],[ .474, .051,-.066,.052,.86],
  [ .440, .074,-.091,.067,.80],[ .404, .103,-.112,.077,.76],[ .362, .121,-.130,.086,.76],
  [ .312, .125,-.146,.095,.78],[ .258, .143,-.159,.103,.80],[ .198, .172,-.170,.106,.84],
  [ .118, .186,-.178,.102,.90],[ .024, .183,-.177,.093,.96],[-.078, .167,-.165,.079,1.00],
  [-.186, .138,-.142,.062,1.02],[-.296, .100,-.106,.044,1.02],[-.390, .069,-.073,.030,1.00],
  [-.458, .056,-.058,.021,.96],[-.512, .059,-.060,.012,.90],
]
const EYE = { x: .392, y: .073, r: .039 }
const SPINES = 13, RAYS = 14, PLEAT = .42

function station(u: number) {
  const last = trunk.length-1, f = u*last, i = min(last-1, Math.floor(f)), k = f-i
  const [a,b,c,d] = [trunk[max(0,i-1)], trunk[i], trunk[i+1], trunk[min(last,i+2)]]
  return b.map((_, n) => b[n]+.5*k*(c[n]-a[n]+k*(2*a[n]-5*b[n]+4*c[n]-d[n]+k*(3*(b[n]-c[n])+d[n]-a[n]))))
}
function section(x: number) {
  let a = 0, b = 1
  for (let i = 0; i < 22; i++) {
    const m = (a+b)/2
    if (station(m)[0] > x) a = m; else b = m
  }
  return station(a)
}
// The gill cover ends in a rounded free edge ahead of the pectoral fin.
const gill = (y: number) => .160+3.4*(y+.012)**2
// The skin at an angle round the body, from the back (0) down either side.
function skin(row: number[], a: number) {
  const [x, top, base, half, full] = row, c = cos(a), s = sin(a)
  let y = (top+base)/2+(top-base)/2*c
  let z = half*sign(s)*abs(s)**full
  const flank = abs(s)
  // Raised orbits with a dip between them, a cheek plate over the corner
  // of the jaw and a step down behind the gill cover.
  y -= .015*Math.exp(-(((x-.375)/.05)**2))*max(0,c)**7
  z += sign(s)*flank*(.009*Math.exp(-((x-EYE.x)**2+(y-EYE.y)**2)/.0028)
    +.006*Math.exp(-(((x-.402)/.030)**2)-((y+.052)/.024)**2)
    -.004*smooth(0,.02,gill(y)-x)*(1-smooth(.02,.12,gill(y)-x)))
  z -= sign(s)*flank*.0055*Math.exp(-(((y-.018-.30*(x-.33))/.013)**2))*smooth(.24,.29,x)*(1-smooth(.38,.42,x))
  return [x, y, z]
}
function flank(x: number, y: number) {
  const row = section(x)
  let a = .02, b = PI-.02
  for (let i = 0; i < 20; i++) {
    const m = (a+b)/2
    if (skin(row, m)[1] > y) a = m; else b = m
  }
  return skin(row, a)[2]
}

// 0 skin, 1 pectoral, 2 dorsal spine and its web, 3 soft dorsal, 4 anal,
// 5 tail, 6 pelvic, 7 eye, 8 skin tab.
class Weave {
  position: number[] = []
  normal: number[] = []
  fin: number[] = []
  root: number[] = []
  rim: number[] = []
  index: number[] = []
  add(p: number[], n: number[], fin: number[], root: number[], rim: number[]) {
    this.position.push(...p)
    this.normal.push(...n)
    this.fin.push(...fin)
    this.root.push(...root)
    this.rim.push(...rim)
    return this.position.length/3-1
  }
  // A closed tube of rows and columns. Rows run from the nose backwards.
  tube(rows: number, cols: number, point: (v: number, a: number) => number[], tag: (v: number, a: number) => number[], root: number[] | null) {
    const from = this.position.length/3
    for (let j = 0; j <= rows; j++) for (let i = 0; i < cols; i++) {
      const p = point(j/rows, 2*PI*i/cols)
      const k = this.add(p, [0,0,0], tag(j/rows, 2*PI*i/cols), root ?? p, [0,0,0])
      if (j) {
        const next = k-i+(i+1)%cols
        this.index.push(k-cols,k,next-cols, next-cols,k,next)
      }
    }
    return from
  }
  build() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.position,3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normal,3))
    g.setAttribute('fin', new T.Float32BufferAttribute(this.fin,4))
    g.setAttribute('root', new T.Float32BufferAttribute(this.root,3))
    g.setAttribute('rim', new T.Float32BufferAttribute(this.rim,3))
    g.setIndex(this.index)
    // The widest reach of a flared fan, with room for its tips to bend.
    g.boundingSphere = new T.Sphere(V(-.08,.04,0), 1.02)
    return g
  }
}

type Ray = { at: (s: number) => T.Vector3, reach: (s: number) => number, length: number, i: number }
// A fan of rays joined by skin. Neighbours share an edge while their webs
// meet. Past that each ray carries its own narrow feather to a free tip,
// where most of its rows are needed. `crowd` draws them out there.
function fan(out: Weave, kind: number, rays: Ray[], rows: number, crowd = 0) {
  for (const [n, ray] of rays.entries()) {
    const root = ray.at(0)
    let above = 0
    for (let k = 0; k <= rows; k++) {
      const s = crowd ? 1-(1-k/rows)**crowd : (k/rows)**.92, p = ray.at(s)
      const along = ray.at(min(1,s+.02)).sub(ray.at(max(0,s-.02))).normalize()
      for (const side of [-1,0,1]) {
        const near = rays[n+side], far = rays[n-side], limit = ray.reach(s)
        // The outer rays carry a narrow keel on their free side.
        const d = side ? near ? near.at(s).sub(p).multiplyScalar(.5) : p.clone().sub(far.at(s)).multiplyScalar(.5) :
          p.clone().sub((rays[n-1] ?? rays[n+1]).at(s)).multiplyScalar(rays[n-1] ? .5 : -.5)
        const gap = max(1e-5,d.length()), allowed = side && !near ? limit*.45 : limit
        const free = side ? near ? smooth(.96,1.25,gap/allowed) : 1 : 0
        const across = d.clone().addScaledVector(along,-d.dot(along)).normalize()
        const q = p.clone(), width = min(gap,allowed)
        if (side) q.addScaledVector(d,(1-free)*width/gap).addScaledVector(across,free*width)
        const normal = along.clone().cross(across).multiplyScalar(side < 0 ? -1 : 1).normalize()
        // Each ray is the ridge of a shallow pleat.
        if (side) normal.addScaledVector(across,PLEAT).normalize()
        const at = near && side ? ray.i+(near.i-ray.i)*.5*min(1,width/gap) : ray.i
        const pivot = near && side ? near.at(0).add(root).multiplyScalar(.5).toArray() : root.toArray()
        const id = out.add(q.toArray(), normal.toArray(), [kind,at,s,side], pivot, [side ? width : max(1e-4,min(limit,gap)),free,ray.length])
        if (k && side > -1) out.index.push(above+side,above+side+1,id-1, id-1,above+side+1,id)
      }
      above = out.position.length/3-3
    }
  }
}

function solid(low: boolean) {
  const out = new Weave()
  const rows = low ? 16 : 32, cols = low ? 12 : 22
  out.tube(rows, cols, (v,a) => skin(station(v), a), () => [0,0,0,0], null)
  const nose = out.add([.506,.002,0],[1,0,0],[0,0,0,0],[.506,.002,0],[0,0,0])
  for (let i = 0; i < cols; i++) out.index.push(nose,i,(i+1)%cols)
  // Smooth the skin by itself, then keep the eyes and spines crisp.
  const shade = () => {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(out.position,3))
    g.setIndex(out.index)
    g.computeVertexNormals()
    return Array.from(g.attributes.normal.array)
  }
  for (const side of [-1,1]) {
    // A domed eye in a raised socket, turned a little forward and up.
    const axis = V(.24,.17,side).normalize(), u = V(1,0,0).addScaledVector(axis,-axis.x).normalize(), w = axis.clone().cross(u)
    const c = V(EYE.x,EYE.y,side*(flank(EYE.x,EYE.y)-.021)).addScaledVector(axis,-.004)
    const rings = low ? 4 : 5, around = low ? 10 : 15
    for (let j = 0; j <= rings; j++) for (let i = 0; i < around; i++) {
      const o = 1.62*j/rings, a = 2*PI*i/around
      const n = u.clone().multiplyScalar(sin(o)*cos(a)).addScaledVector(w,sin(o)*sin(a)).addScaledVector(axis,cos(o))
      const p = c.clone().addScaledVector(n,EYE.r)
      const k = out.add(p.toArray(), n.toArray(), [7,i/around,j/rings,side], p.toArray(), [0,0,0])
      if (j) {
        const next = k-i+(i+1)%around
        out.index.push(...(j > 1 ? [k-around,next-around,k] : []), k,next-around,next)
      }
    }
  }
  const smoothed = shade(), skinned = (rows+1)*cols+1
  for (let i = 0; i < 3*skinned; i++) out.normal[i] = smoothed[i]
  for (const ray of dorsal()) {
    const steps = low ? 2 : 4, start = out.position.length/3
    for (let k = 0; k <= steps; k++) for (let j = 0; j < 3; j++) {
      const s = k/steps, a = 2*PI*j/3+PI, r = .0056*(1-s)**.8+.0011
      const p = ray.at(s), n = [cos(a),0,sin(a)], root = ray.at(0).toArray()
      const id = out.add([p.x+r*n[0]*1.25,p.y,p.z+r*n[2]], n, [2,ray.i,s,0], root, [r,0,ray.length])
      if (k) {
        const next = start+3*k+(j+1)%3
        out.index.push(id-3,id,next-3, next-3,id,next)
      }
    }
  }
  return out.build()
}

function curve(root: T.Vector3, direction: T.Vector3, length: number, bend: T.Vector3) {
  return (s: number) => root.clone().addScaledVector(direction,length*s).addScaledVector(bend,length*s*s)
}
// The spines stand almost separate, each a little off to one side.
function dorsal(): Ray[] {
  const height = [.27,.39,.47,.51,.525,.515,.49,.455,.415,.36,.29,.19,.21]
  const lean = [-6,1,8,14,19,24,29,34,39,43,47,50,45]
  const rng = randGen(613)
  return height.map((length,j) => {
    const x = .222-.394*j/(SPINES-1)-.004*sin(j*2.4), a = (lean[j]+2.4*(rng()-.5))*PI/180
    const splay = (j%2 ? -1 : 1)*(.10-.004*j)+.03*(rng()-.5)
    const root = V(x,section(x)[1]-.012,splay*.03)
    const at = curve(root, V(-sin(a),cos(a),splay).normalize(), length, V(-.045-.05*rng(),-.018,.05*(rng()-.5)))
    return { at, length, i: j/(SPINES-1), reach: () => .02 }
  })
}

function webs(low: boolean) {
  const out = new Weave(), rng = randGen(4187)
  const spline = (table: number[][], t: number) => {
    const f = t*(table.length-1), i = min(table.length-2,Math.floor(f)), k = f-i
    const [a,b,c,d] = [table[max(0,i-1)],table[i],table[i+1],table[min(table.length-1,i+2)]]
    return b.map((_,n) => b[n]+.5*k*(c[n]-a[n]+k*(2*a[n]-5*b[n]+4*c[n]-d[n]+k*(3*(b[n]-c[n])+d[n]-a[n]))))
  }
  // Direction of the pectoral rays, from the top of the fan to the bottom.
  const spread = [[-.66,.70,.30],[-.74,.40,.55],[-.68,.02,.74],[-.48,-.44,.76],[-.12,-.86,.50]]
  const lengths = [.60,.70,.745,.76,.755,.735,.70,.655,.60,.535,.465,.39,.315,.245]
  const jitter = Array.from({length:4*RAYS},() => rng()-.5)
  const pectoral = (side: number) => {
    const rays: Ray[] = lengths.map((reach,j) => {
      const t = j/(RAYS-1), x = .148-.012*t, y = .030-.142*t
      const [dx,dy,dz] = spline(spread,t), v = jitter.slice(j*4,j*4+4)
      const root = V(x,y,side*(flank(x,y)-.004))
      const direction = V(dx+.05*v[0],dy+.075*v[1],side*(dz+.06*v[2])).normalize()
      const length = reach*(1+.13*v[3])
      // Every ray has its own set, and a tip that trails.
      return { i: t, length, at: curve(root,direction,length,V(-.12+.07*v[1],-.03-.05*t+.09*v[0],side*(.01-.05*t+.08*v[2]))),
        // Broad skin near the body, then a loose feather that narrows to a
        // soft point. No two are equally wide.
        reach: s => (.070-(.0445+.008*v[1])*smooth(.22,.58,s))*max(0,1-max(0,s-.52)/.48)**.52*(1+.10*sin(6*s+5.3*j)*smooth(.35,.6,s))+.0004 }
    })
    fan(out,1,rays,low ? 6 : 13,1.4)
  }
  const pelvic = (side: number) => {
    const rays: Ray[] = [.24,.315,.345,.335,.295,.235].map((length,j) => {
      const t = j/5, root = V(.150-.046*t,section(.150-.046*t)[2]+.012,side*(.030+.006*t))
      const direction = V(-.42-.46*t,-.84+.36*t,side*(.34-.16*t)).normalize()
      return { i: t, length, at: curve(root,direction,length,V(-.12,.03,side*.03)),
        reach: s => .046*(1-.55*smooth(.74,1,s)) }
    })
    fan(out,6,rays,low ? 4 : 6)
  }
  // Draw the far fan first. Store the first side again at the end, so
  // either order is one contiguous range of the same index buffer.
  const paired = (side: number) => {
    pectoral(side)
    pelvic(side)
  }
  paired(-1)
  const single = out.index.length

  for (const ray of dorsal()) {
    const steps = low ? 4 : 7, rear = V(-1,0,0)
    let above = 0
    for (let k = 0; k <= steps; k++) {
      const s = .02+.95*k/steps, p = ray.at(s), along = ray.at(s+.02).sub(ray.at(s-.02)).normalize()
      const back = rear.clone().addScaledVector(along,-rear.dot(along)).normalize()
      const width = (.036-.017*smooth(0,.30,s))*(1-.45*s)*(1-smooth(.86,1,s))+.0006
      const n = along.clone().cross(back).normalize(), root = ray.at(0).toArray()
      for (const r of [0,1]) out.add(p.clone().addScaledVector(back,r*width).toArray(), n.toArray(), [2,ray.i,s,r], root, [width,1,ray.length])
      const id = out.position.length/3-2
      if (k) out.index.push(above,above+1,id, id,above+1,id+1)
      above = id
    }
  }
  const upright = (kind: number, count: number, ray: (t: number) => [number,number,number,number], limit: number) => {
    const rays: Ray[] = Array.from({length:count},(_,j) => {
      const t = j/(count-1), [x,y,angle,length] = ray(t), a = angle*PI/180
      return { i: t, length, at: curve(V(x,y,0),V(cos(a),sin(a),0),length,V(-.04,kind === 5 ? 0 : .02*sign(sin(a)),.05*sin(3*t+kind))),
        reach: s => limit*(1-.5*smooth(.86,1,s)) }
    })
    fan(out,kind,rays,low ? 3 : 5)
  }
  const top = [.205,.238,.256,.262,.258,.246,.226,.200,.170,.136,.100]
  const under = [.085,.140,.185,.250,.272,.274,.258,.232,.196,.150]
  const pick = (table: number[],t: number) => spline(table.map(x => [x]),t)[0]
  upright(3,11,t => {
    const x = -.188-.172*t
    return [x,section(x)[1]-.006,118+42*t,pick(top,t)]
  },.05)
  upright(4,10,t => {
    const x = -.150-.184*t
    return [x,section(x)[2]+.006,-114-46*t,pick(under,t)]
  },.05)
  upright(5,13,t => [-.500-.008*sin(PI*t),.052-.104*t,180-31*(1-2*t),.258+.060*sin(PI*t)**.7],.05)

  // Leafy tentacles over the eyes and small tabs round the mouth.
  const tab = (x: number, y: number, z: number, direction: number[], length: number, width: number, i: number) => {
    for (const side of [-1,1]) {
      const at = curve(V(x,y,side*z),V(direction[0],direction[1],side*direction[2]).normalize(),length,V(-.18,-.05,side*.06))
      let above = 0
      const steps = low ? 2 : 4, root = at(0).toArray()
      for (let k = 0; k <= steps; k++) {
        const s = k/steps, p = at(s), along = at(s+.02).sub(at(s-.02)).normalize()
        const across = along.clone().cross(V(.5,.2,side)).normalize(), n = across.clone().cross(along)
        const w = width*(.42+.9*sin(PI*min(1,s*.86+.10))**1.2)*(1-s**6*.9)
        for (const r of [-1,1]) out.add(p.clone().addScaledVector(across,r*w).toArray(),n.toArray(),[8,i,s,r],root,[w,1,length])
        const id = out.position.length/3-2
        if (k) out.index.push(above,above+1,id, id,above+1,id+1)
        above = id
      }
    }
  }
  tab(.392,.108,.074,[-.10,.94,.30],.135,.0105,0)
  tab(.486,.030,.022,[.62,.62,.34],.036,.0060,.2)
  tab(.440,-.066,.046,[.20,-.92,.34],.044,.0085,.4)
  tab(.392,-.090,.058,[-.12,-.92,.42],.052,.0095,.6)
  tab(.322,-.086,.090,[-.44,-.70,.56],.044,.0080,.8)

  const middle = out.index.length
  paired(1)
  const whole = out.index.length
  for (let i = single; i < middle; i++) out.index.push(out.index[i])
  for (let i = 0; i < single; i++) out.index.push(out.index[i])
  const g = out.build()
  // left, middle, right, middle, left. Each half is a full set.
  g.userData = { count: whole, right: middle }
  return g
}

// The bars as signed distances. One row runs along the body, the other
// turns round the eye. A pair of lookups draws a sharp edge at any range.
function barcode() {
  const n = 512, data = new Uint8Array(n*8), rng = randGen(929)
  const body: number[][] = [], face: number[][] = []
  // Broad bars with one or two thin ones between them, closing up towards
  // the tail. No two are quite the same width.
  body.push([.153,.0085,0,.4])
  let x = .138
  for (let i = 0; x > -.56; i++) {
    const wide = '1001010011010010100101'[i%22] === '1', shrink = .62+.56*smooth(-.5,.12,x)
    const half = (wide ? .0265*(.66+.70*rng()) : .0050*(.60+.90*rng()))*shrink, space = .0100*shrink*(.62+.85*rng())
    body.push([x-half,half,+wide,rng()])
    x -= 2*half+space
  }
  // Broad streaks from the eye, each pair with a finer one between them.
  for (const [degrees,half,wide] of [[14,6,1],[29,1.8,0],[44,7.5,1],[60,1.9,0],[76,8,1],[92,2,0],[108,9,1],[124,2,0],
    [139,9,1],[154,1.8,0],[168,7.5,1],[183,1.9,0],[198,8,1],[213,1.7,0],[232,11.5,1],[250,1.8,0],[265,8,1],[280,1.7,0],
    [294,8,1],[309,1.7,0],[323,7,1],[340,3.4,0],[354,2.2,0]])
    face.push([degrees/360,half/360,wide,rng()])
  for (const [row,list] of [body,face].entries()) for (let i = 0; i < n; i++) {
    const u = row ? (i+.5)/n : -.60+.84*(i+.5)/n
    let best = -1, bar = list[0]
    for (const b of list) {
      let away = abs(u-b[0])
      if (row) away = min(away,1-away)
      if (b[1]-away > best) [best,bar] = [b[1]-away,b]
    }
    data.set([255*T.MathUtils.clamp(best/.064+.5,0,1),255*bar[2],255*bar[3],255],4*(row*n+i))
  }
  const texture = new T.DataTexture(data,n,2)
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.wrapS = T.RepeatWrapping
  texture.needsUpdate = true
  return texture
}

const vertexShader = `
attribute vec4 fin;
attribute vec3 root,rim;
uniform float beat,power,turn,flare,scull;
varying vec3 P,N,L,R;
varying vec4 F;
vec3 spin(vec3 p,vec3 k,float a){
  float c=cos(a),s=sin(a);
  return p*c+cross(k,p)*s+k*dot(k,p)*(1.-c);
}
float lot(float n){return fract(sin(n*12.9898+4.1)*4375.85);}
void main(){
  L=position;F=fin;R=rim;
  vec3 p=position,n=normal,arm=p-root;
  float kind=fin.x,i=fin.y,s=fin.z,side=root.z<0.?-1.:1.,fold=.65-flare;
  if(kind==1.){
    // The fans scull in turn. Each ray follows its root, the tips last,
    // and closes towards the middle of the fan when the fish swims off.
    // Every ray has a beat of its own. The skin between two rays takes a
    // share of each, or its edges would part from the ray that carries it.
    float n0=floor(i*${(RAYS-1).toFixed(1)}),own=mix(lot(n0),lot(n0+1.),i*${(RAYS-1).toFixed(1)}-n0);
    float wave=scull-(1.7+.7*own)*s-1.5*i+.7*side+.5*own;
    float sweep=-.95*fold*(.55+.45*s)+(.035+.09*s+(.09+.10*own)*s*s)*sin(wave)+.06*s*s*sin(2.*wave+1.+4.*own);
    float shut=1.55*fold*(.45-i)+(.035+.05*own)*s*cos(wave+2.*i+3.*own);
    vec3 plane=vec3(.77,0.,.64*side);
    // The free ends trail like ribbons. A ripple runs out along each one,
    // and its thin edges cup against the stroke.
    float loose=smoothstep(.34,.95,s),run=1.9*scull-6.2*s+11.*own;
    vec3 ahead=normalize(arm+vec3(1e-5));
    // Without the tilt of the pleat, or a ripple would spread the tips.
    vec3 level=normalize(n+${PLEAT.toFixed(2)}*fin.w*cross(ahead,n));
    arm+=level*loose*(rim.z*.024*sin(run)+abs(fin.w)*rim.x*.30*sin(wave-.8));
    n=normalize(n+ahead*loose*.12*cos(run)+cross(ahead,n)*fin.w*loose*.20*sin(wave-.8));
    arm=spin(spin(arm,plane,side*shut),vec3(0.,1.,0.),side*sweep);
    n=spin(spin(n,plane,side*shut),vec3(0.,1.,0.),side*sweep);
  }else if(kind==2.){
    // Stiff spines, raised together. Their tips follow a beat later.
    float back=.42*fold+(.012+.030*s)*sin(.71*scull+4.*i-1.4*s);
    float sway=(.012+.055*s*s)*sin(.53*scull+6.3*i-1.7*s)-.9*turn*s*.10;
    arm=spin(spin(arm,vec3(0.,0.,1.),back),vec3(1.,0.,0.),sway);
    n=spin(spin(n,vec3(0.,0.,1.),back),vec3(1.,0.,0.),sway);
  }else if(kind==3.||kind==4.){
    float wave=1.7*scull-2.6*s-5.2*i+kind;
    arm.z+=rim.z*s*(.055+.10*s)*sin(wave);
    n.x+=.32*s*cos(wave)*n.z;
    arm=spin(arm,vec3(0.,0.,1.),(kind==3.?1.:-1.)*.22*fold);
  }else if(kind==5.){
    float wave=1.3*scull-1.9*s;
    arm.z+=rim.z*s*s*(.09*sin(wave)+.05*sin(wave+7.*(i-.5)));
    n.x+=.25*s*cos(wave)*n.z;
    arm.y*=1.-.30*fold*s;
  }else if(kind==6.){
    float open=-side*(-.55*fold+.075*sin(scull*.9+side-1.6*s)*(.4+s));
    arm=spin(arm,vec3(1.,0.,0.),open);
    n=spin(n,vec3(1.,0.,0.),open);
  }else if(kind==8.){
    float sway=.20*s*sin(1.4*scull+9.*i+side-1.5*s);
    arm=spin(spin(arm,vec3(1.,0.,0.),sway),vec3(0.,0.,1.),.8*sway);
  }
  if(kind>.5&&kind!=7.)p=root+arm;
  // A slow wave down the rear half of the body. Every fin rides on the
  // section that carries it.
  float x=kind<.5||kind==7.||kind==5.?p.x:root.x;
  float q=max(0.,.16-x)/.66,phase=beat+3.3*x;
  float slope=power*(-3.03*q*sin(phase)+3.3*q*q*cos(phase))-turn*1.7*q;
  p.z+=power*q*q*sin(phase)+turn*.56*q*q+slope*(p.x-x);
  n.x-=slope*n.z;
  P=(modelMatrix*vec4(p,1.)).xyz;
  N=normalize(mat3(modelMatrix)*n);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const shared = common + `
varying vec3 P,N,L,R;
varying vec4 F;
uniform sampler2D bars;
// Distance inside a bar in body lengths, then whether it is a broad one.
vec3 barAt(float u){vec4 b=texture2D(bars,vec2((u+.60)/.84,.25));return vec3((b.r-.5)*.064,b.gb);}
vec3 streakAt(float a){vec4 b=texture2D(bars,vec2(a,.75));return vec3((b.r-.5)*.064,b.gb);}
const vec3 maroon=vec3(.262,.082,.058), rust=vec3(.492,.188,.118), ivory=vec3(.880,.805,.715);
`+reefSkin

const bodyShader = shared + `
void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  if(dot(n,v)<0.)n=normalize(n-v*(dot(n,v)-.02));
  vec2 q=L.xy;
  float side=L.z<0.?-1.:1.;
  float px=max(length(dFdx(q)),length(dFdy(q)))+1e-5;
  float legible=1.-smoothstep(.0022,.0060,px);
  float wob=noise(q*vec2(10.,8.)+side*3.7)-.5,fine=noise(q*37.+side*9.)-.5;
  // No two flanks are alike, but the bars meet over the back and the chin.
  float apart=smoothstep(.004,.050,abs(L.z));
  if(apart<1.){
    wob=mix(noise(q*vec2(10.,8.)+23.)-.5,wob,apart);
    fine=mix(noise(q*37.+41.)-.5,fine,apart);
  }
  float grain=legible>0.?mix(.5,noise(q*vec2(190.,230.)+L.z*60.),legible)-.5:0.;
  vec3 skin;
  float cavity=1.,gloss=.10,shine=22.;
  if(F.x<.5){
    float edge=q.x-(.160+3.4*(q.y+.012)*(q.y+.012));
    vec2 e=q-vec2(${EYE.x.toFixed(3)},${EYE.y.toFixed(3)});
    float r=length(e);
    // Bars cross the flanks behind the gill cover. In front of it they
    // spread from the eye.
    vec3 b;
    float d;
    if(edge<0.){
      float hug=exp(edge/.085);
      float u=q.x+(1.-hug)*(.12*q.y+.55*q.y*q.y)-hug*(q.x-edge-.160)+(.040*wob+.011*fine+.016*(noise(vec2(q.x*31.,q.y*6.+side*5.))-.5))*(1.-.6*hug);
      b=barAt(u);
      d=b.x+.0035*fine-.0045*(1.-smoothstep(-.17,-.05,q.y));
      d-=(1.-b.y)*.0070*smoothstep(.42,.72,noise(vec2(u*24.,q.y*7.+side)));
    }else{
      float a=atan(e.y,e.x)/6.2831853+(.026*wob+.008*fine)*smoothstep(.04,.12,r)-.16*max(0.,r-.09)*sign(e.y+.02);
      b=streakAt(a);
      d=b.x*6.2831853*r+.0026*fine-.10*(r-.06)*(1.-b.y)*.12;
      d-=(1.-b.y)*.0034*smoothstep(.52,.80,noise(q*21.));
    }
    float soft=.0021+.75*px;
    float dark=smoothstep(-soft,soft,d+.0016*grain);
    float heart=b.y*smoothstep(.0045,.0160,d+.004*fine);
    vec3 band=mix(maroon,rust,heart*(.55+.5*b.z))*(1.+.55*wob+.34*grain);
    band=mix(band,rust*1.15,.30*smoothstep(.55,.80,noise(q*vec2(58.,44.)+side)));
    vec3 pale=mix(ivory,vec3(.86,.66,.55),.26*smoothstep(-.02,.16,q.y)+.22*(noise(q*17.)-.3));
    pale=mix(pale,rust*1.5,.22*smoothstep(.62,.86,noise(q*vec2(83.,71.)+4.*side))*legible);
    pale*=1.+.14*grain;
    skin=mix(pale,band,dark);
    // Short saddles cross the nape between the eyes and the first spine.
    float saddle=q.x-.25*(q.y-.13)+.012*wob;
    float across=max(.0135-abs(saddle-.222),max(.0100-abs(saddle-.291),.0032-abs(saddle-.257)));
    skin=mix(skin,band,smoothstep(-soft,soft,across)*smoothstep(.088,.122,q.y+.03*wob)*step(0.,edge));
    // The throat and belly are paler, with finer lines.
    float under=1.-smoothstep(-.165,-.105,q.y+.02*wob);
    skin=mix(skin,ivory*(.96+.10*grain),.34*under);
    // A row of white dots along the lateral line.
    if(edge<0.){
      float line=q.y-.082+.13*(.16-q.x),cell=(q.x+.5)/.043;
      float dot_=length(vec2((fract(cell)-.5)*.043,line-.006*(hash(vec2(floor(cell),3.))-.5)));
      skin=mix(skin,ivory,.82*(1.-smoothstep(.0030-px*.5,.0052+px,dot_))*step(q.x,.13)*legible);
    }
    // Free edge of the gill cover, with a pale rim and a shadow behind it.
    float cover=1.-smoothstep(.070,.125,abs(q.y+.012));
    skin=mix(skin,ivory,.34*cover*exp(-pow((edge-.0040)/.0030,2.)));
    cavity*=1.-.42*cover*smoothstep(-.026,-.001,edge)*(1.-smoothstep(-.001,.0012+px,edge));
    n=normalize(n+vec3(-.45,0.,0.)*cover*exp(-pow((edge-.002)/.005,2.)));
    // Large oblique jaws. The upper one ends in a broad plate that
    // overlaps the corner and slides forward when the mouth opens.
    vec2 m=q-vec2(.498,.004);
    vec2 jaw=vec2(-.858,-.514);
    float reach=clamp(dot(m,jaw)/.112,0.,1.);
    float under_=dot(m,vec2(-.514,.858));
    float plate=length(m-jaw*.112*reach-vec2(-.514,.858)*(.0065+.0065*reach))-(.0060+.0105*reach);
    float bite=smoothstep(.399,.411,q.x);
    // The lips stand a little open in front and close towards the corner.
    float slit=mix(.0011,.0002,smoothstep(.0,.85,reach));
    float line=1.-smoothstep(slit,slit+.0022+px,abs(under_+.0020));
    float inside=1.-smoothstep(-.001,.0015+px,plate);
    vec3 lips=mix(ivory*vec3(.96,.92,.90),band,.80*smoothstep(-.10,.10,abs(fract(reach*3.2+.10)-.5)-.23));
    skin=mix(skin,lips,.86*inside);
    skin=mix(skin,lips,.80*bite*exp(-pow((under_+.0095)/.0052,2.)));
    cavity*=1.-mix(.86,.58,reach)*line*smoothstep(.392,.402,q.x);
    // A full upper lip shades the lower one, whose edge catches the light.
    float over=under_+.0020;
    cavity*=1.-.30*bite*exp(-pow((over+.0050)/.0042,2.));
    n=normalize(n+vec3(0.,bite*(.62*exp(-pow((over+.0110)/.0052,2.))-.55*exp(-pow((over-.0045)/.0040,2.))),0.));
    cavity*=1.-.46*exp(-pow((plate-.0020)/.0026,2.))*step(0.,under_+.004);
    n=normalize(n+vec3(0.,.34*inside*smoothstep(-.008,.0,plate),0.));
    // Ridge below the eye with its small spines, and the socket itself.
    float ridge=q.y-.012-.34*(q.x-.33);
    float stay=smoothstep(.22,.27,q.x)*(1.-smoothstep(.39,.43,q.x));
    cavity*=1.-.44*stay*exp(-pow((ridge+.0085)/.0060,2.));
    skin=mix(skin,ivory,.30*stay*exp(-pow((ridge-.001)/.0030,2.)));
    n=normalize(n+vec3(0.,.55,0.)*stay*exp(-pow((ridge-.001)/.0050,2.))-vec3(0.,.50,0.)*stay*exp(-pow((ridge+.0105)/.0055,2.)));
    float brow=length((e-vec2(0.,.004))*vec2(.86,1.))-.047;
    cavity*=1.-.34*exp(-pow((brow-.0035)/.0040,2.))*smoothstep(-.01,.03,-e.y+.02);
    cavity*=.52+.48*smoothstep(.034,.055,r);
    skin=mix(skin,maroon*1.1,.6*(1.-smoothstep(.039,.047,r)));
    cavity*=1.-.7*(1.-smoothstep(.0020,.0050,length(q-vec2(.463,.036))));
    // Small smooth scales catch the light when seen up close.
    float scale=legible*(noise(vec2(q.x*150.+q.y*40.,q.y*170.))-.5);
    n=normalize(n+vec3(.20*scale,.16*grain,0.));
  }else if(F.x>6.5){
    // The bars run on through the iris around a wide dark pupil.
    vec2 e=q-vec2(${EYE.x.toFixed(3)},${EYE.y.toFixed(3)});
    float r=F.z,a=atan(e.y,e.x)/6.2831853;
    vec3 b=streakAt(a);
    float dark=smoothstep(-.004,.004,b.x);
    skin=mix(vec3(.800,.640,.430),vec3(.330,.150,.085),.86*dark);
    skin*=.80+.45*noise(vec2(a*70.,r*7.));
    skin=mix(skin,vec3(.93,.74,.44),.75*exp(-pow((r-.42)/.045,2.)));
    skin=mix(vec3(.012,.016,.022),skin,smoothstep(.355,.395,r));
    skin*=1.-.62*smoothstep(.70,.96,r);
    cavity=.72+.28*smoothstep(-.03,.02,-e.y);
    gloss=.85;shine=90.;
  }else{
    float bands=F.z*R.z/.066+.23*sin(F.y*71.);
    float dark=smoothstep(-.07,.07,abs(fract(bands)-.5)-.20);
    skin=mix(ivory,mix(maroon,rust,.35),dark);
    skin=mix(skin,maroon,.5*(1.-smoothstep(.0,.10,F.z)));
    gloss=.05;
  }
  // Round the form off towards its outline, and shade the belly.
  if(F.x<6.5)cavity*=(.70+.30*smoothstep(0.,.62,dot(n,v)))*(.80+.20*smoothstep(-.75,.25,n.y));
  vec3 c=daylit(skin,n,0.,cavity);
  vec3 mirror=reflect(-v,n);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.5);
  c+=vec3(.56,.72,.74)*cavity*(gloss*pow(max(0.,dot(mirror,normalize(vec3(-.47,1.,-.26)))),shine)+.075*rim*(.4+.6*max(0.,n.y)));
  if(F.x>6.5)c+=vec3(.40,.60,.68)*.30*smoothstep(.25,.95,mirror.y);
  gl_FragColor=vec4(caught(c,vec3(.42,.42,.44)),1.);
}`

const webShader = shared + `
void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  if(dot(n,v)<0.)n=-n;
  float kind=F.x,s=F.z,r=F.w,across=abs(r)*R.x,along=s*R.z,free=R.y;
  float px=fwidth(across)+1e-5;
  float grain=noise(vec2(along*48.,F.y*170.+r*7.))-.5;
  float bone=mix(.0036,.0012,s);
  vec3 skin;
  float a,web=1.,glass=0.;
  if(kind<1.5){
    // Dark bands cross every ray. On the skin beside it they round off into
    // blotches, further apart and paler towards the free tips. Between them
    // the skin is clear.
    float id=floor(F.y*${(RAYS-1).toFixed(1)}+.5),shift=hash(vec2(id,4.)),weave=F.y*${(RAYS-1).toFixed(1)};
    float loose=smoothstep(.12,.55,s),drift=noise(vec2(along*21.,weave*1.9+7.))-.5;
    float bands=along/.074+.70*(shift-.5)*loose+.46*drift+.10*(noise(vec2(along*70.,weave*4.))-.5);
    float n0=floor(bands),size=hash(vec2(id,n0+9.)),off=abs(fract(bands)-.5);
    // Half the length of this blotch, less towards the edge of the web.
    float side_=r+.42*(hash(vec2(id,n0+2.))-.5)*loose;
    float spread=(.282+.12*(size-.5)-.06*s)*sqrt(max(0.,1.-.72*loose*side_*side_*side_*side_))+.10*(noise(vec2(along*64.,F.y*110.+r*2.6))-.5);
    float soft=.055+.9*fwidth(bands);
    float dark=smoothstep(-soft,soft,spread-off)*(1.-.75*step(.88,size)*loose)*(1.-.85*smoothstep(.90,.97,s));
    // Small dots in the clear windows close to the body.
    vec2 dot_=vec2(fract(bands+.5)-.5,(abs(r)-.62)*2.2);
    dark=max(dark,.75*(1.-smoothstep(.10,.17+.5*fwidth(bands),length(dot_)))*smoothstep(.16,.24,s)*(1.-smoothstep(.42,.58,s)));
    float ray=1.-smoothstep(bone-.5*px,bone+.75*px+.0006,across);
    float base=1.-smoothstep(.02,.17,s);
    vec3 clear=mix(vec3(.78,.56,.44),vec3(.82,.76,.68),smoothstep(.10,.60,s));
    // Pigment is densest at the heart of a blotch and rusty at its rim.
    vec3 ink=mix(rust*1.12,mix(maroon,rust,.18+.25*s),smoothstep(.0,.13,spread-off));
    skin=mix(clear,ink,dark);
    skin=mix(skin,mix(ivory,rust*.82,dark),.80*ray);
    skin=mix(skin,maroon*1.25,.62*base);
    skin*=1.+.16*grain;
    a=mix(.20-.05*s,.80-.14*s,dark);
    a=mix(a,.94,ray*.86);
    a=mix(a,.96,base);
    // A thin pale hem runs along each separate feather.
    float hem=smoothstep(.74,.95,abs(r))*free;
    skin=mix(skin,ivory,.50*hem);
    a=mix(a,.36,.55*hem*(1.-dark));
    web=(1.-.6*ray)*(1.-base);
    glass=(1.-base)*(1.-.55*dark);
  }else if(kind<2.5){
    float bands=along/.066+.23*sin(F.y*71.)-.20*r;
    float dark=smoothstep(-.09,.09,abs(fract(bands)-.5)-.20);
    skin=mix(mix(ivory,vec3(.86,.58,.45),.45),mix(maroon,rust,.5),dark);
    skin=mix(skin,ivory,.55*smoothstep(.62,.95,r));
    skin*=1.+.30*grain;
    a=mix(.60,.86,dark)*(1.-.30*smoothstep(.8,1.,r));
    a=mix(a,.95,1.-smoothstep(.02,.14,s));
    web=.8;
  }else if(kind<5.5){
    // Clear soft fins with rows of small dark spots along their rays.
    float count=kind<3.5?10.:kind<4.5?9.:12.;
    float id=floor(F.y*count+.5);
    float ray=1.-smoothstep(bone*.8-.5*px,bone*.8+.8*px+.0005,across);
    float rows=along/.036+.5*mod(id,2.)+.25*hash(vec2(id,kind));
    vec2 at=vec2((fract(rows)-.5)*.036,across);
    float size=(.0052+.0044*hash(vec2(id,floor(rows))))*(1.-.35*s);
    float spot=(1.-smoothstep(size-.0018-px,size+.0012+px,length(at*vec2(.80,1.))))*smoothstep(.10,.24,s);
    float base=1.-smoothstep(.0,.20,s);
    skin=mix(vec3(.90,.80,.66),vec3(.96,.90,.80),s);
    skin=mix(skin,vec3(.80,.62,.46),.55*ray);
    skin=mix(skin,maroon*1.1,spot*.92);
    skin=mix(skin,mix(maroon,ivory,.45),.75*base);
    float spine=kind>3.5&&kind<4.5&&id<2.5?1.:0.;
    skin=mix(skin,mix(ivory,rust,smoothstep(-.08,.08,abs(fract(along/.05)-.5)-.22)),spine*ray);
    a=.13+.30*ray;
    a=mix(a,.88,spot);
    a=mix(a,.96,base*base);
    a=mix(a,.95,spine*ray);
    a*=1.-.5*smoothstep(.94,1.,s);
    web=1.-.6*spot;
    glass=.8*(1.-base)*(1.-spot);
  }else if(kind<6.5){
    // Broad dark pelvics with scattered white spots.
    float id=floor(F.y*5.+.5);
    vec2 cell=vec2(along/.047+.37*id,F.y*7.);
    vec2 f=fract(cell)-.5-.34*(vec2(hash(floor(cell)),hash(floor(cell)+7.))-.5);
    float spot=(1.-smoothstep(.16,.27+px*20.,length(f*vec2(1.25,.80))))*step(.24,hash(floor(cell)+3.));
    float ray=1.-smoothstep(bone,bone+px+.0006,across);
    skin=mix(maroon*.85,rust*.9,.55*s+.35*grain);
    skin=mix(skin,rust*1.2,.45*ray);
    skin=mix(skin,ivory,.90*spot*smoothstep(.08,.2,s));
    a=mix(.90,.70,s)*(1.-.35*smoothstep(.92,1.,s));
    web=.5;
  }else{
    float bands=s*4.+F.y*3.;
    float dark=smoothstep(-.10,.10,abs(fract(bands)-.5)-.22);
    skin=mix(mix(ivory,rust,.42),mix(maroon,rust,.55),dark*(F.y<.1?.95:.62))*(1.+.3*grain);
    skin=mix(skin,ivory,.45*smoothstep(.55,.95,abs(r))*(1.-dark));
    a=.94;
    web=.4;
  }
  vec3 c=daylit(skin,n,web,1.);
  float graze=1.-clamp(dot(n,v),0.,1.),rim=graze*graze*graze;
  c+=vec3(.52,.70,.74)*.05*rim;
  // Clear skin shows by the light that slides along it: a sheen under the
  // sun and a brighter edge where it is seen on the slant.
  float sheen=glass*(.15*pow(max(0.,dot(reflect(-v,n),normalize(vec3(-.47,1.,-.26)))),10.)*(.35+caustic(P))+.05*rim);
  c+=vec3(.74,.90,.92)*sheen;
  a+=(1.-a)*min(.6,1.1*sheen+.12*glass*graze*graze);
  gl_FragColor=vec4(caught(c,vec3(.42,.42,.44)),clamp(a,0.,1.));
}`

const shaped = new Map<boolean, T.BufferGeometry[]>()
const shapes = (low: boolean) => {
  let source = shaped.get(low)
  if (!source) shaped.set(low, source = [solid(low),webs(low)])
  return source.map(g => Object.assign(g.clone(),{userData:g.userData}))
}

// Call the result once for each fish. They share one body, one set of fins
// and one table of bars. The scene owns and releases these copies.
export function lionfishes(w) {
  // Past a few metres the coarse shape is all a lens can resolve.
  const levels = (w.low ? [true] : [false,true]).map(shapes), bars = { value: barcode() }
  return (body: T.Group) => {
    const own = { beat:{value:0}, power:{value:0}, turn:{value:0}, flare:{value:.65}, scull:{value:0} }
    const uniforms = { ...w.sea.u, bars, ...own }
    const skin = new T.ShaderMaterial({ uniforms, defines:glare(w), vertexShader, fragmentShader:bodyShader, side:T.DoubleSide })
    const web = new T.ShaderMaterial({
      uniforms, defines:glare(w), vertexShader, fragmentShader:webShader, side:T.DoubleSide, transparent:true, depthWrite:false })
    const range = new T.LOD(), eye = V()
    body.add(range)
    for (const [n,[trunkShape,finShape]] of levels.entries()) {
      const level = group(range)
      range.addLevel(level, 4.5*n, .08)
      mesh(level, trunkShape, skin)
      const fins = mesh(level, finShape, web), { count, right } = finShape.userData
      // Blend the far fan before the near one.
      fins.onBeforeRender = (_renderer,_scene,camera) => {
        const near = body.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld)).z > 0
        finShape.setDrawRange(near ? 0 : right, count)
      }
    }
    return own
  }
}
