// Light in an open jungle basin. The stone, the leaves, the water and the
// distant trees all read the same sun through the same gap in the canopy.
// One gap, one bearing. The key matches the shafts below the surface, which
// lean .47 m along X and .26 m along Z for every metre of height.
export const crownHeight = 11

// Three pieces of a day. `dusk` is 0 at midday, .53 at dusk and 1 at night.
// Work in linear light. show() returns to the display values that the rest
// of the scene is painted in.
export const clearingGap = `
const vec3 sunAt=vec3(-.4141,.8810,-.2291);
// The point where a ray towards the sun passes the crowns, measured from
// the middle of the gap. Negative inside, positive under the trees.
float canopyEdge(vec3 p,out vec2 crown){
  crown=p.xz+vec2(-.47,-.26)*max(0.,${crownHeight.toFixed(1)}-p.y);
  return length(crown)-shoreRadius*.93;
}
// 1 in the open. Leaves along the edge break the light into patches, and a
// few round flecks reach the ground farther in.
float sunGap(vec3 p){
  vec2 q;
  float edge=canopyEdge(p,q);
  if(edge<-3.)return 1.;
  float high=smoothstep(3.6,9.5,p.y);
  if(edge>13.&&high<=0.)return 0.;
  vec2 wind=vec2(.11*sin(t*.43),.08*sin(t*.61+1.3));
  float bough=noise(q*.46);
  float leaves=noise(q*1.9+wind);
  float ragged=edge+3.4*(bough-.5)+1.5*(leaves-.5);
  float open=1.-smoothstep(-.34,.42,ragged);
  // Farther in the flecks are rarer, not fainter.
  float rare=.07*smoothstep(1.,9.,edge);
  float fleck=smoothstep(.61+rare,.71+rare,.58*leaves+.42*noise(q*4.7-wind*1.7));
  // Every crown above head height has its own share of the sky.
  float roof=high*smoothstep(.30,.62,.5*bough+.5*leaves);
  return max(max(open,roof),.86*fleck*(1.-smoothstep(9.,13.,edge)));
}
// The same gap without its leaf edges, for light that has scattered in
// the water or in the air. No noise, so it is steady at any distance.
float skyGap(vec3 p){
  vec2 q;
  return 1.-smoothstep(-5.5,4.5,canopyEdge(p,q));
}
`
export const clearingLight = clearingGap + `
float evening(){return smoothstep(.12,.5,dusk);}
float nightfallHere(){return smoothstep(.56,.95,dusk);}
vec3 show(vec3 c){return pow(max(c,vec3(0.)),vec3(.4545));}
// Colour and strength of the direct light and of the open sky overhead.
// After sunset the last warm light only reaches the tops of the trees.
vec3 keyLight(float height){
  vec3 day=vec3(5.6,4.75,3.25);
  vec3 low=vec3(2.9,1.36,.66)*smoothstep(2.4,8.5,height)+vec3(.19,.12,.12);
  vec3 moon=vec3(.30,.47,.76);
  return mix(mix(day,low,evening()),moon,nightfallHere());
}
vec3 domeLight(){
  return mix(mix(vec3(.60,.78,.84),vec3(.45,.40,.64),evening()),vec3(.045,.080,.150),nightfallHere());
}
// Damp air between the ranks of trees. Green by day, violet after sunset.
vec4 forestAir(float dist){
  return vec4(domeLight()*mix(vec3(.026,.062,.018),vec3(.085,.076,.110),evening()*(1.-.6*nightfallHere())),
    1.-exp(-max(0.,dist-3.)*mix(.0046,.0100,evening()*(1.-.6*nightfallHere()))));
}
vec3 leafLight(){
  return mix(mix(vec3(.135,.190,.060),vec3(.085,.070,.082),evening()),vec3(.008,.016,.030),nightfallHere());
}
// After sunset the sky in the west still lights what faces it across the
// pool, low and warm. The trees behind the west bank keep it from that side.
vec3 lastLight(vec3 p,vec3 n){
  float hour=evening()*(1.-nightfallHere());
  if(hour<=0.)return vec3(0.);
  float face=max(0.,.10+.92*dot(n,vec3(-.866,.180,-.466))); // It grazes level ground.
  float across=smoothstep(-.55,.45,dot(p.xz,vec2(.875,.484))/shoreRadius);
  float inside=1.-smoothstep(shoreRadius+1.5,shoreRadius+9.+p.y,length(p.xz));
  return vec3(1.75,.82,.42)*face*across*(.12+.88*inside)*hour;
}
// 1 when the eye looks towards the sun, for a sightline v that runs from
// the leaf to the eye. Leaves on that side are lit from behind.
float againstSun(vec3 v){
  return smoothstep(.05,.97,dot(normalize(v.xz+vec2(.0001)),vec2(.875,.484)));
}
// Sunlight leaves the water at the angle it arrived. Follow it back down
// from a leaf or an overhang to the ripples that focused it.
float waterBounce(vec3 p,vec3 n,out float reach){
  reach=0.;
  if(p.y>3.2||p.y<0.)return 0.;
  vec3 up=vec3(-sunAt.x,sunAt.y,-sunAt.z);
  float facing=dot(n,-up);
  if(facing<=-.35)return 0.;
  vec3 at=vec3(p.x-up.x/up.y*p.y,0.,p.z-up.z/up.y*p.y);
  reach=smoothstep(-.35,.7,facing)*skyGap(at)*(1.-smoothstep(shoreRadius-.2,shoreRadius+1.6,length(at.xz)))
    /(1.+.34*p.y)*smoothstep(3.2,1.4,p.y);
  if(reach<.004)return 0.;
  vec2 uv=at.xz*.62;
  // Ripples spread the light on its way up. Broad bands, no hard lines.
  vec2 a=texture2D(lightField,uv+vec2(t*.043,t*.021),1.7).rg;
  float web=texture2D(lightField,uv*1.5-vec2(t*.026,t*.037)+a*.05,1.7).g;
  return reach*(.10+1.8*a.r*web+.36*(a.r+web));
}
`

