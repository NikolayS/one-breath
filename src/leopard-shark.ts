import * as T from 'three'
import { common, diffuseCaustic, mesh, V } from './ocean.ts'
const { PI, sin, cos, sqrt } = Math

// Triakis semifasciata. +X towards the short, rounded snout. Build every
// fin in body space so skin markings and tail movement cross the joins.
// NOAA's central California specimen, including the underside of the jaw
// https://library.oarcloud.noaa.gov/noaa_documents.lib/NOAA_historic_documents/Bureau_Commercial_Fisheries/circular/circular_271.pdf#page=34
function geometry(low: boolean) {
  const points: number[] = [], parts: number[] = [], sections: number[] = [], triangles: number[] = []
  function rings(part: number, rows: number, sides: number, point: (u: number, a: number) => number[]) {
    for (let i=0;i<=rows;i++) {
      const base = points.length/3
      for (let j=0;j<sides;j++) {
        const [x,y,z,level=0]=point(i/rows, 2*PI*j/sides)
        points.push(x,y,z)
        sections.push(level)
        parts.push(part)
        const p=base+j, q=base+(j+1)%sides
        if (i) triangles.push(p-sides,q-sides,p, p,q-sides,q)
      }
    }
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
    [.175,.170,.183,.015],[.32,.166,.172,.013],[.455,.158,.156,.01],
    [.564,.151,.137,.008],[.66,.138,.118,.003],[.74,.124,.093,-.005],
    [.798,.108,.070,-.014],[.846,.087,.050,-.022],[.88,.064,.034,-.028],
    [.9,.038,.021,-.032],[.907,.001,.001,-.033],
  ]
  const spline=(rows:number[][],k:number,f:number) => rows[k].map((p,i) => {
    const q=rows[Math.min(k+1,rows.length-1)][i]
    const m=.5*(q-rows[Math.max(0,k-1)][i])
    const n=.5*(rows[Math.min(k+2,rows.length-1)][i]-p)
    return p+f*(m+f*(3*(q-p)-2*m-n+f*(2*(p-q)+m+n)))
  })
  rings(0, (stations.length-1)*(low?1:3), low?18:28, (u,a) => {
    const j=u*(stations.length-1), k=Math.floor(j)
    const [x,w,h,y] = spline(stations,k,j-k)
    const c=cos(a), s=sin(a)
    const flat=T.MathUtils.smoothstep(x,.38,.76)
    const brow=.010*Math.exp(-(((x-.770)/.043)**2+((c-.46)/.23)**2))
    // Round out the cheek below the eye, bringing the jaw up into
    // the mouth fissure on the underside of the flattened rostrum.
    const crease=.008*Math.exp(-(((x-.783+5.5*(w*s)**2)/.019)**2))*Math.max(0,-c)
    return [x,y+h*c*(1+.13*flat*s*s)+crease,w*s*(1+.2*flat*c*c)+brow*s,c]
  })
  // Each fin follows its own leading and trailing edge from root to tip.
  // The section is a teardrop, thickest a third of the way back. level is
  // the height above the skin, so markings can climb out of the trunk.
  const bump=(u:number,at:number,width:number) => Math.exp(-(((u-at)/width)**2))
  const fin=(y:number,height:number,back:number,thick:number,
    lead:(u:number)=>number, trail:(u:number)=>number, rows=low?9:20) =>
    rings(1,rows,low?6:8,(v,a)=>{
      const u=1-(1-v)**1.35, front=lead(u), rear=trail(u), c=cos(a)
      const half=.5*(front-rear)*sqrt(1-u**5)
      return [.5*(front+rear)+half*c, y+height*u,
        thick*(1-.8*u)*(.62+.38*c)*sin(a), Math.abs(y+height*u-back)*Math.sign(height)]
    })
  // The first dorsal starts behind the pectoral insertion. Its rear edge
  // drops straight down from a blunt apex to a short free tip.
  fin(.13,.325,.2,.034,u=>.19-.262*u+.030*sin(PI*u),
    u=>-.163+.050*sin(PI*u)-.060*bump(u,.185,.15))
  fin(.025,.236,.068,.024,u=>-.585-.236*u+.018*sin(PI*u),
    u=>-.885+.068*sin(PI*u)-.050*bump(u,.16,.15))
  fin(-.05,-.146,-.078,.019,u=>-.70-.175*u+.012*sin(PI*u),
    u=>-.905+.050*sin(PI*u)-.030*bump(u,.17,.15),low?6:12)

  // One blade carries the spine into the upper caudal lobe. Below it are
  // the short ventral lobe, the long web, a notch and the broad, cut-off
  // terminal lobe. Rows: distance back, depth below the spine.
  const caudal=[
    [0,.040],[.045,.066],[.10,.143],[.145,.196],[.172,.204],[.20,.186],[.25,.128],
    [.32,.099],[.42,.087],[.54,.080],[.64,.074],[.72,.067],[.755,.046],[.785,.050],
    [.835,.067],[.88,.078],[.92,.073],[.955,.053],[.982,.029],[1,.002],
  ]
  rings(1,(caudal.length-1)*(low?1:2),low?6:10,(v,a)=>{
    const j=v*(caudal.length-1), k=Math.floor(j)
    const [u,depth]=spline(caudal,k,j-k), below=.5-.5*cos(a)
    const top=.035*(1-.62*u)*sqrt(1-u**8)
    return [-.97-.62*u-(.47-.25*u)*depth*below,
      .006+.235*u**1.08+top-(top+depth)*below,
      (.031*(1-u)**1.4+.0045)*(1-.68*below)*sin(a), -4-below]
  })

  for(const side of [-1,1]){
    // Broad, triangular pectorals. The swept leading edge is convex, and
    // the rear edge runs almost square to the trunk.
    rings(2,low?11:18,low?8:12,(v,a)=>{
      const u=1-(1-v)**1.3, c=cos(a)
      const front=.415-.292*u**1.15+.047*sin(PI*u)
      const rear=.080-.040*u+.034*sin(PI*u)+.17*Math.max(0,1-u/.2)**2
      const half=.5*(front-rear)*sqrt(1-u**4)
      const thick=(.012+.034*(1-u)**2.2)*(.6+.4*c)*sin(a)
      // Cambered blade, drooping further towards the tip.
      return [.5*(front+rear)+half*c, -.072-.185*u-.050*u*u+thick+.014*c*(1-u),
        side*(.098+.365*u), u]
    })
    rings(2,low?7:11,low?6:8,(v,a)=>{
      const u=1-(1-v)**1.3, c=cos(a)
      const front=-.215-.222*u+.018*sin(PI*u)
      const rear=-.462+.036*sin(PI*u)+.10*Math.max(0,1-u/.3)**2
      const half=.5*(front-rear)*sqrt(1-u**8)
      return [.5*(front+rear)+half*c, -.072-.150*u+.017*(1-u)*(.6+.4*c)*sin(a), side*(.045+.150*u), u]
    })
    // Dark, narrow iris under the orbital ridge.
    for (const pupil of [false,true]) {
      rings(pupil?4:3,low?6:8,low?8:12,(u,a)=>{
        const r=sin(PI*u),x=.77-(pupil?.013:.019)*cos(PI*u)
        return [x,.020-.16*(x-.77)+r*(pupil?.0085:.0135)*cos(a),
          side*((pupil?.1255:.1185)-.31*(x-.77)+r*(pupil?.006:.011)*sin(a))]
      })
    }
    // The pointed nasal flap hangs across each nostril, ahead of the mouth.
    rings(5,2,4,(u,a)=>[.852-.03*u+.012*(1-u)*cos(a),-.066-.026*u,side*(.05+.008*u+.004*(1-u)*sin(a)),u])
  }

  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('part',new T.Float32BufferAttribute(parts,1))
  g.setAttribute('section',new T.Float32BufferAttribute(sections,1))
  g.setIndex(triangles)
  g.computeVertexNormals()
  g.boundingSphere=new T.Sphere(V(-.27,0,0),1.46)
  return g
}

