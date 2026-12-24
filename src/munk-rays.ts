import * as T from 'three'
import { common } from './ocean.ts'

// Mobula munkiana. Disc width is one local unit. The head projects
// beyond the pectorals, with short rolled cephalic fins and no spine.
// https://www.mantatrust.org/mobula-munkiana
// https://biogeodb.stri.si.edu/sftep/en/thefishes/species/271
function munkiana() {
  const positions: number[] = [], indices: number[] = []
  const point = (x: number, y: number, z: number) => positions.push(x,y,z)/3 - 1
  function join(start: number, n: number) {
    for (let j=0; j<n; j++) {
      const a=start+j, b=start+(j+1)%n
      indices.push(a-n,b-n,b,a-n,b,a)
    }
  }
  // Half span, leading edge, trailing edge, thickness.
  const chords = [
    [0,.214,-.219,.061], [.054,.213,-.207,.054], [.083,.192,-.173,.037],
    [.107,.133,-.146,.027], [.204,.091,-.111,.019], [.331,.038,-.091,.012],
    [.46,-.031,-.082,.006], [.5,-.069,-.074,.001],
  ]
  for (let k=-7; k<=7; k++) {
    const [z,front,rear,h]=chords[Math.abs(k)]
    const start=positions.length/3
    for (let j=0; j<8; j++) {
      const a=j*Math.PI/4
      const u=.5+.5*Math.cos(a)
      point(rear+u*(front-rear), h*Math.sin(a)*(.69+.62*u)+.012*u*(1-u), Math.sign(k)*z)
    }
    if (k>-7) join(start,8)
  }
  for (const s of [-1,1]) {
    for (const [x,y,z,r] of [[.192,-.005,.056,.023],[.234,-.012,.056,.014],[.277,-.021,.048,.006]]) {
      const start=positions.length/3
      for (let j=0; j<4; j++) {
        const a=j*Math.PI/2
        point(x,y+r*Math.cos(a),s*z+r*Math.sin(a))
      }
      if(x>.192) join(start,4)
    }
    const eye=point(.175,.003,s*.094)
    point(.19,.003,s*.079)
    point(.175,.017,s*.079)
    point(.16,.003,s*.079)
    point(.175,-.011,s*.079)
    for(let i=0;i<4;i++) indices.push(eye,eye+1+i,eye+1+(i+1)%4)
    indices.push(point(-.172,0,s*.031),point(-.248,-.007,s*.042),point(-.19,.001,s*.063))
  }
  // Low dark dorsal above the caudal peduncle and tapering whip tail.
  const apex=point(-.218,.067,0), end=point(-.228,.005,0)
  for (const s of [-1,1]) indices.push(apex,point(-.142,.024,s*.009),end)
  for (let k=0; k<=8; k++) {
    const start=positions.length/3
    const r=.002+.01*Math.exp(-k)
    for(let j=0;j<3;j++){
      const a=j*2*Math.PI/3
      point(-.194-.091*k,.002+r*Math.sin(a),r*Math.cos(a))
    }
    if (k) join(start,3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

const vertexShader=`
uniform float passage;
varying vec3 P,N,Q;
varying float range;
void main(){
  vec3 p=position, n=normal;
  Q=p;
  float i=float(gl_InstanceID);
  float beat=passage*(2.68+.16*cos(i*2.17))+i*2.48+.35*sin(passage*.85+1.86*i);
  float stroke=.72+.23*sin(passage*.73+i);
  float s=sign(p.z), reach=abs(p.z)-.087;
  if(reach>0.){
    // Integrating the rotated sections shortens the projected span on
    // each power stroke. Flex arrives at the wrist before the wingtip.
    float a=beat+1.82*p.x;
    vec3 angles=vec3(.045,.08,.145)+stroke*vec3(.54,.88,1.11)*sin(a-vec3(.0,.58,1.23));
    vec3 lengths=clamp(reach-vec3(0.,.117,.257),vec3(0.),vec3(.117,.14,.156));
    float theta=mix(angles.x,angles.y,smoothstep(.025,.209,reach));
    theta=mix(theta,angles.z,smoothstep(.188,.346,reach));
    float c=cos(theta),b=sin(theta);
    p.yz=vec2(dot(lengths,sin(angles))+p.y*c,s*(.087+dot(lengths,cos(angles))-p.y*b));
    n.yz=mat2(c,s*b,-s*b,c)*n.yz;
  }
  float whip=max(0.,-p.x-.246);
  p.z+=.19*whip*sin(1.51*passage+i-6.*whip);
  p.y+=.042*whip*cos(beat-7.*whip)+.017*cos(beat-.6);
  P=(instanceMatrix*vec4(p,1.)).xyz;
  N=normalize(mat3(instanceMatrix)*n);
  range=distance(cameraPosition,instanceMatrix[3].xyz);
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}
`

const fragmentShader=`
${common}
varying vec3 P,N,Q;
varying float range;
uniform float passage;
void main(){
  vec3 view=normalize(cameraPosition-P), n=normalize(N);
  if(dot(view,n)<0.) n=-n;
  float z=abs(Q.z),x=Q.x;
  // Dark collar, pale nape and a silvery edge above the lateral eyes.
  float neck=x-.118+.32*z+.004*sin(59.*z);
  float shoulder=1.-smoothstep(.108,.199,z);
  vec3 back=vec3(.168,.207,.221)+.012*noise(Q.xz*83.);
  back*=1.-.55*shoulder*(1.-smoothstep(.012,.025,abs(neck)));
  back+=vec3(.15,.156,.14)*shoulder*(1.-smoothstep(.006,.019,abs(neck-.031)));
  float eye=length((vec3(x,Q.y,z)-vec3(.175,.003,.09))*vec3(.94,1.,1.39));
  back+=.21*(1.-smoothstep(.016,.033,eye))*smoothstep(.001,.014,Q.y);
  // Five pairs of curved ventral slits. Feather the folds and their
  // shadows towards the tips and filter out sub-pixel details.
  float edge=.18-.48*z;
  float rim=smoothstep(edge-.039,edge+.02,x)*smoothstep(.068,.12,z);
  float tip=smoothstep(.274,.474,z);
  vec3 belly=mix(vec3(.83,.87,.83),vec3(.29,.37,.38),tip+.43*rim*(1.-tip));
  float u=(z-.049-.057*x)/.025;
  float ridges=(x-.012+.006*u*u)*49.;
  float pixel=max(.04,fwidth(ridges)*.49);
  float gill=abs(fract(ridges)-.5);
  float fold=1.-smoothstep(.054,.112+pixel,gill);
  float fan=(1.-smoothstep(.58,1.,abs(u)))*smoothstep(.0,.45,ridges)*(1.-smoothstep(4.5,5.,ridges));
  belly*=1.-fan*(.18+.54*fold/(1.+pixel*2.));
  float lip=abs(x-.197+.004*pow(z/.043,2.));
  float jaw=1.-smoothstep(.028,.044,z);
  belly*=1.-jaw*(.44*(1.-smoothstep(.001,.005,lip))+.23*(1.-smoothstep(.003,.012,lip)));
  belly*=.97+.055*noise(Q.xz*51.);
  vec3 c=mix(belly,back,smoothstep(-.006,.002,Q.y));
  if(x>.216||x<-.216) c=back*.74;
  if(eye<.011) c=vec3(.015,.022,.024);
  vec3 key=normalize(vec3(-.47,1.,-.26));
  float light=max(0.,dot(n,key));
  float glint=pow(max(0.,dot(n,normalize(key+view))),32.);
  float dapple=caustic(P);
  // The pale underside catches soft fill from the rippled bottom.
  float bounce=max(.0,dot(n,normalize(vec3(.41,-1.,-.32))));
  float veil=sunPatch(P);
  float fill=bounce*(.12+.12*veil+.13*dapple);
  float wrap=smoothstep(-.94,.7,dot(n,key));
  c*=vec3(.8,.97,.95)*(.31+.25*wrap+.42*light+.31*light*dapple+fill);
  c+=vec3(.058,.091,.081)*bounce*pow(1.-max(.0,dot(n,view)),2.);
  c+=vec3(.59,.76,.73)*(.15*glint+.088*pow(1.-max(0.,dot(n,view)),3.));
  float strength=smoothstep(.0,2.8,min(passage,21.-passage))*smoothstep(.84,1.18,range);
  if(strength<1. && hash(gl_FragCoord.xy)>strength)discard;
  gl_FragColor=vec4(fogMix(c,P),1.);
}
`

// A short, reproducible transit by five individuals in loose echelon.
// Neither the album nor its subject clock depends on this encounter.
export function munkPass(w, target: number) {
  const passage={value:0}, fog={value:0}
  const spans=[1.16,1.02,1.11,.95,1.06]
  const school=new T.InstancedMesh(munkiana(),new T.ShaderMaterial({
    uniforms:{...w.sea.u,passage,fog}, vertexShader, fragmentShader, side:T.DoubleSide,
  }),spans.length)
  school.instanceMatrix.setUsage(T.DynamicDrawUsage)
  school.name=munkName
  school.frustumCulled=false
  school.visible=false
  w.scene.add(school)
  const pose=new T.Object3D()
  return (time: number) => {
    const t=passage.value=time%149-(target===15 ? 24 : 12)
    school.visible=t>0&&t<21
    if(!school.visible) return
    // The high contrast underside carries a little farther than the sand.
    fog.value=(w.sea.u.fog?.value ?? .24)*.82
    const travel=t-(target?8.45:7)
    const course=target ? .27 : .35
    const c=Math.cos(course),s=Math.sin(course)
    for(let i=0; i<spans.length; i++) {
      const rank=(i+1)>>1, side=i%2?1:-1
      const ahead=travel*1.14-rank*1.13+.13*Math.sin(.84*t+i)
      const axis=.24*ahead+.12
      const across=side*rank*1.12+.29*Math.sin(axis)+.086*Math.cos(.75*t+i*1.73)
      const x=(target?-3.67:-2.15)+across*c+ahead*s
      const z=ahead*c-across*s
      const y=(target?-2.8-.186*side*rank:-3.99-.234*side*rank)+.15*Math.cos(i*2.9+.51*t)+.158*Math.sin(.42*ahead)
      pose.position.set(x,y,z)
      pose.scale.setScalar(spans[i])
      pose.rotation.set(.216*Math.cos(axis+i*.79),course-.5*Math.PI+.07*Math.cos(axis)-.054*Math.sin(.75*t+i*1.73),
        .066*Math.cos(.42*ahead)-.067*Math.sin(i*2.9+.51*t),'YZX')
      pose.updateMatrix()
      school.setMatrixAt(i,pose.matrix)
    }
    school.instanceMatrix.needsUpdate=true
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
