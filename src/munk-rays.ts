import { visit } from './visitors.ts'
import { chance } from './team-plan.ts'
import * as T from 'three'
import { giveWay } from './fish-motion.ts'
import { common } from './ocean.ts'

const { sin, cos, sqrt, PI } = Math

// Mobula munkiana. Disc width is one local unit. The head projects
// beyond the pectorals, with short rolled cephalic fins and no spine.
// https://www.mantatrust.org/mobula-munkiana
// https://biogeodb.stri.si.edu/sftep/en/thefishes/species/271
//
// Half span, leading and trailing edges, half thickness. The leading
// edge leaves the head almost square and curls back to a swept tip. The
// trailing edge is hollow all the way in to the root of the tail.
const outline = [
  [0,.222,-.262,.057], [.045,.220,-.257,.054], [.078,.209,-.243,.046],
  [.098,.176,-.229,.038], [.118,.150,-.214,.031], [.15,.133,-.191,.026],
  [.19,.117,-.165,.022], [.23,.101,-.142,.019], [.27,.083,-.124,.016],
  [.31,.062,-.110,.0135], [.35,.037,-.101,.0115], [.39,.007,-.096,.009],
  [.43,-.028,-.097,.0068], [.465,-.063,-.104,.0045], [.5,-.114,-.122,.001],
]
// Chord fraction and height around one section, nose first. A blunt
// leading edge, the deepest point well forward and a thin rear margin.
const fine = [[1,0],[.962,.54],[.81,.92],[.56,1],[.22,.42],[0,0],[.22,-.40],[.56,-.88],[.81,-.86],[.955,-.56]]
const coarse = [[1,0],[.87,.80],[.45,.96],[0,0],[.45,-.86],[.87,-.76]]