// Sunlight in the damp air between two points, in metres of lit path. The
// gap in the crowns gives the light its shape, so shafts lean with the sun
// and slide past each other as the eye moves.
export const clearingBeams = `
float sunbeams(vec3 from,vec3 to){
  float sum=0.;
  for(int i=0;i<7;i++){
    vec3 p=mix(from,to,(float(i)+.5)/7.);
    vec2 q=p.xz+vec2(-.47,-.26)*clamp(${crownHeight.toFixed(1)}-p.y,0.,${crownHeight.toFixed(1)});
    float edge=length(q)-shoreRadius*.93;
    if(edge<6.){
      float bough=.66*noise(q*.63+vec2(.017*t,0.))+.34*noise(q*1.71);
      sum+=mix(1.75*smoothstep(.47,.64,bough)*(1.-smoothstep(1.,6.,edge)),.34,smoothstep(-1.,-5.,edge))*exp(-.075*max(0.,p.y));
    }
  }
  return sum*distance(from,to)/7.;
}
`

// The photographed grove at other hours. Sky and leaves need their own
// light. A single tint would turn a green forest orange at sunset.
export const clearingSky = `
vec3 groveLight(vec3 c,vec3 ray,float lat){
  float evening1=smoothstep(.12,.5,dusk), night=smoothstep(.56,.95,dusk);
  c=mix(c,vec3(dot(c,vec3(.3,.6,.1)))*vec3(.62,.80,.52),.16)*vec3(.84,.92,.84);
  if(evening1<=0.)return c;
  float luma=dot(c,vec3(.25,.65,.1));
  // By day the brightest leaves are the thin ones, with only sky behind.
  // Against an evening sky those places read as gaps between the branches.
  float open=max(smoothstep(-.02,.09,c.b-c.g+.26*(luma-.52)),
    smoothstep(.44,.70,luma+.16*smoothstep(.1,.9,lat))*smoothstep(.06,.30,lat));
  float toSun=dot(normalize(ray.xz+vec2(.00001)),vec2(-.875,-.484));
  // The low sky shines between the trunks, most of all in the west.
  open=max(open,smoothstep(.20,.50,luma)*smoothstep(.02,.09,lat)*(1.-smoothstep(.24,.52,lat))*mix(.30,.92,smoothstep(-.45,.75,toSun)));
  float up=smoothstep(.05,1.2,lat);
  vec3 low=mix(vec3(.62,.47,.58),vec3(1.,.66,.40),smoothstep(-.35,.95,toSun));
  vec3 sky=mix(low,vec3(.21,.31,.55),up)*(.90+.18*luma);
  // The last sun is on the crowns across from it. Everything below is cool.
  float crown1=smoothstep(.12,.70,lat)*smoothstep(.25,-.6,toSun);
  vec3 grey=vec3(luma);
  vec3 foliage=mix(c,grey,.42)*mix(vec3(.27,.32,.35),vec3(.96,.62,.36),crown1*.75);
  foliage=mix(foliage,vec3(.205,.185,.250),.26*(1.-.5*up));
  // Near the ground the leaves on that side are lit from behind.
  foliage+=vec3(.40,.185,.105)*smoothstep(.1,.95,toSun)*(.10+.55*luma)*exp(-2.6*abs(lat-.12));
  c=mix(c,mix(foliage,sky,open),evening1);
  if(night<=0.)return c;
  vec3 dark=mix(vec3(.060,.098,.168),vec3(.022,.038,.085),up);
  if(ray.y>.3){
    vec2 g=ray.xz/(ray.y+.21)*43.;
    vec2 star=floor(g);
    float brightness=hash(star+3.56);
    if(brightness>.90){
      vec2 delta=fract(g)-.18-.64*vec2(hash(star+7.),hash(star+12.));
      dark+=vec3(.72,.84,1.)*exp(-dot(delta,delta)*170.)*smoothstep(.90,1.,brightness)*smoothstep(.3,.5,ray.y);
    }
  }
  vec3 shapes=mix(grey,c,.4)*vec3(.115,.165,.21)*(1.+.9*smoothstep(.3,.9,lat));
  return mix(c,mix(shapes,dark,open),night);
}
`

