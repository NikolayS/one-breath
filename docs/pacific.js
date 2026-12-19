import * as T from './assets/three.module.min.js'
import { randGen } from './ocean.js'

// A compact periodic field of wind waves. Precompute elevation, its two
// spatial derivatives and crest curvature. Three scales travel at different
// speeds and headings in the shader. Only the long swell moves the buoy.
const resolution = 192
let field
function spectrum() {
  const rng = randGen(1601977)
  const n = resolution
  const px = new Float32Array(n * n * 4)
  const sx = new Float32Array(n), cx = new Float32Array(n)
  const tau = 2 * Math.PI
  let variance=0, curvature=0
  const modes=new Set()
  for(let i=0;i<62;i++) {
    const k=4+14*rng()
    const angle=(rng()+rng()-1)*1.13
    const a=Math.round(k*Math.sin(angle)), b=Math.round(k*Math.cos(angle))
    const key=a*100+b
    if(modes.has(key))continue
    modes.add(key)
    const k2=a*a+b*b
    const weight=(.25+.75*rng())/Math.pow(k2,.68)
    const phase=tau*rng()
    variance+=.5*weight*weight
    curvature+=.5*weight*weight*k2*k2
    // Separate X and Z so this needs only 2*n trig calls per harmonic.
    for(let x=0;x<n;x++){
      const u=phase+tau*a*x/n
      sx[x]=weight*Math.sin(u)
      cx[x]=weight*Math.cos(u)
    }
    for(let z=0;z<n;z++){
      const s=Math.sin(tau*b*z/n), c=Math.cos(tau*b*z/n)
      for(let x=0,j=z*n*4;x<n;x++,j+=4){
        const h=sx[x]*c+cx[x]*s, slope=cx[x]*c-sx[x]*s
        px[j]+=h
        px[j+1]+=slope*a
        px[j+2]+=slope*b
        px[j+3]+=h*k2
      }
    }
  }
  const gain=1/Math.sqrt(variance), curl=1/Math.sqrt(curvature)
  const data=new Uint8ClampedArray(px.length)
  for(let j=0;j<px.length;j+=4){
    data[j]=127.5+31.875*px[j]*gain
    data[j+1]=127.5+31.875*px[j+1]*gain/8
    data[j+2]=127.5+31.875*px[j+2]*gain/8
    data[j+3]=127.5+31.875*px[j+3]*curl
  }
  return new Uint8Array(data.buffer)
}
export function pacificWaves() {
  field ??= spectrum()
  const map = new T.DataTexture(field, resolution, resolution)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

export const windSea = `
uniform sampler2D windField;
vec4 sampleWind(vec2 p){
  return (texture2D(windField,p)-.5)*vec4(8.,402.124,402.124,8.);
}
vec3 windSea(vec2 p) {
  mat2 turn=mat2(.8415,.5403,-.5403,.8415);
  vec3 broad=sampleWind((p+t*vec2(-.148,1.596))/13.25).rgb;
  vec3 shortWave=sampleWind((turn*p+t*vec2(.092,.918))/4.69).rgb;
  broad.yz/=13.25;
  shortWave.yz=shortWave.yz*turn/4.69;
  float wind=.59+.46*swellExposure;
  return (.023*broad+.0058*shortWave)*wind;
}
vec2 windRipple(vec2 p) {
  mat2 wind=mat2(.693,-.721,.721,.693);
  vec4 fine=sampleWind((wind*p+t*vec2(-.065,.51))/1.51);
  return (fine.yz*wind)*.00172*(.73+.37*swellExposure);
}
// At a grazing angle the texture footprint becomes so long that the waves
// would dissolve into a flat stripe. Keep the colouring of the last few
// crests by evaluating broader, advected packets in angular space.
vec3 offshoreWave(vec3 c,vec3 ray,float range){
  float fadeIn=smoothstep(8.,19.,range);
  float fadeOut=1.-smoothstep(48.,96.,range);
  vec2 p=ray.xz*(10.+32.*(1.-exp(-range*.028)));
  vec4 band=texture2D(windField,(p+vec2(.17,1.81)*t)/22.,-.85);
  vec4 crossSea=texture2D(windField,(p.yx+vec2(.73,-.16)*t)/17.,-.65);
  float lift=(band.r-.5)*1.47+(crossSea.r-.5)*.54;
  float spray=smoothstep(.246,.392,lift)*(.21+.49*crossSea.a);
  float shade=(band.b-.5)*1.51+(crossSea.g-.5)*.64;
  vec3 sea=vec3(.195,.348,.401)*(1.+shade);
  sea=mix(sea,vec3(.824,.912,.96),spray*swellExposure);
  return mix(c,sea*(1.-.74*dusk),fadeIn*fadeOut*.77);
}
`

// Horizontal eye offset in units of each virtual shoreline's radius.
// The wet rocks and seawall read closer than the skyline. Shores uses a
// single continuous plate for the pier and bluffs. These radii match the
// apparent scale of the artwork, not the survey grid. The smooth limit also
// keeps spectator cameras inside both cylinders at any zoom.
export function coastalView(out, id, position) {
  const { x, z } = position
  const near = id === 30 ? 155 : id === 70 ? 248 : 365
  const far = id === 31 ? near : id === 70 ? 810 : 655
  const limit = 25 * (x * x + z * z)
  const a = 1 / Math.sqrt(near * near + limit)
  const b = 1 / Math.sqrt(far * far + limit)
  return out.set(x * a, z * a, x * b, z * b)
}

// La Jolla. Treat each headland as a separate silhouette on a common sky.
export const pacificSky = `
uniform vec4 coastalEye;
// Intersect both unit cylinders in the horizontal plane. The perpendicular
// offset is the sine of the azimuth correction. The remaining horizontal
// distance controls angular height. A sea-level ray stays at sea level.
vec4 shoreAngles(vec3 ray, float lon, float lat){
  vec4 base=vec4(lon,lat,lon,lat);
  if(abs(lat)>.42||abs(lon)>2.46)return base;
  float horizontal=length(ray.xz);
  vec2 forward=ray.xz/max(.0001,horizontal);
  vec2 right=vec2(-forward.y,forward.x);
  mat2 offsets=mat2(coastalEye.xy,coastalEye.zw);
  vec2 side=right*offsets;
  vec2 range=sqrt(max(vec2(.94),1.-side*side))-forward*offsets;
  vec2 bearing=lon+asin(side);
  vec2 elevation=atan(ray.y*range,vec2(horizontal));
  return vec4(bearing.x,elevation.x,bearing.y,elevation.y);
}

vec3 coastalAir(vec3 ray, float lat) {
  float high=smoothstep(-.045,.258,lat);
  vec3 haze=mix(vec3(.643,.753,.857),vec3(.447,.658,.896),high);
  if(lat>.18)haze=mix(haze,overhead(ray,lat),smoothstep(.18,.47,lat));
  float solar=max(0.,dot(normalize(ray),normalize(vec3(-.62,.49,-.62))));
  haze+=vec3(.245,.209,.146)*pow(solar,15.);
  vec3 distantSea=vec3(.267,.41,.544)+.05*solar;
  return mix(distantSea,haze,smoothstep(-.002,.001,lat));
}

// Cut out only the diffuse blue sky. This keeps the cypress, hotel roof
// and the pier distinguishable across the two horizons.
float coastalSilhouette(vec3 photo, float ridge){
  float blue=smoothstep(.17,.256,photo.b-photo.r)*smoothstep(.06,.105,photo.b-photo.g);
  return 1.-blue*smoothstep(.759,.846,photo.b)*smoothstep(-23.,-8.,ridge);
}

// Breaking water initially runs along the reef. Once the crest has spent
// itself, a lower, slower band drains away towards the next incoming wave.
vec3 breaker(vec3 c,float lon,float lat,float shore,float rock){
  if(shore<=0.||lat>.03||lat<-.016)return c;
  float reef=noise(vec2(8.6*lon,.15*t));
  float sweep=lon*12.+.55*sin(lon*13.)-1.47*t;
  float packet=smoothstep(.15,.8,reef+.16*sin(.58*t-8.*lon));
  float peak=pow(.5+.5*cos(sweep),3.);
  float h=(.0014+peak*(.004+.012*rock))*packet;
  vec2 uv=vec2(lon*114.,lat*356.);
  float fleck=noise(uv+vec2(t*1.2,-1.8*t));
  float lace=noise(uv*2.4+vec2(-t*1.4,t*1.1));
  float froth=1.-smoothstep(h-.0016,h+.0019,lat+.0032*(fleck-.4));
  froth*=smoothstep(-.005,-.001,lat)*(.17+.58*packet+.23*peak);
  float outflow=lat+.0017+.002*sin(sweep+1.54)+.002*fleck;
  froth+=.63*packet*(1.-smoothstep(.0,.003,abs(outflow)))*lace;
  float mist=peak*rock*packet*(1.-smoothstep(0.,.012,max(0.,lat-h)))*.35;
  return mix(c,vec3(.9,.943,.98),clamp((froth*(.51+.56*lace)+mist)*shore,0.,.94));
}

vec3 pacificSky(vec3 ray,float lon,float lat){
  vec3 sky=coastalAir(ray,lat);
  vec3 c=sky;
  vec4 sight=shoreAngles(ray,lon,lat);
  lon=sight.z;
  lat=sight.w;
  bool cove=nearShore.x<.6, casa=nearShore.x>2.;
  // Two overlapping views from offshore. The pier sits in front of the
  // sandstone bluffs. The low village continues towards the point.
  float headlandX=cove?-.66:casa?-.73:.68;
  float width=cove?2.23:casa?1.5:1.29;
  float northWidth=cove?1.25:casa?.90:1.57;
  float pier=1.+(lon-headlandX-.065)/northWidth;
  float village=(lon-headlandX+.103)/width;
  float coastMask=0.;
  if(offshore>.5&&lat<.29&&lat>-.037){
    if(village>0.&&village<1.){
      float fall=smoothstep(.84,1.,village);
      float h=lat*2172./width;
      float y=652.-h*(1.+.63*fall);
      vec3 backPhoto=texture2D(outlook,vec2(village,1.-clamp(y,370.,706.)/724.)).rgb;
      float atmosphere=.10+.12*fall;
      float cover=(1.-smoothstep(.962,1.,village))*smoothstep(.0,.049,village);
      float ridge=69.+75.*smoothstep(.015,.238,village)*(1.-smoothstep(.74,1.,village));
      cover*=coastalSilhouette(backPhoto,652.-y-ridge)*(1.-smoothstep(198.,268.,h));
      cover*=smoothstep(-.022,-.002,lat);
      c=mix(c,backPhoto,cover*(1.-atmosphere));
      coastMask=max(coastMask,cover);
    }
    if(pier>0.&&pier<1.){
      float right=smoothstep(.74,1.,pier);
      float h=lat*2172./northWidth;
      float y=300.-h*(1.+1.67*right);
      vec3 cliffs=texture2D(outlook,vec2(pier,1.-clamp(y,4.,356.)/724.)).rgb;
      float merge=lon-headlandX+1.03*lat+.013*(noise(vec2(lon*134.,lat*212.))-.5);
      float cover=smoothstep(.0,.054,pier)*(1.-smoothstep(-.005,.003,merge));
      float ridge=48.+128.*smoothstep(.025,.312,pier);
      cover*=coastalSilhouette(cliffs,300.-y-ridge)*(1.-smoothstep(224.,286.,h));
      cover*=smoothstep(-.024,-.002,lat);
      c=mix(c,cliffs,cover);
      coastMask=max(coastMask,cover*smoothstep(.48,.56,pier));
    }
  }
  c=breaker(c,lon,lat,coastMask,0.);
  lon=sight.x;
  lat=sight.y;
  // Keep the cove close enough to read its stairway. The line outside
  // Children's Pool looks across open water to the arc of the breakwater.
  if(loaded>.5&&(cove||casa)&&lat<.31&&lat>-.04){
    float span=cove?1.53:.54;
    float u=.5+lon/span;
    if(u>.003&&u<.997){
      float h=lat*1774./span;
      float datum=cove?mix(269.,279.,smoothstep(.0,.23,u)*(1.-smoothstep(.74,1.,u)))
                     :mix(814.,837.,smoothstep(.04,.45,u)*(1.-smoothstep(.93,.955,u)));
      float y=datum-h;
      vec3 frontPhoto=texture2D(coast,vec2(u,1.-clamp(y,casa?617.:3.,casa?878.:330.)/887.)).rgb;
      float cover=smoothstep(.012,.022,u)*(1.-smoothstep(.97,.986,u));
      // Colour separation only near the silhouette, so the sunlit beach
      // and wet shadows in the caves keep their native contrast.
      float blue=smoothstep(.115,.22,frontPhoto.b-frontPhoto.r)*smoothstep(.032,.093,frontPhoto.b-frontPhoto.g);
      if(cove&&u>.89)blue=max(blue,smoothstep(.73,.845,frontPhoto.b)*smoothstep(.04,.1,frontPhoto.b-frontPhoto.r));
      cover*=1.-blue*smoothstep(4.,33.,h);
      cover*=smoothstep(.0,12.,y-(casa?615.:1.)+noise(vec2(u*437.,h*.28))*5.);
      cover*=smoothstep(-.021,-.002,lat);
      frontPhoto=mix(frontPhoto,sky,casa?.13:.042);
      float rock=casa?smoothstep(.39,.57,u):1.-smoothstep(.36,.46,u)*(1.-smoothstep(.58,.71,u));
      c=mix(c,breaker(frontPhoto,lon,lat,1.,rock),cover);
    }
  }
  float warm=smoothstep(0.,.57,dusk);
  c=mix(c,c*vec3(1.13,.698,.498)+vec3(.072,.021,.04),warm);
  return mix(c,c*vec3(.071,.20,.358)+vec3(.005,.022,.073),smoothstep(.56,1.,dusk));
}
`
