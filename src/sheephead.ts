// Semicossyphus pulcher on the rocky side of La Jolla. The contours, fins
// and gill margin were measured from two photographs of adult males. The
// dimorphism and white chin follow Monterey Bay Aquarium's species guide.
// https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/california-sheephead
import { visit } from './visitors.ts'
import * as T from 'three'
import { common } from './ocean.ts'

const { PI, sin, cos, abs, sign, min, max, hypot, floor } = Math
const smooth = T.MathUtils.smoothstep

// Contours in body lengths. Each ring joins a point on the back or face, a
// point on the flank and one below, then the half width and the curvature of
// its side view. In front of the gills the rings lean forward until the last
// ones follow the lips from the corner of the mouth to the front teeth.
const rings = [
  [-.345, .084, -.345, .017, -.345, -.050, .001, 1],
  [-.302, .080, -.302, .018, -.302, -.046, .015, 1],
  [-.255, .079, -.255, .017, -.255, -.046, .027, 1],
  [-.200, .087, -.200, .019, -.200, -.051, .041, 1],
  [-.135, .110, -.135, .018, -.135, -.075, .057, 1],
  [-.065, .137, -.065, .019, -.065, -.100, .072, 1],
  [.005, .155, .005, .020, .005, -.116, .084, 1],
  [.080, .164, .080, .018, .080, -.128, .092, 1],
  [.155, .165, .155, .015, .155, -.136, .097, 1],
  [.222, .168, .222, .012, .222, -.138, .099, 1],
  [.290, .182, .279, .006, .283, -.135, .098, 1],
  [.348, .191, .315, -.002, .338, -.131, .097, 1.05],
  [.398, .172, .341, -.012, .385, -.136, .096, 1.1],
  [.431, .132, .359, -.021, .418, -.140, .092, 1.17],
  [.451, .089, .371, -.030, .450, -.136, .085, 1.25],
  [.462, .060, .380, -.038, .476, -.123, .078, 1.35],
  [.479, .036, .387, -.044, .492, -.099, .071, 1.45],
  [.4835, .015, .391, -.0485, .499, -.073, .065, 1.55],
  [.485, .0095, .3905, -.050, .4975, -.056, .0595, 1.6],
  [.494, .002, .397, -.051, .499, -.0415, .0615, 1.65],
  [.499, -.009, .400, -.053, .495, -.0305, .0595, 1.7],
  [.489, -.0165, .401, -.0545, .484, -.0265, .053, 1.7],
  [.445, -.030, .407, -.054, .445, -.030, .030, 1.7],
]
function ring(t: number) {
  const k = min(rings.length - 2, floor(t)), u = t - k
  const a = rings[k], b = rings[k + 1], p = rings[max(0, k - 1)], c = rings[min(rings.length - 1, k + 2)]
  return a.map((v, i) => v + .5*u*(b[i]-p[i] + u*(2*p[i]-5*v+4*b[i]-c[i] + u*(3*(v-b[i])+c[i]-p[i]))))
}
// Upper or lower body line at a station behind the head.
function contour(x: number, below = false) {
  let k = 1
  while (k < 9 && rings[k + 1][0] < x) k++
  const p = ring(k + (x - rings[k][0]) / (rings[k + 1][0] - rings[k][0]))
  return p[below ? 5 : 1]
}
// Free margin of the gill cover, shared with the paint in the shader.
const gill = (y: number) => .165 + .042*smooth(-y, .016, .1) + .057*smooth(y, .0, .083) - .0042*max(0, sin(74*y+.5))**3 + .0022*sin(163*y+1)

type Detail = {
  rows: number[], cols: number, tail: number[], dorsal: number, anal: number, web: number,
  pec: number[], pelvic: number, eye: number[] | null, tooth: number, flap: number,
}
const span = (from: number, to: number, n: number) => Array.from({ length: n }, (_, i) => from + (to - from) * i / n)
const all = rings.length - 1
const details: Record<string, Detail> = {
  // The subject of a photograph. Most rings follow the forehead and lips.
  high: { rows: [...span(0, 9, 9), ...span(9, 14, 10), ...span(14, 17, 5), ...span(17, all, 5), all], cols: 28,
    tail: [18, 4], dorsal: 34, anal: 14, web: 3, pec: [12, 5], pelvic: 6, eye: [5, 16], tooth: 5, flap: 12 },
  low: { rows: [...span(0, 9, 7), 9, 9.9, 10.6, 11.2, 11.8, 12.4, 13.1, 14.2, 15.6, 17, 18, 19, 20, 21, all], cols: 20,
    tail: [12, 3], dorsal: 20, anal: 9, web: 2, pec: [8, 3], pelvic: 4, eye: [3, 12], tooth: 4, flap: 7 },
  // The patrol keeps to the background of the line dives.
  patrol: { rows: [...span(0, 9, 7), 9, 10.4, 11.6, 12.7, 14, 15.5, 17, 19, 20, all], cols: 16,
    tail: [10, 2], dorsal: 18, anal: 8, web: 1, pec: [6, 2], pelvic: 3, eye: null, tooth: 0, flap: 0 },
  patrolLow: { rows: [...span(0, 9, 5), 9, 11, 12.4, 14, 16, 18.6, 20, all], cols: 12,
    tail: [8, 2], dorsal: 12, anal: 6, web: 1, pec: [5, 2], pelvic: 2, eye: null, tooth: 0, flap: 0 },
}