function munkiana(low: boolean) {
  const positions: number[] = [], coat: number[] = [], indices: number[] = []
  function point(x: number, y: number, z: number, type: number, side = 0) {
    // The signed coordinate keeps the countershading attached to each
    // anatomical surface, including the almost transparent wing edges.
    coat.push(type, side)
    return positions.push(x,y,z)/3 - 1
  }
  function face(a: number, b: number, c: number, flip = false) {
    indices.push(a, flip ? c : b, flip ? b : c)
  }
  function join(start: number, n: number, open = false, flip = false) {
    for (let j=0; j<(open ? n-1 : n); j++) {
      const a=start+j, b=start+(j+1)%n
      face(a-n,b-n,b,flip)
      face(a-n,b,a,flip)
    }
  }
  const chords=low ? [0,1,2,4,5,7,9,11,13,14].map(i=>outline[i]) : outline
  const section=low ? coarse : fine
  const extent=chords.length-1, steps=section.length
  for (let k=-extent; k<=extent; k++) {
    const [z,front,rear,h]=chords[Math.abs(k)]
    const start=positions.length/3
    for (const [u,v] of section) {
      // The crown stands above the wings and the underside stays flat.
      const y=h*v*(v>0 ? 1.08 : .84)+h*.16*u*(1-u)
      point(rear+u*(front-rear),y,Math.sign(k)*z,0,v)
    }
    if (k>-extent) join(start,steps)
  }
  const bodyVertices=positions.length/3
  for (const s of [-1,1]) {
    const flip=s<0
    // Each cephalic lobe is a blade rolled lengthwise into a horn. The
    // outer lip overlaps the roll underneath and the tip closes softly.
    // The first ring is buried in the corner of the head.
    const rings=low ? [-.2,.55,1] : [-.3,.16,.62,.91,1], width=low ? 5 : 8
    const girth=low ? [.8,.84,.07] : [.62,.98,.84,.52,.06]
    rings.forEach((t,k) => {
      const start=positions.length/3
      for (let j=0; j<width; j++) {
        const u=j/(width-1)
        const angle=(low ? 2*u-.75 : 2.39*u-.75)*PI
        const radius=girth[k]*(low ? 1 : .92+.09*u)
        const x=.180+.116*t-.012*(1-t)*cos(angle)
        const y=-.003-.022*t*t+.0235*radius*sin(angle)
        const z=.0755-.017*t*t+(.0178-.001*t)*radius*cos(angle)
        point(x,y,z*s,1,u)
      }
      if (k) join(start,width,true,!flip)
    })
    // Domed lateral eyes, set into the corner of the head.
    const sides=low ? 4 : 8
    const eye=point(.1665,.0025,s*.1155,2,0)
    for (const r of low ? [1] : [.62,1]) {
      const start=positions.length/3
      for (let j=0;j<sides;j++) {
        const a=j*2*PI/sides
        point(.1665+.0146*r*cos(a),.0025+.0132*r*sin(a),s*(.1155-.0185*r*r*r),2,r)
      }
      if (start===eye+1) {
        for (let j=0;j<sides;j++) face(eye,start+j,start+(j+1)%sides,flip)
      } else join(start,sides,false,!flip)
    }
    // Small rounded pelvic fins beside the tail, seen from both sides.
    for (const top of [true,false]) {
      const y=top ? .0012 : -.0012, side=top ? .6 : -.6
      const a=point(-.222,y,s*.010,3,side), b=point(-.224,y,s*.040,3,side)
      const c=point(-.268,y-.004,s*.039,3,side)
      face(a,c,b,flip===top)
      if (!low) face(a,point(-.283,y-.006,s*.024,3,side),c,flip===top)
    }
    // Low, swept dorsal at the very back of the disc.
    const fin=[[-.150,.022,.004],[-.196,.053,.003],[-.226,.069,0],[-.219,.036,.002],[-.238,.012,.002]]
      .map(([x,y,z])=>point(x,y,s*z,4,y))
    if (low) face(fin[0],fin[2],fin[4],flip)
    else {
      face(fin[0],fin[1],fin[3],flip)
      face(fin[1],fin[2],fin[3],flip)
      face(fin[0],fin[3],fin[4],flip)
    }
  }
  // A flexible whip, shorter than the disc is wide.
  const segments=low ? 7 : 10
  for (let k=0; k<=segments; k++) {
    const start=positions.length/3, t=k/segments
    const r=.0014+.0022*(1-t)+.0085*Math.exp(-9*t)
    for(let j=0;j<3;j++) {
      const a=PI/2+j*2*PI/3
      point(-.232-.64*t,.003*(1-t)+r*sin(a),r*cos(a),3,sin(a))
    }
    if (k) join(start,3)
  }
  const g=new T.BufferGeometry()
  const pos=new T.Float32BufferAttribute(positions,3)
  g.setAttribute('position',pos)
  g.setAttribute('coat',new T.Float32BufferAttribute(coat,2))
  g.setIndex(indices)
  g.computeVertexNormals()
  // Narrow outer chords and the thick chest share vertices. Average the
  // tangents across the rings so the widest triangles don't dictate gloss.
  const chord=new T.Vector3(), span=new T.Vector3(), p=new T.Vector3()
  for (let i=0; i<bodyVertices; i++) {
    const j=i%steps, row=i-j
    chord.fromBufferAttribute(pos,row+(j+1)%steps)
      .sub(p.fromBufferAttribute(pos,row+(j+steps-1)%steps))
    span.fromBufferAttribute(pos,i+steps<bodyVertices ? i+steps : i)
      .sub(p.fromBufferAttribute(pos,i<steps ? i : i-steps))
    chord.cross(span).normalize()
    // Both faces share the rear margin. A short normal there lets each
    // keep its own light right up to the edge.
    if (section[j][0]===0) chord.multiplyScalar(.12)
    g.attributes.normal.setXYZ(i,chord.x,chord.y,chord.z)
  }
  return g
}

