import * as T from 'three'
import { common, diffuseCaustic, mesh, V } from './ocean.ts'
import { chart, coatMap } from './leopard-coat.ts'
const { PI, abs, sin, cos, sqrt, exp, max, min } = Math

// Triakis semifasciata. +X towards the short, rounded snout. Build every
// fin in body space so skin markings and tail movement cross the joins.
// NOAA's central California specimen, including the underside of the jaw
// https://library.oarcloud.noaa.gov/noaa_documents.lib/NOAA_historic_documents/Bureau_Commercial_Fisheries/circular/circular_271.pdf#page=34
// The eye sits high on the side of the head. Centre, tilt and half extents.
const EYE = { x: .770, y: .022, tilt: .04, long: .0170, high: .0168 }
function geometry(low: boolean) {
  const points: number[] = [], parts: number[] = [], sections: number[] = [], triangles: number[] = []
  // Distance in metres from the ridge of the back, following the skin down
  // the flank. It is negative up a dorsal fin. The coat is drawn in it.
  const girths: number[] = []
  function rings(part: number, rows: number, sides: number, point: (u: number, a: number) => number[]) {
    const from = points.length/3, start = triangles.length
    for (let i=0;i<=rows;i++) {
      const base = points.length/3
      for (let j=0;j<sides;j++) {
        const [x,y,z,level=0,girth=0]=point(i/rows, 2*PI*j/sides)
        points.push(x,y,z)
        sections.push(level)
        girths.push(girth)
        parts.push(part)
        const p=base+j, q=base+(j+1)%sides
        if (i) triangles.push(p-sides,q-sides,p, p,q-sides,q)
      }
    }
    // Every part is a closed shell. Wind it outwards, including the fins
    // mirrored to the other side, so a silhouette never shows an inner face.
    let volume=0
    const a=V(), b=V(), c=V(), at=(v: T.Vector3,i: number) => v.fromArray(points,3*triangles[i])
    for (let i=start;i<triangles.length;i+=3) volume+=at(a,i).dot(at(b,i+1).cross(at(c,i+2)))
    if (volume<0) for (let i=start;i<triangles.length;i+=3)
      [triangles[i],triangles[i+1]]=[triangles[i+1],triangles[i]]
    return from
  }
  // Lengths are fractions of the total measured along the profile of the
  // local animals, 2.5 units from the snout to the tip of the tail.
  // https://wildlife.ca.gov/Conservation/Marine/MPAs/San-Diego-Scripps-Coastal-Matlahuayl
  // section.x is the signed height relative to the trunk midline. This
  // keeps the pattern wrapped around even the thinnest part of the tail.
  const stations = [
    [-1.13,.001,.003,.03],[-1.07,.024,.042,.018],[-.985,.037,.053,.004],
    [-.86,.046,.061,-.004],[-.77,.056,.070,-.008],[-.60,.082,.094,-.012],
    [-.40,.118,.130,-.008],[-.23,.143,.162,.002],[0,.167,.187,.012],
    // A level wedge: straight along the crown, the jaw rising to a snout
    // that ends on a line with the eye.
    [.175,.170,.183,.015],[.32,.166,.174,.012],[.455,.158,.162,.009],
    [.564,.151,.151,.003],[.66,.138,.133,-.003],[.74,.124,.108,-.006],
    [.798,.108,.083,-.004],[.846,.087,.060,.000],[.88,.064,.040,.005],
    [.9,.038,.023,.009],[.907,.001,.001,.010],
  ]
  const spline=(rows:number[][],k:number,f:number) => rows[k].map((p,i) => {
    const q=rows[Math.min(k+1,rows.length-1)][i]
    const m=.5*(q-rows[Math.max(0,k-1)][i])
    const n=.5*(rows[Math.min(k+2,rows.length-1)][i]-p)
    return p+f*(m+f*(3*(q-p)-2*m-n+f*(2*(p-q)+m+n)))
  })
  const bump=(u:number,at:number,width:number) => exp(-(((u-at)/width)**2))
  // One cross section: its place and size, and how strongly each feature of
  // the head shows there. Most points share a section with the one before.
  let cut=-1, ring: number[]=[]
  function trunkAt(j: number) {
    if (j===cut) return ring
    const k=min(stations.length-1,Math.floor(j)), [x,w,h,y]=spline(stations,k,j-k)
    cut=j
    // A shelf of bone over the eye, the jaw muscle behind and below it and
    // the gill chamber swelling ahead of the pectoral root.
    return ring=[x,w,h,y,T.MathUtils.smoothstep(x,.38,.76),.0095*bump(x,.768,.085),.0075*bump(x,.655,.062),
      .0065*bump(x,.460,.072),-.0050*bump(x,.690,.040),-.0045*bump(x,.775,.060)]
  }
  // The skin of the trunk, by section and by angle from the ridge.
  function trunk(j: number, a: number) {
    const [x,w,h,y,flat,shelf,muscle,gills,hollow,level]=trunkAt(j), c=cos(a), s=sin(a)
    const brow=shelf*bump(c,.55,.24), jaw=muscle*bump(c,-.22,.42)
    const chamber=gills*bump(c,-.35,.42), temple=hollow*bump(c,.30,.20)
    // Round out the cheek below the eye, bringing the jaw up into
    // the mouth fissure on the underside of the flattened rostrum.
    const crease=c<0 ? -.008*c*bump(x,.783-5.5*(w*s)**2,.019) : 0
    // The crown is level between the brows.
    const crown=level*max(0,c)**7
    return [x,y+h*c*(1+.13*flat*s*s)+crease+crown,w*s*(1+.2*flat*c*c)+(brow+jaw+chamber+temple)*Math.sign(s)*min(1,abs(s)*2.5),c]
  }
  const metres=(p: number[],q: number[]) => Math.hypot((p[1]-q[1])*.471,(p[2]-q[2])*.535)
  function skin(j: number, a: number) {
    const p=trunk(j,a), way=min(a,2*PI-a)
    let girth=0
    for (let i=0,q=trunk(j,0);i<8;i++) {
      const next=trunk(j,way*(i+1)/8)
      girth+=metres(q,next)
      q=next
    }
    return [...p,girth]
  }
  const sections3=stations.length-1
  // Spend the rows where the outline turns, above all on the head.
  const steps=Array.from({length:sections3},(_,k) => low ? (k>11?2:1) : k<3?2:k>11?4:3)
  const stops=steps.flatMap((n,k) => Array.from({length:n},(_,i) => k+i/n)).concat(sections3)
  rings(0, stops.length-1, low?18:28, (u,a) => skin(stops[Math.round(u*(stops.length-1))],a))
  // Find the section that passes through x.
  const section=(x: number) => {
    let a=0, b=sections3
    for (let i=0;i<24;i++) {
      const m=(a+b)/2
      if (trunkAt(m)[0]<x) a=m; else b=m
    }
    return a
  }
  const ridge=(x: number) => trunk(section(x),0)[1]
  // Each fin follows its own leading and trailing edge from root to tip.
  // The section is a teardrop, thickest a third of the way back. level is
  // the height above the skin, so markings can climb out of the trunk.
  const fin=(y:number,height:number,thick:number,
    lead:(u:number)=>number, trail:(u:number)=>number, rows=low?9:20) =>
    rings(1,rows,low?6:8,(v,a)=>{
      const u=1-(1-v)**1.35, front=lead(u), rear=trail(u), c=cos(a)
      const half=.5*(front-rear)*sqrt(1-u**6)
      const x=.5*(front+rear)+half*c, top=y+height*u
      const above=height>0 ? top-ridge(x) : -max(.0001,abs(top+.078))
      return [x, top, thick*(1-.8*u)*(.62+.38*c)*sin(a), above, -.471*above]
    })
  // The first dorsal starts behind the pectoral insertion. Its rear edge
  // drops straight down from a blunt apex to a short free tip.
  fin(.13,.325,.034,u=>.19-.262*u+.030*sin(PI*u),
    u=>-.163+.050*sin(PI*u)-.060*bump(u,.185,.15))
  fin(.025,.236,.024,u=>-.585-.236*u+.018*sin(PI*u),
    u=>-.885+.068*sin(PI*u)-.050*bump(u,.16,.15))
  fin(-.05,-.146,.019,u=>-.70-.175*u+.012*sin(PI*u),
    u=>-.905+.050*sin(PI*u)-.030*bump(u,.17,.15),low?6:12)

  // One blade carries the spine into the upper caudal lobe. Below it are
  // the short ventral lobe, the long web, a notch and the broad, cut-off
  // terminal lobe. Rows: distance back, depth below the spine.
  const caudal=[
    [0,.040],[.045,.066],[.10,.143],[.145,.196],[.172,.204],[.20,.186],[.25,.128],
    [.32,.099],[.42,.087],[.54,.080],[.64,.074],[.72,.067],[.755,.046],[.785,.050],
    [.832,.070],[.868,.090],[.902,.080],[.940,.053],[.975,.025],[1,.001],
  ]
  rings(1,(caudal.length-1)*(low?1:2),low?6:10,(v,a)=>{
    const j=v*(caudal.length-1), k=Math.floor(j)
    const [u,depth]=spline(caudal,k,j-k), below=.5-.5*cos(a)
    const top=.035*(1-.62*u)*sqrt(1-u**8)
    return [-.97-.62*u-(.47-.25*u)*depth*below,
      .006+.235*u**1.08+top-(top+depth)*below,
      (.031*(1-u)**1.4+.0045)*(1-.68*below)*sin(a), -4-below, .50*(top+depth)*below]
  })

  const lids: { from: number; count: number; normals: number[] }[] = []
  for(const side of [-1,1]){
    // Broad pectorals with a blunt tip, their outline fitted to the profile
    // photograph through its own wide lens. The base climbs from the belly
    // line at the front to a square inner corner at the rear.
    rings(2,low?11:18,low?8:12,(v,a)=>{
      const u=1-(1-v)**1.6, c=cos(a)
      const front=.460-.270*u**.9+.006*sin(PI*u)
      const rear=.105+.014*u+.048*sin(PI*u)+.12*max(0,1-u/.22)**2
      const half=.5*(front-rear)*sqrt(1-u**9)
      const thick=(.010+.036*(1-u)**2.2)*sqrt(1-u**6)*(.6+.4*c)*sin(a)
      return [.5*(front+rear)+half*c, -.113-.205*u+.020*u*u+thick-.017*c*(1-u),
        side*(.075+.388*u), u, c]
    })
    rings(2,low?7:11,low?6:8,(v,a)=>{
      const u=1-(1-v)**1.3, c=cos(a)
      const front=-.215-.222*u+.018*sin(PI*u)
      const rear=-.462+.036*sin(PI*u)+.10*max(0,1-u/.3)**2
      const half=.5*(front-rear)*sqrt(1-u**8)
      return [.5*(front+rear)+half*c, -.072-.150*u+.017*(1-u)*(.6+.4*c)*sin(a), side*(.045+.150*u), u, c]
    })
    // Set the eye in the skin. Walk down the flank to the point at (x,y).
    const onSkin=(x: number,y: number) => {
      const j=section(x)
      let a=.02, b=PI-.02
      for (let i=0;i<22;i++) {
        const m=(a+b)/2
        if (trunk(j,m)[1]>y) a=m; else b=m
      }
      return skin(j,a)
    }
    // An oval eyeball under a pair of lids. The lids are skin: they rise from
    // the cheek, roll over the edge of the eye and shade its upper third.
    const ex=EYE.x, ey=EYE.y, socket=onSkin(ex,ey)[2]
    const tilt=(x: number) => EYE.tilt*(x-ex)
    rings(3,low?3:5,low?8:12,(u,a)=>{
      const f=sin(PI*u), x=ex-.0212*cos(PI*u), y=ey+tilt(x)+.0240*f*cos(a)
      return [x,y,side*(socket+.42*(x-ex)*-.62-.0052+.0125*f*sin(a)*(1-.25*cos(PI*u)**2)),0]
    })
    const rims=low ? [[1,.0052,.0034],[1.95,-.0012,-.0012]] : [[.93,.0022,.0006],[1.03,.0062,.0042],[1.38,.0046,.0026],[2.0,-.0010,-.0010]]
    const around=low?10:16, from=points.length/3, normals: number[]=[]
    for (const [scale,upper,lower] of rims) for (let i=0;i<around;i++) {
      const a=2*PI*i/around, c=cos(a), s=sin(a), over=T.MathUtils.smoothstep(s,-.5,.6)
      // Almond opening, drawn out a little at the front and back corners.
      const x=ex+EYE.long*scale*c*(1+.06*c*c), y=ey+tilt(x)+scale*(s>0?1.04:.96)*EYE.high*s*(1-.12*c*c)
      const p=onSkin(x,y), q=onSkin(x,y+.004), r=onSkin(x+.004,y)
      const n=V(r[0]-p[0],r[1]-p[1],r[2]-p[2]).cross(V(q[0]-p[0],q[1]-p[1],q[2]-p[2])).normalize()
      const lift=lower+(upper-lower)*over
      points.push(p[0]+n.x*lift,p[1]+n.y*lift,side*(p[2]+n.z*lift))
      sections.push(p[3])
      girths.push(p[4])
      parts.push(0)
      normals.push(n.x,n.y,n.z*side)
      const k=points.length/3-1, next=k-i+(i+1)%around
      if (k>=from+around) {
        const quad=[k-around,next-around,k, k,next-around,next]
        triangles.push(...(side>0 ? quad.reverse() : quad))
      }
    }
    lids.push({from:from+around*(rims.length-1),count:around,normals:normals.slice(-3*around)})
    // A flat, pointed flap of skin hangs over each nostril: a small
    // triangle from the front, a thin spike in profile.
    rings(5,low?3:5,low?4:6,(u,a)=>{
      const wide=.0088*(1-u)**.8+.0008
      return [.858-.012*u-.012*u*u+(.30*wide+.0006)*cos(a),-.034-.037*u+.002*u*u,side*(.049+.005*u+wide*sin(a)),u]
    })
  }

  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('part',new T.Float32BufferAttribute(parts,1))
  g.setAttribute('section',new T.Float32BufferAttribute(sections,1))
  g.setAttribute('girth',new T.Float32BufferAttribute(girths,1))
  g.setIndex(triangles)
  g.computeVertexNormals()
  // Lids blend into the skin around them without a visible seam.
  for (const {from,count,normals} of lids) for (let i=0;i<count;i++)
    g.attributes.normal.setXYZ(from+i,normals[3*i],normals[3*i+1],normals[3*i+2])
  g.boundingSphere=new T.Sphere(V(-.27,0,0),1.46)
  return g
}

