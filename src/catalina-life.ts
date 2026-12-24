// A seasonal visitor on the seaward margin of the Avalon kelp forest.
// https://wildlife.ca.gov/Conservation/Marine/MPAs/Casino-Point
// https://www.aquariumofpacific.org/reportcard/info/giant_sea_bass
// https://spottinggiantseabass.msi.ucsb.edu/aboutBass.jsp
import * as T from 'three'
import { common } from './ocean.ts'
import { sheephead } from './sheephead.ts'

const { sin, cos, PI } = Math

// Stereolepis gigas. The first eleven dorsal spines are lower than the
// ten posterior rays. Adults have a truncate tail and rough, small scales.
// https://biogeodb.stri.si.edu/sftep/en/thefishes/species/1098
// https://www.oxy.edu/sites/default/files/assets/key_to_the_sea_basses.pdf
function giantBass(low: boolean) {
  // Axial position, dorsal contour, belly and half width, in total lengths.
  const stations = [
    [-.36,.004,-.005,.004],[-.331,.044,-.049,.028],[-.28,.052,-.056,.035],
    [-.218,.077,-.077,.05],[-.153,.103,-.103,.07],[-.09,.127,-.125,.088],
    [-.012,.15,-.143,.112],[.065,.165,-.157,.13],[.145,.175,-.165,.134],
    [.204,.174,-.16,.128],[.267,.158,-.15,.119],[.316,.134,-.132,.109],
  ]
  // Above and below the hinge the rings diverge to describe two separate
  // lip contours, then turn back into the throat. The lower jaw projects
  // beyond the upper one, even when viewed head on.
  const muzzle = [
    [.358,.104,.336,-.015,.355,-.124,.107],
    [.394,.079,.349,-.028,.394,-.114,.105],
    [.428,.058,.355,-.04,.437,-.095,.103],
    [.447,.047,.36,-.048,.465,-.07,.102],
    [.46,.038,.366,-.052,.486,-.037,.1],
    [.463,.026,.37,-.05,.496,-.008,.096],
    [.457,.015,.376,-.04,.493,.007,.09],
    [.436,.009,.38,-.03,.464,.001,.074],
    [.392,.005,.362,-.023,.423,-.007,.054],
  ]
  const positions: number[] = [], fins: number[] = [], indices: number[] = []
  function sheet(kind: number, rows: number, cols: number, point: (row: number, span: number) => number[]) {
    let i = positions.length / 3
    for (let j = 0; j <= rows; j++) for (let k = 0; k <= cols; k++, i++) {
      positions.push(...point(j, k / cols))
      fins.push(kind, k / cols, j / rows)
      if (j && k) indices.push(i-cols-2, i-1, i, i-cols-2, i, i-cols-1)
    }
  }
  function profile(x: number) {
    const j=stations.findIndex(q=>q[0]>=x)
    const a=stations[j-1], b=stations[j], t=(x-a[0])/(b[0]-a[0])
    return a.map((v,k)=>v+t*(b[k]-v))
  }
  const steps=low ? 12 : 20
  sheet(0,20,steps,(j,s)=>{
    const h=cos(2*PI*s), side=sin(2*PI*s)
    if (j < stations.length) {
      const [x,high,base,w]=stations[j]
      return [x,.5*(high+base+(high-base)*h),w*side]
    }
    const [xt,yt,x,y,xb,yb,w]=muzzle[j-stations.length]
    return [x+((h>0 ? xt : xb)-x)*h*h,y+((h>0 ? yt : yb)-y)*Math.abs(h),w*side]
  })
  const throat=positions.length/3
  positions.push(.355,-.013,0)
  fins.push(0,0,1)
  for(let i=0;i<steps;i++) indices.push(throat,throat-i-1,throat-i-2)

  // Rounded corners and a shallow scallop between successive tail rays.
  sheet(1,18,low ? 2 : 3,(j,b)=>{
    const h=j/9-1
    return [-.313-b*(.181+.006*h*h-.022*h**10-.003*(j%2)),h*(.032+.097*b),.003*b*(j%2)]
  })
  const dorsals=[.009,.051,.074,.086,.093,.095,.095,.09,.076,.06,
    .006,.012,.019,.024,.03,.037,.044,.048,.049,.043,.026]
  const anal=[.012,.039,.053,.061,.064,.064,.062,.058,.034,.027,.013]
  for (const side of [1,-1]) {
    const top=side===1, tips=top ? dorsals : anal
    sheet(2,(tips.length-1)*2,low ? 1 : 2,(j,b)=>{
      const i=Math.floor(j/2), gap=j%2
      const x=top ? -.277+.0255*j/2 : -.246+.0192*j/2
      const h=.5*(tips[i]+tips[i+gap])-gap*(top && i>=10 ? .011 : .004)
      const y=profile(x)[top ? 1 : 2]
      return [x-b*(top && i>=10 ? .037 : .051),y+side*(h*b-.019*(1-b)),.002*gap*b]
    })
    // Base anchored under the gill cover. Overlap the flank at the root
    // and curve around it before fanning out into a rounded paddle.
    const ribs=low ? 8 : 12
    sheet(3,ribs,2,(j,b)=>{
      const f=j/ribs, arc=sin(f*PI)**.69
      return [.217-.021*f-b*(.158+.077*arc-.072*f),-.015-.037*f+b*(.022-.092*f),
        side*(.102+b*(.077+.026*arc))]
    })
    sheet(4,5,1,(j,b)=>[.16-.132*b+.008*j,-.132-b*(.046+.008*j),side*(.038+.041*b)])

    const rows=low ? 7 : 11
    sheet(6,rows,1,(j,b)=>{
      const f=j/rows, y=.094-.2*f
      const x=.2+.04*(1-b)+.2*(f-.44)**2+.004*sin(17*f)
      const [,high,base,w]=profile(x)
      const z=w*Math.sqrt(Math.max(.01,1-((2*y-high-base)/(high-base))**2))
      return [x,y,side*(z-.005+.014*b*sin(PI*f))]
    })
    const id=positions.length/3, n=low ? 6 : 10
    // Cornea faces out and slightly forward along the shoulder slope.
    const eye=(a:number,r:number)=>{
      const dx=.021*r*cos(a), dy=.018*r*sin(a)
      positions.push(.353+dx,.049+dy,side*(.098-.016*r*r-.41*dx-.55*dy))
      fins.push(5,r,0)
    }
    eye(0,0)
    for(const r of low ? [1] : [.65,1]){
      const start=positions.length/3
      for(let j=0;j<n;j++){
        eye(2*PI*j/n,r)
        const a=start+j,b=start+(j+1)%n
        if (start===id+1) indices.push(id,a,b)
        else indices.push(a-n,b-n,b,a-n,b,a)
      }
    }
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(positions,3))
  shape.setAttribute('fin', new T.Float32BufferAttribute(fins,3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  // Average duplicate vertices along the dorsal seam.
  const normal=shape.attributes.normal
  const v=new T.Vector3(), other=new T.Vector3()
  for(let j=0; j<=20; j++) {
    const i=j*(steps+1)
    v.fromBufferAttribute(normal,i).add(other.fromBufferAttribute(normal,i+steps)).normalize()
    for(const k of [i,i+steps]) normal.setXYZ(k,v.x,v.y,v.z)
  }
  return shape
}

const vertexShader = `
uniform float fishTime;
attribute vec3 fin;
varying vec3 P,N,q,wing;
varying float proximity;
void main(){
  float t=fishTime;
  vec3 p=position, n=normal;
  q=p;
  wing=fin;
  proximity=smoothstep(.96,1.72,length(cameraPosition-modelMatrix[3].xyz));
  // The thick head stays almost still. The travelling wave grows past
  // the second dorsal, with a pause between bursts of tail beats.
  float stroke=t*3.07+.57*sin(.83*t);
  float drive=.58+.42*smoothstep(-.6,.75,sin(t*1.27));
  float bend=smoothstep(-.07,.59,-p.x);
  float phase=stroke+5.9*p.x;
  float beat=.101*drive*sin(phase);
  // The tangent swings across the channel in each tight turn. Lead with
  // the nose and let the tail trail around the inside of the arc.
  float steer=smoothstep(.15,.97,abs(normalize(modelMatrix[0].xyz).x));
  p.z+=bend*(beat-.114*steer)-.036*steer*smoothstep(.21,.5,p.x);
  p.x+=2.4*bend*beat*beat;
  n.x+=n.z*bend*(2.7*beat-.59*drive*cos(phase)-.31*steer);
  if(fin.x==0. || fin.x==6.){
    float breath=.5+.5*sin(3.85*t+.33*sin(.42*t));
    p.z*=1.+.041*breath*(1.-smoothstep(.0,.096,abs(p.x-.218)));
    if(fin.x==0.){
      float gape=smoothstep(.63,.89,fin.z)*(.5+.5*sin(3.85*t+.33*sin(.42*t)+.92));
      p.y+=gape*(.002-.012*smoothstep(.21,.44,min(fin.y,1.-fin.y)));
    }else{
      p.z+=sign(q.z)*.004*breath*fin.y*sin(3.14159*fin.z);
    }
  }
  if(fin.x==3.){
    float paddle=1.32*stroke+.71*sign(q.z);
    p.z+=sign(q.z)*fin.y*.031*sin(paddle-.32*fin.y);
    p.y+=.018*fin.y*cos(paddle-.57*fin.z);
    n.x+=.12*n.z*sign(q.z)*sin(paddle);
  }
  N=normalize(mat3(modelMatrix)*n);
  P=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = common + `
varying vec3 P,N,q,wing;
varying float proximity;
void main(){
  if(proximity<1. && fract(dot(gl_FragCoord.xy,vec2(.443,.743)))>proximity)discard;
  vec3 v=normalize(cameraPosition-P), n=normalize(N);
  if(wing.x<.5 || dot(n,v)<0.)n=-n;
  vec3 body;
  vec2 p=q.xy;
  float grain=noise((p+vec2(0.,q.z*.32))*370.);
  float cloud=noise(p*15.+.096*grain);
  float sheen=.0;
  if(wing.x>.5 && wing.x<4.5){
    // Fine rays under a dark membrane. The thicker spines continue
    // to the scalloped leading edge of the first dorsal.
    float rays=wing.z*(wing.x<1.5?18.:wing.x<2.5?(p.y>0.?20.:10.):wing.x<3.5?18.:5.);
    float phase=6.283*(rays+.077*sin(5.*wing.y));
    float rib=(.5+.5*cos(phase))*(1.-smoothstep(.11,.69,fwidth(rays)));
    float edge=smoothstep(.86,1.,wing.y);
    float root=1.-smoothstep(.07,.58,wing.y);
    float finNoise=noise(p*93.+q.z*60.);
    body=mix(vec3(.147,.148,.141),vec3(.34,.32,.27),.39*rib+.19*cloud+.17*finNoise);
    body+=vec3(.069,.067,.052)*root;
    body*=1.-.36*edge;
    body+=.044*smoothstep(.978,1.,wing.y);
    if(wing.x>2.5)body*=.84+.35*(1.-wing.z);
    n.x+=.072*sin(phase)*rib;
  }else if(wing.x>4.5 && wing.x<5.5){
    vec2 e=(p-vec2(.353,.049))/vec2(.021,.018);
    float r=length(e);
    float radial=.44+.28*sin(17.*atan(e.y,e.x))+.28*grain;
    vec3 iris=mix(vec3(.177,.119,.084),vec3(.627,.46,.235),radial);
    iris*=.75-.44*e.y;
    body=mix(vec3(.026,.034,.037),iris,smoothstep(.38,.48,r));
    body=mix(body,vec3(.176,.173,.146),smoothstep(.63,.86,r));
    sheen=1.-smoothstep(.48,.83,r);
  }else{
    float cover=step(5.5,wing.x);
    float depth=p.y-.025*(cloud-.5);
    float silver=1.-smoothstep(-.164,-.065,depth);
    float throat=1.-smoothstep(-.107,-.051,depth);
    float lateral=p.y-.046+.53*(p.x-.073)*(p.x-.073);
    // About sixty rows to the gill plate. Each row overlaps the previous
    // one. Reduce scale relief as it falls below screen resolution.
    vec2 uv=vec2(p.x+.036*p.y,lateral)*vec2(104.,113.)+.24*cloud;
    float detail=1.-smoothstep(.31,1.25,max(fwidth(uv.x),fwidth(uv.y)));
    uv.x+=.5*mod(floor(uv.y),2.);
    vec2 tile=fract(uv)-.5;
    float scale=hash(floor(uv)+sign(q.z)*.14);
    float arc=tile.x+.92*tile.y*tile.y;
    float scallop=1.-smoothstep(.01,.12,abs(arc+.192));
    float flank=1.-smoothstep(.169,.269,p.x);
    float relief=detail*(.25+.75*flank)*(1.-smoothstep(.289,.406,p.x));
    body=mix(vec3(.259,.245,.211),vec3(.532,.503,.416),.56*cloud+.24*grain+.145);
    body*=1.-.52*smoothstep(.008,.188,depth);
    // Uneven, muted adult blotches, with independent marking layouts.
    vec2 field=p*vec2(11.7,12.3)+vec2(.25*cloud,.19*noise(p*41.))+sign(q.z)*7.59;
    vec2 cell=floor(field);
    float seed=hash(cell);
    vec2 dotPos=fract(field)-.5+.36*(vec2(hash(cell+6.),hash(cell+19.))-.5);
    float spots=(1.-smoothstep(.053+.14*seed,.27+.103*seed,length(dotPos)))*step(.13,seed);
    body*=1.-(.31+.32*seed)*spots*flank*smoothstep(-.143,-.056,depth);
    body=mix(body,vec3(.647,.603,.538)*(.83+.2*cloud+.07*grain),.79*silver);
    body+=.057*(1.-smoothstep(.0,.006,abs(lateral)))*flank;
    body+=relief*(.054*(scale-.5)-.043*scallop+.015);
    n.x+=.109*relief*(scallop-.3);
    // The overhanging operculum casts a narrow shadow. The exposed
    // end of the upper jaw sits between it and the lower lip.
    float f=(.094-p.y)*5.;
    float gill=p.x-.2-.2*(f-.44)*(f-.44)-.004*sin(17.*f);
    float cheek=smoothstep(.0,.18,f)*(1.-smoothstep(.84,.99,f));
    body*=1.-.43*(1.-smoothstep(.001,.018,abs(gill+.005)))*cheek*(1.-cover);
    body+=.077*cover*smoothstep(.71,1.,wing.y)*cheek;
    float pre=gill-.064-.013*sin(4.1*f);
    body*=1.-.23*(1.-smoothstep(.002,.01,abs(pre)))*cheek;
    float muzzle=smoothstep(.275,.336,p.x);
    float fold=abs(p.y+.049-.52*(p.x-.331));
    body+=vec3(.074,.064,.053)*(1.-smoothstep(.004,.018,fold))*muzzle;
    float jaw=wing.z*20.;
    if(cover<.5){
      float lip=smoothstep(14.9,16.7,jaw);
      float cleft=smoothstep(17.45,18.65,jaw);
      float edge=smoothstep(.04,.2,abs(wing.y-.5));
      vec3 flesh=vec3(.405,.316,.253)*(.87+.14*grain+.29*(1.-edge));
      body=mix(body,flesh,lip*.88);
      body=mix(body,vec3(.052,.037,.033),cleft);
      body*=.83+.17*smoothstep(.0,.39,abs(jaw-15.3));
      sheen=.27*lip*(1.-cleft);
    }
    float eye=length((p-vec2(.353,.049))*vec2(.85,1.));
    body*=.36+.64*smoothstep(.012,.036,eye);
    body+=.086*(1.-smoothstep(.0,.006,abs(eye-.026)))*smoothstep(.021,.059,p.y);
    float nostril=length((p-vec2(.401,.032))*vec2(.72,1.));
    body*=1.-.71*(1.-smoothstep(.001,.005,nostril));
    body+=.126*throat*smoothstep(.71,.96,noise(p*69.));
  }
  n=normalize(n);
  vec3 sun=normalize(vec3(-.47,1.,-.26));
  float spec=pow(max(0.,dot(reflect(-v,n),sun)),26.);
  float rim=pow(1.-clamp(dot(n,v),.0,1.),3.);
  float key=smoothstep(-.8,.83,dot(n,sun));
  float dapple=caustic(P);
  vec3 col=body*(.63+.145*n.y+.28*key+(.23+.28*key)*dapple+.19*sunPatch(P));
  col+=vec3(.246,.312,.32)*(spec*(.36+sheen)+.18*rim);
  col+=sheen*vec3(.23,.31,.35)*smoothstep(.35,.9,reflect(-v,n).y);
  col*=mix(vec3(.67,.881,.967),vec3(1.),smoothstep(.0,.71,lamp(P)))*(1.-.76*dusk);
  gl_FragColor=vec4(fogMix(col,P),1.);
}`

function seaBass(world, parent: T.Object3D, fishTime: T.IUniform<number> = { value: 0 }) {
  const bass = new T.Mesh(giantBass(world.low), new T.ShaderMaterial({
    uniforms: { ...world.sea.u, fishTime }, vertexShader, fragmentShader, side: T.DoubleSide,
  }))
  bass.name = 'Giant sea bass'
  bass.scale.setScalar(1.37)
  parent.add(bass)
  return bass
}

export function bassPortrait(world, root: T.Group) {
  // Alarm can speed up a subject's stroke without speeding up the caustics.
  const clock = { value: 0 }
  seaBass(world, root, clock)
  return (t: number) => { clock.value = t }
}

export function casinoLife(world) {
  const bass = seaBass(world, world.scene, world.sea.u.t)
  const target = world.dive.target ?? world.dive.site.max
  const patrol = sheephead(world, [6.57,4.32,5.84])
  // A long seaward circuit, with a single near-shore turn every four
  // minutes. The phase differs between line stations. Keep the visitor
  // moving beyond the haze, so even a long orbit never sees it pop in.
  const turn=target===15 ? 35 : target===10 ? 118 : 187
  return (t: number, depth: number) => {
    patrol(t, depth)
    const a = (t-turn)*PI/120
    const s = sin(a), c = cos(a)
    const side = Math.tanh(3.46*s)
    const x = -2.43-.75*side, z = 19.16-24.4*c
    const d = 2.17+.744*target+.11*z+.16*sin(a*2)
    bass.position.set(x,-d,z)
    const dx = -.75*3.46*c*(1-side*side), dz = 24.4*s, dy = -.11*dz-.32*cos(2*a)
    bass.rotation.set(.044*sin(t*1.08)-.15*c**12,Math.atan2(-dz,dx),Math.atan2(dy,Math.hypot(dx,dz)),'YZX')
  }
}
