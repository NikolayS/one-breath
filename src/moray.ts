// The two morays a diver is most likely to meet on a Red Sea reef.
// Gymnothorax javanicus, the giant moray: black specks on the head that
// grade into leopard spots, and a dark patch round the gill opening.
// https://www.fishbase.se/summary/Gymnothorax-javanicus.html
// Gymnothorax griseus, the geometric moray: a pale marbled body and
// lines of black dots across a brown face.
// https://www.fishbase.se/summary/Gymnothorax-griseus.html
import * as T from 'three'
import { common, mesh, randGen, V } from './ocean.ts'
import { glare, reefSkin } from './reef-skin.ts'

const { sin, cos, PI, min, max, sqrt, abs, exp } = Math
const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b)
const mix = T.MathUtils.lerp
export type Species = 'giant' | 'geometric' | 'green'

// Metres back from the snout, then the back, the throat and half the width
// of a giant moray some 1.8 m long. The forehead dips behind the eyes, then
// heavy jaw muscles raise the nape.
const profile = [
  [ .000,.0100,-.0094,.0082],[ .005,.0212,-.0184,.0184],[ .016,.0328,-.0274,.0262],[ .034,.0432,-.0346,.0314],
  [ .056,.0506,-.0402,.0352],[ .082,.0618,-.0452,.0402],[ .112,.0796,-.0516,.0466],[ .146,.0938,-.0598,.0520],
  [ .186,.0988,-.0680,.0538],[ .230,.0952,-.0716,.0518],[ .300,.0880,-.0712,.0484],[ .420,.0820,-.0695,.0455],
  [ .620,.0785,-.0675,.0440],[ .860,.0740,-.0645,.0425],[1.100,.0690,-.0610,.0400],
]
const LENGTH = 1.1, CORNER = .106, HINGE = .114, HALF = .215
const EYE = { x: .047, y: .0305, r: .0098 }
const GILL = { x: .238, y: -.012 }
// Closed lips: a long shallow line that drops towards the corner.
const lips = (x: number) => -.0012-.105*x-.030*sin(PI*min(1,x/CORNER))*.12

function rung(x: number, species: Species) {
  let i = profile.findIndex(p => p[0] >= x)
  i = max(1,min(profile.length-1,i < 0 ? profile.length-1 : i))
  const a = profile[max(0,i-2)], b = profile[i-1], c = profile[i], d = profile[min(profile.length-1,i+1)]
  const k = T.MathUtils.clamp((x-b[0])/(c[0]-b[0]),0,1), span = c[0]-b[0]
  const [top,base,half] = [1,2,3].map(n => {
    const m0 = i > 1 ? (c[n]-a[n])/(c[0]-a[0])*span : (c[n]-b[n]), m1 = d === c ? c[n]-b[n] : (d[n]-b[n])/(d[0]-b[0])*span
    return b[n]*(2*k**3-3*k*k+1)+m0*(k**3-2*k*k+k)+c[n]*(3*k*k-2*k**3)+m1*(k**3-k*k)
  })
  // The smaller species has flat sides and a longer, slimmer head.
  const slim = species === 'geometric' ? smooth(.04,.17,x) : 0
  return { top: top*(1-.12*slim), base: base*(1-.05*slim), half: half*(1-.20*slim) }
}
const shape = (x: number, a: number, species: Species, { top, base, half } = rung(x,species)) => {
  const mid = (top+base)/2, h = (top-base)/2
  const c = cos(a), s = sin(a)
  // The jaw muscles swell on either side of a furrow down the nape, and
  // again behind the corner of the mouth. The snout stays blunt.
  const cheek = 1+.13*exp(-(((x-.158)/.050)**2)-((c-.50)/.36)**2)+.075*exp(-(((x-.142)/.030)**2)-((c+.30)/.28)**2)
  const furrow = c > 0 ? .0062*exp(-((s/.30)**2))*smooth(.075,.125,x)*(1-smooth(.22,.33,x)) : 0
  const y = mid+h*c-furrow
  // A ridge of bone over each eye.
  const brow = .0030*exp(-(((x-.050)/.017)**2)-((y-.0415)/.0085)**2)
  return [x, y, Math.sign(s)*(half*abs(s)**.88*cheek+brow*abs(s))]
}
// Angle round the body at which the skin meets the lips.
function parting(x: number, species: Species) {
  const { top, base } = rung(x,species), mid = (top+base)/2, h = (top-base)/2
  const y = mix(lips(min(x,.16)),mid,smooth(.13,.26,x))
  return Math.acos(T.MathUtils.clamp((y-mid)/h,-.98,.98))
}