// Each animal carries its phase, effort, turn and glide. The wave then
// runs outward along the wings and back from the leading edge.
const vertexShader=`
attribute vec2 coat;
attribute vec4 drive;
varying vec3 P,N,Q;
varying vec2 surface;
varying float range, shade, press;
void main(){
  vec3 p=position, n=normal;
  Q=p;
  surface=coat;
  shade=sin(float(gl_InstanceID)*1.82+.57);
  float s=sign(p.z), reach=abs(p.z)-.08;
  // Positive on the wing inside the turn, negative on the outer one.
  float inner=drive.z*s;
  press=0.;
  if(reach>0. && coat.x<.5){
    // Integrate the continuously bending span with three-point Gaussian
    // quadrature. The fourth sample gives its local orientation for shading.
    vec4 u=(reach/.42)*vec4(.112702,.5,.887298,1.);
    vec4 q=drive.x+2.7*p.x-1.95*u;
    vec4 phase=q-.33*sin(q);
    vec4 amp=u*(1.94-.94*u);
    float effort=drive.y*(1.-.2*inner);
    // The tips stay higher than the body between strokes. The inside wing
    // folds under through a turn while the outside one reaches up and over.
    vec4 angles=amp*(.1+drive.w-.4*inner+1.16*effort*sin(phase));
    vec4 c=cos(angles),b=sin(angles);
    vec3 lengthWeights=reach*vec3(.277778,.444444,.277778);
    p.yz=vec2(dot(lengthWeights,b.xyz)+p.y*c.w,
              s*(.08+dot(lengthWeights,c.xyz)-p.y*b.w));
    p.x-=u.w*u.w*(.05*inner+.022*effort*abs(b.w));
    // The trailing edge follows the leading edge through each reversal.
    // Correct the chordwise slope of the normal for that torsion too.
    vec3 slope=lengthWeights*3.13*effort*amp.xyz*cos(phase.xyz)*(1.-.33*cos(q.xyz));
    n.yz=mat2(c.w,s*b.w,-s*b.w,c.w)*n.yz;
    n.x-=n.y*dot(slope,c.xyz)-s*n.z*dot(slope,b.xyz);
    press=u.w*effort*cos(phase.w);
  }
  if(coat.x==1.){
    float tip=smoothstep(.199,.29,p.x);
    p.y+=tip*(.004*sin(.31*drive.x+1.8*s)-.006*abs(inner));
    p.z+=tip*(s*.003*cos(.24*drive.x)+.012*drive.z);
  }
  // The body rises as the wings press down. The tail smooths the heave
  // into a slow wave and swings along the path just taken.
  float whip=max(0.,-p.x-.232);
  float follow=drive.x-.5-5.4*whip;
  p.y+=drive.y*(-.034*sin(follow)*(1.-.5*whip)+.05*p.x*cos(drive.x-.4)*(1.-smoothstep(0.,.3,whip)));
  p.z+=whip*(.085*sin(.47*drive.x-5.*whip)+.42*whip*drive.z);
  P=(instanceMatrix*vec4(p,1.)).xyz;
  N=mat3(instanceMatrix)*n;
  range=distance(cameraPosition,P);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
`

