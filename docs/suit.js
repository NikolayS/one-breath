import * as T from './assets/three.module.min.js'
import { common, V, vec, mesh } from './ocean.js'
import * as data from './assets/swimmer.js'

const joints = Object.entries(data.bind)
const sizes = joints.length
const vertex = `
attribute vec4 joints,weights,detail;
attribute vec3 correction,normalFix;
uniform vec2 reach;
uniform vec4 torsoQ;
uniform vec4 realQ[${sizes}],dualQ[${sizes}];
uniform float inhale,mouth;
varying vec3 local,P,N;
varying vec4 fabric;

vec3 rotateBy(vec3 p, vec4 q) {
  return p + 2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);
}
void main(){
  // Hemisphere-correct normalized dual quaternion blend. Avoid the volume loss
  // of a linear matrix blend through the shoulders, wrists and hip flexors.
  ivec4 i=ivec4(joints);
  vec4 a=realQ[i.x],b=realQ[i.y],c=realQ[i.z],d=realQ[i.w];
  vec4 w=weights*vec4(1.,mix(vec3(-1.),vec3(1.),step(vec3(0.),vec3(dot(a,b),dot(a,c),dot(a,d)))));
  vec4 r=w.x*a+w.y*b+w.z*c+w.w*d;
  vec4 q=w.x*dualQ[i.x]+w.y*dualQ[i.y]+w.z*dualQ[i.z]+w.w*dualQ[i.w];
  float s=inversesqrt(dot(r,r));
  r*=s;q*=s;
  vec3 t=2.*(r.w*q.xyz-q.w*r.xyz+cross(r.xyz,q.xyz));
  local=position;
  fabric=detail;
  float rib=smoothstep(.13,.36,position.y)*(1.-smoothstep(.43,.54,position.y))*(1.-detail.g);
  vec3 p=position+rib*inhale*vec3(position.x*.03,.003,(position.z-.03)*.061);
  float chin=smoothstep(.602,.632,local.y)*(1.-smoothstep(.666,.673,local.y))*smoothstep(.11,.16,local.z);
  p.y-=chin*.012*mouth;
  p.z-=chin*.003*mouth;
  float lift=position.x<0.?reach.x:reach.y;
  P=(modelMatrix*vec4(rotateBy(p,r)+t+lift*rotateBy(correction,torsoQ),1.)).xyz;
  N=mat3(modelMatrix)*(rotateBy(normal,r)+lift*rotateBy(normalFix,torsoQ));
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const fragment =
  common +
  `
