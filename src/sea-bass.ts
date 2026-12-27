// Stereolepis gigas, an old adult. A deep trunk on a thick tail root, a low
// spiny dorsal in front of the taller soft rays and a square tail. The first
// eleven dorsal spines are lower than the ten posterior rays.
// https://biogeodb.stri.si.edu/sftep/en/thefishes/species/1098
// https://www.oxy.edu/sites/default/files/assets/key_to_the_sea_basses.pdf
// https://spottinggiantseabass.msi.ucsb.edu/aboutBass.jsp
import * as T from 'three'
import { common } from './ocean.ts'

const { PI, sin, cos, abs, sign, min, max, hypot, floor } = Math
const smooth = T.MathUtils.smoothstep

// Contours in total lengths. Each ring joins a point on the back or upper
// jaw, one on the flank and one below, then the half width and the curvature
// of its side view. In front of the gills the rings lean forward until the
// last ones follow both lips from the corner of the mouth to the front.
const rings = [
  [-.374, .056, -.374, .004, -.374, -.050, .003, 1],
  [-.335, .058, -.335, .004, -.335, -.052, .021, 1],
  [-.290, .069, -.290, .005, -.290, -.062, .036, 1],
  [-.235, .092, -.235, .006, -.235, -.085, .055, 1],
  [-.170, .126, -.170, .006, -.170, -.122, .079, 1],
  [-.100, .154, -.100, .004, -.100, -.153, .102, 1],
  [-.020, .175, -.020, .001, -.020, -.175, .121, 1],
  [.060, .187, .060, -.002, .060, -.186, .133, 1],
  [.135, .190, .135, -.004, .135, -.187, .137, 1],
  [.200, .182, .200, -.008, .200, -.179, .135, 1],
  [.262, .163, .250, -.015, .264, -.166, .129, 1],
  [.316, .138, .288, -.027, .326, -.151, .121, 1.05],
  [.362, .112, .316, -.041, .382, -.134, .115, 1.1],
  [.402, .087, .335, -.053, .427, -.117, .106, 1.2],
  [.436, .064, .348, -.063, .463, -.095, .099, 1.3],
  [.461, .043, .356, -.070, .485, -.070, .093, 1.4],
  [.4765, .0265, .361, -.0745, .496, -.052, .087, 1.5],
  [.4875, .0145, .363, -.0765, .502, -.034, .085, 1.55],
  [.4895, .0015, .366, -.0775, .500, -.0165, .081, 1.6],
  [.481, -.0065, .369, -.078, .488, -.012, .074, 1.6],
  [.440, -.012, .372, -.079, .440, -.034, .047, 1.6],
  [.378, -.063, .378, -.063, .378, -.063, 0, 1],
]
function ring(t: number) {
  const k = min(rings.length - 2, floor(t)), u = t - k
  const a = rings[k], b = rings[k + 1], p = rings[max(0, k - 1)], c = rings[min(rings.length - 1, k + 2)]
  return a.map((v, i) => v + .5*u*(b[i]-p[i] + u*(2*p[i]-5*v+4*b[i]-c[i] + u*(3*(v-b[i])+c[i]-p[i]))))
}
// Upper or lower body line at a station behind the head.
function contour(x: number, below = false) {
  let k = 0
  while (k < 9 && rings[k + 1][0] < x) k++
  const p = ring(k + (x - rings[k][0]) / (rings[k + 1][0] - rings[k][0]))
  return p[below ? 5 : 1]
}
// Free margin of the gill cover. It ends in a blunt point level with the
// eye socket's lower edge. The shader cuts the same curve.
const gill = (y: number) => .170 + .062*smooth(y, .012, .105) + .092*smooth(-y, -.004, .150) + .0016*sin(97*y)

type Detail = {
  rows: number[], cols: number, tail: number[], dorsal: number, anal: number, web: number,
  pec: number[], pelvic: number, eye: number[], flap: number,
}
const span = (from: number, to: number, n: number) => Array.from({ length: n }, (_, i) => from + (to - from) * i / n)
const last = rings.length - 1
const high: Detail = { rows: [...span(0, 9, 8), ...span(9, 15, 7), 15, 16, 16.6, 17.3, 18, 19, 20, last], cols: 20,
  tail: [8, 3], dorsal: 22, anal: 8, web: 2, pec: [8, 3], pelvic: 4, eye: [3, 14], flap: 9 }
const low: Detail = { rows: [...span(0, 9, 7), ...span(9, 15, 4), 15, 16.2, 17.3, 18, 19, last], cols: 16,
  tail: [6, 2], dorsal: 15, anal: 6, web: 1, pec: [6, 2], pelvic: 3, eye: [2, 10], flap: 5 }

