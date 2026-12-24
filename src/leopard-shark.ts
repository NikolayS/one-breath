import * as T from 'three'
import { common, mesh, V } from './ocean.ts'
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
  // Lengths follow the side and oblique views of the local animals.
  // https://wildlife.ca.gov/Conservation/Marine/MPAs/San-Diego-Scripps-Coastal-Matlahuayl
  // section.x is the signed height relative to the trunk midline. This
  // keeps the pattern wrapped around even the thinnest part of the tail.
  const stations = [
    [-1.11,.001,.003,.018],[-1.042,.029,.041,.011],[-.966,.038,.052,.003],
    [-.86,.045,.06,-.005],[-.77,.055,.070,-.01],[-.60,.082,.095,-.014],
    [-.40,.118,.131,-.008],[-.23,.143,.163,.003],[0,.167,.189,.013],
    [.175,.17,.182,.016],[.32,.165,.167,.013],[.455,.159,.149,.01],
    [.564,.153,.127,.008],[.66,.134,.106,.007],[.74,.115,.087,.006],
    [.798,.092,.067,.004],[.846,.067,.05,.005],[.88,.043,.035,.005],
    [.9,.022,.019,.005],[.907,.001,.001,.005],
  ]
  rings(0, (stations.length-1)*(low?1:3), low?18:32, (u,a) => {
    const j=u*(stations.length-1), k=Math.floor(j), f=j-k
    const [x,w,h,y] = stations[k].map((p,i) => {
      const q=stations[Math.min(k+1,stations.length-1)][i]
      const m=.5*(q-stations[Math.max(0,k-1)][i])
      const n=.5*(stations[Math.min(k+2,stations.length-1)][i]-p)
      return p+f*(m+f*(3*(q-p)-2*m-n+f*(2*(p-q)+m+n)))
    })
    const c=cos(a), s=sin(a)
    const flat=T.MathUtils.smoothstep(x,.38,.76)
    const brow=.008*Math.exp(-(((x-.663)/.049)**2+((c-.47)/.29)**2))
    return [x,y+h*c*(1+.16*flat*s*s),w*s*(1+.21*flat*c*c)+brow*s,c]
  })
  // Leading and trailing edges have different curvature. Extend the
  // rear tip of the first dorsal and the pectorals past the fin base.
  const fin=(x:number,y:number,sweep:number,height:number,chord:number) =>
    rings(1,low?10:20,low?6:10,(u,a)=>{
      const t=1-u, half=chord*(.76+.31*t)*sqrt(t)*(.77+.23*t**9)
      return [x-sweep*u+.052*sin(u*PI)-.031*t**6+half*cos(a), y+height*u,
        (half*.156+.005*sin(u*PI))*sin(a)]
    })
  fin(.026,.149,.146,.303,.211)
  fin(-.689,.039,.14,.199,.159)
  fin(-.789,-.046,.10,-.124,.129)
  for(const side of [-1,1]){
    // A continuous, deep fork, with a small subterminal notch on the
    // trailing edge of the upper caudal lobe, and a full ventral lobe.
    rings(1,low?19:36,low?6:12,(u,a)=>{
      const top=side>0
      const notch=top?.04*Math.exp(-(((u-.746)/.044)**2)):0
      const half=(top?.161:.139)*(.91-.19*u)*sqrt(1-u*u*u)
      const sweep=top?.582*u:.268*u**.82
      const x=-1.008-sweep+.033*sin(PI*u)+half*cos(a)+notch*(1-cos(a))
      return [x,.005+u*(top?.32:-.162),.031*(1-u)*sin(a)]
    })
    rings(2,low?12:22,low?8:14,(u,a)=>{
      const half=(.153-.009*u+.012*sin(PI*u))*sqrt(1-u**3)
      const x=.198-.297*u+.017*sin(PI*u)-.012*u**6
      return [x+half*cos(a),-.068-.176*u+.017*u*u+half*(.157*sin(a)+.071*cos(a)),
        side*(.092+.37*u+.012*sin(PI*u))]
    })
    rings(2,low?9:15,8,(u,a)=>{
      const half=.11*sqrt(1-u**3)
      return [-.41-.173*u+half*cos(a),-.075-.079*u+half*.18*sin(a),side*(.047+.153*u)]
    })
    // Bronze iris, dark pupil. Centres sit just under the orbital ridge.
    for (const pupil of [false,true]) {
      rings(pupil?4:3,low?6:8,12,(u,a)=>{
        const r=sin(PI*u),x=.671-(pupil?.017:.025)*cos(PI*u)
        return [x,.037+r*(pupil?.008:.017)*cos(a),
          side*((pupil?.143:.133)-.16*(x-.671)+r*(pupil?.006:.014)*sin(a))]
      })
    }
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
  float yaw=power*(q+.37*q*q)*sin(beat+3.84*x)+turn*q;
  return vec2(cos(yaw),sin(yaw));
}
void main(){
  L=position;
  level=section;
  zone=part;
  vec3 p=position,n=normal;
  if(p.x<.39){
    float dx=(p.x-.39)/5.;
    vec2 spine=vec2(.39,0.);
    for(int i=0;i<5;i++)spine+=dx*tangent(.39+(float(i)+.5)*dx);
    vec2 axis=tangent(p.x);
    p.xz=spine+vec2(-axis.y,axis.x)*p.z;
    n.xz=mat2(axis,vec2(-axis.y,axis.x))*n.xz;
  }
  if(part==2.){
    float a=trim*smoothstep(.117,.46,abs(L.z))*step(-.3,L.x);
    p.y+=L.z*a;
    n.z-=a*n.y;
  }
  P=(modelMatrix*vec4(p,1.)).xyz;
  N=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader=common+`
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
  float side=abs(L.z);
  vec2 flank=vec2(L.x,L.y-.62*side);
  float grain=noise(flank*326.);
  float mottling=noise(flank*37.);
  float cloud=noise(flank*12.+marking);
  float warp=.068*(mottling-.5)+.155*(cloud-.5);
  // The saddles narrow towards the tail. A second row of much smaller
  // rosettes follows the lateral line, staggered between the saddles.
  float x=.52-L.x;
  float idx=4.14*x+.85*x*x+.042*sin(14.*x+marking)+.054*marking;
  float row=floor(idx+.5);
  float width=.219+.106*hash(vec2(row,marking));
  float edge=.068+.13*hash(vec2(row,marking+8.));
  float a=(idx-row)/width+.16*level+1.78*warp;
  float cap=max(0.,(.62-level)/(.62-edge));
  float band=saddleTone(sqrt(a*a+cap*cap)+warp,.39+.10*cloud);
  float individual=hash(vec2(floor(idx),4.+marking));
  float rosetteX=(fract(idx)-.51+.17*(individual-.5))*(4.7+1.6*individual);
  float rosetteY=(level+.196+.098*sin(19.*x))*(3.21+1.46*individual);
  float rosette=saddleTone(length(vec2(rosetteX,rosetteY))+warp*2.21+.17*sin(5.*rosetteX+rosetteY),.52);
  float head=smoothstep(.42,.806,L.x);
  float bandField=max(band,rosette*smoothstep(-.88,-.35,L.x)*(1.-smoothstep(.23,.32,L.x)));
  bandField*=1.-smoothstep(.42,.68,L.x);

  // Small loose clusters in the gaps, fading out on the snout, pale
  // underside, pectorals and ventral fins.
  vec2 uv=vec2(L.x+.21*L.y,L.y-.72*side+.09*L.z-.21*L.x)*vec2(19.4,22.5);
  uv+=vec2(.42*cloud,.33*mottling)+.36*marking;
  vec2 id=floor(uv);
  float r=.11+.224*hash(id+4.);
  vec2 p=fract(uv)-.5+(.86-2.*r)*(vec2(hash(id),hash(id+8.))-.5);
  float d=length(p*vec2(.94,1.15))+warp*.52;
  float aa=min(.15,.023+fwidth(d)*.47);
  float dots=(1.-smoothstep(r-aa,r+aa,d))*(.55+.24*cloud);
  float belly=smoothstep(-.7,-.39,level);
  float pigment=0.;
  if(zone<.5){
    float between=smoothstep(.33,.51,abs(idx-row))*smoothstep(.2,.62,level);
    float open=smoothstep(.04,.3,abs(level+.17));
    dots*=max(between,max(.44,open))*(1.-.73*head);
    dots*=.18+.82*smoothstep(.064,.137,length(vec2(L.x-.363,L.y)));
    dots*=smoothstep(.039,.07,length(vec2(L.x-.671,L.y-.037)));
    pigment=max(bandField,dots*(1.-smoothstep(.05,.28,bandField)));
  }else if(zone<1.5){
    pigment=.17+dots*.61+.13*smoothstep(.2,.415,L.y);
    belly=.93;
  }else{
    pigment=.17+.26*smoothstep(.14,.46,side)+.14*mottling;
    belly=.37+.63*smoothstep(-.8,.27,n.y);
  }
  vec3 bronze=vec3(.496,.481,.393)+.098*mottling+.066*grain+.066*(cloud-.5);
  vec3 base=mix(vec3(.836,.812,.727),mix(bronze,vec3(.108,.079,.054)+.057*grain,pigment),belly);
  if(zone<.5){
    float y=L.y+.008;
    float row=(L.x-.317+.014*(1.-y*y*142.))/.034;
    float slit=fract(row+.5)-.5;
    float width=.048+min(.36,.51*fwidth(row));
    float taper=1.-smoothstep(.039,.06+.003*clamp(row,0.,4.),abs(y));
    float gills=step(-.5,row)*step(row,4.5)*taper;
    base*=1.+gills*(.14*exp(-80.*(slit+.14)*(slit+.14))-.75*(1.-smoothstep(.0,width,abs(slit))));
    float lip=abs(L.x-.774+side*side*6.1);
    float jaw=(1.-smoothstep(.002,.009+fwidth(lip),lip))*(1.-smoothstep(.071,.108,side))*step(L.y,-.046);
    float nares=1.-smoothstep(.004,.015,length(vec2(L.x-.827,side-.044)));
    float socket=length(vec2(L.x-.67,L.y-.037)*vec2(.72,1.));
    float orbit=(1.-smoothstep(.019,.043,socket))*.52;
    base*=1.-max(max(jaw*.7,orbit),step(L.y,0.)*nares*.78);
  } else if(zone>2.5){
    base=zone<3.5?vec3(.414,.348,.209):vec3(.027,.032,.024);
  }
  float sky=max(0.,n.y);
  float key=max(.0,dot(n,normalize(vec3(-.43,1.,.15))));
  float shine=pow(max(0.,reflect(-v,n).y),23.);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  vec3 c=base*vec3(.934,.99,.924)*(.67+.26*key+.085*sky);
  c+=vec3(.61,.76,.73)*(shine*(zone>2.5?.55:.089)+.076*rim);
  c+=caustic(P)*(.115+.38*base)*(.13+.87*sky)*exp(P.y*.055);
  gl_FragColor=vec4(fogMix(c*(1.-fade*.32)*(1.-dusk*.72),P),1.);
}`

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
  }
}
