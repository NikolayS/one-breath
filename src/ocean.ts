import { layup, tarasPrint } from './monofin.ts'
import { optics, rockLight } from './seascape.ts'
import { archRimDepth, cliffRimDepth, dahabFade, lipCover, reefCrust } from './reef-light.ts'
import { sceneImage } from './scene-image.ts'
import { clarity, cloudLoss, daylight, daylightLeft, dimming, openings, particles, roofed, shade, tuned, waterColumn } from './layers.ts'
import { seaState } from './swell.ts'
import { forestShade, forestVeil, forestWater } from './forest-light.ts'
import { diveLight, diveLightMix } from './dive-lights.ts'
import { shelfEvening } from './shelf-light.ts'
import * as T from 'three'
import { clamp, mix, smooth } from './engine.ts'
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const vec = (hex) => new T.Color(hex).convertLinearToSRGB()
// La Jolla Shores. The sunlit sand shelf cools into the canyon, with
// suspended sediment still visible in the green ambient light.
const inshore = vec(0x28563c), sunlit = vec(0x98c78d)
const canyon = vec(0x0e453c), filtered = vec(0x65aba0)
export function add(parent, object, x = 0, y = 0, z = 0) {
  parent.add(object)
  object.position.set(x, y, z)
  return object
}
export const group = (parent, ...p) => add(parent, new T.Group(), ...p)
export const mesh = (parent, geo, mat, ...p) => add(parent, new T.Mesh(geo, mat), ...p)
export function ell(parent, mat, x, y, z, a, b, c, steps = 18) {
  const m = mesh(parent, new T.SphereGeometry(1, steps, Math.max(8, (steps * 0.75) | 0)), mat, x, y, z)
  m.scale.set(a, b, c)
  return m
}
export function cube(parent, mat, x, y, z, a, b, c) {
  return mesh(parent, new T.BoxGeometry(a, b, c), mat, x, y, z)
}
export const cyl = (parent, mat, x, y, z, r, h, r2 = r, n = 24) =>
  mesh(parent, new T.CylinderGeometry(r, r2, h, n), mat, x, y, z)
export function line(parent, mat, r, points, segments = 16, sides = 6) {
  return mesh(
    parent,
    new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => V(...p))), segments, r, sides, false),
    mat,
  )
}
export function connect(obj, a, b, stretch = true) {
  const delta = V().subVectors(b, a)
  obj.position.copy(a).lerp(b, 0.5)
  if (stretch) obj.scale.y = delta.length()
  obj.quaternion.setFromUnitVectors(V(0, 1, 0), delta.normalize())
  return obj
}
export function randGen(seed = 2983) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const valueNoise = `
float hash(vec2 p){
 vec3 p3=fract(vec3(p.xyx)*.1031);
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(q),hash(q+vec2(1,0)),f.x),mix(hash(q+vec2(0,1)),hash(q+1.),f.x),f.y);
}
`
// Shared by solid surfaces and the drifting specks in the water.
export const torchLight = `
uniform vec4 torchSource, torchAxis;
float torchIrradiance(vec3 point){
 if(torchSource.w<=0.)return 0.;
 vec3 d=point-torchSource.xyz;
 float axial=dot(d,torchAxis.xyz);
 if(axial<=0. || axial>6.)return 0.;
 // A slanted beam hits a horizontal plate. Cut the light below its face
 // instead of clipping the far half of the disc along the beam axis.
 float height=d.y-torchAxis.y*torchAxis.w;
 float shadow=(1.-smoothstep(5.7,6.,torchAxis.w))*(1.-smoothstep(-.06,.0,height));
 float radius=length(d-axial*torchAxis.xyz);
 float cone=radius/(.026+axial);
 float spot=1.-smoothstep(.048,.192,cone);
 float spill=1.-smoothstep(.10,.49,cone);
 // Soft return from the white plate lights the undersides of nearby fingers.
 float bounce=.27*(1.-smoothstep(.11,.56,torchAxis.w))*(1.-smoothstep(.04,.26,radius));
 return torchSource.w*(.68*spot+.32*spill+bounce)*(1.-shadow)*(1.-smoothstep(3.,6.,axial))/(1.+.21*axial*axial);
}`
// The eye opens up in black water. Stone shows in a torch well
// beyond the short cone that serves for hands and plates.
const farTorch = `
vec3 farTorch(vec3 n,vec3 p,float reach){
 if(torchSource.w<=0.)return vec3(0.);
 vec3 d=p-torchSource.xyz;
 float r=length(d), ahead=dot(d,torchAxis.xyz)/max(.02,r);
 float cone=.62*smoothstep(.90,.99,ahead)+.38*smoothstep(.70,.96,ahead);
 return torchSource.w*cone*(.30+.70*abs(dot(n,d))/max(.02,r))*(1.-smoothstep(.65*reach,reach,r))/(1.+7.*r*r/(reach*reach))*vec3(2.5,2.05,1.62);
}
// In the open sea at night. Hands and the plate keep the short cone above.
// The green water over a shelf swallows more of it, and the eye opens further.
vec3 nightTorch(vec3 p,vec3 n){
 vec3 light=(2.+1.6*sandyShelf)*smoothstep(.7,1.6,distance(p,torchSource.xyz))*farTorch(n/max(1e-9,length(n)),p,12.);
 return light/(1.+.3*light.r);
}
`
// What a hydrogen sulfide cloud leaves of the daylight. It takes the blue
// first, so the last glow is brown. Same curve as daylightLeft in layers.ts.
export const cloudLight = `
// Depth of the top, thickness, loss through the layer, and 1 if there is one.
uniform vec4 shroud;
// Integral of smoothstep(0,w,x).
float gathered(float x,float w){
 x=max(0.,x);
 float y=min(x,w), q=y/w;
 return x-y+y*q*q*(1.-.5*q);
}
float cloudGreen(float below){
 float q=(gathered(below+.2,1.3)-gathered(below-shroud.y+.3,1.))/(shroud.y-.25);
 return exp(-shroud.z*q*q*1.5/(q+.5)-.05*max(0.,below-shroud.y));
}
vec3 cloudTint(float green){return pow(vec3(green),vec3(.88,1.,1.22));}
vec3 underCloud(float y){
 return shroud.w>0. ? cloudTint(cloudGreen(-y-shroud.x)) : vec3(1.);
}
// Half a step of an 8-bit channel. Without it the glow of a lamp fades
// into the black water in visible rings. A vertex stage has no pixel, so
// a shader that shares this code there defines VERTEX_LIGHT.
float dither(){
 #ifdef VERTEX_LIGHT
 return 0.;
 #else
 return (fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
 #endif
}
`
// Turf, coralline crust and bare stone, for every rock on a kelp reef. Any
// single projection would draw them out into streaks on one slope or
// another. Lay them on from above and, on a steep face, from its sides.
const laid = (axis: string, plane: string) => `if(faces.${axis}>0.){
    patches+=faces.${axis}*textureGrad(cover,at.${plane}*.205,stepX.${plane}*.205,stepY.${plane}*.205);
    if(close>0.)fine+=faces.${axis}*textureGrad(cover,coverTurn*at.${plane},coverTurn*stepX.${plane},coverTurn*stepY.${plane});
  }`
export const reefCover = `
uniform sampler2D cover;
const mat2 coverTurn=mat2(.744,.558,-.558,.744);
vec3 reefCover(vec3 albedo,vec3 at,inout vec3 n,float range,out float growth){
  float close=1.-smoothstep(3.,8.,range);
  vec3 faces=n*n*n*n;
  faces=max(faces/(faces.x+faces.y+faces.z)-.06,0.);
  faces/=faces.x+faces.y+faces.z;
  vec3 stepX=dFdx(at), stepY=dFdy(at);
  // Most of the reef faces up and needs a single view.
  vec4 patches=faces.y*texture2D(cover,at.xz*.205), fine=faces.y*texture2D(cover,coverTurn*at.xz);
  ${laid('x', 'zy')}
  ${laid('z', 'xy')}
  growth=.74*patches.r+.26*mix(.5,fine.r,close);
  float grain=dot(albedo,vec3(.34,.46,.2));
  float fuzz=mix(.5,fine.b,close);
  // Turf holds on to the lit tops. Pink coralline crust takes the edges
  // and the shaded faces that are too poor for anything taller.
  float turf=smoothstep(.41,.59,growth+.15*n.y+.17*(fuzz-.5));
  float crust=(1.-turf)*smoothstep(.36,.58,patches.g+.22*(grain-.4)+.10*(fuzz-.5));
  vec3 weed=mix(vec3(.325,.212,.115),vec3(.365,.168,.12),smoothstep(.36,.66,patches.a));
  vec3 body=albedo*vec3(.74,.70,.62);
  body=mix(body,vec3(.50,.345,.32)*(.34+.98*grain),.66*crust);
  body=mix(body,weed*(.42+.62*grain+.85*fuzz),.86*turf);
  // Height of the cover, for relief that the coarse mesh cannot hold. Right
  // at the lens it would only show the grid of the texture. Grit and
  // threads of turf carry the last metre instead.
  if(close>0.){
    float height=.030*grain+turf*(.012+.018*fuzz)+.006*crust;
    vec3 r1=cross(stepY,n), r2=cross(n,stepX);
    float area=dot(stepX,r1);
    vec3 slope=sign(area)*(dFdx(height)*r1+dFdy(height)*r2)/max(1e-12,abs(area));
    slope*=close*mix(.22,.85,smoothstep(.7,2.6,range))/(1.+.55*length(slope));
    n=normalize(n-slope);
    if(range<1.9){
      float grit=.62*noise(at.xz*340.+at.y*vec2(210.,-160.))+.38*noise(at.zx*118.+at.y*vec2(-71.,93.));
      body*=mix(1.,.5+1.05*grit,(1.-smoothstep(.9,1.9,range))*(.55+.45*turf));
    }
  }
  return body;
}`
// Both sides of the basin lip share the same stone and water staining.
export const limestone = `
uniform sampler2D stone;
vec3 stoneAlbedo(vec3 p,vec3 n){
  // Rotate the whole projection frame, including its normal. This avoids
  // aligning one row of the tile with an entire vertical shaft.
  p.xy=mat2(.8,.6,-.6,.8)*p.xy;
  n.xy=mat2(.8,.6,-.6,.8)*n.xy;
  vec3 axis=abs(n)*n*n;
  #if defined(DAHAB_RIM) || defined(ARCH_STONE)
  // Turned like this, a face still takes a third of its grain from a sheet
  // that it cuts at a slant. Leave that one out.
  axis*=axis;
  #endif
  axis/=max(dot(axis,vec3(1.)),.001);
  // Match the 1672 x 941 source so a porous patch stays round across
  // adjacent faces. Offset each projection to break up repeats.
  const vec2 tile=vec2(941./1672.,1.);
  vec3 albedo=texture2D(stone,p.zy*tile*.32).rgb*axis.x
    +texture2D(stone,p.xz*tile*.37+.27).rgb*axis.y
    +texture2D(stone,p.xy*tile*.33-.16).rgb*axis.z;
  // The old high-frequency layer projected a single sheet through all
  // three faces. That stretched into parallel streaks at grazing angles.
  return albedo*(.89+.95*albedo.r);
}
#ifdef LIVING_ROCK
${reefCrust}
#endif
vec3 bankTint(vec3 p,float reach){
  float moss=reach*(1.-smoothstep(.16,2.1,-p.y+.23*noise(p.xz*.9)));
  return mix(vec3(1.),vec3(.89,.65,.44),moss);
}
`

