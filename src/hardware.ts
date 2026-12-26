import { skyCode } from './horizon.ts'
import { crystal, wristComputer } from './wrist-computer.ts'
import { bankRadius, logAt } from './drift.ts'
import { clearingLight, windfallLight } from './clearing.ts'
import { bandSegments, bandSides, strapMotion, tapeSection } from './strap.ts'
import { Moulding, bar, depthMask, rounded, type Point } from './facemask.ts'
import { goggles } from './goggles.ts'
import { silicone, sphera } from './sphera.ts'
import { SPHERA } from './eyewear.ts'
import { bandPath, strapStyle } from './mask-fit.ts'
import { beadCode } from './complexion.ts'
import * as T from 'three'
import { common, V, mesh, group, ell, line, cube, cyl } from './ocean.ts'
const { PI, sin, cos } = Math
const TAU = PI * 2
const vertex = `
attribute vec3 pigment;
attribute vec3 surface;
#ifdef COMPUTER
varying vec2 dial;
#endif
varying vec3 P,N,paint,finish,spot;
void main(){
 spot=position;
 P=(modelMatrix*vec4(position,1.)).xyz;
 N=mat3(modelMatrix)*normal;
 finish=surface; paint=pigment;
 #ifdef COMPUTER
 dial=vec2(position.y,-position.x)*1000.;
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const fragment =
  common +
  crystal +
  `\n#ifdef GLASS\n` +
  skyCode +
  `\n#endif\n` +
  beadCode +
  `
#if defined(WINDFALL) || defined(SCUTES)
const float shoreRadius=${bankRadius(2).toFixed(1)};
` + clearingLight + windfallLight(logAt.x, logAt.z) + `
#endif
varying vec3 P,N,paint,finish,spot;
uniform float worn;
#ifdef GLASS
uniform float mist;
#endif
// Soft black rubber. Its shape shows in what it mirrors at a slant and in
// the broad, dull highlight that it turns towards the light.
vec3 silicone(vec3 n,vec3 v,vec3 r,float ripple){
  float shine=finish.x, nv=max(dot(n,v),.001), sky=.5+.5*n.y;
  // An edge that turns within a pixel would sparkle as it moves.
  vec3 nx=dFdx(N), ny=dFdy(N);
  shine*=1.-.78*min(1.,1.7*(dot(nx,nx)+dot(ny,ny)));
  vec3 base=paint;
  if(finish.z<1.95){
    // Two shallow grooves run along the strap.
    float across=(finish.z-1.5)*2.5, fine=1.-smoothstep(.10,.34,fwidth(across));
    float groove=(1.-smoothstep(.05,.17,abs(abs(across)-.44)))*fine;
    base*=1.-.6*groove; shine*=1.-.75*groove;
  }
  if(cameraPosition.y>0.||mirrorPass>.5){
    vec3 sun=normalize(vec3(-.55,.78,.53)), h=normalize(sun+v);
    float nh=max(dot(n,h),0.), key=max(dot(n,sun),0.), open=smoothstep(0.,.18,key);
    vec3 around=mix(vec3(.62,.74,.86),vec3(.27,.46,.76),smoothstep(.02,.85,r.y));
    around=mix(vec3(.07,.16,.19)+.20*tint,around,smoothstep(-.14,.10,r.y));
    vec3 c=base*(vec3(.50,.58,.68)+.22*n.y+.95*key);
    c+=shine*around*(.075+.74*pow(1.-nv,3.6));
    shine*=soaked();
    c+=shine*open*vec3(1.,.95,.87)*(.20*pow(nh,18.)+.50*pow(nh,140.));
    // The last of the water stands on it in beads.
    float footprint=length(fwidth(spot));
    if(footprint<.0011){
      vec2 at=vec2(abs(spot.x)-.7*spot.z,spot.y-.45*spot.z);
      vec4 pearl=beads(at,.0056,.26,footprint), run=runnels(vec2(atan(spot.x,spot.z-.045)*.125,spot.y),footprint);
      if(run.z>pearl.z)pearl=run;
      vec2 catch1=pearl.xy-vec2(-.26,.34);
      c+=pearl.z*shine*(.10*around+vec3(.95,1.,1.05)*(1.-smoothstep(.010,.11,dot(catch1,catch1)))*(.45+.9*key));
    }
    return c;
  }
  float reach=exp(-depth*.043);
  vec3 above=mix(vec3(.50,.84,1.),tint,.25);
  vec3 c=base*(vec3(.52,.62,.68)+.30*n.y+.9*ripple*max(0.,.25+.75*n.y));
  // Light scattered in the water washes round the upper side and outlines it.
  c+=above*shine*(.065+.25*sky*sky*(.45+.55*nv)+.46*pow(1.-nv,2.8)*smoothstep(-.7,.6,n.y));
  c+=above*shine*(.17*pow(max(0.,1.-abs(r.y-.66)),4.)+.60*ripple*reach*pow(max(0.,r.y),6.));
  // The red goes first on the way down, as it does on the suit.
  c*=mix(vec3(.18,.63,.76),vec3(1.),exp(-vec3(.118,.062,.05)*max(-P.y,0.)*(1.-.72*isPool)));
  return c*(.72+.28*reach);
}
void main(){
 float opacity=1.;
 vec3 n=normalize(N),v=normalize(cameraPosition-P);
 if(dot(n,v)<0.)n=-n;
 vec3 L=normalize(vec3(-.49,1.,.24)),r=reflect(-v,n);
 float nl=max(0.,dot(n,L));
 float edge=pow(1.-max(0.,dot(v,n)),3.);
 float focus=pow(max(0.,dot(r,L)),43.);
 float atSurface=exp(-depth*.046);
 vec3 light=mix(vec3(.64,.89,1.),tint,.24);
 vec3 result=paint*((.54+.22*n.y+.63*nl)*light+finish.y);
 result+=light*finish.x*(focus*.74+.32*edge+.154*max(0.,r.y));
 result+=light*caustic(P)*(.18+.45*nl)*atSurface*.82;
 if (cameraPosition.y>0.||mirrorPass>.5){
   float rim=pow(1.-max(0.,dot(v,n)),4.);
   float disc=pow(max(0.,dot(r,normalize(vec3(-.55,.78,.53)))),81.);
   result=paint*(vec3(.49,.56,.64)+.74*nl+.17*n.y+finish.y);
   result+=vec3(.69,.87,1.)*(rim*.48+.15*smoothstep(.35,.93,r.y)+.64*disc)*finish.x;
 }
 if(finish.z>1.05&&finish.z<2.45)result=silicone(n,v,r,caustic(P));
 #ifdef COMPUTER
 float pixel=max(length(dFdx(dial)),length(dFdy(dial)));
 if(finish.z>9.5)result=readout(dial,r,edge,pixel);
 #endif
 #ifdef GLASS
 // Light reaches the inside of a dark skirt only through the glass. A white
 // one lets some of it through.
 if(worn>0. && !gl_FrontFacing && finish.z<2.5)result*=1.-mix(.84,.42,smoothstep(.45,.85,paint.g))*worn;
 if(finish.z>2.5){
   // Mirrored diving glass. Reflection changes with the view, even in the
   // fitting room. Low-elevation light reads the bevel against the skirt.
   vec2 uv=r.xz*.87+.3;
   float water=texture2D(lightField,uv*1.45+t*.008).g;
   float glint=exp(-abs(r.y-.33)*18.);
   result*=.63;
   result+=vec3(.21,.86,.94)*(.12+.72*max(0.,r.y)+water*.4)+light*glint*.52;
   result+=vec3(.77,.49,.19)*pow(max(dot(r,normalize(vec3(.4,.53,.93))),0.),16.)*.74;
   if (loaded>.5 && P.y>-.015){
     vec3 land=panorama(forestRay(P,r));
     vec3 sea=mix(vec3(.038,.217,.255),vec3(.68,.906,.93),.15+water*.59+glint*.26);
     vec3 env=mix(sea,land,smoothstep(-.016,.012,r.y));
     vec3 metal=vec3(.43,.83,.92)+vec3(.43,.17,.03)*edge;
     result=env*metal*(.74+.18*edge)+vec3(.018,.07,.09)+.085*glint;
     result+=vec3(.6,.86,1.)*pow(max(0.,dot(r,normalize(vec3(-.46,.71,.51)))),142.);
   }
   float facing=max(0.,dot(v,n)), aired=step(0.,cameraPosition.y);
   // In the hand the dark hollow of the skirt lies behind the panes.
   result=mix(vec3(.016,.034,.042),result,mix(1.,.34+.66*pow(1.-facing,2.4),step(.5,loaded)*(1.-worn)));
   // Near the normal the eyes show through on the face. The reflection
   // closes in at an angle.
   if(worn>0.){
     // Under water the outer face of the lens hardly reflects at all.
     float mirror=mix(mix(.055,.11,aired),1.,pow(1.-facing,mix(5.,3.2,aired)));
     float bright=max(result.r,max(result.g,result.b));
     mirror=clamp(mirror+.34*aired*smoothstep(.60,1.,bright),0.,1.);
     opacity=mix(1.,mirror,worn);
   }
   float misted=mist*worn;
   if(misted>.002){
     // Breath settles on the inside, from the rim and the top inwards. Skin
     // and eyes stay visible through it.
     float high=clamp((spot.y-.738)*42.,-1.,1.);
     float near=(finish.z-3.)*2.5+.24*high+.17*(noise(spot.xy*vec2(190.,230.)+7.)-.5);
     float veil=worn*.60*smoothstep(1.04-.80*misted,1.50-.62*misted,near);
     vec3 pale=mix(light*(.26+.34*atSurface),vec3(.74,.81,.84),aired);
     float cover=1.-(1.-opacity)*(1.-veil);
     result=mix(opacity*result,pale,veil)/max(cover,.001);
     opacity=cover;
   }
   if(aired>.5){
     // A few drops cling to the outside.
     float footprint=length(fwidth(spot));
     vec4 pearl=beads(vec2(abs(spot.x)+.031,spot.y),.0078,.15,footprint), run=runnels(vec2(atan(spot.x,spot.z-.045)*.125,spot.y),footprint);
     if(run.z>pearl.z)pearl=run;
     vec2 catch1=pearl.xy-vec2(-.30,.38);
     float point=.72*pearl.z*(1.-smoothstep(.004,.075,dot(catch1,catch1))), lens=pearl.z*smoothstep(.25,1.,length(pearl.xy));
     result=mix(result,mix(vec3(.10,.17,.20),vec3(.78,.88,.95),clamp(.5-.6*pearl.y,0.,1.)),.55*lens)+point;
     opacity=max(opacity,min(1.,.34*lens+point));
   }
 }
 #endif
 #if defined(WINDFALL) || defined(SCUTES)
   if(cameraPosition.y>0.||mirrorPass>.5){
     vec3 dry=ashore(P,n,v,distance(cameraPosition,P),paint,finish.x);
     gl_FragColor=vec4(P.y>-.18 && mirrorPass<.5 ? dry : fogMix(dry,P),1.);
     return;
   }
   vec2 uv=P.xy+vec2(.32,.73)*P.z;
   float canopy=noise(uv*5.1+.027*t)+.39*noise(uv*22.6);
   float dapple=.73+.46*smoothstep(.55,.87,canopy);
   #ifdef WINDFALL
     float grain=noise(uv*vec2(11.,158.));
     float moss=noise(uv*73.)+.44*noise(uv*193.);
     result*=dapple*(.41+.68*grain+.47*moss);
     result+=.09*smoothstep(.82,1.39,moss)*vec3(.64,.83,.27)*max(.0,n.y);
     float shadow=1.-smoothstep(.21,.75,length(vec2(P.x-${logAt.x - 0.03},4.2*(P.z-${logAt.z}))));
     result*=1.-shadow*.55;
   #else
     vec2 row=uv*vec2(79.,113.)+.39*vec2(noise(uv*72.),noise(uv.yx*49.));
     row.x+=.5*mod(floor(row.y),2.);
     vec2 cell=fract(row)-.5;
     float seam=smoothstep(.35,.49,length(cell));
     float band=noise(vec2(uv.x*11.+.54*noise(uv*19.),uv.y*3.));
     result*=dapple*(.78-.13*seam+.32*noise(uv*69.)+.33*band);
     result+=.055*vec3(.91,.78,.22)*smoothstep(.48,.73,noise(uv*24.));
   #endif
 #endif
 float exposed=(1.-.48*fade)*(1.-.44*dusk);
 result*=exposed;
 ownLight*=exposed;
 // The emitter of the head torch shines by itself.
 if(finish.z<-.5){ result*=1.-torchSource.w; ownLight=vec3(.93,.99,1.)*torchSource.w; }
 gl_FragColor=vec4(fogMix(result,P),opacity);
}`