function geometry(species: Species, low: boolean) {
  const position: number[] = [], part: number[] = [], index: number[] = []
  const put = (p: number[], kind: number, jaw: number, arc = 0, extra = 0) => {
    position.push(...p)
    part.push(kind,jaw,arc,extra)
    return position.length/3-1
  }
  // Skin. Upper and lower halves share the lip line, so the mouth can part.
  const head = low ? 11 : 20, trunk = low ? 8 : 15, over = low ? 10 : 18, under = low ? 6 : 12
  const stations = [...Array.from({length:head+1},(_,j) => .26*(j/head)**1.35),
    ...Array.from({length:trunk},(_,j) => .26+(LENGTH-.26)*(j+1)/trunk)]
  const ring = over+under+2
  const drop = (x: number, y: number, lower: boolean) => !lower ? 0 :
    x < CORNER-.012 ? 1 : (1-smooth(CORNER-.012,.165,x))*(x < CORNER ? 1 : smooth(0,.030,lips(min(x,.16))-y))
  for (const [j,x] of stations.entries()) {
    const edge = parting(x,species), row = rung(x,species), angles = [
      ...Array.from({length:over+1},(_,k) => edge*(1-2*k/over)),
      ...Array.from({length:under+1},(_,k) => -edge-(2*PI-2*edge)*k/under)]
    const points = angles.map(a => shape(x,a,species,row))
    // Girth measured down each flank from the back, for the markings.
    const length = (a: number) => {
      let sum = 0, was = shape(x,0,species,row)
      for (let i = 1; i <= 12; i++) {
        const p = shape(x,a*i/12,species,row)
        sum += Math.hypot(p[1]-was[1],p[2]-was[2])
        was = p
      }
      return sum
    }
    for (const [k,p] of points.entries()) {
      const lower = k > over, a = angles[k]
      const wrapped = a < -PI ? a+2*PI : a
      const id = put(p,0,drop(x,p[1],lower),Math.sign(wrapped || 1)*length(abs(wrapped)))
      if (j && k !== over && k !== ring-1) index.push(id-ring,id,id-ring+1, id-ring+1,id,id+1)
    }
  }
  // Close the tip of the snout and of the chin.
  for (const [first,count,jaw] of [[0,over,0],[over+1,under,1]]) {
    const tip = put([-.0022,jaw ? -.004 : .001,0],0,jaw)
    for (let k = 0; k < count; k++) index.push(tip,first+k,first+k+1)
  }

  // Palate and floor of the mouth, closing in a dark throat.
  const rows = low ? 6 : 10, cols = low ? 4 : 8, end = .152
  for (const lower of [false,true]) for (let j = 0; j <= rows; j++) {
    const x = end*(j/rows)**.9, t = max(0,(x-CORNER)/(end-CORNER)), shrink = sqrt(max(0,1-t*t))
    const wide = abs(shape(x,parting(x,species),species)[2])*(x > CORNER-.004 ? .90 : 1)*(.12+.88*shrink)
    const deep = min(.013,.34*(lower ? lips(x)-rung(x,species).base : rung(x,species).top-lips(x)))*shrink
    for (let k = 0; k <= cols; k++) {
      // A thick fold of the floor and the ridge of the palate all but meet
      // down the middle, so there is no seeing through a mouth ajar.
      const a = PI*k/cols, fold = sin(a)**8*smooth(.004,.030,x)*(1-smooth(.094,.130,x))
      const id = put([x,lips(x)+(lower ? -1 : 1)*(deep*sin(a)**.8-(lower ? deep+.0035 : .85*deep)*fold),wide*cos(a)],2,
        lower ? 1-smooth(CORNER,.150,x) : 0,sin(a),x/end)
      if (j && k) index.push(...(lower ? [id-cols-2,id-cols-1,id-1, id-1,id-cols-1,id] : [id-cols-2,id-1,id-cols-1, id-cols-1,id-1,id]))
    }
  }
  // A tube, or a cone that bends back to a point.
  const round = (from: number[], to: number[], r0: number, r1: number, sides: number, steps: number, kind: number, jaw: number, bow = 0) => {
    const a = V(...from as [number,number,number]), b = V(...to as [number,number,number]), axis = b.clone().sub(a).normalize()
    const u = V(0,0,1).addScaledVector(axis,-axis.z).normalize(), w = axis.clone().cross(u)
    for (let j = 0; j <= steps; j++) {
      const s = j/steps, c = a.clone().lerp(b,s)
      c.x += bow*s*s
      if (!r1 && j === steps) {
        const tip = put(c.toArray(),kind,jaw,0,1)
        for (let k = 0; k < sides; k++) index.push(tip-sides+k,tip-sides+(k+1)%sides,tip)
        break
      }
      for (let k = 0; k < sides; k++) {
        const o = 2*PI*k/sides, r = mix(r0,r1,r1 ? s : s**1.4)
        const id = put(c.clone().addScaledVector(u,r*cos(o)).addScaledVector(w,r*sin(o)).toArray(),kind,jaw,0,s)
        if (j) {
          const next = id-k+(k+1)%sides
          index.push(id-sides,next-sides,id, id,next-sides,next)
        }
      }
    }
  }
  // A single row of stout canines on each side, raked back, longest just
  // behind the snout. One or two are short, grown in where others were lost.
  // Most of each one stands behind the lip.
  const count = low ? 4 : 6, bite = randGen(species === 'giant' ? 71 : 29)
  for (const side of [-1,1]) for (const lower of [false,true]) for (let i = 0; i < count; i++) {
    const f = i/(count-1), x = (lower ? .0125 : .0085)+.068*f**1.1+.0030*(bite()-.5), front = i < count/2
    const z = side*abs(shape(x,parting(x,species),species)[2])*(lower ? .72 : .80)*(1-.05*bite())
    const tall = (lower ? .0076 : .0092)*(1-.50*f)*(.74+.40*bite())*(front ? sin(PI*min(1,.36+f)) : 1)
    const y = lips(x)+(lower ? -.0034 : .0026), rake = .0010+.0016*bite()
    round([x,y,z],[x+rake,y+(lower ? tall : -tall),z*.93],.00175-.0006*f,0,low ? 3 : front ? 5 : 4,!low && front ? 2 : 1,3,+lower,.0022)
  }
  // Fangs stand down the middle of the palate.
  for (const x of low ? [.022] : [.016,.030]) round([x,lips(x)+.0095,0],[x+.0025,lips(x)-.0022,0],.0019,0,low ? 3 : 5,low ? 1 : 2,3,0,.0030)
  for (const side of [-1,1]) {
    // Short fleshy tubes carry the front nostrils.
    round([.0052,.0122,side*.0090],[-.0026,.0172,side*.0124],.0027,.0019,low ? 4 : 6,2,5,0)
    const a = Math.acos(T.MathUtils.clamp((EYE.y-(rung(EYE.x,species).top+rung(EYE.x,species).base)/2)/((rung(EYE.x,species).top-rung(EYE.x,species).base)/2),-1,1))
    // Set well into the head, under clear skin.
    const [,,z] = shape(EYE.x,a,species), axis = V(-.26,.16,side).normalize()
    const c = V(EYE.x,EYE.y,side*z).addScaledVector(axis,-.0062), u = V(1,0,0).addScaledVector(axis,-axis.x).normalize(), w = axis.clone().cross(u)
    const rings = low ? 3 : 5, around = low ? 9 : 14
    for (let j = 0; j <= rings; j++) for (let k = 0; k < around; k++) {
      const o = 1.25*j/rings, b = 2*PI*k/around
      const n = u.clone().multiplyScalar(sin(o)*cos(b)).addScaledVector(w,sin(o)*sin(b)).addScaledVector(axis,cos(o))
      const id = put(c.clone().addScaledVector(n,EYE.r).toArray(),4,0,k/around,j/rings)
      if (j) {
        const next = id-k+(k+1)%around
        const tri = [...(j > 1 ? [id-around,next-around,id] : []), id,next-around,next]
        index.push(...(side > 0 ? tri : tri.reverse()))
      }
    }
  }
  const crest = position.length/3
  // A fleshy fin starts on the nape and runs the length of the back.
  const strip = low ? 13 : 30
  for (let j = 0; j <= strip; j++) {
    const x = .118+(LENGTH-.118)*(j/strip)**1.25, top = shape(x,0,species)[1]
    const tall = .027*smooth(.10,.34,x)
    for (const s of [0,1]) put([x+.012*s,top-.0035+s*(tall+.0030),0],1,0,s,0)
    if (j) index.push(crest+2*j-2,crest+2*j,crest+2*j-1, crest+2*j-1,crest+2*j,crest+2*j+1)
  }

  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('part',new T.Float32BufferAttribute(part,4))
  g.setIndex(index)
  g.computeVertexNormals()
  // Behind the corner of the mouth both halves are one piece of skin.
  const n = g.attributes.normal, a = V(), b = V()
  for (const [j,x] of stations.entries()) if (x > CORNER-.002) for (const [p,q] of [[over,over+1],[ring-1,0]]) {
    a.fromBufferAttribute(n,j*ring+p).add(b.fromBufferAttribute(n,j*ring+q)).normalize()
    for (const k of [p,q]) n.setXYZ(j*ring+k,a.x,a.y,a.z)
  }
  for (let j = 0; j <= strip; j++) for (const s of [0,1]) n.setXYZ(crest+2*j+s,0,s ? .35 : 1,s ? .94 : .02)
  g.boundingSphere = new T.Sphere(V(),1.6)
  return g
}