// What a place doesn't have. A plain zero lets the driver drop the pool from
// every shader of the sea, and the cloud and the kelp from most, instead of
// building them first and stepping over them in every pixel. What a place does
// have stays a uniform, so that places of a kind still share their programs.
// The hour stays for a whole scene, and by day nobody pays for the evening.
// Only a cloud makes a dusk of its own on the way down.
const switches = { dusk: 'float', isPool: 'float', kelpForest: 'float', sandyShelf: 'float', siltDepth: 'float', shroud: 'vec4', skyOpening: 'vec3', torchSource: 'vec4' }
export function settle(material, water, torch = true) {
  for (const [name, type] of Object.entries(switches)) {
    // A fitted torch is also dark here. Only a missing torch stays off.
    if (name === 'torchSource' && torch) continue
    const { value } = water[name]
    if (material.uniforms?.[name] !== water[name] || name === 'dusk' && water.shroud.value.w || (type === 'float' ? value : value.w ?? value.x)) continue
    const declared = new RegExp(`uniform ${type} ([\\w, ]*\\b)?${name}\\b([\\w, ]*);`), none = type === 'float' ? '0.' : type + '(0.)'
    for (const stage of ['vertexShader', 'fragmentShader'])
      material[stage] = material[stage].replace(declared, (_, before = '', after) => {
        const rest = (before + after).split(',').map(word => word.trim()).filter(Boolean)
        return `${rest.length ? `uniform ${type} ${rest.join()};` : ''}const ${type} ${name}=${none};`
      })
  }
}