// Steve's log stands in the same gap in the canopy as the bank around it.
// WINDFALL is the timber with its ferns, SCUTES the sleeper on top.
export const windfallLight = (x: number, z: number) => `
vec3 ashore(vec3 p,vec3 n,vec3 v,float dist,vec3 pigment,float shine){
  vec3 key=keyLight(p.y), dome=domeLight(), under=leafLight();
  vec3 coat=pow(max(pigment,vec3(0.)),vec3(2.2)), thin=vec3(0.);
  float ao=1., gloss=shine, wet=0., direct=sunGap(p);
  vec2 uv=p.xy+vec2(.32,.73)*p.z;
  float luma=dot(pigment,vec3(.3,.6,.1));
  // He picked the one spot that stays in the sun.
  direct=max(direct,.94*(1.-smoothstep(.75,1.35,length((p.xz-vec2(${x.toFixed(2)},${z.toFixed(2)}))*vec2(.92,1.4)))));
  #ifdef WINDFALL
  float leafy=smoothstep(1.06,1.30,pigment.g/max(.01,pigment.r));
  // Fibres along the trunk, split by ridged cracks.
  float bend=.05*noise(p.xz*4.);
  float grain=noise((uv+vec2(0.,bend))*vec2(7.,96.)), fine=noise(uv*vec2(41.,270.));
  float crack=1.-abs(2.*noise((uv+vec2(0.,bend))*vec2(5.,61.)+9.)-1.);
  float tuft=.45*noise(p.xz*vec2(3.3,9.)+2.)+.33*noise(uv*47.)+.22*noise(uv*131.);
  float under1=1.-smoothstep(.35,1.15,length(vec2(p.x-${(x - 0.03).toFixed(2)},4.*(p.z-${z.toFixed(2)}))));
  vec3 bark=mix(coat,vec3(dot(coat,vec3(.45,.45,.1)))*vec3(1.08,1.,.84),.42)*(.20+.52*grain+.34*fine)*(1.-.78*smoothstep(.80,.97,crack));
  // Moss on top, worn away where he sleeps.
  bark=mix(bark,mix(vec3(.010,.022,.004),vec3(.042,.074,.009),tuft*tuft*1.5),.90*smoothstep(.46,.84,n.y*.62+1.5*(tuft-.36))*(1.-.96*under1));
  float drip=p.y+.05*(tuft-.5);
  bark*=mix(.40,1.,smoothstep(.0,.085,drip));
  wet=(1.-leafy)*(1.-smoothstep(.0,.06,drip))*smoothstep(-.02,.01,p.y);
  vec3 blade=coat*vec3(.50,.60,.46)*(.66+.55*noise(uv*vec2(26.,61.)));
  coat=mix(bark,blade,leafy);
  thin=blade*vec3(2.3,1.9,1.1)*leafy;
  ao=mix(1.-.62*under1*smoothstep(-.2,.6,n.y),mix(.30,1.,smoothstep(-.02,.30,p.y)),leafy);
  gloss*=mix(.35,1.,leafy);
  #else
  // Small scales in offset rows, dark saddles on the back and a pale throat.
  vec2 row=uv*vec2(79.,113.)+.39*vec2(noise(uv*72.),noise(uv.yx*49.));
  row.x+=.5*mod(floor(row.y),2.);
  float close=1.-smoothstep(1.5,5.,dist);
  float seam=smoothstep(.33,.50,length(fract(row)-.5))*close;
  // The saddles break up along the scales. Up close every scale has one tone.
  float saddle=smoothstep(.43,.63,.50*noise(vec2(p.x*8.6+1.7*noise(uv*9.),uv.y*2.1+4.))
    +.32*noise(uv*27.)+.18*mix(.5,hash(floor(row)),close));
  float hide=smoothstep(.17,.27,luma);
  vec3 back=coat*mix(vec3(.66,.60,.52),vec3(.23,.225,.20),saddle*hide)*(.74+.52*noise(uv*64.));
  coat=mix(back,mix(back,vec3(.34,.285,.150),.86),hide*smoothstep(.22,-.46,n.y));
  coat*=1.-.17*seam*hide;
  ao=mix(.40,1.,smoothstep(.085,.175,p.y+.05*n.y));
  #endif
  float lam=dot(n,sunAt), edge=pow(1.-max(0.,dot(n,v)),4.), reach;
  float ripple=waterBounce(p,n,reach);
  #ifndef WINDFALL
  // A lens gets close to him. Keep the glow from the water, not its lines.
  ripple=.6*mix(ripple,.42*reach,.7);
  #endif
  vec3 light=key*max(0.,lam)*direct*smoothstep(.1,.6,ao);
  float open=.5+.5*n.y;
  light+=dome*open*open*ao*1.05+under*(.66-.34*n.y)*ao+lastLight(p,n)*ao;
  light+=(key*.30+dome*.16)*vec3(.55,.92,.70)*ripple;
  light+=lamp(p)*vec3(.72,.66,.55)*(.3+.7*max(0.,dot(n,v)))*ao;
  vec3 c=coat*light+thin*key*max(0.,-lam)*direct*ao*.42+thin*(dome*.10+under*.22)*ao;
  c+=key*direct*ao*gloss*.20*pow(max(0.,dot(n,normalize(v+sunAt))),30.);
  c+=dome*(gloss*.16*edge+wet*(.012+.07*edge))*ao;
  vec4 air=forestAir(dist);
  c=mix(c,air.rgb,air.a);
  return show(c+key*vec3(.00016,.00023,.00013)*.34*dist);
}
`