// Merge static attachments in the coordinate system of their carrier into
// one indexed mesh. Normals are inverse-transpose transformed for oval parts.
export function batch(carrier, sea, select = (_part: T.Object3D) => true) {
  const parts = []
  carrier.updateWorldMatrix(true, true)
  carrier.traverse((o) => {
    if (o.isMesh && o.material.uniforms?.base && select(o)) parts.push(o)
  })
  if (parts.length === 0) return
  const invert = carrier.matrixWorld.clone().invert()
  const count = parts.reduce((v, o) => v + o.geometry.attributes.position.count, 0)
  const dst = new T.BufferGeometry()
  const attributes = ['position', 'normal', 'pigment', 'surface']
  for (const key of attributes) dst.setAttribute(key, new T.BufferAttribute(new Float32Array(3 * count), 3))
  const indices = [], panes = []
  let glass = false
  let offset = 0
  const v = V()
  for (const part of parts) {
    const { position, normal } = part.geometry.attributes,
      m = new T.Matrix4().multiplyMatrices(invert, part.matrixWorld)
    const nm = new T.Matrix3().getNormalMatrix(m)
    const u = part.material.uniforms,
      c = u.base.value
    glass ||= u.pattern.value > 2.5
    const dial = !!part.userData.dial
    const { index, attributes: { tone, across } } = part.geometry
    for (let i = 0; i < position.count; i++) {
      const k = offset + i
      v.fromBufferAttribute(position, i).applyMatrix4(m)
      dst.attributes.position.setXYZ(k, v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyMatrix3(nm).normalize()
      dst.attributes.normal.setXYZ(k, v.x, v.y, v.z)
      const lit = tone ? tone.getX(i) : 1
      dst.attributes.pigment.setXYZ(k, c.r * lit, c.g * lit, c.b * lit)
      dst.attributes.surface.setXYZ(k, u.shine.value * lit, u.glow.value,
        dial ? 10 : u.pattern.value + (across ? across.getX(i) : 0))
    }
    // Glass goes last, over the face and the frame that are already drawn.
    const into = u.pattern.value > 2.5 ? panes : indices
    if (index) for (let j = 0; j < index.count; j++) into.push(offset + index.getX(j))
    else for (let j = 0; j < position.count; j++) into.push(offset + j)
    offset += position.count
    part.removeFromParent()
    part.geometry.dispose()
  }
  dst.setIndex([...indices, ...panes])
  const m = new T.ShaderMaterial({
    uniforms: { ...sea.u, worn: { value: 0 }, runoff: { value: -1 }, ...(glass && { mist: { value: 0 } }) },
    // Every part can show the dial. Only its own pixels ask for it.
    defines: glass ? { GLASS: 1 } : { COMPUTER: 1 },
    side: T.DoubleSide,
    vertexShader: vertex,
    fragmentShader: fragment,
    ...(glass && {
      blending: T.CustomBlending,
      blendSrc: T.SrcAlphaFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.OneFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor,
    }),
  })
  m.userData.optical = glass
  // A new line fitting can be assembled after the rest of the kit.
  sea.shelfLight?.attach(m)
  sea.diveLights?.attach(m)
  sea.settled?.(m)
  return mesh(carrier, dst, m)
}

// One continuous curve per band. Splitting the strap into left and right
// halves left a slit and two different tangents at the nape.
function maskBands(g, sea, compact: boolean, hex = 0x141b20) {
  const rubber = sea.mat(hex, .46, 0, 1.5), { half, thick } = strapStyle(compact)
  for (const upper of [false, true])
    tapeSection(line(g, rubber, half, bandPath(upper, compact), bandSegments, bandSides), thick)
}
// The same geometry is used in the inspector and on the exposed nose. Two
// rubber pads press on the wings of the nose, and a spring or a slide in
// front of the tip holds them there.
export function noseClip(parent, sea, kit) {
  const clip = group(parent)
  clip.name = 'Nose clip'
  const pad = sea.mat(0x141b20, .46, 0, 2.1)
  const frame = sea.mat(kit.clip, .68, .03)
  const metal = sea.mat(0x9baab2, .87), dark = sea.mat(0x1b252d, .72)
  const model = kit.clipModel, sides = [-1, 1]
  const lean = s => -s * .30
  for (const s of sides) {
    const cushion = mesh(clip, rounded(), pad, s * .01895, .7022, .1690)
    cushion.scale.set(.0019, .0056, .0048)
    cushion.rotation.y = lean(s)
  }
  const arms = new Moulding()
  for (const s of sides) {
    // The back of each pad is clipped into a slightly smaller shell.
    const shell = mesh(clip, rounded(), frame, s * .0212, .7022, .1697)
    shell.scale.set(.0011, .0045, .0039)
    shell.rotation.y = lean(s)
    if (!model) continue
    const reach: Point[] = model === 2 ?
      [[21.9, 702, 168], [21.6, 702, 176], [20.4, 701.6, 184], [17.4, 701.2, 190.4]] :
      [[21.9, 702, 168], [22, 702, 176], [21.4, 701.5, 183.6], [19.2, 701, 190.2]]
    arms.sheet(bar(reach, t => 3.4 - .5 * sin(PI * t), () => .95, [0, 1, 0], [1, 0, .3], true), () => 1, s, false)
    mesh(clip, rounded(), frame, s * (model === 2 ? .0166 : .0184), .7011, .1902).scale.set(.0030, .0043, .0031)
  }
  if (model) mesh(clip, arms.geometry(), frame)
  if (model === 2) {
    // Two steel rails and a knurled screw that sets the width.
    for (const y of [.6990, .7032]) cyl(clip, metal, .0004, y, .1902, .00095, .0430, .00095, 8).rotation.z = PI / 2
    cyl(clip, metal, .0236, .7011, .1902, .0031, .0040, .0031, 12).rotation.z = PI / 2
    cyl(clip, dark, .0262, .7011, .1902, .0024, .0012, .0024, 12).rotation.z = PI / 2
  } else if (model) {
    // A ratchet slides through the arm on one side.
    cube(clip, dark, .0016, .7011, .1902, .0470, .0044, .0026)
    for (let i = 0; i < 6; i++) cube(clip, metal, .0150 - .0016 * i, .7034, .1902, .0006, .0008, .0022)
  } else line(clip, frame, .0013, [
    [-.0220,.7022,.1672], [-.0221,.7034,.1745], [-.0196,.7062,.1822], [-.0118,.7092,.1877], [0,.7101,.1892],
    [.0118,.7092,.1877], [.0196,.7062,.1822], [.0221,.7034,.1745], [.0220,.7022,.1672],
  ], 26, 8)
  return clip
}

// The keeper cord of the clip, drawn through points that the animation
// moves. It never gets thinner than a pixel, it fades instead. The two
// strands are tied to the clip itself, wherever that turns.
function keeperCord(mount: T.Object3D, tie: T.Vector3) {
  const steps = 32, geo = new T.BufferGeometry(), thread = [], index = []
  for (let i = 0; i <= steps; i++) for (const side of [-1, 1]) thread.push(8 * i / steps, side)
  for (let i = 0; i < steps; i++) index.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 2, 2 * i + 1, 2 * i + 3)
  const points = new T.BufferAttribute(new Float32Array(9 * 3), 3)
  geo.setAttribute('position', points)
  geo.setAttribute('thread', new T.Float32BufferAttribute(thread, 2))
  geo.setIndex(index)
  const eyelet = V()
  const cord = new T.Mesh(geo, new T.ShaderMaterial({
    uniforms: { knots: { value: points.array }, eyelet: { value: eyelet } },
    vertexShader: `
      attribute vec2 thread;
      uniform vec3 knots[9],eyelet;
      varying vec3 N,V;
      varying float across,cover;
      vec3 knot(int i){return knots[i]+eyelet*max(0.,1.-.6*abs(float(i)-4.));}
      void main(){
        int i=int(min(floor(thread.x),7.));
        float t=thread.x-float(i);
        vec3 b=knot(i),c=knot(i+1);
        vec3 a=i==0||i==4?2.*b-c:knot(i-1),d=i==3||i==7?2.*c-b:knot(i+2);
        vec3 m=.5*(c-a),q=.5*(d-b);
        vec3 p=b+t*(m+t*(3.*(c-b)-2.*m-q+t*(2.*(b-c)+m+q)));
        vec3 along=m+t*(2.*(3.*(c-b)-2.*m-q)+t*3.*(2.*(b-c)+m+q));
        vec4 world=modelMatrix*vec4(p,1.);
        V=cameraPosition-world.xyz;
        vec3 beside=normalize(cross(mat3(modelMatrix)*along,V));
        N=normalize(cross(beside,mat3(modelMatrix)*along));
        float pixel=length(V)/projectionMatrix[1][1]/440.;
        float width=max(.0008,.6*pixel);
        cover=.0008/width; across=thread.y;
        vec4 view=viewMatrix*(world+vec4(beside*thread.y*width,0.));
        V=beside;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec3 N,V;
      varying float across,cover;
      void main(){
        vec3 n=normalize(normalize(N)*sqrt(max(0.,1.-across*across))+normalize(V)*across);
        float light=max(0.,dot(n,normalize(vec3(-.55,.78,.53))));
        gl_FragColor=vec4(vec3(.055,.085,.115)*(.7+.3*n.y+1.3*light)+.30*pow(light,14.),min(1.,1.15*cover));
      }`,
    transparent: true, depthWrite: false,
  }))
  cord.frustumCulled = false
  cord.onBeforeRender = () => { eyelet.copy(tie).applyQuaternion(mount.quaternion) }
  return cord
}

