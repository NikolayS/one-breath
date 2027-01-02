// The school in the shadow of the undercut at Dean's Blue Hole.
// https://verticalblue.net/deans-blue-hole
// https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/tarpon/
import * as T from 'three'
import { common, randGen } from './ocean.ts'
import type { WaterDay } from './water-day.ts'

const { sin, cos, PI } = Math

// Sections from the tip of the jutting lower jaw to the narrow caudal
// peduncle. Local x, upper/lower silhouette and half thickness, in lengths.
const stations = [
  [-.50,.035,.026,.005], [-.492,.040,.012,.010], [-.482,.035,-.003,.016],
  [-.474,.044,-.014,.022], [-.444,.053,-.037,.028], [-.417,.058,-.049,.034],
  [-.38,.064,-.057,.041], [-.32,.075,-.068,.047], [-.27,.082,-.074,.050],
  [-.178,.092,-.076,.052], [-.075,.093,-.073,.049], [.011,.087,-.068,.044],
  [.074,.081,-.067,.038], [.126,.067,-.058,.031], [.196,.049,-.044,.024],
  [.256,.032,-.030,.017], [.301,.024,-.020,.011], [.335,.023,-.019,.009],
  [.363,.029,-.025,.004], [.384,.014,-.008,.002],
]

type Point = [x: number, y: number, z?: number]
export function tarponSkin(low: boolean) {
  const xyz: number[] = [], part: number[] = [], faces: number[] = []
  const sides = low ? 8 : 16
  function point(x: number, y: number, z: number, kind: number) {
    xyz.push(x, y, z)
    return part.push(kind) - 1
  }
  for (const [x, top, bottom, width] of stations) {
    for (let j = 0; j < sides; j++) {
      const a = j * PI * 2 / sides
      const i = point(x, (top + bottom + (top - bottom) * cos(a)) * .5, width * sin(a), 0)
      const next = j + 1 === sides ? i + 1 - sides : i + 1
      if (i >= sides) faces.push(i-sides, next-sides, i, i, next-sides, next)
    }
  }
  for (let j = 1; j + 1 < sides; j++) {
    const end = part.length - sides
    faces.push(0, j+1, j, end, end+j, end+j+1)
  }

  function fan(hub: Point, outline: Point[], type: number, sign = 1) {
    const add = ([x,y,z=0]: Point) => point(x,y,sign*z,type)
    const root = add(hub)
    for (const p of outline) {
      const i = add(p)
      if (i > root + 1) faces.push(root,i-1,i)
    }
  }
  // Deep fork, soft lobe tips, swept anal fin and the single long
  // trailing ray of the dorsal. Paired fins leave the side of the body.
  for (const side of [-1, 1]) {
    fan([.344,.004], [[.31,side*.016],[.368,side*.048],[.44,side*.114],
      [.499,side*.147],[.487,side*.118],[.444,side*.054],[.392,side*.019],[.37,0],[.31,0]], 1)
    fan([-.317,-.028,.037], [[-.336,-.008,.043],[-.264,-.039,.065],[-.177,-.070,.096],
      [-.208,-.076,.092],[-.308,-.047,.042]], 2, side)
    fan([-.073,-.062,.019], [[-.094,-.067,.024],[-.011,-.118,.048],
      [.009,-.119,.052],[-.031,-.075,.02]],2,side)
  }
  fan([.052,.074], [[-.023,.081],[.038,.151],[.052,.158],[.085,.122],
    [.125,.098],[.134,.087],[.111,.066]],1)
  fan([.113,.088], [[.099,.106],[.176,.117],[.293,.11],[.18,.11],[.115,.092]],1)
  fan([.169,-.038], [[.096,-.05],[.149,-.099],[.16,-.096],
    [.198,-.069],[.269,-.047],[.22,-.034]],1)

  const geo = new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('fin',new T.Float32BufferAttribute(part,1))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  return geo
}

