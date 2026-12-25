// Semicossyphus pulcher on the rocky side of La Jolla. Body profile,
// dimorphism and the white chin follow Monterey Bay Aquarium's species guide.
// https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/california-sheephead
import * as T from 'three'
import { common } from './ocean.ts'

const { PI, sin, cos } = Math

function wrasse(low: boolean, portrait = false) {
  // From the narrow caudal peduncle through the shoulder to the lips.
  // x, dorsal line, ventral line and half-width in body lengths.
  const sections = [
    [-.374, .007, -.014, .002], [-.342, .053, -.052, .031], [-.275, .054, -.054, .039],
    [-.184, .087, -.081, .054], [-.062, .131, -.127, .078], [.061, .148, -.153, .09],
    [.159, .155, -.161, .096], [.235, .161, -.156, .094], [.307, .161, -.154, .087],
    [.369, .144, -.151, .079], [.418, .092, -.139, .071], [.455, .036, -.12, .063],
    [.48, -.003, -.095, .047], [.491, -.022, -.072, .031], [.496, -.032, -.051, .001],
  ]
  const xyz: number[] = [], fin: number[] = [], faces: number[] = []
  function grid(rows: number, cols: number, kind: number, point: (a: number, b: number) => number[]) {
    let i = xyz.length / 3
    for (let j = 0; j <= rows; j++) for (let k = 0; k <= cols; k++, i++) {
      xyz.push(...point(j, k / cols))
      fin.push(kind, k / cols)
      if (j && k) faces.push(i-cols-2, i-1, i, i-cols-2, i, i-cols-1)
    }
  }
  // Only the camera subject is large enough to show the forehead and
  // lips between rings. Retain the small mesh for the background patrol.
  const steps=portrait ? (low ? 2 : 3) : 1
  function section(j:number) {
    const k=Math.floor(j/steps), u=j/steps-k
    if (!u) return sections[k]
    const p=sections[Math.max(0,k-1)], a=sections[k], b=sections[k+1], c=sections[Math.min(sections.length-1,k+2)]
    return a.map((v,i)=>v+(b[i]-v)*u*u*(3-2*u)+.5*u*(1-u)*((1-u)*(b[i]-p[i])-u*(c[i]-v)))
  }
  const rows=(sections.length - 1)*steps
  const cols=portrait ? (low?16:24) : (low?12:20)
  // Share the dorsal vertices so the normals stay continuous across the spine.
  for(let j=0;j<=rows;j++){
    const [x, top, bottom, width] = section(j)
    for(let k=0;k<cols;k++){
      const a=2*PI*k/cols, y=.5*(top+bottom+(top-bottom)*cos(a))
      const front=T.MathUtils.smoothstep(x,.374,.493)
      const groove=y+.042+.35*(.49-x)
      const lips=front*Math.exp(-((groove/.008)**2))
      const i=j*cols+k, next=j*cols+(k+1)%cols
      xyz.push(x-.014*lips,y,(width-.006*lips*width/.064)*sin(a))
      fin.push(0,0)
      if(j)faces.push(i-cols,i,next,next,next-cols,i-cols)
    }
  }
  // Slightly concave tail and a long unbroken spiny dorsal fin.
  grid(14, 3, 1, (j, b) => {
    const f = j / 7 - 1
    const radius=.172+.017*f*f-.009*f**10+.002*cos(j*PI)
    return [-.307 - b * radius, f * (.043 + .067*b), .006*sin(j*PI/3)*b]
  })
  for (const side of [-1, 1]) {
    const end = side > 0 ? 7 : 5
    const rays=portrait ? 4 : 2
    grid(rays * (end - 1), 2, 2, (j, b) => {
      const i = Math.floor(j / rays) + 1, u = j / (rays * (end - 1))
      const [x, y] = [0, side > 0 ? 1 : 2].map(k =>
        sections[i][k]+(j%rays)/rays*(sections[i+1][k]-sections[i][k]))
      const h = (portrait ? .049 : .066) * sin(PI * u) ** .55 + (j % 2) * (portrait ? .005 : .009)
      return [x - b * (.027 + .054*(1-u)), y + side * (h*b - .019*(1-b)), 0]
    })
    grid(8, 3, 3, (j, b) => {
      const f = j / 8
      return [.163-.016*f-b*(.111+.046*sin(f*PI)), -.017-.032*f+b*(.059-.096*f-.008*sin(PI*b)), side*(.077+b*.074)]
    })
    if (portrait) {
      grid(6,3,4,(j,b)=>[.133-b*(.137-.028*j/6),-.135+b*(-.045+.021*j/6),side*(.036+b*.028)])
      // Set the cornea just proud of the cheek.
      grid(7,12,5,(j,b)=>{
        const r=sin(PI*j/7), d=.018*r*cos(2*PI*b)
        return [.338+d,.039+.018*r*sin(2*PI*b),side*(.078-.117*d-.009*cos(PI*j/7))]
      })
      // Short opposing canines in the opening between the fleshy lips.
      for(const upper of [-1,1]) grid(3,6,6,(j,b)=>{
        const u=j/3, a=2*PI*b, r=.0036*(1-u**1.5)
        return [.487+.003*sin(PI*u)+r*cos(a),-.042+upper*(.014-.011*u),side*(.013+.004*upper+r*sin(a))]
      })
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('fin', new T.Float32BufferAttribute(fin, 2))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

const vertexShader = `
uniform float fishTime;
attribute vec2 fin;
varying vec3 P,N,q;
varying vec2 edge;
varying float proximity;
flat varying float male;
void main(){
  #ifdef USE_INSTANCING
    mat4 frame=instanceMatrix;
    male=gl_InstanceID==0?1.:0.;
  #else
    mat4 frame=modelMatrix;
    male=1.;
  #endif
  proximity=smoothstep(.54,.89,length(cameraPosition-frame[3].xyz));
  vec3 p=position;
  q=p;
  edge=fin;
  float offset=float(gl_InstanceID)*2.37;
  float stroke=fishTime*6.77+offset+.65*sin(fishTime*1.47+offset);
  float bend=smoothstep(.0,.53,-p.x);
  float beat=sin(stroke+p.x*5.7);
  p.z+=bend*.113*beat;
  p.x+=bend*.032*beat*beat;
  // Females have a less pronounced forehead hump.
  p.y-=(1.-male)*.04*smoothstep(.03,.14,p.y)*smoothstep(.19,.31,p.x);
  if(fin.x>2.5 && fin.x<4.5){
    float row=stroke*1.36+sign(p.z)*.58;
    p.z+=sign(p.z)*fin.y*(fin.x>3.5?.008:.037)*sin(row);
    p.y+=fin.y*(fin.x>3.5?.008:.022)*cos(row);
    p.x+=fin.y*.022*sin(row);
  }
  vec3 n=normal;
  n.x+=n.z*.34*bend*beat;
  N=normalize(mat3(frame)*n);
  P=(frame*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = common + `
varying vec3 P,N,q;
varying vec2 edge;
varying float proximity;
flat varying float male;
void main(){
  if(proximity<1. && fract(dot(gl_FragCoord.xy,vec2(.443,.743)))>proximity)discard;
  vec3 v=normalize(cameraPosition-P);
  vec3 n=normalize(N);
  if(dot(n,v)<0.) n=-n;
  vec2 face=q.xy;
  float stain=noise(face*57.);
  float grain=noise(face*271.);
  float back=smoothstep(-.15,.124,q.y);
  float seam=q.x-.197+.052*smoothstep(.03,.104,-q.y)+.023*cos(29.*q.y)+.022*(stain-.5);
  float flank=(1.-smoothstep(-.014,.018,seam))*smoothstep(-.18,-.07,q.x+.13*q.y);
  vec3 charcoal=vec3(.065,.119,.139)*(.82+.32*stain+.25*grain);
  vec3 coral=mix(vec3(.79,.518,.423),vec3(.852,.276,.195),smoothstep(-.14,.06,q.y));
  vec3 body=mix(vec3(.56,.287,.264),mix(charcoal,coral,flank),male);
  if(edge.x>5.5){
    body=vec3(.94,.914,.803);
  }else if(edge.x>4.5){
    vec2 e=q.xy-vec2(.338,.039);
    float iris=length(e);
    body=mix(vec3(.11,.158,.154),vec3(.796,.377,.218)*(.63+.43*grain),1.-smoothstep(.011,.015,iris));
    body=mix(body,vec3(.009,.019,.024),1.-smoothstep(.006,.008,iris));
    body+=vec3(.28,.45,.49)*smoothstep(.086,.087,abs(q.z));
    body+=.87*(1.-smoothstep(.0005,.0034,length(e-vec2(.002,.004))));
  }else if(edge.x>.5){
    #ifdef PORTRAIT
    float stem=edge.x<1.5?atan(q.y,-.25-q.x):edge.x<2.5?q.x-.23*abs(q.y):atan(q.y+.03,.195-q.x);
    float phase=stem*(edge.x<1.5?75.:edge.x<2.5?210.:97.);
    float rays=sin(phase)*(1.-smoothstep(1.6,3.3,fwidth(phase)));
    float rim=smoothstep(.71,1.,edge.y);
    body=mix(body,charcoal,.68)*(.93+.084*rays);
    if(edge.x>2.5){
      vec3 membrane=mix(vec3(.226,.164,.139),vec3(.161,.234,.242),smoothstep(.06,.86,edge.y));
      body=mix(body,membrane,.39+.46*edge.y)*(.98+.112*rays+.086*(grain-.4));
    }
    if(edge.x<1.5) body+=.19*smoothstep(.78,.97,edge.y);
    body+=vec3(.05,.072,.08)*(.29+rim+.26*rays);
    #else
    float rays=sin((q.y+q.x*.26)*290.);
    body=mix(body,charcoal,.53)*(.72+.28*rays);
    #endif
  }else{
    // The jaw stays full up to the mouth. Its ragged white patch
    // terminates well before the front of the coral saddle.
    float lip=q.y+.042+.35*(.49-q.x);
    float chin=smoothstep(.294,.391,q.x+.067*(stain-.5)+.038*(grain-.5))*
      (1.-smoothstep(-.018,-.009,lip+.008*(stain-.5)));
    body=mix(body,vec3(.926,.943,.903)*(.94+.12*grain),chin);
    float mouth=smoothstep(.37,.468,q.x);
    body*=1.-.83*mouth*(1.-smoothstep(.002,.008,abs(lip)));
    body+=vec3(.085,.091,.095)*mouth*(1.-smoothstep(.0,.013,abs(lip-.012)));
    float lid=length(face-vec2(.338,.039));
    body*=.54+.46*smoothstep(.014,.027,lid);
    float operculum=q.x-.177-.026*sin(23.*q.y)+.019*cos(15.*q.y);
    body*=1.-.39*(1.-smoothstep(.001,.009,abs(operculum)))*(1.-smoothstep(.054,.113,abs(q.y)));
    #ifndef PORTRAIT
      body=mix(body,vec3(.55,.235,.147),1.-smoothstep(.01,.018,lid));
      body=mix(body,vec3(.012,.02,.015),1.-smoothstep(.005,.01,lid));
    #else
      float scaleY=(q.y+1.08*(q.x-.072)*(q.x-.072))*56.;
      vec2 cell=vec2(46.*q.x+.5*floor(scaleY),scaleY);
      vec2 f=fract(cell)-.5;
      float relief=f.x+.86*f.y*f.y;
      float scales=1.-smoothstep(.12,.209,q.x);
      float sharp=1.-smoothstep(.29,.83,max(fwidth(scaleY),fwidth(q.x*46.)));
      body*=1.+sharp*scales*(.158*hash(floor(cell))-.076-.21*smoothstep(.26,.49,relief)
          +.075*smoothstep(-.26,.16,relief));
      body+=vec3(.018,.026,.034)*smoothstep(.61,.98,1.-dot(n,v))*(.37+.63*back);
      body*=1.-.53*(1.-smoothstep(.0015,.006,length(face-vec2(.395,.055))));
    #endif
    body*=1.-.23*back*back;
  }
  vec3 sun=normalize(vec3(-.47,1.,-.26));
  float spec=pow(max(.0,dot(reflect(-v,n),sun)),28.);
  vec3 col=body*(.81+.17*n.y+.31*caustic(P)+.16*sunPatch(P));
  col*=mix(vec3(.63,.87,.91),vec3(1.),smoothstep(.0,.71,lamp(P)))*(1.-.74*dusk);
  float ridge=smoothstep(.91,1.,n.y)*(1.-smoothstep(.2,.3,q.x));
  col*=1.-.21*ridge;
  col+=body*lamp(P)+vec3(.131,.168,.157)*spec*(1.-.88*ridge)*smoothstep(.05,.46,dot(n,v));
  gl_FragColor=vec4(fogMix(col,P),1.);
}`

function wrasseSkin(world, fishTime: T.IUniform<number> = { value: 0 }) {
  return new T.ShaderMaterial({
    uniforms: { ...world.sea.u, fishTime }, vertexShader, fragmentShader, side: T.DoubleSide,
  })
}

export function sheepheadPortrait(world, root: T.Group) {
  const clock = { value: 0 }
  const skin=wrasseSkin(world, clock)
  skin.defines.PORTRAIT=true
  const fish = new T.Mesh(wrasse(world.low,true), skin)
  fish.name = 'California sheephead'
  fish.scale.setScalar(.74)
  root.add(fish)
  return (t: number) => { clock.value = t }
}

export function sheephead(world, levels = [14.51, 12.36, 15.1]) {
  const fish = new T.InstancedMesh(wrasse(world.low), wrasseSkin(world, world.sea.u.t), 3)
  fish.name = 'California sheephead'
  fish.frustumCulled = false
  fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
  world.scene.add(fish)
  const o = new T.Object3D()
  // Independent foraging circuits. Slow at each inspection, dip the snout,
  // then resume cruising. No integration state, so replay seeks are exact.
  return (t: number, depth: number) => {
    fish.visible = depth > 2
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