// Unrolled skin: the square root of the distance from the snout across,
// the girth on either side of the back up and down. Red is the distance
// into a dark spot, green a soft tone.
function paint(species: Species, low: boolean) {
  const rng = randGen(species === 'giant' ? 5147 : 811)
  const grid = Float64Array.from({length:4096},() => rng())
  const at = (i: number, j: number, k: number) => grid[i*73+j*179+k*811&4095]
  const soft = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x-i, v = y-j, a = u*u*(3-2*u), b = v*v*(3-2*v)
    return mix(mix(at(i,j,0),at(i+1,j,0),a),mix(at(i,j+1,0),at(i+1,j+1,0),a),b)
  }
  // The western Atlantic green moray has a nearly uniform skin. Keep
  // the slight variation in mucus thickness, without generating spots.
  if (species === 'green') {
    const w = 128, h = 64, data = new Uint8Array(4*w*h)
    for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
      const n=4*(x+y*w)
      data[n+1]=255*(.68*soft(x/12,y/10)+.32*soft(x/4,y/3))
      data[n+3]=255
    }
    return {data,w,h}
  }
  const w = low ? 400 : 720, h = low ? 144 : 256, data = new Uint8Array(4*w*h)
  // The spots grow towards the tail. Count them off along the body.
  const cell = (x: number) => .0078+.0272*smooth(.03,.27,x)
  const columns: { x: number, size: number, count: number, big: number }[] = []
  for (let i = 0, count = 0; i < w; i++) {
    const x0 = LENGTH*(max(0,i-.5)/w)**2, x1 = LENGTH*((i+.5)/w)**2, x = LENGTH*((i+.5)/w)**2
    if (i) count += (x1-x0)/cell((x0+x1)/2)
    columns.push({ x, size: cell(x), count, big: smooth(.06,.22,x) })
  }
  // Rows of dots along the sensory canals of the geometric moray's face.
  const dots: number[][] = []
  const row = (points: number[][], step = .0105, r = .0027) => {
    let left = 0
    for (let i = 1; i < points.length; i++) {
      const [a,b] = [points[i-1],points[i]], d = Math.hypot(b[0]-a[0],b[1]-a[1])
      for (; left < d; left += step) dots.push([mix(a[0],b[0],left/d),mix(a[1],b[1],left/d),r*(.8+.4*rng())])
      left -= d
    }
  }
  if (species === 'geometric') {
    row([[.012,.018],[.040,.020],[.075,.026],[.130,.034],[.215,.040]])
    row([[.066,.040],[.074,.062],[.078,.088]])
    row([[.010,.034],[.050,.052],[.100,.082]],.0095,.0024)
    row([[.014,.052],[.060,.084],[.110,.118],[.165,.132]],.0100,.0025)
    row([[.022,.066],[.070,.104],[.130,.150]],.0110,.0024)
    row([[.080,.052],[.140,.074],[.215,.086]],.0110,.0026)
    row([[.142,.030],[.152,.075],[.150,.125]],.0115,.0025)
    row([[.192,.034],[.202,.080],[.198,.135]],.0120,.0025)
  }
  // Each dot marks only the skin within reach of its own rim.
  const across = (j: number) => HALF*(2*(j+.5)/h-1), marked = new Float64Array(w*h).fill(-1)
  for (const [px,pa,r] of dots) for (const [i,{ x }] of columns.entries()) if (abs(px-x) < .014) for (let j = 0; j < h; j++) {
    const off = pa-abs(across(j))
    if (abs(off) < .014) marked[j*w+i] = max(marked[j*w+i],r-Math.hypot(px-x,off))
  }
  for (let j = 0, n = 0; j < h; j++) for (let i = 0; i < w; i++, n += 4) {
    const { x, size, count, big } = columns[i], arc = across(j)
    let away = -1
    if (species === 'giant') {
      const u = count+.55*(soft(x*46,arc*46+9)-.5), v = arc/size+.55*(soft(x*46+31,arc*46)-.5)
      const ci = Math.floor(u), cj = Math.floor(v)
      for (let p = ci-1; p < ci+2; p++) for (let q = cj-1; q < cj+2; q++) {
        const dx = p+.5+.72*(at(p,q,1)-.5)-u, dy = q+.5+.72*(at(p,q,2)-.5)-v, r = at(p,q,3)
        away = max(away,mix(.17+.16*r,.36+.22*r,big)-sqrt(dx*dx+dy*dy)*(.88+.24*at(p,q,4)))
      }
      away = (away+.16*(soft(u*3.1,v*3.1)-.5))*size
    } else {
      away = marked[n/4]
      const marble = smooth(.15,.27,x)*(soft(x*95,arc*95)*.6+soft(x*210,arc*210)*.4)
      if (away < -.004) away = max(away,-.010+.0135*smooth(.46,.66,marble)*smooth(.17,.30,x))
    }
    data[n] = 255*T.MathUtils.clamp(away/.020+.5,0,1)
    data[n+1] = 255*(.6*soft(x*30,arc*30)+.4*soft(x*77,arc*77))
    data[n+3] = 255
  }
  return { data, w, h }
}