// Shape the animal once. Every scene owns and releases a copy.
const shaped = new Map<boolean, T.BufferGeometry>()
function shape(low: boolean) {
  let g = shaped.get(low)
  if (!g) shaped.set(low, g = geometry(low))
  return g.clone()
}

const vertexShader=`
attribute float part, section, girth;
uniform float beat, power, trim, turn, dihedral, forage, breath;
varying vec3 P,N,L,F;
varying float zone, level, down;
// Integrate the tangent from the shoulders back to each section. Straight
// translation at fixed X used to stretch the tail on every active beat.
vec2 tangent(float x){
  float q=clamp((.39-x)/1.98,0.,1.);
  float yaw=power*(.066+q*(.80+.46*q))*sin(beat+3.84*min(x,.39))+turn*q;
  return vec2(cos(yaw),sin(yaw));
}
void main(){
  L=position;
  level=section;
  down=girth;
  zone=part;
  vec3 p=position,n=normal;
  // Webs trail the spine. A dorsal bows away from each sweep towards its
  // tip, and the lower lobe of the tail follows behind the upper one.
  if(part==1.){
    float reach=level<-3.?.62*(-4.-level):2.7*level;
    float sway=power*cos(beat+3.84*L.x-.35)*reach*abs(reach);
    p.z+=(level<-3.?.052:.046)*sway;
    if(level>0.)n.y-=.24*power*cos(beat+3.84*L.x-.35)*reach*n.z;
  }
  if(part==2.){
    float span=smoothstep(.10,.47,abs(L.z)), front=step(-.1,L.x);
    float a=trim*smoothstep(.117,.46,abs(L.z))*front;
    // The stiff leading edge works first. The soft rear corner and the
    // tip feather after it, so the blade twists as well as bends. The two
    // edges meet at the tip and move as one there.
    float chord=down*(1.-level*level*level);
    float lag=beat*.52+5.*L.x+1.1*chord;
    // The blade steadies when it changes angle to steer vertically.
    float load=power*span*span*(.70+.30*(1.-chord))*(1.-abs(dihedral)*front);
    float lift=load*(.034*sin(lag)+.012*sin(beat+2.*chord))+.020*span*span*span;
    p.y+=L.z*a+lift;
    n.z-=(a+5.2*lift*sign(L.z))*n.y;
    n.x+=.16*load*cos(lag)*n.y;
    // Pair the pectorals about their shoulders. Rotate in metres so the
    // span stays constant as the tips drop. The rear edge turns farther.
    if(front>.5){
      float side=sign(L.z);
      float tilt=dihedral*smoothstep(.105,.22,abs(L.z))*(1.-.5*chord*(1.-level));
      float c=cos(tilt), s=sin(tilt);
      mat2 roll=mat2(c,s,-s,c);
      vec2 hinge=vec2(.12*side,-.135), scale=vec2(.535*side,.471);
      p.zy=hinge+roll*((p.zy-hinge)*scale)/scale;
      n.zy=roll*(n.zy/scale)*scale;
    }
  }
  // The gill chamber fills and empties, a few millimetres at the most.
  if(part==0.)p.z+=.0032*breath*sign(p.z)*exp(-pow((p.x-.45)/.080,2.)-pow((level+.35)/.45,2.));
  // The head recoils a few degrees against each sweep of the tail.
  float dx=(p.x-.39)/5.;
  vec2 spine=vec2(.39,0.);
  for(int i=0;i<5;i++)spine+=dx*tangent(.39+(float(i)+.5)*dx);
  vec2 axis=tangent(p.x);
  // Hunting low, the whole animal tips forward until the snout sweeps just
  // over the sand. The neck adds only a little, so the head stays level.
  float reach=max(0.,L.x-.30);
  p.y-=forage*(.080*(L.x-.08)+.070*reach*reach);
  n.x+=forage*(.080+.140*reach)*n.y;
  p.xz=spine+vec2(-axis.y,axis.x)*p.z;
  n.xz=mat2(axis,vec2(-axis.y,axis.x))*n.xz;
  F=(modelMatrix*vec4(axis.x,0.,axis.y,0.)).xyz;
  P=(modelMatrix*vec4(p,1.)).xyz;
  N=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader=common+diffuseCaustic+`
