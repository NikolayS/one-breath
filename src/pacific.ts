import * as T from 'three'
import { randGen } from './ocean.ts'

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

// Horizontal eye offset in units of each virtual shoreline's radius.
// The wet rocks and seawall read closer than the skyline. At Shores,
// shoreAngles scales the pier against the nearer park. These radii match the
// apparent scale of the artwork, not the survey grid. The smooth limit also
// keeps spectator cameras inside both cylinders at any zoom.
export function coastalView(out, id, position, distance = 365) {
  const { x, z } = position
  const near = id === 30 ? 155 : id === 70 ? 248 : distance
  const far = id === 31 ? near : id === 70 ? 810 : 655
  const limit = 25 * (x * x + z * z)
  const a = 1 / Math.sqrt(near * near + limit)
  const b = 1 / Math.sqrt(far * far + limit)
  return out.set(x * a, z * a, x * b, z * b)
}

// The Cove has a dedicated 2172 × 724 panorama. Point La Jolla and
// the cave mouths overlap a separate, more distant line of hills.
export const coveHorizon = 497 / 724
export const coveBearing = -.214
export const coveSpan = 1.24

// La Jolla. Treat each headland as a separate silhouette on a common sky.
export const pacificSky = `
const float coveSpan = ${coveSpan};
uniform vec4 coastalEye;
uniform vec4 pierView;
bool atShores(){ return pierView.z>0.; }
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
  if(atShores()){
    // Register both ends of the research pier (pixels 154 and 1138).
    // The pier is over a kilometre away. Foreground sand and bluff move
    // faster during a swim. Preserve the common sea-level datum.
    float tip=pierView.x, base=pierView.y;
    float u=smoothstep(base-.04,base+.61,bearing.y);
    float scale=mix(pierView.z,1.,u);
    float a=lon+asin(side.y*scale);
    float span=base-tip;
    float k=(a-tip)/span;
    float photo=mix(.071,.524,k);
    if(a>base){
      // Match the derivative at the landward end. Bound the horizontal
      // magnification of the houses and let the village take over sooner.
      float x=a-base;
      photo=.524+.573*x+(.453/span-.573)*.038*(1.-exp(-x/.038));
    }
    float coord=.745+(photo-1.)*1.57;
    float aspect=mix(.00254*pierView.w/pierView.z,.94+(pierView.w-306.)*.00076,u);
    float h=atan(ray.y*mix(1.,range.y,scale)*aspect,horizontal);
    return vec4(bearing.x,elevation.x,coord,h);
  }
  return vec4(bearing.x,elevation.x,bearing.y,elevation.y);
}

// Overlap the tree-covered slopes, including their night lights.
float villageStart(){ return atShores()?.174:.103; }
// Shared with the reflected sky and the lights. Across the bay the
// research pier subtends a much smaller angle than it does at the Shores.
vec3 pacificLayout(bool cove,bool casa) {
  return cove?vec3(-.946,1.78,1.184):casa?vec3(-.73,1.5,.90):vec3(.68,1.29,1.57);
}
float northShore(float lon,vec3 coastSize,bool cove){
  float x=1.+(lon-coastSize.x-.065)/coastSize.z;
  if(!cove)return x;
  // The pier meets the beach at 52.4% of the strip. Ease into a
  // near-linear map beyond it to keep the houses from stretching.
  float r=max(0.,x-.262);
  return 2.*min(x,.262)+.59*r+.04058*(1.-exp(-34.75*r));
}
vec3 coastalAir(vec3 ray, float lat) {
  float high=smoothstep(-.045,.258,lat);
  vec3 haze=mix(vec3(.643,.753,.857),vec3(.447,.658,.896),high);
  if(lat>.065)haze=mix(haze,overhead(ray,lat),smoothstep(.065,.50,lat));
  // A low marine layer over open water. Fade its wisps out towards the
  // inland slopes. Project in world space to keep the wrap continuous.
  if(lat<.19 && lat>.0) {
    // A horizontal slice of directional noise hardly changes with
    // elevation near the horizon. Give the wisps their own vertical
    // coordinate so the layer breaks into low banks instead of pillars.
    vec2 uv=ray.xz*5.1+vec2(.013*t,0.);
    float lift=.026+.027*noise(uv);
    float wisp=noise(uv*1.76+vec2(9.,34.)*lat);
    float edge=lat-lift+.013*(wisp-.5);
    float veil=(1.-smoothstep(.0,.066,abs(edge)))*smoothstep(.0,.021,lat);
    haze+=vec3(.087,.071,.048)*veil*(.69+.42*wisp)*smoothstep(-.75,.3,ray.z);
  }
  float solar=max(0.,dot(normalize(ray),normalize(vec3(-.62,.49,-.62))));
  haze+=vec3(.245,.209,.146)*pow(solar,15.);
  vec3 distantSea=(atShores()?vec3(.272,.427,.453):vec3(.267,.41,.544))+.05*solar;
  // Look along a low swell through the marine layer. Vary the
  // separation of the distant crests with the elevation of the ray.
  if(lat<.004){
    float range=atan(lat*35.);
    float lift=noise(ray.xz*34.+vec2(1.3,3.8)*range+.18*t);
    float wind=noise(ray.xz*88.+vec2(1.4,-.3)*lift+vec2(7.3,1.2)*range-.24*t);
    float waves=noise(ray.xz*117.+vec2(1.7*wind+range*6.,lift+range*15.-.40*t));
    float veil=smoothstep(-.055,.0,lat);
    distantSea*=1.+(.09*(lift-.5)+.118*(wind-.5)+.29*(waves-.5))*(1.-.36*veil);
    distantSea=mix(distantSea,haze,.16*veil);
    lat+=.0011*(lift-.5)+.00053*(waves-.5);
  }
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

// The park faces eastward rays. Register the station north of the
// training line. Moving out to the canyon makes the same beach recede.
// Keep the surf line level as it runs behind the rounded headlands.
vec2 beachPixel(vec2 sight){
  float distance=pierView.w+96.;
  float bearing=sight.x+atan(83.,distance);
  float scale=distance*(2172./292.);
  // Let the two ends of Mount Soledad descend into the distant
  // hillside. Keep the station, hotel and beach at their own scale.
  float x=1086.+scale*bearing;
  float h=scale*tan(sight.y);
  float shoulder=.32*(1.-smoothstep(0.,372.,x))+.72*smoothstep(1500.,2150.,x);
  return vec2(x,724.*nearShore.y-h*(1.+shoulder*smoothstep(101.,290.,h)));
}
vec3 pacificSky(vec3 ray,float lon,float lat){
  vec3 sky=coastalAir(ray,lat);
  vec3 c=sky;
  vec4 sight=shoreAngles(ray,lon,lat);
  lon=sight.z;
  lat=sight.w;
  bool cove=!atShores()&&nearShore.x<.6, casa=nearShore.x>2.;
  // Two overlapping views from offshore. The pier sits in front of the
  // sandstone bluffs. The low village continues towards the point.
  vec3 layoutData=pacificLayout(cove,casa);
  float headlandX=layoutData.x,width=layoutData.y,northWidth=layoutData.z;
  float pier=northShore(lon,layoutData,cove);
  float village=(lon-headlandX+villageStart())/width;
  float coastMask=0.;
  if(offshore>.5&&lat<.29&&lat>-.037){
    if(village>0.&&village<1.){
      float fall=smoothstep(.84,1.,village);
      float h=lat*2172./width*(cove?1.47:1.);
      float y=652.-h*(1.+.63*fall);
      vec3 backPhoto=texture2D(outlook,vec2(village,1.-clamp(y,370.,706.)/724.),-.65).rgb;
      float atmosphere=(cove?.21:.10)+.12*fall;
      float cover=(1.-smoothstep(.962,1.,village))*smoothstep(.0,.049,village);
      float ridge=69.+75.*smoothstep(.015,.238,village)*(1.-smoothstep(.74,1.,village));
      cover*=coastalSilhouette(backPhoto,652.-y-ridge)*(1.-smoothstep(198.,268.,h));
      cover*=smoothstep(-.022,-.002,lat);
      c=mix(c,backPhoto,cover*(1.-atmosphere));
      coastMask=max(coastMask,cover);
    }
    if(pier>0.&&pier<1.){
      float right=smoothstep(.74,1.,pier);
      float h=lat*2172./northWidth*(cove?1.87:1.);
      float y=300.-h*(1.+(atShores()?.47:cove?.17:1.67)*right);
      vec3 cliffs=texture2D(outlook,vec2(pier,1.-clamp(y,4.,356.)/724.),-.79).rgb;
      float merge=lon-headlandX+1.03*lat+.013*(noise(vec2(lon*134.,lat*212.))-.5);
      // Join on a sloping ridge well inside both strips. Keep roofs and
      // palm trunks intact at the beach. In the distance let the first
      // blue-grey ridge show through the last trees.
      float lip=atShores()?mix(.008,.051,smoothstep(.014,.068,lat)):.004;
      if(atShores())merge=lon-headlandX+.72*lat+.022*(noise(vec2(lon*91.,lat*152.))-.5);
      float cover=smoothstep(.0,.054,pier)*(1.-smoothstep(-lip,lip,merge));
      if(atShores())cliffs=mix(cliffs,sky,.18*right);
      if(cove){
        cliffs=mix(cliffs,sky,.34-.11*right);
        merge=lon-headlandX+.53*lat+.021*(noise(vec2(lon*85.,lat*119.))-.5);
        cover=smoothstep(.0,.054,pier)*(1.-smoothstep(-.051,.051,merge));
      }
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
  if(loaded>.5&&atShores()&&abs(lon)<.68&&lat<.24&&lat>-.014){
    vec2 p=beachPixel(sight.xy);
    if(p.x>1.&&p.x<2171.&&p.y>2.&&p.y<632.){
      vec3 face=texture2D(coast,vec2(p.x/2172.,1.-p.y/724.),-.55).rgb;
      // Join over the treetops rather than fading the lookout, the
      // hotel arches or the palms into the distant panorama.
      float lip=min(p.x,2172.-p.x);
      float seam=lip+22.*(noise(p*.046)-.5);
      float edge=smoothstep(12.,mix(280.,88.,smoothstep(328.,454.,p.y)),seam);
      float skyline=(1.-smoothstep(.085,.174,face.b-face.r)*smoothstep(.023,.067,face.b-face.g));
      float land=mix(skyline,1.,smoothstep(355.,428.,p.y));
      float mask=land*edge*smoothstep(4.,58.,p.y)*(1.-smoothstep(580.,600.,p.y));
      float haze=.04+.13*smoothstep(310.,560.,pierView.w);
      vec3 shore=mix(face,sky,haze);
      c=mix(c,breaker(shore,lon,lat,1.,0.),mask);
    }
  }
  if(loaded>.5&&cove&&lat<.31&&lat>-.024){
    float u=.5+lon/coveSpan;
    if(u>.008&&u<.996){
      // Keep both ends of the beach at sea level. The photographed
      // waterline rises by 12 px where the two shelves recede.
      float datum=nearShore.y*724.-12.*(1.-smoothstep(.01,.18,u))-9.*smoothstep(.81,.99,u);
      float h=lat*2172./coveSpan;
      vec3 face=texture2D(coast,vec2(u,1.-(datum-h)/724.),-.48).rgb;
      // Key only clear sky. Keep dark blue windows, wet rock and
      // reflections in the lifeguard station below the railing.
      float blue=smoothstep(.17,.32,face.b-face.r)*smoothstep(.069,.13,face.b-face.g);
      float key=blue*smoothstep(.68,.89,face.b)*smoothstep(2.,9.,h);
      float cover=(1.-key)*smoothstep(.011,.022,u)*(1.-smoothstep(.982,.991,u));
      cover*=smoothstep(-3.,.25,h)*(1.-smoothstep(263.,284.,h));
      float rock=1.-smoothstep(.414,.47,u)*(1.-smoothstep(.542,.601,u));
      c=mix(c,breaker(mix(face,sky,.051),lon,lat,1.,rock),cover);
    }
  }
  if(loaded>.5&&casa&&lat<.31&&lat>-.04){
    float u=.5+lon/.54;
    if(u>.003&&u<.997){
      float h=lat*1774./.54;
      float datum=mix(814.,837.,smoothstep(.04,.45,u)*(1.-smoothstep(.93,.955,u)));
      float y=datum-h;
      vec3 frontPhoto=texture2D(coast,vec2(u,1.-clamp(y,617.,878.)/887.)).rgb;
      float cover=smoothstep(.012,.022,u)*(1.-smoothstep(.97,.986,u));
      float blue=smoothstep(.115,.22,frontPhoto.b-frontPhoto.r)*smoothstep(.032,.093,frontPhoto.b-frontPhoto.g);
      cover*=1.-blue*smoothstep(4.,33.,h);
      cover*=smoothstep(.0,12.,y-615.+noise(vec2(u*437.,h*.28))*5.);
      cover*=smoothstep(-.021,-.002,lat);
      c=mix(c,breaker(mix(frontPhoto,sky,.13),lon,lat,1.,smoothstep(.39,.57,u)),cover);
    }
  }
  float warm=smoothstep(0.,.57,dusk);
  c=mix(c,c*vec3(1.13,.698,.498)+vec3(.072,.021,.04),warm);
  return mix(c,c*vec3(.071,.20,.358)+vec3(.005,.022,.073),smoothstep(.56,1.,dusk));
}
`