const vertexShader=`
attribute float part, section;
uniform float beat, power, trim, turn;
varying vec3 P,N,L;
varying float zone, level;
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
  zone=part;
  vec3 p=position,n=normal;
  // The head recoils a few degrees against each sweep of the tail.
  float dx=(p.x-.39)/5.;
  vec2 spine=vec2(.39,0.);
  for(int i=0;i<5;i++)spine+=dx*tangent(.39+(float(i)+.5)*dx);
  vec2 axis=tangent(p.x);
  p.xz=spine+vec2(-axis.y,axis.x)*p.z;
  n.xz=mat2(axis,vec2(-axis.y,axis.x))*n.xz;
  if(part==2.){
    float a=trim*smoothstep(.117,.46,abs(L.z))*step(-.1,L.x);
    float lift=.027*power*sin(beat*.52+6.*L.x)*smoothstep(.14,.47,abs(L.z));
    p.y+=L.z*a+lift;
    n.z-=(a+3.7*lift*sign(L.z))*n.y;
  }
  P=(modelMatrix*vec4(p,1.)).xyz;
  N=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader=common+diffuseCaustic+`
varying vec3 P,N,L;
varying float zone,level;
uniform float marking;

// Irregular dark outlines surround bronze-grey pigmentation. Signed
// distances keep the border from collapsing into dots at grazing angles.
float saddleTone(float d,float shade){
  float aa=min(.17,.065+.5*fwidth(d));
  float rim=smoothstep(.52,.94,d);
  return mix(shade,.794,rim)*(1.-smoothstep(.975-aa,1.025+aa,d));
}
void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  if(dot(n,v)<0.) n=-n;
  // Skin runs up from the back into the dorsals without a crease.
  if(zone>.5&&zone<1.5&&level>=0.)n=normalize(n+vec3(0.,1.7,0.)*(1.-smoothstep(0.,.075,level)));
  bool trunk=zone<.5, upright=zone>.5&&zone<1.5, tailfin=upright&&level<-3.;
  float side=abs(L.z);
  vec2 flank=vec2(L.x,L.y-.62*side);
  // Switch chart on the lower flank where the dorsal projection
  // turns tangent to the surface. Avoid drawing pores into long streaks.
  bool paired=zone>1.5&&zone<2.5;
  if(paired)flank=L.xz;
  float grain=mix(noise(flank*326.),noise(vec2(L.x,L.y+.76*side)*326.),paired?0.:1.-smoothstep(-.035,.01,L.y));
  float mottling=noise(flank*37.);
  float cloud=noise(flank*12.+marking);
  float warp=.079*(mottling-.5)+.164*(cloud-.5)+.015*(grain-.5);
  // Saddles climb from the back into both dorsals and along the spine of
  // the tail. below is the height on the flank, continued over the fins.
  float height=tailfin?0.:max(0.,level);
  float below=trunk?level:tailfin?1.05+2.1*(level+4.):1.;
  float x=.60-L.x-(upright&&!tailfin?.2*height:0.);
  // The saddles narrow towards the tail. A second row of much smaller
  // rosettes follows the lateral line, staggered between the saddles.
  float idx=4.14*x+.85*x*x+.042*sin(14.*x+marking)+.054*marking;
  float row=floor(idx+.5);
  float width=.20+.08*hash(vec2(row,marking));
  if(row<.5)width*=.68;
  float edge=-.02+.17*hash(vec2(row,marking+8.));
  float a=(idx-row)/width+.18*below+1.62*warp+.082*sin(6.3*below+row*5.);
  float cap=trunk||tailfin?max(0.,(.58-below)/(.58-edge)):max(0.,(height-.01)/.075);
  float band=saddleTone(sqrt(a*a+cap*cap)+warp,.40+.14*cloud);
  float individual=hash(vec2(floor(idx),4.+marking));
  float rosetteX=(fract(idx)-.51+.17*(individual-.5))*(3.7+1.2*individual);
  float rosetteY=(below+.235+.065*sin(19.*x))*(3.5+1.*individual);
  float rosette=saddleTone(length(vec2(rosetteX,rosetteY))+warp*1.1+.13*sin(3.*atan(rosetteY,rosetteX)+6.*individual)*min(1.,length(vec2(rosetteX,rosetteY))),.27+.15*cloud);
  float head=smoothstep(.56,.83,L.x);
  float bandField=max(band*(1.-smoothstep(.66,.73,L.x)),
    rosette*smoothstep(-.88,-.35,L.x)*(1.-smoothstep(.36,.45,L.x)));

  // Round spots pack the pale net between the saddles. They thin out
  // on the snout, the lower flank and the tail.
  // Measure around the girth in metres, so they stay round on the flank.
  float girth=trunk?acos(clamp(level,-1.,1.))*length(L.yz*vec2(.471,.535))*sign(L.z):L.y*.471+4.*sign(L.z);
  vec2 uv=vec2(L.x*.64+.2*girth,girth-.13*L.x)*(upright?50.:41.);
  uv+=vec2(.42*cloud,.33*mottling)+.36*marking;
  vec2 id=floor(uv);
  float r=.215+.155*hash(id+4.);
  vec2 p=fract(uv)-.5+(.94-2.*r)*(vec2(hash(id),hash(id+8.))-.5);
  float d=length(p*vec2(1.+.25*(cloud-.5),1.04))+warp*.6;
  float aa=min(.15,.023+fwidth(d)*.47);
  float dots=(1.-smoothstep(r-aa,r+aa,d))*(.72+.2*cloud);
  float belly=smoothstep(-.60,-.30,below+.10*head+warp);
  float pigment=0.;
  if(trunk){
    float between=smoothstep(.27,.36,abs(idx-row))*smoothstep(-.1,.15,level);
    float open=smoothstep(.04,.3,abs(level+.2));
    dots*=max(between,max(.6,open))*(1.-.92*smoothstep(.68,.82,L.x));
    dots*=.18+.82*smoothstep(.064,.137,length(vec2(L.x-.46,L.y+.01)));
    dots*=smoothstep(.039,.07,length(vec2(L.x-.77,L.y-.020)));
    pigment=max(bandField,dots*(1.-smoothstep(.05,.28,bandField)));
    // A dusky cap covers the head, breaking up into freckles on the cheek.
    float cheek=level+.55*(mottling-.5)+.34*(grain-.5);
    pigment=max(pigment,head*(.30+.13*cloud)*smoothstep(-.12,.5,cheek));
  }else if(upright){
    float free=tailfin?-level-4.:0.;
    // Pale web with a dusky margin on the lower lobe and the anal fin.
    float pale=tailfin?smoothstep(.30,.62,free)*smoothstep(-1.30,-1.08,L.x):step(level,-.0001);
    float tip=tailfin?smoothstep(-1.36,-1.58,L.x):smoothstep(.08,.25,abs(level));
    pigment=max(band*(1.-pale),dots*(1.-.8*pale)*(1.-.55*tip)*.86);
    pigment=max(pigment,.10+(tailfin?.20:.36)*tip+.08*mottling);
    float margin=tailfin?smoothstep(.70,.98,free)*(1.-tip):smoothstep(.03,.09,-level);
    pigment=max(pigment,pale*(.10+.36*margin));
    belly=1.-.62*pale*(1.-tip)*(1.-.8*margin);
  }else{
    // Plain brown-grey paired fins, clouded near the shoulder.
    pigment=(.36+.20*smoothstep(.05,.6,level)+.19*(mottling-.5)+.13*(cloud-.5))*smoothstep(-.05,.2,level);
    belly=.27+.73*smoothstep(-.35,.2,n.y);
  }
  vec3 bronze=vec3(.622,.590,.492)+.10*(mottling-.5)+.112*(grain-.5)+.09*(cloud-.5);
  bronze*=1.-.17*smoothstep(.21,.92,below)*float(trunk);
  vec3 umber=vec3(.338,.304,.232)+.07*(mottling-.5)+.07*(grain-.5);
  vec3 base=mix(vec3(.832,.834,.774)+.07*(grain-.5)+.045*(cloud-.5),pigment<.5?mix(bronze,umber,pigment*2.):mix(umber,vec3(.112,.088,.060)+.04*grain,pigment*2.-1.),belly);
  if(trunk){
    // Five short branchial slits. The last two sit close together over
    // the pectoral root. Each is a thin crease behind a pale, raised lip.
    float y=L.y+.022;
    float g=(L.x-.404+.007*(1.-190.*y*y)+.07*y+.0011*(mottling-.5))/.034;
    g+=.43*min(0.,g-1.7);
    float slit=fract(g+.5)-.5;
    float gw=.032+min(.28,.43*fwidth(g));
    float taper=1.-smoothstep(.021,.036+.003*clamp(g,0.,4.),abs(y-.002*g));
    float gills=step(-.5,g)*step(g,4.5)*taper;
    float dark=1.-smoothstep(0.,gw+.035*taper,abs(slit));
    base*=1.+gills*(.26*exp(-60.*(slit-.14)*(slit-.14))-.70*dark-.10*exp(-17.*(slit+.12)*(slit+.12)));
    float groove=L.x-.785+5.6*side*side;
    float lip=abs(groove);
    float jaw=(1.-smoothstep(.0005,.0045+fwidth(lip),lip))*(1.-smoothstep(.079,.108,side));
    float nares=length(vec2(L.x-.848+.45*(side-.05),.71*(side-.05)));
    float chin=1.-smoothstep(-.043,-.025,L.y);
    base*=1.+chin*(.114*exp(-6100.*(groove+.01)*(groove+.01))-
      max(.66*jaw,.8*(1.-smoothstep(.003,.011,nares))));
    float socket=length(vec2((L.x-.77)*.71,L.y-.020+.16*(L.x-.77)));
    float orbit=(1.-smoothstep(.010,.021,socket))*.36;
    float pore=length(vec2(L.x-.713,L.y-.020)*vec2(.77,1.));
    float freckles=head*smoothstep(-.55,-.1,level)*(1.-smoothstep(.1,.5,level))*smoothstep(.62,.86,grain);
    base*=1.-max(orbit,.65*(1.-smoothstep(.004,.010,pore)))-.42*freckles;
    // Pale skin under the eye.
    base*=1.+.30*exp(-9800.*(socket-.021)*(socket-.021))*step(L.y,.020);
  } else if(zone>4.5){
    base=vec3(.84,.83,.76);
  } else if(zone>2.5){
    vec2 eye=vec2((L.x-.77)*.77,L.y-.020+.16*(L.x-.77));
    float iris=.5+.5*sin(41.*atan(eye.y,eye.x)+4.*grain);
    base=zone<3.5?mix(vec3(.50,.43,.29),vec3(.17,.14,.095),.28*iris+.63*smoothstep(.008,.013,length(eye))):vec3(.019,.023,.021);
    base+=.6*(1.-smoothstep(.0006,.0030,length(eye-vec2(.003,.0045))));
  }
  float sky=max(0.,n.y);
  float key=max(.0,dot(n,normalize(vec3(-.43,1.,.15))));
  float shine=pow(max(0.,reflect(-v,n).y),23.);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  // Skylight from above, dimmer green light returned by the sand below.
  float dome=.5+.5*n.y;
  vec3 c=base*(vec3(.934,.99,.924)*(.50+.30*dome+.25*key)+vec3(.075,.115,.070)*(1.-dome));
  c+=vec3(.61,.76,.73)*(shine*(zone>2.5&&zone<4.5?.55:.089)+.076*rim);
  c+=shelfCaustic(P)*(.115+.38*base)*(.13+.87*sky)*exp(P.y*.055);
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

export function leopardShark(w,body:T.Group) {
  const uniforms={...w.sea.u,kind:{value:8},marking:{value:0},beat:{value:0},power:{value:0},trim:{value:0},turn:{value:0}}
  const skin=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,side:T.DoubleSide})
  mesh(body,geometry(w.low),skin)
  body.scale.set(.64,.471,.535)
  return (t:number,bank=0,alarm=0)=>{
    // Single travelling wave from the trunk right out to the terminal
    // lobe. Coasting and renewed effort follow the same clock on replay.
    uniforms.beat.value=3.76*t+.52*sin(.86*t)+.12*sin(2.64*t)
    uniforms.power.value=.66*(.85+.28*alarm+.17*(1-alarm)*sin(.94*t))
    uniforms.turn.value=-.67*bank
    uniforms.trim.value=-.48*bank+.063*sin(.86*t)
    const cast=w.sharkCast?.[uniforms.marking.value]
    if (cast) {
      const beat=uniforms.beat.value, power=uniforms.power.value, turn=uniforms.turn.value
      cast.set(castOffset(-.49,beat,power,turn),castOffset(-.98,beat,power,turn),
        castOffset(-1.47,beat,power,turn),body.scale.x/.64)
    }
  }
}
