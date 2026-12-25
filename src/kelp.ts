import * as T from 'three'
import { mesh, common, vertex, randGen } from './ocean.ts'
import { smooth } from './engine.ts'
import { coastalDepth } from './bathymetry.ts'
import { rockpool } from './california-benthos.ts'
import { lobsterDen } from './spiny-lobster.ts'
import { seaLion } from './sea-lion.ts'
import { sheephead } from './sheephead.ts'
import { seaState } from './swell.ts'
import { casinoClumps, casinoDepth, casinoMarkers, casinoMarkersMesh, casinoMaterial, casinoRail, casinoSand } from './catalina-bed.ts'

const { PI, sin, cos, pow, hypot } = Math
const tau = 2 * PI

// Half-width of a mature blade along its length. It is rounded where it
// meets the gas bladder, broadest in the first third and drawn out to a
// point. The fragment shader cuts this outline from a slightly larger
// strip, so a handful of triangles still has a smooth silhouette.
const outline = (a: number) => pow(sin(PI * pow(a, .6)), .8) * (1 - .3 * a * a)
const sleeve = (a: number) => a >= 1 ? .1 : outline(a) * 1.13 + .1

// The swell propagates through stipes, floats and blades together. A blade
// repeats the motion of its stipe a moment later, further behind towards
// the tip, while a slower ripple runs out along the tissue.
// The vertex stage shares the water's scattering terms, but not the backdrop
// or the fog functions after them, which discard fragments.
const scattering = common.slice(0, common.indexOf('vec3 waterBackdrop('))
const surge =
  scattering +
  `
  attribute vec2 blade;
  // Seed, exposure, age and width. A seed of zero marks a round stipe or
  // bladder. Its normal holds the axis and the strip turns to the lens.
  attribute vec4 trait;
  #ifdef AVALON
    attribute float rootY;
  #endif
  varying float hue,lateral;
  varying vec4 tissue;
  // Light and haze change over metres, not across a blade. Evaluate them
  // at the vertices and leave the pixels for outline, relief and caustics.
  varying vec4 veil,haze;
  varying vec3 key;
  uniform vec4 trainA,trainB;
` +
  vertex.replace(
    'P=(modelMatrix*p).xyz;',
    `
  hue=blade.y;
  tissue=trait;
  bool rounded=trait.x==0.;
  float a=blade.x;
  float freeEnd=a*a;
  bool floating=hue>2.;
  if(floating){
    hue-=2.;
    freeEnd*=.11;
  }
  if(hue<0.) freeEnd*=.2;
  float lag=floating?0.:.95*a;
  float surge=.73*t+p.z*.22+.32*p.y-lag;
  float drag=.44*sin(surge)+.21*sin(.49*t+.15*p.x-p.y*.31-.6*lag);
  float crossFlow=.24*sin(.55*t+p.y*.38+p.x*.31-.7*lag);
  float phase=6.283*trait.x;
  float bend=sin((1.35+.5*trait.x)*t-5.2*a+phase+p.y*.7);
  #ifdef AVALON
  float height=smoothstep(rootY+.63,rootY+5.4,p.y);
  #else
  float height=smoothstep(-BOTTOM,-BOTTOM+6.,p.y);
  #endif
  p.x+=drag*height;
  p.z+=crossFlow*height;
  // The tip stays at the end of the same length of tissue. It swings
  // across the surge and lifts at either end of the stroke.
  p.xyz+=n*freeEnd*.10*bend;
  p.x+=freeEnd*.15*cos(surge);
  p.y+=freeEnd*(.07*cos(2.*surge+phase)+.03*uv.y*sin(3.1*t+phase-7.*a));
  if(floating){
    // Follow the same long waves as the diver and float. The flexible
    // tips ride on top while the stronger stipe stays just submerged.
    float lift=trainA.w*sin(dot(p.xz,trainA.xy)-t*trainA.z)
              +trainB.w*sin(dot(p.xz,trainB.xy)-t*trainB.z);
    p.y+=smoothstep(-.15,-.027,position.y)*lift;
  }else p.y=min(p.y,-.111+.018*cos(t+position.x));
  if(rounded){
    vec3 across=cross(n,cameraPosition-p.xyz);
    p.xyz+=across*(uv.y*trait.w*.04/max(.0001,length(across)));
  }else n+=a*.42*cos((1.35+.5*trait.x)*t-5.2*a+phase+p.y*.7)*vec3(-n.y,n.x,.3*n.x);
  // Lateral distance in units of the widest half of the blade.
  float reach=max(0.,sin(3.14159*pow(a,.6)));
  lateral=uv.y*(a>.999?.1:1.13*pow(reach,.8)*(1.-.3*a*a)+.1);
  P=(modelMatrix*p).xyz;
  vec3 sight=P-cameraPosition;
  float range=length(sight);
  sight/=max(.0001,range);
  float path=max(0.,range-1.), below=max(0.,-P.y);
  // The water ceiling behind the canopy has no shafts of its own. Adding
  // them to the highest blades alone would frost the tips.
  veil=vec4(scatterLight(sight,path+1.)*mix(.2,1.,smoothstep(.4,4.5,below)),exp(-.047*below));
  haze=vec4(deep(sight)*(1.-.77*dusk),1.-exp(-pow(path*fog*.63,1.55)));
  // The sun after the same column of water has taken most of its red.
  key=vec3(1.72,1.42,.95)*exp(-vec3(.058,.047,.045)*below)*(.24+1.5*sunPatch(P));`,
  )

