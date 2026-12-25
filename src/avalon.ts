import { matteStep, coastPlates, skylineRows } from './coast-depth.ts'

// Casino Point. The stairs are closer than the ballroom, which in turn
// sits well in front of the two arms of the bay. These are scenic offsets
// in metres, never chart coordinates.
export function avalonStation(target: number) {
  const stairs = 64 + 2.6 * (Math.min(20, Math.max(5, target || 10)) - 10)
  const casino = stairs + 81
  return { stairs, casino, scale: 2960 * casino / 145 }
}
// The ballroom as a solid of revolution, in pixels of the painting. One
// pixel is 4.9 cm at the tower, so its scale never depends on the line.
// Heights are above the eye of a swimmer at the buoy.
export const tower = {
  axis: 1080, wall: 342, gallery: 365, bays: 28, pilaster: .153,
  corbel: [225, 250], eave: 346, terrace: 357, drum: 308, roof: 387, apex: 487, neck: 30, lamp: 28, dome: 542, tip: 579,
}
const { width, height } = coastPlates[39]
const mw = Math.ceil(width / matteStep), mh = Math.ceil(height / matteStep) + skylineRows
const f = (x: number) => x.toFixed(4)
// Evening light off the island's north-west tip, shared with the mesh.
export const islandLight = `
const vec3 lastSun=vec3(.9446,.05,-.3243);
vec3 islandLight(vec3 face,float sun){
  if(dusk<=0.)return face;
  float evening=smoothstep(0.,.57,dusk), night=smoothstep(.56,1.,dusk);
  vec3 dark=face*vec3(.082,.108,.176)+vec3(.004,.008,.019);
  if(night>=1.)return dark;
  vec3 shade=face*vec3(.50,.465,.60)+vec3(.020,.014,.040);
  vec3 gold=face*vec3(1.24,.83,.52)+vec3(.045,.014,.0);
  vec3 c=mix(face,mix(shade,gold,clamp(sun,0.,1.)),evening);
  return mix(c,dark,night);
}
float lamplight(){ return smoothstep(.30,.80,dusk); }
`
export const avalonSky = `
#ifdef SITE_AVALON
uniform float casinoScale;
${islandLight}
// Move the pier, the point and the distant moorings at different rates.
// Looking shoreward, Avalon Harbor is on the left, Descanso on the right.
vec2 bayAngles(vec3 ray,float relative){
  vec2 offset=coastalEye.xy*relative;
  vec2 direction=ray.xz/max(length(ray.xz),.00001);
  float along=dot(offset,direction);
  float distanceToShore=sqrt(1.-dot(offset,offset)+along*along)-along;
  vec2 projection=direction*distanceToShore+offset;
  float y=ray.y*distanceToShore/max(.001,length(ray.xz))+max(0.,coastalEye.z-1.)*relative;
  return vec2(atan(projection.x,-projection.y),y);
}
vec2 bayPixel(vec2 sight,bool town){
  float a=abs(sight.x);
  float x=town?1536.-(a-.117)*1550.:(a-.133)*1340.;
  // The hills behind the Casino meet the edges of the near ridge.
  float h=1.-smoothstep(.175,.57,a);
  float base=town?mix(434.,454.,smoothstep(250.,1330.,x)):mix(913.,896.,smoothstep(0.,1390.,x));
  float y=base-sight.y*(town?1550.+2350.*h:1410.+1900.*h);
  return vec2(x,y);
}
// Rows of the measured ridge line: town, Descanso, the near hill.
vec3 skylines(float x){
  return texture2D(leaves,vec2(x*${(1 / matteStep / mw).toFixed(8)},${f((mh - skylineRows / 2) / mh)})).rgb*${f(255 * matteStep)};
}
// Solid below the ridge, open above it. Consult the colour of the sky only
// between the leaves and brush along the edge itself.
float ridge(vec3 rgb,float below,float slack){
  // The haziest slope stays below .85 in blue, the palest sky above .91.
  float blue=smoothstep(.87,.915,rgb.b)*smoothstep(.02,.08,rgb.b-rgb.r);
  return max(smoothstep(slack,1.9*slack,below),1.-blue)*smoothstep(-62.,-44.,below);
}
// White house fronts, their dark panes and a few lamps between the trees.
vec3 streetLight(vec3 face,vec2 p,float room,float chance){
  float v=dot(face,vec3(.3,.59,.11));
  vec2 cell=floor(p/vec2(room,room*1.3));
  float on=step(hash(cell+3.7),chance);
  vec3 warm=mix(vec3(1.,.58,.25),vec3(1.,.80,.55),hash(cell+19.));
  float wall=smoothstep(.55,.80,v)*(1.-smoothstep(.10,.22,face.r-face.b));
  float glass=smoothstep(.0,.08,face.b-face.r)*(1.-smoothstep(.26,.44,v));
  vec3 c=warm*on*(glass*(.42+.40*hash(cell+8.))+wall*.26*fract(p.y/room/1.3));
  c+=vec3(.15,.095,.052)*wall;
  return c+1.7*windows(p,room*1.9,.34,1.)*(.30+wall);
}

// The ballroom. Find the ring of the tower under each ray from where the
// swimmer really is, then look up the same bay in the painting. Swimming
// across turns the building, approaching it never enlarges the hill.
const float bay=${f(2 * Math.PI / tower.bays)};
float towerRadius(float h){
  float wall=mix(${f(tower.wall)},${f(tower.gallery)},smoothstep(${f(tower.corbel[0])},${f(tower.corbel[1])},h));
  if(h<${f(tower.eave)})return wall;
  if(h<${f(tower.terrace)})return mix(${f(tower.gallery)},332.,(h-${f(tower.eave)})/${f(tower.terrace - tower.eave)});
  if(h<${f(tower.roof)})return ${f(tower.drum)};
  if(h<${f(tower.apex)})return ${f(tower.neck)}+${f(tower.drum - tower.neck)}*pow((${f(tower.apex)}-h)*.01,.6667);
  if(h<${f(tower.apex + 11)})return 37.;
  if(h<${f(tower.dome)})return ${f(tower.lamp)};
  if(h<565.)return 33.*sqrt(max(0.,1.-(h-${f(tower.dome)})/24.));
  return h<${f(tower.tip)}?2.6:0.;
}
vec4 ballroom(vec3 ray,vec3 sky,float pixel){
  float flat_=max(.0001,length(ray.xz));
  vec2 d=ray.xz/flat_;
  vec2 axis=casinoScale*(vec2(${f((tower.axis - 1086))}/casinoScale,-1.)-coastalEye.xy);
  float range=dot(axis,d), across=dot(axis,vec2(d.y,-d.x));
  if(range<400.||abs(across)>375.)return vec4(0.);
  float rise=ray.y/flat_;
  float h=rise*range+max(0.,coastalEye.z-1.)*casinoScale;
  if(h<28.||h>${f(tower.tip)})return vec4(0.);
  float r=towerRadius(h), aa=max(.6,pixel*range);
  float cover=smoothstep(-aa,aa,r-abs(across));
  // The masts around the eaves stand clear of the roof at either side.
  float masts=step(${f(tower.eave - 4)},h)*step(h,436.);
  if(cover<=0.&&masts<=0.)return vec4(0.);
  float inner=max(1.,r-3.);
  float q=clamp(across/inner,-1.,1.);
  float here=asin(q);
  // Bearing of the swimmer around the building. The lantern is a landmark
  // of its own and keeps its face.
  float turn=h>${f(tower.apex)}?0.:atan(-axis.x,-axis.y);
  float there=here+turn;
  // A bay past the edge of the painting is the same as the one before it.
  if(abs(there)>1.42)there-=sign(there)*bay*ceil((abs(there)-1.42)/bay);
  // A ring looks higher where it is closer.
  float high=h*(range-r*cos(here))/range;
  float seen=high*casinoScale/(casinoScale-r*cos(there));
  float side=cover>0.?inner*sin(there):across;
  if(cover<=0.)seen=h;
  vec2 p=vec2(${f(tower.axis)}+casinoScale*asin(clamp(side/casinoScale,-.9,.9)),620.-seen);
  float lod=max(0.,log2(aa*1.05)-.35);
  vec3 face=textureLod(coast,vec2(p.x/2172.,1.-p.y/724.),lod).rgb;
  if(cover<1.&&masts>0.){
    float v=dot(face,vec3(.3,.59,.11));
    float flagged=smoothstep(.62,.74,v)*(1.-smoothstep(.05,.16,face.b-face.r));
    cover=max(cover,flagged);
  }
  if(cover<=0.)return vec4(0.);
  if(dusk>0.){
    // Everything seaward is in the shade except the north-west quarter.
    bool tiles=h>${f(tower.eave)}&&(h<358.||(h>${f(tower.roof)}&&h<${f(tower.apex)}));
    vec2 facing=vec2(sin(here+turn),cos(here+turn));
    float key=dot(facing,lastSun.xz)*(tiles?.55:1.)+(tiles?.06:0.);
    float v=dot(face,vec3(.3,.59,.11));
    vec3 day=face;
    face=islandLight(face,smoothstep(-.04,.50,key));
    // Heights that follow the painted rings.
    float ring=h/(1.+.09*cos(here));
    float lamps=lamplight();
    float dark=1.-smoothstep(.26,.60,v);
    float part=abs(fract((there-${f(tower.pilaster)})/bay)-.5)*2.;
    float cell=floor((there-${f(tower.pilaster)})/bay);
    vec3 warm=vec3(1.,.69,.37);
    if(ring<${f(tower.eave)}){
      // Lanterns hang inside the arcade. The ceiling and the back wall
      // glow through the arches, the columns stand against them.
      float gallery=smoothstep(246.,262.,ring)*(1.-smoothstep(322.,336.,ring));
      float overhead_=smoothstep(262.,322.,ring);
      face+=warm*gallery*lamps*(.10+.86*dark*(.42+.58*overhead_)+.16*day*overhead_)*(.80+.20*hash(vec2(cell,7.)));
      // Floodlights at the foot of each panel, fading up to the brackets.
      float foot=max(0.,ring-46.);
      float beam=(1.-part*part*.62)*exp(-foot*.0098)*smoothstep(0.,9.,foot+3.);
      float shelf_=smoothstep(170.,232.,ring)*(1.-smoothstep(244.,252.,ring));
      face+=vec3(1.,.715,.42)*day*lamps*(1.-gallery)*(.74*beam+.19*shelf_+.05);
    }else if(tiles){
      // Spill from the masts at the eaves.
      face+=warm*day*lamps*(.05+.30*exp(-abs(ring-${f(tower.eave)})*.055)+.10*exp(-abs(ring-372.)*.06));
    }else if(h<${f(tower.roof)}){
      face+=warm*day*lamps*.20;
    }else{
      float cab=smoothstep(${f(tower.apex + 12)},${f(tower.apex + 18)},h)*(1.-smoothstep(${f(tower.dome - 6)},${f(tower.dome)},h));
      face+=warm*lamps*(cab*(.16*day+.85*dark)+.08*day);
    }
  }
  face=mix(face,sky,.024);
  return vec4(face*cover,cover);
}

vec3 islandSky(vec3 ray,float lat,float lon){
  vec3 haze=mix(vec3(.741,.832,.927),vec3(.462,.678,.921),smoothstep(.0,.226,lat));
  vec3 sky=haze;
  if(lat>.08)sky=mix(haze,overhead(ray,lat),smoothstep(.083,.52,lat));
  sky=skyLight(sky,lat,lon);
  if(lat>.39)return sky;
  float angle=lon, evening=lowSun(), night=nightfall(), lamps=lamplight();
  float rise=ray.y/max(.0001,length(ray.xz));
  float pixel=clamp(length(vec2(dFdx(rise),dFdy(rise))),.00004,.02);
  if(dusk>0.){
    haze=lat>.08?skyLight(haze,lat,lon):sky;
    // Open water is a shade darker than the glow above it.
    float below=1.-smoothstep(-.0016,.0004,lat);
    vec3 sea=mix(sky*vec3(.54,.55,.62),sky*.60,night);
    sky=mix(sky,sea,below*evening);
  }
  vec3 view=sky;
  // A blue-grey mainland is just visible across the channel.
  if(abs(angle)>1.06 && abs(lat)<.042){
    float ridge=noise(ray.xz*19.)+.38*noise(ray.xz*83.);
    float ridgeHeight=.003+.013*ridge+.004*sin(14.*ray.x);
    float hazeBand=smoothstep(1.15,2.76,abs(angle))*(1.-smoothstep(ridgeHeight-.003,ridgeHeight+.004,lat));
    vec3 far=mix(vec3(.423,.57,.72),sky*vec3(.70,.70,.80),evening);
    view=mix(view,far,.39*hazeBand);
    if(night>0.&&lat>0.&&lat<.02){
      // The cities of the mainland, forty kilometres off.
      float glow=smoothstep(1.7,2.5,abs(angle));
      float spot=lon*330.;
      float lit=step(.45,hash(vec2(floor(spot),4.)))*hash(vec2(floor(spot),9.))*smoothstep(.30,.72,noise(ray.xz*13.));
      float point=exp(-pow((fract(spot)-.5)*3.4,2.))*exp(-pow((lat-.0022)*900.,2.));
      view+=night*glow*(vec3(.42,.29,.15)*lit*point+vec3(.10,.062,.030)*exp(-lat*210.));
    }
  }
  if(lat>.30||lat<-.03)return view;
  vec3 rows=vec3(0.);
  if(offshore>.5 && abs(angle)<1.46){
    vec2 sight=bayAngles(ray,.235);
    bool town=sight.x<0.;
    vec2 p=bayPixel(sight,town);
    float top=town?0.:512.;
    float lip=min(p.x,1536.-p.x);
    if(lip>0. && p.y>top+1. && p.y<top+506.){
      vec3 slope=texture2D(outlook,vec2(p.x/1536.,1.-p.y/1024.),-.44).rgb;
      rows=skylines(p.x);
      float drop=p.y-top-(town?rows.r:rows.g);
      float mask=smoothstep(1.,51.,lip)*smoothstep(4.,11.,p.y-top)*ridge(slope,drop,12.);
      // Haze gathers towards the ends of the bay and along the far ridge.
      float air=.085+.128*smoothstep(.67,1.29,abs(angle));
      // Last light on the ridges over Avalon. Descanso has its back to it.
      float sun=town?smoothstep(60.,230.,434.-p.y)*smoothstep(.20,.62,dot(slope,vec3(.33)))*.80:.10;
      vec3 hill=islandLight(slope,sun);
      if(lamps>0.){
        if(town&&p.x>395.&&p.y>250.&&p.y<438.)hill+=lamps*streetLight(slope,p,12.,.52)*smoothstep(250.,310.,p.y);
        if(town&&p.x>400.&&p.y>420.&&p.y<440.)hill+=lamps*vec3(.21,.135,.065);
        if(!town&&p.x>778.&&p.x<1062.&&p.y>778.&&p.y<856.)hill+=lamps*streetLight(slope,p,12.,.46);
        if(!town&&p.x>70.&&p.x<370.&&p.y>852.&&p.y<900.)hill+=lamps*streetLight(slope,p,14.,.5);
      }
      view=mix(view,mix(hill,haze,air*(1.-.45*night)),mask);
    }
  }
  if(loaded>.5 && abs(angle)<.76){
    const vec2 size=vec2(2172.,724.);
    const vec2 cells=vec2(${(1 / matteStep / mw).toFixed(8)},${(1 / matteStep / mh).toFixed(8)});
    float left=1.;
    vec3 sum=vec3(0.);
    // The tower first, then the esplanade at the same distance, and last
    // the hillside half as far again.
    vec4 solid=ballroom(ray,haze,pixel);
    sum=solid.rgb;left-=solid.a;
    for(int i=0;i<2;i++){
      vec2 sight=bayAngles(ray,i==0?1.:.66);
      vec2 p=vec2(1086.,620.)+sight*vec2(casinoScale,-casinoScale);
      vec2 gx=dFdx(p)/size,gy=dFdy(p)/size;
      if(left<.01)break;
      float lip=min(p.x,2172.-p.x);
      if(lip<=0.||p.y<1.||p.y>702.)continue;
      float cover=1.;
      vec4 matte=texture2D(leaves,p*cells);
      if(i==0){
        if(p.y<230.)continue;
        // Below the wall everything belongs to the seafront.
        cover=smoothstep(.32,.68,p.y>562.?1.:matte.g-matte.r);
        if(cover<.01)continue;
      }else if(p.y<722.){
        float move=texelFetch(leaves,ivec2(p/${matteStep.toFixed(1)}),0).a-.50196;
        if(abs(move)>.001)p.x+=move*${f(255 * matteStep)};
      }
      vec3 nearView=textureGrad(coast,vec2(p.x,724.-p.y)/size,gx*vec2(.73,-.73),gy*vec2(.73,-.73)).rgb;
      // Sky shows deep between the leaves of the eucalyptus.
      float drop=p.y-skylines(p.x).b;
      float grove=smoothstep(1580.,1640.,p.x);
      float open=1.-ridge(nearView,drop,mix(11.,75.,grove));
      open=max(open,grove*step(p.x,1960.)*(1.-smoothstep(60.,95.,drop))*smoothstep(.08,.17,nearView.b-nearView.r)*smoothstep(.46,.62,nearView.b));
      // The bluish distant ridge behind the trees is already present in
      // the Descanso strip. Keep the road and reveal that ridge only once.
      float pass=smoothstep(1986.,2054.,p.x)*(1.-smoothstep(545.,590.,p.y));
      open=max(open,pass*smoothstep(.008,.089,nearView.b-nearView.r));
      // Continue the slopes down to the saddle between the harbor and
      // the near ridge, along a brushy edge. A soft edge there looks
      // like smoke above the hill.
      float ledge=clamp((390.-p.y)/260.,0.,1.);
      float border=lip-ledge*(p.x<1086.?355.:215.)-22.;
      if(border<-28.)continue;
      if(border<28.)border+=34.*(noise(p*.051)-.5+.42*(noise(p*.21)-.5));
      cover*=smoothstep(-2.6,2.6,border)*(1.-open);
      float sun=smoothstep(180.,520.,620.-p.y)*smoothstep(.20,.6,dot(nearView,vec3(.33)))*(p.x>1100.?.0:.42);
      vec3 face=islandLight(nearView,sun);
      if(lamps>0.){
        if(p.x<412.&&p.y>286.&&p.y<560.)face+=lamps*streetLight(nearView,p,19.,.50);
        if(p.x>1496.&&p.x<1626.&&p.y>160.&&p.y<214.)face+=lamps*streetLight(nearView,p,17.,.62);
        // Lamps along the esplanade, on the wall and under the palms.
        if(p.x>300.&&p.x<1900.&&p.y>505.&&p.y<575.){
          float post=(fract(p.x/112.)-.5)*112.;
          float bulb=length(vec2(post,p.y-526.));
          float road=1.-smoothstep(1500.,1900.,p.x);
          face+=lamps*road*vec3(1.,.72,.40)*(.95*exp(-bulb*bulb*.09)+.30*exp(-bulb*.12)+.10*exp(-abs(p.y-562.)*.10));
        }
      }
      sum+=left*cover*mix(face,haze,i==0?.024:.045);
      left*=1.-cover;
    }
    view=view*left+sum;
  }
  return view;
}
#endif
`
