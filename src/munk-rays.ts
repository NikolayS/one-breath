import * as T from 'three'
import { common } from './ocean.ts'

// Mobula munkiana. Disc width is one local unit. The head projects
// beyond the pectorals, with short rolled cephalic fins and no spine.
// https://www.mantatrust.org/mobula-munkiana
// https://biogeodb.stri.si.edu/sftep/en/thefishes/species/271
function munkiana(low: boolean) {
  const positions: number[] = [], coat: number[] = [], indices: number[] = []
  function point(x: number, y: number, z: number, type: number, side = 0) {
    // The signed coordinate keeps the countershading attached to each
    // anatomical surface, including the almost transparent wing edges.
    coat.push(type, side)
    return positions.push(x,y,z)/3 - 1
  }
  function join(start: number, n: number, open = false) {
    for (let j=0; j<(open ? n-1 : n); j++) {
      const a=start+j, b=start+(j+1)%n
      indices.push(a-n,b-n,b,a-n,b,a)
    }
  }
  // Half span, leading and trailing edges, half thickness. Keep a broad
  // head and a small notch at the spiracle before the pectoral sweep.
  const outline = [
    [0,.217,-.214,.059], [.045,.214,-.204,.055], [.077,.201,-.178,.041],
    [.089,.161,-.162,.031], [.112,.134,-.145,.025], [.15,.114,-.126,.022],
    [.191,.095,-.113,.019], [.232,.078,-.103,.017], [.273,.061,-.095,.015],
    [.314,.044,-.089,.013], [.355,.025,-.085,.011], [.396,.005,-.082,.009],
    [.437,-.017,-.08,.007], [.474,-.04,-.079,.0044], [.5,-.069,-.074,.001],
  ]
  const chords=low ? [0,1,2,4,6,8,10,11,12,14].map(i=>outline[i]) : outline
  const extent=chords.length-1, steps=low ? 6 : 10
  for (let k=-extent; k<=extent; k++) {
    const [z,front,rear,h]=chords[Math.abs(k)]
    const start=positions.length/3
    for (let j=0; j<steps; j++) {
      const a=j*2*Math.PI/steps
      const u=.5+.5*Math.cos(a)
      const head=Math.max(0,1-z/.11)
      // Shape the lower jaw independently from the domed forehead.
      const jaw=!low && j===steps-1 ? .45*head : 0
      const x=rear+(u+(1-u)*jaw)*(front-rear)
      const y=h*Math.sin(a)*(.63+.69*u)*(1-.52*jaw)+h*.19*u*(1-u)
      point(x,y,Math.sign(k)*z,0,Math.sin(a))
    }
    if (k>-extent) join(start,steps)
  }
  const bodyVertices=positions.length/3
  for (const s of [-1,1]) {
    // Each cephalic lobe is a curled ribbon with an open, tapering
    // channel, a trailing outer lip and a pale inner edge.
    const folds=low ? 2 : 4, width=low ? 5 : 8
    for (let k=0; k<=folds; k++) {
      const t=k/folds, start=positions.length/3
      for (let j=0; j<width; j++) {
        const u=j/(width-1)
        const angle=(u-.5)*(4.57+1.18*t)+.58-.19*t
        const radius=(.026-.016*t)*(.72+.25*u+.12*Math.sin(u*Math.PI))
        const x=.185+.091*t-.017*t*(1-Math.sin(u*Math.PI))
        const y=-.003-.018*t+.004*Math.sin(4*t)+radius*Math.sin(angle)
        const z=.056+.006*Math.sin(3.8*t)+radius*Math.cos(angle)
        point(x,y,z*s,1,u)
      }
      if (k) join(start,width,true)
    }
    // Domed lateral eyes and the small pelvic fins at the tail root.
    const eye=point(.174,.003,s*.097,2,0)
    const sides=low ? 4 : 6
    for (const r of low ? [1] : [.63,1]) {
      const start=positions.length/3
      for (let j=0;j<sides;j++) {
        const a=j*2*Math.PI/sides
        point(.174+.018*r*Math.cos(a),.003+.015*r*Math.sin(a),s*(.097-.018*r*r*r),2,r)
      }
      if (start===eye+1) {
        for (let j=0;j<sides;j++) indices.push(eye,start+j,start+(j+1)%sides)
      } else join(start,sides)
    }
    const root=point(-.171,0,s*.022,3), end=point(-.248,-.007,s*.034,3)
    indices.push(root,end,point(-.18,.001,s*.059,3))
  }
  // Dark-rimmed dorsal and flexible tapering tail, shorter than the disc.
  const apex=point(-.221,.071,0,3), end=point(-.226,.004,0,3)
  for (const s of [-1,1]) {
    const base=point(-.143,.022,s*.009,3)
    if (low) indices.push(apex,base,end)
    else {
      const ridge=point(-.217,.032,s*.004,3,1)
      indices.push(base,point(-.182,.056,s*.004,3),apex,base,apex,ridge,base,ridge,end)
    }
  }
  const segments=low ? 8 : 13
  for (let k=0; k<=segments; k++) {
    const start=positions.length/3, t=k/segments
    const r=.0018+.0014*(1-t)+.009*Math.exp(-10*t)
    for(let j=0;j<3;j++) {
      const a=j*2*Math.PI/3
      point(-.194-.69*t,.002+r*Math.sin(a),r*Math.cos(a),3)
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
    g.attributes.normal.setXYZ(i,chord.x,chord.y,chord.z)
  }
  return g
}

const vertexShader=`
attribute vec2 coat;
uniform float passage;
varying vec3 P,N,Q;
varying vec2 surface;
varying float range, shade;
void main(){
  vec3 p=position, n=normal;
  Q=p;
  surface=coat;
  float i=float(gl_InstanceID);
  shade=sin(i*1.82+.57);
  float beat=passage*(2.68+.16*cos(i*2.17))+i*2.48+.35*sin(passage*.85+1.86*i);
  float stroke=.76+.23*sin(passage*.73+i);
  float s=sign(p.z), reach=abs(p.z)-.086;
  if(reach>0. && coat.x<.5){
    // Integrate the continuously bending span with three-point Gaussian
    // quadrature. The fourth sample gives its local orientation for shading.
    vec4 u=(reach/.414)*vec4(.112702,.5,.887298,1.);
    float twist=.062*s*sin(.89*passage+i);
    float drive=beat+2.13*p.x+twist;
    vec4 phase=drive-1.59*u+.14*sin(drive+.58);
    vec4 amp=u*(2.02-1.02*u);
    vec4 angles=amp*(.115+twist+stroke*1.19*sin(phase));
    vec4 c=cos(angles),b=sin(angles);
    vec3 lengthWeights=reach*vec3(.277778,.444444,.277778);
    p.yz=vec2(dot(lengthWeights,b.xyz)+p.y*c.w,
              s*(.086+dot(lengthWeights,c.xyz)-p.y*b.w));
    // The trailing edge follows the leading edge through each reversal.
    // Correct the chordwise slope of the normal for that torsion too.
    vec3 slope=lengthWeights*2.53*stroke*amp.xyz*cos(phase.xyz);
    n.yz=mat2(c.w,s*b.w,-s*b.w,c.w)*n.yz;
    n.x-=n.y*dot(slope,c.xyz)-s*n.z*dot(slope,b.xyz);
  }
  if(coat.x==1.){
    float tip=smoothstep(.199,.276,p.x);
    p.y+=.003*tip*sin(.8*passage+2.*i+1.8*s);
    p.z+=s*.003*tip*cos(.64*passage+i);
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
varying vec2 surface;
varying float range, shade;
uniform float passage;
void main(){
  float strength=smoothstep(.0,2.8,min(passage,21.-passage))*smoothstep(.84,1.18,range);
  if(strength<1. && hash(gl_FragCoord.xy)>strength)discard;
  vec3 view=normalize(cameraPosition-P), n=normalize(N);
  float facing=dot(view,n);
  if(facing<0.) n=-n;
  float z=abs(Q.z),x=Q.x;
  float grain=noise(Q.xz*94.);
  float mottling=noise(Q.xz*24.+shade*.5);
  float rimlight=1.-max(0.,dot(n,view));
  float shell=surface.x;
  float upper=smoothstep(-.18,.11,surface.y);
  // A warm grey mantle with the species' charcoal collar, a pale
  // nape before it and a narrow ash-grey pectoral margin.
  float neck=x-.105+.32*z+.004*sin(59.*z)+.005*(mottling-.5);
  float shoulder=1.-smoothstep(.09,.167,z);
  float edge=.183-.477*z+.004*sin(23.*z);
  float rim=smoothstep(edge-.035,edge+.003,x)*smoothstep(.077,.135,z);
  vec3 back=mix(vec3(.233,.251,.286),vec3(.294,.255,.258),.5+.36*shade);
  back*=.82+.097*grain+.16*mottling;
  back*=.9+.14*smoothstep(.031,.096,z);
  back*=1.-.6*shoulder*(1.-smoothstep(.007,.026,abs(neck)));
  back+=vec3(.16,.164,.153)*shoulder*(1.-smoothstep(.003,.019,abs(neck-.027)));
  back+=rim*vec3(.11,.129,.14);
  // A flash of white curls up behind each eye, beside the spiracle.
  vec3 eyeOffset=vec3(x,Q.y,z)-vec3(.166,.015,.083);
  float cheek=length(eyeOffset*vec3(.49,1.,1.72));
  back+=vec3(.46,.49,.47)*(1.-smoothstep(.012,.029,cheek))*smoothstep(-.006,.012,Q.y);
  float spiracle=length((vec2(x,z)-vec2(.133,.09))*vec2(.54,1.));
  back*=1.-.73*(1.-smoothstep(.003,.008,spiracle));
  // Five pairs of curved ventral slits, narrower at the rear, with soft
  // folds and the dark throat patch just ahead of the foremost pair.
  float tip=smoothstep(.234,.488,z);
  vec3 belly=mix(vec3(.884,.895,.84),vec3(.26,.348,.38),tip+.37*rim*(1.-tip));
  float u=(z-.043-.107*x)/(.016+.011*smoothstep(-.02,.096,x));
  float ridges=(x-.012+.008*u*u+.003*u+.003*sin(47.*x))*49.;
  float pixel=max(.04,fwidth(ridges)*.49);
  float gill=abs(fract(ridges)-.5);
  float fold=1.-smoothstep(.034,.117+pixel,gill);
  float fan=(1.-smoothstep(.53,1.,abs(u)))*smoothstep(.0,.45,ridges)*(1.-smoothstep(4.5,5.,ridges));
  belly*=1.-fan*(.16+.56*fold/(1.+pixel*2.));
  belly*=1.-.23*(1.-smoothstep(.008,.032,length(vec2(x-.129,z*.43))));
  float lip=x-.197+.009*pow(z/.043,2.);
  float jaw=1.-smoothstep(.027,.046,z);
  belly*=1.-jaw*(.58*(1.-smoothstep(.001,.005,abs(lip)))+.24*(1.-smoothstep(.003,.016,abs(lip))));
  belly+=.073*jaw*(1.-smoothstep(.0,.006,abs(lip+.008)));
  belly*=.91+.085*grain+.071*mottling;
  vec3 c=mix(belly,back,upper);
  if(shell>.5&&shell<1.5){
    // Along the scroll the outer surface is dark and the folded rim
    // pale. Reversing the side of the head also reverses its winding.
    float foldShade=smoothstep(.07,.28,surface.y)*(1.-smoothstep(.67,.99,surface.y));
    c=mix(vec3(.602,.644,.609),back*.91,foldShade);
    if(facing*Q.z>0.) c*=.39;
  }else if(shell>1.5&&shell<2.5){
    float iris=smoothstep(.29,.46,surface.y)*(1.-smoothstep(.58,.7,surface.y));
    c=mix(vec3(.023,.029,.034),vec3(.246,.211,.159),iris);
    c=mix(c,back,smoothstep(.66,1.,surface.y));
  }else if(shell>2.5){
    c=back*(.55+.73*surface.y);
  }
  vec3 key=normalize(vec3(-.47,1.,-.26));
  float light=max(0.,dot(n,key));
  float glint=pow(max(0.,dot(n,normalize(key+view))),32.);
  float dapple=caustic(P);
  float bounce=max(.0,dot(n,normalize(vec3(.41,-1.,-.32))));
  float fill=bounce*(.12+.12*sunPatch(P)+.13*dapple);
  float wrap=smoothstep(-.94,.7,dot(n,key));
  c*=vec3(.81,.97,.96)*(.31+.25*wrap+.42*light+.31*light*dapple+fill);
  c+=vec3(.058,.091,.081)*bounce*rimlight*rimlight;
  c+=vec3(.59,.76,.73)*(.12*glint+.086*rimlight*rimlight*rimlight);
  if(shell>1.5&&shell<2.5) c+=vec3(.68,.86,.82)*glint*glint;
  gl_FragColor=vec4(fogMix(c,P),1.);
}
`

// A short, reproducible transit by five individuals in loose echelon.
// Neither the album nor its subject clock depends on this encounter.
export function munkPass(w, target: number) {
  const passage={value:0}, fog={value:0}
  const spans=[1.16,1.02,1.11,.95,1.06]
  const school=new T.InstancedMesh(munkiana(w.low),new T.ShaderMaterial({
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