export const common = `
${torchLight}
uniform float t, depth, fog, fade, isPool, dusk, mirrorPass, sandyShelf, kelpForest, siltDepth;
${farTorch}
uniform float nearField,layered,ownEyes,lampLead;
// Daylight that is missing below the depth where fade levels out. It stays
// at zero in a lit pool and wherever a material has no such uniform.
uniform float gloom;
// Share of the crew's lamp that the dark of the water calls for by day.
uniform float crewLight;
// Radius of the rock opening overhead, depth of its narrowest part and the
// share of light that its walls return. A radius of zero is the open sky.
uniform vec3 skyOpening;
// Radius, lip depth, direct sunlight and surface disturbance.
uniform vec4 sunWater;
// Share of each colour that green water has taken from the daylight.
uniform vec3 waterStain;
uniform vec3 tint, abyss;
uniform sampler2D lightField;
// Light that a material gives off, or reflects from a lamp. Daylight has
// to cross any cloud above it, and this does not.
vec3 ownLight=vec3(0.);
${cloudLight}
${valueNoise}
#ifdef FOREST_LIGHT
${forestShade}
${forestWater}
#endif
float caustic(vec3 P){
 vec2 uv=(P.xz+P.y*vec2(.37,.23))*.46;
 vec2 a=texture2D(lightField,uv+vec2(t*.033,t*.017)).rg;
 vec2 b=texture2D(lightField,uv*1.4-vec2(t*.019,t*.028)+a*.034).rg;
 return (texture2D(lightField,uv+b.gr*.049+vec2(-.013,.021)*t).r*.95+b.g*.65);
}
vec3 deep(vec3 rd){
 #ifdef FOREST_LIGHT
 return forestWater(rd);
 #else
 float sun=pow(max(0.,dot(rd,normalize(vec3(-.28,1.,-.19)))),6.);
 vec3 interior=abyss+tint*(.08+.18*rd.y+sun*.54);
 // Brightest in the direction of the surface. The water below scatters
 // light back up. That is about half of what comes from the side and a
 // deeper blue, without any edge at the horizon.
 float skylight=smoothstep(-.62,.64,rd.y);
 vec3 open=abyss*(.92+.23*skylight)+tint*(.06+.28*skylight+.39*sun);
 // Far down the bearing of the sun is lost. What still arrives comes from
 // straight above, as a wide glow without any edge.
 if(gloom>0.){
   float up=max(0.,rd.y);
   up*=up;
   up*=up;
   // Under a rock opening the sky is one patch, blurred by the water below
   // it. The walls take the light from the side and not the light from there.
   vec3 returned=vec3(0.);
   if(skyOpening.x>0.){
     float below=max(0.,depth-skyOpening.y)/skyOpening.x, walls=1.-1./(1.+below*below);
     up=mix(up,up*up,walls)*(1.+.55*walls);
     // The reef around a wide hole is pale. It lights the water beside it
     // and leaves the mouth a soft bright patch far down.
     float pale=walls*walls*(1.-gloom);
     // An eye that has settled on clear water needs less of it.
     float settled=min(1.,max(0.,-2.4*waterStain.x));
     returned=max(0.,skyOpening.z-.2)*pale*pale*(1.-.45*settled)*((abyss*3.6+tint*.9)*(1.+skylight)
      +mix(tint,vec3(.25,.75,.9),mix(.65,.3,settled))*5.2*up);
   }
   vec3 last=abyss*(.72+.23*skylight+.42*up)+tint*(.036+.186*skylight+.55*up);
   open=mix(open,last,smoothstep(0.,.4,gloom))+returned;
 }
 return mix(open,interior,isPool)*(1.-.77*fade)*(1.-gloom);
 #endif
}
// Daylight on an upright wall below a small opening, by the depth of the wall
// and not of the diver. The sky shrinks to a disc overhead and grazes the
// rock. fogMix takes away what is missing at the diver, so return that here.
float wallLight(float y){
 if(skyOpening.x<=0.)return 1.;
 float below=max(0.,-y-skyOpening.y)/skyOpening.x, wide=1./(1.+below*below), seen=1.778*wide;
 float share=pow(1.1779/(1.+1./(seen*seen*seen)),.33333);
 share=mix(share,1.,skyOpening.z)*sqrt(wide);
 return pow(share,${shade.toFixed(4)})/max(.1,1.-gloom);
}
#ifdef SHORES_LIGHT
${shelfEvening}
#endif
// The hour, and any cloud overhead, turn the colour of the water. A low
// sun reddens only the top of the column. Further down that light is gone
// and the evening is as blue as the day.
vec3 hour(vec3 col,vec3 rd){
 vec3 warm=exp(-depth*vec3(.115,.05,.034));
 vec3 evening=col*mix(vec3(.45,.51,.54),vec3(.92,.48,.49),warm.g)
  +vec3(.15,.05,.065)*warm*smoothstep(.02,.65,rd.y);
 #ifdef SHORES_LIGHT
 if(dusk>0. && dusk<.57)evening=shelfEvening(col,evening,max(0.,-cameraPosition.y),0.);
 #endif
 col=mix(col,evening,clamp(dusk*1.8,0.,1.));
 // At night the eye finds blue first, but a green lake does not turn into
 // the sea. What is left has the colour of the deep water of the place.
 vec3 dark=col*vec3(.04,.23,.16+.6*min(.37,abyss.b))+.115*abyss*(1.-.8*gloom);
 col=mix(col,dark,smoothstep(.55,1.,dusk));
 // No starlight comes through the small hole in a roof.
 if(skyOpening.x>0.&&skyOpening.x<10.)col*=1.-.8*smoothstep(.55,1.,dusk);
 if(shroud.w>0.)col*=underCloud(cameraPosition.y);
 return col;
}
// What a sight line returns when it meets nothing. The backdrop, the water
// under the surface and everything too far away to be seen must end in this
// same colour. Anything that fades into another one keeps its outline at
// any distance, whatever the visibility.
#ifdef FOREST_LIGHT
// The water of the kelp forest already has the colour of the hour.
vec3 openWater(vec3 rd){return deep(rd);}
#else
vec3 openWater(vec3 rd){return hour(deep(rd),rd);}
#endif
uniform sampler2D sky;
uniform float canopyVisibility;
// Camera-mounted video light. Model the pool of light and the haze
// separately so objects at the back of the scene still fall away.
// Nobody films from behind the diver's own mask.
float beam(vec3 direction){
 vec3 axis=mat3(viewMatrix)*direction;
 float cone=dot(axis,vec3(.044,.041,-.9982));
 float on=max(smoothstep(.42,.94,dusk),crewLight);
 return (.58*smoothstep(.78,.968,cone)+.42*smoothstep(.903,.998,cone))*on*(1.-ownEyes);
}
float lamp(vec3 p) {
 if((dusk<.42 && crewLight<=0.) || mirrorPass>.5) return 0.;
 vec3 travel=p-cameraPosition;
 float far=length(travel), r=far*(1.-lampLead);
 return beam(travel/max(.0001,far))*(1.-smoothstep(6.,13.,r))/(.84+.017*r*r);
}
// Project a submerged point back to the water along the refracted key.
// The air-side sun in windowView is (-.62,.49,-.62). After refraction
// through salt water its ray advances .607 m along both axes per metre
// of depth. The same surface patch lights the water and the rock below.
const vec2 sunSlope=vec2(.607);
float rimSun(vec2 hit,float below){
 if(sunWater.x<=0.)return 1.;
 // Trace the ray through the throat, even from under a wide overhang.
 vec2 edge=hit+min(below,sunWater.y)*sunSlope;
 float margin=sunWater.x-length(edge);
 float penumbra=.48+.075*below;
 return smoothstep(-penumbra,penumbra,margin);
}
vec2 movingSun(vec2 hit){
 // Long and cross seas travel at different speeds. Shear the pattern
 // slightly with the wind so the light fans out on calmer days.
 return vec2(.92*hit.x+.39*hit.y,hit.y-.3*hit.x)*vec2(.058,.036)
   +vec2(.0047,-.0073)*t*(.57+1.28*sunWater.w);
}
float openPatch(vec2 hit){
 return smoothstep(.32,.88,texture2D(lightField,movingSun(hit)).a);
}
float sunPatch(vec3 point){
 #ifdef FOREST_LIGHT
 return forestSunlight(point);
 #else
 vec2 hit=point.xz+point.y*sunSlope;
 return openPatch(hit)*rimSun(hit,-point.y);
 #endif
}
vec3 daylight(vec3 rd,float extent){
 if(isPool>.5||cameraPosition.y>.0||depth>46.||dusk>.68||extent<1.1||layered>=1.)return vec3(.0);
 float span=min(extent,12.);
 float through=smoothstep(1.1,8.,span);
 float angle=max(.0,dot(rd,normalize(vec3(-.607,1.,-.607))));
 float absorption=exp(.055*min(.0,cameraPosition.y))*(1.-smoothstep(21.,46.,depth));
 // Project the short visible segment onto the wave field. Integrate
 // across it rather than painting a radial pattern around the camera.
 // Texture mip levels integrate the short ripples across each interval.
 vec2 axis=rd.xz+rd.y*sunSlope;
 vec2 origin=cameraPosition.xz+cameraPosition.y*sunSlope;
 vec2 travel=span*axis;
 vec2 nearHit=origin+.17*travel, farHit=origin+.77*travel;
 float rate=length(axis);
 float lod=clamp(log2(1.+length(travel)*1.14),1.,4.);
 float nearSun=textureLod(lightField,movingSun(nearHit),lod).a;
 float farSun=textureLod(lightField,movingSun(farHit),lod).a;
 float front=rimSun(nearHit,-cameraPosition.y-.17*span*rd.y);
 float rear=rimSun(farHit,-cameraPosition.y-.77*span*rd.y);
 float sheet=.38*nearSun+.62*farSun;
 // One meridian across the apparent sun intersects the same sequence
 // of caustics. Follow that meridian in surface space with two samples
 // at fixed radii. This preserves slender beams within the wider pool.
 vec2 bearing=axis/max(.001,rate);
 vec2 crossSea=vec2(bearing.y,-bearing.x);
 float offset=dot(origin,crossSea);
 float roll=t*(.52+.83*sunWater.w);
 float ribbon=textureLod(lightField,.43*bearing+vec2(.012*offset,.007*roll+.21*sunWater.w),2.65).a;
 float needle=textureLod(lightField,.84*crossSea+vec2(.021*offset+.005*roll,.35-.009*roll),2.36).a;
 float air=.38*front+.62*rear;
 float silver=smoothstep(.31,.83,.43*ribbon+.33*needle+.24*sheet);
 float crisp=exp(.36*fog*min(0.,cameraPosition.y))*smoothstep(.06,.29,rate);
 // At depth the longer paths from oblique bearings overlap.
 // Keep narrow shafts along the sun and soften the scattered field.
 crisp*=1.-.8*smoothstep(3.,12.,depth)*(1.-smoothstep(.77,.965,angle));
 silver=mix(.36,silver,crisp);
 float shafts=(.066+1.4*angle*angle*angle)*silver*(.35+.65*silver)*air;
 float clear=smoothstep(.11,.92,sunWater.z);
 float path=through*absorption*(1.-smoothstep(.08,.68,dusk))*(1.-layered);
 // A pale rim sends diffuse light into the water even in the shadow
 // of the lip. It loses its bearing quickly compared with direct light.
 float back=skyOpening.z*.16*exp(.024*min(.0,cameraPosition.y));
 vec3 diffused=vec3(.25,.88,1.)*back*smoothstep(-.82,-.03,rd.y);
 return path*(diffused+mix(tint,vec3(.48,.89,.98),.36)*(.012+.46*shafts*clear)*smoothstep(-.53,.31,rd.y));
}
vec3 scatterLight(vec3 direction,float extent){
 vec3 day=dusk<.42 ? daylight(direction,extent)*(1.-gloom) : vec3(0.);
 if((dusk<.42 && crewLight<=0.) || cameraPosition.y>0.) return day;
 float veil=1.-exp(-extent*min(.5,fog+.069));
 vec3 back=vec3(.032,.095,.114);
 // In the dark salt water a lamp only finds a few loose flakes.
 if(shroud.w>0.)back=mix(vec3(.013,.021,.020),back,underCloud(cameraPosition.y).g);
 vec3 glow=back*beam(direction)*veil+day;
 return shroud.w>0. ? glow+dither() : glow;
}
vec3 waterBackdrop(vec3 rd){
 vec3 col=deep(rd);
 // Only a kelp forest has a photograph behind it. Whatever is far away fades
 // into openWater, so in clear water a picture would show every outline. No
 // backdrop is visible over the open sand of the shelf.
 if(kelpForest>.5 && sandyShelf<.5){
   vec2 uv=vec2(atan(rd.z,-rd.x)/1.95+.76,asin(clamp(rd.y,-1.,1.))/1.38+.512);
   vec2 at=clamp(uv,.003,.997);
   // Only the far half of the canopy photograph belongs on the horizon.
   // Its foreground blades would span several metres at this distance.
   at.x*=.47;
   vec3 pic=texture2D(sky,at).rgb;
   float coverage=smoothstep(.01,.18,uv.x)*smoothstep(.02,.2,1.-uv.x)*smoothstep(.0,.16,1.-uv.y)*smoothstep(0.,.16,uv.y);
   coverage*=canopyVisibility;
   // The canopy recedes above the diver on the way down. Below it the
   // background dissolves into open water behind the rooted geometry.
   float elevation=rd.y-.023*depth;
   coverage*=mix(.12,1.,smoothstep(-.48,.28,elevation));
   coverage*=1.-.63*smoothstep(3.,20.,depth);
   float light=1.-smoothstep(1.,42.,depth);
   float lower=mix(.25,1.,smoothstep(-.44,.19,rd.y));
   col=mix(col,pic*lower,coverage*(.22+light*.78)*(1.-.76*fade));
 }
 // Project the same moving shelf plume onto the backdrop and distant bed.
 if(siltDepth>0.){
   vec3 w=cameraPosition+rd*7.;
   float roll=noise(w.xz*.19+vec2(.028,-.037)*t);
   float strand=noise(vec2(.37*w.x+.23*w.z-t*.07,w.y*.74+roll));
   float layer=1.-smoothstep(.38,3.85,abs(w.y+siltDepth+(roll-.5)*2.8));
   float haze=(.044+.13*layer)*(.34*roll+.66*strand);
   col=mix(col,vec3(.29,.52,.41),haze*(1.-.65*fade));
 }
 // The last of the daylight spans only a few steps of the display.
 return hour(col,rd)+(isPool>.5 || shroud.w>0. ? 0. : dither());
}
#ifdef SHORES_LIGHT
uniform sampler2D shelfLight;
uniform vec2 shelfScale;
#endif
#ifdef FOREST_LIGHT
${forestVeil}
// How far a surface that ends out there has already gone into open water.
float dissolved=0.;
#endif
vec3 underwater(vec3 rd){
 #ifdef FOREST_LIGHT
 return forestHaze(openWater(rd),rd,1000.,1.);
 #elif defined(SHORES_LIGHT)
 vec3 volume=shelfScale.x>0.?texture2D(shelfLight,gl_FragCoord.xy*shelfScale).rgb:deep(rd);
 if(dusk>.42)volume+=scatterLight(rd,12.);
 return volume;
 #else
 return waterBackdrop(rd)+scatterLight(rd,12.);
 #endif
}
${diveLight}
vec3 fogMix(vec3 c,vec3 p){
 // Submerged formations never enter the reflection layer. Avoid
 // inhibiting early depth rejection on the largest opaque surfaces.
 #if !defined(COVE_FLOOR) && !defined(PACIFIC_BED) && !defined(CLIFF_LIGHT)
 if(mirrorPass>.5&&p.y<-.01) discard;
 #endif
 vec3 daylit=c;
 c+=ownLight;
 vec3 r=p-cameraPosition;
 if((cameraPosition.y>0.&&p.y>-.18)||mirrorPass>.5) return c;
 // In tracking views the camera may be outside the simulated visibility
 // range. Keep the moving subject legible without clearing distant water.
 float span=max(length(r)-1.,.0);
 span-=nearField*smoothstep(.0,1.0,span/max(.01,nearField));
 span=max(.0,span);
 // Contrast falls off more rapidly just past the near field on the shelf.
 float atten=1.-exp(-pow(span*fog,mix(1.48,2.08,sandyShelf)));
 vec3 dir=normalize(r);
 #ifdef ARCH_SWIM
 // The reef blocks the overhead sky. The neoprene catches the opposite
 // mouth's blue light along the edges, recovering colour past the lip.
 float openSea=smoothstep(31.,46.,-p.z);
 float againstLight=smoothstep(.34,.98,abs(dir.z));
 float available=mix(1.16,.31,againstLight)+.31*openSea+.075*(1.-smoothstep(7.,18.,-p.z));
 vec3 diffuse=c*vec3(.58,.8,1.)*available;
 // Keep the fine neoprene piping distinct from the bright blue exit.
 diffuse*=1./(1.+.66*max(0.,diffuse.b-.23));
 vec3 veil=vec3(.007,.043,.13)*(.67+.33*openSea+.24*dir.y);
 diffuse+=vec3(.008,.043,.086)*(1.-againstLight);
 return mix(diffuse+vec3(.002,.006,.014),veil,atten)*(1.-.64*dusk);
 #endif
 // The path back to the eye filters even foreground objects. Surface
 // light loss is already applied by the materials. Keep this short-path
 // colour change separate from the contrast loss over the site visibility.
 vec3 paint=c;
 #ifndef SHORES_LIGHT
 float path=span*(1.-isPool)*smoothstep(.0,.67,-cameraPosition.y);
 // One exponential supplies the three approximate absorption bands.
 float blue=exp(-.026*path), green=blue*blue;
 vec3 filterWater=mix(vec3(.28,.69,.84),vec3(1.),vec3(green*green,green,blue))*(1.-waterStain);
 c*=filterWater;
 // A lamp in the dark finds the same colours that daylight has lost.
 paint=c/(1.-waterStain);
 if(shroud.w>0.)c-=daylit*filterWater*(1.-(1.-gloom)*underCloud(p.y));
 else c-=daylit*filterWater*gloom;
 #endif
 // Nothing else lights the salt water under a cloud. The crew turns the
 // lamp up until the line and the plate stand out from the dark.
 float returned=.69;
 if(shroud.w>0.)returned=2.4-1.71*underCloud(cameraPosition.y).g;
 if(dusk>.42 || crewLight>0.) c+=lamp(p)*(returned*paint+vec3(.009,.018,.024));
 // In open water both lamps add up on the line as they always have.
 if(shroud.w<=0.)paint=mix(c,paint,gloom);
 if(torchSource.w>0.)c+=torchIrradiance(p)*(paint*vec3(1.54,1.23,1.08)+vec3(.047,.084,.115));
 #if !defined(BED_CAVE) && !defined(BUBBLES)
 // On a dark night the lamp of the diver finds the reef it points at.
 #ifdef OWN_DIVE_LIGHT
 const float finds=.3;
 #else
 const float finds=1.;
 #endif
 // Under a sulfide cloud the rock has a torch light of its own.
 if(torchSource.w>0.&&dusk>.7&&shroud.w<.5)c+=finds*nightTorch(p,cross(dFdx(p),dFdy(p)))*paint;
 #endif
 ${diveLightMix}
 // A reflector also spills a weak, wide light. Without a crew it is all the
 // diver has to see the near line and a hand that reaches for the tag.
 if(ownEyes*torchSource.w>0.){
   vec3 d=p-torchSource.xyz;
   float gap=dot(d,d), ahead=dot(d,torchAxis.xyz)/sqrt(gap+.001);
   c+=ownEyes*torchSource.w*.5*smoothstep(.0,.62,ahead)/(1.+2.6*gap)*paint;
 }
 ${diveLightMix}
 #ifdef FOREST_LIGHT
 // A surface that ends out there dissolves into open water on the way.
 atten=1.-(1.-atten)*(1.-dissolved);
 return c*(1.-atten)+forestHaze(openWater(dir),dir,mix(length(r),1000.,dissolved),atten);
 #else
 #ifdef PACIFIC_BED
 // At the edge of the surveyed patch the last illuminated grains and
 // ledges must disappear into the same suspended light as open water.
 // Using only deep() here cut the shafts off at the mesh silhouette.
 float farBed=max(smoothstep(.46,.998,atten),smoothstep(11.,17.,length(r)));
 if(farBed>=1.)return underwater(dir);
 #ifndef SHORES_LIGHT
 if(farBed>0.){
   // One optical path through the water, continuous across the fade.
   vec3 local=mix(c,openWater(dir),atten);
   return mix(local,waterBackdrop(dir),farBed)+scatterLight(dir,mix(length(r),12.,farBed));
 }
 #else
 atten=mix(atten,1.,farBed);
 #endif
 #endif
 #ifdef SHORES_LIGHT
 #ifndef PACIFIC_BED
 // Filter the warm end of the spectrum first, even at portrait range.
 c*=mix(vec3(1.),vec3(.71,.955,.86),smoothstep(.4,3.5,length(r))*
   smoothstep(0.,.56,-cameraPosition.y)*(1.-dusk));
 #endif
 return mix(c,underwater(dir),atten);
 #else
 // Nothing may outlast the water in front of it. A bright line that kept
 // one part in a hundred could be followed all the way to the float.
 return mix(c,openWater(dir),min(mix(1.,.99,isPool),atten))+scatterLight(dir,min(12.,length(r)));
 #endif
 #endif
}
`
// Turbid water blurs the focused lines into soft patches. Reuse the two
// moving layers from their coarser mip levels, and keep a trace of the folds.
export const diffuseCaustic = `
float shelfCaustic(vec3 P){
 vec2 uv=(P.xz+P.y*vec2(.37,.23))*.46;
 float broad=texture2D(lightField,uv+vec2(t*.033,t*.017),3.2).r*.95
  +texture2D(lightField,uv*1.4-vec2(t*.019,t*.028),3.2).g*.65;
 return mix(min(caustic(P),1.1),broad,.68);
}`
// Where one row of rays lands. `turns` holds the cosines and sines of the five
// orders at each column, `w` the four weights of each order. Every row is a
// call of its own, so the engine soon switches to a fast version.
function landRow(hits: Int32Array, turns: Float64Array, w: Float64Array, cell: Uint16Array, y: number, n: number, k: number, down: number, trace: (x: number, y: number) => void) {
  const dim = n * k, half = dim / 2, across = n * 2
  const a1 = w[0], b1 = w[1], c1 = w[2], d1 = w[3], a2 = w[4], b2 = w[5], c2 = w[6], d2 = w[7], a3 = w[8], b3 = w[9], c3 = w[10], d3 = w[11],
    a4 = w[12], b4 = w[13], c4 = w[14], d4 = w[15], a5 = w[16], b5 = w[17], c5 = w[18], d5 = w[19]
  for (let x = 0, t = 0; x <= half; x++, t += 10) {
    const p1 = turns[t], p2 = turns[t + 1], p3 = turns[t + 2], p4 = turns[t + 3], p5 = turns[t + 4]
    const q1 = turns[t + 5], q2 = turns[t + 6], q3 = turns[t + 7], q4 = turns[t + 8], q5 = turns[t + 9]
    const ex = a1 * p1 + a2 * p2 + a3 * p3 + a4 * p4 + a5 * p5, ey = b1 * p1 + b2 * p2 + b3 * p3 + b4 * p4 + b5 * p5
    const ox = c1 * q1 + c2 * q2 + c3 * q3 + c4 * q4 + c5 * q5, oy = d1 * q1 + d2 * q2 + d3 * q3 + d4 * q4 + d5 * q5
    let u = x / k + ex + ox + across, v = ey + oy + down, i = u | 0, j = v | 0, p = u - i, q = v - j
    if (p < .001 || p > .999 || q < .001 || q > .999) trace(x, y)
    else hits[cell[j] * n + cell[i]]++
    if (!x || x === half) continue
    u = (dim - x) / k + ex - ox + across; v = ey - oy + down; i = u | 0; j = v | 0; p = u - i; q = v - j
    if (p < .001 || p > .999 || q < .001 || q > .999) trace(dim - x, y)
    else hits[cell[j] * n + cell[i]]++
  }
}
// Build a tileable light field by refracting an even sheet of rays through waves.
// Concentrations near folds produce the curved caustic edges on the suit and reef.
export function lightMap() {
  const n = 384,
    k = 4,
    dim = n * k,
    rand = randGen(),
    pixels = new Uint8Array(n * n * 4)
  // Trace a grid of rays through a sum of waves and count where they land.
  // No wave repeats more than five times across the map, so along one row
  // the whole sum is a short Fourier series. Its even and odd halves give
  // the rays on both sides of the middle at once.
  const turns = new Float64Array(10 * (dim / 2 + 1))
  for (let i = 0; i < turns.length; i++) {
    const order = i % 10, h = order % 5 + 1, x = Math.floor(i / 10)
    turns[i] = Math.sin((Math.PI * 2 * ((h * x) % dim)) / dim + (order < 5 ? Math.PI / 2 : 0))
  }
  const cell = Uint16Array.from({ length: 5 * n }, (_, i) => i % n)
  for (let chan = 0; chan < 2; chan++) {
    const hits = new Int32Array(n * n)
    const waves: { a: number, b: number, row: Float32Array }[] = []
    for (let i = 0; i < 17; i++) {
      let a = Math.round(rand() * 10 - 5),
        b = Math.round(rand() * 10 - 5)
      if (!a && !b) b = 2
      const amp = (0.033 * n) / (a * a + b * b) ** 0.85,
        phase = rand() * Math.PI * 2
      const row = Float32Array.from(
        { length: dim },
        (_, x) => Math.sin((Math.PI * 2 * x) / dim + phase) * amp,
      )
      waves.push({ a, b, row })
    }
    // Wave by wave in single precision. This decides the few rays that end
    // so close to the edge of a cell that the order of the sum matters.
    function trace(x: number, y: number) {
      let dx = 0, dy = 0
      for (const { a, b, row } of waves) {
        const lift = row[(y * b + x * a + dim * 10) % dim]
        dx = Math.fround(dx + a * lift)
        dy = Math.fround(dy + b * lift)
      }
      const i = ((x / k + dx + n * 2) | 0) % n, j = ((y / k + dy + n * 2) | 0) % n
      hits[j * n + i]++
    }
    const terms = new Float64Array(20)
    for (let y = 0; y < dim; y++) {
      terms.fill(0)
      let level = 0
      for (const { a, b, row } of waves) {
        const p = (y * b + dim * 10) % dim
        const s = row[p], c = row[(p + dim / 4) % dim]
        if (!a) level += b * s
        else {
          const h = 4 * Math.abs(a) - 4, way = Math.sign(a)
          terms[h] += a * s
          terms[h + 1] += b * s
          terms[h + 2] += a * way * c
          terms[h + 3] += b * way * c
        }
      }
      landRow(hits, turns, terms, cell, y, n, k, y / k + level + n * 2, trace)
    }
    for (let i = 0; i < hits.length; i++)
      pixels[i * 4 + chan] = 255 * clamp((hits[i] / (k * k) - 0.42) * 0.23)
  }
  // R/G contain the two moving caustic layers. Blue breaks up the foam
  // around a hand or a wave crest. Alpha stores a lower frequency band
  // of light that survives the diffusion of individual caustics.
  const band = new Float32Array(n)
  for (let j = 0; j < 16; j++) {
    const phase = rand() * 2 * Math.PI
    const frequency = 3 + j * 2 + Math.round(rand() * 3)
    for (let i = 0; i < n; i++)
      band[i] += (.115 / (1 + .12 * j)) * Math.sin(phase + i * frequency * 2 * Math.PI / n)
  }
  for (let y = 0; y < n; y++) {
    const bend = Math.round(10 * band[y] + 5 * Math.sin(y * 2 * Math.PI / n))
    for (let x = 0; x < n; x++) {
      const i = 4 * (y * n + x)
      const p = band[(x + bend + n) % n]
      const q = band[(n + y + Math.round(8 * p)) % n]
      pixels[i + 2] = 255 * clamp(.35 * rand() + .46 * q + (pixels[i] + pixels[i + 1]) / 590)
      pixels[i + 3] = 255 * clamp(.48 + p + .51 * q)
    }
  }
  const tex = new T.DataTexture(pixels, n, n)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}