varying vec3 P,N,L,F;
varying float zone,level,down;
uniform sampler2D coat;
uniform float breath, marking;

void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  // Interpolated normals can point away just inside the outline. Bring
  // them back to the edge, never through to the lighting on the far side.
  n=normalize(n-v*min(0.,dot(n,v)-.02));
  bool trunk=zone<.5, upright=zone>.5&&zone<1.5, tailfin=upright&&level<-3., paired=zone>1.5&&zone<2.5;
  bool dorsal=upright&&!tailfin&&L.y>0., anal=upright&&!tailfin&&!dorsal;
  // Skin runs up from the back into the dorsals without a crease.
  if(dorsal)n=normalize(n+vec3(0.,2.6,0.)*(1.-smoothstep(0.,.085,level)));
  float side=abs(L.z);
  // Unrolled skin in metres: x along the body, y down the flank.
  vec2 q=vec2(L.x*.64,paired?L.z*.535:down);
  float px=max(length(dFdx(q)),length(dFdy(q)));
  float row=dorsal?${chart.fin.toFixed(3)}-down:paired?.24+.4*q.y:${chart.ridge.toFixed(3)}+clamp(down,0.,${chart.flank.toFixed(3)})*(L.z<0.?-1.:1.);
  vec4 skin=texture2D(coat,vec2((q.x-(${chart.left.toFixed(3)}))/${chart.width.toFixed(3)},row/${chart.height.toFixed(3)}));
  float cloud=skin.a;
  float grain=.5;
  if(px<.0034)grain=mix(noise(mat2(.83,.56,-.56,.83)*(L.x>.72&&trunk?(L.x>.868?L.zy*vec2(.535,.471):abs(level)>.45?L.xz*vec2(.64,.535):L.xy*vec2(.64,.471)):vec2(q.x,q.y*(L.z<0.?-1.:1.)))*690.),.5,smoothstep(.0012,.0034,px));
  float soft=.0010+.60*px;
  float inside=(skin.r-.5)*.048+.0016*(grain-.5);
  // Strong marks are crisp. Faint ones melt into the skin around them.
  float faint=trunk?1.-skin.b:0.;
  float saddle=anal?0.:smoothstep(-soft-.004*faint,soft+.042*faint,inside+.010*faint*(cloud-.5))*skin.b;
  // The bar over the gills wears through on its way down to the slits.
  if(faint>.12&&saddle>0.)saddle*=1.-.62*smoothstep(.12,.46,faint)*smoothstep(.34,.76,noise(q*62.+1.7)*.7+.3*cloud);
  float spot=anal?0.:smoothstep(-soft,soft,(skin.g-.5)*.016+.0011*(grain-.5))*skin.b;
  float patchy=cloud-.5;
  vec3 ink=vec3(.182,.162,.116)*(1.+.50*patchy)+.055*grain;
  // Dark saddles over the back. Give the larger shark the paler centres
  // seen on older animals.
  // https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/leopard-shark
  float heart=smoothstep(-.0015,.012,inside+.012*patchy);
  float clearing=(.58+.34*smoothstep(.0,.095,down))*(marking>.5?.68:1.);
  vec3 fill=mix(vec3(.180,.160,.114),vec3(.525,.482,.395)*(1.+.62*patchy),heart*clearing)+.10*(grain-.5)*(.4+.6*heart);
  fill=mix(fill,vec3(.372,.292,.176)*(1.+.9*patchy),smoothstep(.10,.46,faint));

  vec3 base;
  float belly=1., gloss=1., cavity=1., web=0.;
  if(trunk){
    float fore=smoothstep(.48,.62,L.x);
    float girthward=level+.30*patchy;
    // Grey-fawn flanks, a dusky ridge and a white belly.
    vec3 ground=mix(vec3(.822,.812,.755),vec3(.648,.612,.516),smoothstep(-.05,.95,girthward));
    ground*=1.+.22*patchy+.20*(grain-.5);
    vec3 pale=vec3(1.05,1.05,.985)*(1.+.05*(grain-.5)+.05*patchy);
    // The white comes up to a crisp line along the jaw that climbs to the
    // tip of the snout, as traced from the profile photograph.
    float over=L.y+.116-.118*pow(clamp((L.x-.56)*2.9,0.,1.),1.9);
    float edge=.007+.013*(1.-smoothstep(.70,.82,L.x))+1.1*px;
    belly=mix(smoothstep(-.80,-.52,girthward),smoothstep(-edge,edge,over+.016*patchy+.006*(grain-.5)),fore);
    float marks=smoothstep(-.80,-.56,level);
    base=mix(ground,fill,saddle);
    base=mix(base,ink,spot*(1.-saddle)*marks);
    if(fore>0.){
      // Umber snout and crown, reaching down to the white ahead of the eye
      // and only to the dark streak behind it.
      float ahead=smoothstep(.750,.830,L.x);
      float cap=max(ahead*smoothstep(.002,.034,over+.03*patchy),
        smoothstep(.650,.765,L.x)*smoothstep(.0,.050,L.y-.010+.05*patchy));
      vec2 m=vec2(q.x,down*(L.z<0.?-1.:1.));
      float dapple=noise(m*88.+3.)*.62+noise(m*205.)*.38;
      vec3 crown=vec3(.285,.250,.182)*(1.+.70*patchy+.75*(dapple-.5)+.30*(grain-.5));
      crown=mix(crown,ink,.50*smoothstep(.56,.74,dapple));
      crown=mix(crown,vec3(.350,.246,.170),.40*exp(-pow((L.x-.806)/.030,2.)-pow((L.y+.012)/.022,2.)));
      base=mix(base,mix(crown,ink,.62*spot+.66*saddle),.90*cap);
      float streak=exp(-pow((L.y-.002-.03*(.77-L.x))/.0145,2.))*smoothstep(.555,.67,L.x)*(1.-smoothstep(.80,.87,L.x));
      base=mix(base,vec3(.205,.172,.118),.66*streak*(.45+.5*cloud+.6*dapple));
      // Gold cheek between the streak and the jaw, and a pale comma of skin
      // behind the eye.
      float cheek=smoothstep(.530,.630,L.x)*(1.-smoothstep(.735,.815,L.x))*(1.-smoothstep(-.034,-.008,L.y+.03*patchy));
      base=mix(base,vec3(1.15,1.08,.890)*(1.+.34*patchy+.30*(dapple-.5)+.16*(grain-.5)),.88*cheek);
      base=mix(base,vec3(.620,.580,.470),.42*exp(-pow((L.x-.733)/.016,2.)-pow((L.y-.037)/.0065,2.)));
      // A few dark specks of different sizes drift across the cheek.
      if(px<.0018){
        vec2 f=vec2(q.x,L.y*.471)*300.;
        f+=1.3*vec2(noise(f*.37),noise(f.yx*.41+9.));
        vec2 id=floor(f);
        float size=hash(id),fine=300.*px;
        float d=length(fract(f)-.5-.55*(vec2(hash(id+7.),hash(id+19.))-.5));
        float r=.06+.17*size*size;
        float fleck=(1.-smoothstep(r-.05,r+.05+.6*fine,d))*step(hash(id+31.),.10+.62*noise(f*.13+4.));
        base*=1.-.62*fleck*(1.-smoothstep(.0007,.0018,px))*smoothstep(.55,.64,L.x)*(1.-.5*ahead)
          *(1.-smoothstep(-.004,.020,L.y))*smoothstep(.0,.016,over);
      }
    }
    base=mix(pale,base,belly);

    // Five gill slits, closer together towards the pectoral. The opening is
    // dark along the front. Behind it the next arch shows a thin cream rim
    // that hooks back at the foot.
    float back=.520-L.x;
    if(back>-.022&&back<.158&&abs(L.y+.068)<.062){
      float slot=clamp(floor((.0405-sqrt(max(0.,.00164-.0072*back)))/.0036+.5),0.,4.);
      float t=(L.y+.073-.0035*slot)/(.048-.0030*(slot-1.2)*(slot-1.2));
      float taper=1.-smoothstep(.60,1.,abs(t)),foot=max(0.,-t);
      float along=.64*(.0405*slot-.0018*slot*slot-back-.0020*t*t-.0050*foot*foot*foot+.0010*patchy);
      float w=(.0008+.0008*breath)*taper, wide=w+.5*px+.0001;
      float slit=(1.-smoothstep(wide*.5,wide+.0005,abs(along)))*min(1.,1.2*w/wide)*smoothstep(0.,.25,taper);
      float lip=.0012+.0008*(1.-smoothstep(-.9,.3,t));
      float rim=exp(-pow((along+w+lip)/(lip+.4*px),2.))*lip/(lip+.4*px)*(1.-smoothstep(.82,1.05,abs(t)));
      float roll=taper*(1.-smoothstep(.0,.0090,along))*step(0.,along);
      base=mix(base,vec3(1.,.945,.790),.90*rim);
      cavity*=(1.-.78*slit)*(1.-.20*roll*roll)*(1.-.18*taper*exp(-pow((along+w+.0055)/.0026,2.)));
      n=normalize(n+normalize(F)*(.50*rim-.55*roll*roll+.20*taper*exp(-pow((along-.0085)/.0040,2.))));
    }
    // A broad crescent of a mouth and the nostrils, under the snout. The
    // upper lip shades the gape, the lower jaw stands out behind it, and a
    // short furrow runs forward from each corner.
    float groove=L.x-.785+5.6*side*side,thin=fwidth(groove);
    float chin=smoothstep(.62,.68,L.x)*(1.-smoothstep(-.030,-.008,over));
    if(chin>0.){
      float ends=1.-smoothstep(.066,.106,side),gape=.0012+.0036*ends+thin;
      float jaw=(1.-smoothstep(gape*.30,gape,abs(groove)))*smoothstep(0.,.30,ends);
      float furrow=exp(-pow((side-.0985)/(.0026+thin),2.))*smoothstep(-.010,.002,groove)*(1.-smoothstep(.012,.030,groove));
      float nares=length(vec2(L.x-.861+.45*(side-.054),.71*(side-.054)));
      base*=1.+chin*ends*.09*exp(-pow((groove+.0115)/.0080,2.));
      cavity*=1.-chin*ends*.30*exp(-pow((groove-.0062)/.0070,2.));
      cavity*=1.-chin*ends*.10*smoothstep(-.050,-.016,groove)*step(groove,0.);
      cavity*=1.-chin*max(max(.80*jaw,.40*furrow),.82*(1.-smoothstep(.004,.012,nares)));
    }
    // Orbit: dark rim against the eye, a pale lower lid, a shaded brow and
    // the small spiracle behind.
    vec2 e=vec2(L.x-${EYE.x.toFixed(3)},L.y-${EYE.y.toFixed(3)}-${EYE.tilt.toFixed(3)}*(L.x-${EYE.x.toFixed(3)}))/vec2(${EYE.long.toFixed(4)},${EYE.high.toFixed(4)});
    float orbit=length(e);
    if(orbit<3.){
      cavity*=1.-.66*(1.-smoothstep(.92,1.10,orbit));
      base=mix(base,vec3(.76,.70,.53),.66*exp(-pow((orbit-1.28)/.17,2.))*(1.-smoothstep(-.5,.05,e.y)));
      base*=1.-.38*exp(-pow((orbit-1.5)/.38,2.))*smoothstep(.0,.8,e.y);
    }
    float spiracle=length(vec2(L.x-.713,L.y-.020)*vec2(.72,1.));
    cavity*=1.-.78*(1.-smoothstep(.0022,.0058,spiracle));
    // The brown of the pectoral spreads over the shoulder, in contact shade.
    float shoulder=exp(-pow((L.y+.070)/.027,2.))*smoothstep(.07,.17,L.x)*(1.-smoothstep(.375,.425,L.x));
    base=mix(base,vec3(.400,.365,.280)*(1.+.5*patchy),.50*shoulder);
    cavity*=1.-.20*shoulder;
  }else if(upright){
    float free=tailfin?-level-4.:0.;
    // The dorsals begin in the colour of the back, so the root disappears.
    vec3 ground=dorsal?mix(vec3(.648,.612,.516),vec3(.592,.570,.496),smoothstep(.0,.20,level)):mix(vec3(.734,.718,.650),vec3(.562,.536,.458),1.-smoothstep(-1.55,-1.15,L.x));
    ground*=1.+.22*patchy+.20*(grain-.5);
    if(anal)ground=vec3(.850,.835,.750)*(1.+.16*patchy);
    base=mix(ground,fill,saddle);
    base=mix(base,ink*1.25,spot*(1.-saddle)*(tailfin?.74:.92));
    if(tailfin){
      // Pale web below the spine, dusky at its margin and at the tip.
      float pale=smoothstep(.34,.66,free)*smoothstep(-1.42,-1.14,L.x);
      base=mix(base,vec3(.815,.795,.695)*(1.+.24*patchy),pale*(.85-.35*spot));
      base=mix(base,vec3(.285,.256,.194),(.60*(1.-smoothstep(-1.56,-1.44,L.x))+.46*smoothstep(.72,1.,free))*(.75+.5*cloud));
      belly=1.-.55*pale;
      web=smoothstep(.15,.6,free);
    }else if(dorsal){
      // Soft dusky tip, rear margin and free corner, and a fine dark line
      // along the leading edge.
      base=mix(base,vec3(.330,.302,.236),.52*smoothstep(.14,.31,level));
      float corner=L.x>-.4?1.-smoothstep(-.205,-.165,L.x):1.-smoothstep(-.925,-.885,L.x);
      base=mix(base,vec3(.330,.302,.236),.60*corner);
      base*=1.-.42*smoothstep(.35,.85,dot(n,normalize(F)))*smoothstep(.01,.05,level);
      web=smoothstep(.05,.26,level);
    }else{
      base=mix(base,vec3(.36,.33,.26),.60*smoothstep(.045,.12,-level));
      belly=.55;
      web=.8;
    }
  }else if(paired){
    // Dark along the thick leading edge, tan across the middle, and as pale
    // as the flank at the inner corner, where the blade is a soft web.
    float reach=smoothstep(.0,.9,level), aft=1.-smoothstep(-.70,.70,down);
    vec2 blade=L.xz*vec2(.64,.535);
    float blotch=texture2D(coat,blade*vec2(1.5,3.8)+.31).a-.5;
    float mottle=texture2D(coat,blade.yx*vec2(3.6,9.)+.17).a-.5;
    // Fine rays fan out from the base and close up towards the tip.
    float ray=px<.0030?(noise(vec2(down*19.+2.*level,level*3.7+5.))-.5)*(1.-smoothstep(.0012,.0030,px)):0.;
    base=mix(vec3(.318,.284,.220),vec3(.580,.540,.452),aft*(1.-.22*reach));
    base*=1.+.46*blotch+.30*mottle+.20*(grain-.5)+.26*ray*smoothstep(.12,.45,level);
    base=mix(base,vec3(.180,.156,.112),.70*smoothstep(.22,1.,down)*(.95-.2*reach));
    base=mix(base,vec3(.840,.812,.725),.34*(1.-smoothstep(-1.,-.55,down))*(1.-.6*reach));
    base=mix(base,vec3(.380,.345,.268),.26*smoothstep(.72,1.,level));
    vec3 under=vec3(.850,.840,.770)*(1.+.14*blotch);
    under=mix(under,vec3(.44,.41,.33),.55*smoothstep(.72,1.,level)+.30*(1.-smoothstep(-1.,-.75,down)));
    base=mix(under,base,smoothstep(-.30,.12,n.y));
    cavity*=1.-.22*(1.-smoothstep(.0,.16,level));
    web=smoothstep(.2,.8,level)*aft;
  }else if(zone>4.5){
    base=mix(vec3(.840,.815,.730),vec3(.880,.860,.780),smoothstep(.10,.75,level));
  }else{
    // Bronze iris in a dark limbus, around a wide oval pupil. The brow
    // shades the top, and the cornea catches the bright water overhead.
    vec2 e=vec2(L.x-${EYE.x.toFixed(3)},L.y-${EYE.y.toFixed(3)}-${EYE.tilt.toFixed(3)}*(L.x-${EYE.x.toFixed(3)}))/vec2(${(EYE.long*1.02).toFixed(4)},${(EYE.high*1.02).toFixed(4)});
    float r=length(e),spoke=atan(e.y,e.x);
    float pupil=length(e*vec2(1.55,2.00));
    float fibre=noise(vec2(spoke*9.,r*2.6+3.))*.6+noise(vec2(spoke*23.,r*4.))*.4;
    vec3 iris=mix(vec3(.215,.172,.090),vec3(.600,.500,.290),fibre*.75+.30*(1.-smoothstep(.62,.95,r)));
    iris=mix(iris,vec3(.74,.67,.46),.50*exp(-pow((pupil-1.12)/.10,2.))*(1.-smoothstep(-.5,.5,e.y)));
    base=mix(vec3(.010,.013,.012),iris,smoothstep(.93,1.05,pupil));
    base*=1.-.78*smoothstep(.72,1.05,r);
    cavity=1.-.66*smoothstep(.0,.80,e.y);
    gloss=0.;
  }
  vec3 sun=normalize(vec3(-.43,1.,.15));
  float up=.5+.5*n.y, key=max(0.,dot(n,sun)), facing=max(0.,dot(n,v));
  // Broad light from the surface, a soft key from the sun and dimmer green
  // light returned by the sand, strong enough in the shallows to whiten the
  // jaw and belly. The body turns through all three.
  vec3 light=vec3(.93,.985,.92)*(.37+.40*up*up+.41*key)+vec3(.385,.455,.345)*(1.-up)*(1.-up);
  // Thin webs glow a little when the light is behind them.
  light+=vec3(.15,.17,.12)*web*(1.-key)*up;
  vec3 c=base*light*cavity;
  float shine=pow(max(0.,dot(reflect(-v,n),sun)),gloss>.5?18.:150.);
  float rim=pow(1.-facing,4.);
  if(gloss>.5)c+=vec3(.58,.72,.68)*cavity*(.075*shine*(.6+.8*grain)+.055*rim*up);
  else{
    vec3 mirror=reflect(-v,n);
    c+=vec3(.70,.85,.80)*(.90*shine+.10*smoothstep(.25,.95,mirror.y)+.16*rim)*(.35+.65*cavity);
    vec2 glint=vec2(L.x-${(EYE.x+.0040).toFixed(4)},L.y-${(EYE.y+.0056).toFixed(4)})/vec2(${EYE.long.toFixed(4)},${EYE.high.toFixed(4)});
    c+=vec3(.75,.88,.84)*.70*(1.-smoothstep(.10,.21,length(glint)));
  }
  // The light net thrown by the waves slides along the back.
  c+=shelfCaustic(P)*(.12+.66*base)*(.08+.92*max(0.,n.y))*cavity*exp(P.y*.055);
  gl_FragColor=vec4(fogMix(c*(1.-fade*.32)*(1.-dusk*.72),P),1.);
}`

// Same five midpoint samples as the vertex program. Only the sand needs
// the lateral offsets, once per animal, even when it fills the screen.
function castOffset(x:number,beat:number,power:number,turn:number) {
  const dx=(x-.39)/5
  let shift=0
  for(let i=0;i<5;i++){
    const p=.39+(i+.5)*dx, q=(.39-p)/1.98
    shift+=sin(power*(.066+q*(.80+.46*q))*sin(beat+3.84*p)+turn*q)
  }
  return .535*dx*shift
}

export function leopardShark(w,body:T.Group,individual=0) {
  const uniforms={...w.sea.u,kind:{value:8},marking:{value:individual},coat:{value:coatMap(individual,w.low)},
    beat:{value:0},power:{value:0},trim:{value:0},turn:{value:0},dihedral:{value:0},forage:{value:0},breath:{value:0}}
  const skin=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader})
  mesh(body,shape(w.low),skin)
  body.scale.set(.64,.471,.535)
  return (t:number,bank=0,alarm=0,pace=1)=>{
    // Single travelling wave from the trunk right out to the terminal
    // lobe. Coasting and renewed effort follow the same clock on replay.
    uniforms.beat.value=3.76*t+.52*sin(.86*t)+.12*sin(2.64*t)
    uniforms.power.value=.66*pace*(.85+.28*alarm+.17*(1-alarm)*sin(.94*t))
    uniforms.turn.value=-.67*bank
    uniforms.trim.value=-.48*bank+.063*sin(.86*t)
    // The paired fins slope down more on a rise and flatten on a dive.
    // Body pitch follows the route on both swims. Limit the change to 15°.
    // Wilga & Lauder 2000, Fig. 11, https://pubmed.ncbi.nlm.nih.gov/10887066/
    // A steep nose-up attitude follows the sand bank on the line route.
    // Tuck the tips back to their usual angle to clear the uphill side.
    const pitch=body.rotation.z
    uniforms.dihedral.value=-.26*Math.tanh(9*pitch)*(1-T.MathUtils.smoothstep(pitch,.12,.24))
    // Search the bottom in unhurried spells. A close diver ends the search.
    const search=.5+.5*sin(.47*t+.9)+.22*sin(1.31*t)
    uniforms.forage.value=max(0,min(1,search))*(1-.85*alarm)
    uniforms.breath.value=.5+.5*sin(2.3*t+.6*sin(.7*t))
    const cast=w.sharkCast?.[uniforms.marking.value]
    if (cast) {
      const beat=uniforms.beat.value, power=uniforms.power.value, turn=uniforms.turn.value
      cast.set(castOffset(-.49,beat,power,turn),castOffset(-.98,beat,power,turn),
        castOffset(-1.47,beat,power,turn),body.scale.x/.64)
    }
  }
}