export function faceShell(shell, sea, kit) {
  maskBands(shell, sea, !!kit.optic, kit.maskModel === SPHERA ? silicone : undefined)
  if (kit.optic) goggles(shell, sea, kit)
  else if (kit.maskModel === SPHERA) sphera(shell, sea, kit)
  else depthMask(shell, sea, kit)
}
// A tube with an oval section that may change along its way. The section
// is carried along the curve without twisting, starting level.
function hose(parent, material, path: T.Curve<T.Vector3>, from: number, to: number, steps: number,
  size: (t: number) => [number, number], sides = 14) {
  const pos: number[] = [], index: number[] = [], across = V(1), up = V(), along = V(), p = V()
  // Carry the frame from the mouth, so that parts of one path share it.
  const lead = Math.round(from * 40)
  for (let i = -lead; i <= steps; i++) {
    const t = i < 0 ? from * (1 + i / lead) : from + (to - from) * i / steps
    path.getTangentAt(t, along)
    across.addScaledVector(along, -across.dot(along)).normalize()
    if (i < 0) continue
    up.crossVectors(along, across)
    path.getPointAt(t, p)
    const [wide, high] = size(i / steps)
    for (let j = 0; j < sides; j++) {
      const a = TAU * j / sides, x = wide * cos(a), y = high * sin(a)
      pos.push(p.x + across.x * x + up.x * y, p.y + across.y * x + up.y * y, p.z + across.z * x + up.z * y)
      if (!i) continue
      const k = sides * i + j, next = sides * i + (j + 1) % sides
      index.push(k - sides, next, k, k - sides, next - sides, next)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(index)
  geo.computeVertexNormals()
  return mesh(parent, geo, material)
}

// The open end faces aft when upright. Rolling forward takes it above
// the water. Build just once, and only for a diver actually using it.
export function fitSnorkel(body, amount) {
  if (!amount) {
    if (body.tube) body.tube.visible = false
    return
  }
  if (!body.tube) {
    const { sea, kit } = body
    const mount = body.tube = group(body.head)
    const soft = sea.mat(0x141b20, .5, 0, 2.1)
    const tube = sea.mat(kit.snorkelColor ?? 0x42dfd3, .62, .04)
    const lip = sea.mat(0xff913f, .54, .10)
    const high = kit.snorkelModel === 2 ? .176 : .151
    // One soft bend and one rigid tube on the same curve, in the frame of
    // the head. It lies against the strap over the ear. A lookout lets the
    // mouthpiece hang beside the jaw throughout the rendezvous. The bend
    // is as even as rubber takes it between the mouth and the tube.
    const path = new T.CatmullRomCurve3((body.safety ? [
      [.0585,.013,.1405], [.0699,-.0052,.129], [.0794,-.0122,.116], [.0876,-.0105,.1017], [.0932,.0003,.0877],
      [.0945,.030,.071], [.0962,.095,.017], [.0975,.180,-.068], [.0985,.266,-.166],
    ] : [
      [-.0026,.027,.132], [-.0021,.0262,.1455], [.0051,.0242,.1637], [.0245,.021,.1779],
      [.0593,.0182,.1765], [.0916,.0243,.1466], [.0971,.051,.0788], [.0962,.089,.018],
      [.0985,.122,-.081], [.0985,high,-.229],
    ]).map(p => V(...p)))
    const bend = body.safety ? .271 : .4255, oval = .040 / (bend * path.getLength())
    // The bite ends in an oval port, and the bend slips over the tube.
    hose(mount, soft, path, 0, bend, 26, t => {
      const port = 1 - T.MathUtils.smoothstep(t, 0, oval), cuff = T.MathUtils.smoothstep(t, .86, .90)
      return [.0104 + .0050 * port + .0013 * cuff, .0104 - .0012 * port + .0013 * cuff]
    })
    hose(mount, tube, path, bend - .01, 1, 20, () => [.0105, .0105])
    const teeth = path.getPointAt(0), out = path.getTangentAt(0)
    const shield = mesh(mount, rounded(), soft, ...teeth.toArray())
    shield.quaternion.setFromUnitVectors(V(1), out)
    shield.scale.set(.0016, .0118, .0235)
    // Two tabs to bite on.
    if (body.safety) for (const s of [-1, 1]) {
      const tab = mesh(shield, rounded(), soft, -3.4, 0, .60 * s)
      tab.scale.set(3.2, .55, .17)
    }
    // A soft loop holds the tube to both bands of the strap.
    const at = body.safety ? .4395 : .5535, hold = path.getPointAt(at)
    hose(mount, soft, path, at - .016, at + .016, 3, t => [.0122 - .0006 * (2 * t - 1) ** 2, .0122 - .0006 * (2 * t - 1) ** 2])
    mesh(mount, rounded(), soft, .0862, hold.y, hold.z).scale.set(.0030, .0145, .0062)
    const tip = body.snorkelTip = group(mount, ...path.getPointAt(1).toArray())
    tip.quaternion.setFromUnitVectors(V(0,1,0), path.getTangentAt(1))
    cyl(tip, lip, 0,-.013,0,.0112,.026,.0112,18)
    mesh(tip, new T.TorusGeometry(.0101, .0014, 6, 18), lip).rotation.x = PI/2
    cyl(tip, sea.mat(0x04090c, .02), 0,-.0012,0,.0100,.001,.0100,18)
    batch(mount, sea)
  }
  const release = 1 - amount
  body.tube.visible = true
  body.tube.rotation.x = -1.03 * release
  body.tube.position.set(.21 * release, -.34 * release, .18 * release + .038 * sin(PI * release))
}

function headgear(body) {
  const { sea, kit } = body
  const head = body.head,
    origin = body.suit.bones.Head.start
  if (kit.optic && kit.clip) {
    // One clip throughout the dive. Its own pivot follows the nose, then
    // the fingertips and finally the cord, independent of the goggle strap.
    body.clipMount = group(body.root)
    body.noseClip = noseClip(body.clipMount, sea, kit)
    body.noseClip.position.set(0, -.703, -.195)
    batch(body.noseClip, sea)
    // Round the middle of the spring, or below the slide.
    body.clipCord = keeperCord(body.clipMount, kit.clipModel ? V(0, -.0040, -.0048) : V(0, .0068, -.0052))
    body.root.add(body.clipCord)
  }
  body.facegear = group(head)
  const shell = group(body.facegear)
  faceShell(shell, sea, kit)
  if (!body.safety) {
    const elastic = (o) => o.userData.elastic
    const combined = batch(shell, sea, elastic)
    body.moveStrap = strapMotion(combined ? [combined] : shell.children.filter(elastic), origin)
  }
  const frame = batch(shell, sea)
  // The lens clears only while there is a face behind it.
  if (frame) {
    const { uniforms } = frame.material as T.ShaderMaterial
    uniforms.worn = body.suit.uniforms.masked
    uniforms.runoff = body.suit.uniforms.runoff
    body.mist = uniforms.mist
  }
  shell.position.copy(origin).negate()
  // Worn and hand-held versions share their material and geometry.
  if (!body.safety) {
    body.heldMask = body.facegear.clone()
    body.heldMask.visible = false
    body.root.add(body.heldMask)
  }
}
// Lower and upper edges of the tensioned strap. Radii in mm every 15°
// from the back to the front, measured over the moving suit. The back
// tapers much more than the sides. Build the fit once, before batching.
function strapProfile(height, lower, upper) {
  const rim = radii => new T.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => {
    const a = i * TAU / 24, r = (radii[i] ?? radii[24 - i]) * .001
    return V(r * sin(a), 0, -r * cos(a))
  }), true, 'catmullrom')
  const bottom = rim(lower), top = rim(upper)
  return (a, y, offset = 0) => {
    const t = T.MathUtils.euclideanModulo(a / TAU, 1)
    const p = bottom.getPoint(t).lerp(top.getPoint(t), .5 + y / height)
    return p.setLength(p.length() + offset).setY(y)
  }
}
const beltFit = strapProfile(.046,
  [125,132,142,148,156,162,165,165,158,141,130,124,121],
  [109,116,125,132,143,153,158,160,158,144,132,125,121])