const JOINTS = 13, GAP = .092
const vertexShader = `
attribute vec4 part;
uniform vec3 joints[${JOINTS}];
uniform float gape,breath,vent,ripple,girthScale;
varying vec3 P,N,L;
varying vec4 F;
varying vec3 forward;
void main(){
  L=position;F=part;
  vec3 p=position,n=normal;
  // The lower jaw turns about a hinge well behind the eye. As it drops the
  // skull tips back a little on the neck.
  float turn=gape*(part.y-.26*(1.-part.y)*(1.-smoothstep(.085,.205,p.x))),c=cos(turn),s=sin(turn);
  vec2 d=p.xy-vec2(${HINGE.toFixed(4)},${lips(HINGE).toFixed(4)});
  p.xy+=vec2(c*d.x-s*d.y,s*d.x+c*d.y)-d;
  n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y);
  if(part.x<.5){
    // The floor of the mouth sinks to draw water in. The chamber behind it
    // swells next, then drives the water out past the gills.
    float below=1.-smoothstep(-.055,-.012,p.y);
    float chamber=exp(-pow((p.x-.190)/.050,2.))*(1.-smoothstep(-.025,.055,p.y));
    p.y-=below*(.060*gape*exp(-pow((p.x-.112)/.040,2.))+.0110*breath*chamber);
    p.z*=1.+.150*breath*chamber-.045*vent*exp(-pow((p.x-.215)/.040,2.));
  }else if(part.x<1.5){
    p.z+=part.z*.0075*sin(17.*p.x-ripple)*smoothstep(.15,.5,p.x);
  }
  float f=max(0.,p.x)/${GAP.toFixed(4)};
  int i=int(min(floor(f),${(JOINTS-2).toFixed(1)}));
  float k=min(f-float(i),1.);
  vec3 b=joints[i],e=joints[i+1];
  vec3 a=i>0?joints[i-1]:2.*b-e,h=i<${JOINTS-2}?joints[i+2]:2.*e-b;
  vec3 center=b+.5*k*(e-a+k*(2.*a-5.*b+4.*e-h+k*(3.*(b-e)+h-a)));
  forward=-normalize(e-a+k*(2.*(2.*a-5.*b+4.*e-h)+k*3.*(3.*(b-e)+h-a)));
  center-=forward*min(0.,p.x);
  vec3 up=normalize(vec3(0.,1.,0.)-forward*forward.y),side=cross(forward,up);
  P=(modelMatrix*vec4(center+girthScale*(up*p.y+side*p.z),1.)).xyz;
  N=normalize(mat3(modelMatrix)*(-forward*n.x+up*n.y+side*n.z));
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = common + `
varying vec3 P,N,L;
varying vec4 F;
varying vec3 forward;
uniform sampler2D coat;
uniform vec4 shelter;
uniform vec3 outward;
uniform vec2 sill;
uniform float breath,vent,gape,girthScale;
`+reefSkin+`
void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  if(F.x>.5&&F.x<2.5&&dot(n,v)<0.)n=-n;
  float px=max(length(dFdx(L)),length(dFdy(L)))+1e-5;
  float near=1.-smoothstep(.0007,.0022,px);
  vec3 skin;
  float cavity=1.,gloss=.20,shine=19.;
  if(F.x<1.5){
    float arc=F.x>.5?.030*F.z:F.z;
    // The skin turns in towards the tip of the snout. Follow its length
    // there, or freckles on the face would smear into rings.
    float down=max(0.,L.x);
    #ifndef GEOMETRIC
      down=min(${LENGTH.toFixed(2)},down+.022*(1.-exp(-down/.014)));
    #endif
    vec4 spots=texture2D(coat,vec2(sqrt(down/${LENGTH.toFixed(2)}),.5+.5*arc/${HALF.toFixed(3)}));
    float inside=(spots.r-.5)*.020,cloud=spots.g-.5;
    float grain=near>0.?mix(.5,noise(vec2(L.x*620.,arc*620.)),near)-.5:0.;
    // Pigment thins out at the edge of a spot.
    float soft=.0015+.8*px,dark=smoothstep(-soft,soft,inside+.0012*grain);
    // Fine folds cross the loose skin of the throat and neck.
    float fold=near*(noise(vec2(L.x*300.,arc*85.))-.5);
    float back=smoothstep(-.035,.055,L.y),nape=smoothstep(.09,.30,L.x);
    #ifdef GREEN_MORAY
      skin=mix(vec3(.56,.58,.30),vec3(.25,.33,.16),back);
      skin*=1.+.30*cloud+.125*grain;
    #elif defined(GEOMETRIC)
      vec3 ground=mix(vec3(.560,.440,.310),vec3(.740,.700,.655),smoothstep(.060,.300,L.x+.13*cloud));
      ground=mix(ground,vec3(.660,.560,.430),.45*(1.-back)*(1.-nape));
      ground*=1.+.18*cloud+.10*grain;
      vec3 ink=mix(vec3(.085,.060,.050),vec3(.470,.390,.350),smoothstep(.225,.250,L.x));
      skin=mix(ground,ink,dark*mix(.93,.62,smoothstep(.225,.250,L.x)));
    #else
      // Olive tan between the spots, yellower on the crown and throat.
      vec3 ground=mix(vec3(.590,.500,.340),vec3(.545,.445,.275),back);
      ground=mix(ground,vec3(.655,.580,.425),(1.-back)*(1.-.4*nape));
      ground=mix(ground,vec3(.385,.315,.228),.80*(1.-smoothstep(.01,.17,L.x))*smoothstep(-.045,.030,L.y));
      ground*=1.-.16*(1.-smoothstep(.02,.20,L.x));
      ground*=1.+.44*cloud+.16*grain;
      vec3 ink=vec3(.112,.080,.056)*(1.+.7*cloud+.3*grain);
      ink=mix(ink,vec3(.235,.165,.100),.50*nape*smoothstep(.0035,.0110,inside+.004*cloud));
      skin=mix(ground,ink,dark*mix(.66,.92,smoothstep(.015,.24,L.x)));
    #endif
    if(F.x<.5){
      // Gill opening: a small dark slot in a black patch, wider as the
      // pharynx empties.
      vec2 g=vec2(L.x-${GILL.x.toFixed(3)},L.y-(${GILL.y.toFixed(3)}));
      float hole=length(g/vec2(.0050+.0042*vent,.0098+.0052*vent));
      #if defined(GEOMETRIC) || defined(GREEN_MORAY)
        skin=mix(skin,vec3(.300,.235,.200),.50*exp(-hole*hole*.30));
      #else
        skin=mix(skin,vec3(.060,.048,.042),.93*exp(-pow(length(g/vec2(.024,.021))+.22*cloud,4.)));
      #endif
      cavity*=1.-.90*(1.-smoothstep(.72,1.05+px*90.,hole));
      n=normalize(n+forward*.45*exp(-pow((hole-1.25)/.30,2.))*sign(g.x));
      // Up the flank, along the skin.
      vec3 rise=cross(n,forward);
      rise*=rise.y<0.?-1.:1.;
      // Fleshy lips roll out on either side of the line where they meet,
      // with a crease between lip and cheek.
      float lip=L.y+.0012+.105*L.x+.0036*sin(3.14159*min(1.,L.x/${CORNER.toFixed(3)}));
      float mouth=1.-smoothstep(${(CORNER-.006).toFixed(3)},${(CORNER+.010).toFixed(3)},L.x);
      float edge=lip<0.?-1.:1.,off=abs(lip)-.0036;
      n=normalize(n+rise*edge*330.*mouth*off*exp(-off*off/.0000094));
      cavity*=1.-mouth*(.34*exp(-pow((off-.0056)/.0017,2.))+.55*(1.-smoothstep(.0,.0022,abs(lip))));
      skin=mix(skin,skin*.62+vec3(.05,.03,.025),.8*mouth*(1.-smoothstep(.0004,.0030,abs(lip))));
      skin=mix(skin,vec3(.660,.575,.450),.22*mouth*exp(-off*off/.0000050));
      // A thick lid of skin frames the eye.
      vec2 e=L.xy-vec2(${EYE.x.toFixed(4)},${EYE.y.toFixed(4)});
      float socket=length(e),lid=socket-.0104;
      n=normalize(n+(rise*e.y-forward*e.x)/max(.001,socket)*340.*lid*exp(-lid*lid/.0000060));
      cavity*=(.40+.60*smoothstep(.0066,.0098,socket))*(1.-.30*exp(-pow((lid-.0046)/.0018,2.)));
      skin=mix(skin,vec3(.120,.090,.062),.70*(1.-smoothstep(.0082,.0108,socket)));
      float rear=length((L.xy-vec2(.0350,.0372))*vec2(.8,1.));
      cavity*=1.-.88*(1.-smoothstep(.0011,.0022,rear));
      n=normalize(n+rise*.5*exp(-pow((rear-.0030)/.0011,2.))*sign(L.y-.0372));
      // A few sensory pores along either jaw, no two alike.
      float cell=floor(L.x/.0165+.3*edge),slip=hash(vec2(cell,edge));
      float pore=length(vec2((fract(L.x/.0165+.3*edge)-.32-.36*slip)*.0165,abs(lip)-.0088-.0030*slip));
      cavity*=1.-.38*mouth*near*(1.-smoothstep(.0004,.0014,pore))*step(.010,L.x);
      // Creases fan back from the corner of the mouth over the jaw muscle.
      vec2 q=L.xy-vec2(${CORNER.toFixed(3)},${lips(CORNER).toFixed(4)});
      float r=length(q),angle=atan(q.y,q.x+1e-5),pleat=8.5*angle+.8+2.4*noise(vec2(r*120.,angle*1.7));
      float fan=smoothstep(.001,.007,r)*(1.-smoothstep(.016,.046,r))*smoothstep(-2.0,-1.1,angle)*(1.-smoothstep(.15,.75,angle));
      cavity*=1.-.40*fan*smoothstep(.35,1.,sin(pleat));
      n=normalize(n+rise*.42*fan*cos(pleat));
      // Loose skin hangs in long pleats under the jaw and round the throat.
      float slack=smoothstep(.007,.022,-lip)*smoothstep(.016,.045,L.x)*(1.-smoothstep(.19,.31,L.x));
      if(near>0.){
        float hang=arc*560.+5.*noise(vec2(L.x*17.,arc*38.)),loose=near*slack*smoothstep(.22,.70,noise(vec2(L.x*13.+3.,arc*70.)));
        n=normalize(n+rise*.34*loose*cos(hang));
        cavity*=1.-.24*loose*smoothstep(.2,1.,sin(hang));
        // Leathery grain, so that light breaks up over a wet head.
        vec2 hide=vec2(L.x,arc)*340.;
        float flat_=noise(hide);
        n=normalize(n+.36*near*(forward*(noise(hide+vec2(.5,0.))-flat_)-rise*(noise(hide+vec2(0.,.5))-flat_)));
      }
      #ifdef GEOMETRIC
        fold*=.4;
      #endif
      n=normalize(n+forward*(.26*fold*smoothstep(.06,.16,L.x)+.10*grain));
      cavity*=1.-.12*abs(fold);
    }else{
      // The fin is an extension of the back, dusky with a paler margin.
      n=normalize(vec3(n.x,max(.15,n.y),n.z));
      skin*=1.-.20*F.z;
      skin=mix(skin,vec3(.62,.55,.40),.34*smoothstep(.78,1.,F.z));
      gloss=.05;
    }
  }else if(F.x<2.5){
    // Pale, veined lining that falls into shadow towards the throat.
    float deep=smoothstep(.22,.98,F.w);
    skin=mix(vec3(.560,.420,.360),vec3(.250,.125,.100),deep);
    skin*=1.+.24*(noise(L.xz*vec2(240.,420.))-.5)-.20*exp(-pow((abs(L.z)-.0075)/.0022,2.));
    cavity=mix(.72,.04,smoothstep(.10,.86,F.w))*(.34+.66*smoothstep(.02,.30,gape));
    gloss=.30;shine=34.;
  }else if(F.x<3.5){
    skin=mix(vec3(.640,.560,.420),vec3(.900,.870,.770),smoothstep(.05,.75,F.w));
    cavity=(.52+.30*smoothstep(.03,.24,gape))*(1.-.35*smoothstep(.02,.09,L.x));
    gloss=.50;shine=44.;
  }else if(F.x<4.5){
    // A small dark eye. Only a thin ring round the pupil is bright.
    float r=F.w,spoke=noise(vec2(F.z*46.,r*7.));
    #ifdef GEOMETRIC
      vec3 iris=mix(vec3(.840,.820,.740),vec3(.560,.530,.460),spoke);
    #else
      vec3 iris=mix(vec3(.330,.235,.120),vec3(.150,.098,.055),smoothstep(.25,.75,spoke));
    #endif
    skin=mix(iris,vec3(.660,.545,.330),.72*exp(-pow((r-.362)/.024,2.)));
    skin=mix(vec3(.008,.010,.013),skin,smoothstep(.310,.350,r));
    // The upper lid shades it.
    skin*=1.-.72*smoothstep(.50,.72,r);
    cavity=.74+.26*smoothstep(-.004,.004,${EYE.y.toFixed(4)}+.004-L.y);
    gloss=1.0;shine=130.;
  }else{
    skin=mix(vec3(.290,.230,.155),vec3(.520,.440,.300),smoothstep(.45,1.,F.w));
    #ifdef GEOMETRIC
      skin=mix(vec3(.50,.42,.34),vec3(.76,.69,.60),F.w);
    #endif
    // The bend along the spine mirrors the winding, so this is the bore.
    if(gl_FrontFacing)cavity=.12;
  }
  if(F.x<1.5)cavity*=.74+.26*smoothstep(0.,.60,dot(n,v));
  // The overhang keeps the sun off the neck. Further in, the den is dark.
  float out_=dot(P-shelter.xyz,outward)/shelter.w;
  float shade=smoothstep(-1.15,.42,out_);
  // No light gets in where the belly lies on the stone.
  float lies=1.-smoothstep(sill.y-.02,sill.y+.12,dot(P-shelter.xyz,outward));
  cavity*=1.-.80*lies*(1.-smoothstep(-.004,.062*girthScale,P.y-sill.x));
  vec3 c=daylit(skin,n,0.,cavity*mix(.045,1.,shade*shade));
  vec3 mirror=reflect(-v,n);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  float sky=smoothstep(-.1,.9,mirror.y);
  c+=vec3(.58,.74,.76)*cavity*shade*(gloss*pow(max(0.,dot(mirror,normalize(vec3(-.47,1.,-.26)))),shine)*(.5+caustic(P))+.10*rim*(.25+.75*sky)+.085*gloss*sky);
  if(F.x>3.5&&F.x<4.5)c+=vec3(.40,.60,.68)*.10*smoothstep(.55,.98,mirror.y);
  // The blue of the water takes the gold out of a brown skin, more so in
  // the glare over pale stone.
  #ifdef PALE_GROUND
  gl_FragColor=vec4(caught(c,vec3(.06,.33,.66)),1.);
  #else
  gl_FragColor=vec4(caught(c,vec3(.24,.39,.50)),1.);
  #endif
}`

const coats = new Map<string, ReturnType<typeof paint>>(), shapes = new Map<string, T.BufferGeometry>()
const kept = <X>(store: Map<string, X>, key: string, make: () => X) => {
  if (!store.has(key)) store.set(key, make())
  return store.get(key)!
}

// One draw for each animal. Joints are metres in the parent's space,
// spaced evenly back from the snout. The parent supplies the hole.
export function moray(w, parent: T.Object3D, species: Species, size = 1) {
  const painted = kept(coats,species+w.low,() => paint(species,w.low))
  const coat = new T.DataTexture(painted.data,painted.w,painted.h)
  coat.magFilter = T.LinearFilter
  coat.minFilter = T.LinearMipmapLinearFilter
  coat.generateMipmaps = true
  coat.needsUpdate = true
  const own = {
    joints: { value: Array.from({length:JOINTS},() => V()) }, girthScale: { value: size },
    gape: { value: .06 }, breath: { value: 0 }, vent: { value: 0 }, ripple: { value: 0 },
    // Where the overhang starts to shade it, and the stone it lies on:
    // its height, and how far that runs out from the shelter.
    shelter: { value: new T.Vector4(0,0,0,.3) }, outward: { value: V(0,0,1) }, sill: { value: new T.Vector2(-99,0) },
  }
  const skin = new T.ShaderMaterial({
    uniforms: { ...w.sea.u, ...own, coat: { value: coat } },
    defines: { ...glare(w), ...(species === 'geometric' && { GEOMETRIC: 1 }), ...(species === 'green' && { GREEN_MORAY: 1 }) },
    vertexShader, fragmentShader, side: T.DoubleSide })
  // Past a few metres the coarse shape is all a lens can resolve.
  const body = new T.LOD()
  parent.add(body)
  for (const [n,low] of (w.low ? [true] : [false,true]).entries())
    body.addLevel(mesh(body, kept(shapes,species+low,() => geometry(species,low)).clone(), skin), 5.5*size*n, .08)
  body.name = species === 'green' ? 'Green moray' : species === 'giant' ? 'Giant moray' : 'Geometric moray'
  return { ...own, body, gap: GAP*size, joints: own.joints.value }
}
// Lay the spine from the snout, along a level head and over an easy bend
// to the mouth of the den, then straight back into the rock. The skin is
// measured from the snout, so a longer reach slides it out of the hole.
const HEAD = .135, STEPS = 18
const at = V(), was = V()
export function lay(eel: { joints: T.Vector3[], gap: number }, hole: T.Vector3, out: T.Vector3, nape: T.Vector3, face: T.Vector3, size = 1) {
  const { joints, gap } = eel, head = HEAD*size
  let next = 0
  for (; next < joints.length && next*gap <= head; next++) joints[next].copy(nape).addScaledVector(face,head-next*gap)
  const span = nape.distanceTo(hole)*1.15
  let travelled = head
  was.copy(nape)
  for (let i = 1; i <= STEPS && next < joints.length; i++) {
    const k = i/STEPS, a = k*k*(3-2*k), b = k*(1-k)**2*span, c = k*k*(1-k)*span
    at.copy(nape).multiplyScalar(1-a).addScaledVector(hole,a).addScaledVector(face,-b).addScaledVector(out,c)
    const d = at.distanceTo(was)
    for (; next < joints.length && next*gap <= travelled+d; next++) joints[next].copy(was).lerp(at,(next*gap-travelled)/d)
    travelled += d
    was.copy(at)
  }
  for (; next < joints.length; next++) joints[next].copy(hole).addScaledVector(out,travelled-next*gap)
}