const frond =
  common +
  `
  varying vec3 P,N;
  varying vec2 vUv;
  varying float hue,lateral;
  varying vec4 tissue,veil,haze;
  varying vec3 key;
  // Value noise with its gradient, so the rugae are lit smoothly instead of
  // in blocks of four pixels. Ridges form where the noise crosses a half.
  vec3 ridge(vec2 p,vec2 scale){
    p*=scale;
    vec2 q=floor(p),f=fract(p),u=f*f*(3.-2.*f),du=6.*f*(1.-f);
    float a=hash(q),b=hash(q+vec2(1,0)),c=hash(q+vec2(0,1)),d=hash(q+1.);
    float h=2.*mix(mix(a,b,u.x),mix(c,d,u.x),u.y)-1.;
    vec2 g=2.*du*vec2(mix(b-a,d-c,u.y),mix(c-a,d-b,u.x))*scale;
    // Round the crest to avoid a hard crease along each ridge.
    float r=sqrt(h*h+.012);
    return vec3(1.-r,-h/r*g);
  }
  void main(){
    vec3 eye=cameraPosition-P;
    float range=length(eye);
    vec3 v=eye/range;
    vec3 n=normalize(N);
    float pixel=max(length(dFdx(P)),length(dFdy(P)));
    float side=abs(vUv.y);
    bool rounded=tissue.x<.001;
    float seed=tissue.x, age=tissue.z;
    float coverage=1., thickness=1., crust=0., relief=0.;
    vec2 slant=vec2(0.);
    vec2 at=vec2(0.);
    if(rounded){
      // A cylinder or a pear lit from its true rounded surface.
      float x=vUv.y, slope=0.;
      if(hue>1.){
        float u=vUv.x;
        float body=.17+.83*pow(max(0.,sin(3.14159*pow(clamp(u,0.,1.),1.55))),.72);
        body=mix(body,.17,smoothstep(.94,1.,u));
        coverage=clamp((body-abs(x))/max(.0001,fwidth(x))+.5,0.,1.);
        slope=.75*(u-.63)*smoothstep(.25,.4,u);
        x/=body;
      }
      x=clamp(x,-1.,1.);
      vec3 s=normalize(cross(n,v));
      n=normalize(s*x+cross(s,n)*sqrt(max(0.,1.-x*x))+n*slope);
    }else{
      float a=vUv.x;
      float body=pow(max(0.,sin(3.14159*pow(a,.6))),.8)*(1.-.3*a*a);
      float wide=tissue.w*.1;
      // Most of the sleeve lies outside the outline. Leave before the noise.
      if(abs(lateral)>body+.03)discard;
      // Physical coordinates along and across the blade, in metres.
      at=vec2(a*wide*9.,lateral*wide/max(.24,body));
      float edgeSide=vUv.y<0.?0.:7.3;
      float fine=1.-smoothstep(.001,.0042,pixel);
      float ragged=noise(vec2(a*13.+seed*51.,edgeSide+seed*9.));
      // Short forward-pointing teeth on a scalloped, ruffled margin.
      float tooth=fract(a*31.+1.7*ragged);
      float margin=body*(1.-(.10+.14*age)*ragged-.075*fine*tooth);
      // The oldest tissue at the end of a blade erodes and splits away.
      float torn=1.04-.46*age*age-.085*age*(1.+sin(lateral*8.+seed*190.)*cos(lateral*3.+seed*70.));
      float gap=min(margin-abs(lateral),(torn-a)*2.6);
      #ifndef LEAN
      if(age>.55 && pixel<.012){
        float hole=noise(vec2(a*17.+seed*23.,lateral*3.7+seed*41.));
        gap=min(gap,(.9-.15*age-hole)*1.2);
      }
      #endif
      coverage=clamp(gap/max(.0001,fwidth(gap))+.5,0.,1.);
      float rim=1.-smoothstep(.0,.2,gap);
      if(fine>0.){
        // Broken rugae follow the length of the blade, meander and meet.
        float warp=noise(at*vec2(13.,38.)+seed*19.);
        vec3 fold=ridge(at+vec2(.05*warp+seed,.021*warp+seed*.7),vec2(15.,84.));
        relief=fold.x*fine;
        slant=fold.yz*fine;
      }
      // The tissue between them puckers. This broader relief is what still
      // breaks up the light on a blade a few metres away.
      #ifndef LEAN
      float broad=1.-smoothstep(.0035,.0115,pixel);
      if(broad>0.){
        vec3 pucker=ridge(at+vec2(seed*3.,seed*5.),vec2(8.5,31.));
        relief+=.55*pucker.x*broad;
        slant+=1.9*pucker.yz*broad;
      }
      #endif
      // Finer ruffles in the margin are shaded, not modelled.
      float curl=a*30.+edgeSide*2.+seed*40.+3.*ragged;
      float frill=smoothstep(.25,1.,side)*(1.-smoothstep(.006,.03,pixel));
      relief+=.5*sin(curl)*frill;
      slant.x+=5.5*cos(curl)*frill/max(.3,wide*9.);
      float midline=1.-smoothstep(.0,.23,abs(lateral));
      thickness=.55+.5*age+.35*midline*(1.-a)+.4*(1.-smoothstep(0.,.16,a))+.55*(relief-.55)-.24*rim;
      // Encrusting bryozoans settle on the older blades as pale lace.
      #ifndef LEAN
      if(age>.5 && pixel<.02)crust=smoothstep(.62,.71,noise(at*vec2(23.,31.)+seed*61.)+.2*(age-.72))*smoothstep(.5,.75,age);
      #endif
    }
    // A blade that brushes the lens dissolves instead of filling the view.
    coverage*=smoothstep(.25,.46,range);
    if(coverage<.04)discard;
    if(!rounded && pixel<.02){
      // Recover the directions along and across this piece of the strip.
      vec3 px=dFdx(P), py=dFdy(P);
      vec2 tx=vec2(dFdx(vUv.x),dFdx(lateral)), ty=vec2(dFdy(vUv.x),dFdy(lateral));
      float flip=tx.x*ty.y-ty.x*tx.y;
      vec3 along=(px*ty.y-py*tx.y)*sign(flip), across=(py*tx.x-px*ty.x)*sign(flip);
      along/=max(1e-7,length(along));
      across/=max(1e-7,length(across));
      n=normalize(n-.0062*(slant.x*along+slant.y*across));
    }
    if(dot(n,v)<0.)n=-n;
    vec3 sun=normalize(vec3(-.47,1.,-.26));
    float surface=veil.w;
    // Two crossing layers of the caustic field are enough on thin tissue.
    vec2 net=(P.xz+P.y*vec2(.37,.23))*.46;
    vec2 first=texture2D(lightField,net+vec2(t*.033,t*.017)).rg;
    float dapple=first.r*.95+texture2D(lightField,net*1.4-vec2(t*.019,t*.028)+first*.034).g*.65;
    // Skylight from above, the dim blue return from below.
    vec3 above=mix(vec3(.93,.93,.72),tint,.24)*surface;
    vec3 under=(abyss*.7+tint*.11+vec3(.055,.045,.02))*surface;
    vec3 sunlight=key*(.36+.7*dapple);
    vec3 young=vec3(.56,.43,.125), old=vec3(.37,.235,.08);
    vec3 leaf=mix(old,young,clamp(hue+.25-.5*age,0.,1.))*(.86+.2*relief);
    vec3 pigment=exp(-thickness*mix(vec3(.42,1.02,3.1),vec3(.30,.60,2.6),clamp(hue,0.,1.)));
    if(hue<0.){
      leaf=mix(vec3(.23,.27,.09),vec3(.30,.16,.10),step(.62,seed))*(.8+.35*relief);
      pigment*=vec3(.62,.8,.8);
    }
    if(rounded){
      // Gas-filled bladders glow like amber. A stipe is almost opaque.
      bool bladder=hue>1.;
      leaf=bladder?vec3(.60,.40,.11):vec3(.44,.30,.10);
      pigment=bladder?vec3(.80,.47,.08):vec3(.22,.13,.025);
    }
    leaf=mix(leaf,vec3(.63,.60,.49),crust*.8);
    pigment*=1.-.72*crust;
    float open=tissue.y;
    float towards=max(0.,dot(-v,sun));
    float glow=towards*towards;
    vec3 col=leaf*(mix(under,above,.5+.5*n.y)*open*open*.74+sunlight*max(0.,dot(n,sun))*open*.92);
    col+=pigment*(mix(above,under,.5+.5*n.y)*.8*open
      +sunlight*(.16+max(0.,dot(-n,sun)))*(.62+1.7*glow*glow)*mix(open,1.,.4));
    float shine=max(dot(reflect(-v,n),sun),0.);
    shine*=shine;shine*=shine;shine*=shine;shine*=shine;
    col+=vec3(.55,.76,.70)*shine*.13*surface*open;
    // Compress the brightest tissue in the shallows like a camera would.
    col=1.42*col/(1.+.66*col);
    // A distant pixel spans lit tissue and the shaded gaps behind it.
    col*=1.-.24*smoothstep(3.5,11.,range)*(1.-dusk);
    col*=1.-.64*dusk;
    if(P.y>-.145 && cameraPosition.y>0.){
      // Wet tissue on the surface reflects the sky like the water does.
      vec3 exposed=leaf*(.52+.5*max(0.,n.y))*(1.-.7*dusk)+vec3(.32,.38,.47)*shine*(1.-dusk);
      gl_FragColor=vec4(exposed,coverage);
      return;
    }
    vec3 lit=leaf+.22*pigment;
    if(dusk>.42)col+=lamp(P)*lit*(.24+1.05*abs(dot(n,v)))*open;
    if(torchSource.w>0.)col+=torchIrradiance(P)*lit*1.5;
    // Red is filtered out on the way to the lens before contrast fades.
    // Distant plants turn to olive, then to silhouettes in the haze.
    float path=max(0.,range-1.);
    float blue=exp(-.027*path), green=blue*blue;
    col*=mix(vec3(.34,.50,.44),vec3(1.),vec3(green*green,green,blue));
    gl_FragColor=vec4(mix(col,haze.rgb,haze.w)+veil.rgb,coverage);
  }`