varying vec3 local,P,N;
varying vec4 fabric;
uniform vec3 neoprene,piping;
uniform float livery,firstPerson,masked,mouth,rescue,relief;
float edge(float v,float w){
  float aa=max(.00012,fwidth(v));
  return 1.-smoothstep(w-aa,w+aa,abs(v));
}
void main(){
  float x=abs(local.x), y=local.y, z=local.z;
  float arm=fabric.g, hood=smoothstep(.54,.63,y),foot=fabric.a;
  if(firstPerson>.5 && y>.592)discard;
  vec3 n=normalize(N), v=normalize(cameraPosition-P);
  float face=length(vec2(x/.068,(y-.709)/.081));
  float maskZone=smoothstep(.093,.127,z);
  float aperture=maskZone*(1.-smoothstep(.964,1.,face));
  float cuff=dot(vec3(x,y,z)-vec3(.515,.151,.227),vec3(.503,-.485,.716))+.021;
  float hand=smoothstep(-.0007,.0007,cuff)*arm;
  float skin=max(hand,aperture);

  // Seam distances are measured in bind space. The stitched side panel,
  // forearm gusset, knee pads and hood seal all follow the moving cloth.
  float torso=1.-max(arm,hood);
  float side=x-(.093+.081*smoothstep(.19,.49,y)-.078*smoothstep(.45,.55,y));
  side+=.23*(abs(z-.036)-.048);
  float chest=y-.433-.28*x;
  float sleeveline=y-.427+.31*(x-.25)-.26*z;
  float outer=x+.31*y-.166+.42*(z-.014);
  float leg=x-.149+.066*(y+.44)+.39*(abs(z-.022)-.058);
  float stripe=mix(mix(leg,side,smoothstep(-.115,.056,y)),outer,arm);
  float sh=smoothstep(.185,.29,x)*smoothstep(.18,.34,y);
  stripe=mix(stripe,x+.39*y-.416-.33*z,sh);
  float panel=mix(smoothstep(-.002,.002,stripe),smoothstep(-.001,.001,x-.059),hood);
  float kit=(1.-foot)*(1.-skin);
  float shoulder=smoothstep(.445,.52,y)*torso;
  float eps=.0012;
  float seam=max(edge(stripe,.0013),edge(chest,eps)*torso);
  seam=max(seam,edge(sleeveline,eps)*arm);
  seam=max(seam,max(edge(y-.566+.57*x*x,eps)*torso,edge(y+.443-z*.15,eps)*torso));
  seam=max(seam,max(edge(x-.048,eps)*hood,edge(cuff+.024,eps)*arm));
  float band=mix(edge(stripe-.009,.0026+.004*livery),edge(x-.053,.0015),hood);
  band*=smoothstep(-.79,-.59,y);
  band=max(band,arm*edge(sleeveline+.022,.008+.008*livery));
  band=max(band,arm*edge(cuff+.031,.003));
  band=max(band,edge(y+.675+.21*(x-.18),.006)*smoothstep(.18,.215,x));
  float seal=maskZone*edge(face-1.016,.043);
  float weave=1.-smoothstep(.12,.5,length(fwidth(local))*260.);
  float fibre=sin(2800.*(x+z))*sin(2800.*y);
  float grain=.052*(hash(floor((local.xy+local.z*vec2(.19,.63))*1140.))-.5);
  float creases=exp(-abs(y+.432)*61.)+arm*exp(-abs(cuff+.257)*68.);
  creases+=.49*torso*exp(-abs(y-.172)*33.);
  float fold=creases*sin(420.*y+90.*z+42.*x+sin(46.*x)*3.1);
  n=normalize(n+vec3(.022,.046,.028)*fold);
  float baseS=.74+.38*panel+.08*shoulder+.22*fold;
  vec3 hairline=mix(vec3(.018,.029,.044),neoprene,.21);
  vec3 paint=neoprene*baseS;
  paint=mix(paint,paint*.93+vec3(.047,.071,.094),panel*.81);
  paint=mix(paint,piping,.22*panel*arm*livery);
  paint=mix(paint,hairline,clamp(seam*.8+seal+foot,0.,1.));
  paint*=1.+grain+weave*.11*fibre;
  float logo=0.;
  // Paired wave mark, die-cut in reflective film above the sternum.
  vec2 uv=(vec2(local.x,y)-vec2(.071,.417))/.019;
  float ring=edge((length(uv)-.9)*.019,.0019);
  float wave=edge((uv.y-.23*sin(4.*uv.x))*.019,.0017);
  logo=max(wave*(1.-smoothstep(.99,1.07,length(uv))),ring)*smoothstep(.082,.132,z);
  float ink=clamp(band*kit+logo,0.,1.);
  paint=mix(paint,piping,ink);
  paint=mix(paint,vec3(1.,.64,.037),rescue*max(hood*.83*(1.-seal),step(.337,y)*step(y,.453)*(1.-arm))*.96);

  // Separate skin response and occlusion inside the hood and the mask skirt.
  vec3 flesh=mix(vec3(.792,.505,.395),vec3(.57,.307,.21),rescue);
  vec2 organic=local.xy+local.z*vec2(.192,.489);
  float pore=hash(floor(organic*1470.))-.5;
  float stubble=(1.-smoothstep(.638,.69+.62*x,y))*aperture;
  float fleck=smoothstep(.645,.672,y)*(1.-smoothstep(.678,.684,y));
  stubble*=1.-fleck*(1.-smoothstep(.027,.035,x));
  flesh*=1.+pore*.074-.22*stubble+.18*pore*stubble;
  flesh.r+=.078*exp(-length(vec2((x-.041)*53.,(y-.708)*42.)))*aperture;
  float corners=.0046*relief*smoothstep(.002,.032,x);
  float lips=length(vec2(x/(.027+.004*relief),(y-.672+.0013*cos(120.*x)-corners)/(.007+.003*mouth)));
  float lip=(1.-smoothstep(.65,1.08,lips))*aperture;
  flesh=mix(flesh,vec3(.65,.291,.225),lip*.93);
  flesh*=1.-lip*.86*edge(y-.671-corners-.0008*sin(180.*x),.0008+.0033*mouth*(1.-smoothstep(.008,.027,x)));
  float browY=.752+.0014*relief+.0041*cos((x-.037)*94.)-.001*abs(x-.035)*32.;
  float hair=.45+.45*hash(floor(vec2(x-y*.29,y)*vec2(1570.,344.)));
  float taper=1.-smoothstep(.006,.024,abs(x-.031));
  float brow=edge(y-browY,.0034*taper+.00036*hair)*taper;
  flesh*=1.-(.4+.33*hair)*brow*aperture;
  float blink=1.-smoothstep(.014,.048,abs(fract(t*.235+.392)-.5));
  float eyex=(x-.0315)/.014;
  float lid=pow(max(0.,1.-eyex*eyex),.73);
  float eyey=y-.738-.0008*eyex;
  float top=.0054*lid-.0097*blink*lid;
  float bottom=-.0044*lid;
  float eyelid=(1.-smoothstep(.84,1.09,abs(eyex)))*aperture;
  float eye=eyelid*smoothstep(bottom-.0005,bottom+.0005,eyey)*(1.-smoothstep(top-.0007,top+.0001,eyey))*(1.-blink);
  float rim=edge(eyey-top,.00079)*eyelid;
  flesh*=1.-.72*rim;
  vec2 iris=vec2(x-.031-.00094*sign(local.x)*sin(t*.7),y-.739);
  float radius=length(iris);
  vec3 sclera=vec3(.81,.757,.702)*(.84-.35*abs(eyex));
  vec3 brown=vec3(.335,.191,.081)*(.82+.36*hash(floor(iris*2460.)));
  brown=mix(vec3(.036,.029,.03),brown,smoothstep(.0018,.0032,radius)*(1.-smoothstep(.0045,.0056,radius)));
  vec3 globe=mix(brown,sclera,smoothstep(.0056,.0062,radius));
  globe+=vec3(.93,.95,1.)*(1.-smoothstep(.0006,.0014,length(iris-vec2(-.0018*sign(local.x),.0015))));
  globe*=.72+.28*smoothstep(.0,.004,top-eyey);
  flesh=mix(flesh,globe,eye);
  flesh*=1.-aperture*(.29*smoothstep(.79,1.,face)+masked*.48*exp(-abs(y-.733)*41.));
  paint=mix(paint,flesh,skin);
  vec3 l=normalize(vec3(-.56,1.,.23));
  vec3 ref=reflect(-v,n);
  float front=max(dot(v,n),0.);
  float nl=dot(n,l);
  float fres=pow(1.-front,3.5);
  float polish=(.71+.21*panel)*(1.-.68*skin)*(1.-.84*seam);
  float lh=max(dot(l,ref),0.);
  float glitter=pow(lh,62.)*.43+pow(lh,8.)*.16;
  float skyGlow=smoothstep(.37,1.,ref.y);
  float horizon=exp(-abs(ref.y-.18)*13.);
  float flash=caustic(P);
  float air=exp(-depth*.043);
  vec3 env=mix(vec3(.48,.84,1.),tint,.25);
  vec3 reflection=env*(skyGlow*.15+horizon*.053+fres*.41+glitter);
  reflection+=vec3(.26,.5,.56)*pow(max(0.,dot(ref,normalize(vec3(.66,.48,-.67)))),14.);
  float occlusion=mix(fabric.x,1.,max(eye,.34*aperture))*(1.-seal*.24);
  vec3 absorption=mix(vec3(.95,1.,1.),vec3(.38,.86,.97),1.-air);
  vec3 radiance=(.48+.14*n.y+.58*max(0.,nl+skin*.19))*absorption;
  vec3 surf=paint*radiance+reflection*polish;
  surf+=env*flash*air*(.22+.66*max(0.,nl))*(.52+.48*polish);
  surf+=paint*ink*.25;
  surf*=occlusion*(1.-.56*fade)*(1.-.53*dusk);
  surf+=tint*fres*.065;
  if(cameraPosition.y>0.||mirrorPass>.5){
    vec3 sun=normalize(vec3(-.55,.78,.53));
    float key=max(0.,dot(n,sun)+.1*skin);
    vec3 fill=vec3(.58,.64,.71)+.17*n.y;
    vec3 warm=paint*(fill+vec3(.732,.603,.48)*key+vec3(.055,.16,.16)*max(0.,-n.y));
    float flashSky=smoothstep(-.1,.93,ref.y);
    vec3 specular=vec3(.62,.8,1.)*(flashSky*.27+fres*.61+horizon*.12)*polish;
    specular+=vec3(1.,.93,.84)*pow(max(dot(ref,sun),0.),87.)*.76*polish;
    // Droplets stay attached to the moving suit and hood. Their highlights
    // change with the viewing direction and fade when they fall below a pixel.
    vec2 grid=organic*vec2(194.,169.);
    vec2 seed=floor(grid);
    vec2 bead=fract(grid)-vec2(.19+.62*hash(seed),.17+.66*hash(seed+5.));
    bead.y*=.74;
    float radius2=dot(bead,bead);
    float coverage=step(.61,hash(seed-3.))*(1.-smoothstep(.18,.65,length(fwidth(grid))));
    float drop=coverage*(1.-smoothstep(.012,.026,radius2));
    float shine=coverage*(1.-smoothstep(.0006,.0031,dot(bead-vec2(-.044,.054),bead-vec2(-.044,.054))));
    warm*=1.-.132*drop;
    specular+=vec3(.76,.89,1.)*(.097*drop+.64*shine)*key;
    vec3 top=(warm+specular)*occlusion*(1.-dusk*.5);
    surf=mix(surf,top,smoothstep(-.024,.009,P.y));
  }
  surf=mix(surf,globe*(1.-.64*dusk),eye*.87);
  gl_FragColor=vec4(fogMix(surf,P),1.);
}`

function unpack(type, src) {
  const str = atob(src),
    result = new Uint8Array(str.length)
  for (let i = 0; i < str.length; i++) result[i] = str.charCodeAt(i)
  return new type(result.buffer)
}
let streams
function geometry() {
  if (!streams)
    streams = {
      position: Float32Array.from(unpack(Int16Array, data.position), (v) => v / 32767),
      joints: unpack(Uint8Array, data.joints),
      weights: unpack(Uint8Array, data.weights),
      detail: unpack(Uint8Array, data.detail),
      index: unpack(Uint16Array, data.triangles),
    }
  if (!streams.correction) {
    const delta = unpack(Int16Array, data.corrective)
    streams.correction = new Float32Array(streams.position.length)
    streams.normalFix = new Float32Array(streams.position.length)
    for (let k = 0; k < delta.length; k += 7) {
      for (let j = 0; j < 3; j++) {
        streams.correction[delta[k] * 3 + j] = 0.0001 * delta[k + j + 1]
        streams.normalFix[delta[k] * 3 + j] = 0.0001 * delta[k + j + 4]
      }
    }
  }
  const g = new T.BufferGeometry()
  for (const [name, array] of Object.entries(streams)) {
    if (name === 'index') g.setIndex(new T.BufferAttribute(array, 1))
    else
      g.setAttribute(
        name,
        new T.BufferAttribute(
          array,
          array.length === streams.position.length ? 3 : 4,
          name === 'weights' || name === 'detail',
        ),
      )
  }
  g.computeVertexNormals()
  return g
}

// Bind coordinates are in metres
// relative to the pelvis and each joint's rotation is absolute in model space.
class Joint {
  constructor(name, coords, index) {
    this.name = name
    const a = coords.map((x) => x * 0.00001)
    this.start = V(...a.slice(0, 3))
    this.stop = V(...a.slice(3))
    this.axis = this.stop.clone().sub(this.start)
    this.length = this.axis.length()
    this.unit = this.axis.clone().normalize()
    this.pos = this.start.clone()
    this.q = new T.Quaternion()
    this.to = this.stop.clone()
    this.index = index
  }
  set(p, q) {
    this.pos.copy(p)
    this.q.copy(q)
    this.to.copy(this.axis).applyQuaternion(q).add(p)
    return this
  }
  point(p, out = V()) {
    return out.subVectors(p, this.start).applyQuaternion(this.q).add(this.pos)
  }
  child(parent, q = parent.q) {
    return this.set(parent.point(this.start, this.pos), q)
  }
}
const pivot = V()
export class Suit {
  constructor(parent, sea, kit, safety) {
    this.list = joints.map(([name, coords], i) => new Joint(name, coords, i))
    this.bones = Object.fromEntries(this.list.map((b) => [b.name, b]))
    this.real = new Float32Array(4 * sizes)
    this.dual = new Float32Array(4 * sizes)
    const paint = [0x131d29, 0x151f26, 0x391827, 0x8eaaba, 0x15303d, 0x1c2430, 0x132a38, 0x272333]
    this.uniforms = {
      ...sea.u,
      realQ: { value: this.real },
      dualQ: { value: this.dual },
      reach: { value: new T.Vector2() },
      torsoQ: { value: this.bones.Spine2.q },
      inhale: { value: 0 },
      relief: { value: 0 },
      mouth: { value: 0 },
      masked: { value: 1 },
      firstPerson: { value: 0 },
      neoprene: { value: vec(safety ? 0x192130 : paint[kit.suitModel] || paint[0]) },
      piping: { value: vec(safety ? 0xffdd38 : kit.suit || 0x6be6eb) },
      livery: { value: kit.livery || safety ? 1 : 0 },
      rescue: { value: safety ? 1 : 0 },
    }
    const material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
    })
    this.mesh = mesh(parent, geometry(), material)
    this.mesh.frustumCulled = false
    this.upload()
  }
  upload() {
    const a = this.real,
      b = this.dual
    for (const bone of this.list) {
      const i = bone.index * 4,
        { x, y, z, w } = bone.q
      pivot.copy(bone.start).applyQuaternion(bone.q)
      const tx = (bone.pos.x - pivot.x) * 0.5,
        ty = (bone.pos.y - pivot.y) * 0.5,
        tz = (bone.pos.z - pivot.z) * 0.5
      a[i] = x
      a[i + 1] = y
      a[i + 2] = z
      a[i + 3] = w
      b[i] = tx * w + ty * z - tz * y
      b[i + 1] = ty * w + tz * x - tx * z
      b[i + 2] = tz * w + tx * y - ty * x
      b[i + 3] = -tx * x - ty * y - tz * z
    }
  }
}