let lightField
export const vertex = `
 varying vec3 P,N;varying vec2 vUv;
 #ifdef FINE_CORD
 uniform float cordRadius,frameHeight,pattern;
 varying vec2 braid;
 #endif
 #ifdef CLIFF_LIGHT
 attribute float lightAccess;
 varying float access;
 #endif
 void main(){
 vec4 p=vec4(position,1.); vec3 n=normal;
 #ifdef USE_INSTANCING
   #ifdef CLIFF_LIGHT
   // Vary erosion in world space. Every instance keeps its shape when
   // culling changes the instance order. Only cut into the CPU bounds.
   vec3 center=instanceMatrix[3].xyz;
   // The wall itself is a single copy at the origin. It stays as it is.
   bool whole=center==vec3(0.);
   float seam=dot(center,vec3(.72,1.03,.84));
   float cut=sin(seam+dot(p.xyz,vec3(2.3,3.2,-2.)));
   if(!whole)p.xyz*=.937+.063*cut;
   #endif
   p=instanceMatrix*p;
   // Inverse transpose for a rotation times a nonuniform scale.
   mat3 m=mat3(instanceMatrix);
   n=m*(n/max(vec3(.000001),vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
 #endif
 #ifdef CLIFF_LIGHT
   #ifdef USE_INSTANCING
   vec3 delta=whole ? vec3(0.,1.,0.) : p.xyz-center;
   float exposure=dot(normalize(delta),normalize(vec3(-center.x,.62,-center.z)));
   access=whole ? lightAccess : .44+.68*smoothstep(-.34,.71,exposure+.24*normal.y);
   #else
   access=lightAccess;
   #endif
 #endif
 P=(modelMatrix*p).xyz;
 N=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
 #ifdef FINE_CORD
   // Cover at least one sample on either side of a subpixel cable.
   // Its centre and physical radius stay fixed for lighting and coverage.
   float pixel=max(.00001,-2.*(viewMatrix*vec4(P,1.)).z/(projectionMatrix[1][1]*frameHeight));
   float padded=1.16*(cordRadius+.55*pixel);
   vec3 physical=P;
   P+=N*(padded-cordRadius);
   braid=vec2(pixel,padded);
 #endif
 vUv=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
 #ifdef FINE_CORD
   // Keep the padded outline behind the tape on the competition line.
   if(pattern==2.&&gl_Position.w>0.){
     vec4 core=projectionMatrix*viewMatrix*vec4(physical,1.);
     gl_Position.xy*=core.w/gl_Position.w;
     gl_Position.zw=core.zw;
   }
 #endif
 }`
const bodyFragment =
  common +
  `\n#ifdef FIN_LAMINATE\n` +
  layup +
  `\n#endif\n` +
  `
 varying vec3 P,N;varying vec2 vUv;
 uniform float shine,glow,pattern;
 uniform vec3 base;
 #ifdef FINE_CORD
 uniform float cordRadius;
 varying vec2 braid;
 #endif
 void main(){
   vec3 n=normalize(N),v=normalize(cameraPosition-P);
   if(dot(n,v)<0.)n=-n;
   vec3 l=normalize(vec3(-.48,1.,.1)),h=normalize(v+l);
   float rim=pow(1.-clamp(dot(v,n),0.,1.),3.25);
   float nl=clamp(dot(n,l),0.,1.);
   float spec=pow(max(dot(h,n),.0),58.);
   float top=pow(max(reflect(-v,n).y,.0),6.);
   float ripple=caustic(P),surface=exp(-depth*.05);
   float ambient=.32+.16*n.y;
   vec3 paint=base;
   #ifdef FIN_LAMINATE
     paint=laminatePaint(vUv,base);
   #endif
   if(pattern>0.5 && pattern<1.5){
     vec2 tile=vUv*vec2(50.,130.);
     paint*=.84+.16*fract((floor(tile.x)+floor(tile.y))*.5);
     if(vUv.x<.03||vUv.x>.97||vUv.y>.984)paint=mix(paint,tint,.55);
   }
   float strand=1.;
   if(pattern>1.5){
     // Crossed plies and a darker tracer repeat in metres, independent
     // of the announced depth. Let distant threads blend into the braid.
     // A tether folds back on itself. Follow the sheath around the
     // bend so the braid moves with the cuff instead of sliding past.
     float along=pattern>3.5 ? 1.-vUv.y : P.y;
     float turn=vUv.x+along*6.25;
     vec2 ply=vec2(vUv.x*5.)+vec2(87.,-87.)*along;
     float thread=1.-smoothstep(.12,.56,fwidth(turn));
     vec2 fine=1.-smoothstep(.15,.52,fwidth(ply));
     vec2 weave=smoothstep(.02,.26,abs(fract(ply)-.5));
     float trace=thread*(1.-smoothstep(.024,.081,abs(fract(turn)-.5)));
     strand=.963+.132*dot(weave-.74,fine);
     paint*=1.-trace*vec3(.52,.34,.28);
   }
   vec3 lightColor=mix(vec3(.48,.87,1.),tint,.35);
   vec3 lit=paint*(ambient+nl*.84)*lightColor;
   vec3 wet=lightColor*(spec*.71+top*.38+rim*.42)*shine;
   vec3 caust=vec3(.54,.91,1.)*ripple*(.12+.65*nl+.25*top)*surface*(.6+shine*.55);
   vec3 c=(lit+wet*1.2+caust*1.38)*(1.-fade*.41)*(1.-dusk*.52)+paint*glow;
   c+=tint*(pow(1.-max(0.,dot(n,v)),2.)*.15+.038)*shine;
   c+=rim*tint*(.06+.12*fade);
   // A broad strip of reflected light follows the blade normal. Even a
   // dark carbon blade rolls through it as the tip flexes on the upstroke.
   #ifdef FIN_LAMINATE
     bool blade=true;
   #else
     bool blade=pattern>.5&&pattern<1.5;
   #endif
   if(blade && depth>26.){
     float reflected=1.-abs(reflect(-v,n).y-.46)*.84;
     float strip=smoothstep(.48,1.,reflected);
     float rail=smoothstep(.94,1.,abs(vUv.x*2.-1.));
     float fill=smoothstep(26.,74.,depth)*(1.-.65*dusk);
     c+=vec3(.33,.79,1.)*fill*(.038+.115*strip+.085*rim+.12*rail);
   }
   if(cameraPosition.y>0.||mirrorPass>.5){
     vec3 sunny=paint*(.71+nl*.46)+paint*glow*.36+vec3(.79,.89,1.)*(spec*.85+rim*.32)*shine;
     c=mix(c,sunny*(1.-.48*dusk),smoothstep(-.018,.012,P.y));
   }
   float coverage=1.;
   #ifdef FINE_CORD
     // The interpolated normal times the padded radius is the radial
     // vector, including inside each facet. Measure across the projected
     // tube so even a foreshortened lanyard tapers smoothly.
     vec3 radial=N*braid.y;
     vec3 axis=P-radial;
     vec3 dx=dFdx(axis),dy=dFdy(axis);
     vec3 lateral=cross(v,dot(dx,dx)>dot(dy,dy)?dx:dy);
     float edge=abs(dot(radial,lateral))*inversesqrt(max(1e-14,dot(lateral,lateral)));
     // Compensate a little for the final edge filter on subpixel lines.
     float radius=cordRadius/braid.x;
     radius+=.067*(1.-smoothstep(.5,1.3,radius));
     coverage=clamp(.5+radius-edge/braid.x,0.,min(1.,2.*radius));
   #endif
   vec3 result=fogMix(c,P);
   if(pattern>1.5){
     // The white rope is closer than the plate and can reflect the
     // full torch beam. Roll off the light before adding fibre relief.
     // Preserve the colour of the tracer and the outline of each ply.
     float peak=max(max(result.r,result.g),result.b);
     float excess=max(0.,peak-.65);
     result*=1.-excess*excess/((.32+excess)*max(.65,peak));
     float range=length(cameraPosition-P);
     result*=mix(strand,1.,smoothstep(2.,7.,range));
     // The lanyard's grey coating takes less direct light than the
     // white competition rope. Keep the fill on the distant silhouette.
     if(pattern>3.5)result*=mix(.51,1.,smoothstep(.36,1.8,range));
     result*=1.-.24*(1.-smoothstep(1.,3.,range))*(1.-max(0.,dot(n,v)));
   }
   gl_FragColor=vec4(result,coverage);
 }`