// Measure each transformed boulder once before visibility culling changes
// the draw list. The camera needs clearance over both the lens and the
// sight line. Keep these bounds out of the simulated bathymetry.
function cameraRail(rocks) {
  const vertices = rocks.geometry.attributes.position
  const matrix = new T.Matrix4(), p = new T.Vector3()
  const caps = []
  let ceiling = -Infinity
  for (let i = 0; i < rocks.count; i++) {
    rocks.getMatrixAt(i, matrix)
    const { x, z } = p.setFromMatrixPosition(matrix)
    let top = -Infinity, radius2 = 0
    for (let k = 0; k < vertices.count; k++) {
      p.fromBufferAttribute(vertices, k).applyMatrix4(matrix)
      top = Math.max(top, p.y)
      radius2 = Math.max(radius2, (p.x - x) ** 2 + (p.z - z) ** 2)
    }
    caps.push({ x, z, top: top + .24, radius: Math.sqrt(radius2) })
    ceiling = Math.max(ceiling, top + .24)
  }
  return (eye, aim) => {
    const y = eye.y, low = Math.min(y, aim.y)
    if (low > ceiling) return
    const dx = eye.x - aim.x, dz = eye.z - aim.z
    const span = Math.max(.01, hypot(dx, dz))
    for (const { x, z, top, radius } of caps) {
      if (top <= low) continue
      const u = x - aim.x, v = z - aim.z
      const along = (dx * u + dz * v) / span
      const t = Math.max(0, Math.min(1, along / span))
      const miss = hypot(u - t * dx, v - t * dz) - radius
      if (miss >= 1) continue
      // Raise the lens gradually over the last metre of approach.
      const edge = along + (top > aim.y ? -radius : radius)
      const fraction = Math.max(.15, Math.min(1, edge / span))
      const required = aim.y + (top - aim.y) / fraction
      eye.y = Math.max(eye.y, y + (required - y) * smooth(1 - miss))
    }
  }
}

