import * as T from 'three'
import { randGen } from './ocean.ts'
import { coastPlates, matteStep } from './coast-depth.ts'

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

// Free swimming heads for a shore hundreds of metres away. Close to the
// float a metre is a metre. Farther out the scenery draws in faster, so
// the caves and the beach rise ahead within half a minute of swimming.
const reach = { 30: 3, 31: 5.2, 70: 4.2 }
export function shoreTravel(id: number, metres: number) {
  const u = Math.min(1, Math.max(0, (metres - 5) / 21))
  return metres * (1 + (reach[id] - 1) * u * u * (3 - 2 * u))
}

// Horizontal eye offset in units of each virtual shoreline's radius.
// The wet rocks and seawall read closer than the skyline. At Shores,
// shoreAngles scales the pier against the nearer park. These radii match the
// apparent scale of the artwork, not the survey grid. The soft limit also
// keeps spectator cameras inside both cylinders at any zoom.
export const coastLimit = .62
export function coastalView(out, id, position, distance = 365) {
  const { x, z } = position
  const near = id === 30 ? 155 : id === 70 ? 248 : distance
  const far = id === 31 ? near : id === 70 ? 810 : 655
  const metres = Math.hypot(x, z)
  const travel = shoreTravel(id, metres)
  const gain = metres > .001 ? travel / metres : 1
  const bound = radius => gain / (radius * (1 + (travel / (coastLimit * radius)) ** 6) ** (1 / 6))
  const a = bound(near), b = bound(far)
  return out.set(x * a, z * a, x * b, z * b)
}

// The Cove has a dedicated 2172 × 724 panorama. Point La Jolla and
// the cave mouths overlap a separate, more distant line of hills.
export const coveHorizon = 497 / 724
export const coveBearing = -.214
export const coveSpan = 1.24


// The angular width each painting was composed for, and the surf line.
const plate = id => {
  const { width, height } = coastPlates[id]
  const w = Math.ceil(width / matteStep) * matteStep, h = Math.ceil(height / matteStep) * matteStep
  return `vec2(${(1 / w).toFixed(8)},${(1 / h).toFixed(8)})`
}