const harnessFit = strapProfile(.033,
  [113,118,124,132,146,154,159,162,161,146,135,129,126],
  [109,113,119,126,137,147,154,157,155,142,134,129,125])

// The tibia, Achilles and outer ankle have different offsets from the
// leg axis. Use the full circumference here, with more room at the instep.
const ankleFit = strapProfile(.044,
  [49,51,48,43,40,38,37,39,42,47,54,59,58,54,49,46,42,38,37,37,38,39,42,44],
  [54,55,53,48,43,39,37,37,38,41,44,46,47,48,46,45,43,42,41,42,45,47,49,51])

function fittedBand(parent, material, fit, height, n = 72, edge?) {
  const h = height / 2
  // Round the rubber over at both edges and return it into the suit.
  // The waist strap spans the hollow of the lower back on a hard kick.
  const inset = fit === beltFit ? .021 : .012
  const profile = edge ?? [[-h,-inset],[-h,-.002],[.002-h,0],[h-.002,0],[h,-.002],[h,-inset]]
  const vertices = [], indices = []
  for (const [row, [y, offset]] of profile.entries()) {
    for (let i = 0; i < n; i++) {
      const v = fit(i * TAU / n, y, offset)
      vertices.push(v.x, v.y, v.z)
      if (!row) continue
      const a = row * n + i, b = row * n + (i + 1) % n
      indices.push(a-n, a, b, a-n, b, b-n)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return mesh(parent, geo, material)
}

// A rigid weight sits tangent to the rubber, including the slope across
// its width. Use the same contact surface for the quick release and eye.
function seat(parent, fit, a) {
  const mount = group(parent)
  const x = fit(a-.01, 0).sub(fit(a+.01, 0)).normalize()
  const up = fit(a, .01).sub(fit(a, -.01))
  const z = x.clone().cross(up).normalize()
  mount.position.copy(fit(a, 0))
  mount.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, z.clone().cross(x), z))
  return mount
}