// Broken ledges slope down toward the blue. Keep the plate clear and place
// each rock on the same terrain sampled by the ground vertices.
function reef(world, rng, bottom, clumps?:number[][]) {
  const { scene, sea, low, dive } = world
  const mat = sea.reefMaterial()
  const cove = dive.site.id === 30
  const park = dive.site.id === 39
  const swimming = world.zone === 4
  const markers = park ? casinoMarkers(dive.target) : null
  if (cove || park) {
    // A continuous upward-facing height field and closed rock meshes.
    // Their reverse faces are behind the surface of the stone.
    mat.side = T.FrontSide
    mat.defines.COVE_FLOOR = 1
    if (park) casinoMaterial(mat,swimming)
    // All of this patch lies well below the surface. It never needs
    // to refract a view of the land or sample the reflection atlas.
    sea.rimMaterials?.delete(mat)
  }
  function height(x, z) {
    if (park) return -casinoDepth(dive.target,x,z)
    const r = hypot(x, z)
    const bank = smooth((r - 2.5) / 4)
    return (
      (cove ? -coastalDepth(30, dive.target, x, z) : -bottom) +
      0.26 +
      0.18 * sin(x * 1.75 + z) +
      0.07 * cos(3.7 * z - x) +
      bank * (0.91 + 0.87 * cos(z * 0.92 + x * 0.51) + 0.42 * sin(x * 1.83 + z * 2.2)) -
      (cove ? 0 : 5 * smooth((r - 9) / 8))
    )
  }
  const count = swimming ? (low ? 88 : 136) : park ? (low ? 70 : 108) : low ? 76 : 132
  const ground = new T.PlaneGeometry(40, 40, count, count)
  ground.rotateX(-PI / 2)
  const p = ground.attributes.position
  if(swimming) {
    // A 24 m swim radius plus the trailing camera and underwater haze.
    // Preserve local resolution and spend the last eight metres of the
    // grid on the distant continuation of the reef.
    const apron=(u:number)=>u+Math.sign(u)*.45*Math.max(0,Math.abs(u)-12)**2
    for(let j=0;j<p.count;j++)p.setXYZ(j,apron(p.getX(j)),0,apron(p.getZ(j)))
  }
  for (let j = 0; j < p.count; j++) p.setY(j, height(p.getX(j), p.getZ(j)))
  // Bake contact under each boulder into the unused terrain UV channel.
  // Only visit the handful of vertices inside each stone's footprint.
  const shade = ground.attributes.uv
  if (cove || park) for (let j = 0; j < p.count; j++) {
    shade.setX(j, 1)
    if (park) {
      const x=p.getX(j), z=p.getZ(j)
      shade.setY(j,casinoSand(dive.target,x,z,-p.getY(j)))
      const under=hypot(x-markers.bronze.x,z-markers.bronze.z)
      const below=hypot((x-markers.boat.x)*.86,(z-markers.boat.z)*.36)
      shade.setX(j,.41+.59*smooth((Math.min(under,below)-.81)/.95))
    }
  }
  ground.computeVertexNormals()
  const bed=mesh(scene, ground, mat, 0, 0, 0)
  bed.userData.sceneryMargin = .02
  if(swimming)world.bed=bed
  const geo = new T.IcosahedronGeometry(1, low ? 1 : 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const ripple = 1 + 0.17 * sin(x * 6 + y * 4) * cos(z * 5 + x * 3) + 0.065 * cos(y * 15 - x * 4)
    pos.setXYZ(i, x * ripple, y * ripple, z * ripple)
  }
  geo.computeVertexNormals()
  if (cove || park) {
    // This material reads UV.x as exposure on both meshes. Bake it
    // before instancing to avoid a dark longitude seam on each stone.
    const { uv, normal } = geo.attributes
    for (let j = 0; j < uv.count; j++){
      uv.setX(j, .65 + .52 * smooth((normal.getY(j) + .25) / .98))
      if(park)uv.setY(j,-1)
    }
  }
  const rocks = new T.InstancedMesh(geo, mat, low ? 80 : 190)
  const pivot = new T.Object3D()
  for (let i = 0; i < rocks.count; i++) {
    const az = rng() * tau
    const r = 1.45 + 10 * rng()
    let x = r * cos(az),
      z = r * sin(az)
    let size = (0.17 + 1.35 * pow(rng(), 2)) * (0.33 + 0.67 * smooth((r - 1.4) / 3))
    if (park) {
      const shelf = 1-casinoSand(dive.target,x,z,-height(x,z))
      const marker = Math.min(hypot(x-markers.bronze.x,z-markers.bronze.z),
        hypot(x-markers.boat.x,(z-markers.boat.z)*.45))
      size *= .11+1.02*shelf*smooth((marker-1.48)/1.08)
      // On the outer sand flat a small exposed rock provides the hard
      // substrate to which the haptera can attach below each stipe.
      if(i<clumps.length){
        x=clumps[i][0]
        z=clumps[i][1]
        size=.39+.16*sin(2.3*i)
      }
    }
    pivot.position.set(x, height(x, z) - 0.06, z)
    pivot.scale.set(size, 0.34 * size + 0.35 * rng() * size, size * (0.65 + 0.57 * rng()))
    pivot.rotation.set(rng() * 0.38, az + 0.6 * rng(), 0.43 * (rng() - 0.5))
    pivot.updateMatrix()
    rocks.setMatrixAt(i, pivot.matrix)
    if (cove || park) {
      const step = 40 / count
      const reach = 1.7 * size + step
      const left = Math.max(0, Math.ceil((x + 20 - reach) / step))
      const top = Math.max(0, Math.ceil((z + 20 - reach) / step))
      for (let row = top; row <= Math.min(count, (z + 20 + reach) / step); row++)
        for (let col = left; col <= Math.min(count, (x + 20 + reach) / step); col++) {
          const k = row * (count + 1) + col
          const d = hypot(x - p.getX(k), z - p.getZ(k))
          const contact = smooth((d - .42 * size) / (reach - .42 * size))
          shade.setX(k, Math.max(.32, shade.getX(k) * (.47 + .53 * contact)))
        }
    }
  }
  scene.add(rocks)
  // Keep the den on rock. The 20 m park station is a deeper sand flat.
  if (cove || (park && dive.target <= 15)) {
    const x = park ? 3.38 : -2.46, z = park ? -.86 : .72
    lobsterDen(world,mat.uniforms.stone,x,height(x,z)+.089,z,park ? -1.12 : 1.86)
    rockpool(world,mat.uniforms.stone,height)
  }
  if (cove) world.clearReef = world.clearRocks = cameraRail(rocks)
  if (park) {
    casinoMarkersMesh(world, mat)
    if (!swimming) {
      world.clearRocks = cameraRail(rocks)
      world.clearReef = casinoRail(world,world.clearRocks)
    }
  }
  rocks.userData.sceneryMargin = .02
  return height
}