const fragmentShader=`
${common}
varying vec3 P,N,Q;
varying vec2 surface;
varying float range, shade, press;
uniform float passage;
void main(){
  // Only the parts about to touch the lens dissolve.
  float strength=smoothstep(.0,2.8,min(passage,21.-passage))*smoothstep(.12,.30,range);
  if(strength<1. && hash(gl_FragCoord.xy)>strength)discard;
  vec3 view=normalize(cameraPosition-P), n=normalize(N);
  float z=abs(Q.z),x=Q.x,shell=surface.x;
  float grain=noise(Q.xz*vec2(210.,150.));
  float mottling=noise(Q.xz*19.+shade*3.);
  float cloud=noise(Q.xz*vec2(6.,8.)+shade*7.);
  // Each fold and slit fades to its average before it can shimmer.
  float fineness=fwidth(x)+fwidth(z);
  float upper=smoothstep(-.34,.14,surface.y+.16*(mottling-.5));

  // Slate with a mauve cast. A broad black collar crosses the shoulders
  // from one spiracle to the other, behind a slightly paler crown.
  vec3 back=mix(vec3(.186,.198,.236),vec3(.226,.196,.222),.5+.36*shade);
  back*=.80+.13*grain+.17*mottling+.20*cloud;
  float neck=x-.079-3.5*z*z+.010*(mottling-.5)+.006*(cloud-.5);
  float ends=1.-smoothstep(.088,.158,z);
  float collar=ends*smoothstep(-.052,-.008,neck)*(1.-smoothstep(.006,.024,neck));
  float crown=ends*smoothstep(.01,.045,neck);
  back*=1.-.72*collar;
  back*=1.+.30*crown+.16*ends*smoothstep(-.12,-.05,neck)*(1.-collar);
  // Wing muscle sweeps out from the shoulder in long shallow bundles.
  float sweep=x+.34*z;
  float bundle=sin(118.*sweep+17.*cloud+5.*mottling)*smoothstep(.1,.2,z)*(1.-smoothstep(.36,.47,z))*(1.-smoothstep(.006,.018,fineness));
  back*=1.+.035*bundle;
  float spiracle=length((vec2(x,z)-vec2(.139,.1))*vec2(.6,1.));
  back*=1.-.7*(1.-smoothstep(.002,.007,spiracle));

  // Clean white below, washed with ash toward the tips. Five pairs of
  // gill slits close in on the midline, each shorter than the one before.
  float ash=smoothstep(.235,.46,z+.05*(cloud-.5));
  ash=max(ash,.42*(1.-smoothstep(.0,.5,-surface.y))*smoothstep(.06,.2,z)*(1.-smoothstep(-.02,.06,x)));
  vec3 belly=mix(vec3(.93,.925,.885),vec3(.30,.325,.355),ash);
  belly*=.86+.05*grain+.07*mottling+.10*cloud;
  belly*=1.+.017*bundle-.10*smoothstep(-.02,-.2,x)*(1.-smoothstep(.02,.16,z));
  float relief=0.;
  if(shell<.5 && surface.y<.1){
    float row=(.128-x+.22*(z-.055))/.0265;
    float index=clamp(floor(row),0.,4.);
    float middle=.0635-.0052*index, half_=.0275-.0031*index;
    float u=(z-middle)/half_;
    float across=(row-index-.5+.16*u*u)*.0265;
    float inside=(1.-smoothstep(.74,1.04,abs(u)))*step(-.001,row)*step(row,5.);
    float soft=.0011+fineness*.7;
    float slit=(1.-smoothstep(.0008,.0014+soft,abs(across)))*(.0021/(.0011+soft));
    float flap=smoothstep(-.012,-.001,across)*(1.-smoothstep(-.001,.0015,across));
    belly*=1.-inside*(.80*min(1.,slit)+.17*flap);
    belly+=.05*inside*smoothstep(.0015,.003,across)*(1.-smoothstep(.003,.008,across));
    relief=inside*(flap-.8*slit)*(1.-smoothstep(.003,.009,fineness));
    // The mouth sits under the snout, behind a dusky upper lip.
    float lip=x-.186+2.3*z*z;
    float jaw=1.-smoothstep(.042,.060,z);
    belly*=1.-jaw*.72*(1.-smoothstep(.0006,.0030+soft,abs(lip)));
    belly*=1.-jaw*(.17*smoothstep(.004,.02,lip)+.16*smoothstep(-.02,-.002,lip)*(1.-step(0.,lip)));
    relief+=jaw*.7*smoothstep(-.012,-.002,lip)*(1.-smoothstep(-.002,.004,lip));
    // Paired hollows and a shallow keel give the broad chest some form.
    belly*=1.-.07*(1.-smoothstep(.0,.05,abs(z-.105-.12*x)));
  }
  vec3 c=mix(belly,back,upper);
  float thin=0.;
  if(shell<.5){
    // White reaches up behind the eye in a soft flame.
    vec3 patch_=(vec3(x,Q.y,z)-vec3(.143,-.004,.108))*vec3(.6,1.,1.);
    c=mix(c,vec3(.80,.81,.78),.8*(1.-smoothstep(.007,.019,length(patch_))));
    thin=(1.-smoothstep(.0,.36,abs(surface.y)))*smoothstep(.12,.3,z);
  }else if(shell<1.5){
    // Around the rolled lobe, dark on the outer face and pale inside.
    float u=surface.y;
    float outside=smoothstep(.10,.24,u)*(1.-smoothstep(.56,.74,u));
    outside=max(outside,smoothstep(.262,.296,x)*.85);
    outside=mix(smoothstep(-.012,.002,Q.y),outside,smoothstep(.186,.222,x));
    c=mix(vec3(.74,.75,.72)*(.9+.1*mottling),back*.86,outside);
    c*=1.-.62*(1.-smoothstep(.0,.05,u));
    c*=1.-.40*smoothstep(.93,.985,u);
  }else if(shell<2.5){
    vec2 d=(Q.xy-vec2(.1665,.0025))/vec2(.0146,.0132);
    float r=length(d);
    c=mix(vec3(.010,.012,.016),vec3(.115,.098,.076),smoothstep(.56,.64,r));
    c=mix(c,vec3(.03),smoothstep(.70,.76,r));
    c=mix(c,mix(vec3(.55,.56,.54),back,smoothstep(-.5,.25,d.y)),smoothstep(.86,.95,r));
  }else if(shell<3.5){
    c=mix(vec3(.50,.51,.50),back*.8,smoothstep(-.5,.3,surface.y));
    c=mix(c,back*.62,smoothstep(-.27,-.36,x));
  }else c=back*(1.04-5.*surface.y);

  // The sun reaches the back through moving water. The underside is lit
  // by the bright column around it and by light returned from the sand.
  vec3 key=normalize(vec3(-.47,1.,-.26));
  n.x+=.32*relief;
  float facing=max(0.,dot(n,view));
  float sun=max(0.,dot(n,key));
  float sky=.5+.5*n.y;
  float patch_=sunPatch(P);
  float dapple=sun>.02?caustic(P):0.;
  float rim=1.-facing; rim*=rim*rim;
  vec3 light=vec3(.86,.99,.97)*(.20+.36*sky*sky+sun*(.30+.24*patch_+.46*dapple));
  light+=vec3(.95,1.,.92)*(1.-sky)*(.61+.22*patch_);
  c*=light;
  // Sun shows through the thin trailing web when it stands overhead.
  c+=vec3(.36,.40,.33)*thin*(1.-sky)*(.42+.58*patch_);
  float glint=max(0.,dot(n,normalize(key+view)));
  glint*=glint; glint*=glint; glint*=glint;
  vec3 gloss=vec3(.62,.80,.77)*(.10*glint*(.55+.8*dapple)+.15*rim*sky+.025*press*sky);
  if(shell>1.5&&shell<2.5){
    float spark=max(0.,reflect(-view,n).y);
    spark*=spark; spark*=spark;
    gloss+=vec3(.7,.86,.82)*(.10*spark+.7*spark*spark*spark*spark);
  }
  c+=max(gloss,vec3(0.));
  float torch=lamp(P);
  c=c*(1.-1.05*dusk+.24*dusk*dusk)*mix(vec3(1.),vec3(.93,.96,.94),smoothstep(.1,.6,dusk))+c*torch*(.35+.5*facing);
  gl_FragColor=vec4(fogMix(c,P),1.);
}
`