const stroke = `
  uniform vec4 visit;
  attribute float fin;
  varying float kind, light, glint, film;
  varying vec3 P, local;
  void main(){
    kind=fin; local=position;
    float id=float(gl_InstanceID);
    float clock=visit.x+visit.y;
    // A pair of beats and a short coast. Individuals in a rank are
    // slightly out of step but hold their course through the glide.
    float cycle=1.93*clock+id*3.6+.52*cos(.73*clock+id);
    float beat=clock*(4.83+.45*cos(id*11.))+id*4.1+1.11*sin(cycle);
    float phase=beat-position.x*5.5;
    float aft=max(0.,position.x+.21);
    float effort=.52+.48*smoothstep(-.9,.33,cos(cycle-aft*1.2));
    float amp=.007+.18*effort*aft*aft;
    float slope=.36*effort*aft*sin(phase)-5.5*amp*cos(phase);
    vec3 p=position;
    p.z+=amp*sin(phase);
    p.x-=slope*position.z+.033*aft*sin(phase)*sin(phase);
    if(fin>1.5)p.y+=.014*sin(.49*beat)*smoothstep(.05,.11,abs(p.z));
    vec3 n=normalize(mat3(instanceMatrix)*vec3(normal.x-normal.z*slope,normal.y,normal.z));
    P=(instanceMatrix*vec4(p,1.)).xyz;
    vec3 eye=normalize(cameraPosition-P);
    vec3 sun=normalize(vec3(-.48,1.,.2));
    float flash=dot(reflect(-eye,n),sun);
    float grazing=max(0.,dot(reflect(-eye,n),normalize(vec3(.9,.32,-.14))));
    glint=pow(max(.0,flash),12.)*.9+pow(grazing,18.)*.86;
    film=.55+.2*sin(4.32*id)+.25*n.y;
    light=.52+.27*n.y+.22*abs(dot(n,eye));
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`

const silver = common + `
  uniform vec4 visit;
  varying float kind,light,glint,film;
  varying vec3 P,local;
  void main(){
    if(cameraPosition.y>0. || mirrorPass>.5) discard;
    vec2 p=local.xy;
    float width=max(.0007,fwidth(p.x)+fwidth(p.y));
    float head=1.-smoothstep(-.352,-.321,p.x);
    float back=smoothstep(-.013,.082,p.y+.028*smoothstep(.0,.29,p.x));
    vec3 flank=mix(vec3(.46,.66,.75),vec3(.70,.77,.72),film);
    vec3 col=mix(flank,vec3(.042,.135,.166),back);
    float detail=1.-smoothstep(.005,.018,width);
    if(kind>.5){
      float ribs=sin(dot(p,vec2(417.,-306.)));
      col=vec3(.075,.193,.206)*(.9+.11*detail*ribs+.28*light);
    }else{
      // Stagger the large scales, then filter out the pattern well
      // before it would flicker in the distance.
      vec2 q=vec2(p.x-.36*p.y,p.y+.043*p.x*p.x+.03*p.x)*vec2(43.,64.);
      q.x+=mod(floor(q.y),2.)*.5+.16*sin(2.72*floor(q.y));
      vec2 cell=fract(q)-.5;
      float arc=length((cell+vec2(.28,0.))*vec2(.88,1.));
      float scales=(1.-head)*detail;
      float fleck=hash(floor(q));
      col*=1.+scales*(.13*(fleck-.5)-.095*smoothstep(.49,.7,arc));
      col*=light*(1.-.12*exp(-abs(p.y-.004+.018*p.x)*160.));
      float silver=.44+.56*smoothstep(-.08,.016,p.y);
      silver*=1.+scales*(.66*(fleck-.5)+.17*(1.-smoothstep(.02,.12,abs(arc-.50))));
      col+=vec3(.52,.72,.79)*silver*glint*(.45+.54*visit.z)*(1.-.77*back);
      if(head>0.){
        // The gill cover is a convex plate which catches a strip of
        // light above its lower edge. It ends before the spine.
        float gill=p.x+.354+7.4*(p.y+.002)*(p.y+.002);
        float plate=smoothstep(-.068,-.039,p.y)*(1.-smoothstep(.018,.053,p.y));
        col*=1.+plate*(.14*sin(103.*gill+.2)-.43*(1.-smoothstep(.0007,.005+.23*width,abs(gill))));
        float jaw=p.y-.033+.78*(p.x+.488);
        float cheek=1.-smoothstep(-.433,-.407,p.x);
        col*=1.-cheek*(.55*(1.-smoothstep(.0006,.004+.27*width,abs(jaw)))+.14*smoothstep(.01,.025,jaw));
        vec2 iris=p-vec2(-.424,.022);
        float eye=length(iris);
        col*=1.-.52*(1.-smoothstep(.014,.023+.5*width,eye));
        col=mix(col,vec3(.59,.67,.53)*(.76-.27*sin(iris.y*160.)),1.-smoothstep(.012,.015+.22*width,eye));
        col=mix(col,vec3(.013,.044,.051),1.-smoothstep(.007,.010+.14*width,eye));
        col+=.47*(1.-smoothstep(.001,.004,length(iris+vec2(.003,-.005))));
      }
    }
    float day=(.73+.27*visit.z)*(1.-.88*dusk);
    vec3 lit=fogMix(col*day,P);
    // Disappear into the same light as the surrounding water before
    // the school leaves the render list on a deep dive.
    lit=mix(lit,underwater(normalize(P-cameraPosition)),smoothstep(14.,23.,length(P-cameraPosition)));
    gl_FragColor=vec4(lit,1.);
  }`