// La Jolla. Separate silhouettes at several distances on a common sky.
export const pacificSky = `
const float coveSpan = ${coveSpan};
uniform vec4 coastalEye;
uniform vec4 pierView;
uniform vec4 pierAt;
uniform vec2 moonAt;
vec3 windows(vec2 p,float spacing,float probability,float spread);
bool atShores(){ return pierView.z>0.; }
float lowSun(){ return smoothstep(0.,.57,dusk); }
float nightfall(){ return smoothstep(.56,1.,dusk); }
// Cosine of the bearing from the setting sun. Inland is south at the
// Cove, east at the Shores and south-east at Casa Beach.
float westward(float lon){
  #ifdef SITE_AVALON
  // Off the north-west tip of the island, as in midsummer.
  return cos(lon-1.24);
  #elif defined(SITE_ISLET)
  // Beside Es Vedrà at the winter solstice. Off Maui it sets behind the diver.
  return cos(lon-ISLET_SUN);
  #endif
  return cos(lon-(atShores()?3.1416:nearShore.x>2.?2.54:1.785));
}

// The colour that comes back out of the water in the evening. At the Shores
// the sky still fills every wave with green. The low sun adds an olive glow,
// but only to the faces that lean towards it. Takes their mean cosine to it.
vec3 lateWater(vec3 body,float facing){
  vec3 dim=body*vec3(.66,.60,.66);
  if(!atShores())return dim;
  return mix(dim,body*vec3(.78,.79,.78)+vec3(.19,.195,.11)*facing,clamp(6.-dusk/.12,0.,1.));
}

// The evening sky is brightest over the open sea. Opposite the sun the
// shadow of the earth climbs out of the haze under a band of rose.
vec3 eveningSky(vec3 day,float lat,float w){
  float h=max(0.,lat);
  float toSun=.5+.5*w;
  float g=toSun*toSun;
  float vapor=(1.-smoothstep(.07,.34,day.b-day.r))*smoothstep(.10,.24,h);
  vec3 c=mix(vec3(.83,.66,.62),vec3(1.,.71,.42),g);
  c=mix(c,mix(vec3(.75,.63,.71),vec3(.95,.73,.60),g),smoothstep(.02,.13,h));
  c=mix(c,mix(vec3(.38,.48,.70),vec3(.50,.57,.73),g),smoothstep(.08,.46,h));
  c=mix(c,vec3(.20,.29,.51),smoothstep(.5,1.4,h));
  float shadow=(1.-toSun)*(1.-toSun)*(1.-smoothstep(.012,.085,h));
  c=mix(c,vec3(.53,.53,.63),.62*shadow);
  // Retain the density differences in the daytime cloud layer. Dense
  // undersides cool down before the thinner rims lose the last light.
  float rim=smoothstep(.59,.966,day.r);
  vec3 under=mix(vec3(.40,.40,.57),vec3(.57,.425,.48),g);
  vec3 lit=mix(vec3(.98,.726,.7),vec3(1.,.83,.59),g);
  c=mix(c,mix(under,lit,rim),.79*vapor);
  float away=sqrt(max(0.,2.-2.*w)+(lat-.052)*(lat-.052));
  // Long slant paths redden the horizon. A smaller, much brighter
  // forward lobe survives close to the disc, even through thin cloud.
  float haze=exp(-3.1*away);
  float low=exp(-h*7.5);
  c=mix(c,vec3(1.,.69,.33),haze*(.48+.46*low));
  c+=vec3(.19,.083,.016)*haze*(.75+.25*vapor);
  c=mix(c,vec3(1.,.87,.57),.88*exp(-away*9.8));
  c+=vec3(.16,.127,.114)*exp(-away*26.);
  c=mix(c,vec3(1.,.99,.89),1.-smoothstep(.009,.012,away));
  return min(c,vec3(1.));
}
vec3 nightSky(vec3 day,float lat,float w,float lon){
  float h=max(0.,lat);
  vec3 c=mix(vec3(.130,.196,.318),vec3(.034,.068,.158),smoothstep(-.02,.75,h));
  float vapor=(1.-smoothstep(.07,.34,day.b-day.r))*smoothstep(.10,.24,h);
  c+=vec3(.046,.053,.064)*vapor;
  // The city lights the haze behind the hills. The last of the dusk
  // stays low over the ocean.
  #ifdef SITE_AVALON
  // The big city is on the mainland, behind the diver.
  float city=-cos(lon);
  #elif defined(SITE_ISLET)
  float city=-.55*cos(lon);
  #elif defined(MOON_PATH)
  float city=-1.;
  #else
  float city=cos(lon);
  #endif
  c+=vec3(.105,.062,.026)*exp(-h*7.5)*smoothstep(-.35,.9,city);
  c+=vec3(.060,.042,.056)*exp(-h*9.)*max(0.,w);
  // A few days before full. Its own haze, then the disc and the seas.
  vec2 away=vec2(2.*sin(.5*(lon-moonAt.x))*cos(lat),lat-moonAt.y);
  float r=length(away);
  if(r<1.2){
    c+=vec3(.105,.135,.175)*exp(-r*4.6)+vec3(.19,.22,.25)*exp(-r*26.);
    if(r<.0112){
      float disc=1.-smoothstep(.0098,.0112,r);
      disc*=smoothstep(-.0085,-.0045,away.x*.92+away.y*.38+.35*r);
      c=mix(c,vec3(.98,.97,.91)*(.80+.24*noise(away*340.+3.)),disc);
    }
  }
  return c;
}
vec3 skyLight(vec3 day,float lat,float lon){
  if(dusk<=0.)return day;
  float w=westward(lon);
  float n=nightfall();
  // At full night nothing of the evening is left to work out.
  vec3 c=n<1.?mix(day,eveningSky(day,lat,w),lowSun()):day;
  return n>0.?mix(c,nightSky(day,lat,w,lon),n):c;
}
// Raking light from the ocean warms whatever already faces it. Shaded
// rock, foliage and the caves turn towards the blue of the sky overhead.
vec3 landLight(vec3 face){
  if(dusk<=0.)return face;
  float v=dot(face,vec3(.3,.59,.11));
  float lit=smoothstep(.21,.67,v);
  vec3 low=face*mix(vec3(.53,.47,.60),vec3(1.17,.86,.585),lit)+mix(vec3(.030,.018,.050),vec3(.040,.014,.0),lit);
  vec3 c=mix(face,low,lowSun());
  // Moonlight keeps the shapes of the bluffs and the trees.
  vec3 dark=face*mix(vec3(.125,.160,.235),vec3(.225,.262,.335),lit)+vec3(.006,.011,.023);
  return mix(c,dark,nightfall());
}
// Lamps behind the panes that are dark blue in daylight, and porch light
// on pale walls. Both stay registered to the houses in the picture.
vec3 homeLight(vec3 face,vec2 p,vec2 room,float chance,float panes){
  float n=smoothstep(.38,.84,dusk);
  if(n<=0.)return vec3(0.);
  float v=dot(face,vec3(.3,.59,.11));
  vec2 cell=floor(p/room);
  float on=step(hash(cell+3.7),chance);
  float glass=panes*smoothstep(.03,.12,face.b-face.r)*(1.-smoothstep(.28,.43,v));
  vec3 warm=mix(vec3(1.,.60,.27),vec3(1.,.80,.55),hash(cell+19.));
  vec3 light=warm*on*glass*(.50+.42*hash(cell+8.));
  light*=.55+.45*fract(p.y/room.y);
  float wall=smoothstep(.56,.80,v)*smoothstep(-.03,.05,face.r-face.b);
  light+=vec3(.40,.235,.10)*wall*(.25+.75*hash(cell+31.));
  light+=2.1*windows(p,room.y*1.15,.52,1.)*(.24+1.1*wall);
  return n*light;
}

// Intersect a unit cylinder at each distance in the horizontal plane. The
// perpendicular offset is the sine of the azimuth correction, the remaining
// path sets the apparent height. A sea-level ray stays at sea level.
vec2 coastPlane(vec2 forward,float rise,float lon,vec2 eye){
  float side=clamp(dot(vec2(-forward.y,forward.x),eye),-.9,.9);
  float range=sqrt(1.-side*side)-dot(forward,eye);
  // asin, within a ten-thousandth of a radian over the swim area.
  float x2=side*side;
  return vec2(lon+side*(1.+x2*(.1667+x2*(.0726+x2*.078))),rise*range);
}
// The far bay behind the headlands, and the coordinates of the bluffs that
// stand behind Scripps Pier.
vec4 shoreAngles(vec3 ray, float lon, float lat){
  if(lat>.62)return vec4(lon,lat,lon,lat);
  float horizontal=max(.0001,length(ray.xz));
  vec2 forward=ray.xz/horizontal;
  vec2 near=coastPlane(forward,ray.y/horizontal,lon,coastalEye.xy);
  vec2 back=coastPlane(forward,ray.y/horizontal,lon,coastalEye.zw);
  near.y=atan(near.y);
  if(atShores()){
    // Register both ends of the research pier (pixels 154 and 1138).
    // The pier is over a kilometre away. Foreground sand and bluff move
    // faster during a swim. Preserve the common sea-level datum.
    float side=dot(vec2(-forward.y,forward.x),coastalEye.zw);
    float tip=pierView.x, base=pierView.y;
    float u=smoothstep(base-.04,base+.61,back.x);
    float scale=mix(pierView.z,.15,u);
    float a=lon+asin(side*scale);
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
    float h=atan(back.y*aspect/mix(max(.2,1.-dot(forward,coastalEye.zw)),1.,scale));
    return vec4(near,coord,h);
  }
  return vec4(near,back.x,atan(back.y));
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
// Water at the horizon. Half is its own colour and half the sky well above
// it, because only the faces of the waves are in view. The path under the
// sun or the moon runs on to the skyline.
vec3 offing(vec3 haze,float lon){
  vec3 above=skyLight(vec3(.50,.69,.89),.24,lon);
  #ifdef SITE_AVALON
  vec3 body=vec3(.040,.250,.350);
  #elif defined(SITE_ISLET)
  vec3 body=vec3(.022,.175,.375);
  #else
  vec3 body=atShores()?vec3(.125,.300,.310):vec3(.080,.262,.318);
  #endif
  // Far out the waves in view lean towards the eye: into the sun when it is
  // behind the diver, out of it when it is ahead.
  float w=westward(lon);
  body=mix(body,lateWater(body,.08-.072*w+.019*w*w),lowSun());
  float night=nightfall();
  body=mix(body,vec3(.030,.072,.106),night);
  vec3 c=mix(body,mix(above,haze,.3+.3*lowSun()),.55);
  if(dusk>0.){
    float sun=acos(clamp(w,-1.,1.))/.024;
    float moon=2.*sin(.5*(lon-moonAt.x))/.075;
    c=mix(c,vec3(1.,.86,.58),.92*exp(-.5*sun*sun)*lowSun()*(1.-night));
    c=mix(c,vec3(.66,.74,.82),.62*exp(-.5*moon*moon)*night);
  }
  return c;
}
vec3 coastalAir(vec3 ray, float lat, float lon) {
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
  haze=skyLight(haze,lat,lon);
  vec3 distantSea=lat<.004?offing(haze,lon):haze;
  // Look along a low swell through the marine layer. Vary the
  // separation of the distant crests with the elevation of the ray.
  if(lat<.004){
    // Bearing and range stay on separate axes, or the crests lean over in
    // a long lens. The mirrored bearing closes the seam behind the diver.
    float a=abs(lon), range=log(.0022+max(0.,-lat));
    float lift=noise(vec2(a*23.,range*3.1+.18*t));
    float wind=noise(vec2(a*61.+1.4*lift,range*5.7-.24*t));
    float waves=noise(vec2(a*97.+1.7*wind,range*9.-.40*t));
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
  // The crests keep to a metre or two at each picture's own distance.
  float size=atShores()?.8:nearShore.x<.6?.62:.42;
  if(shore<=0.||lat>.03||lat<-.016)return c;
  lat/=size;
  float reef=noise(vec2(8.6*lon,.15*t));
  float sweep=lon*12.+.55*sin(lon*13.)-1.47*t;
  float packet=smoothstep(.15,.8,reef+.16*sin(.58*t-8.*lon));
  float peak=pow(.5+.5*cos(sweep),3.);
  float h=(.0014+peak*(.004+.012*rock))*packet;
  vec2 uv=vec2(lon*114./size,lat*356.);
  float fleck=noise(uv+vec2(t*1.2,-1.8*t));
  float lace=noise(uv*2.4+vec2(-t*1.4,t*1.1));
  float froth=1.-smoothstep(h-.0016,h+.0019,lat+.0032*(fleck-.4));
  froth*=smoothstep(-.005,-.001,lat)*(.17+.58*packet+.23*peak);
  float outflow=lat+.0017+.002*sin(sweep+1.54)+.002*fleck;
  froth+=.63*packet*(1.-smoothstep(.0,.003,abs(outflow)))*lace;
  float mist=peak*rock*packet*(1.-smoothstep(0.,.012,max(0.,lat-h)))*.35;
  return mix(c,vec3(.9,.943,.98),clamp((froth*(.34+.72*lace)+mist)*shore,0.,.90));
}

// Scripps Pier from its two surveyed ends: 1,084 feet of level deck on
// paired piles, with the pump house at the seaward end. Solve the crossings
// along each ray, so the far row slides behind the near one.
// Filter a strip in metres. A narrow pile can cover parts of two pixels.
float pierStrip(float x,float lo,float hi,float blur){
  float w=max(.02,blur);
  return max(0.,min(min(1.,(hi-lo)/w),.5+min(x-lo,hi-x)/w));
}
float pierSpan(float along,float reach,float bay,float blur){
  float d=abs(fract(along/bay+.5)-.5)*bay;
  return pierStrip(d,-reach,reach,blur);
}
vec4 scrippsPier(vec3 ray,float lon,vec3 sky,float pixel){
  vec2 eye=coastalEye.xy*pierView.w;
  vec2 run=pierAt.zw-pierAt.xy, tip=pierAt.xy-eye;
  float len=length(run);
  vec2 axis=run/len, across=vec2(-axis.y,axis.x);
  float flat_=max(.0001,length(ray.xz));
  vec2 d=ray.xz/flat_;
  float slope=ray.y/flat_;
  float dn=dot(d,across), da=dot(d,axis), n0=dot(tip,across), a0=dot(tip,axis);
  if(abs(dn)<.004)dn=dn<0.?-.004:.004;
  // UCSD Shore Stations gives a 22.5 ft deck, 46 ft at its head and
  // 88 ft clear ahead of the pump house. Distances below in metres.
  // https://oceaninformatics.ucsd.edu/datazoo/catalogs/ccelter/datasets/15
  const float bay=10.15;
  float station=n0*da/dn-a0;
  bool head=station<5.*bay;
  float W=head?7.01:3.43;
  float s0=(n0-W*sign(dn))/dn, s1=(n0+W*sign(dn))/dn;
  if(s1<1.)return vec4(0.);
  s0=max(s0,.5);
  // Clear of the roof and of both ends.
  if(slope*s0>23.)return vec4(0.);
  if(max(s0*da,s1*da)-a0<-6.||min(s0*da,s1*da)-a0>len+6.)return vec4(0.);
  float blur=pixel*s0, wide=blur/max(.05,abs(dn));
  float near=s0*da-a0, far=s1*da-a0;
  float h0=s0*slope, h1=s1*slope;
  // Sun from the south in the day, from the open sea in the evening.
  float face=mix(.80+.17*dn*sign(across.y),.93,lowSun());
  vec3 concrete=vec3(.72,.70,.65)*face;
  vec4 c=vec4(0.);
  // Seen from the south, the lab stands behind a low equipment shed
  // and the open working deck. The two launch booms project seaward.
  if(head&&h0>9.){
    float x=station-5.*da/abs(dn);
    float lab=pierStrip(x,26.82,41.,wide)*pierStrip(h0,10.,14.4,blur);
    float shed=pierStrip(x,2.,8.,wide)*pierStrip(h0,10.,12.75,blur);
    float pane=pierSpan(x+.4,.84,2.5,wide)*pierStrip(h0,11.2,13.5,blur);
    float cabin=max(lab,shed);
    vec3 wall=landLight(mix(vec3(.85,.84,.80),vec3(.14,.20,.24),pane));
    wall+=vec3(1.,.69,.34)*pane*.8*smoothstep(.38,.84,dusk);
    float steel=pierStrip(x,11.,32.,wide)*pierStrip(h0,14.7,15.38,blur);
    steel=max(steel,pierStrip(x,11.5,11.86,wide)*pierStrip(h0,10.,15.,blur));
    steel=max(steel,pierStrip(x,33.,33.38,wide)*pierStrip(h0,14.,21.8,blur));
    steel=max(steel,pierStrip(x,3.8,4.12,wide)*pierStrip(h0,12.,16.85,blur));
    c=vec4(mix(wall*cabin,landLight(vec3(.24,.26,.29)),steel),mix(cabin,1.,steel));
  }
  float on=pierStrip(near,0.,len,wide);
  if(c.a<1.&&(on>0.||(far>0.&&far<len))){
    float deck=pierStrip(h0,9.05,10.21,blur)*on;
    float rail=pierStrip(h0,10.21,11.35,blur)*on;
    float posts=pierSpan(near,.06,2.1,wide);
    rail*=max(posts,.32);
    // The underside spans only a fraction of a pixel at this range.
    float under=pierStrip(9.05,h0,h1,blur)*on;
    float cap=pierStrip(h0,8.1,9.05,blur)*pierSpan(near-1.,1.25,bay,wide);
    float legs=max(cap,pierSpan(near-1.,.39,bay,wide)*pierStrip(h0,0.,9.05,blur))*on;
    float back=pierSpan(far-1.,.39,bay,wide)*pierStrip(h1,0.,9.05,blur)*pierStrip(far,0.,len,wide);
    if(head){
      // Two extra rows of piles under the broad head.
      back=max(back,max(pierSpan(mix(near,far,.33)-1.,.39,bay,wide),
                        pierSpan(mix(near,far,.67)-1.,.39,bay,wide))*pierStrip(h0,0.,9.05,blur)*on);
    }
    // Preserve partial coverage where the rows cross on the screen.
    float piles=mix(.8*back,1.,legs);
    float wet=1.-smoothstep(1.2,2.5,h0);
    vec3 pile=mix(concrete*mix(.41,.74,lowSun()),vec3(.13,.12,.10),.76*wet);
    float cover=mix(piles,1.,under);
    vec3 paint=landLight(mix(pile,vec3(.16,.16,.15),under))*cover;
    float rim=deck+rail;
    paint+=landLight(concrete*(h0>10.0?1.12:.93))*rim*(1.-cover);
    cover=mix(cover,1.,rim);
    float n=smoothstep(.38,.84,dusk);
    if(n>0.){
      // A lamp over every third bent, and its pool of light on the deck.
      vec2 bulb=vec2((fract(near/30.45)-.5)*30.45*abs(dn),h0-13.4);
      float r=dot(bulb,bulb)/(.16+3.*blur*blur);
      float glow=(exp(-r)+.10*exp(-r*.05))*on;
      paint+=vec3(.30,.19,.09)*n*deck;
      c.rgb+=(1.-c.a)*(paint+vec3(1.,.77,.47)*n*glow*min(1.,.7/max(.4,blur)));
      c.a+=(1.-c.a)*cover;
    }else{
      c.rgb+=(1.-c.a)*paint;
      c.a+=(1.-c.a)*cover;
    }
  }
  float air=1.-exp(-s0*.00023);
  c.rgb=mix(c.rgb,sky*c.a,air);
  return c;
}

// At Casa Beach the sand, tower and curving wall share one continuous
// picture. Reprojecting the wall on every layer leaves a second tip behind
// whenever the swimmer looks past the first. Intersect an oblique plane
// through the beach instead. The right end projects toward the swimmer,
// and the distant town keeps its own radius.
vec4 casaCoast(vec3 ray,vec3 sky){
  vec2 eye=coastalEye.xy;
  vec2 facing=vec2(sin(north),-cos(north));
  vec2 across=vec2(-facing.y,facing.x);
  // In units of 248 m. Match the centre at 1 and the tip near 1/1.14.
  vec2 normal=facing+.70*across;
  float toward=dot(ray.xz,normal);
  if(toward<.01)return vec4(0.);
  float t=(1.-dot(eye,normal))/toward;
  vec2 hit=eye+t*ray.xz;
  float angle=atan(dot(hit,across),dot(hit,facing));
  float rise=t*ray.y/length(hit);
  float u=.5+angle/.54;
  float h=rise*1774./.54;
  float datum=mix(814.,837.,smoothstep(.04,.45,u)*(1.-smoothstep(.93,.955,u)));
  vec2 p=vec2(u*1774.,datum-h),size=vec2(1774.,887.);
  vec2 gx=dFdx(p)/size,gy=dFdy(p)/size;
  if(u<.012||u>.986||p.y<612.||h< -3.)return vec4(0.);
  vec3 face=textureGrad(coast,vec2(u,1.-p.y/size.y),gx*vec2(.72,-.72),gy*vec2(.72,-.72)).rgb;
  float cover=smoothstep(.012,.022,u)*(1.-smoothstep(.97,.986,u));
  float key=smoothstep(.115,.22,face.b-face.r)*smoothstep(.032,.093,face.b-face.g)*smoothstep(4.,33.,h);
  // At the tip the black rails cross empty blue sky. Keep subpixel
  // rails in proportion to the light they block in the painting.
  float rail=smoothstep(1556.,1578.,p.x)*(1.-smoothstep(724.,730.,p.y));
  key=mix(key,clamp((face.b-.10)/.77,0.,1.),rail);
  face=mix(face,vec3(.08,.09,.115),rail);
  cover*=1.-key;
  cover*=smoothstep(.0,12.,p.y-615.+noise(vec2(u*437.,h*.28))*5.)*smoothstep(-3.,.25,h);
  // The nested masks still separate surf, daylight haze and lamps.
  vec3 mask=smoothstep(vec3(.32),vec3(.68),texture2D(leaves,vec2(p.x,p.y-612.)*${plate(70)}).rgb);
  float air=.16-dot(mask,vec3(.04,.03,.06));
  vec3 lamps=(1.-mask.g)*homeLight(face,p,vec2(15.,17.),.5,mask.b);
  face=landLight(breaker(face,angle,rise,mask.g,smoothstep(.39,.57,u)))+lamps;
  return vec4(cover*mix(face,sky,air*(1.-.4*nightfall())),cover);
}

// Foreground pictures. The park faces eastward rays, north of the training
// line. Moving out to the canyon makes the same beach recede. Returns the
// picture coordinate and the height above the surf in the same units.
vec3 nearPixel(vec2 sight,bool cove){
  if(cove){
    // Keep both ends of the beach at sea level. The photographed
    // waterline rises by 12 px where the two shelves recede.
    float u=.5+sight.x/coveSpan;
    float h=sight.y*2172./coveSpan;
    float datum=nearShore.y*724.-12.*(1.-smoothstep(.01,.18,u))-9.*smoothstep(.81,.99,u);
    return vec3(u*2172.,datum-h,h);
  }
  float range=pierView.w+96.;
  float scale=range*(2172./292.);
  // Let the two ends of Mount Soledad descend into the distant
  // hillside. Keep the station, hotel and beach at their own scale.
  float x=1086.+scale*(sight.x+atan(83.,range));
  float h=scale*sight.y;
  float shoulder=.32*(1.-smoothstep(0.,372.,x))+.50*smoothstep(1500.,2150.,x);
  return vec3(x,724.*nearShore.y-h*(1.+shoulder*smoothstep(101.,290.,h)),h);
}
// How much nearer or farther than its own picture each part stands.
vec4 coastDepths(bool cove){
  if(cove)return vec4(.92,.80,.72,.58);
  return pierView.w/(pierView.w+vec4(38.,104.,420.,2300.));
}
vec4 nearCoast(vec3 ray,float lon,vec3 sky,bool cove){
  float horizontal=max(.0001,length(ray.xz));
  vec2 forward=ray.xz/horizontal;
  vec4 depths=coastDepths(cove);
  // Both stairways and the lookout are part of one continuous beach.
  // The inner .13 radians cover columns 858–1314, past both railings.
  // Slide the bluffs ahead gradually from there to the points. Keep
  // their depth difference small so the rock faces don't stretch as
  // the swimmer moves across the pocket.
  if(cove){
    vec2 beach=coastPlane(forward,ray.y/horizontal,lon,coastalEye.xy*depths.y);
    depths.x=mix(depths.y,depths.x,smoothstep(.13,.57,abs(beach.x)));
  }
  vec2 size=vec2(2172.,724.);
  vec2 cells=${plate(30)};
  // Rows where each of the nearer masks begins.
  vec3 crest=cove?vec3(366.,384.,216.):vec3(480.,204.,228.);
  vec3 sum=vec3(0.);
  float left=1.,night=smoothstep(.38,.84,dusk);
  for(int i=0;i<4;i++){
    float depth=i==0?depths.x:i==1?depths.y:i==2?depths.z:depths.w;
    vec2 sight=coastPlane(forward,ray.y/horizontal,lon,coastalEye.xy*depth);
    vec3 p=nearPixel(sight,cove);
    vec2 gx=dFdx(p.xy)/size,gy=dFdy(p.xy)/size;
    if(left<.01)break;
    if(p.x<2.||p.x>size.x-2.||p.y<2.||p.y>size.y-3.||p.z<-4.)continue;
    if(i<3&&p.y<(i==0?crest.x:i==1?crest.y:crest.z))continue;
    if(i==1&&cove&&(p.x<920.||p.x>1300.))continue;
    float cover=1.,thin=0.;
    // Only the park has scenery to look for behind its palms.
    if(i<3||!cove){
      vec2 q=p.xy;
      vec4 matte=texture2D(leaves,q*cells);
      if(!cove){
        // Displacements must not blend with their neighbours.
        float move=texelFetch(leaves,ivec2(q/${matteStep.toFixed(1)}),0).a-.50196;
        thin=smoothstep(.001,.008,abs(move));
        if(i>=2&&thin>0.){
          q.x+=move*255.*${matteStep.toFixed(1)};
          p.x=q.x;
          if(i==2)matte=texture2D(leaves,q*cells);
        }
      }
      if(i<3)cover=smoothstep(.32,.68,i==0?matte.r:i==1?matte.g:matte.b);
      if(cover<.01)continue;
    }
    vec3 face=textureGrad(coast,vec2(p.x,size.y-p.y)/size,gx*vec2(.72,-.72),gy*vec2(.72,-.72)).rgb;
    float blue=face.b-face.r,cyan=face.b-face.g;
    float air,rock=0.;
    vec3 lamps=vec3(0.);
    float h=p.z;
    if(cove){
      // Key only clear sky. Keep dark blue windows, wet rock and
      // reflections in the lifeguard station below the railing.
      float u=p.x/2172.;
      float key=smoothstep(.17,.32,blue)*smoothstep(.069,.13,cyan)*smoothstep(.68,.89,face.b)*smoothstep(2.,9.,h);
      cover*=(1.-key)*smoothstep(.011,.022,u)*(1.-smoothstep(.982,.991,u));
      cover*=smoothstep(-3.,.25,h)*(1.-smoothstep(263.,284.,h));
      rock=1.-smoothstep(.414,.47,u)*(1.-smoothstep(.542,.601,u));
      air=i==0?.015:i==1?.035:i==2?.045:.095;
      if(i==3)lamps=homeLight(face,p.xy,vec2(13.,19.5),.40,step(300.,p.y));
      else if(i==1&&p.y<430.)lamps=homeLight(face,p.xy,vec2(22.,30.),.9,1.);
      if(i==2&&night>0.)lamps+=night*windows(p.xy+vec2(0.,9.),58.,.62,1.)*step(368.,p.y)*step(p.y,404.);
    }else{
      // Join over the treetops rather than fading the lookout, the
      // hotel arches or the palms into the distant panorama.
      float lip=min(p.x,2172.-p.x);
      float seam=lip+22.*(noise(p.xy*.046)-.5);
      float skyline=1.-smoothstep(.085,.174,blue)*smoothstep(.023,.067,cyan);
      cover*=mix(skyline,1.,smoothstep(355.,428.,p.y));
      cover*=smoothstep(12.,mix(280.,88.,smoothstep(328.,454.,p.y)),seam);
      cover*=smoothstep(4.,58.,p.y)*(1.-smoothstep(580.,600.,p.y))*step(-3.,h);
      // The crowns are olive, the slope behind them blue with distance.
      if(i==1&&thin>0.&&p.y<470.&&abs(p.x-1090.)>66.)cover*=mix(1.,1.-smoothstep(.93,1.05,face.b/max(.02,face.r)),thin);
      float far=.13*smoothstep(310.,560.,pierView.w);
      air=far+(i==0?.02:i==1?.035:i==2?.09:.20);
      lamps=p.y<520.?homeLight(face,p.xy,i==1?vec2(15.,24.):vec2(20.),.5,i==1?1.:0.):vec3(0.);
      if(i==1&&night>0.)lamps+=night*windows(p.xy,74.,.5,1.4)*step(492.,p.y)*step(p.y,526.);
    }
    face=landLight(breaker(face,sight.x,sight.y,i<2?1.:0.,rock))+lamps;
    sum+=left*cover*mix(face,sky,air*(1.-.4*nightfall()));
    left*=1.-cover;
  }
  return vec4(sum,1.-left);
}

vec3 pacificSky(vec3 ray,float lon,float lat){
  vec3 sky=coastalAir(ray,lat,lon);
  // Nothing on land reaches above this, even from the edge of the swim
  // area, and the surf ends just below sea level.
  if(lat>.42||lat<-.0055)return sky;
  float bearing=lon;
  float rise=ray.y/max(.0001,length(ray.xz));
  float pixel=clamp(length(vec2(dFdx(rise),dFdy(rise))),.00004,.02);
  vec3 c=sky;
  vec4 sight=shoreAngles(ray,lon,lat);
  bool cove=!atShores()&&nearShore.x<.6, casa=nearShore.x>2.;
  lon=sight.z;
  lat=sight.w;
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
      float atmosphere=(cove?.24:.10)+.12*fall+.10*smoothstep(38.,150.,h);
      float cover=(1.-smoothstep(.962,1.,village))*smoothstep(.0,.049,village);
      float ridge=69.+75.*smoothstep(.015,.238,village)*(1.-smoothstep(.74,1.,village));
      cover*=coastalSilhouette(backPhoto,652.-y-ridge)*(1.-smoothstep(198.,268.,h));
      cover*=smoothstep(-.0024,.0,lat);
      vec3 lamps=y<642.?homeLight(backPhoto,vec2(village*2172.,y),vec2(13.,11.),.42,casa?step(480.,y)*step(1500.,village*2172.):0.)*(1.-.35*smoothstep(38.,130.,h)):vec3(0.);
      c=mix(c,mix(landLight(backPhoto)+lamps,sky,atmosphere),cover);
      coastMask=max(coastMask,cover);
    }
    if(pier>0.&&pier<1.){
      float right=smoothstep(.74,1.,pier);
      float h=lat*2172./northWidth*(cove?1.87:1.);
      float y=300.-h*(1.+(atShores()?.47:cove?.17:1.67)*right);
      vec2 at=vec2(pier*2172.,clamp(y,4.,356.));
      float gone=0.,row=0.;
      vec2 seen=at;
      if(atShores()){
        // The solid pier stands in front. Continue the foot of the bluff
        // and its narrow beach where the painted one used to be.
        row=mix(247.,263.,smoothstep(238.,262.,at.x));
        gone=smoothstep(146.,156.,seen.x)*(1.-smoothstep(1118.,1142.,seen.x))*step(row,at.y);
        if(gone>0.)at.y=row-(at.y-row)*.74;
      }
      // Gradients of the unbroken strip, so the fold leaves no seam.
      vec2 texel=vec2(1./2172.,-1./724.);
      vec2 gx=dFdx(seen)*texel*.58, gy=dFdy(seen)*texel*.58;
      vec3 cliffs=textureGrad(outlook,vec2(0.,1.)+at*texel,gx,gy).rgb;
      if(atShores()){
        // The beach widens towards the landing.
        float strand=smoothstep(291.,296.,y+13.*smoothstep(860.,1130.,seen.x)+3.*(noise(vec2(seen.x*.06,2.))-.5))*step(.001,gone)*smoothstep(480.,900.,seen.x);
        // Slope from further along covers the painted mast by the pump house.
        float mast=smoothstep(226.,230.,seen.x)*(1.-smoothstep(240.,246.,seen.x))*smoothstep(206.,214.,at.y);
        if(mast>0.)cliffs=mix(cliffs,textureGrad(outlook,vec2(0.,1.)+(at+vec2(21.,0.))*texel,gx,gy).rgb,mast);
        // Talus in the shade of the slope. Keep the grain, not the gullies.
        float foot=step(.001,gone)*smoothstep(0.,16.,y-row)*mix(.4,1.,smoothstep(170.,460.,seen.x));
        cliffs=mix(cliffs,vec3(.53,.475,.41)+.16*(cliffs-.5),.74*foot);
        cliffs=mix(cliffs,vec3(.68,.63,.55),.7*strand);
        // The deck lands on the painted road. Blend the two pictures there
        // so neither one bends.
        if(gone>0.&&gone<1.)cliffs=mix(textureGrad(outlook,vec2(0.,1.)+seen*texel,gx,gy).rgb,cliffs,gone);
      }
      float merge=lon-headlandX+1.03*lat+.013*(noise(vec2(lon*134.,lat*212.))-.5);
      // Join on a sloping ridge well inside both strips. Keep roofs and
      // palm trunks intact at the beach. In the distance let the first
      // blue-grey ridge show through the last trees.
      float lip=atShores()?mix(.008,.051,smoothstep(.014,.068,lat)):.004;
      if(atShores())merge=lon-headlandX+.72*lat+.022*(noise(vec2(lon*91.,lat*152.))-.5);
      float cover=smoothstep(.0,.054,pier)*(1.-smoothstep(-lip,lip,merge));
      float veil=atShores()?.55*(1.-smoothstep(.03,.17,pier))+.09*(1.-smoothstep(.12,.40,pier))+.18*right+.30*smoothstep(0.,34.,y-row)*(1.-smoothstep(.07,.21,pier)):0.;
      if(cove){
        veil=.34-.11*right;
        merge=lon-headlandX+.53*lat+.021*(noise(vec2(lon*85.,lat*119.))-.5);
        cover=smoothstep(.0,.054,pier)*(1.-smoothstep(-.051,.051,merge));
      }
      float ridge=48.+128.*smoothstep(.025,.312,pier);
      cover*=coastalSilhouette(cliffs,300.-y-ridge)*(1.-smoothstep(224.,286.,h));
      cover*=smoothstep(-.0024,.0,lat);
      if(atShores())cover*=mix(smoothstep(-.0004,.0002,lat),1.,smoothstep(.50,.56,pier));
      vec3 lamps=pier>.5&&y<290.?homeLight(cliffs,at,vec2(9.,10.),.42,0.):vec3(0.);
      c=mix(c,mix(landLight(cliffs)+lamps,sky,veil),cover);
      coastMask=max(coastMask,cover*smoothstep(.24,.56,pier));
    }
  }
  if(coastMask>0.)c=mix(c,landLight(breaker(vec3(.55),lon,lat,coastMask,0.))+(c-landLight(vec3(.55))),step(lat,.03)*step(-.016,lat));
  if(atShores()&&offshore>.5&&rise>-.001&&rise<.06){
    vec4 deck=scrippsPier(ray,bearing,sky,pixel);
    c=c*(1.-deck.a)+deck.rgb;
  }
  // The tallest palms and hills, seen from the nearest point of this eye.
  float top=cove?.166:casa?.070:.215;
  if(loaded>.5&&rise*(1.-1.14*length(coastalEye.xy))<top){
    vec4 face=casa?casaCoast(ray,sky):nearCoast(ray,bearing,sky,cove);
    c=c*(1.-face.a)+face.rgb;
  }
  return c;
}
`
