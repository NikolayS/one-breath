// Long course, lane 4 on x=0. Measurements and colour references in
// qa/pool-study.md. The deck and timing walls share the swimmer's datum.
import * as T from 'three'
import { V, common, vertex, cube, mesh, vec } from './ocean.ts'

const { PI, abs, sin, cos } = Math
const middle = 1.25,
  halfWidth = 10.5,
  section = 2.5
export const rimHeight = 0.089
const metal = 1,
  rubber = 2,
  number = 3
const white = 0xf1f5f5,
  blue = 0x056da9,
  trim = 0x17354b,
  chrome = 0xb4c5d2

// Put the fillets only at the physical edges, independent of aspect ratio.
// The parallel spans are straight. The sloping corners share normals.
function easedBox(w, h, d, r) {
  if (!r) return new T.BoxGeometry(w, h, d)
  const geometry = new T.BoxGeometry(1, 1, 1, 3, 3, 3)
  const { position, normal } = geometry.attributes
  const n = V(),
    v = V()
  const radius = Math.min(r, w * 0.49, h * 0.49, d * 0.49)
  for (let i = 0; i < position.count; i++) {
    v.fromBufferAttribute(position, i)
    n.set(
      abs(v.x) > 0.45 ? Math.sign(v.x) : 0,
      abs(v.y) > 0.45 ? Math.sign(v.y) : 0,
      abs(v.z) > 0.45 ? Math.sign(v.z) : 0,
    ).normalize()
    normal.setXYZ(i, n.x, n.y, n.z)
    position.setXYZ(
      i,
      Math.sign(v.x) * (w / 2 - radius) + radius * n.x,
      Math.sign(v.y) * (h / 2 - radius) + radius * n.y,
      Math.sign(v.z) * (d / 2 - radius) + radius * n.z,
    )
  }
  return geometry
}

// One indexed geometry for the entire assembly. At the near end the
// front is +Z, the other bank is rotated as a unit around its base.
export function platformGeometry(simple = false) {
  const pos = [],
    normal = [],
    uv = [],
    finish = [],
    index = []
  function part(g, paint, type, x, y, z, pitch = 0, yaw = 0) {
    const paintColor = vec(paint)
    g.rotateX(pitch).rotateY(yaw).translate(x, y, z)
    const offset = pos.length / 3
    const a = g.attributes
    pos.push(...a.position.array)
    normal.push(...a.normal.array)
    uv.push(...a.uv.array)
    for (const i of g.index.array) index.push(offset + i)
    for (let i = 0; i < a.position.count; i++) finish.push(paintColor.r, paintColor.g, paintColor.b, type)
    g.dispose()
  }
  const plate = (paint, type, x, y, z, w, h, d, r, pitch?) =>
    part(easedBox(w, h, d, simple ? 0 : r), paint, type, x, y, z, pitch)
  const stud = (x, y, z, r = 0.014, h = 0.008) =>
    part(new T.CylinderGeometry(r * 0.91, r, h, 10), chrome, metal, x, y, z)
  plate(trim, 0, 0, 0.082, -0.597, 0.57, 0.018, 0.47, 0.008)
  plate(chrome, metal, 0, 0.101, -0.597, 0.555, 0.032, 0.46, 0.009)
  plate(white, 0, 0, 0.327, -0.557, 0.41, 0.446, 0.304, 0.029, -0.195)
  plate(blue, 0, 0, 0.326, -0.407, 0.337, 0.4, 0.016, 0.007, -0.195)
  plate(trim, 0, 0, 0.548, -0.462, 0.534, 0.058, 0.599, 0.016, 0.082)
  plate(white, 0, 0, 0.598, -0.421, 0.616, 0.087, 0.828, 0.016, 0.082)
  plate(blue, rubber, 0, 0.65, -0.42, 0.604, 0.023, 0.822, 0.009, 0.082)
  // The rear wedge sits on its pivot, with separate slide ways and stops.
  plate(white, 0, 0, 0.74, -0.675, 0.527, 0.033, 0.248, 0.01, 0.61)
  plate(blue, rubber, 0, 0.76, -0.663, 0.52, 0.015, 0.24, 0.006, 0.61)
  part(new T.PlaneGeometry(0.182, 0.167), white, number, 0, 0.422, -0.415, -0.195)
  for (const s of [-1, 1]) {
    part(new T.PlaneGeometry(0.222, 0.222), white, number, s * 0.206, 0.311, -0.55, 0, (s * PI) / 2)
    if (simple) continue
    for (const z of [-0.421, -0.766]) stud(s * 0.24, 0.121, z)
    plate(chrome, metal, s * 0.277, 0.674, -0.632, 0.027, 0.022, 0.37, 0.006, 0.082)
    plate(trim, 0, s * 0.272, 0.698, -0.644, 0.023, 0.06, 0.15, 0.009, 0.15)
    for (let k = 0; k < 4; k++) stud(s * 0.278, 0.674 + k * 0.005, -0.475 - 0.067 * k, 0.008)
    // Rear edge of the footrest is braced to the runners.
    part(new T.CylinderGeometry(0.012, 0.012, 0.122, 8), chrome, metal, s * 0.24, 0.739, -0.755, 0.21)
    plate(chrome, metal, s * 0.209, 0.542, -0.164, 0.056, 0.042, 0.286, 0.009, 0.082)
  }
  const rail = [
    [-0.209, 0.544, -0.044],
    [-0.209, 0.39, -0.044],
    [-0.207, 0.352, -0.044],
    [-0.19, 0.332, -0.044],
    [-0.158, 0.326, -0.044],
    [0.158, 0.326, -0.044],
    [0.19, 0.332, -0.044],
    [0.207, 0.352, -0.044],
    [0.209, 0.39, -0.044],
    [0.209, 0.544, -0.044],
  ]
  part(
    new T.TubeGeometry(
      new T.CatmullRomCurve3(rail.map((p) => V(...p))),
      simple ? 10 : 32,
      0.0165,
      simple ? 4 : 10,
    ),
    chrome,
    metal,
    0,
    0,
    0,
  )
  const g = new T.BufferGeometry()
  for (const [key, values, size] of [
    ['position', pos, 3],
    ['normal', normal, 3],
    ['uv', uv, 2],
    ['finish', finish, 4],
  ] as const)
    g.setAttribute(key, new T.Float32BufferAttribute(values, size))
  g.setIndex(index)
  return g
}