const skyFragment =
  common +
  `
 varying vec3 P;
 void main(){
   vec3 rd=normalize(P-cameraPosition);
   gl_FragColor=vec4(underwater(rd),1.);
 }`
export const surfaceLight = `
 vec2 reflectedSwell(vec2 uv){
   // Advect short ripples by a longer, non-periodic moving field. A
   // regular lattice is particularly conspicuous from below a deep plate.
   vec2 drift=vec2(noise(.27*uv+.071*t),noise(.38*uv.yx-.059*t));
   vec2 p=(uv+.62*drift)*vec2(1.9,3.1);
   vec2 a=vec2(.0);
   float s=1.;
   for(int i=0;i<5;i++){
     p=mat2(1.56,-1.03,1.03,1.56)*p+drift.yx;
     vec2 f=sin(p*.83+sin(p.yx+float(i)+t*.41)+t*(.7+float(i)*.1));
     a+=s*f;
     s*=.54;
   }
   return a;
 }
 vec3 surfaceLight(vec3 P,vec3 env){
   vec3 ray=normalize(P-cameraPosition);
   float range=length(P-cameraPosition);
   // Beyond this grazing angle both blend weights and the sun glint
   // are zero. Below 0.4% reflected light, skip the wave octaves and
   // the second lookup of the environment. The pool has its own ceiling.
   if(isPool<.5 && ray.y<=.15 && range>38.) return env;
   vec2 a=reflectedSwell(P.xz+t*vec2(.064,-.021));
   float detailAtten=exp(-.058*max(.0,range-3.));
   a*=mix(.18,.91,detailAtten);
   vec3 n=normalize(vec3(.23*a.x,1.,.23*a.y));
   float facing=max(.0,dot(n,ray));
   vec3 rd=normalize(vec3(ray.x-.275*a.x,ray.y,ray.z-.275*a.y));
   float sun=max(0.,dot(rd,normalize(vec3(-.41,1.,-.18))));
   float glint=pow(sun,110.);
   float window=smoothstep(.63,.7,facing);
   float white=pow(sun,9.)*.52+glint*1.5;
   vec3 c=deep(ray)*.74+tint*(.08*caustic(P)+.1*a.x+.2*sun);
   c=mix(c,vec3(.48,.92,1.)*.83+white,window*.94);
   c+=vec3(.86,.99,1.)*(glint+pow(sun,12.)*.33);
   vec3 col=mix(deep(ray),c,exp(-max(0.,range-2.)*fog*.9));
   float blend=smoothstep(.28,.96,ray.y);
   blend=max(blend,isPool*.65);
   float detail=smoothstep(.15,.42,ray.y)*(1.-fade);
   vec3 reflection=mix(env,col,clamp(blend+detail*.135,0.,1.));
   reflection+=vec3(.5,.9,1.)*(glint*.53+(.03*a.x+.026*a.y)*detail)*detailAtten;
   if(isPool<.5){
     float shore=exp(-range*.12)*(1.-window)*.36*(1.-fade);
     vec3 bounce=underwater(reflect(ray,n));
     reflection=mix(reflection,bounce*(.73+.28*caustic(P))+.06*tint*a.y,shore);
   }
   #ifdef INDOOR_ROOF
   if(isPool>.5) {
     // Snell's window shows the skylight grid, with stretched reflections beyond it.
     vec3 refracted=refract(ray,-n,1.333);
     vec2 panel=(P.xz+refracted.xz*5./max(.24,refracted.y))*.39;
     vec2 edge=abs(fract(panel)-.5);
     float mullion=smoothstep(.43,.489,max(edge.x,edge.y));
     float truss=smoothstep(.39,.47,abs(fract(panel.x*.33333)-.5));
     vec3 roof=mix(vec3(.28,.61,.78),vec3(.77,.97,1.),.53+.36*hash(floor(panel)));
     roof*=1.-max(mullion*.68,truss*.42);
     vec2 light=abs(fract(panel*vec2(.5,.25))-.5);
     float lamp=1.-smoothstep(.76,1.,max(light.x*3.,light.y*23.));
     roof+=lamp*vec3(.94,1.,1.);
     vec3 bounce=mix(abyss,tint,.28+.13*a.x+.14*caustic(P));
     reflection=mix(bounce,roof*.93,window*.9)+.08*caustic(P);
     reflection=mix(deep(ray),reflection,exp(-.033*range));
   }
   #endif
   float horizon=smoothstep(59.,78.,length(P.xz-cameraPosition.xz));
   return mix(reflection*(1.-blend*.94*dusk),env,max(horizon,smoothstep(52.,74.,depth)));
 }
 vec3 openRay(vec3 ray){
   // Sample both sides of the horizon together. Implicit texture
   // derivatives inside divergent branches left a hairline on ascent.
   vec3 env=underwater(ray);
   return ray.y>.001 && cameraPosition.y<0. ?
        surfaceLight(cameraPosition+ray*((.065-cameraPosition.y)/ray.y),env) : env;
 }`
const surfaceFragment = common + surfaceLight + `
 varying vec3 P;
 void main(){
   gl_FragColor=vec4(surfaceLight(P,underwater(normalize(P-cameraPosition))),1.);
 }`
// Blue water keeps blue light longest: 0.275, 0.059 and 0.020 per metre for
// red, green and blue in display values, after Smith and Baker. Algae and dissolved matter take it
// first and leave the green, so the same sky looks green from below a lake.
export function absorption(site, tint: T.Color) {
  if (site.pool || site.indoor || tuned(site)) return V(.125, .027, .009)
  // Whatever limits the view, silt or plankton, also moves the clearest
  // colour from blue toward green. Part of it only scatters, so the colour
  // shifts more slowly than the light is lost.
  const green = clamp(Math.max((1.15 - tint.b / tint.g) / .35, (30 - site.vis) / 20)), rate = Math.sqrt(particles(site))
  return V(mix(.125, .098, green), mix(.027, .024, green), mix(.009, .036, green)).multiplyScalar(rate)
}
// The photograph behind the scene, which only a kelp forest needs. The menu's
// close-up includes a foreground fish. The distant environment needs an empty
// forest so that only the instanced fish appear during dives.
export function waterTexture(water) {
  return water === 'kelp' ? 'kelp-forest' : undefined
}
export class Sea {
  declare updateShore?: (position: T.Vector3) => void
  declare shelfLight?: import('./shelf-light.ts').ShelfLight | import('./forest-light.ts').ForestLight
  declare diveLights?: import('./dive-lights.ts').DiveLights
  declare settled?: (material: T.ShaderMaterial) => void
  declare portraitReady?: () => void
  declare scene: T.Scene
  declare tex: T.Texture
  declare shelf: boolean
  declare visibility: number
  declare site: { id: number, vis: number, pool?: unknown, indoor?: unknown }
  declare deepReef?: Sea['site'] & { deepVis: number }
  // Colour of the light near the surface, and how fast each part of it fades
  // against the part that lasts longest.
  declare hue?: { tint: T.Color, abyss: T.Color, loss: T.Vector3 }
  // 1 for a swimmer who lies at the surface and looks down, so that the eyes
  // have settled on the water.
  adapted = 0
  // The hour above the water, and a cloud that can turn it into night.
  evening = 0
  declare cloud: ReturnType<typeof waterColumn>
  declare u: Record<string, T.IUniform>
  declare mats: Map<string, T.ShaderMaterial>
  declare rimMaterials: Set<T.ShaderMaterial>
  declare onLoad?: () => void
  declare back: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  declare top: T.Mesh<T.BufferGeometry, T.ShaderMaterial>