// Broad V, in disc order from the leader. Each follower sits behind and
// beside the ray it watches, a little above or below it.
const spans=[1.16,1.02,1.11,.95,1.06]
const smooth=(x: number) => { x=Math.min(1,Math.max(0,x)); return x*x*(3-2*x) }

// A later school can follow the shelf from the opposite end. Keep the
// original crossing for the first encounter. The same passage must survive
// a seek without relying on the order in which frames were rendered.
function crossing(n: number, line: boolean) {
  const course=line ? .27 : .35
  const reverse=line && n%2!==0
  return {
    course: !n ? course : (reverse ? PI : 0) + course + (chance(n,331)-.5)*(line ? .24 : .16),
    // Cross farther from the rope on the return path. In the shallows,
    // later passes clear the three survey animals below them.
    x: line ? -3.67-(reverse ? .76 : 0) : -2.15+(n ? -1.55+1.4*chance(n,335) : 0),
    lift: !n ? 0 : line ? .44*(chance(n,332)-.5) : 1.26+.22*chance(n,332),
    bend: !n ? 0 : (line ? 1.9 : .95)*(chance(n,333)-.5),
    cruise: line || !n ? 1 : .919+.026*chance(n,336),
    rhythm: !n ? 0 : 2*PI*chance(n,334)
  }
}

