// Casino Point. The stairs are closer than the ballroom, which in turn
// sits well in front of the two arms of the bay. These are scenic offsets
// in metres, never chart coordinates.
export function avalonStation(target: number) {
  const stairs = 64 + 2.6 * (Math.min(20, Math.max(5, target || 10)) - 10)
  const casino = stairs + 81
  return { stairs, casino, scale: 2960 * casino / 145 }
}
export const avalonSky = `
#ifdef SITE_AVALON
uniform float casinoScale;
// Move the pier, the point and the distant moorings at different rates.
// Looking shoreward, Avalon Harbor is on the left, Descanso on the right.
vec2 bayAngles(vec3 ray,float relative){
  vec2 offset=coastalEye.xy*relative;
  vec2 direction=ray.xz/max(length(ray.xz),.00001);
  float along=dot(offset,direction);
  float distanceToShore=sqrt(1.-dot(offset,offset)+along*along)-along;
  vec2 projection=direction*distanceToShore+offset;
  float y=ray.y*distanceToShore/max(.001,length(ray.xz))+(coastalEye.z-1.)*relative;
  return vec2(atan(projection.x,-projection.y),y);
}
vec2 casinoPixel(vec3 ray){
  return vec2(1086.,620.)+bayAngles(ray,1.)*vec2(casinoScale,-casinoScale);
}
vec2 bayPixel(vec3 ray){
  vec2 sight=bayAngles(ray,.235);
  bool town=sight.x<0.;
  float a=abs(sight.x);
  float x=town?1536.-(a-.117)*1550.:(a-.133)*1340.;
  // The hills behind the Casino meet the edges of the near ridge.
  float h=1.-smoothstep(.175,.57,a);
  float base=town?mix(434.,454.,smoothstep(250.,1330.,x)):mix(913.,896.,smoothstep(0.,1390.,x));
  float y=base-sight.y*(town?1550.+2350.*h:1410.+1900.*h);
  return vec2(x,y);
}
float exposedSky(vec3 rgb){
  return smoothstep(.094,.222,rgb.b-rgb.r)*smoothstep(.60,.86,rgb.b);
}
vec3 islandSky(vec3 ray,float lat){
  vec3 haze=mix(vec3(.741,.832,.927),vec3(.462,.678,.921),smoothstep(.0,.226,lat));
  vec3 sky=haze;
  if(lat>.08)sky=mix(haze,overhead(ray,lat),smoothstep(.083,.52,lat));
  if(lat>.39)return sky;
  float angle=atan(ray.x,-ray.z);
  vec3 view=sky;
  // A blue-grey mainland is just visible across the channel.
  if(abs(angle)>1.06 && abs(lat)<.042){
    float ridge=noise(ray.xz*19.)+.38*noise(ray.xz*83.);
    float ridgeHeight=.003+.013*ridge+.004*sin(14.*ray.x);
    float hazeBand=smoothstep(1.15,2.76,abs(angle))*(1.-smoothstep(ridgeHeight-.003,ridgeHeight+.004,lat));
    view=mix(view,vec3(.423,.57,.72),.39*hazeBand);
  }
  if(offshore>.5 && abs(angle)<1.46){
    vec2 p=bayPixel(ray);
    bool town=angle<0.;
    float top=town?0.:512.;
    float lip=min(p.x,1536.-p.x);
    if(lip>0. && p.y>top+1. && p.y<top+506.){
      vec3 slope=texture2D(outlook,vec2(p.x/1536.,1.-p.y/1024.),-.44).rgb;
      float mask=smoothstep(1.,17.,p.y-top)*smoothstep(1.,51.,lip);
      float edge=smoothstep(.85,1.12,abs(angle));
      float scrub=1.-exposedSky(slope)*(1.-smoothstep(312.+88.*edge,401.+46.*edge,p.y-top));
      vec3 hill=mix(slope,haze,.085+.128*smoothstep(.67,1.29,abs(angle)));
      view=mix(view,hill,mask*scrub);
    }
  }
  if(loaded>.5 && abs(angle)<.57){
    vec2 p=casinoPixel(ray);
    float lip=min(p.x,2172.-p.x);
    if(lip>0. && p.y>1. && p.y<702.){
      vec3 nearView=texture2D(coast,vec2(p.x/2172.,1.-p.y/724.),-.46).rgb;
      float skyMask=exposedSky(nearView)*(1.-smoothstep(448.,526.,p.y));
      // The bluish distant ridge behind the trees is already present in
      // the Descanso strip. Keep the road and reveal that ridge only once.
      float pass=smoothstep(1986.,2054.,p.x)*(1.-smoothstep(545.,590.,p.y));
      skyMask=max(skyMask,pass*smoothstep(.008,.089,nearView.b-nearView.r));
      float rim=smoothstep(1.,24.,p.y);
      // Continue the slopes down to the saddle between the harbor and
      // the near ridge. A vertical crossfade leaves a wall of rock in the sky.
      float ledge=clamp((390.-p.y)/260.,0.,1.);
      float border=lip+29.*(noise(p*.051)-.5)-ledge*(p.x<1086.?355.:215.);
      float cut=smoothstep(8.,mix(59.,36.,smoothstep(370.,512.,p.y)),border);
      view=mix(view,mix(nearView,haze,.024),rim*cut*(1.-skyMask));
    }
  }
  return view;
}
// Uplights at the foot of the pilasters, lamps under the arcade and
// the little red roof lantern. Coordinates stay fixed on the building.
vec3 ballroom(vec2 p){
  vec2 q=vec2((p.x-1081.)/366.,572.-p.y);
  if(abs(q.x)>1. || q.y<0. || q.y>548.)return vec3(0.);
  float angle=asin(q.x);
  float arc=q.y-17.*cos(angle);
  float bay=angle*4.78;
  float falloff=.58+.42*hash(vec2(floor(bay+.5),23.));
  float beams=pow(abs(cos(bay*3.14159)),mix(13.,3.,smoothstep(14.,215.,arc)));
  float pillars=(.15+.48*beams*falloff)*smoothstep(0.,21.,q.y)*(1.-smoothstep(89.,236.,arc));
  // Separate the bright edges of the window bays from the dark arcade
  // above. Leave a little warm bounce under the ledge.
  float pane=9.01*angle;
  float lit=.32+.68*hash(vec2(floor(pane+.5),14.));
  float arch=abs(cos(pane*3.14159));
  float gallery=smoothstep(207.,238.,arc)*(1.-smoothstep(261.,285.+22.*arch,arc))
                *(.13+.52*lit*smoothstep(.34,.77,arch));
  float dx=abs(p.x-1086.);
  float lantern=(1.-smoothstep(21.,31.,dx))*smoothstep(77.,89.,p.y)*(1.-smoothstep(116.,137.,p.y));
  float eaves=216.+39.*q.x*q.x;
  float roof=smoothstep(126.+.245*dx,146.+.245*dx,p.y)*(1.-smoothstep(eaves,eaves+16.,p.y));
  float tiles=.13+.055*cos(.87*p.y)+.24*exp(-abs(eaves-p.y)*.068);
  float arcade=exp(-abs(arc-323.)*.097)+.67*exp(-abs(arc-205.)*.107);
  return vec3(1.,.708,.408)*(gallery+.56*pillars+.24*lantern*(.62+.38*cos(dx*.31))+.25*arcade)
    +vec3(.99,.36,.157)*roof*tiles;
}
#endif
`