// Water of the basin, seen from above. Sunlight that enters through the gap
// lights the suspended particles. The rest of the pond stays deep green.
export const clearingWater = `
uniform sampler2D bankLine;
vec3 basinWater(vec3 spot,vec3 ray,vec2 slope,float dist){
  vec2 q;
  float edge=canopyEdge(vec3(spot.x,0.,spot.z),q);
  // The shade has no hard edge on clear water. Let it wander slightly.
  edge+=2.2*(noise(spot.xz*.21)-.5);
  float well=1.-smoothstep(-6.5,3.5,edge);
  vec3 deepWater=mix(channel,tint,.05)*vec3(.34,.42,.42);
  vec3 sunny=mix(channel,tint,.30)*vec3(.34,.76,.70);
  float fade1=1.-smoothstep(3.,19.,dist);
  float shafts=0.;
  if(well>.02 && fade1>.02){
    // Follow the refracted sightline through three depths. Each point is lit
    // from its own place on the surface, so the beams slide past each other.
    vec2 slide=ray.xz*.75/sqrt(1.-.5625*min(1.,dot(ray.xz,ray.xz)))-vec2(.34,.19)+slope*.5;
    vec2 drift1=vec2(t*.021,-t*.013);
    float a=textureLod(lightField,(spot.xz+slide*.8)*.24+drift1,3.7).r;
    float b=textureLod(lightField,(spot.xz+slide*2.1)*.15-drift1*.8,3.8).g;
    #ifdef THRIFTY
    float c=.24;
    #else
    float c=textureLod(lightField,(spot.xz+slide*4.6)*.083+drift1*.5,3.5).r;
    #endif
    shafts=(.85*a+1.1*b+1.3*c-.76)*well*fade1;
  }
  vec3 c=mix(deepWater,sunny,well)*(1.+.95*shafts);
  c+=vec3(.010,.034,.022)*max(0.,shafts);
  // The undercut and the roots keep the last metre in shadow.
  c*=1.-.45*smoothstep(shoreRadius-1.9,shoreRadius+.4,length(spot.xz));
  // After sunset the water only holds what falls through the gap.
  vec3 late=mix(vec3(.034,.082,.104),vec3(.070,.148,.188),well)*(1.+.30*shafts);
  c=mix(c,late,evening()*.92);
  return mix(c,mix(vec3(.012,.036,.057),vec3(.027,.080,.118),well)*(1.+.6*shafts),nightfallHere());
}
// Without a mirror pass, intersect the reflected ray with the lip of the
// bank. The outline comes from the same profile as the rock.
vec3 bankImage(vec3 spot,vec3 bounce,vec3 sky){
  float a=dot(bounce.xz,bounce.xz);
  float b=dot(spot.xz,bounce.xz);
  float rim=shoreRadius+.35;
  float reach=(sqrt(max(0.,b*b+a*(rim*rim-dot(spot.xz,spot.xz))))-b)/max(.0001,a);
  vec3 hit=spot+bounce*reach;
  float y=max(0.,bounce.y)*reach;
  if(y>4.6)return sky;
  float turn=atan(hit.x,hit.z);
  vec4 shape=texture2D(bankLine,vec2(turn*.15915494,.5));
  float top=shape.r*4.;
  // One pattern stains the stone and ruffles the leaves along the lip.
  float streak=noise(vec2(turn*shoreRadius*1.6,y*1.1));
  float cover=smoothstep(top-.12,top+.34,y+.30*(streak-.35));
  if(cover>=1.)return sky;
  float lam=max(0.,dot(normalize(vec3(-hit.x,3.,-hit.z)),sunAt));
  vec3 stone=mix(vec3(.030,.034,.024),vec3(.20,.175,.125),streak*smoothstep(.1,.65,y))*mix(1.,.55,shape.g);
  vec3 face=stone*(keyLight(y)*lam*skyGap(vec3(hit.x,y,hit.z))+domeLight()*.42+leafLight()*.5+lastLight(vec3(hit.x,y,hit.z),normalize(vec3(-hit.x,3.,-hit.z)))*.7);
  return mix(show(face),sky,cover);
}
`