// The whole school is a function of the clock, so a replay can seek.
// The turn starts with the leader and travels back through the ranks.
function formation(t: number, line: boolean, out: T.Vector3[], path: ReturnType<typeof crossing>) {
  const travel=(t-(line?8.45:7))*path.cruise, course=path.course
  const c=cos(course), s=sin(course)
  for (let i=0; i<spans.length; i++) {
    const rank=(i+1)>>1, side=i%2?1:-1
    const ahead=travel*1.13-rank*1.13+.10*sin(.71*t+i*1.9)
    const drift=.17*sin(.43*t+i*2.31)
    const across=side*rank*1.14+drift-.74*cos(.385*ahead+path.bend)+.42
    out[i].set(path.x+across*c+ahead*s,
      (line?-2.8-.186*side*rank:-3.99-.234*side*rank)+.15*cos(i*2.9+.51*t)+.158*sin(.42*ahead)+path.lift,
      ahead*c-across*s)
  }
  spread(out)
}

// Neighbours ease apart before their wingtips can meet.
function spread(out: T.Vector3[]) {
  for (let i=1; i<spans.length; i++) for (let j=0; j<i; j++) {
    const a=out[i], b=out[j]
    const x=a.x-b.x, y=a.y-b.y, z=a.z-b.z, r=sqrt(x*x+y*y+z*z)
    if (r>=1.72) continue
    const near=1-r/1.72, push=.62*near*near/r
    a.x+=x*push; a.y+=y*push; a.z+=z*push
    b.x-=x*push*.4; b.y-=y*push*.4; b.z-=z*push*.4
  }
}

