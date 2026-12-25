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
export type Species = 'giant' | 'geometric'

// Metres back from the snout, then the back, the throat and half the width
// of a giant moray some 1.8 m long. Heavy jaw muscles raise the nape.
const profile = [
  [ .000,.0095,-.0090,.0075],[ .005,.0205,-.0175,.0172],[ .016,.0320,-.0260,.0252],[ .034,.0435,-.0330,.0312],
  [ .056,.0550,-.0390,.0365],[ .082,.0700,-.0450,.0415],[ .112,.0840,-.0520,.0470],[ .146,.0935,-.0600,.0515],
  [ .186,.0965,-.0675,.0530],[ .230,.0930,-.0710,.0512],[ .300,.0870,-.0710,.0482],[ .420,.0820,-.0695,.0455],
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
  // The smaller species has a slim neck and a longer, flatter head.
  const slim = species === 'geometric' ? smooth(.04,.17,x) : 0
  return { top: top*(1-.20*slim), base: base*(1-.10*slim), half: half*(1-.10*slim) }
}
const shape = (x: number, a: number, species: Species, { top, base, half } = rung(x,species)) => {
  const mid = (top+base)/2, h = (top-base)/2
  const c = cos(a), s = sin(a)
  // Cheeks bulge over the jaw muscles. The snout stays blunt.
  const cheek = 1+.09*exp(-(((x-.150)/.050)**2)-((c-.25)/.5)**2)
  return [x, mid+h*c, half*Math.sign(s)*abs(s)**.88*cheek]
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
      const a = PI*k/cols, ridge = lower ? 1-.30*sin(a)**6 : 1
      const id = put([x,lips(x)+(lower ? -1 : 1)*deep*sin(a)**.8*ridge,wide*cos(a)],2,
        lower ? 1-smooth(CORNER,.150,x) : 0,sin(a),x/end)
      if (j && k) index.push(...(lower ? [id-cols-2,id-cols-1,id-1, id-1,id-cols-1,id] : [id-cols-2,id-1,id-cols-1, id-cols-1,id-1,id]))
    }
  }
  const round = (from: number[], to: number[], r0: number, r1: number, sides: number, steps: number, kind: number, jaw: number, bow = 0) => {
    const a = V(...from as [number,number,number]), b = V(...to as [number,number,number]), axis = b.clone().sub(a).normalize()
    const u = V(0,0,1).addScaledVector(axis,-axis.z).normalize(), w = axis.clone().cross(u)
    for (let j = 0; j <= steps; j++) for (let k = 0; k < sides; k++) {
      const s = j/steps, o = 2*PI*k/sides, r = mix(r0,r1,s)
      const p = a.clone().lerp(b,s).addScaledVector(u,r*cos(o)).addScaledVector(w,r*sin(o))
      p.x += bow*sin(PI*s*.5)*s
      const id = put(p.toArray(),kind,jaw,0,s)
      if (j) {
        const next = id-k+(k+1)%sides
        index.push(id-sides,next-sides,id, id,next-sides,next)
      }
    }
  }
  // Curved canines inside the lips, longest at the front, and a pair of
  // fangs down the middle of the palate.
  // Needles of uneven length, raked back, with gaps where some were lost.
  // Most of each one stands behind the lip.
  const count = low ? 5 : 8, bite = randGen(species === 'giant' ? 71 : 29)
  for (const side of [-1,1]) for (const lower of [false,true]) for (let i = 0; i < count; i++) {
    const f = i/(count-1), x = (lower ? .0105 : .0080)+.076*f**1.15+.0052*(bite()-.5), lost = i > 1 && bite() < .24
    const z = side*abs(shape(x,parting(x,species),species)[2])*(lower ? .70 : .78)*(1-.10*bite())
    const tall = (lower ? .0056 : .0064)*(1-.52*f)*(.45+.75*bite())*(lost ? .25 : 1)
    const y = lips(x)+(lower ? -.0030 : .0022), rake = .0030+.0034*bite()
    round([x,y,z],[x+rake,y+(lower ? tall : -tall),z*.90],.00125*(.8+.4*bite()),.00006,3,1,3,+lower,.0008)
  }
  for (const x of [.018,.030]) round([x,lips(x)+.010,0],[x+.004,lips(x)-.0010,0],.0017,.00012,3,1,3,0,.0010)
  for (const side of [-1,1]) {
    // Tubular front nostrils, flared at the open end.
    round([.0050,.0125,side*.0090],[-.0045,.0185,side*.0135],.0023,.0026,low ? 4 : 7,2,5,0)
    const a = Math.acos(T.MathUtils.clamp((EYE.y-(rung(EYE.x,species).top+rung(EYE.x,species).base)/2)/((rung(EYE.x,species).top-rung(EYE.x,species).base)/2),-1,1))
    const [,,z] = shape(EYE.x,a,species), axis = V(-.30,.20,side).normalize()
    const c = V(EYE.x,EYE.y,side*z).addScaledVector(axis,-.0050), u = V(1,0,0).addScaledVector(axis,-axis.x).normalize(), w = axis.clone().cross(u)
    const rings = low ? 3 : 6, around = low ? 9 : 16
    for (let j = 0; j <= rings; j++) for (let k = 0; k < around; k++) {
      const o = 1.5*j/rings, b = 2*PI*k/around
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
    const x = .118+(LENGTH-.118)*(j/strip)**1.25, { top } = rung(x,species)
    const tall = (species === 'giant' ? .027 : .021)*smooth(.10,.34,x)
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
  const w = low ? 400 : 720, h = low ? 144 : 256, data = new Uint8Array(4*w*h)
  const rng = randGen(species === 'giant' ? 5147 : 811)
  const grid = Float64Array.from({length:4096},() => rng())
  const at = (i: number, j: number, k: number) => grid[i*73+j*179+k*811&4095]
  const soft = (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y), u = x-i, v = y-j, a = u*u*(3-2*u), b = v*v*(3-2*v)
    return mix(mix(at(i,j,0),at(i+1,j,0),a),mix(at(i,j+1,0),at(i+1,j+1,0),a),b)
  }
  // The spots grow towards the tail. Count them off along the body.
  const cell = (x: number) => .0060+.0270*smooth(.05,.40,x)
  const columns: { x: number, size: number, count: number, big: number }[] = []
  for (let i = 0, count = 0; i < w; i++) {
    const x0 = LENGTH*(max(0,i-.5)/w)**2, x1 = LENGTH*((i+.5)/w)**2, x = LENGTH*((i+.5)/w)**2
    if (i) count += (x1-x0)/cell((x0+x1)/2)
    columns.push({ x, size: cell(x), count, big: smooth(.10,.34,x) })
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
      const marble = smooth(.20,.32,x)*(soft(x*95,arc*95)*.6+soft(x*210,arc*210)*.4)
      if (away < -.004) away = max(away,-.010+.0135*smooth(.50,.70,marble)*smooth(.24,.36,x))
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
uniform float gape,breath,ripple,girthScale;
varying vec3 P,N,L;
varying vec4 F;
varying vec3 forward;
void main(){
  L=position;F=part;
  vec3 p=position,n=normal;
  // The lower jaw turns about a hinge well behind the eye.
  float turn=gape*part.y,c=cos(turn),s=sin(turn);
  vec2 d=p.xy-vec2(${HINGE.toFixed(4)},${lips(HINGE).toFixed(4)});
  p.xy+=vec2(c*d.x-s*d.y,s*d.x+c*d.y)-d;
  n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y);
  if(part.x<.5){
    // Water is drawn in with the jaws open and pumped out past the gills.
    float chamber=exp(-pow((p.x-.185)/.048,2.))*(1.-smoothstep(-.030,.045,p.y));
    p.z*=1.+.120*breath*chamber;
    p.y-=.0085*breath*chamber*(1.-smoothstep(-.06,.0,p.y));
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
uniform float breath,gape;
`+reefSkin+`
void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  if(F.x>.5&&F.x<2.5&&dot(n,v)<0.)n=-n;
  float px=max(length(dFdx(L)),length(dFdy(L)))+1e-5;
  float near=1.-smoothstep(.0007,.0022,px);
  vec3 skin;
  float cavity=1.,gloss=.13,shine=16.;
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
    float fold=near*(noise(vec2(L.x*330.,arc*36.))-.5);
    float back=smoothstep(-.035,.055,L.y),nape=smoothstep(.09,.30,L.x);
    #ifdef GEOMETRIC
      vec3 ground=mix(vec3(.560,.440,.310),vec3(.800,.765,.745),smoothstep(.085,.255,L.x+.05*cloud));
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
      float hole=length(g/vec2(.0062+.0022*breath,.0110+.0034*breath));
      #ifdef GEOMETRIC
        skin=mix(skin,vec3(.300,.235,.200),.50*exp(-hole*hole*.30));
      #else
        skin=mix(skin,vec3(.060,.048,.042),.93*exp(-pow(length(g/vec2(.024,.021))+.22*cloud,4.)));
      #endif
      cavity*=1.-.90*(1.-smoothstep(.72,1.05+px*90.,hole));
      n=normalize(n+forward*.35*exp(-pow((hole-1.25)/.30,2.))*sign(g.x));
      // Lips, eye socket, rear nostril and the pores along the jaw.
      float lip=L.y+.0012+.105*L.x+.0036*sin(3.14159*min(1.,L.x/${CORNER.toFixed(3)}));
      float mouth=1.-smoothstep(${(CORNER-.004).toFixed(3)},${(CORNER+.012).toFixed(3)},L.x);
      skin=mix(skin,skin*.55,mouth*exp(-pow(lip/.0016,2.)));
      skin=mix(skin,vec3(.70,.62,.50),.26*mouth*exp(-pow((abs(lip)-.0042)/.0020,2.)));
      vec2 e=L.xy-vec2(${EYE.x.toFixed(4)},${EYE.y.toFixed(4)});
      float socket=length(e);
      cavity*=.56+.44*smoothstep(.0070,.0125,socket);
      skin=mix(skin,vec3(.200,.150,.100),.55*(1.-smoothstep(.0098,.0128,socket)));
      cavity*=1.-.80*(1.-smoothstep(.0012,.0026,length(L.xy-vec2(.0375,.0395))));
      float pore=length(vec2((fract(L.x/.0135)-.5)*.0135,lip-.0085));
      cavity*=1.-.55*mouth*near*(1.-smoothstep(.0007,.0017,pore))*step(.008,L.x);
      // Furrows fan back from the corner of the mouth.
      vec2 q=L.xy-vec2(${CORNER.toFixed(3)},${lips(CORNER).toFixed(4)});
      cavity*=1.-.30*exp(-pow((q.y+.30*q.x)/.0022,2.))*smoothstep(-.004,.004,q.x)*(1.-smoothstep(.012,.036,q.x));
      #ifdef GEOMETRIC
        fold*=.4;
      #endif
      n=normalize(n+forward*(.34*fold*smoothstep(.06,.16,L.x)+.10*grain));
      cavity*=1.-.10*abs(fold);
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
    skin=mix(vec3(.590,.480,.420),vec3(.240,.130,.105),deep);
    skin*=1.+.22*(noise(L.xz*vec2(240.,420.))-.5)-.14*exp(-pow((abs(L.z)-.006)/.0022,2.));
    cavity=mix(.84,.05,smoothstep(.12,.92,F.w))*(.42+.58*smoothstep(.02,.30,gape));
    gloss=.20;shine=30.;
  }else if(F.x<3.5){
    skin=mix(vec3(.78,.74,.62),vec3(.98,.97,.90),F.w);
    cavity=.62+.38*smoothstep(.03,.24,gape);
    gloss=.45;shine=40.;
  }else if(F.x<4.5){
    // Small ringed eye with a round pupil.
    float r=F.w,spoke=noise(vec2(F.z*46.,r*5.));
    #ifdef GEOMETRIC
      vec3 iris=mix(vec3(.93,.92,.86),vec3(.72,.70,.64),spoke);
    #else
      vec3 iris=mix(vec3(.60,.50,.32),vec3(.33,.25,.16),smoothstep(.30,.70,spoke));
    #endif
    skin=mix(iris,vec3(.86,.76,.50),.62*exp(-pow((r-.43)/.050,2.)));
    skin=mix(vec3(.010,.013,.016),skin,smoothstep(.35,.40,r));
    skin*=1.-.70*smoothstep(.74,.98,r);
    gloss=1.1;shine=110.;
  }else{
    skin=mix(vec3(.43,.35,.23),vec3(.62,.52,.33),F.w);
    #ifdef GEOMETRIC
      skin=mix(vec3(.50,.42,.34),vec3(.84,.78,.70),F.w);
    #endif
  }
  if(F.x<1.5)cavity*=.74+.26*smoothstep(0.,.60,dot(n,v));
  // The overhang keeps the sun off the neck. Further in, the den is dark.
  float out_=dot(P-shelter.xyz,outward)/shelter.w;
  float shade=smoothstep(-1.15,.42,out_);
  vec3 c=daylit(skin,n,0.,cavity*mix(.045,1.,shade*shade));
  vec3 mirror=reflect(-v,n);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  float sky=smoothstep(-.1,.9,mirror.y);
  c+=vec3(.58,.74,.76)*cavity*shade*(gloss*pow(max(0.,dot(mirror,normalize(vec3(-.47,1.,-.26)))),shine)*(.5+caustic(P))+.10*rim*(.25+.75*sky)+.045*gloss*sky);
  gl_FragColor=vec4(submerged(c),1.);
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
    gape: { value: .06 }, breath: { value: 0 }, ripple: { value: 0 },
    shelter: { value: new T.Vector4(0,0,0,.3) }, outward: { value: V(0,0,1) },
  }
  const skin = new T.ShaderMaterial({
    uniforms: { ...w.sea.u, ...own, coat: { value: coat } }, defines: species === 'geometric' ? { GEOMETRIC: 1, ...glare(w) } : glare(w),
    vertexShader, fragmentShader, side: T.DoubleSide })
  // Past a few metres the coarse shape is all a lens can resolve.
  const body = new T.LOD()
  parent.add(body)
  for (const [n,low] of (w.low ? [true] : [false,true]).entries())
    body.addLevel(mesh(body, kept(shapes,species+low,() => geometry(species,low)).clone(), skin), 5.5*size*n, .08)
  body.name = species === 'giant' ? 'Giant moray' : 'Geometric moray'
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