function numbers() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#f7f9ef'
  ctx.fillRect(0, 0, 1024, 128)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#0b2031'
  ctx.font = '900 109px sans-serif'
  for (let i = 0; i < 8; i++) ctx.fillText(String(i + 1), i * 128 + 64, 104)
  const map = new T.CanvasTexture(canvas)
  map.anisotropy = 4
  return map
}

function startingBlocks(scene, u) {
  const mat = new T.ShaderMaterial({
    uniforms: { ...u, badges: { value: numbers() } },
    vertexShader:
      'attribute vec4 finish; varying vec4 finishType;\n' +
      vertex.replace('vUv=uv;', 'vUv=uv; finishType=finish;'),
    fragmentShader:
      common +
      `
    uniform sampler2D badges;
    uniform vec3 laneA,laneB;
    varying vec3 P,N;
    varying vec4 finishType;
    varying vec2 vUv;
    // Two pockets share a sole. As the hips pass the lip, the heels
    // peel away first and the contact patch rolls onto the toes.
    float contact(vec3 hips){
      if(hips.y<1.||hips.z>-24.44||P.z>-25.) return 0.;
      float roll=smoothstep(-25.3,-24.53,hips.z);
      vec2 p=vec2(abs(P.x-hips.x)-.067,P.z+25.106-.085*roll)/vec2(.104,.166-.072*roll);
      return .58*exp(-1.22*dot(p,p))*(1.-smoothstep(-24.62,-24.44,hips.z));
    }
    void main(){
      vec3 n=normalize(N),eye=normalize(cameraPosition-P);
      vec3 v=reflect(-eye,n),sun=normalize(vec3(-.48,1.,.31));
      float back=abs(P.z)-25.;
      float exposure=smoothstep(.10,.34,P.y)*(.45+.55*smoothstep(.54,.67,P.y));
      float shade=mix(.71,1.,exposure);
      shade*=1.-.22*smoothstep(.18,.5,back)*(1.-smoothstep(.51,.64,P.y));
      float nl=max(0.,dot(n,sun));
      vec3 bounce=vec3(.10,.26,.29)*max(-n.y,.0)*(.64+.51*caustic(P));
      vec3 light=vec3(.47,.57,.65)+bounce+vec3(.48,.43,.38)*nl+vec3(.16,.16,.14)*n.y;
      vec3 paint=finishType.rgb;
      float kind=finishType.a;
      float sheen=.25;
      if(kind>2.5){
        float lane=floor(P.x/2.5+.5)+3.;
        paint=texture2D(badges,vec2((lane+.018+vUv.x*.964)*.125,vUv.y)).rgb;
        light+=vec3(.25,.245,.225);
        sheen=.06;
      }else if(kind>1.5){
        float grain=hash(floor(P.xz*968.));
        paint+=.10*(grain-.5)*clamp(1.5-length(P-cameraPosition)*.36,0.,1.);
        shade*=1.-contact(laneA)-contact(laneB);
        sheen=.07;
      }else if(kind>.5){
        // Brushed steel reflects the pool underfoot, the bright verge of
        // the apron and a cooler strip of sky across the rounded rail.
        vec3 env=mix(vec3(.05,.26,.35),vec3(.93,.94,.91),smoothstep(-.47,-.32,v.y));
        env=mix(env,vec3(.16,.24,.29),smoothstep(-.12,-.035,v.y));
        env=mix(env,vec3(.77,.91,1.),smoothstep(.04,.27,v.y));
        env*=.72+.25*smoothstep(-.27,.3,v.x);
        light=mix(light,env,.78);
        sheen=.91;
      }
      float glint=pow(max(dot(sun,v),0.),64.);
      float rim=pow(1.-clamp(dot(n,eye),0.,1.),4.);
      vec3 color=paint*light*shade+sheen*(glint+.27*rim);
      color+=vec3(.29,.77,.91)*.16*caustic(P)*max(0.,.8-n.y);
      gl_FragColor=vec4(color,1.);
    }`,
  })
  const sets = [false, true].map((simple) => {
    const batch = new T.InstancedMesh(platformGeometry(simple), mat, 16)
    if (!simple) batch.layers.enable(1)
    batch.frustumCulled = false
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(batch)
    return batch
  })
  const m = new T.Matrix4()
  return (eye, visible) => {
    for (const obj of sets) obj.count = 0
    for (let i = 0; i < 16; i++) {
      const x = ((i % 8) - 3) * 2.5,
        z = i < 8 ? -25 : 25
      if (!visible(x, z + Math.sign(z) * 0.42, 1.1)) continue
      const simple = (eye.x - x) ** 2 + (eye.z - z) ** 2 > 49
      const obj = sets[Number(simple)]
      m.makeRotationY(i < 8 ? 0 : PI).setPosition(x, 0, z)
      obj.setMatrixAt(obj.count++, m)
    }
    for (const obj of sets) obj.instanceMatrix.needsUpdate = true
  }
}