  constructor(scene, site) {
    const forest = site.water === 'cenote' || site.water === 'lake',
      pool = site.pool
    // ShelfLight paints the whole backdrop at the Shores without this
    // photograph. Don't spend 6 MB on a phone for a picture nobody sees.
    const photo = site.id === 31 ? undefined : waterTexture(site.water)
    const tex = photo ? sceneImage('assets/' + photo + '.webp', {}, () => this.onLoad?.())
      : new T.DataTexture(new Uint8Array(4), 1, 1)
    this.scene = scene
    this.tex = tex
    lightField ||= lightMap()
    this.shelf = site.feature === 'canyon'
    this.visibility = site.vis
    this.site = site
    // On clearer visits the top of the reef can stay in the sun while the
    // walls below are already in shade. Leave murky visits alone.
    const deepVis = site.id === 1 ? 35 : site.id === 28 ? 18.5 : site.id === 8 ? 36 : Infinity
    if (site.vis > deepVis) this.deepReef = { ...site, deepVis }
    const kelp = site.water === 'kelp'
    const spring = site.feature === 'platform' || site.feature === 'skylight'
    const shallow = kelp
      ? 0x54c8ac
      : spring
        ? 0x53cbff
        : pool
          ? 0x49dcff
          : forest
            ? 0x4edace
            : site.water === 'med'
              ? 0x43a9ff
              : 0x28bde9
    const deep = kelp
      ? 0x052a36
      : spring
        ? 0x012442
        : pool
          ? 0x086baa
          : forest
            ? 0x052f30
            : site.water === 'med'
              ? 0x01255b
              : 0x002757
    const cloud = this.cloud = waterColumn(site.id)
    const aperture = openings[site.id]
    const waves = seaState(site)
    this.u = {
      t: { value: 0 },
      // Time since arrival, phase of this visit, skylight and suspended load.
      visit: { value: new T.Vector4(0, 0, 1, 0) },
      lensPlane: { value: new T.Vector4(0, .115, 0, -1) },
      dusk: { value: 0 },
      torchSource: { value: new T.Vector4(0, 0, 0, 0) },
      torchAxis: { value: new T.Vector4(0, 1, 0, 0) },
      mirrorPass: { value: 0 },
      depth: { value: 0 },
      fade: { value: 0 },
      gloom: { value: 0 },
      crewLight: { value: 0 },
      sunWater: { value: new T.Vector4(aperture?.radius ?? 0, aperture?.neck ?? 0,
        1 - .84 * waves.cover, Math.min(1, waves.strength * waves.breeze)) },
      skyOpening: { value: (site.water === 'cenote' || site.id === 1) && openings[site.id]
        ? V(openings[site.id].radius, openings[site.id].neck, openings[site.id].bounce) : V() },
      fog: { value: 1.96 / site.vis },
      nearField: { value: 0 },
      // Set by a layered cenote that integrates its own shafts of light.
      layered: { value: 0 },
      shroud: { value: cloud ? new T.Vector4(cloud.cloud, cloud.width, cloudLoss(cloud), 1) : new T.Vector4(0, 1, 0, 0) },
      // 1 when the picture is what the diver sees, without a camera's lamp.
      ownEyes: { value: 0 },
      // 0 on Low, where nobody works out what only a close lens can see.
      closeUp: { value: 1 },
      // Share of the way to the swimmer that the lamp is carried ahead of
      // a lens that has to stand far back, as it does on a phone.
      lampLead: { value: 0 },
      isPool: { value: pool || site.indoor ? 1 : 0 },
      sandyShelf: { value: this.shelf ? 1 : 0 },
      siltDepth: { value: site.id === 31 ? site.layer : 0 },
      // 1 while a swimmer is over the shallow top of a reef.
      reefTop: { value: 0 },
      kelpForest: { value: kelp ? 1 : 0 },
      // Let the moving suspended blades at the Cove carry the close
      // highlights, keeping the photographic layer in the distance.
      canopyVisibility: { value: site.id === 30 ? .32 : 1 },
      waterStain: { value: V() },
      tint: { value: this.shelf ? sunlit.clone() : vec(optics[site.id]?.[0] ?? shallow) },
      absorb: { value: absorption(site, vec(optics[site.id]?.[0] ?? shallow)) },
      abyss: { value: this.shelf ? inshore.clone() : vec(optics[site.id]?.[1] ?? deep) },
      lightField: { value: lightField },
      sky: { value: tex },
    }
    const loss: T.Vector3 = this.u.absorb.value
    const least = Math.min(loss.x, loss.y, loss.z)
    if (!pool && !site.indoor && !tuned(site)) this.hue = { tint: this.u.tint.value.clone(), abyss: this.u.abyss.value.clone(), loss: loss.clone().subScalar(least) }
    this.mats = new Map()
    this.rimMaterials = new Set()
    this.back = mesh(
      scene,
      new T.SphereGeometry(125, 40, 24),
      new T.ShaderMaterial({
        side: T.BackSide,
        depthWrite: false,
        uniforms: this.u,
        vertexShader: vertex,
        fragmentShader: skyFragment,
      }),
    )
    // Opaque reefs, swimmers and the water ceiling populate depth first.
    // Let early depth tests skip the scattering shader behind them.
    this.back.renderOrder = 10
    this.top = mesh(
      scene,
      new T.PlaneGeometry(160, 160),
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: this.u,
        vertexShader: vertex,
        fragmentShader: surfaceFragment,
        defines: site.indoor ? { INDOOR_ROOF: 1 } : {},
      }),
    )
    this.top.rotation.x = -Math.PI / 2
    // Refraction uses the full above-water environment. Draw the
    // ceiling after the underwater walls so they can hide that work.
    this.top.renderOrder = 9
  }
  update(t, d, camera, crest = 0, visitTime = t) {
    this.u.t.value = t
    this.u.visit.value.x = visitTime
    this.updateShore?.(camera.position)
    if (this.shelf) {
      const band = this.u.siltDepth.value
      // The Shores alone has a silt layer. Use the same light on the
      // line, in the wildlife camera and when no animals are in view.
      if (band) {
        const deep = smooth((d - band + 5) / 30)
        this.u.tint.value.lerpColors(sunlit, filtered, deep)
        this.u.abyss.value.lerpColors(inshore, canyon, deep)
      }
      // Internal waves carry fine sediment across the shelf. The height,
      // speed and extra attenuation are visual estimates for this session.
      const { x, y, w: load } = this.u.visit.value
      const waterTime = x + y
      const center = band + .68 * Math.sin(waterTime*.16 + camera.position.x*.22)
      const plume = band ? (.26 + .21 * load) * Math.exp(-(((d - center) / 2.1) ** 2)) : 0
      this.u.fog.value = (1.42 + plume + .07 * Math.sin(d*.78 + waterTime*.13)) / this.visibility
    }
    this.u.depth.value = d
    if (this.site.id === 21) {
      const clock = visitTime + this.u.visit.value.y
      const offset = camera.position.y + 10 - .26*Math.sin(.71*camera.position.x+.43*clock)
      this.u.fog.value = (1.96 + .72*Math.exp(-((offset/.91)**2))) / this.visibility
    }
    // Under the cloud it is night at noon. Only the place of the lens
    // decides, so a replay can cross the layer either way or start in it.
    if (this.cloud) this.u.dusk.value = mix(1, this.evening, daylightLeft(this.cloud, -camera.position.y))
    // Use the same optical path for silhouettes and skylight, with a
    // shorter transition over Amed's shallower slope.
    const optics = this.deepReef ?? this.site
    if (this.deepReef) {
      optics.vis = mix(this.visibility, this.deepReef.deepVis, .94 * smooth((d - 19) / (optics.id === 28 ? 21 : 32)))
      this.u.fog.value = 1.96 / optics.vis
    }
    const { fade, gloom } = daylight(optics, d)
    this.u.fade.value = 1 - (1 - 0.5 * this.u.dusk.value) * (1 - fade)
    this.u.gloom.value = gloom
    // The crew brings a lamp up as the last of the day goes, sooner in a
    // green lake than in a clear sea and sooner still in a roofed cave. It
    // finds the diver against the dark.
    const left = (1 - .77 * this.u.fade.value) * (1 - gloom)
    const from = Math.max(roofed(this.site) ? .5 : 0, .36 + .2 * smooth((30 - this.site.vis) / 14))
    this.u.crewLight.value = this.hue ? smooth((from - left) / .26) : 0
    // Clear seas turn from cyan to a deep blue on the way down, green water
    // to a dark green. The distance to the lens has nothing to do with it.
    if (this.hue) {
      const { tint, abyss, loss } = this.hue, down = Math.max(0, d - 4), clear = clarity(this.site)
      // An eye or a camera that has settled on clear water by day exposes for
      // it. That takes the first metres, and nobody in the air sees it.
      const lens = camera.position.y < 0 ? Math.max(smooth(d / 5), this.adapted) : smooth(d / 5)
      const gain = 1 + .44 * clear * lens * (1 - smooth(this.u.dusk.value / .5))
      this.u.tint.value.setRGB(tint.r * Math.exp(-loss.x * down), tint.g * Math.exp(-loss.y * down), tint.b * Math.exp(-loss.z * down)).multiplyScalar(gain)
      // The light that comes back from below has crossed the same water.
      this.u.abyss.value.setRGB(abyss.r, abyss.g * Math.exp(-.42 * clear * loss.y * down), abyss.b).multiplyScalar(gain)
      // The palette of the gear and the reef was mixed for blue water.
      this.u.waterStain.value.set(1 - gain, 1 - gain, 1 - gain * Math.exp(-loss.z * down))
    }
    this.back.position.copy(camera.position)
    this.top.position.set(camera.position.x, .065 + crest, camera.position.z)
    const plane = this.top.material.uniforms.planeHeight
    if (plane) plane.value = this.top.position.y
    // The image of the surface goes with the clear water in front of it. This
    // is the same curve as in windowView, and it stops below half a display
    // step, so nothing changes on the frame that no longer draws the ceiling.
    this.top.visible = !!(this.site.pool || this.site.indoor) || (d - .4) * this.u.fog.value * .8 < 4.1
  }
  laminate(color, stripe, race, taras = false) {
    const key = 'fin-' + [color, stripe, race, taras].join('-')
    if (!this.mats.has(key)) {
      this.mats.set(
        key,
        new T.ShaderMaterial({
          side: T.DoubleSide,
          defines: taras ? { FIN_LAMINATE: 1, TARAS: 1 } : { FIN_LAMINATE: 1 },
          vertexShader: vertex,
          fragmentShader: bodyFragment,
          uniforms: {
            ...this.u,
            base: { value: vec(color) },
            stripe: { value: vec(stripe) },
            ...(taras ? tarasPrint() : {}),
            race: { value: +race },
            shine: { value: 0.55 },
            glow: { value: 0.33 },
            pattern: { value: 0 },
          },
        }),
      )
    }
    const material = this.mats.get(key)
    // The monofin is built lazily on its first stroke, after the horizon.
    this.shelfLight?.attach(material)
    this.diveLights?.attach(material)
    this.settled?.(material)
    return material
  }
  mat(color, shine = 0.44, glow = 0, pattern = 0) {
    const key = [color, shine, glow, pattern].join('-')
    if (!this.mats.has(key))
      this.mats.set(
        key,
        new T.ShaderMaterial({
          uniforms: {
            ...this.u,
            base: { value: vec(color) },
            shine: { value: shine },
            glow: { value: glow },
            pattern: { value: pattern },
          },
          side: T.DoubleSide,
          vertexShader: vertex,
          fragmentShader: bodyFragment,
        }),
      )
    const material = this.mats.get(key)
    this.shelfLight?.attach(material)
    this.diveLights?.attach(material)
    this.settled?.(material)
    return material
  }
  reefMaterial(sandBank = false) {
    // Triplanar weights already reject edge-on projections. Keep the
    // extra grazing samples for the close sand shelf only.
    const texture = sceneImage('assets/stone.webp',
      { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, anisotropy: sandBank ? 2 : 1 }, () => this.onLoad?.())
    const material = new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: { ...this.u, stone: { value: texture } },
      defines: sandBank ? { SAND_BANK: 1 } : {},
      vertexShader: vertex,
      fragmentShader:
        common + surfaceLight + limestone +
        `
   varying vec3 P,N;
   #ifdef SAND_BANK
   uniform vec4 visit;
   #endif
   #ifdef CLIFF_LIGHT
   varying float access;
   #endif
   ${lipCover}
   #ifdef WALL_GROWTH
   varying vec2 vUv;
   #endif
   #ifdef COVE_FLOOR
   varying vec2 vUv;
   ${reefCover}
   #endif
   void main(){
     #ifdef COVE_FLOOR
     float edge=max(length(P-cameraPosition),max(abs(P.x),abs(P.z)));
     vec3 viewRay=normalize(P-cameraPosition);
     if(edge>=15.4){
       gl_FragColor=vec4(underwater(viewRay),1.);
       return;
     }
     #endif
     vec3 n=normalize(N);
     // From inside a sinkhole we see the reverse of the wall grid.
     // Its ledges must receive skylight on the same side as the boulders.
     if(!gl_FrontFacing)n=-n;
     vec3 facing=n;
     #if (defined(REEF_CREST) && !defined(SUBMERGED_REEF)) || defined(REEF_DEN)
     // Smoothed corners hide how steep a fold is, and the stone would run
     // down it in streaks. Project along the true face here, at arm's length.
     vec3 fold=normalize(cross(dFdx(P),dFdy(P)));
     facing=normalize(mix(n,dot(fold,n)<0.?-fold:fold,.8));
     #endif
     #ifdef DAHAB_RIM
     // Rows of a tall wall shear past each other, and the smooth normal does
     // not know. Lay the stone on along the true face.
     vec3 fold=normalize(cross(dFdx(P),dFdy(P)));
     facing=normalize(mix(n,dot(fold,n)<0.?-fold:fold,.8));
     #endif
     vec3 albedo=stoneAlbedo(P,facing);
     #ifdef DAHAB_RIM
     // Twenty metres off, the pores are gone and the ledges carry the wall.
     float remote=smoothstep(6.,17.,length(P-cameraPosition));
     if(remote>0.){
       vec3 ledges=stoneAlbedo(P*.21+7.3,facing);
       albedo=mix(albedo,ledges*(.35+1.5*ledges.g),.66*remote);
     }
     #endif
     #if defined(BED_REEF) && !defined(COVE_FLOOR)
     #ifdef LIVING_ROCK
     // The crust keeps to the face of the rock, whatever its pores do.
     if(grownCover(P.y)>0.)reefCrust(P,n,0.);
     #endif
     // Pits and ridges in the stone turn away from the light or towards it.
     // Without them a face is one flat patch, and white in the sun.
     // Smooth lumps a hand wide with smaller ones on them. The picture of the
     // stone itself is too fine for this and glitters from pixel to pixel.
     vec3 side=abs(n);
     vec2 pore=side.y>max(side.x,side.z)?P.xz:side.x>side.z?P.zy:P.xy;
     float pits=1.-smoothstep(4.,13.,length(P-cameraPosition));
     float height=pits>0.?.066*noise(pore*7.3+2.)+.024*noise(pore*21.+5.):0.;
     vec3 reliefX=dFdx(P),reliefY=dFdy(P),slopeX=cross(reliefY,n),slopeY=cross(n,reliefX);
     float cell=dot(reliefX,slopeX);
     vec3 pitted=pits*sign(cell)*(dFdx(height)*slopeX+dFdy(height)*slopeY)/max(.0000001,abs(cell));
     pitted*=1./(1.+1.3*length(pitted));
     n=normalize(n-pitted);
     facing=normalize(facing-pitted);
     #endif
     float diffuse=.66+.39*n.y+.21*n.x;
     vec3 paint=mix(vec3(.49,.89,.91),tint,.25);
     #ifdef SAND_BANK
     // Pale sand returns a substantial amount of light onto the bank's
     // near-vertical faces. Keep the undercuts shaded.
     float dapples=caustic(P)*exp(min(0.,P.y)*.119)*(.29+.71*smoothstep(-.57,.54,n.y))*(.28+.84*visit.z);
     #else
     float dapples=caustic(P)*exp(min(0.,P.y)*.073)*(.13+.87*smoothstep(-.09,.71,facing.y));
     #endif
     vec3 col=albedo*paint*(.79+dapples*1.48)*diffuse;
     #if defined(BED_LAVA) || defined(BED_CAVE) || defined(BED_KARST) || defined(BED_REEF) || defined(BED_SHELF) || defined(BED_CHALK) || defined(BED_TUFF)
     ${rockLight}
     #endif
     #ifdef CLIFF_LIGHT
     #ifdef WALL_GROWTH
     // Slate and ochre on the fans, sulphur and violet on the tubes.
     // Depth, lamps and water stain apply to the whole face afterwards.
     if(vUv.x>.5){
       vec3 skin=vUv.x<1.5?mix(vec3(.63,.13,.08),vec3(.91,.57,.24),vUv.y)
                           :mix(vec3(.43,.22,.42),vec3(1.,.64,.16),vUv.y);
       col=skin*(.42+.68*lit+.38*dapples)*(.67+.42*max(0.,n.y))*(.59+.74*grain);
     }
     #endif
     // At a silhouette some MSAA samples lie beyond a thin triangle.
     // Extrapolated negative shelter would flip the exposure correction
     // into a bright speck even through many metres of water.
     col*=clamp(access,0.,1.15);
     #endif
     #if (defined(REEF_CREST) && !defined(SUBMERGED_REEF)) || defined(REEF_DEN)
     #ifdef LIVING_ROCK
     // Where corals cover all of the stone nothing is left to dye.
     float bare=1.-grown;
     #else
     const float bare=1.;
     #endif
     if(bare>0.){
     // Pink coralline algae and dull ochre crusts take the green off the stone.
     vec2 crusts=P.xz+P.y*vec2(.71,.53);
     vec2 growth=vec2(noise(crusts*3.1),noise(crusts*14.3+3.));
     float crust=smoothstep(.36,.72,.5*(growth.x+growth.y));
     vec3 dye=mix(vec3(1.34,.91,1.00),vec3(1.30,1.06,.80),smoothstep(-.42,.42,growth.y-growth.x));
     col*=mix(vec3(1.04,.98,.96),dye*(.78+.40*growth.y),bare*crust*(.35+.65*smoothstep(-.3,.6,facing.y)));
     }
     // Where the ripples focus on pale stone, the light rolls off before white.
     float peak=max(.72,max(col.r,max(col.g,col.b)));
     col*=(.72+(peak-.72)/(1.+2.3*(peak-.72)))/peak;
     #endif
     #ifdef BED_CAVE
     // A lamp finds the stone itself, and not what daylight left of it.
     float reached=wallLight(P.y);
     #ifdef SKYLIGHT
     // The sun falls through the round roof and lands beside the rock pile.
     vec2 aside=P.xz-vec2(-.3+.19*P.y,-.25);
     col*=1.55+1.1*exp(-.4*dot(aside,aside));
     #endif
     // The hour reaches a cave only through its opening.
     float night=smoothstep(.55,1.,dusk);
     reached*=(1.-.3*smoothstep(0.,.5,dusk))*(1.-.97*night);
     ownLight=(.69*max(0.,1.-reached)*lamp(P))*col+1.25*night*farTorch(n,P,17.)*vec3(1.22,.94,.84)*mix(vec3(dot(albedo,vec3(.3,.5,.2))),albedo,.5);
     col*=reached;
     #endif
     #ifdef SAND_BANK
     {
     // The shallow apron is sand, with small pockets left on the
     // tops of the steps underneath. The underhangs stay bare.
     float grit=noise(P.xz*1.53);
     float ledge=1.-smoothstep(1.65,3.8,-P.y-.85*grit);
     float settled=smoothstep(.51,.91,facing.y+.28*(grit-.5))*(1.-smoothstep(4.,13.,-P.y));
     float sand=max(ledge*smoothstep(-.18,.36,facing.y),settled*.83);
     float groove=P.z*26.+sin(P.x*1.3+P.z)*2.1+noise(P.zx*.83)*5.;
     float ribbon=sin(groove)*(1.-smoothstep(.83,3.12,fwidth(groove)));
     float grain=(noise(P.xz*42.)-.5)*(1.-smoothstep(.014,.044,length(fwidth(P))));
     vec3 sugar=vec3(.57,.74,.69)*(.92+.095*ribbon+.58*dapples) * (1.+.27*grain);
     #ifdef CLIFF_LIGHT
     sugar*=clamp(access,0.,1.15);
     #endif
     float flutes=noise(P.xz*.54+P.y*.12);
     float bed=abs(sin(P.y*3.1+.84*grit+1.5*flutes));
     float cut=(1.-smoothstep(.05,.35,bed))*smoothstep(.16,.64,flutes);
     float shade=1.-.33*cut-.27*(1.-smoothstep(-.82,.03,n.y));
     col=mix((.8+.47*albedo)*col*vec3(.89,.99,.98)*shade,sugar,sand);
     // Chalk has a warm cast within arm's reach. The red disappears
     // first with distance. Soften the highlights on the pale flats
     // as a group so they keep their texture under bright caustics.
     float nearStone=1.-smoothstep(1.5,12.,length(P-cameraPosition));
     float buff=nearStone*(1.-smoothstep(5.,18.,-P.y));
     col*=mix(vec3(1.,.92,.99),vec3(1.16,.83,.78),buff)*(.72+.27*visit.z);
     col*=mix(vec3(.7,.87,.94),vec3(1.12,1.,.98),flutes);
     // White sand reflects cool skylight up into the chambers. The
     // opposite lip receives direct light through the throat. Keep it
     // directional even where scattered light has erased the fine grain.
     vec2 entry=P.xz+P.y*sunSlope;
     vec2 edge=entry+min(-P.y,10.)*sunSlope;
     float throat=length(edge/vec2(12.5,17.5));
     float opening=1.-smoothstep(.86,1.21,throat-.49*ledge);
     float sunward=smoothstep(-.24,.69,dot(facing,vec3(-.46,.76,-.46)));
     float highSky=(1.-smoothstep(12.,26.,-P.y))*visit.z*(1.-smoothstep(.04,.59,dusk));
     float beam=opening*sunward*(.36+.95*openPatch(entry));
     float steep=1.-smoothstep(-.48,.25,facing.y);
     vec3 ambient=mix(vec3(.68,.83,.91),vec3(.38,.54,.68),steep);
     vec3 reflected=vec3(.94,.71,.48)*beam*(.9+.54*sand);
     col*=mix(vec3(1.),ambient+reflected,highSky);
     float peak=max(col.r,max(col.g,col.b));
     float over=max(0.,peak-.55);
     col*=(1.-over/(peak+.001)*over/(over+.5));
     }
     #endif
     #ifdef COVE_FLOOR
     float range=length(P-cameraPosition);
     float close=1.-smoothstep(3.,8.,range);
     float growth;
     vec3 body=reefCover(albedo,P,n,range,growth);
     // Dim, green light from every side, more of it from above, and the
     // sun that the moving canopy lets through. None of it reaches the
     // cracks between the stones.
     float shelter=min(1.25,vUv.x)*(.80+.36*smoothstep(.25,.62,growth)*close+.22*(1.-close));
     vec3 around=mix(abyss*1.1+tint*.15,mix(vec3(.70,.86,.77),tint,.2),smoothstep(-.7,1.,n.y));
     // Close to the lens the reef shows its own colours, as the animals do.
     around=mix(around,vec3(.40,.385,.35)*(around.g+around.b),.75*(1.-smoothstep(.6,2.7,range)));
     float direct=max(0.,dot(n,vec3(-.5108,.6915,-.5108)));
     // Most of the reef is turned away from the sun or shaded.
     if(direct>.02)direct*=sunPatch(P)*(.42+1.25*(range<11.?caustic(P):.22));
     vec3 beams=vec3(1.62,1.62,1.32)*exp(-.043*max(0.,-P.y))*direct;
     // Local materials.
     col=body*(around*pow(shelter,1.3)*1.48*(1.-.5*smoothstep(.5,1.,dusk))+beams*shelter*(1.-smoothstep(.1,.8,dusk)));
     // Light from the lens has crossed little water. It brings back the
     // reds and golds that the sea has filtered from the daylight.
     if(dusk>.42)col+=body*lamp(P)*vec3(1.55,1.32,1.12)*shelter*(.3+.7*max(0.,-dot(n,viewRay)));
     #endif
     #ifdef COVE_FLOOR
     float blend=edge>7.5?smoothstep(7.5+noise(.53*P.xz)*1.6,15.4,edge):0.;
     #ifdef FOREST_LIGHT
     dissolved=blend;
     blend=0.;
     #endif
     #endif
     col*=1.-.86*fade;
     // The eye that has settled on clear water finds the pale rock in it. It
     // opens for the dim faces and in the blue further down, and hardly at all
     // for stone that lies in the sun. What is left above the range of the
     // display rolls off, with the gain that fogMix adds to everything. The
     // water takes the red and some of the green on the way from a wall some
     // metres off, so weigh each colour by what arrives.
     float settled=-min(0.,waterStain.x);
     if(settled>0.){
       float away=smoothstep(1.,7.,length(P-cameraPosition));
       vec3 arrives=vec3(1.-.55*away,1.-.16*away,1.),share=col*arrives;
       float strong=max(share.r,max(share.g,share.b));
       col*=1.+settled*mix(.8,3.,smoothstep(5.,14.,-P.y))/(1.+3.4*strong*strong);
       share=col*arrives;
       float seen=(1.+settled)*max(share.r,max(share.g,share.b)),over=max(0.,seen-.68),room=mix(.27,.78,away);
       col*=mix(1.,(seen-over+over/(1.+over/room))/max(seen,.001),min(1.,4.*settled));
     }
     vec3 rock=fogMix(col,P);
     #ifdef COVE_FLOOR
     if(blend>0.)rock=mix(rock,underwater(viewRay),blend);
     #elif !defined(SUBMERGED_REEF)
     // Both ends of the bank fade to the same ray. One lookup keeps
     // the shader compiler from inlining the entire refracted sky twice.
     float opacity=1.;
     #ifdef SAND_BANK
     // The chamber widens beyond visibility. Match the surrounding water
     // before the last row of the bank leaves the view frustum.
     float rimNoise=noise(P.xz*.47)*2.8;
     // Let distant overhangs merge with the chamber before their
     // silhouettes end. Retain their texture on a close pass.
     float veil=smoothstep(5.,16.,length(P-cameraPosition));
     opacity=1.-smoothstep(12.4-3.8*veil+rimNoise,21.-5.8*veil+rimNoise,-P.y);
     #endif
     // The reef falls away into sunlit water at the lip. The surface and
     // cliff use the same environment there, avoiding a straight cut.
     #ifdef DAHAB_RIM
     if(P.y>-${archRimDepth}) opacity=${dahabFade};
     #else
     if(P.y>-${cliffRimDepth}){
       opacity=lipCover(P);
       #ifdef FOREST_RIM
       // At the rim the snorkeler can see the stone under the roots.
       // Keep the offshore falloff for the view from the buoy.
       float shelf=1.-smoothstep(3.5,8.,distance(cameraPosition,P));
       opacity=mix(opacity,smoothstep(.0,.12,-P.y),shelf);
       rock*=bankTint(P,shelf);
       #endif
     }
     #endif
     if(opacity<1.) rock=mix(openRay(normalize(P-cameraPosition)),rock,opacity);
     #endif
     gl_FragColor=vec4(rock,1.);
   }`,
    })
    this.rimMaterials?.add(material)
    return material
  }
  chamberMaterial(city, design, finish) {
    const [glaze, guide, pitch, rowHeight, lanes, stripeWidth, lamps] = finish
    return new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: {
        ...this.u,
        city: { value: city ? 1 : 0 },
        accent: { value: vec(design.accent) },
        glaze: { value: vec(glaze) },
        guide: { value: vec(guide) },
        moduleSize: { value: new T.Vector4(pitch, rowHeight, lanes, stripeWidth) },
        room: { value: new T.Vector4(design.radius, design.upper, lamps, design.style === 'aquarium' ? 18 : 9) },
        bands: { value: design.style === 'rings' ? 1 : 0 },
        thermal: { value: design.style === 'thermal' ? 1 : 0 },
      },
      vertexShader: vertex,
      fragmentShader:
        common +
        `
   varying vec3 P,N;
   uniform float city, bands, thermal;
   uniform vec3 accent,glaze,guide;
   uniform vec4 moduleSize,room;
   // Stencilled seven-segment numerals on the curved wall, in metres.
   float stencil(vec2 p,float n){
     if(n<0.||n>9.)return 0.;
     vec2 q=abs(p);
     bool mid=n!=0.&&n!=1.&&n!=7.;
     bool horiz=q.y>.25?(p.y>0.?n!=1.&&n!=4.:n!=1.&&n!=4.&&n!=7.):mid;
     bool vert=p.x<0.?(p.y>0.?n!=1.&&n!=2.&&n!=3.&&n!=7.:n==0.||n==2.||n==6.||n==8.):(p.y>0.?n!=5.&&n!=6.:n!=2.);
     float h=max(q.x-.23,min(abs(q.y-.49),q.y)-.054);
     float v=max(abs(q.x-.222)-.052,abs(q.y-.245)-.208);
     float d=min(horiz?h:1.,vert?v:1.);
     return 1.-smoothstep(-.009,.01+min(.026,fwidth(p.x)),d);
   }
   void main(){
     float radial=length(P.xz);
     float bearing=radial>.001 ? atan(P.z,P.x)/6.2831853 : 0.;
     vec2 uv=vec2(bearing*48.,-P.y);
     float radius=uv.y<room.y || room.w>10.?room.w:room.x;
     float tiles=floor(6.2831853*radius/moduleSize.x+.5);
     // The ledges have their own horizontal grout. Projecting their
     // edges like the shaft wall stretched one row across the entire lip.
     bool floorFace=abs(N.y)>.5;
     vec2 grid=floorFace?P.xz/moduleSize.xy:vec2(bearing*tiles,uv.y/moduleSize.y);
     vec2 width=max(vec2(.006),fwidth(grid));
     vec2 line=abs(fract(grid+.5)-.5);
     vec2 mortar=1.-smoothstep(vec2(.008)-width*.5,vec2(.008)+width*.5,line);
     float joint=max(mortar.x,mortar.y)*(1.-smoothstep(.36,.92,max(width.x,width.y)));
     float seam=1.-joint*.22;
     float variation=hash(floor(grid))-.5;
     float patches=noise(P.xz*.39+vec2(P.y*.33,P.y*.49));
     vec3 finish=glaze*(.93+.12*variation+.14*patches);
     // Short courses on the old building façades in Dubai.
     if(city>.5){
       vec2 brick=grid*vec2(.86,1.);
       brick.x+=.5*mod(floor(brick.y),2.);
       finish*=.76+.16*hash(floor(brick))+.22*noise(P.xz*4.+P.y*2.1);
     }
     float strip=abs(fract(uv.y*.2+.5)-.5)*5.;
     float guideDist=abs(fract(bearing*moduleSize.z+.5)-.5)*6.2831853*radius/max(1.,moduleSize.z);
     float vertical=moduleSize.z>0.?1.-smoothstep(moduleSize.w-.023,moduleSize.w+.023,guideDist):0.;
     float horizontal=1.-smoothstep(.021,.046,strip);
     if(!floorFace) finish=mix(finish,guide,max(vertical,horizontal)*(.88-.84*city));
     else finish=mix(finish,guide,1.-smoothstep(.17,.215,abs(radial-room.x)));
     // Warm wall washes diminish with depth. Local recessed luminaires
     // remain visible after the daylight shafts die away.
     float spill=exp(-.15*uv.y);
     float fan=pow(max(.0,cos(uv.x*.785398-.135*P.y)),6.);
     float light=.51+.29*caustic(P)+(.16+.54*fan)*spill;
     float rim=abs(uv.y-room.y);
     float occlusion=floorFace?abs(radial-room.w):rim;
     light*=1.-.36*exp(-occlusion*2.9);
     vec3 paint=finish*seam*light*(1.-fade*.38);
     float sheen=pow(max(.0,dot(reflect(normalize(P-cameraPosition),normalize(N)),normalize(vec3(.48,.79,-.38)))),24.);
     paint+=vec3(.18,.27,.31)*sheen*seam*(1.-city);
     float led=abs(fract(uv.x/12.+.96)-.5)*12.;
     float halo=exp(-strip*3.8)*(.074+.18*bands)+exp(-strip*27.)*(.18+bands*.55);
     if(!floorFace) paint+=accent*room.z*(halo+.43*exp(-led*1.45-strip*1.18));
     if(thermal>.5) paint=mix(paint,guide,horizontal*.78);
     float mark=5.*floor((uv.y+2.5)/5.);
     // Keep depth numbers beside the line. Near a shelf the inscription
     // moves below the painted rule so the lip cannot bisect a numeral.
     float high=mark-room.y;
     float offset=high>.02 && high<1.5 ? -.82 : .92;
     float azimuth=city>.5 && uv.y<room.y ? .80 : .96;
     vec2 p=vec2((fract(uv.x/12.+azimuth)-.5)*12.*max(.36,radial/7.64),mark-uv.y-offset);
     if(thermal>.5)p=(p+vec2(0.,.49))*2.2;
     float number=stencil(p-vec2(mark<10.?0.:.34,0.),mod(mark,10.));
     if(mark>=10.) number=max(number,stencil(p+vec2(.34,0.),floor(mark*.1)));
     if(mark>0.&&abs(N.y)<.5) paint=mix(paint,mix(mix(vec3(.91,.99,1.),accent,.28),vec3(.026,.18,.24),thermal),number*.87);
     gl_FragColor=vec4(fogMix(paint,P),1.);
   }`,
    })
  }
  poolMaterial() {
    this.u.laneA = { value: V(0, 20, 0) }
    this.u.laneB = { value: V(0, 20, 0) }
    return new T.ShaderMaterial({
      side: T.DoubleSide,
      uniforms: this.u,
      vertexShader: vertex,
      fragmentShader:
        common +
        `
    varying vec3 P,N;
    uniform vec3 laneA,laneB;
    float shadow(vec3 swimmer){
      float h=swimmer.y-P.y;
      vec2 pv=(P.xz-swimmer.xz-vec2(.20,.11)*h)/vec2(.19+.095*h,1.1+.064*h);
      return exp(-dot(pv,pv))*.46/(1.+.32*h);
    }
    // Integrate narrow grout across a pixel rather than hard-clipping it
    // into moving black dots on oblique distant rows.
    float mortar(vec2 grid){
      vec2 a=abs(fract(grid+.5)-.5),w=clamp(fwidth(grid),vec2(.0002),vec2(.5));
      vec2 lines=1.-smoothstep(.008-.52*w,.008+.52*w,a);
      lines*=min(vec2(1.),.019/w);
      return max(lines.x,lines.y);
    }
    float wallShadow(vec3 swimmer){
      vec3 delta=swimmer-P;
      vec2 q=(delta.xy-vec2(.06,.03))/vec2(.35,.78);
      return exp(-dot(q,q)-1.1*abs(delta.z))*.47;
    }
    void main(){
      bool floorTile=abs(N.y)>.7,sideTile=abs(N.x)>.7;
      vec2 xy=floorTile?P.xz:vec2(sideTile?P.z:P.x,P.y);
      vec2 grid=(xy+vec2(.125,0.))*4.;
      float grout=mortar(grid);
      float x=abs(P.x-1.25),end=25.-abs(P.z),side=10.5-x;
      float lane=abs(fract(P.x/2.5+.5)-.5)*2.5;
      vec2 width=max(vec2(.0004),fwidth(xy)*.64);
      float stripe=1.-smoothstep(.125-width.x,.125+width.x,lane);
      float crossbar;
      if(floorTile){
        stripe*=smoothstep(2.-width.y,2.+width.y,end);
        float tee=max(lane-.5,abs(end-2.)-.125);
        float marker=max(lane-.25,abs(end-15.)-.125);
        crossbar=min(tee,marker);
      }else{
        crossbar=max(lane-.25,abs(P.y+.30)-.125);
      }
      float edge=max(width.x,width.y);
      stripe=max(stripe,1.-smoothstep(-edge,edge,crossbar));
      if(sideTile||x>10.)stripe=0.;
      float tile=hash(floor(grid+.5));
      vec3 porcelain=mix(vec3(.60,.81,.85),vec3(.79,.93,.98),tile*.38+.23);
      vec3 paint=mix(porcelain,vec3(.018,.077,.128),stripe);
      paint=mix(paint,vec3(.28,.49,.57),grout*.56);
      float ripple=caustic(P);
      float light;
      if(floorTile){
        // A sunlit band below the lane lines, with soft displaced rope
        // shadows and a falloff where the tile planes meet.
        float rope=abs(fract((P.x-.44)/2.5)-.5)*2.5;
        light=.91-.15*exp(-rope*rope*24.)-.21*exp(-max(.0,end)*2.3);
        light*=1.-shadow(laneA)-shadow(laneB);
        light*=.64+.36*smoothstep(-.1,.88,min(end,side));
      }else{
        float exposure=.53+.16*dot(N,vec3(-.8,0.,.46));
        light=exposure+.26*smoothstep(-2.45,-.45,P.y);
        light*=.63+.37*smoothstep(.0,.74,2.5+P.y);
        light*=.64+.36*smoothstep(.0,.27,-P.y);
        if(!sideTile){
          light*=1.-wallShadow(laneA)-wallShadow(laneB);
          light*=.75+.25*smoothstep(.0,.54,side);
          float cover=1.-smoothstep(.16,.53,lane);
          light*=1.-.23*cover*exp(2.7*P.y);
        }
      }
      vec3 col=paint*vec3(.71,.97,1.)*light*(.80+.58*ripple);
      col+=vec3(.022,.086,.10)*(.5+ripple);
      gl_FragColor=vec4(fogMix(col,P),1.);
    }`,
    })
  }
}