// A short, reproducible transit by five individuals in loose echelon.
// Neither the album nor its subject clock depends on this encounter.
export function munkPass(w, target: number) {
  const passage={value:0}
  // The high contrast underside carries a little farther than the sand.
  const fog={ get value() { return (w.sea.u.fog?.value ?? .24)*.72 } }
  const geometry=munkiana(w.low)
  const drive=new T.InstancedBufferAttribute(new Float32Array(4*spans.length),4)
  drive.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('drive',drive)
  const school=new T.InstancedMesh(geometry,new T.ShaderMaterial({
    uniforms:{...w.sea.u,passage,fog}, vertexShader, fragmentShader,
  }),spans.length)
  school.instanceMatrix.setUsage(T.DynamicDrawUsage)
  school.name=munkName
  school.userData.body={half:[.36,.12,.5],pace:1.13}
  school.frustumCulled=false
  school.visible=false
  w.scene.add(school)
  // The five fly as one loose sheet, tilted across the V. A lens goes over or
  // under all of them and never threads its way between the wingtips.
  const sheet=new T.Object3D()
  sheet.userData={girth:{half:[2.25,.46,3.4],pace:1.13},formation:true}
  school.add(sheet)
  const pose=new T.Object3D()
  const row=() => spans.map(()=>new T.Vector3())
  const now=row(), next=row(), soon=row(), later=row()
  // A swimmer may go anywhere. The rays bank around one like large animals do.
  const yielding=w.swimmer && giveWay(w,spans.length,.35)
  // A film may turn and shift the whole flight, to lead it over a diver. Play
  // never does, because its lenses know the path beside the line.
  let passageNo=0, path=crossing(0,!!target)
  const fly=(t: number, out: T.Vector3[]) => {
    formation(t,!!target,out,path)
    if(school.userData.lead) for(const p of out) p.applyMatrix4(school.userData.lead)
  }
  return (time: number) => {
    // On a planned dive the middle of the passage falls on the visit.
    const met=visit(w,'rays')
    const t=passage.value=met ? 10.5+met.now : time%149-(target===15 ? 24 : 12)
    school.visible=met!==null&&t>0&&t<21
    if(!school.visible) return
    const n=met ? met.crossing ?? 0 : Math.floor(time/149)
    if(n!==passageNo) {
      path=crossing(n,!!target)
      passageNo=n
    }
    fly(t,now)
    fly(t+.02,next)
    fly(t+.40,soon)
    fly(t+.80,later)
    // On a dive line they leave more room for the safety diver.
    if(met) for(const row of [now,next,soon,later]) for(const p of row) p.x-=.8
    sheet.position.set(0,0,0)
    for(const p of now) sheet.position.addScaledVector(p,1/now.length)
    sheet.rotation.set(-Math.atan((target?.186:.234)/1.14),path.course-PI/2,0,'YZX')
    for(let i=0; i<spans.length; i++) next[i].sub(now[i])
    yielding?.begin(t)
    const steered=yielding && now.map((p,i)=>yielding.steer(i,p,next[i].multiplyScalar(5/3),i%2 ? 1 : -1,1.3))
    if(steered) for(let k=0; k<2; k++) spread(now)
    for(let i=0; i<spans.length; i++) {
      const rank=(i+1)>>1, p=now[i], v=next[i]
      const flat=Math.hypot(v.x,v.z)
      // Lean ahead of the turn. The heading change over the next moment
      // sets the bank and folds the wing on the inside.
      const a=soon[i], b=later[i]
      const ux=b.x-a.x, uz=b.z-a.z
      const change=steered ? -.6*steered[i].turn : (v.x*uz-v.z*ux)/(flat*Math.hypot(ux,uz))
      const turn=Math.tanh(change*8.2)
      // Followers catch the beat of the ray ahead one rank late and
      // wander a little around it. Hard strokes alternate with glides.
      const beat=2.86*t+path.rhythm+.42*sin(.61*t)-rank*1.02+(i%2 ? .34 : -.2)
        +.42*sin(.37*t+i*2.13)+(i ? 0 : .2)
      const bout=smooth(.62+.78*sin(.57*t+path.rhythm-.46*rank+i*.83+2.35))
      const effort=Math.min(1,.36+.62*bout+(steered ? .3*steered[i].drift.length() : 0))
      drive.setXYZW(i,beat,effort,turn,.17*(1-bout))
      pose.position.copy(p)
      pose.scale.setScalar(spans[i])
      pose.rotation.set(.52*turn+.05*sin(.66*t+i*2.1),Math.atan2(-v.z,v.x),Math.atan2(v.y,flat),'YZX')
      pose.updateMatrix()
      school.setMatrixAt(i,pose.matrix)
    }
    school.instanceMatrix.needsUpdate=true
    drive.needsUpdate=true
  }
}

export const munkName = 'Munk’s pygmy devil rays'

// Label the passing visitors only when the lens actually catches them.
// Ambient animals never take over the three scored survey slots.
export function passingSchool(scene:T.Scene) {
  const school = scene.getObjectByName(munkName)
  if (!(school instanceof T.InstancedMesh)) return null
  const point = new T.Vector3(), matrix = new T.Matrix4()
  return (camera:T.Camera, range:number) => {
    if (!school.visible) return false
    const t = school.material.uniforms.passage.value
    if (t < 2 || t > 19) return false
    for (let i=0;i<school.count;i++) {
      school.getMatrixAt(i,matrix)
      point.setFromMatrixPosition(matrix)
      const distance=point.distanceTo(camera.position)
      if (distance < 1 || distance > range) continue
      point.project(camera)
      if (point.z > 0 && point.z < 1 && Math.abs(point.x)<.89 && Math.abs(point.y)<.64) return true
    }
    return false
  }
}