// Edge, grating and apron share one fragment program. The two fingers used
// for shading are sampled after final IK, including at a replay seek.
function poolRim(scene, u) {
  const handA = V(0, -3, 0),
    handB = V(0, -3, 0)
  const mat = new T.ShaderMaterial({
    uniforms: { ...u, palmA: { value: handA }, palmB: { value: handB } },
    vertexShader: vertex,
    fragmentShader:
      common +
      `
    varying vec3 P,N;
    uniform vec3 palmA,palmB;
    float palmShade(vec3 hand){
      vec3 delta=P-hand;
      float gap=max(.0,-delta.y-.01);
      vec2 rel=(delta.xz-vec2(.46,-.25)*gap)/vec2(.068+gap*.5,.105+gap*.5);
      return exp(-1.54*dot(rel,rel)-abs(delta.y)*11.);
    }
    void main(){
      if(mirrorPass>.5&&P.y<0.)discard;
      float z=abs(P.z)-25.,x=abs(P.x-1.25)-10.5, depthIn=max(x,z);
      vec3 n=normalize(N),eye=normalize(cameraPosition-P);
      float s=abs(fract(.5+P.x/2.5)-.5)*2.5;
      vec3 paint=vec3(.79,.79,.75);
      float wet=.0,ao=1.;
      if(depthIn<.165&&P.y<.091){
        paint=mix(vec3(.09,.18,.26),vec3(.91,.96,.97),smoothstep(.051,.065,P.y));
        paint*=.87+.11*n.y;
        float seam=abs(fract((x>z?P.z:P.x)*2.+.5)-.5);
        paint*=.8+.2*smoothstep(.0,.009+fwidth(seam),seam);
        wet=.86;
        ao-=.75*(palmShade(palmA)+palmShade(palmB));
      }else if(depthIn<.365){
        float ribs=depthIn*60.;
        float slit=abs(fract(ribs)-.5);
        float aa=min(.49,.55*fwidth(ribs));
        float gap=smoothstep(.245-aa,.285+aa,slit);
        paint=mix(vec3(.72,.81,.85),vec3(.13,.22,.31),mix(gap,.34,smoothstep(.3,1.,aa*2.)));
        wet=.41;
      }else{
        vec2 grid=P.xz*4.;
        vec2 sep=abs(fract(grid+.5)-.5);
        vec2 fw=min(fwidth(grid)*.52,vec2(.28))+.0001;
        vec2 line=smoothstep(.006-fw,.006+fw,sep);
        float tile=hash(floor(grid+.5));
        float grain=noise(P.xz*109.);
        float stone=noise(P.xz*4.5)+.34*noise(P.xz*17.);
        paint*=.92+.085*tile;
        paint+=(grain-.5)*.053+.034*(stone-.67);
        paint=mix(vec3(.44,.49,.49),paint,max(.4,min(line.x,line.y)));
        wet=clamp(.94-.68*depthIn+.76*(noise(P.xz*3.2)-.5),.0,.87);
        paint*=1.-.25*wet;
        // Seal the joint between the tiles and the stone boundary.
        float edge=min(14.84-abs(P.x-1.25),29.79-abs(P.z));
        ao*=1.-.43*exp(-12.*max(.0,edge));
      }
      if(z>=x && z<1.53 && P.x>-8.5 && P.x<11.){
        // Follow the same sun as the steel handrails. Project the raised
        // platform and its wedge onto the deck at both ends of the pool.
        float lane=(fract(.5+P.x/2.5)-.5)*2.5;
        vec2 at=vec2(lane,z), sun=vec2(-.48,.31*sign(P.z));
        vec2 board=abs(at+sun*(.61-P.y)-vec2(0.,.421))-vec2(.309,.414);
        vec2 wedge=abs(at+sun*(.76-P.y)-vec2(0.,.666))-vec2(.265,.117);
        float outer=min(max(board.x,board.y),max(wedge.x,wedge.y));
        float shade=1.-smoothstep(-.034,.034,outer);
        vec2 base=abs(vec2(s,z-.597))-vec2(.285,.235);
        vec2 column=abs(at+sun*.165-vec2(0.,.558))-vec2(.237,.195);
        float foot=max(base.x,base.y);
        shade=max(shade,1.-smoothstep(-.025,.031,max(column.x,column.y)));
        paint*=mix(vec3(1.04,1.,.965),vec3(.57,.66,.73),shade);
        ao*=1.-.74*exp(-27.*max(.0,foot));
      }
      vec3 r=reflect(-eye,n);
      float sheen=pow(1.-clamp(dot(eye,n),0.,1.),4.)*.53;
      float spot=pow(max(.0,dot(r,normalize(vec3(-.48,1.,.31)))),68.);
      vec3 env=mix(vec3(.61,.8,.89),vec3(.32,.61,.81),max(r.y,0.));
      vec3 col=paint*vec3(.92,.97,1.)*(.79+.22*n.y);
      col=mix(col,env,sheen*wet)+wet*(.06+.14*max(.0,-n.y))*caustic(P)+spot*.42*wet;
      gl_FragColor=vec4(col*max(.13,ao),1.);
    }`,
  })
  const strip = easedBox(21.328, 0.076, 0.164, 0.006)
  const apron = new T.BoxGeometry(31, 0.168, 5.998)
  // Mirror the lip so dark seams don't interrupt its water reflection.
  for (const sign of [-1, 1]) {
    mesh(scene, strip, mat, middle, rimHeight - 0.038, sign * 25.082).layers.enable(1)
    mesh(scene, apron, mat, middle, -0.011, sign * 28)
    const side = new T.BoxGeometry(5, 0.168, 50)
    mesh(scene, side, mat, middle + sign * (halfWidth + 2.501), -0.011, 0)
    const flank = mesh(
      scene,
      easedBox(0.164, 0.076, 50, 0.006),
      mat,
      middle + sign * (halfWidth + 0.082),
      rimHeight - 0.038,
      0,
    )
    flank.layers.enable(1)
  }
  const shadow = (body, out) => {
    if (!body || abs(body.root.position.z) < 23.5) return out.set(0, -3, 0)
    const arm = body.arms[Number(body.root.position.z < 0)]
    body.root.localToWorld(out.copy(arm.fingers[2][0].to))
  }
  return (athlete, rival) => {
    shadow(athlete, handA)
    shadow(rival, handB)
  }
}