// A loose shoal follows the curve below the balconies. Several ranks
// have room to bank at different heights. No per-frame allocation or
// accumulated state, including when seeking a replay backwards.
export function tarpon(world: {scene: T.Scene, low: boolean, sea: {u: Record<string,T.IUniform>}}, day: WaterDay) {
  const { scene, low, sea } = world
  const count = low ? 7 : 13
  const mat = new T.ShaderMaterial({ uniforms: sea.u, vertexShader: stroke, fragmentShader: silver, side: T.DoubleSide })
  const fish = new T.InstancedMesh(tarponSkin(low),mat,count)
  fish.name='Atlantic tarpon'
  // Set once per frame from the school centre, including tail travel.
  // Let Three skip the call altogether when looking away from the bank.
  fish.boundingSphere=new T.Sphere(new T.Vector3(),8.8)
  fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
  const rng=randGen(3149+day.visit)
  const members=Array.from({length:count}, (_,i)=>({
    offset: (i%5-2)*.344+(rng()-.5)*.036 + (Math.floor(i/5)%2)*.14,
    level: 17.7+Math.floor(i/5)*1.12+rng()*1.35,
    // Stagger the lanes, leaving .84 m between their centres even at
    // the limits of the independent weave and each fish's own offset.
    radius: 6.45+1.44*Math.floor(i/5)+rng()*.32,
    length: .94+rng()*.54,
    phase: rng()*PI*2,
  }))
  const pose=new T.Object3D()
  scene.add(fish)
  return (time:number, depth:number) => {
    fish.visible=depth<48 && sea.u.dusk.value<.65
    if(!fish.visible)return
    const t=time+day.phase, school=1.98+.057*(t-23)+.23*sin(.081*t)
    fish.boundingSphere.center.set(-sin(school)*7.5,-19,-cos(school)*7.5)
    for (let i=0;i<members.length;i++) {
      const m=members[i]
      const a=school+m.offset+.032*sin(t*.31+m.phase)
      const r=m.radius+.14*sin(t*.22+m.phase)
      pose.position.set(-sin(a)*r,-m.level+.33*sin(t*.33+m.phase),-cos(a)*r)
      pose.rotation.set(.18*cos(t*.43+m.phase),a+.21*cos(.22*t+m.phase),-.12*cos(.33*t+m.phase),'YXZ')
      pose.scale.setScalar(m.length)
      pose.updateMatrix()
      fish.setMatrixAt(i,pose.matrix)
    }
    fish.instanceMatrix.needsUpdate=true
  }
}