export function kelp(w, rng) {
  const { sea, scene, low } = w
  const bottom = w.dive.site.max + 3
  const cove = w.dive.site.id === 30
  const park = w.dive.site.id === 39
  const clumps = park ? casinoClumps(w.dive.target,low) : null
  const ground = reef(w, rng, bottom, clumps)
  if (park) {
    w.shoreFloor = (x, z) => -ground(x, z)
    if (sea.u.canopyVisibility) sea.u.canopyVisibility.value = .2
  }
  if (cove) {
    w.shoreFloor = (x, z) => -ground(x, z)
    const lion = seaLion(w), fish = sheephead(w)
    w.animalPass = (t, depth) => {
      lion(t, depth)
      fish(t, depth)
    }
  }
  const positions: number[] = [],
    normals: number[] = [],
    traits: number[] = [],
    uv: number[] = [],
    blade: number[] = [],
    indices: number[] = []
  const roots: number[] = []
  let rootY = 0
  function vertexAt(p: number[], n: number[], a: number, side: number, free: number, hue: number, trait: number[]) {
    positions.push(p[0], p[1], p[2])
    normals.push(n[0], n[1], n[2], 0)
    traits.push(trait[0], trait[1], trait[2], trait[3])
    uv.push(a, side)
    blade.push(free, hue)
    if (park) roots.push(rootY)
  }
  function ladder(steps: number, columns = 2) {
    const i = positions.length / 3 - columns * (steps + 1)
    for (let j = 0; j < steps; j++) for (let k = 0; k < columns - 1; k++) {
      const a = i + j * columns + k, b = a + columns
      indices.push(a, a + 1, b + 1, a, b + 1, b)
    }
  }
  // Both sides of a stipe or a bladder start on its centreline. The vertex
  // shader opens the strip towards the lens and shades it as a solid.
  function round(steps: number, hue: number, light: number, radius: (a: number) => number, path: (a: number) => number[]) {
    for (let j = 0; j <= steps; j++) {
      const a = j / steps
      const p = path(a), q = path(Math.min(1, a + .01)), o = path(Math.max(0, a - .01))
      const span = hypot(q[0] - o[0], q[1] - o[1], q[2] - o[2]) || 1
      const axis = [(q[0] - o[0]) / span, (q[1] - o[1]) / span, (q[2] - o[2]) / span]
      const trait = [0, light, 0, radius(a) / .04]
      vertexAt(p, axis, a, -1, 0, hue, trait)
      vertexAt(p, axis, a, 1, 0, hue, trait)
    }
    ladder(steps)
  }
  interface Leaf {
    base: number[], length: number, width: number, hue: number, seed: number, age: number
    light: number, steps: number, gutter?: boolean, azimuth: number, turn: number, pitch: number, fall: number
    roll: number, twist: number, wave: number
  }
  // Walk along the midrib in short straight lengths. The blade can hang,
  // stream or fold without stretching. Splay the normals of each margin so
  // one quad across still shades like a shallow gutter.
  function sheet(leaf: Leaf, limit = -.03) {
    const { base, length, width, hue, seed, age, light, steps, gutter, azimuth, turn, pitch, fall, roll, twist, wave } = leaf
    const [x, y, z] = base
    let cx = x, cy = y, cz = z, last = 0
    const start = positions.length
    for (let j = 0; j <= steps; j++) {
      const a = pow(j / steps, 1.3)
      const direction = (u: number) => {
        const p = pitch - fall * pow(u, .72) + wave * sin(6.4 * u + seed * 19)
        const h = azimuth + turn * u + .5 * wave * sin(5 * u + seed * 37)
        return [cos(p) * cos(h), sin(p), cos(p) * sin(h), h, p]
      }
      const [mx, my, mz] = direction((a + last) / 2)
      const step = (a - last) * length
      cx += mx * step
      cy += my * step
      cz += mz * step
      last = a
      const [tx, ty, tz, h] = direction(a)
      const sx = -sin(h), sz = cos(h)
      const nx = ty * sz, ny = tz * sx - tx * sz, nz = -ty * sx
      const r = roll + twist * a + (gutter ? .34 : .14) * sin(7 * a + seed * 29)
      const c = cos(r), q = sin(r)
      const wx = sx * c + nx * q, wy = ny * q, wz = sz * c + nz * q
      const fx = nx * c - sx * q, fy = ny * c, fz = nz * c - sz * q
      const half = width * sleeve(a)
      const bowl = gutter ? width * (.34 + .3 * sin(4 * a + seed * 13)) * smooth(a * 5) : 0
      for (const k of gutter ? [-1, 0, 1] : [-1, 1]) {
        // The midrib of a blade beside the camera sits below its margins,
        // so a fold shows a curved edge. Opposite margins ripple apart.
        const lift = k ? width * (gutter ? .5 : .26) * smooth(a * 3) * sin(10.5 * a + seed * 43 + k * 1.3) : -bowl
        const d = k * half
        vertexAt([cx + wx * d + fx * lift, Math.min(limit, cy + wy * d + fy * lift), cz + wz * d + fz * lift],
          [fx * .86 + wx * k * .5, fy * .86 + wy * k * .5, fz * .86 + wz * k * .5],
          a, k, a, hue, [seed, light * (.66 + .34 * smooth(a * 2.6)), age, width / .1])
      }
    }
    // Leave the swimmers' channel and the view down the line unobstructed.
    for (let i = start; i < positions.length; i += 3) {
      const px = positions[i], pz = positions[i + 2]
      if (park ? px > -3.68 : hypot(px, pz + .49) < 2.66) {
        const n = start / 3
        positions.length = start
        normals.length = traits.length = n * 4
        uv.length = blade.length = n * 2
        if (park) roots.length = n
        return false
      }
    }
    ladder(steps, gutter ? 3 : 2)
    return true
  }

  // Fronds from one holdfast rise together in a loose, twisting bundle.
  // Their combined blades form the dense columns seen across the forest.
  const random = randGen(8975 + w.dive.site.id)
  const holdfasts: { x: number, z: number, plant: number, member: number }[] = []
  if (park) clumps.forEach(([x, z], j) => holdfasts.push({ x, z, plant: Math.floor(j / 3), member: j % 3 }))
  else {
    // Frame the line from both the shore and the seaward side. The front
    // row marks the edge of the clearing, with open lanes between plants
    // into the darker forest behind. Low detail keeps the first eight.
    const stand = [
      [-4.35, .9], [-4.65, 4.2], [-6.9, -1.1], [-4.4, -3.6], [-7.3, 2.7], [-4.6, 7.3],
      [-7.1, -5.5], [-6.7, 5.9], [-5, -7.4], [-8.9, .8], [-8.4, 8.5],
    ]
    const place = randGen(4882)
    for (let j = 0; j < (low ? 24 : 33); j++) {
      const plant = Math.floor(j / 3), member = j % 3
      if (!member) {
        const [x, z] = stand[plant]
        holdfasts.push({ x, z, plant, member })
      } else {
        const root = holdfasts[3 * plant]
        const a = 2.1 * member + 5 * place()
        holdfasts.push({ x: root.x + .13 * cos(a), z: root.z + .13 * sin(a), plant, member })
      }
    }
  }
  interface Frond {
    stem: (a: number) => number[], height: number, near: boolean, surface: boolean
    flow: number, root: number, main: boolean, tone: number
  }
  const fronds: Frond[] = []
  for (const { x, z, plant, member } of holdfasts) {
    const root = ground(x, z) - .41
    const own = randGen(311 + 97 * plant)
    const phase = own() * tau
    const flow = 2.5 + 1.1 * (own() - .5)
    const lean = park ? -.5 + .75 * own() : -1.1 + 1.2 * own()
    const along = 1.5 * (own() - .5)
    const bow = .5 + .75 * own()
    const tone = own()
    const near = hypot(x, z) < 6.4
    // Two of the young fronds fork from the base of the first stipe.
    for (let k = 0; k < (member === 0 && !low ? 2 : 1); k++) {
      const surface = member === 0 && !k
      const vary = random()
      const height = surface ? -root - .15 : -root * (member === 1 ? .76 + .2 * vary : k ? .5 + .3 * vary : .32 + .44 * vary)
      const spread = member * 2.1 + k * 1.2 + phase
      const full = -root
      const stem = (a: number) => {
        const h = height * a, u = h / full
        const loose = smooth(h / 1.6) * (.06 + .2 * u)
        const angle = spread + h * .33
        return [
          x + lean * u - .42 * bow * sin(PI * u) + (.24 * (sin(h * .62 + phase) - sin(phase)) + .07 * sin(h * 1.9 + spread * 3)) * smooth(h) + loose * cos(angle),
          root + h,
          z + along * u + bow * sin(PI * u) * .8 + (.29 * (cos(h * .53 + phase) - cos(phase)) + .08 * sin(h * 1.6 + spread * 5)) * smooth(h) + loose * sin(angle),
        ]
      }
      fronds.push({ stem, height, near, surface, flow, root, main: !k, tone })
    }
  }
  for (const { stem, height, root, main } of fronds) {
    rootY = root
    round(Math.ceil(height * 2.2), main ? .56 : .54, .74, a => .0074 - .003 * a, stem)
  }
  // Giant kelp turns along the surface once it reaches daylight. Values
  // over 2 in the hue channel identify floating blades.
  for (const { stem, surface, root, tone } of fronds) if (surface) {
    rootY = root
    const [startX, , startZ] = stem(1)
    const length = 2.1 + random() * 1.7
    const azimuth = 2.36 + .94 * random()
    const dx = cos(azimuth), dz = sin(azimuth)
    const tip = (a: number) => {
      const curve = .24 * sin(6.1 * a) + .17 * a * sin(4 * a + tone * tau)
      return [startX + length * a * dx + curve * dz, -.15 + .139 * smooth(a * 5), startZ + length * a * dz - curve * dx]
    }
    round(low ? 9 : 14, 2.42, .95, a => .006 - .003 * a, tip)
    const count = Math.round(length * (low ? 5.4 : 8))
    for (let i = 0; i < count; i++) {
      const u = .06 + .94 * i / count
      const [X, Y, Z] = tip(u)
      const side = i % 2 ? 1 : -1
      const heading = azimuth + side * (.5 + .75 * random())
      const bx = cos(heading) * .055, bz = sin(heading) * .055
      round(1, 3.12, 1, () => .0165 - .005 * u, a => [X + bx * a, Y, Z + bz * a])
      const long = (.52 + .42 * random()) * (1 - .5 * u)
      sheet({
        base: [X + bx, Y, Z + bz], length: long, width: long * (.09 + .035 * random()), hue: 2.3 + .55 * random(),
        seed: .02 + .97 * random(), age: .1 + .5 * random() * (1 - u), light: 1, steps: low ? 4 : 5,
        azimuth: heading, turn: -side * .5, pitch: .02, fall: .05, roll: .1 * (random() - .5), twist: .25 * (random() - .5), wave: .05,
      }, .012)
    }
  }
  {
    // Southern sea palms and low red algae on the irregular reef,
    // separate from the tall canopy.
    const place = randGen(1207)
    for (let j = 0; j < (low ? 30 : 62); j++) {
      const az = place() * tau, r = 2.1 + 7.4 * place()
      const x = r * cos(az), z = r * sin(az)
      const y = ground(x, z) - .037
      const kind = place(), tall = .1 + .24 * place(), heading = place() * tau
      if (park && (Math.abs(x) < 2.51 || y < -19.5)) continue
      rootY = y
      round(1, -.14, .6, () => .008, a => [x + .05 * a * cos(heading), y + tall * a, z + .05 * a * sin(heading)])
      const crown = [x + .05 * cos(heading), y + tall, z + .05 * sin(heading)]
      const count = low ? 5 : 6
      for (let i = 0; i < count; i++) {
        const long = .2 + .26 * place()
        sheetLow(crown, long, heading + i * tau / count + .5 * place(), kind, place())
      }
    }
  }
  function sheetLow(base: number[], length: number, azimuth: number, kind: number, seed: number) {
    const start = positions.length / 3
    const steps = 3
    // The sea palms have no gas bladders. Keep them below the sight lines
    // and out of the clearance test for the tall fronds.
    for (let j = 0; j <= steps; j++) {
      const a = j / steps
      const pitch = .9 - 1.9 * a * (.7 + .5 * seed)
      const out = length * a * (.62 + .2 * a), up = length * (.52 * a - .62 * a * a * (.6 + .6 * seed))
      const half = length * .13 * sleeve(a)
      const cx = base[0] + out * cos(azimuth), cz = base[2] + out * sin(azimuth)
      for (const k of [-1, 1])
        vertexAt([cx - k * half * sin(azimuth), base[1] + up + .3 * half * k * sin(5 * a + seed * 9), cz + k * half * cos(azimuth)],
          [-sin(pitch) * cos(azimuth) * .85 - k * .5 * sin(azimuth), cos(pitch) * .85, -sin(pitch) * sin(azimuth) * .85 + k * .5 * cos(azimuth)],
          a, k, a, -.14, [kind * .97 + .02, .5 + .4 * a, .25 + .3 * seed, length * 1.3])
    }
    if (start < positions.length / 3) ladder(steps)
  }

  // Fit the blades to the same vertex budget at every station. Deeper
  // plants lengthen the gaps between their blades rather than adding more.
  const ceiling = low ? (park ? (w.dive.target < 20 ? 15400 : 21000) : 25800) : park && w.dive.target < 20 ? 38500 : 61500
  const nodes = (spacing: number) => {
    const list: { frond: Frond, h: number }[] = []
    for (const frond of fronds) {
      const next = randGen(Math.floor(1e4 * frond.height) + 7)
      const { height } = frond
      for (let h = .5 + .5 * next(); h < height - .04;) {
        const rest = height - h
        const lower = 1 - smooth((h / height - .1) / .38)
        const missing = sin(h * 1.9 + frond.tone * 21) + .5 * sin(h * 4.3 + frond.flow * 9)
        if (next() > lower * .42 + .3 * smooth((missing - .7) / .7) || rest < 1.2) list.push({ frond, h })
        // New blades split from the growing tip and separate with age.
        h += spacing * (.72 + .56 * next()) * (.36 + .64 * smooth(rest / 1.4))
      }
    }
    return list
  }
  const cost = (list: { frond: Frond }[]) =>
    list.reduce((sum, { frond }) => sum + (frond.near && !low ? 31 : low ? 16 : 18), positions.length / 3)
  let spacing = .15, list = nodes(spacing)
  while (cost(list) > ceiling) list = nodes(spacing *= 1.05)
  let previous: Frond | undefined, count = 0
  for (const { frond, h } of list) {
    if (frond !== previous) count = 0
    previous = frond
    const { stem, height, near, flow, root, tone } = frond
    rootY = root
    const u = h / height, rest = height - h
    const [X, Y, Z] = stem(u)
    // Blades arise alternately and trail to the same side of the stipe.
    // The direction of the trail turns slowly with height.
    const side = count++ % 2 ? 1 : -1
    const stream = flow + .75 * sin(Y * .42 + tone * tau) + .3 * sin(Y * 1.3)
    const stray = random()
    const heading = stream + side * (stray > .74 ? 1.2 + 1.5 * random() : .2 + 1.05 * random())
    const young = 1 - smooth(rest / 1.7)
    const size = (1 - .52 * young) * (.66 + .5 * random())
    const up = .055 * (.75 + .25 * size)
    const bx = cos(heading) * .034, bz = sin(heading) * .034
    const tilt = random()
    const long = (park ? 1.04 : .96) * size
    const lifted = random() < .27 + .5 * young
    const shade = .62 + .38 * smooth(random() * .7 + .55 * u)
    const start = positions.length / 3, faces = indices.length
    round(1, 1.12, shade, () => .0125 + .0065 * size, a => [X + bx * a, Math.min(-.04, Y + up * a), Z + bz * a])
    const kept = sheet({
      base: [X + bx, Math.min(-.04, Y + up), Z + bz], length: long, width: Math.min(.11, long * (.074 + .034 * random())),
      hue: Math.min(.98, .12 + .5 * u + .2 * tone + .25 * random()),
      seed: .02 + .97 * random(), age: Math.max(.02, Math.min(1, (.95 - .75 * u) * (.6 + .75 * random()) * (1 - young))),
      light: shade, steps: near && !low ? 8 : low ? 5 : 6, gutter: near && !low,
      azimuth: heading, turn: -side * (.2 + .7 * random()),
      pitch: .35 + .6 * tilt, fall: lifted ? .1 + .5 * random() : 1.3 + (near ? 1.15 : .85) * random(),
      roll: side * (.25 + .8 * random()), twist: 1.7 * (random() - .5), wave: (near ? .1 : .06) + (near ? .2 : .1) * random(),
    })
    if (!kept) {
      positions.length = 3 * start
      normals.length = traits.length = 4 * start
      uv.length = blade.length = 2 * start
      if (park) roots.length = start
      indices.length = faces
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.Int8BufferAttribute(normals.map(n => Math.round(127 * Math.max(-1, Math.min(1, n)))), 4, true))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('blade', new T.Float32BufferAttribute(blade, 2))
  geo.setAttribute('trait', new T.Uint8BufferAttribute(traits.map(n => Math.round(255 * Math.max(0, Math.min(1, n)))), 4, true))
  if (park) geo.setAttribute('rootY', new T.Float32BufferAttribute(roots, 1))
  geo.setIndex(indices)
  const { trains, strength } = seaState(w.dive.site)
  const train = ([x, z, rate, lift]) => ({ value: new T.Vector4(x, z, rate, lift * strength) })
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    // Antialias the outlines cut by the shader with the existing samples.
    alphaToCoverage: true,
    uniforms: { ...sea.u, trainA: train(trains[0]), trainB: train(trains[1]) },
    defines: { BOTTOM: bottom.toFixed(1), ...(park ? { AVALON: 1 } : {}), ...(low ? { LEAN: 1 } : {}), ...(w.zone===4 ? {SWIMMING:1} : {}) },
    vertexShader: surge,
    fragmentShader: frond,
  })
  const plants = mesh(scene, geo, material, 0, 0, 0)
  plants.name = 'Giant kelp'
  plants.userData.sceneryMargin = 1.1 // Include both surge and blade bend.
}