function belt(body) {
  const { waist: g, kit, sea } = body
  if (kit.beltKg === 0) return // the CNF harness still uses the waist joint
  const strap = sea.mat(kit.belt || 0x101820, 0.4, 0.045)
  const steel = sea.mat(0xcbd1cc, 1, 0.27)
  const lead = sea.mat(0x424e58, .64)
  fittedBand(g, strap, beltFit, .046)
  const kg = kit.beltKg ?? 2
  const blocks = Math.min(6, Math.ceil(kg / 0.5))
  const depth = .006 + .022 * kg / blocks
  const outline = new T.Shape()
  outline.moveTo(-.029, -.023)
  outline.lineTo(.029, -.023)
  outline.lineTo(.029, .023)
  outline.lineTo(-.029, .023)
  outline.closePath()
  const weight = new T.ExtrudeGeometry(outline, {
    depth, bevelSegments: 2, bevelSize: .003, bevelThickness: .003,
  })
  for (let i = 0; i < blocks; i++) {
    const a = (i - (blocks - 1) / 2) * Math.min(0.776, 3.55 / blocks)
    const mount = seat(g, beltFit, a)
    mesh(mount, weight, lead, 0, 0, -.003)
    for (const s of [-1, 1]) cube(mount, strap, s * .022, 0, depth, .006, .044, .002)
  }
  const buckle = seat(g, beltFit, PI - .085)
  cube(buckle, steel, 0, 0, .003, .071, .041, .009)
  cube(buckle, strap, 0, 0, .008, .048, .025, .003)
  cube(buckle, steel, -.028, 0, .010, .007, .038, .006)
  for (let i = 0; i < 4; i++) {
    const p = beltFit(PI + .38 + .09 * i, 0)
    ell(g, lead, p.x, 0, p.z, .003, .003, .003, 8)
  }
  batch(g, sea)
}
function instruments(body) {
  const { sea, kit } = body
  const rubber = sea.mat(0x0a1018, 0.51),
    edge = sea.mat(0x516474, 0.93, 0.12)
  for (const arm of body.arms) {
    const carrier = arm.mount
    // Mount the screen on the back of the wrist. The screen has a raised
    // bezel, three buttons and a live, luminous depth readout.
    const cuff = cyl(
      carrier,
      arm.side < 0 ? sea.mat(kit.strap || 0x274153, 0.21, 0.035) : rubber,
      0,
      0,
      0,
      0.038,
      arm.side < 0 ? 0.043 : 0.025,
      0.04,
      24,
    )
    cuff.scale.z = arm.side < 0 ? .87 : .82
    if (arm.side > 0) {
      wristComputer(carrier, sea, kit.watch || 0xffc334)
    } else {
      // Rolled neoprene edges, a doubled webbing keeper and the small
      // stainless eye. These all share the existing hardware draw call.
      for (const s of [-1, 1]) {
        const radius = 0.039 - 0.001 * s
        const lip = cyl(carrier, rubber, 0, s * 0.0204, 0, radius + 0.0009, 0.004, radius + 0.0009)
        lip.scale.z = 0.88
        const welt = cyl(carrier, edge, 0, s * 0.015, 0, radius + 0.00044, 0.0015)
        welt.scale.z = 0.873
      }
      cube(carrier, rubber, -0.038, 0, 0, 0.011, 0.036, 0.018)
      cube(carrier, edge, -0.043, 0, 0, 0.006, 0.012, 0.024)
      const eye = mesh(carrier, new T.TorusGeometry(0.019, 0.003, 6, 14), edge, -0.04, 0, 0)
      eye.rotation.x = PI / 2
    }
    // Keep the opaque wrist fittings ahead of the skinned suit. The
    // cuff frequently leaves the first-person frustum on entry. Letting
    // that split the suit and blade draws causes a large first wet frame
    // on some drivers. The depth test still hides the far side of the band.
    const fitting = batch(carrier, sea)
    if (fitting) fitting.renderOrder = -1
  }
}
// The safety harness sits above the ballast belt. Its release and line
// eye move with the pelvis, independently of the breaststroke arm cycle.
function lineFitting(body, point) {
  const { sea, kit } = body
  const hip = point === 'waist'
  const mount = hip ? group(body.waist, 0, .057, 0) : group(body.root)
  const tape = sea.mat(kit.strap || 0x274153, .28, .04)
  const black = sea.mat(0x0b1520, .44)
  const steel = sea.mat(0xb9c8d2, 1, .19)
  const height = hip ? .033 : .044
  let keeper
  if (hip) {
    fittedBand(mount, tape, harnessFit, height)
    keeper = seat(mount, harnessFit, PI + .54)
  } else {
    fittedBand(mount, tape, ankleFit, height, 36)
    for (const side of [-1,1]) {
      const y = side * height / 2
      fittedBand(mount, black, ankleFit, height, 36, [
        [y-.002,-.007],[y-.001,.0015],[y+.001,.0015],[y+.002,-.007],
      ])
    }
    keeper = seat(mount, ankleFit, PI + .64)
  }
  cube(keeper, black, 0, 0, 0, .043, height + .005, .012)
  cube(keeper, steel, 0, 0, .007, .026, .016, .006)
  cube(keeper, tape, .019, -.008, .009, .011, .028, .003)
  const ring = mesh(keeper, new T.TorusGeometry(.014, .003, 7, 16), steel, 0, 0, .018)
  ring.rotation.x = PI / 2
  const eye = group(keeper, 0, 0, .032)
  batch(mount, sea)
  return { mount, eye }
}