function giantBass(coarse: boolean) {
  const detail = coarse ? low : high
  // fin holds the part, the distance from its root, the position across its
  // rays and the root height of a dorsal ray. On the body these are the mouth
  // lining, the girth and how far a vertex follows the lower jaw.
  const xyz: number[] = [], fin: number[] = [], faces: number[] = []
  function grid(rows: number, cols: number, kind: number, point: (a: number, b: number) => number[]) {
    let i = xyz.length / 3
    for (let j = 0; j <= rows; j++) for (let k = 0; k <= cols; k++, i++) {
      const [x, y, z, root = 0] = point(j / rows, k / cols)
      xyz.push(x, y, z)
      fin.push(kind, k / cols, j / rows, root)
      if (j && k) faces.push(i-cols-2, i-1, i, i-cols-2, i, i-cols-1)
    }
  }
  const { rows, cols } = detail
  // Share the dorsal vertices so the normals stay continuous across the spine.
  rows.forEach((row, j) => {
    const [xt, yt, xs, ys, xb, yb, w, e] = ring(row)
    const head = smooth(xs, .21, .34), lip = smooth(row, 12, 16), start = xyz.length / 3
    for (let k = 0; k < cols; k++) {
      const a = 2*PI*k/cols, h = cos(a), s = sin(a)
      const [x, y] = h > 0 ? [xt, yt] : [xb, yb], c = max(1e-6, abs(h))
      // Full shoulders and cheeks, a broad jaw and a wide, square mouth.
      const taper = 1 + (h > 0 ? .035-.075*head : .045*head)*c*c*(1-c)*4
      xyz.push(xs + (x-xs)*c**(1.75-.44*lip), ys + (y-ys)*c**e, w*taper*sign(s)*abs(s)**(.86-.20*head-.10*lip))
      fin.push(0, smooth(row, 18.2, 19.8), 0, h < 0 ? smooth(row, 11, 15)*smooth(c, .04, .45)*(1-smooth(row, 20, 21)) : 0)
      if (j) {
        const i = start+k, next = start+(k+1)%cols
        // Mirror the diagonals. Both eyes sit on the surface sampled by flank().
        if (k < cols/2) faces.push(i-cols, next, i, next, i-cols, next-cols)
        else faces.push(i-cols, next-cols, i, next-cols, next, i)
      }
    }
    // Girth from the middle of each flank, so markings keep their size
    // over the shoulders and under the belly.
    for (const way of [-1, 1]) for (const half of [0, 1]) {
      let run = 0, prior = start + (half ? 3 : 1)*cols/4
      for (let k = 1; k <= cols/4; k++) {
        const i = start + ((half ? 3 : 1)*cols/4 + way*k + cols) % cols
        run += hypot(xyz[3*i]-xyz[3*prior], xyz[3*i+1]-xyz[3*prior+1], xyz[3*i+2]-xyz[3*prior+2])
        fin[4*i+2] = run * ((way < 0) === !half ? 1 : -1)
        prior = i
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
  // A broad fan with a nearly straight edge and rounded corners.
  grid(detail.tail[0], detail.tail[1], 1, (s, b) => {
    const f = 2*s-1, c = abs(f)
    const x = -.490 - .010*f*f + .020*c**9, y = .004 + f*(.122-.006*c**9)
    return [-.342 + (x+.342)*b, (.003+f*.050)*(1-b) + y*b + .010*f*sin(PI*b), 0]
  })
  // Root and tip of successive spines and soft rays. The spines lie low and
  // thick. The soft dorsal and anal fin end in rounded lobes.
  const back = [[.192,.180,.190], [.160,.130,.214], [.122,.084,.227], [.078,.036,.227], [.032,-.012,.219], [-.014,-.056,.206],
    [-.058,-.099,.189], [-.092,-.132,.177], [-.108,-.153,.182], [-.128,-.192,.196], [-.156,-.235,.197], [-.190,-.277,.182],
    [-.224,-.309,.153], [-.255,-.325,.120], [-.284,-.319,.090]]
  const belly = [[-.128,-.155,-.156], [-.142,-.194,-.181], [-.170,-.238,-.189], [-.202,-.280,-.175],
    [-.236,-.304,-.145], [-.264,-.314,-.110], [-.283,-.305,-.082]]
  for (const [below, fan, n] of [[false, back, detail.dorsal], [true, belly, detail.anal]] as [boolean, number[][], number][])
    grid(n, detail.web, 2, (s, b) => {
      const at = s*(fan.length-1), k = min(fan.length-2, floor(at)), u = at-k
      const [root, x, y] = fan[k].map((v, i) => v + (fan[k+1][i]-v)*u)
      const y0 = contour(root, below) + (below ? .012 : -.012)
      return [root + (x-root)*b, y0 + (y-y0)*b, 0, y0]
    })
  for (const side of [-1, 1]) {
    // Short, round pectorals on a fleshy root behind the gill cover.
    grid(detail.pec[0], detail.pec[1], 3, (s, b) => {
      const x = .176+.010*s, y = -.040-.052*s
      const fan = .76-1.24*s, long = b*(.081+.096*sin(PI*s)**.58)
      const open = .40+.14*b
      return [x-long*cos(fan)*cos(open), y+long*sin(fan), side*(flank(x, y)-.006+long*cos(fan)*sin(open))]
    })
    grid(detail.pelvic, detail.web, 4, (s, b) => {
      const x = .172-.034*s, tip = [.030+.094*s-.026*sin(PI*s), -.226+.020*s+.014*s*s]
      return [x+(tip[0]-x)*b, -.158+(tip[1]+.158)*b-.010*sin(PI*b), side*(.040+b*(.044-.034*s))]
    })
    // A small eye for the size of the head, in a heavy lid.
    grid(detail.eye[0], detail.eye[1], 5, (r, a) => {
      const x = .3825+.0178*r*cos(2*PI*a), y = .0545+.0168*r*sin(2*PI*a)
      return [x, y, side*(flank(x, y)-.0016+.0066*(1-r**2.6))]
    })
    grid(detail.flap, 1, 7, (s, b) => {
      const y = .088-.222*s, x = gill(y)+.032-.040*b
      return [x, y, side*(flank(x, y)-.0015+.0095*b*sin(PI*s)**.6)]
    })
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('fin', new T.Float32BufferAttribute(fin, 4))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

const vertexShader = `
uniform float fishTime, turning, travel;
attribute vec4 fin;
varying vec3 P,N,q,part;
varying float jaw;
flat varying vec3 along,above;
flat varying float bold;
float stroke,effort;
// Centre line of the body. The head barely yields, the wave grows towards the
// tail root, and the fan follows late behind it.
float line(float x){
  float bend=smoothstep(.10,-.52,x);
  float wave=effort*(.082*bend*sin(stroke+5.0*x)-.0055*smoothstep(.0,.5,x)*sin(stroke+.6));
  float fan=max(0.,-.35-x);
  wave+=effort*fan*.26*sin(stroke+5.0*x-1.1);
  return wave+turning*(x*x-.03);
}
void main(){
  vec3 p=position,n=normal;
  q=p;
  part=fin.xyz;
  jaw=fin.w;
  float kind=fin.x,time=fishTime,side=p.z<0.?-1.:1.;
  // Three or four unhurried strokes, then a glide on the momentum.
  stroke=time*1.92+.62*sin(time*.37)+travel;
  effort=.30+.70*smoothstep(-.55,.55,sin(time*.41+.6*sin(time*.17)));
  // Every so often the whole mouth stretches open and the gills flare.
  float cycle=mod(time+31.,46.);
  float yawn=smoothstep(0.,1.5,cycle)*(1.-smoothstep(2.1,4.1,cycle));
  float pump=time*1.55+.4*sin(time*.23);
  float breath=.5+.5*sin(pump);
  bold=.82+.18*sin(time*.13+1.);

  float open=.030+.060*breath+.44*yawn;
  if(kind<.5){
    vec2 hinge=vec2(.338,-.060),d=p.xy-hinge;
    float a=open*jaw,c=cos(a),s=sin(a);
    p.xy=hinge+vec2(d.x*c+d.y*s,d.y*c-d.x*s);
    n.xy=vec2(n.x*c+n.y*s,n.y*c-n.x*s);
    // The upper jaw slides out a little and the throat sinks.
    p.xy+=yawn*vec2(.012,-.004)*smoothstep(.40,.48,q.x)*(1.-jaw);
    p.y-=(.0035*breath+.020*yawn)*smoothstep(-.09,-.15,q.y)*smoothstep(.16,.26,p.x);
  }
  // The eyes ride on the cheek as the mouth opens.
  if(kind<.5||(kind>4.5&&kind<5.5))
    p.z*=1.+(.012*breath+.075*yawn)*smoothstep(.12,.20,p.x)*smoothstep(.44,.30,p.x);
  if(kind>6.5)p.z+=side*(.0022+.0050*(.5+.5*sin(pump-1.3))+.020*yawn)*fin.y;
  if(kind>1.5&&kind<2.5){
    // Spines fold while cruising and rise for a turn or a yawn.
    float spiny=smoothstep(-.135,-.075,p.x)*step(0.,p.y);
    float raised=clamp(.58+.16*sin(time*.19)+1.3*abs(turning)+yawn,0.,1.);
    float fold=mix(1.,raised,spiny);
    p.x-=(1.-fold)*fin.y*.034;
    p.y=mix(fin.w,p.y,mix(.42,1.,fold));
    float ripple=time*2.1+p.x*17.+fin.y*.9;
    float loose=fin.y*fin.y*mix(.0085,.0018,spiny);
    p.z+=loose*sin(ripple);
    n.x-=17.*loose*cos(ripple)*sign(n.z);
  }
  if(kind>2.5&&kind<3.5){
    // Slow sculling. The leading rays start each stroke and feather, the
    // web and the round tips drag behind them.
    vec3 hinge=vec3(.176+.010*fin.z,-.040-.052*fin.z,0.);
    float phase=time*1.36+.5*sin(time*.31)+side*(.55+.5*sin(time*.11));
    phase-=.70*fin.z+1.05*fin.y;
    float free=smoothstep(0.,.25,fin.y);
    float beat=.82-.25*effort;
    float lift=free*(beat*.40*sin(phase)-.06);
    float sweep=free*(beat*.36*cos(phase)+.12+side*turning*.9);
    float root=.1290;
    vec3 d=vec3(p.xy-hinge.xy,abs(p.z)-root),m=vec3(n.xy,n.z*side);
    float a=cos(sweep),b=sin(sweep);
    d.xz=vec2(d.x*a+d.z*b,d.z*a-d.x*b);
    m.xz=vec2(m.x*a+m.z*b,m.z*a-m.x*b);
    a=cos(lift);b=sin(lift);
    d.yz=vec2(d.y*a+d.z*b,d.z*a-d.y*b);
    m.yz=vec2(m.y*a+m.z*b,m.z*a-m.y*b);
    d.z=max(d.z,.010*fin.y-.006);
    p=vec3(hinge.xy+d.xy,side*(root+d.z));
    n=vec3(m.xy,m.z*side);
  }
  if(kind>3.5&&kind<4.5){
    float hang=time*.93+side*.8-fin.y;
    p.z+=side*fin.y*(.012+.012*sin(hang));
    p.y+=fin.y*.010*sin(hang+1.1);
  }
  // Turn each cross-section with the centre line. The girth of the trunk
  // stays constant instead of shearing sideways.
  float slope=(line(p.x+.012)-line(p.x-.012))/.024;
  float c=inversesqrt(1.+slope*slope),s=slope*c;
  p=vec3(p.x-p.z*s,p.y,line(p.x)+p.z*c);
  n=vec3(n.x*c-n.z*s,n.y,n.z*c+n.x*s);
  if(kind>.5&&kind<1.5){
    float lobe=(fin.z*2.-1.);
    p.z-=effort*.020*fin.y*fin.y*lobe*lobe*cos(stroke-2.6);
  }
  along=normalize(modelMatrix[0].xyz);
  above=normalize(modelMatrix[1].xyz);
  N=normalize(mat3(modelMatrix)*n);
  P=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = common + `
varying vec3 P,N,q,part;
varying float jaw;
flat varying vec3 along,above;
flat varying float bold;
float gill(float y){
  return .170+.062*smoothstep(.012,.105,y)+.092*smoothstep(-.004,.150,-y)+.0016*sin(97.*y);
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
// Bell curves without the cost of an exponential.
float bell(float d){d=max(0.,1.-.25*d);d*=d;return d*d;}
float mound(vec2 p,vec2 at,vec2 size){vec2 d=(p-at)/size;return bell(dot(d,d));}
float crease(float d,float width){d/=width;return bell(d*d);}
// Signed distance to the long bone of the upper jaw. It widens from the snout
// to a blunt paddle under the eye.
float maxilla(vec2 p){
  vec2 a=vec2(.462,.004),b=vec2(.360,-.042),d=b-a;
  float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);
  return length(p-a-t*d)-mix(.0075,.032,t*t);
}
// Edge of the cheek, down behind the eye and forward below the mouth.
float cheek(vec2 p){
  vec2 d=(p-vec2(.352,.002))/vec2(1.,1.30);
  return length(d)-.080-.0035*sin(41.*p.y+1.)-.0022*sin(97.*p.y);
}
// Relief of the head, in body lengths.
float form(vec2 p){
  float back=smoothstep(.030,-.030,p.x-.322),edge=cheek(p);
  float h=.0062*mound(p,vec2(.308,-.034),vec2(.052,.054));
  h+=.0085*mound(p,vec2(.374,.0865),vec2(.042,.012))+.0070*mound(p,vec2(.225,-.020),vec2(.030,.060));
  h-=.0060*mound(p,vec2(.408,.046),vec2(.024,.013))+.0050*mound(p,vec2(.292,.082),vec2(.026,.022));
  h+=back*(.0030*smoothstep(.007,-.006,edge)-.0013*crease(edge-.0015,.0045)*(.6+.4*sin(63.*p.y)));
  h-=back*.0007*crease(edge+.021+.004*sin(50.*p.y),.0055)*smoothstep(.03,-.03,p.y);
  // The jaw bone stands clear of the cheek and folds the skin above it.
  float bone=maxilla(p);
  h+=.0048*smoothstep(.005,-.010,bone)-.0020*crease(bone-.002,.0036)*smoothstep(.485,.44,p.x)-.0010*crease(bone+.0085,.0028)*smoothstep(.43,.39,p.x);
  vec2 e=p-vec2(.3825,.0545);
  float r=length(e);
  h-=.0014*crease(r-.0245-.10*e.x,.0026)*smoothstep(.014,-.012,e.x+.4*e.y);
  // Loose folds between the eye and the jaw, and under the chin.
  h-=.0009*crease(p.y-.018-.42*(p.x-.40)-.003*sin(60.*p.x),.0032)*mound(p,vec2(.408,.020),vec2(.030,.030));
  h-=.0010*crease(p.y+.060-.42*(p.x-.44)+.0020*sin(70.*p.x),.0040)*smoothstep(.375,.40,p.x);
  h-=.0014*crease(p.y+.104-.34*(p.x-.40),.0045)*mound(p,vec2(.395,-.105),vec2(.045,.030));
  return h;
}
void main(){
  // The far side of the closed body is always hidden. Skip its shading.
  if(part.x<.5&&!gl_FrontFacing)discard;
  // Only the part of the fish that touches the lens dissolves.
  float proximity=smoothstep(.20,.42,length(cameraPosition-P));
  if(proximity<1.&&fract(dot(gl_FragCoord.xy,vec2(.443,.743)))>=proximity)discard;
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  float side=q.z<0.?-1.:1.,kind=part.x,alpha=1.;
  if(kind>.5&&dot(n,v)<0.)n=-n;
  if(kind>6.5){
    float past=q.x-gill(q.y);
    alpha=smoothstep(-.8,.8,past/max(1e-5,fwidth(past)))*smoothstep(.086,.070,q.y);
    if(alpha<.06)discard;
  }
  // Slanting the pattern through the head joins both flanks without a seam.
  vec2 skin=q.xy+vec2(.71,.93)*q.z;
  float cloud=noise(skin*9.+4.),broad=noise(skin*23.),stain=noise(skin*67.),grain=noise(skin*310.);
  float sheen=.6,shade=1.,through=0.;
  vec3 slate=mix(vec3(.070,.076,.076),vec3(.158,.157,.142),.6*broad+.4*stain)*(.86+.28*grain);
  vec3 body;
  if(kind>4.5&&kind<5.5){
    // A dark, dull iris behind a clear cornea, sunk in a thick lid.
    vec2 e=(q.xy-vec2(.3825,.0545))/vec2(.0178,.0168);
    vec2 slope=vec2(dot(v,along),dot(v,above));
    vec2 inner=e+slope*.15*(1.-dot(e,e))-vec2(.03,-.02);
    float r=length(inner*vec2(.93,1.)),lid=length(e);
    float fibre=noise(vec2(atan(inner.y,inner.x)*6.,r*8.));
    vec3 iris=mix(vec3(.155,.126,.095),vec3(.42,.33,.22),fibre);
    iris=mix(iris,vec3(.68,.60,.43),smoothstep(.096,.012,abs(r-.425))*.9);
    iris*=1.-.62*smoothstep(-.15,.55,inner.y)-.25*smoothstep(.55,.72,r);
    iris=mix(iris,vec3(.006,.011,.014),smoothstep(.405,.365,r));
    vec3 socket=slate*(1.15+.5*smoothstep(.80,.92,lid)*smoothstep(1.02,.92,lid));
    body=mix(iris,socket,smoothstep(.70,.76,lid));
    shade=1.-.58*smoothstep(.15,.0,abs(lid-.73))-.22*smoothstep(.2,.7,e.y)*step(lid,.74);
    vec3 cornea=normalize(n+.55*(along*e.x+above*e.y)*step(lid,.73));
    float glint=smoothstep(.945,.99,dot(reflect(-v,cornea),normalize(vec3(-.25,1.,-.15))));
    body+=glint*vec3(.42,.54,.56)*smoothstep(.72,.62,lid);
    sheen=.35;
  }else if(kind>.5&&kind<4.5){
    float b=part.y,s=part.z;
    float spiny=kind>1.5&&kind<2.5&&q.y>0.?smoothstep(.555,.530,s):0.;
    float count=kind<1.5?17.:kind<2.5?(q.y>0.?22.:9.):kind<3.5?17.:6.;
    float fan=s*count+.21*sin(29.*s+kind)*b-.36*b*b*sin(4.*s);
    float ray=abs(fract(fan)-.5)*2.,fork=abs(fract(fan*2.+.5)-.5)*2.;
    float width=fwidth(fan);
    // Thick opaque skin over the rays. They only show where the web thins.
    float line=mix(smoothstep(.40,.95,ray),smoothstep(.30,.9,fork),(1.-spiny)*smoothstep(.35,.7,b));
    line=mix(line,.42,smoothstep(.20,.70,width));
    float ragged=noise(vec2(s*count*2.,3.+side)),worn=noise(vec2(s*6.,7.+side+kind));
    float blot=smoothstep(.52,.70,noise(skin*31.+kind*3.));
    body=mix(slate*.92,vec3(.275,.262,.225),(.20+.52*line)*smoothstep(.0,.5,b))*(1.-.42*blot*(1.-.5*b));
    if(kind<1.5){
      float reach=smoothstep(.46,.04,b+.22*(broad-.5)+.16*(stain-.5)+.06*(ray-.5));
      body=mix(body,mix(slate*1.15,vec3(.215,.206,.178),.35+.4*stain),reach);
    }
    body*=1.-.22*smoothstep(.55,.97,b);
    if(kind>2.5&&kind<3.5){
      // Light catches the splayed rays and the tips of the web.
      float rib=(.30+.33*line)*(.2+.9*ragged+.55*stain)*smoothstep(.06,.85,b);
      body+=vec3(.18,.195,.195)*rib;
    }
    if(kind>3.5)body=mix(body,vec3(.33,.32,.28),.30*(1.-b));
    // A thin, broken pale border.
    body+=vec3(.14,.145,.135)*smoothstep(.93,.985,b+.02*ragged)*worn*(1.-spiny);
    through=(.06+.26*smoothstep(.45,1.,b))*(1.-.75*line);
    float notch=mix(.020*worn+.012*ragged,.17*(1.-line*line)*(.5+.9*worn),spiny);
    alpha=1.-smoothstep(.972-notch,1.004-notch,b);
    if(alpha<.06)discard;
    n=normalize(n+along*.12*(line-.4)*(1.-smoothstep(.2,.7,width)));
    shade=mix(kind<1.5?.92:.55,1.,smoothstep(0.,.30,b));
    sheen=.45;
  }else{
    float x=q.x,y=q.y,g=part.z;
    if(kind>6.5)g=y+.005;
    float lining=kind<.5?smoothstep(.02,.5,part.y):0.;
    // Dark over the back, brown grey on the flank and a paler belly. The
    // borders wander so there is no line between them.
    float depth=g+.052*(cloud-.5)+.030*(broad-.5)+.018*(stain-.5);
    float back=smoothstep(-.020,.165,depth),under=smoothstep(-.055,-.165,depth);
    vec3 flankTone=mix(vec3(.235,.224,.192),vec3(.440,.412,.345),.55*broad+.30*stain+.15*grain);
    body=mix(flankTone,slate*.95,.90*back);
    body=mix(body,mix(vec3(.50,.48,.42),vec3(.70,.675,.60),.6*stain+.4*broad),.86*under);
    // Broad, vague saddles behind the shoulder.
    float saddle=smoothstep(.30,.95,.5+.5*sin(31.*x+2.4*cloud+.8*side))*smoothstep(-.10,.05,g);
    body*=1.-.36*saddle*smoothstep(.27,.16,x);

    // Large irregular spots in loose rows. Neighbours merge, some are
    // missing, and each side of the fish carries its own arrangement.
    float wide=fwidth(x);
    float ridge=smoothstep(.004,.026,abs(q.z));
    float ragged=noise(skin.yx*43.+2.);
    vec2 wander=.030*(vec2(broad,1.-cloud)-.5)+.013*(vec2(ragged,stain)-.5);
    vec2 field=(vec2(x,g)+wander)/vec2(.066,.052)+side*vec2(7.3,3.1);
    vec2 base=floor(field-.5);
    float spot=0.;
    for(int i=0;i<4;i++){
      vec2 cell=base+vec2(i&1,i>>1);
      float seed=hash(cell+3.),more=hash(cell+17.);
      vec2 d=field-cell-.5-.62*(fract(vec2(seed,more)*vec2(57.3,91.7))-.5);
      d*=vec2(.72+.6*more,1.2-.4*more);
      float size=.10+.29*seed*seed+.08*more;
      spot=max(spot,smoothstep(size+.10,size-.11,length(d)+.20*(stain-.5)+.05*(grain-.5))*step(.22,more)*(.50+.50*seed));
    }
    // The tail root darkens towards the fan.
    body=mix(body,slate*1.25,.72*smoothstep(-.255,-.355,x+.05*(broad-.5)+.03*(stain-.5)));
    float headward=smoothstep(.17,.27,x);
    spot*=smoothstep(-.170,-.085,g)*(1.-.80*headward)*ridge*(1.-lining);
    // Small freckles between them, denser on the cheek and shoulder.
    float fleck=smoothstep(.56,.76,.58*noise(skin*83.+vec2(2.,9.*side))+.27*ragged+.15*grain)*smoothstep(-.15,-.05,g);
    float pale=smoothstep(.46,.78,.62*(1.-ragged)+.38*stain)*(1.-spot);
    // Broken silver flashes on the flank and cheek, fading under the belly.
    float silver=smoothstep(.54,.79,.39*grain+.38*stain+.23*ragged);
    body*=1.+(.36*pale+.32*silver*ridge*(1.-under))*(1.-.45*back);
    body=mix(body,vec3(.032,.036,.037)*(.7+.6*grain),bold*(.86*spot+.42*fleck*(1.-spot)*(.4+.6*headward)));

    // Small rough scales, lost at a distance and under the thick head skin.
    vec2 plate=vec2(x/.0064,g/.0049)+1.5*(vec2(broad,cloud)-.5)+.40*(vec2(stain,ragged)-.5);
    float sharp=1.-smoothstep(.26,.66,max(fwidth(plate.x),fwidth(plate.y)));
    float cover=kind>6.5?0.:smoothstep(.0,.03,gill(y)-x)*sharp;
    if(cover>0.){
      vec3 cell=scale(plate);
      float seed=hash(cell.yz+19.*side),worn=.18+1.25*smoothstep(.22,.80,broad*.6+.4*ragged);
      float overlap=smoothstep(.20,1.20,cell.x+.4*(grain-.5))*worn,rim=smoothstep(.34,.0,cell.x)*worn;
      body*=1.-cover*(.30*overlap-.17*rim-.24*(seed-.5));
      n=normalize(n-cover*(along*(.20*overlap-.24*rim)+above*.10*(fract(plate.y)-.5)));
    }
    // Lateral line, arched over the pectoral.
    float arch=y-.052-.050*smoothstep(-.26,.14,x)+.30*max(0.,x-.10);
    float pores=.55+.45*sin(x*720.);
    float lateral=crease(arch-.003*(broad-.5),.0021)*smoothstep(.20,.17,x)*smoothstep(-.36,-.30,x);
    body+=lateral*vec3(.070,.070,.062)*mix(.6,pores,sharp);

    if(x>.13){
      vec2 at=vec2(x,y);
      float front=smoothstep(.13,.20,x)*(1.-lining);
      float ahead=max(step(6.5,kind),smoothstep(-.001,.001,x-gill(y)));
      float here=0.;
      vec2 slope=vec2(0.);
      if(front*ahead>.01){
        here=form(at);
        slope=(vec2(form(at+vec2(.0012,0.)),form(at+vec2(0.,.0012)))-here)/.0012;
      }
      vec2 rough=vec2(0.);
      #ifndef COARSE
        // Loose skin and pores, only where they cover a few pixels.
        float near_=1.-smoothstep(.12,.45,150.*wide);
        rough=.17*(ragged-vec2(noise(skin.yx*43.+vec2(2.3,2.6)),noise(skin.yx*43.+vec2(2.9,2.3))));
        if(near_>0.)rough+=.16*near_*(stain-vec2(noise(skin*67.+vec2(.5,0.)),noise(skin*67.+vec2(0.,.5))));
      #endif
      n=normalize(n-front*ahead*(along*(slope.x-rough.x)+above*(slope.y-rough.y)));
      // Raised skin is worn paler and the folds keep their pigment.
      body*=1.+front*ahead*clamp(30.*here,-.42,.13);
      // A dusky head with a mottled, lighter jaw.
      float mouth=-.0765+.575*(x-.363);
      float chin=smoothstep(.004,-.016,y-mouth+.006*(stain-.5))*smoothstep(.27,.37,x);
      vec3 jawTone=mix(vec3(.36,.345,.30),vec3(.74,.72,.66),.55*stain+.45*broad);
      jawTone=mix(jawTone,slate,.78*smoothstep(.44,.68,.6*ragged+.4*(1.-stain)));
      body=mix(body,jawTone,.77*chin*ahead);
      // Silvery scuffs on the upper edge of the maxilla, below the eye.
      float wear=crease(maxilla(at)+.005+.005*(stain-.5),.006)*smoothstep(.418,.358,x)*smoothstep(-.070,-.025,y);
      body+=vec3(.33,.33,.30)*wear*(.16+silver+.25*grain);
      // Dark bands run back from the eye.
      vec2 e=at-vec2(.3825,.0545);
      float turn=atan(e.y,-e.x),far=length(e);
      float band=crease(turn+.42,.16)+.8*crease(turn+1.15,.17);
      body*=1.-.42*band*smoothstep(.016,.028,far)*smoothstep(.115,.050,far)*ahead;
      // Fleshy lips, thicker towards the front.
      float upper=smoothstep(.0205,.0165,abs(y-mouth-.0105))*smoothstep(.352,.372,x)*(1.-jaw);
      body=mix(body,vec3(.150,.132,.110)*(.8+.5*stain),.55*upper);
      shade*=1.-.45*smoothstep(.0065,.0,abs(y-mouth))*smoothstep(.350,.368,x)*(1.-.6*jaw);
      shade*=1.-.62*smoothstep(.0130,.0010,abs(y-mouth-.001))*smoothstep(.345,.366,x)*smoothstep(.440,.372,x);
      // The rim of the lower lip is dusky, with worn patches.
      float rim=smoothstep(.030,.017,abs(y-mouth+.018))*jaw*smoothstep(.37,.40,x);
      body=mix(body,vec3(.175,.16,.14)*(.65+.82*stain+.3*grain),.76*rim);
      vec2 nostril=(at-vec2(.4165,.0475))*vec2(1.,1.25);
      vec2 second=(at-vec2(.4055,.0520))*vec2(1.,1.35);
      shade*=1.-.80*smoothstep(.0036,.0016,length(nostril))-.70*smoothstep(.0034,.0014,length(second));
      body+=.05*crease(length(nostril)-.0046,.0011);
      // Shadow under the brow and around the eye.
      shade*=.74+.26*smoothstep(.0165,.030,far);
      // The gill cover lifts off a dark slit.
      float gap=gill(y)-x,slit=smoothstep(.100,.070,y)*smoothstep(-.158,-.120,y);
      if(kind<6.5)shade*=1.-.66*slit*step(0.,gap)*smoothstep(.020,.0,gap);
      else body+=vec3(.115,.114,.107)*(.28+1.5*silver)*smoothstep(.011,.001,-gap)*smoothstep(.080,.050,y);
    }
    // Shade in the pit of the pectoral and along the fin bases.
    float pit=length((vec2(x,y)-vec2(.146,-.072))*vec2(1.,.8));
    shade*=1.-.34*smoothstep(.060,.010,pit)*step(kind,.5);
    // A broken rim of light inside the lips falls off towards the throat.
    vec3 flesh=mix(vec3(.145,.083,.077),vec3(.31,.225,.20),.52*stain+.48*broad);
    flesh+=.125*crease(x-.472+.010*(stain-.5),.009);
    body=mix(body,flesh,lining);
    shade*=1.-lining*mix(.91,.34,smoothstep(.40,.485,x));
    sheen=(1.-lining)*mix(.55,1.,back)*(1.-.45*spot);
  }

  // Broad light from the surface, a weak return from the reef and the soft
  // reflection of open water at the edge. The trunk shades its own belly.
  float sky=.5+.5*n.y;
  float key=max(0.,dot(n,normalize(vec3(-.47,1.,-.26)))*.66+.34);
  vec3 light=mix(vec3(.285,.375,.400),vec3(1.0,1.06,1.03),sky*sky*(3.-2.*sky))+vec3(.62,.60,.52)*key*key;
  light+=(.17*caustic(P)+.24*sunPatch(P))*smoothstep(.25,1.,sky);
  vec3 col=body*light*shade;
  float facing=max(0.,dot(n,v)),edgeLight=pow(1.-facing,3.);
  vec3 halfway=normalize(v+normalize(vec3(-.30,1.,-.20)));
  float gloss=pow(max(0.,dot(n,halfway)),11.);
  col+=sheen*shade*(vec3(.050,.110,.132)*edgeLight*(.20+.80*sky)+vec3(.016,.046,.058)*smoothstep(.42,1.,sky)
    +vec3(.062,.082,.084)*gloss*(.5+grain));
  if(through>0.){
    vec3 open=deep(-v)*1.10+tint*.04;
    col=mix(col,open,through);
  }
  col*=mix(vec3(.66,.88,.94),vec3(1.),smoothstep(.0,.71,lamp(P)))*(1.-.75*dusk);
  col+=body*shade*lamp(P)*(.30+.70*facing);
  gl_FragColor=vec4(fogMix(col,P),alpha);
}`

// travel advances the tail beat with the distance swum, on top of the clock.
export function seaBass(world, parent: T.Object3D, fishTime: T.IUniform<number>,
  turning: T.IUniform<number> = { value: 0 }, travel: T.IUniform<number> = { value: 0 }) {
  const bass = new T.Mesh(giantBass(world.low), new T.ShaderMaterial({
    uniforms: { ...world.sea.u, fishTime, turning, travel }, vertexShader, fragmentShader, side: T.DoubleSide,
    defines: world.low ? { COARSE: true } : {},
    // Fin edges and the gill margin are cut with the antialiasing samples.
    alphaToCoverage: true,
  }))
  bass.name = 'Giant sea bass'
  bass.scale.setScalar(1.37)
  bass.userData.girth = { half: [.5, .23, .2], pace: .64 }
  parent.add(bass)
  return bass
}

export function bassPortrait(world, root: T.Group) {
  // Alarm can speed up a subject's stroke without speeding up the caustics.
  const clock = { value: 0 }, turning = { value: 0 }
  seaBass(world, root, clock, turning)
  return (t: number, bank = 0) => {
    clock.value = t
    turning.value = .72 * bank
  }
}