function wrasse(low: boolean, portrait = false) {
  const detail = details[portrait ? (low ? 'low' : 'high') : low ? 'patrolLow' : 'patrol']
  // fin holds the part, the distance from its root and the position across
  // its rays. On the body these are the mouth lining and the girth.
  const xyz: number[] = [], fin: number[] = [], faces: number[] = []
  function grid(rows: number, cols: number, kind: number, point: (a: number, b: number) => number[]) {
    let i = xyz.length / 3
    for (let j = 0; j <= rows; j++) for (let k = 0; k <= cols; k++, i++) {
      xyz.push(...point(j / rows, k / cols))
      fin.push(kind, k / cols, j / rows)
      if (j && k) faces.push(i-cols-2, i-1, i, i-cols-2, i, i-cols-1)
    }
  }
  const { rows, cols } = detail
  // Share the dorsal vertices so the normals stay continuous across the spine.
  rows.forEach((row, j) => {
    const [xt, yt, xs, ys, xb, yb, w, e] = ring(row)
    const head = smooth(xs, .2, .33), start = xyz.length / 3
    for (let k = 0; k < cols; k++) {
      const a = 2*PI*k/cols, h = cos(a), s = sin(a)
      const [x, y] = h > 0 ? [xt, yt] : [xb, yb], c = max(1e-6, abs(h))
      // A narrow crown over full cheeks, and a jaw rounded underneath.
      const taper = 1 - head*(h > 0 ? .07 : -.05)*c*c*(1-c)*4
      xyz.push(xs + (x-xs)*c**1.75, ys + (y-ys)*c**e, w*taper*sign(s)*abs(s)**(.87-.15*head))
      fin.push(0, smooth(row, 20.2, 21.6), 0)
      if (j) {
        const i = start+k, next = start+(k+1)%cols
        faces.push(i-cols, next, i, next, i-cols, next-cols)
      }
    }
    // Girth from the middle of each flank. Scale rows run along the fish
    // without stretching over the back.
    for (const way of [-1, 1]) for (const half of [0, 1]) {
      let run = 0, last = start + (half ? 3 : 1)*cols/4
      for (let k = 1; k <= cols/4; k++) {
        const i = start + ((half ? 3 : 1)*cols/4 + way*k + cols) % cols
        run += hypot(xyz[3*i]-xyz[3*last], xyz[3*i+1]-xyz[3*last+1], xyz[3*i+2]-xyz[3*last+2])
        fin[3*i+2] = run * ((way < 0) === !half ? 1 : -1)
        last = i
      }
    }
  })
  const skin = faces.length
  // Half width of the finished surface at a point in the side view.
  function flank(x: number, y: number) {
    let z = 0
    for (let i = 0; i < skin; i += 3) {
      const [a, b, c] = [faces[i]*3, faces[i+1]*3, faces[i+2]*3]
      if (max(xyz[a+2], xyz[b+2], xyz[c+2]) <= z) continue
      const ux = xyz[b]-xyz[a], uy = xyz[b+1]-xyz[a+1], vx = xyz[c]-xyz[a], vy = xyz[c+1]-xyz[a+1]
      const det = ux*vy-uy*vx
      if (abs(det) < 1e-10) continue
      const px = x-xyz[a], py = y-xyz[a+1]
      const s = (px*vy-py*vx)/det, t = (ux*py-uy*px)/det
      if (s < -.0001 || t < -.0001 || s+t > 1.0001) continue
      z = max(z, xyz[a+2] + s*(xyz[b+2]-xyz[a+2]) + t*(xyz[c+2]-xyz[a+2]))
    }
    return z
  }
  // Strong tail root and a concave edge between two swept lobes.
  grid(detail.tail[0], detail.tail[1], 1, (s, b) => {
    const f = 2*s-1, up = f > 0 ? 1 : 0, c = abs(f)
    const x = -.437 - (.032+.034*up)*c**5 + .004*cos(f*PI*2)
    const y = .010 + f*(.106 - .006*up)
    return [-.292 + (x+.292)*b, (.018+f*.062)*(1-b) + y*b + (.012+.006*up)*f*c**3*sin(PI*b**1.25), 0]
  })
  // Root and tip of successive spines and soft rays. The last long rays
  // trail behind the fin base as a point above and below the tail.
  const back = [[.207,.196,.172], [.194,.166,.186], [.152,.112,.194], [.104,.056,.188], [.050,.010,.184], [.000,-.040,.173],
    [-.040,-.084,.163], [-.085,-.146,.156], [-.130,-.212,.154], [-.165,-.276,.150], [-.185,-.318,.135], [-.196,-.264,.114], [-.206,-.224,.090]]
  const belly = [[-.028,-.034,-.110], [-.044,-.072,-.124], [-.080,-.135,-.133], [-.118,-.205,-.141], [-.145,-.263,-.137],
    [-.160,-.218,-.108], [-.180,-.200,-.060]]
  for (const [below, fan, rows] of [[false, back, detail.dorsal], [true, belly, detail.anal]] as [boolean, number[][], number][])
    grid(rows, detail.web, 2, (s, b) => {
      const at = s*(fan.length-1), k = min(fan.length-2, floor(at)), u = at-k
      const [root, x, y] = fan[k].map((v, i) => v + (fan[k+1][i]-v)*u)
      const y0 = contour(root, below) + (below ? .012 : -.012)
      return [root + (x-root)*b, y0 + (y-y0)*b, 0]
    })
  for (const side of [-1, 1]) {
    // Pectorals hinge on a short oblique root behind the gill cover.
    grid(detail.pec[0], detail.pec[1], 3, (s, b) => {
      const x = .186-.020*s, y = -.052-.050*s
      const fan = .16-1.02*s, long = b*(.152+.030*sin(PI*min(1, s*1.25+.1))-.052*s*s)
      const open = .62+.16*b
      return [x-long*cos(fan)*cos(open), y+long*sin(fan), side*(flank(x, y)-.004+long*cos(fan)*sin(open))]
    })
    grid(detail.pelvic, detail.web, 4, (s, b) => {
      const x = .206-.030*s, tip = [.066+.075*s-.05*sin(PI*s), -.196+.040*s+.006*cos(9*s)]
      return [x+(tip[0]-x)*b, -.128+(tip[1]+.128)*b-.010*sin(PI*b), side*(.030+b*(.030-.022*s))]
    })
    if (detail.eye) grid(detail.eye[0], detail.eye[1], 5, (r, a) => {
      // A low dome set in a raised, fleshy lid.
      const x = .343+.0178*r*cos(2*PI*a), y = .060+.0178*r*sin(2*PI*a)
      return [x, y, side*(flank(x, y)-.0016+.0068*(1-r**2.6))]
    })
    if (detail.flap) grid(detail.flap, 2, 7, (s, b) => {
      const y = .076-.200*s, x = gill(y)+.030-.037*b
      return [x, y, side*(flank(x, y)-.0015+.0085*b*sin(PI*s)**.6)]
    })
    // The lower pair sits outside the upper pair as the jaw closes.
    if (detail.tooth) for (const [x, y, z, h, r] of [[.488, -.004, .008, -.017, .0042], [.485, -.041, .0165, .021, .0048]])
      grid(2, detail.tooth, 6, (u, a) => {
        const w = r*(1-.85*u*u)
        return [x+w*cos(2*PI*a)+(.496-x)*u, y+h*u, side*(z+.0015*u)+w*sin(2*PI*a)]
      })
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('fin', new T.Float32BufferAttribute(fin, 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

const vertexShader = `
uniform float fishTime, turning;
attribute vec3 fin;
varying vec3 P,N,q,part;
flat varying vec3 along,above;
flat varying vec2 gaze;
flat varying float male;
void main(){
  #ifdef USE_INSTANCING
    mat4 frame=instanceMatrix;
    male=gl_InstanceID==0?1.:0.;
  #else
    mat4 frame=modelMatrix;
    male=1.;
  #endif
  vec3 p=position,n=normal;
  q=p;
  part=fin;
  float side=p.z<0.?-1.:1.;
  float offset=float(gl_InstanceID)*2.37;
  float time=fishTime+offset;
  // Females have a less pronounced forehead hump.
  p.y-=(1.-male)*.04*smoothstep(.03,.14,p.y)*smoothstep(.19,.31,p.x);
  // Wrasses row with the pectorals and hold the body almost rigid. The
  // tail joins in for a few strokes, then trails like a rudder.
  float bout=smoothstep(-.1,.8,sin(time*.71+.8*sin(time*.29)));
  float row=time*5.1+.55*sin(time*.71);
  float kind=fin.x;
  if(kind>2.5&&kind<3.5){
    vec3 hinge=vec3(.186-.020*fin.z,-.052-.050*fin.z,0.);
    float root=p.z;
    // The leading rays start each stroke. The web and its tips follow.
    float phase=row+side*.16-.95*fin.z-.85*fin.y;
    float beat=.72+.28*bout;
    float lift=beat*(.52*sin(phase)+.10)*smoothstep(0.,.22,fin.y);
    float sweep=beat*(.34*cos(phase)+.06)*smoothstep(0.,.22,fin.y);
    vec3 d=vec3(p.xy-hinge.xy,abs(p.z)-.0925);
    vec3 m=vec3(n.xy,n.z*side);
    float a=cos(sweep),b=sin(sweep);
    d.xz=vec2(d.x*a+d.z*b,d.z*a-d.x*b);
    m.xz=vec2(m.x*a+m.z*b,m.z*a-m.x*b);
    a=cos(lift);b=sin(lift);
    d.yz=vec2(d.y*a+d.z*b,d.z*a-d.y*b);
    m.yz=vec2(m.y*a+m.z*b,m.z*a-m.y*b);
    d.z=max(d.z,.006*fin.y-.004);
    p=vec3(hinge.xy+d.xy,side*(.0925+d.z));
    n=vec3(m.xy,m.z*side);
  }
  float stroke=time*4.3+.65*sin(time*.83);
  float bend=smoothstep(-.02,.52,-p.x);
  float sway=bend*(.016+.036*bout);
  float wave=stroke+p.x*4.6;
  p.z+=sway*sin(wave)-.0035*bout*sin(stroke+.5)*smoothstep(.1,.5,p.x);
  n.x+=n.z*(sway*4.6*cos(wave)-.12*bend*(.3+.7*bout)*sin(wave));
  // The body curves into a turn, with the head and tail on its inside.
  p.z+=turning*(p.x*p.x-.03);
  n.x-=n.z*turning*2.*p.x;
  if(kind>.5&&kind<2.5){
    float ripple=time*3.7+p.x*21.+fin.y*1.3;
    float loose=fin.y*fin.y*(kind<1.5?.007:.004+.010*smoothstep(.02,-.16,p.x));
    p.z+=loose*sin(ripple);
    n.x-=21.*loose*cos(ripple)*sign(n.z);
  }
  if(kind>3.5&&kind<4.5){
    p.z+=side*fin.y*(.008+.010*sin(time*1.9-fin.z-side*.4));
    p.y+=fin.y*.008*sin(time*1.9+.8);
  }
  // Slow breathing lifts the free edge of the gill cover and the jaw.
  float breath=.5+.5*sin(time*2.3);
  if(kind>6.5)p.z+=side*.0045*fin.y*breath;
  p.y-=.0028*breath*smoothstep(.40,.49,q.x)*smoothstep(-.022,-.032,q.y);
  // Each eye settles on something for a moment before it moves again.
  float look=floor(time*.62+side*.21),move=smoothstep(0.,.12,fract(time*.62+side*.21));
  vec4 aim=fract(sin(vec4(look-1.,look,look+37.,look+38.)*12.9898)*4375.85)-.5;
  gaze=vec2(mix(aim.x,aim.y,move),.6*mix(aim.z,aim.w,move));
  along=normalize(frame[0].xyz);
  above=normalize(frame[1].xyz);
  N=normalize(mat3(frame)*n);
  P=(frame*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = common + `
varying vec3 P,N,q,part;
flat varying vec3 along,above;
flat varying vec2 gaze;
flat varying float male;
float gill(float y){
  return .165+.042*smoothstep(.016,.1,-y)+.057*smoothstep(.0,.083,y)-.0042*pow(max(0.,sin(74.*y+.5)),3.)+.0022*sin(163.*y+1.);
}
// Overlapping scales in staggered rows. Free edges face the tail. Returns the
// distance in front of the edge and a number for the scale.
vec3 scale(vec2 p){
  float row=floor(p.y),best=-1e4,inside=0.,id=0.;
  for(int i=0;i<2;i++){
    float r=row+float(i),dy=p.y-r,shift=.5*mod(r,2.);
    float reach=sqrt(max(0.,1.21-dy*dy));
    float k=floor(p.x+reach-shift)+shift;
    if(k>best){best=k;inside=p.x+reach-k;id=r;}
  }
  return vec3(inside,best,id);
}
#ifdef PORTRAIT
// Bell curves without the cost of an exponential.
float bell(float d){d=max(0.,1.-.25*d);d*=d;return d*d;}
float mound(vec2 p,vec2 at,vec2 size){vec2 d=(p-at)/size;return bell(dot(d,d));}
float fold(float d,float width){d/=width;return bell(d*d);}
// Relief of the bare head, in body lengths. Jaw muscle behind the mouth, a
// heavy brow, the bony edge of the cheek and loose folds in the skin.
float form(vec2 p){
  float h=.010*mound(p,vec2(.318,-.050),vec2(.053,.044))+.006*mound(p,vec2(.362,.100),vec2(.055,.030));
  h-=.004*mound(p,vec2(.268,.076),vec2(.022,.042))+.003*mound(p,vec2(.398,.047),vec2(.030,.022));
  h+=.004*mound(p,vec2(.432,.020),vec2(.030,.018));
  // Edge of the cheek, from behind the eye around to the jaw.
  vec2 c=(p-vec2(.330,.004))/vec2(1.,1.35);
  float arc=length(c)-.074,back=smoothstep(.010,-.045,p.x-.300);
  h+=back*(.0021*smoothstep(-.004,.004,-arc)-.0011*fold(arc,.0035));
  // Creases above and behind the eye.
  vec2 e=p-vec2(.343,.060);
  float r=length(e);
  h-=.0011*fold(r-.026-.004*e.x/max(.001,r),.0022)*smoothstep(.010,-.012,e.x);
  h-=.0008*fold(length((p-vec2(.300,.116))*vec2(1.,.8))-.016,.0042)*smoothstep(-.004,.016,p.x-.300+.3*(p.y-.116));
  h-=.0010*fold(p.y+.004-.55*(p.x-.385),.0030)*mound(p,vec2(.390,.000),vec2(.022,.020));
  return h;
}
#endif
void main(){
  // The far side of the closed body is always hidden. Skip its shading.
  if(part.x<.5&&!gl_FrontFacing)discard;
  // Only the part of a fish that touches the lens dissolves.
  float proximity=smoothstep(.12,.25,length(cameraPosition-P));
  if(proximity<1.&&fract(dot(gl_FragCoord.xy,vec2(.443,.743)))>=proximity)discard;
  vec3 v=normalize(cameraPosition-P);
  vec3 n=normalize(N);
  float side=q.z<0.?-1.:1.,kind=part.x,alpha=1.;
  // The closed body keeps its outward normal at the outline.
  if(kind>.5&&dot(n,v)<0.)n=-n;
  // Slanting the pattern through the head joins both flanks without a seam.
  vec2 skin=q.xy+vec2(.71,.93)*q.z;
  float broad=noise(skin*17.),stain=noise(skin*57.),grain=noise(skin*271.);
  float sheen=0.,shade=1.,through=0.;
  // Blue-black skin, never quite uniform.
  vec3 charcoal=mix(vec3(.046,.065,.084),vec3(.088,.125,.147),.6*broad+.4*stain)*(.88+.24*grain);
  vec3 rose=mix(vec3(.63,.335,.30),vec3(.50,.235,.215),.5*stain+.5*broad);
  vec3 body;
  // The mesh of the raised flap runs a little past its free margin.
  if(kind>6.5){
    float past=q.x-gill(q.y);
    alpha=smoothstep(-.8,.8,past/max(1e-5,fwidth(past)));
    if(alpha<.06)discard;
  }
  if(kind>5.5&&kind<6.5){
    body=vec3(.89,.87,.76)*(.82+.22*part.z);
  }else if(kind>4.5&&kind<5.5){
    // Pupil and iris sit below a clear cornea, inside a skin lid.
    vec2 e=(q.xy-vec2(.343,.060))/.0178;
    vec2 slope=vec2(dot(v,along),dot(v,above));
    vec2 deep_=e-gaze*.16+slope*.13*(1.-dot(e,e));
    float r=length(deep_*vec2(.94,1.)),lid=length(e);
    float fibre=noise(vec2(atan(deep_.y,deep_.x)*5.,r*9.));
    vec3 iris=mix(vec3(.46,.135,.115),vec3(.67,.255,.22),fibre);
    iris=mix(iris,vec3(.69,.68,.65),smoothstep(.14,.60,-deep_.y-.35*abs(deep_.x))*.8);
    iris=mix(iris,vec3(.78,.52,.44),smoothstep(.068,.015,abs(r-.385)));
    iris*=1.-.46*smoothstep(.55,.74,r);
    iris=mix(iris,mix(vec3(.022,.095,.122),vec3(.006,.018,.026),smoothstep(.0,.30,r)),smoothstep(.375,.335,r));
    vec3 socket=mix(charcoal*1.25,vec3(.46,.15,.13),.65*smoothstep(.75,.86,lid)*smoothstep(1.,.90,lid));
    body=mix(iris,socket,smoothstep(.70,.77,lid));
    shade=1.-.32*smoothstep(.12,.0,abs(lid-.74));
    vec3 cornea=normalize(n+.5*(along*e.x+above*e.y)*step(lid,.7));
    float glint=smoothstep(.93,.985,dot(reflect(-v,cornea),normalize(vec3(-.25,1.,-.15))));
    body+=glint*vec3(.55,.68,.70)*smoothstep(.70,.62,lid);
  }else if(kind>.5&&kind<4.5){
    float b=part.y,s=part.z;
    float count=kind<1.5?13.:kind<2.5?(q.y>0.?24.:11.):kind<3.5?16.:6.;
    // Soft rays divide towards the edge of the web.
    float ray=abs(fract(s*count)-.5)*2.;
    float fork=abs(fract(s*count*2.+.5)-.5)*2.;
    float width=fwidth(s*count);
    float line=mix(smoothstep(.45,.95,ray),smoothstep(.35,.9,fork),kind<2.5&&q.y>.1&&q.x>-.05?0.:smoothstep(.42,.75,b));
    // The paired fins have broad flat rays with narrow creases between them.
    if(kind>2.5)line=min(smoothstep(.02,.38,ray),1.-.6*smoothstep(.35,.7,b)*smoothstep(.30,.02,fork));
    line=mix(line,kind>2.5?.72:.35,smoothstep(.22,.75,width));
    float ragged=noise(vec2(s*count*2.,3.*side));
    if(kind<1.5){
      float worn=noise(vec2(s*7.,2.+3.*side));
      float edge=smoothstep(.845,.945,b+.05*(worn-.5)+.022*ragged);
      body=mix(charcoal*(.84+.30*line),vec3(.46,.60,.65)*(.82+.20*line),edge*(.36+.52*worn+.12*ragged));
      through=.18*b+.35*edge*(1.-line);
      alpha=1.-smoothstep(.955+.012*line,.985+.015*line,b+.034*worn+.012*ragged);
    }else if(kind<2.5){
      float spiny=q.y>0.?smoothstep(-.06,.0,q.x):0.;
      body=charcoal*(.82+.30*line);
      vec3 web=mix(vec3(.17,.145,.145),vec3(.36,.215,.19),(1.-b)*.8);
      web=mix(web,vec3(.44,.55,.60),line*.75);
      body=mix(body,web,spiny);
      through=mix(.10+.42*smoothstep(.35,1.,b)*(1.-line),.45*(1.-line)*b,spiny);
      // Skin sinks between the tips of the spines.
      float worn=noise(vec2(s*9.,4.));
      float notch=mix(.012+.045*worn*smoothstep(-.17,-.26,q.x),.23,spiny)*(1.-line)+mix(.026*worn,.05*ragged,spiny);
      alpha=1.-smoothstep(.96-notch,1.005-notch,b);
    }else if(kind<3.5){
      vec3 root=mix(vec3(.78,.32,.28),vec3(.58,.25,.225),stain);
      vec3 web=mix(vec3(.18,.24,.255),vec3(.44,.57,.60),line*(.55+.7*ragged)*smoothstep(.0,.8,b+.25*s));
      body=mix(root*(.72+.36*line),web,smoothstep(.12,.72,b+.16*(stain-.5)+.22*(s-.3)));
      body=mix(body,charcoal*1.2,smoothstep(.085,.02,s)*smoothstep(.05,.3,b));
      through=.16+.30*smoothstep(.25,.9,b);
      alpha=mix(1.,.80+.20*line,smoothstep(.35,.75,b));
      alpha*=1.-smoothstep(.945+.05*line,.985+.03*line,b+.03*ragged);
    }else{
      body=mix(charcoal,vec3(.28,.33,.35),.25*line)*(.75+.4*line);
      through=.22*b;
      alpha=1.-smoothstep(.90+.09*line,.96+.06*line,b);
    }
    body=mix(rose*(.62+.4*line),body,male);
    if(alpha<.06)discard;
    if(kind>1.5)shade=mix(.62,1.,smoothstep(0.,.28,b));
  }else{
    float x=q.x,y=q.y;
    // Large scales behind the gill cover, their rows parallel to the flank.
    vec2 plate=vec2(x/.0149,part.z/.0104)+.62*(vec2(broad,noise(skin*19.+3.))-.5)+.22*(stain-.5);
    vec3 cell=scale(plate);
    float seed=hash(cell.yz+19.*side);
    float cover=kind>6.5?0.:smoothstep(.0,.02,gill(y)-x)*(1.-smoothstep(.205,.235,x));
    if(y>.07)cover=1.-smoothstep(.200,.245,x+.02*(stain-.5));
    float sharp=1.-smoothstep(.24,.62,max(fwidth(plate.x),fwidth(plate.y)));
    float lattice=cover*sharp;

    // The gill margin is crisp. Above it and behind the saddle, the two
    // colours interleave from one scale to the next.
    float loose=(seed-.5)*.55*lattice+(stain-.5)*.9+(broad-.5)*.7;
    float front=y>.074?.222+.020*loose:gill(y);
    front=mix(gill(y),.222+.022*loose,smoothstep(.066,.080,y));
    float ahead=smoothstep(-.0015,.0015,x-front);
    ahead=mix(ahead,smoothstep(-.012,.010,x-front),smoothstep(.06,.09,y));
    if(kind>6.5)ahead=1.;
    float rear=-.058+.052*smoothstep(.02,.16,y)+.030*smoothstep(-.02,-.13,y);
    float behind=1.-smoothstep(-.030,.032,x-rear+.030*loose);

    vec3 saddle=charcoal;
    if(ahead<1.&&behind<1.){
      // Coral fades into silver-grey low on the flank. Patches of the
      // dark undercoat show through between the pigmented scales.
      float low=smoothstep(.028,-.070,y+.030*(broad-.5)-.35*max(0.,x-.10));
      vec3 coral=mix(vec3(.930,.325,.290),vec3(.965,.455,.390),.55*stain+.25*(seed-.5)*lattice+.2*grain);
      coral=mix(coral,vec3(.830,.235,.230),.45*smoothstep(.45,.8,broad)*smoothstep(.0,.1,y));
      vec3 silver=mix(vec3(.660,.560,.530),vec3(.50,.535,.560),smoothstep(.12,-.05,x+.08*(stain-.5)));
      saddle=mix(coral,silver*(.90+.22*seed*lattice+.1*stain),low);
      float bare=smoothstep(.54,.86,noise(skin*vec2(31.,22.)+7.)*.74+.26*mix(.5,seed,lattice));
      saddle=mix(saddle,vec3(.50,.365,.365),.36*bare*cover);
    }
    body=mix(saddle,charcoal,max(ahead,behind));
    body=mix(rose*(.92+.16*seed*lattice),body,male);

    // Shadow in front of every overlapping edge, then its thin pale rim.
    float streak=lattice>0.?noise(skin*vec2(238.,64.)):.5;
    float worn=.30+.95*smoothstep(.25,.75,noise(skin*13.+11.)*.7+.3*stain);
    float overlap=smoothstep(.22,1.25,cell.x+.44*(streak-.5))*worn*(.75+.4*seed),rim=smoothstep(.26,.0,cell.x)*(.2+.9*streak)*worn;
    body*=1.+cover*sharp*(1.-max(ahead,behind))*(.24*(streak-.5)+.16*(grain-.5));
    float dark=max(ahead,behind)*male;
    body*=1.-lattice*overlap*mix(vec3(.20,.29,.27),vec3(.26),dark);
    body+=lattice*rim*mix(vec3(.030,.034,.034),vec3(.024,.036,.044),dark);
    n=normalize(n-lattice*(along*(.20*overlap-.26*rim)+above*.10*(fract(plate.y)-.5)));

    float chin=0.;
    if(x>.285){
      // Upper lip and jaw either side of the mouth.
      float mouth=-.021+.337*(x-.495);
      float lipward=smoothstep(.375,.41,x);
      vec2 vein=skin*vec2(1.,.84)+.011*vec2(stain,noise(skin*63.+5.));
      float border=x-.385-1.12*(y+.055)+.036*(noise(vein*41.)-.5)+.017*(noise(vein*118.)-.5)+.009*(grain-.5);
      chin=smoothstep(-.0050,.0065,border)*smoothstep(.003,-.003,y-mix(-.050,mouth,lipward));
      float fleck=noise(vein*vec2(86.,104.)+9.)*.62+.24*noise(vein*231.)+.14*grain;
      float mark=fleck-.50-3.3*max(0.,border);
      chin*=1.-.86*smoothstep(-.004,.060,mark)-.14*smoothstep(-.075,.0,mark)*stain;
      float lining=part.y*step(kind,.5);
      chin*=1.-smoothstep(.02,.3,lining);
      vec3 enamel=mix(vec3(.74,.80,.80),vec3(.90,.905,.88),.35*stain+.65*broad)*(.93+.10*grain);
      // Fine veins and a fold below the lower lip.
      float fold=y-mouth+.016+.022*sin(37.*clamp(x-.41,0.,.085))+.003*(stain-.5);
      enamel*=1.-.30*smoothstep(-.014,.0,fold)*smoothstep(.004,-.001,fold)*smoothstep(.405,.43,x);
      enamel=mix(enamel,enamel*vec3(.86,.80,.78),.35*smoothstep(-.075,-.13,y)*broad);
      body=mix(body,enamel,chin);
      // Crease above the lip, from the corner of the mouth to the snout.
      float crease=y-(.010+.62*(x-.4855)+1.1*(x-.4855)*(x-.4855));
      float lip=smoothstep(.392,.41,x)*(1.-chin);
      shade*=1.-.50*lip*smoothstep(.0045,.0,abs(crease));
      body+=lip*vec3(.020,.028,.032)*smoothstep(.012,.003,abs(crease+.011));
      body=mix(body,vec3(.17,.075,.08),lining);
      shade*=1.-.80*lining;
    }

    #ifdef PORTRAIT
    // Nostril, pores and old scratches keep the dark head from reading as
    // moulded plastic. They stay faint against the pigment.
    float hood=ahead*(1.-chin),fine=1.-smoothstep(.12,.4,74.*fwidth(x));
    if(ahead>0.){
      vec2 nostril=vec2(x-.3945,y-.0625-.3*(x-.3945))*vec2(1.,1.9);
      shade*=1.-.55*smoothstep(.0042,.0008,length(nostril));
      body+=hood*.028*smoothstep(.0095,.005,length(nostril+vec2(.002,-.003)));
      vec2 pore=vec2(x,y)*vec2(74.,81.)+.6*vec2(stain,broad);
      float pit=length(fract(pore)-.5-.5*(hash(floor(pore))-.5));
      body+=hood*fine*vec3(.030,.042,.048)*smoothstep(.13,.04,pit)*step(.62,hash(floor(pore)+3.))*smoothstep(.35,.7,broad);
      float scratch=abs(fract(x*7.+y*19.+.6*broad+.31*side)-.5);
      body+=hood*vec3(.026,.036,.040)*smoothstep(.016,.002,scratch)*smoothstep(.66,.84,noise(skin*vec2(43.,51.)+3.));
      float base=noise(skin*96.),bump=base-noise(skin*96.+vec2(.4,0.)),bulge=base-noise(skin*96.+vec2(0.,.4));
      n=normalize(n+hood*fine*.20*(along*bump+above*bulge));

      // Jaw muscle behind the mouth, the brow over the eye and a hollow
      // between them give the broad face its form.
      vec2 at=vec2(x,y);
      float high=form(at);
      vec2 slope=(vec2(form(at+vec2(.0012,0.)),form(at+vec2(0.,.0012)))-high)/.0012;
      float lump=noise(skin*27.+.3);
      n=normalize(n-hood*(along*slope.x+above*slope.y)+hood*(along*.12*(lump-noise(skin*27.+vec2(.6,.3)))+
        above*.12*(lump-noise(skin*27.+vec2(.3,.9)))));
      // Raised skin is worn paler and the folds between keep their pigment.
      body*=1.+hood*clamp(30.*high,-.30,.36);
    }
    #endif

    // Fleshy lid and the shadow of the gill cover.
    #ifndef PORTRAIT
      float lid=length(vec2(x,y)-vec2(.343,.060));
      body=mix(body,vec3(.76,.23,.17),smoothstep(.015,.0115,lid));
      body=mix(body,vec3(.012,.02,.025),smoothstep(.0075,.0055,lid));
    #else
      shade*=.70+.30*smoothstep(.0165,.024,length(vec2(x,y)-vec2(.343,.060)));
    #endif
    float gap=gill(y)-x,slit=smoothstep(.095,.06,y)*smoothstep(-.14,-.10,y);
    if(kind<6.5)shade*=1.-.40*slit*step(0.,gap)*smoothstep(.014,.0,gap);
    // Bare orange skin where the pectoral meets the body.
    float axil=length((vec2(x,y)-vec2(.166,-.066))*vec2(1.,.72));
    body=mix(body,mix(vec3(.72,.27,.15),vec3(.33,.055,.045),smoothstep(.020,.004,abs(gap)+.3*abs(y+.055))),
      male*(1.-ahead)*.75*smoothstep(.034,.012,axil));
    sheen=mix(.55,1.45,dark)*(1.-.62*chin);
  }

  // Broad light from the surface, a weak return from the reef and the soft
  // reflection of open water at the edge. Wet skin has no hard highlight here.
  float sky=.5+.5*n.y;
  float key=max(0.,dot(n,normalize(vec3(-.47,1.,-.26)))*.62+.38);
  vec3 light=mix(vec3(.36,.46,.48),vec3(.86,.90,.89),sky*sky*(3.-2.*sky))+vec3(.31,.30,.27)*key*key;
  light+=(.30*caustic(P)+.17*sunPatch(P))*(.35+.65*sky);
  vec3 col=body*light*shade;
  float facing=max(0.,dot(n,v)),edgeLight=pow(1.-facing,3.);
  vec3 halfway=normalize(v+normalize(vec3(-.30,1.,-.20)));
  float gloss=pow(max(0.,dot(n,halfway)),9.);
  col+=sheen*shade*(vec3(.055,.135,.170)*edgeLight*(.30+.75*sky)+vec3(.019,.066,.088)*smoothstep(.36,.98,sky)*(.72+.5*stain)
    +vec3(.044,.066,.072)*gloss*(.55+.9*grain));
  // Light crosses the thin web from the brighter side.
  if(through>0.){
    vec3 open=deep(-v)*1.15+tint*.05;
    col=mix(col,open,through);
  }
  // The shallow patrol shares the garibaldi's light. Lose the red on
  // the descent to the deeper Cove circuit, before the path to the eye.
  vec3 water=mix(vec3(.85,.93,.95),vec3(.63,.87,.91),smoothstep(3.,15.,-P.y));
  col*=mix(water,vec3(1.),smoothstep(.0,.71,lamp(P)))*(1.-.74*dusk);
  col+=body*shade*lamp(P)*(.35+.65*facing);
  // Keep the scales visible across a bright caustic on the back.
  vec3 hot=max(col-.74,0.);
  col-=hot*hot/(hot+.30);
  gl_FragColor=vec4(fogMix(col,P),alpha);
}`

function wrasseSkin(world, fishTime: T.IUniform<number>, turning: T.IUniform<number> = { value: 0 }) {
  return new T.ShaderMaterial({
    uniforms: { ...world.sea.u, fishTime, turning },
    vertexShader, fragmentShader, side: T.DoubleSide,
    // Fringed fins and thin webs use the samples that antialias the outline.
    alphaToCoverage: true,
  })
}

export function sheepheadPortrait(world, root: T.Group) {
  const clock = { value: 0 }, turning = { value: 0 }
  const skin = wrasseSkin(world, clock, turning)
  skin.defines.PORTRAIT = true
  const fish = new T.Mesh(wrasse(world.low,true), skin)
  fish.name = 'California sheephead'
  fish.scale.setScalar(.74)
  root.add(fish)
  return (t: number, bank = 0) => {
    clock.value = t
    turning.value = .8 * bank
  }
}

export function sheephead(world, levels = [14.51, 12.36, 15.1]) {
  const fish = new T.InstancedMesh(wrasse(world.low), wrasseSkin(world, world.sea.u.t), 3)
  fish.name = 'California sheephead'
  fish.userData.girth = { half: [.5, .19, .17], pace: .35, margin: .3 }
  fish.frustumCulled = false
  fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
  world.scene.add(fish)
  const o = new T.Object3D()
  // Independent foraging circuits. Slow at each inspection, dip the snout,
  // then resume cruising. No integration state, so replay seeks are exact.
  return (t: number, depth: number) => {
    fish.visible = depth > 2 && visit(world, 'sheephead') !== null
    if (!fish.visible) return
    for (let i = 0; i < fish.count; i++) {
      const f = t*(.59 + .046*i) + 3.8*i
      const phase = 2.13*i + .73 + .235*(f-.59*sin(f))
      const a = i === 1 ? -phase : phase
      const radius = 2.16 + .8*i
      const inspect = (.5+.5*cos(f))**3
      const d = levels[i] + .82*sin(.33*f) + .77*inspect
      o.position.set(radius*cos(a), -d, -.49 + radius*sin(a))
      o.rotation.set(.096*sin(f), -a + (i === 1 ? PI/2 : -PI/2), -.1*cos(.33*f)-.49*inspect+.21*sin(f), 'YZX')
      o.scale.setScalar(i === 0 ? .59 : i === 1 ? .348 : .41)
      o.updateMatrix()
      fish.setMatrixAt(i,o.matrix)
    }
    fish.instanceMatrix.needsUpdate = true
  }
}