const upShin = V(0, 1, 0)
const shinAxis = V()
export function fitLanyard(body, point) {
  const fittings = body.lineFittings
  if (point !== body.linePoint) {
    if (body.linePoint) fittings[body.linePoint].mount.visible = false
    body.linePoint = point
    if (!point) return
    const fitting = fittings[point] ??= lineFitting(body, point)
    fitting.mount.visible = true
  }
  if (point === 'waist' && body.suit) {
    // The harness lies above the compressed seat of the weight belt.
    // Take up slack as the foam thins, keeping the line eye on the band.
    // It rides higher on the waist than the belt, so a twist over folded
    // legs stretches the elastic further.
    const scale = 1 + 5 * (body.suit.uniforms.foamOffset.value - .004) + 1.9 * (body.waist.scale.x - 1)
    fittings.waist.mount.scale.set(scale, 1, scale)
  }
  if (point === 'ankle') {
    // Follow the lower leg, not the foot which rotates as the toes point.
    const leg = body.legs[0]
    const mount = fittings.ankle.mount
    shinAxis.subVectors(leg.b, leg.c).normalize()
    mount.quaternion.setFromUnitVectors(upShin, shinAxis)
    mount.position.set(-.009, .068, -.006).applyQuaternion(mount.quaternion).add(leg.c)
    // The neoprene under the cuff thins on descent.
    const foam = body.suit.uniforms.foamOffset.value - .004
    mount.scale.set(1 + 22 * foam, 1, 1 + 17 * foam)
  }
}
function neckWeight({ neck, sea, kit }) {
  const kg = kit.neckKg ?? 2
  if (!kg) return
  const rubber = sea.mat(kit.collar, .47, .11)
  const trim = sea.mat(0x101d27, .35)
  // The ends dip down over the clavicles. Arch each side above the
  // deltoid so the collar stays visible with either arm overhead.
  const radius = .012 + .008 * Math.sqrt(kg / 5)
  const right = [
    [.036,-.037,-.069], [.066,-.022,-.055], [.084,-.008,-.030],
    [.089,-.005,.003], [.087,-.016,.036], [.076,-.040,.069], [.054,-.055,.086],
  ]
  const left = right.map(([x,y,z]) => [-x,y,z]).reverse()
  line(neck, rubber, radius, [...left, [0,-.040,-.069], ...right], 48, 10)
  for (const tip of [left[0], right.at(-1)]) ell(neck, rubber, tip[0], tip[1], tip[2], radius, radius, radius, 12)

  // A continuous padded spine carries the individual weights. Each
  // plate tilts with the local slope from the nape to the shoulder blades.
  const depth = [.074,.086,.096,.103,.108,.112,.113,.113]
  const links = Math.ceil(kg / .75)
  const outline = new T.Shape()
  outline.moveTo(-.033,-.007)
  outline.lineTo(.033,-.007)
  outline.quadraticCurveTo(.044,0,.033,.007)
  outline.lineTo(-.033,.007)
  outline.quadraticCurveTo(-.044,0,-.033,-.007)
  const plate = new T.ExtrudeGeometry(outline, {
    depth: radius * .58, bevelSize: .004, bevelThickness: .004, bevelSegments: 2, curveSegments: 4,
  })
  plate.rotateY(PI)
  for (let i = 0; i < links; i++) {
    const base = group(neck, 0, -.054 - .027*i, -depth[i])
    base.rotation.x = Math.atan((depth[i+1] - (depth[i-1] ?? .061)) / .054)
    base.scale.x = 1 - .065*i
    ell(base, trim, 0, 0, .001, .048, .021, .014, 12)
    mesh(base, plate, rubber, 0, 0, -.008)
  }
  batch(neck, sea)
}
export function accessories(body) {
  const { sea, kit } = body
  body.head = group(body.root)
  headgear(body)
  body.beltAt = V(0, .099, .030)
  body.waist = group(body.root)
  body.neck = group(body.root)
  belt(body)
  instruments(body)
  const mount = body.arms[0].mount
  body.lineFittings = { wrist: { mount, eye: group(mount, -.059, 0, 0) } }
  mount.visible = false
  if (kit.collar) neckWeight(body)
}
export function finBoot(leg, body) {
  const { sea, kit } = body,
    g = (leg.boot = group(leg.end))
  const black = sea.mat(0x101820, 0.63)
  const rib = sea.mat(0x242f36, 0.49)
  const pin = sea.mat(kit.fin || 0x4be7ea, 0.58, 0.18)
  const pocket = ell(g, black, 0, 0.126, 0.036, 0.056, 0.136, 0.039)
  pocket.rotation.x = 0.237
  ell(g, black, 0, 0.004, -0.012, 0.049, 0.068, 0.045)
  line(g, rib, 0.007, [
    [0.044, 0.048, 0.004],
    [0.04, 0.012, -0.023],
    [0, -0.011, -0.022],
    [-0.04, 0.012, -0.023],
    [-0.044, 0.048, 0.004],
  ])
  for (const s of [-1, 1]) {
    line(g, rib, 0.006, [
      [s * 0.039, 0.035, -0.007],
      [s * .052, .128, .019],
      [s * .048, .216, .043],
      [s * .039, .243, .051],
    ])
    line(g, pin, 0.0026, [
      [s * 0.036, 0.023, 0.016],
      [s * 0.051, 0.09, 0.039],
      [s * 0.054, 0.164, 0.049],
      [s * .046, .206, .045],
    ])
  }
  batch(g, sea)
}