// Each divider is made of exchangeable 2.5 m sections. Only nearby ones
// resolve into individual discs. The coarse mesh shades the same pitch.
const discsPerSection = 50
export function laneGeometry(detail) {
  const points = [],
    normals = [],
    indices = [],
    uv = []
  const steps = 10
  let rings = 0
  function ring(z, r, rise, slope, ao) {
    const start = points.length / 3
    for (let i = 0; i < steps; i++) {
      const x = cos((i * 2 * PI) / steps),
        y = sin((i * 2 * PI) / steps)
      points.push(r * x, r * y, z)
      normals.push(rise * x, rise * y, slope)
      uv.push(ao, detail ? 1 : 0)
      if (rings) {
        const a = start + i,
          b = start + ((i + 1) % steps)
        indices.push(a - steps, b - steps, a, a, b - steps, b)
      }
    }
    rings++
  }
  if (detail) {
    const pitch = section / discsPerSection
    ring(0, 0.04, 1, 0, 0.85)
    for (let i = 0; i < discsPerSection; i++) {
      const z = (i + 0.5) * pitch
      ring(z - 0.012, 0.04, 1, 0, 0.58)
      ring(z - 0.008, 0.073, 0.4, -0.92, 0.84)
      ring(z + 0.008, 0.073, 0.4, 0.92, 0.94)
      ring(z + 0.012, 0.04, 1, 0, 0.61)
    }
    ring(section, 0.04, 1, 0, 0.85)
  } else {
    for (let i = 0; i <= 10; i++) ring(i * 0.25, 0.072, 1, 0, 0.85)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(indices)
  return g
}

const lineVertex = `
  varying vec3 P,N;
  varying vec2 vUv;
  uniform float t;
  uniform float closeRange;
  uniform vec3 laneA,laneB;
  float wake(vec3 p,vec3 swimmer){
    vec3 d=p-swimmer;
    return exp(-.26*dot(d.xz,d.xz)-abs(d.y))*.023*sin(d.z*4.-4.5*t);
  }
  void main(){
    P=(instanceMatrix*vec4(position,1.)).xyz;
    vUv=uv;
    N=normal;
    if(vUv.y>.5){
      // Approach the same radial envelope and shading before a section
      // changes mesh. Keep the ends fixed at every level of detail.
      float r=length(P.xz-cameraPosition.xz);
      float b=smoothstep(closeRange-1.2,closeRange,r);
      vec2 axis=normalize(position.xy);
      P.xy+=b*(axis*.072-position.xy);
      N=mix(normal,vec3(axis,0.),b);
      vUv=mix(vUv,vec2(.85,0.),b);
    }
    float tether=smoothstep(0.,.65,25.-abs(P.z));
    float a=sin(4.1*P.z+P.x*5.43+3.*t);
    float b=sin(6.6*P.z+P.x-4.1*t);
    P.y+=tether*(.003*a+.002*b+wake(P,laneA)+wake(P,laneB));
    P.x+=tether*.005*sin(t*.9+P.z*.82+P.x*2.);
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`
const lineFragment =
  common +
  `
  varying vec3 P,N;
  varying vec2 vUv;
  void main(){
    if(mirrorPass>.5&&P.y<0.)discard;
    float rope=floor((P.x+8.75)/2.5+.5);
    float edge=abs(rope-4.);
    float along=abs(P.z);
    float mark=min(along,abs(along-10.));
    vec3 paint=edge<1.5?vec3(1.,.76,.04):edge>3.5?vec3(.08,.64,.38):vec3(.02,.39,.78);
    if(along>=20.||mark<.20)paint=vec3(.97,.19,.095);
    vec3 n=normalize(N),eye=normalize(cameraPosition-P);
    float phase=P.z*20.;
    float fadeDisc=1.-smoothstep(.28,.72,fwidth(phase));
    float groove=.5+.5*cos(6.283185*phase);
    float band=1.-.36*fadeDisc*groove*(1.-vUv.y);
    float spoke=cos(12.*atan(n.x,n.y)+floor(phase)*.8);
    band*=1.-.32*vUv.y*abs(n.z)*smoothstep(.48,.75,spoke);
    float up=max(0.,n.y);
    float sun=max(0.,dot(n,normalize(vec3(-.48,1.,.31))));
    float spec=pow(max(0.,dot(reflect(-eye,n),normalize(vec3(-.48,1.,.31)))),48.);
    vec3 bright=(.73+.46*sun+.15*up)*paint+vec3(.09,.2,.26)*max(.0,-n.y);
    vec3 water=paint*vec3(.83,.84,.78)*(.74+.41*sun)+vec3(.02,.07,.12);
    water+=vec3(.11,.23,.25)*(.48+up)*caustic(P);
    vec3 col=mix(water,bright,smoothstep(-.012,.018,P.y))*(vUv.x*band);
    col+=vec3(.81,.9,1.)*(.5*spec+.11*pow(max(0.,1.-abs(dot(n,eye))),3.));
    gl_FragColor=vec4(fogMix(col,P),1.);
  }`

export function dividers(scene, u, low) {
  const radius = low ? 3.25 : 4.8
  const uniforms = { ...u, closeRange: { value: radius - section * 0.5 - 0.4 } }
  const material = new T.ShaderMaterial({ uniforms, vertexShader: lineVertex, fragmentShader: lineFragment })
  const count = 9 * 20
  const sets = [false, true].map((detail) => {
    const object = new T.InstancedMesh(laneGeometry(detail), material, count)
    object.frustumCulled = false
    if (detail) object.layers.enable(1)
    object.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(object)
    return object
  })
  const transform = new T.Matrix4()
  return (eye, visible) => {
    for (const obj of sets) obj.count = 0
    for (let i = 0; i < 9; i++) {
      const x = middle + (i - 4) * section
      for (let j = 0; j < 20; j++) {
        const z = -25 + j * section
        if (!visible(x, z + section / 2, 1.42)) continue
        const dx = eye.x - x,
          dz = eye.z - z - section / 2
        const near = dx * dx + dz * dz < radius * radius
        const obj = sets[Number(near)]
        obj.setMatrixAt(obj.count++, transform.makeTranslation(x, -0.012, z))
      }
    }
    for (const obj of sets) obj.instanceMatrix.needsUpdate = true
  }
}

// A raised apron bounds the photographs, so neither the sky nor the
// second water plane can show through under the far end of the tiles.
function perimeter(scene, u) {
  const points = [],
    normals = [],
    surfaces = [],
    indices = []
  function add(g, x, y, z, color, type) {
    const start = points.length / 3,
      a = g.attributes,
      paint = vec(color)
    g.translate(x, y, z)
    points.push(...a.position.array)
    normals.push(...a.normal.array)
    for (const i of g.index.array) indices.push(i + start)
    for (let i = 0; i < a.position.count; i++) surfaces.push(paint.r, paint.g, paint.b, type)
    g.dispose()
  }
  for (const s of [-1, 1]) {
    for (const end of [true, false]) {
      const x = middle + (end ? 0 : s * 15.05),
        z = end ? s * 30 : 0
      const kerb = (w, h) => new T.BoxGeometry(end ? 30.5 : w, h, end ? w : 60)
      add(kerb(0.42, 0.3), x, 0.21, z, 0xc4af92, 0)
      add(kerb(0.49, 0.06), x, 0.39, z, 0xf6eee1, 0)
    }
    // The indicator cable drops slightly between the deck posts.
    for (const side of [-1, 1]) {
      const x = middle + side * 10.97
      add(new T.CylinderGeometry(0.026, 0.029, 1.94, 10), x, 1.043, s * 20, chrome, 1)
      add(new T.CylinderGeometry(0.063, 0.074, 0.042, 10), x, 0.092, s * 20, chrome, 1)
    }
    const cable = []
    for (let i = -6; i <= 6; i++) cable.push(V(middle + (i * 10.97) / 6, 1.806 + i * i * 0.0025, 0))
    add(new T.TubeGeometry(new T.CatmullRomCurve3(cable), 24, 0.006, 5), 0, 0, s * 20, trim, 0)
    for (let i = -24; i <= 24; i++) {
      const x = i * 0.435,
        y = 1.8 + 0.09 * (x / 10.97) ** 2
      const flag = new T.BufferGeometry()
      flag.setAttribute(
        'position',
        new T.Float32BufferAttribute([-0.16, 0, 0, 0, -0.284, 0.03, 0.16, 0, 0, 0, -0.085, -0.018], 3),
      )
      flag.setIndex([0, 1, 3, 3, 1, 2, 0, 3, 2])
      flag.computeVertexNormals()
      add(flag, middle + x, y, s * 20, i % 2 ? 0xf5f6ed : 0x166594, 2)
    }
  }
  const g = new T.BufferGeometry()
  for (const [key, data, n] of [
    ['position', points, 3],
    ['normal', normals, 3],
    ['finish', surfaces, 4],
  ] as const)
    g.setAttribute(key, new T.Float32BufferAttribute(data, n))
  g.setIndex(indices)
  const mat = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: u,
    vertexShader: `
      attribute vec4 finish;
      varying vec4 paint;
      varying vec3 P,N;
      uniform float t;
      void main(){
        P=position;
        if(finish.w>1.5){
          float phase=P.x*1.92+P.z-t*3.;
          P.z+=max(0.,1.81-P.y)*(.12+.13*sin(phase)+.06*sin(phase*1.7));
        }
        N=normal;
        paint=finish;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:
      common +
      `
      varying vec4 paint;
      varying vec3 P,N;
      void main(){
        vec3 n=normalize(N);
        vec3 col=paint.rgb;
        float l=dot(n,normalize(vec3(-.48,1.,.31)));
        if(paint.w<.5){
          vec2 uv=vec2(P.x+P.z,P.y)*vec2(1.3,6.);
          uv.x+=floor(uv.y)*.5;
          float blocks=hash(floor(uv));
          float grain=hash(floor(uv*vec2(81.,18.)));
          col*=.8+.12*blocks+.17*grain;
          col*=.65+.35*smoothstep(.07,.26,P.y);
          col*=.85+.21*l;
        }else if(paint.w<1.5)col*=.69+.42*cos(n.x*6.);
        else col*=.9+.25*l;
        gl_FragColor=vec4(col,1.);
      }`,
  })
  mesh(scene, g, mat)
}

export function poolScene(world) {
  const { scene, sea, low } = world
  const tiles = sea.poolMaterial()
  const slabs: T.Mesh[] = [cube(scene, tiles, middle, -2.56, 0, halfWidth * 2, 0.12, 50)]
  for (const s of [-1, 1]) {
    slabs.push(
      cube(scene, tiles, middle, -1.25, s * 25.05, halfWidth * 2, 2.5, 0.1),
      cube(scene, tiles, middle + s * (halfWidth + 0.05), -1.25, 0, 0.1, 2.5, 50),
    )
  }
  const deck = new T.Group()
  scene.add(deck)
  perimeter(deck, sea.u)
  const blocks = startingBlocks(deck, sea.u)
  const props = deck.children.length
  const fingers = poolRim(deck, sea.u)
  slabs.push(...(deck.children.slice(props) as T.Mesh[]))
  // A wall or a deck is as long as the pool, and the sphere around it reaches
  // into the picture even from behind the lens. Go by the slab itself, again
  // together with its mirror image.
  const solids = slabs.map((slab) => {
    const box = new T.Box3().setFromObject(slab)
    box.max.y = Math.max(box.max.y, -box.min.y)
    box.min.y = -box.max.y
    return { slab, box }
  })
  const lanes = dividers(scene, sea.u, low)
  const frustum = new T.Frustum(),
    matrix = new T.Matrix4(),
    bounds = new T.Sphere()
  // The sphere straddles the surface and includes both the object and
  // its mirror image. Cull sections before submitting either draw.
  const visible = (x, z, r) => {
    bounds.center.set(x, 0, z)
    bounds.radius = r
    return frustum.intersectsSphere(bounds)
  }
  world.updatePool = () => {
    const camera = world.camera
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(
      matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    deck.visible = world.camera.position.y > -0.147
    if (deck.visible) {
      fingers(world.player, world.rival)
      blocks(camera.position, visible)
    }
    lanes(camera.position, visible)
    for (const { slab, box } of solids) slab.visible = frustum.intersectsBox(box)
  }
}
