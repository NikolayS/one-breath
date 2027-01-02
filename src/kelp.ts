import * as T from 'three'
import { mesh, common, vertex, randGen } from './ocean.ts'
import { smooth } from './engine.ts'
import { canopyShade, slant } from './forest-light.ts'
import { coverMap, tissueMap, tissueSlope, tissueSpan } from './kelp-detail.ts'
import { frondAtlas, frondReach, frondSpan, outline } from './frond-atlas.ts'
import { coastalDepth } from './bathymetry.ts'
import { rockpool } from './california-benthos.ts'
import { lobsterDen } from './spiny-lobster.ts'
import { seaLion } from './sea-lion.ts'
import { sheephead } from './sheephead.ts'
import { seaState } from './swell.ts'
import { casinoClumps, casinoDepth, casinoMarkers, casinoMarkersMesh, casinoMaterial, casinoRail, casinoSand, casinoSurveyDepth } from './catalina-bed.ts'

const { PI, sin, cos, pow, hypot } = Math
const tau = 2 * PI
// Half the width of the pictured fronds and their blades, in metres.
const clusterWidth = .7
// How far a pictured frond winds around its stipe, in radians per metre.
const winding = .3
// Even the longest frond and its initial offset fit in eight repeats.
// Pack the UVs as signed shorts to pay for a root height at every vertex.
const repeats = 8

// The fragment shader cuts the outline of a blade from a slightly larger
// strip, so a handful of triangles still has a smooth silhouette.
const sleeve = (a: number) => a >= 1 ? .1 : outline(a) * 1.13 + .1

// The swell propagates through stipes, floats and blades together. A blade
// repeats the motion of its stipe a moment later, further behind towards
// the tip, while a slower ripple runs out along the tissue.
// The vertex stage shares the water's scattering terms, but not the backdrop
// or the fog functions after them, which discard fragments.
const scattering = '#define VERTEX_LIGHT\n' + common.slice(0, common.indexOf('vec3 waterBackdrop('))
const surge =
  scattering +
  `
  attribute vec2 blade;
  // Seed, exposure, age and width. A seed of zero marks a round stipe or
  // bladder. Its normal holds the axis and the strip turns to the lens.
  attribute vec4 trait;
  attribute float rootY;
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
  // A hue below -1 marks a picture of many blades instead of a single one:
  // -2 for a distant frond, -3 for a patch of the floating canopy and -4
  // for a bush of low algae.
  bool distant=hue<-1.5&&!(hue<-2.5&&hue>-3.5);
  float a=blade.x;
  float freeEnd=a*a;
  bool floating=hue>2.||(hue<-2.5&&hue>-3.5);
  if(hue>2.){
    hue-=2.;
    freeEnd*=.11;
  }
  if(hue<0.) freeEnd*=hue<-3.5?.34:.2;
  float lag=floating?0.:.95*a;
  float surge=.73*t+p.z*.22+.32*p.y-lag;
  float drag=.44*sin(surge)+.21*sin(.49*t+.15*p.x-p.y*.31-.6*lag);
  float crossFlow=.24*sin(.55*t+p.y*.38+p.x*.31-.7*lag);
  float phase=6.283*trait.x;
  float bend=sin((1.35+.5*trait.x)*t-5.2*a+phase+p.y*.7);
  // Anchor the plant to its own rock, including high ledges at the Cove.
  float height=smoothstep(rootY+.63,rootY+5.4,p.y);
  // A long swell bows the middle of a stipe first. The canopy stays
  // near the measured shadow and a holdfast never moves. Neighbouring
  // plants share the surge, with a delay as it travels across the bed.
  float span=max(1.,-rootY);
  float u=clamp((p.y-rootY)/span,0.,1.);
  float bow=height*4.*u*(1.-u)*smoothstep(3.,12.,span);
  float setPhase=.35*t+.23*p.x-.14*p.z+1.84*u;
  p.x+=drag*height+.59*bow*sin(setPhase);
  p.z+=crossFlow*height+.37*bow*cos(setPhase-.7);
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
  if(rounded||distant){
    vec3 eye=cameraPosition-p.xyz;
    vec3 across=cross(n,eye);
    if(distant){
      // A folded frond has leaves on two bearings, so it keeps some
      // breadth even seen end on. Two fans of rock algae cross at the
      // foot. Neither turns after the lens.
      float bearing=hue<-3.5?${PI.toFixed(4)}*fract(4.*trait.x)
        :${PI.toFixed(4)}*fract(2.*trait.x)+${winding.toFixed(2)}*position.y+.54*uv.y;
      across=cross(n,vec3(cos(bearing),0.,sin(bearing)));
    }
    // Drawing a plant that the haze has swallowed would only cost time. It
    // narrows to nothing over the last tenth of its contrast.
    float seen=distant?CLUSTER*(1.-smoothstep(1.6,1.95,(length(eye)-1.)*fog*CROWN)):.04;
    p.xyz+=across*(uv.y*trait.w*seen/max(.0001,length(across)));
  }else if(hue>-1.)n+=a*.42*cos((1.35+.5*trait.x)*t-5.2*a+phase+p.y*.7)*vec3(-n.y,n.x,.3*n.x);
  // Lateral distance in units of the widest half of the blade. A picture
  // tells how far it is to the growing tip instead.
  float reach=max(0.,sin(3.14159*pow(a,.6)));
  lateral=distant?a:uv.y*(a>.999?.1:1.13*pow(reach,.8)*(1.-.3*a*a)+.1);
  P=(modelMatrix*p).xyz;
  vec3 sight=P-cameraPosition;
  float range=length(sight);
  sight/=max(.0001,range);
  float path=max(0.,range-1.), below=max(0.,-P.y);
  #ifndef FOREST_LIGHT
  // The water ceiling behind the canopy has no shafts of its own. Adding
  // them to the highest blades alone would frost the tips.
  veil=vec4(scatterLight(sight,path+1.)*mix(.2,1.,smoothstep(.4,4.5,below)),exp(-.047*below));
  haze=vec4(deep(sight)*(1.-.77*dusk),1.-exp(-pow(path*fog*.63,1.55)));
  #else
  veil=vec4(0.,0.,0.,exp(-.047*below));
  haze=vec4(deep(sight),1.-exp(-pow(path*fog*.74,1.9)));
  if(hue<-1.5&&hue>-2.5){
    // The foot of a distant plant fades with the bed that it stands on. The
    // crown stays in sight for longer, against the light.
    float foot=1.-smoothstep(0.,.42,(trait.y-.55)*2.5);
    #ifdef SWIMMING
    float edge=range;
    #else
    float edge=max(range,max(abs(P.x),abs(P.z)));
    #endif
    #ifdef AVALON
    veil.x=foot*smoothstep(11.,18.6,edge);
    #else
    veil.x=foot*smoothstep(8.3,15.4,edge);
    #endif
    haze.w=mix(1.-exp(-pow(path*fog*CROWN,1.9)),1.-exp(-pow(path*fog,1.48)),foot);
  }
  #endif
  // The sun after the same column of water has taken most of its red.
  key=vec3(1.72,1.42,.95)*exp(-vec3(.058,.047,.045)*below)*(.1+2.15*sunPatch(P));`,
  )

const frond =
  common +
  `
  varying vec3 P,N;
  varying vec2 vUv;
  varying float hue,lateral;
  varying vec4 tissue,veil,haze;
  varying vec3 key;
  uniform sampler2D clusters, tissueMap;
  // Skylight from above, the dim blue return from below. Between the plants
  // most of it has passed other leaves and is as golden as they are.
  vec3 skylight(float surface){return mix(vec3(.85,.70,.50),tint,.12)*surface;}
  vec3 upwelling(float surface){return (abyss*.5+tint*.08+vec3(.07,.05,.018))*surface;}
  // Red is filtered out on the way to the lens before contrast fades. Up
  // close the leaves are golden brown. Distant plants turn to olive, then
  // to silhouettes in the haze.
  vec3 throughWater(vec3 col,vec3 v,float range){
    float path=max(0.,range-1.);
    float blue=exp(-.027*path), green=blue*blue;
    col*=mix(vec3(.40,.44,.40),vec3(1.),vec3(green*blue,green,blue));
    #ifdef FOREST_LIGHT
    // The eye adapts to the forest and finds the gold in its shade.
    col*=1.+(.2+.68*smoothstep(4.,15.,-P.y))*smoothstep(1.5,6.,range);
    float lost=1.-(1.-haze.w)*(1.-veil.x);
    // Long oblique paths leave the far blades blue and nearly
    // indistinguishable from the suspended water around them.
    lost+=.19*(1.-lost)*smoothstep(9.,16.,path);
    return col*(1.-lost)+forestHaze(haze.rgb,-v,mix(range,1000.,veil.x),lost);
    #else
    return mix(col,haze.rgb,haze.w)+veil.rgb;
    #endif
  }
  // Flecks of gold through openings in the canopy. The green centre
  // of each blade gives way to amber tissue where sunlight passes
  // through a thin fold. The shade map keeps adjacent leaves together.
  vec3 amber(vec3 c,vec3 pigment,float thin,float sun,float range){
    float high=smoothstep(-22.,-5.,P.y);
    float window=smoothstep(.12,1.64,key.g);
    float rays=(.14+.62*window+.56*sun*sun)*(.51+.49*high);
    float age=clamp(.16+.71*tissue.z,0.,1.);
    vec3 edge=mix(vec3(1.06,.56,.13),vec3(.84,.87,.17),age);
    float gleam=thin*(.24+1.4*rays)*window;
    float mist=1.-smoothstep(7.,15.,range);
    return mix(c,c*mix(vec3(.94,.81,.85),vec3(1.2,1.11,1.01),rays)+
      edge*pigment*gleam*(.25+.43*mist),mist);
  }
  // The far columns are dark against the light, with a little brown left.
  // The floating canopy is seen from its shaded side.
  float distantShade(float range,float crown){
    return smoothstep(4.4-2.*crown,13.5-4.5*crown,range)*(1.-dusk);
  }
  // A strip or a patch that shows many blades at once.
  void pictured(){
    float seed=tissue.x;
    bool bush=hue<-3.5, raft=!bush&&hue<-2.5;
    vec2 look;
    if(bush){
      float kind=floor(seed*4.);
      float mirror=fract(seed*4.)>.5?-1.:1.;
      look=vec2(.625+.25*mod(kind,2.)+.118*mirror*vUv.y,.5+.25*floor(kind*.5)+.246*clamp(vUv.x,.012,.99));
    }else{
      float mirror=fract(seed*2.)>.5?-1.:1.;
      // The leaves get shorter towards the growing tip. Without this the
      // frond would end in a straight cut, like the picture it comes from.
      float slim=1.-.9*lateral*lateral*lateral;
      look=raft?vec2(.75+.245*mirror*vUv.y,.5*clamp(seed>.5?vUv.x:1.-vUv.x,.006,.994))
        :vec2(.25*(floor(seed*2.)+.5+.485*clamp(mirror*vUv.y/slim,-1.,1.)),vUv.x*${repeats.toFixed(1)});
    }
    vec4 cut=texture2D(clusters,look);
    float pixel=max(length(dFdx(P)),length(dFdy(P)));
    // Crisp leaves up close, the average cover of a clump far away.
    float crisp=clamp((cut.a-.46)/max(.06,fwidth(cut.a))+.5,0.,1.);
    // Hold on to the gaps until the leaves are finer than a pixel. On Low
    // the coarser texture can wait longer before blending the leaves.
    #ifdef LEAN
    vec2 blurred=bush?vec2(.005,.016):vec2(.018,.050);
    #else
    vec2 blurred=bush?vec2(.005,.016):vec2(.010,.028);
    #endif
    // Preserve the holes where several fronds overlap in projection.
    float average=bush||raft?min(1.,1.3*cut.a):cut.a;
    float coverage=mix(crisp,average,smoothstep(blurred.x,blurred.y,pixel));
    vec3 eye=cameraPosition-P;
    float range=length(eye);
    if(!bush&&!raft)coverage*=smoothstep(.38,.86,range);
    if(coverage<.04)discard;
    vec3 v=eye/range;
    float surface=veil.w, open=tissue.y;
    vec3 leaf, pigment;
    if(bush){
      // Red bushes, olive straps, a rusty fan and golden sargassum.
      float kind=floor(seed*4.);
      leaf=kind<.5?vec3(.40,.15,.135):kind<1.5?vec3(.30,.27,.10):kind<2.5?vec3(.50,.25,.13):vec3(.37,.235,.085);
      leaf*=(.62+1.1*cut.r)*(.72+.56*tissue.z);
      pigment=leaf*.55;
    }else{
      // A photo swim can reach the outer plants. Keep the fine ridges and
      // worn patches on the leaves as the broader picture fills the lens.
      if(!raft&&range<3.5){
        vec4 skin=texture2D(tissueMap,look*vec2(${tissueSpan.map(v => (frondSpan / v).toFixed(2))})+seed);
        float fold=(skin.b-.6)*.76-(skin.a-.5)*.6;
        cut.r*=1.+fold*(1.-smoothstep(.7,3.5,range));
      }
      leaf=mix(vec3(.33,.20,.07),vec3(.50,.37,.105),clamp(.25+.5*tissue.z,0.,1.))*(1.5*cut.r);
      leaf=mix(leaf,vec3(.32,.20,.075),.85*cut.b);
      pigment=mix(vec3(.62,.38,.06),vec3(.36,.22,.03),cut.g)*mix(1.,.22,cut.b)*(.3+cut.r);
    }
    vec3 above=skylight(surface), under=upwelling(surface);
    float towards=max(0.,dot(-v,vec3(-.5108,.6915,-.5108)));
    vec3 col=leaf*(mix(under,above,.62)*open*open*.74+key*.24*open)
      +pigment*(mix(above,under,.62)*.8*open+key*.13*(.62+towards*towards*(3.4+8.*towards*towards)));
    if(!bush)col=amber(col,pigment,(1.-cut.g)*(.45+.55*cut.r),towards,range);
    if(bush)col+=leaf*vec3(.46,.46,.40)*open*(1.-smoothstep(.6,2.7,range));
    col=1.42*col/(1.+.66*col);
    float crown=bush?0.:smoothstep(-2.4,-.3,P.y);
    // With the sun behind it a column is no silhouette. The light comes through
    // the thin leaves at its sides and leaves its heart dark.
    float against=bush||raft?0.:smoothstep(.12,.88,towards)*(1.-smoothstep(.1,.6,dusk));
    col*=mix(vec3(1.),mix(vec3(.58,.44,.38),vec3(.46,.34,.17),crown),distantShade(range,crown)*(bush?.35:1.-.55*against));
    col+=pigment*key*vec3(1.15,.80,.30)*(1.05*against*(1.-cut.g)*(1.-.75*crown)*smoothstep(5.,10.,range));
    col*=1.-.64*dusk;
    if(P.y>-.145 && cameraPosition.y>0.){
      gl_FragColor=vec4(leaf*.92*(1.-.7*dusk),coverage);
      return;
    }
    // The leaves of a bush face every way and shade each other.
    vec3 lit=(leaf+.22*pigment)*(bush?.46:1.);
    if(dusk>.42)col+=lamp(P)*lit*open;
    if(torchSource.w>0.)col+=(torchIrradiance(P)*1.5+(dusk>.7?.5*nightTorch(P,v):vec3(0.)))*lit;
    #ifdef DIVE_LIGHTS
    col+=diveLight(P,v)*lit*1.15*open;
    #endif
    gl_FragColor=vec4(throughWater(col,v,range),coverage);
  }
  void main(){
    if(hue<-1.5){pictured();return;}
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
      float torn=1.05-.30*age*age;
      if(a>.55 && age>.12){
        float fray=noise(vec2(lateral*7.+seed*190.,a*5.+seed*70.));
        torn-=.34*age*fray*fray*smoothstep(.55,.72,a);
      }
      float gap=min(margin-abs(lateral),(torn-a)*2.6);
      #ifndef LEAN
      if(age>.55 && pixel<.012){
        float hole=noise(vec2(a*17.+seed*23.,lateral*3.7+seed*41.));
        gap=min(gap,(.9-.15*age-hole)*1.2);
      }
      #endif
      coverage=clamp(gap/max(.0001,fwidth(gap))+.5,0.,1.);
      if(coverage<.04)discard;
      float rim=1.-smoothstep(.0,.2,gap);
      // Rugae and puckers, with a slope that settles as they shrink.
      vec4 skin=texture2D(tissueMap,at*vec2(${(1 / tissueSpan[0]).toFixed(3)},${(1 / tissueSpan[1]).toFixed(3)})+seed*vec2(3.7,9.1));
      slant=(skin.rg-.5)*vec2(${tissueSlope.map(v => v.toFixed(1))});
      relief=1.55*skin.b;
      // Finer ruffles in the margin are shaded, not modelled.
      float curl=a*30.+edgeSide*2.+seed*40.+3.*ragged;
      float frill=smoothstep(.25,1.,side)*(1.-smoothstep(.006,.03,pixel));
      relief+=.5*sin(curl)*frill;
      slant.x+=5.5*cos(curl)*frill/max(.3,wide*9.);
      float midline=1.-smoothstep(.0,.23,abs(lateral));
      thickness=.55+.5*age+.35*midline*(1.-a)+.4*(1.-smoothstep(0.,.16,a))+.55*(relief-.55)-.24*rim;
      // Worn, darker patches break the even colour of a blade.
      relief-=.5*(skin.a-.45)*(.5+age);
      thickness+=.55*(skin.a-.42)*(.4+age);
      #ifndef LEAN
      if(pixel<.009){
        // Encrusting bryozoans settle on the older blades as round, pale
        // lace. Each colony keeps a bright growing edge around broken cells.
        float settled=smoothstep(.22,.6,age)*smoothstep(.35,.8,fract(seed*13.7)+.35*age);
        vec2 cell=at*21.+seed*61.;
        vec2 home=floor(cell);
        float grow=hash(home+7.);
        if(grow<.72*settled){
          float spot=length(fract(cell)-.32-.36*vec2(hash(home),hash(home+3.)))/(.12+.36*grow);
          float lace=noise(at*330.);
          crust=(1.-smoothstep(.78,1.,spot))*mix(.45+.55*smoothstep(.35,.62,lace),1.,smoothstep(.6,.86,spot))*(1.-smoothstep(.003,.009,pixel));
        }
        thickness+=.8*smoothstep(.74,.86,noise(at*vec2(62.,71.)+seed*17.))*age;
      }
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
    vec3 sun=normalize(vec3(-.607,1.,-.607));
    float surface=veil.w;
    // Two crossing layers of the caustic field are enough on thin tissue.
    float dapple=.21;
    if(range<9.){
      vec2 net=(P.xz+P.y*vec2(.37,.23))*.46;
      vec2 first=texture2D(lightField,net+vec2(t*.033,t*.017)).rg;
      dapple=mix(first.r*.95+texture2D(lightField,net*1.4-vec2(t*.019,t*.028)+first*.034).g*.65,.21,smoothstep(6.,9.,range));
    }
    vec3 above=skylight(surface), under=upwelling(surface);
    vec3 sunlight=key*(.36+.7*dapple);
    vec3 young=vec3(.50,.37,.105), old=vec3(.33,.20,.07);
    vec3 leaf=mix(old,young,clamp(hue+.25-.5*age,0.,1.))*(.62+.42*relief);
    // Plants differ. Some fronds are olive, others a warm chestnut.
    leaf*=mix(vec3(.90,1.,.94),vec3(1.12,.86,.72),fract(seed*7.31));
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
    leaf=mix(leaf,vec3(.66,.62,.53),crust*.86);
    pigment*=1.-.8*crust;
    float open=tissue.y;
    float towards=max(0.,dot(-v,sun));
    float glow=towards*towards;
    vec3 col=leaf*(mix(under,above,.5+.5*n.y)*open*open*.74+sunlight*max(0.,dot(n,sun))*open*1.02);
    col+=pigment*(mix(above,under,.5+.5*n.y)*.8*open
      +sunlight*(.24+max(0.,dot(-n,sun)))*(.62+glow*(3.4+8.*glow))*mix(open,1.,.4));
    if(hue>=0. && !rounded)col=amber(col,pigment,clamp(1.-thickness*.52,0.,1.)*(.44+.56*abs(dot(n,sun))),towards,range);
    float shine=max(dot(reflect(-v,n),sun),0.);
    shine*=shine;shine*=shine;shine*=shine;shine*=shine;
    col+=vec3(.55,.76,.70)*shine*.13*surface*open;
    #ifdef FOREST_LIGHT
    if(hue<0.)col+=leaf*vec3(.40,.40,.34)*open*(1.-smoothstep(.6,2.7,range));
    #endif
    // Compress the brightest tissue in the shallows like a camera would.
    col=1.42*col/(1.+.66*col);
    // A distant pixel spans lit tissue and the shaded gaps behind it.
    #ifdef FOREST_LIGHT
    float crown=hue<0.?0.:smoothstep(-2.4,-.3,P.y);
    col*=mix(vec3(1.),mix(vec3(.58,.44,.38),vec3(.46,.34,.17),crown),distantShade(range,crown)*(hue<0.?.35:1.));
    #else
    col*=1.-.24*smoothstep(3.5,11.,range)*(1.-dusk);
    #endif
    col*=1.-.64*dusk;
    if(P.y>-.145 && cameraPosition.y>0.){
      // Wet tissue on the surface reflects the sky like the water does.
      vec3 exposed=leaf*(.52+.5*max(0.,n.y))*(1.-.7*dusk)+vec3(.32,.38,.47)*shine*(1.-dusk);
      gl_FragColor=vec4(exposed,coverage);
      return;
    }
    vec3 lit=leaf+.22*pigment;
    if(dusk>.42)col+=lamp(P)*lit*(.24+1.05*abs(dot(n,v)))*open;
    if(torchSource.w>0.)col+=(torchIrradiance(P)*1.5+(dusk>.7?.5*nightTorch(P,v):vec3(0.)))*lit;
    #ifdef DIVE_LIGHTS
    // A torch behind a blade shines through it.
    col+=(diveLight(P,n)*lit+diveLight(P,-n)*pigment*.8)*1.15*open;
    #endif
    gl_FragColor=vec4(throughWater(col,v,range),coverage);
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

const V3 = (from: T.BufferAttribute | T.InterleavedBufferAttribute, i: number) => new T.Vector3().fromBufferAttribute(from, i)

// The lobster den and the tide pool stand on small stones of their own. Let
// the cover of the reef around them grow on across those, under the animals
// and their shadows.
function overgrow(scene: T.Scene, cover: T.IUniform) {
  for (const name of ['California spiny lobster', 'California rockpool']) {
    const { material } = scene.getObjectByName(name) as T.Mesh<T.BufferGeometry, T.ShaderMaterial>
    material.uniforms.cover = cover
    material.defines.REEF_COVER = 1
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
    mat.uniforms.cover = { value: coverMap() }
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
  // Weld the stone before bending it. Its loose triangles would otherwise
  // each keep their own flat normal and show every facet.
  const loose = new T.IcosahedronGeometry(1, low ? 1 : 2).attributes.position
  const corners = new Map<string, number>(), welded: number[] = [], faces: number[] = []
  for (let i = 0; i < loose.count; i++) {
    const corner = [loose.getX(i), loose.getY(i), loose.getZ(i)]
    const key = corner.map(v => Math.round(v * 1e4)).join()
    if (!corners.has(key)) {
      corners.set(key, welded.length / 3)
      welded.push(...corner)
    }
    faces.push(corners.get(key))
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(welded, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(welded.length / 3 * 2), 2))
  geo.setIndex(faces)
  const pos = geo.attributes.position
  // Intersect the ray from the centre with bedding and fracture planes,
  // then weather the edges. The Cove has low, broad shelves. The park
  // has steeper blocks. Keep the radius under 1.25 for the burial test.
  const bulge = (x: number, y: number, z: number) => {
    const joint = cove
      ? Math.max(1.31 * y + .16 * x - .09 * z, -y, Math.abs(x + .23 * z), Math.abs(z - .06 * x), .88 * x + .71 * z - .24 * y)
      : Math.max(1.14 * y - .32 * x + .3 * z, -y, Math.abs(1.23 * x + .26 * z - .13 * y),
          Math.abs(1.28 * z - .06 * x - .13 * y), .87 * x + .98 * z + .51 * y, -.86 * x + .84 * y - .86 * z)
    const wear = (cove ? .116 : .074) * sin(x * 6 + y * 4) * cos(z * 5 + x * 3) + .057 * cos(y * 9 - x * 4)
    return 1 / Math.max(.94, joint) + wear
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const ripple = bulge(x, y, z)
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
  const pivot = new T.Object3D(), inverse = new T.Matrix4(), point = new T.Vector3()
  // A face centre is safely on rock. A corner with an averaged normal
  // can leave a tuft above the very edge of a steep fragment.
  const facet = new T.Triangle(), spacing = low ? 11 : 12
  const perches: { at: T.Vector3, up: T.Vector3, size: number, stone: number }[] = []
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
    // Larger slabs at the Cove share a bedding direction. Loose blocks
    // tip independently of their bearing from the line.
    const rise = rng(), run = rng(), tilt = rng() - .5, turn = rng(), roll = rng() - .5
    const slab = cove && size > .57
    pivot.position.set(x, height(x, z) - .04 - .052 * size, z)
    const tall = slab ? .29 + .31 * rise : .3 + .59 * rise * rise
    const wide = slab ? .48 + .55 * run : .37 + .83 * run
    pivot.scale.set(size, size * tall, size * wide)
    const heading = slab ? .19 + .55 * turn + (i % 2) * PI : tau * turn
    pivot.rotation.set((slab ? .3 : 1.52) * tilt, heading, (slab ? .22 : 1.05) * roll, 'YXZ')
    pivot.updateMatrix()
    if (swimming) {
      // The free camera slides over a smoothed bed. Settle a stone whose
      // crown would stand up into the gap below the lens.
      let proud = 0
      for (let k = 0; k < pos.count; k++) {
        const crown = V3(pos, k).applyMatrix4(pivot.matrix)
        proud = Math.max(proud, crown.y + casinoSurveyDepth(crown.x, crown.z) - .16)
      }
      pivot.position.y -= proud
      pivot.updateMatrix()
    }
    rocks.setMatrixAt(i, pivot.matrix)
    if (cove || park) {
      if (size > .3) for (let k = 3 * (i % spacing); k < faces.length; k += 3 * spacing) {
        facet.setFromAttributeAndIndices(pos, faces[k], faces[k + 1], faces[k + 2])
        const at = facet.getMidpoint(new T.Vector3()).applyMatrix4(pivot.matrix)
        const up = facet.getNormal(new T.Vector3()).divide(pivot.scale).normalize().applyQuaternion(pivot.quaternion)
        if (up.y > .45 && at.y > height(at.x, at.z) + .08 && hypot(at.x, at.z + .49) > 1.16) {
          perches.push({ at, up, size, stone: i })
        }
      }
      // A pebble can be smaller than one cell. Feather its shadow over
      // the grid but keep it fainter than the shadow of a large stone.
      const step = 40 / count, feather = 1.28 * step
      const weight = .13 + .32 * smooth(size / .6)
      const reach = 1.78 * size + feather
      inverse.copy(pivot.matrix).invert()
      const left = Math.max(0, Math.ceil((x + 20 - reach) / step))
      const top = Math.max(0, Math.ceil((z + 20 - reach) / step))
      for (let row = top; row <= Math.min(count, (z + 20 + reach) / step); row++)
        for (let col = left; col <= Math.min(count, (x + 20 + reach) / step); col++) {
          const k = row * (count + 1) + col
          const dx = x - p.getX(k), dz = z - p.getZ(k)
          const d = Math.sqrt(dx * dx + dz * dz)
          if (d >= reach) continue
          // Measure in local radii, then project back onto the bed.
          // This narrows the shadow where a slope falls away from a slab.
          const radial = point.fromBufferAttribute(p, k).applyMatrix4(inverse).length()
          const radius = d / Math.max(.001, radial)
          const contact = smooth((d - .7 * radius) / (.78 * radius + feather))
          shade.setX(k, Math.max(.41, shade.getX(k) * (1 - weight * (1 - contact))))
        }
    }
  }
  scene.add(rocks)
  // Many stones lean on each other. Forget the places inside a neighbour,
  // where a bush would only show the tips of its branches.
  const buried = new Set<number>()
  if (cove || park) for (let i = 0; i < rocks.count; i++) {
    rocks.getMatrixAt(i, pivot.matrix)
    const { x, z } = pivot.position.setFromMatrixPosition(pivot.matrix)
    const reach = 1.25 * pivot.matrix.getMaxScaleOnAxis()
    pivot.matrix.invert()
    perches.forEach(({ at, stone }, k) => {
      const dx = at.x - x, dz = at.z - z
      if (stone === i || dx * dx + dz * dz > reach * reach) return
      const q = pivot.position.set(at.x, at.y + .12, at.z).applyMatrix4(pivot.matrix), r = q.length()
      if (r < bulge(q.x / r, q.y / r, q.z / r)) buried.add(k)
    })
  }
  // Keep the den on rock. The 20 m park station is a deeper sand flat.
  if (cove || (park && dive.target <= 15)) {
    const x = park ? 3.38 : -2.46, z = park ? -.86 : .72
    lobsterDen(world,mat.uniforms.stone,x,height(x,z)+.089,z,park ? -1.12 : 1.86)
    rockpool(world,mat.uniforms.stone,height)
    overgrow(scene, mat.uniforms.cover)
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
  rocks.name = 'Reef boulders'
  return { height, perches: perches.filter((_, k) => !buried.has(k)) }
}

// Frame the line from both the shore and the seaward side. The front
// row marks the edge of the clearing, with open lanes between plants
// into the darker forest behind. Low detail keeps the first eight.
const stand = [
  [-4.35, .9], [-4.65, 4.2], [-6.9, -1.1], [-4.4, -3.6], [-7.3, 2.7], [-4.6, 7.3],
  [-7.1, -5.5], [-6.7, 5.9], [-5, -7.4], [-8.9, .8], [-8.4, 8.5],
]
// How the fronds of one plant lean, bow and wind on their way up.
function habit(plant: number, park: boolean) {
  const own = randGen(311 + 97 * plant)
  const phase = own() * tau
  const flow = 2.5 + 1.1 * (own() - .5)
  const lean = park ? -.5 + .75 * own() : -1.1 + 1.2 * own()
  const along = 1.5 * (own() - .5)
  const bow = .5 + .75 * own()
  return { phase, flow, lean, along, bow, tone: own() }
}
type Habit = ReturnType<typeof habit>
// Where a frond is, `h` metres above its holdfast in water `full` metres deep.
function bearing({ phase, lean, along, bow }: Habit, x: number, z: number, h: number, full: number, spread: number): [number, number] {
  const u = h / full
  const loose = smooth(h / 1.6) * (.06 + .2 * u)
  const angle = spread + h * .33
  return [
    x + lean * u - .42 * bow * sin(PI * u) + (.24 * (sin(h * .62 + phase) - sin(phase)) + .07 * sin(h * 1.9 + spread * 3)) * smooth(h) + loose * cos(angle),
    z + along * u + bow * sin(PI * u) * .8 + (.29 * (cos(h * .53 + phase) - cos(phase)) + .08 * sin(h * 1.6 + spread * 5)) * smooth(h) + loose * sin(angle),
  ]
}
// The tall fronds that stand nearest to the line at either level of detail.
// Each tells how deep its tip is, and where it is at any depth below that, for
// the animals that live beside it.
export function frontRow({ site, target }, floor: (x: number, z: number) => number) {
  const park = site.id === 39
  const plants = park ? casinoClumps(target, true).map(([x, z], j) => [x, z, Math.floor(j / 3), j % 3]).filter(([, , , member]) => member < 2)
    : stand.slice(0, 8).map(([x, z], plant) => [x, z, plant, 0])
  return plants.map(([x, z, plant, member]) => {
    const own = habit(plant, park), full = floor(x, z) + .41
    return { away: hypot(x, z), top: member ? .24 * full : 0, at: (depth: number) => bearing(own, x, z, full - depth, full, member * 2.1 + own.phase) }
  }).sort((a, b) => a.away - b.away)
}

export function kelp(w, rng) {
  const { sea, scene, low } = w
  const bottom = w.dive.site.max + 3
  const cove = w.dive.site.id === 30
  const park = w.dive.site.id === 39
  const clumps = park ? casinoClumps(w.dive.target,low) : null
  const { height: ground, perches } = reef(w, rng, bottom, clumps)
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
    indices: number[] = [],
    pictures: number[] = []
  const roots: number[] = []
  let rootY = 0
  function vertexAt(p: number[], n: number[], a: number, side: number, free: number, hue: number, trait: number[]) {
    positions.push(p[0], p[1], p[2])
    normals.push(n[0], n[1], n[2], 0)
    traits.push(trait[0], trait[1], trait[2], trait[3])
    uv.push(Math.round(32767 * a), Math.round(32767 * side))
    blade.push(free, hue)
    roots.push(rootY)
  }
  function ladder(steps: number, columns = 2, into = indices) {
    const i = positions.length / 3 - columns * (steps + 1)
    for (let j = 0; j < steps; j++) for (let k = 0; k < columns - 1; k++) {
      const a = i + j * columns + k, b = a + columns
      into.push(a, a + 1, b + 1, a, b + 1, b)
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
  // Anchor each float to a rendered segment. Between samples the smooth
  // curve can miss that segment by a whole stipe diameter.
  function stipe(...shape: Parameters<typeof round>) {
    const start = positions.length, steps = shape[0]
    round(...shape)
    return (u: number) => {
      const row = Math.min(steps - 1, Math.floor(u * steps)), along = u * steps - row
      const offset = start + row * 6 // two sides of the strip
      return [0, 1, 2].map(k => positions[offset + k] * (1 - along) + positions[offset + k + 6] * along)
    }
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
        roots.length = n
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
    flow: number, root: number, main: boolean, tone: number, steps: number, away: number
  }
  const fronds: Frond[] = []
  for (const { x, z, plant, member } of holdfasts) {
    const root = ground(x, z) - .41
    const own = habit(plant, park), { flow, phase, tone } = own
    const near = hypot(x, z) < 6.4
    const steps = low ? 5 : near ? 8 : hypot(x, z) < 8.2 ? 6 : 5
    // Two of the young fronds fork from the base of the first stipe.
    for (let k = 0; k < (member === 0 && !low ? 2 : 1); k++) {
      const surface = member === 0 && !k
      const vary = random()
      const height = surface ? -root - .15 : -root * (member === 1 ? .76 + .2 * vary : k ? .5 + .3 * vary : .32 + .44 * vary)
      const spread = member * 2.1 + k * 1.2 + phase
      const full = -root
      const stem = (a: number) => {
        const h = height * a, [sx, sz] = bearing(own, x, z, h, full, spread)
        return [sx, root + h, sz]
      }
      fronds.push({ stem, height, near, surface, flow, root, main: !k, tone, steps, away: hypot(x, z) })
    }
  }
  // Work outwards from the line, where the cameras are.
  fronds.sort((a, b) => a.away - b.away)
  for (const frond of fronds) {
    rootY = frond.root
    frond.stem = stipe(Math.ceil(frond.height * 2.2), frond.main ? .56 : .54, .74, a => .0074 - .003 * a, frond.stem)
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
    const branch = stipe(low ? 9 : 14, 2.42, .95, a => .006 - .003 * a, tip)
    const count = Math.round(length * (low ? 5.4 : 8))
    for (let i = 0; i < count; i++) {
      const u = .06 + .94 * i / count
      const [X, Y, Z] = branch(u)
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
  if (cove || park) {
    // Southern sea palms grow in stands on the ledges. A stiff stipe forks
    // once and each arm carries a crown of long, drooping blades.
    const place = randGen(1207)
    const palms = low ? 15 : 34
    for (let j = 0, tries = 0; j < palms && tries < 400; tries++) {
      const az = place() * tau, r = 2.2 + 6.6 * pow(place(), .8)
      const x = r * cos(az), z = r * sin(az)
      const stand = sin(x * 1.1 + 2.3) + sin(z * 1.27 - .8) + .6 * sin(x * .53 - z * .71)
      const y = ground(x, z) - .05
      if (stand < .35 || (park && (Math.abs(x) < 2.51 || y < -19.5))) continue
      j++
      rootY = y
      const tall = .34 + .4 * place(), heading = place() * tau, tilt = .16 * tall
      const seed = .02 + .55 * place(), light = .62 + .3 * place()
      const top = [x + tilt * cos(heading), y + tall, z + tilt * sin(heading)]
      round(2, -.14, light, a => .0155 - .005 * a, a => [x + tilt * a * a * cos(heading), y + tall * a, z + tilt * a * a * sin(heading)])
      for (const arm of [-1, 1]) {
        const way = heading + 1.57 * arm + .4 * (place() - .5)
        const long = .07 + .06 * place()
        const crown = [top[0] + long * cos(way), top[1] + .055, top[2] + long * sin(way)]
        round(1, -.14, light, () => .0075, a => top.map((v, k) => v + (crown[k] - v) * a))
        const count = low ? 4 : 6
        for (let i = 0; i < count; i++)
          strap(crown, .26 + .28 * place(), way + (i - (count - 1) / 2) * .95 + .5 * (place() - .5), seed, light, place())
      }
    }
    // Bushes of red and brown algae hold on to the stones between them.
    const next = randGen(6061 + w.dive.site.id)
    const clear = ({ at }) => hypot(at.x, at.z) < 10.5 && !(park && (Math.abs(at.x) < 2.2 || at.y < -21))
    const spots = perches.filter(clear)
    const bushes = Math.min(spots.length, low ? 90 : 330)
    for (let j = 0; j < bushes; j++) {
      const { at, up, size } = spots[Math.floor((j + next()) * spots.length / bushes)]
      const kind = Math.floor(4 * next()), tall = (.15 + .25 * next() * next() + .06 * next()) * Math.min(1.3, .75 + .45 * size)
      const axis = up.clone().multiplyScalar(.5).add(new T.Vector3(.3 * (next() - .5), .8, .3 * (next() - .5))).normalize()
      const turn = next(), light = .55 + .35 * next(), tone = next(), wide = tall * (.95 + .5 * next()) / 2 / clusterWidth
      rootY = at.y
      // The fractional part of the seed sets the bearing within a half
      // circle. The shorter fan crosses the first almost at right angles.
      for (const k of [0, 1]) {
        const seed = (kind + .02 + .96 * ((turn + .5 * k) % 1)) / 4
        const trait = [seed, light, tone, wide * (k ? .76 : .92)]
        for (const a of [0, 1]) {
          const p = at.clone().addScaledVector(axis, tall * (k ? .86 : 1) * a - .02).toArray()
          for (const side of [-1, 1]) vertexAt(p, axis.toArray(), a, side, a, -4, trait)
        }
        ladder(1, 2, pictures)
      }
    }
  }
  // One stiff blade of a sea palm. It has no float, arches over and hangs.
  function strap(base: number[], length: number, azimuth: number, seed: number, light: number, own: number) {
    const steps = low ? 2 : 3
    const cx = cos(azimuth), cz = sin(azimuth)
    let out = 0, up = 0, last = 0
    for (let j = 0; j <= steps; j++) {
      const a = j / steps
      const pitch = .75 - (1.7 + .7 * own) * (a + last) / 2, now = .75 - (1.7 + .7 * own) * a
      out += cos(pitch) * (a - last) * length
      up += sin(pitch) * (a - last) * length
      last = a
      const half = length * .095 * sleeve(a)
      const lift = .35 * half * sin(6 * a + own * 9)
      for (const k of [-1, 1])
        vertexAt([base[0] + out * cx - k * half * cz, base[1] + up + k * lift, base[2] + out * cz + k * half * cx],
          [-sin(now) * cx * .87 - k * .48 * cz, cos(now) * .87, -sin(now) * cz * .87 + k * .48 * cx],
          a, k, a, -.14, [seed, light * (.7 + .3 * a), .04 + .16 * own, length * .95])
    }
    ladder(steps)
  }

  // The forest goes on behind the plants that are modelled blade by blade.
  // There a whole frond is one strip winding up the stipe. The floating
  // canopy spreads over both in broken mats.
  const clusters: number[][] = []
  if (cove || park) {
    const place = randGen(5113 + w.dive.site.id), gather = randGen(9241 + w.dive.site.id)
    const plants = low ? 14 : 26
    for (let j = 0; j < plants; j++) {
      let x: number, z: number
      if (park) {
        x = -(j % 3 ? 11.6 : 9.4) - (j % 3 ? 6.4 : 1.8) * place()
        z = (j / plants - .5) * 29 + 1.6 * (place() - .5)
      } else {
        // Most of them stand inshore. A few close the far side of the bay.
        const wide = j % 6 === 5
        const bearing = wide ? -1.9 + 3.8 * j / plants : PI - 1.62 + 3.24 * (j + .8 * (place() - .5)) / plants
        const r = wide ? 13.6 + 1.8 * place() : 10.8 + 4.6 * place()
        x = r * cos(bearing)
        z = r * sin(bearing)
      }
      const phase = place() * tau, lean = place() - .5, tone = place()
      const members = low || place() < .75 ? 1 : 2, bundle = low ? 3 : 4
      for (let k = 0; k < bundle; k++) {
        // From the line a plant is a column. More fronds of the same holdfast
        // wind around the first, part on the way up and end at their own height.
        const more = k >= members, turn = phase + 2.4 * k, part = more ? .3 + .42 * gather() : 0, wind = .24 + .2 * gather()
        const reach = more ? .58 + .38 * gather() : k ? .5 + .35 * place() : 1
        const along = (h: number): [number, number] => {
          const out = part * (.3 + .7 * smooth(h / 4))
          return [
            x + lean * h / 9 + .42 * sin(h * .37 + phase) + (more ? out * cos(turn + wind * h) : .3 * k * cos(phase)),
            z + .4 * cos(h * .31 + phase) + (more ? out * sin(turn + wind * h) : .3 * k * sin(phase)),
          ]
        }
        // Look for the bed below the foot, which the bends move off the centre.
        const base = ground(...along(0)) - .3
        const height = -base * reach - .1
        const steps = Math.ceil(height / (more ? 2.2 : 1.5))
        const at = (h: number) => {
          const [px, pz] = along(h)
          return [px, base + h, pz]
        }
        rootY = base
        const own = more ? gather : place, offset = own()
        const spanY = frondSpan * (1 + .14 * sin(turn + phase))
        // The seed also gives the bearing of a frond. Share the half circle
        // out among the fronds of a plant.
        const seed = (k % 2 ? .5 : 0) + .02 + .46 * ((tone + (k + .3 * own()) / bundle) % 1)
        for (let i = 0; i <= steps; i++) {
          const h = height * i / steps, p = at(h), q = at(h + .1)
          const span = hypot(q[0] - p[0], .1, q[2] - p[2])
          const axis = [(q[0] - p[0]) / span, .1 / span, (q[2] - p[2]) / span]
          // Fronds taper towards the growing tip and thin out near the rock.
          const wide = (.4 + .6 * smooth(h / 3.5)) * (k ? 1 - .4 * i / steps : 1) * (more ? .88 + .12 * sin(1.3 * h + turn) : 1)
          const trait = [seed, .55 + .4 * h / -base, .25 + .5 * tone, wide]
          for (const side of [-frondReach, 0, frondReach]) vertexAt(p, axis, (h / spanY + offset) / repeats, side, i === steps ? 1 : 0, -2, trait)
          // The shade of a plant is that of its first fronds. It stays as
          // light around the line as before.
          if (i && !more) clusters.push([p[0], p[1] - height / steps / 2, p[2], clusterWidth * .7 * height / steps, clusterWidth * wide])
        }
        ladder(steps, 3, pictures)
      }
    }
    // Patches of canopy where the fronds of neighbouring plants meet. None
    // drifts between the sun and the first metres of the dive.
    const raft = low ? 9 : 17, drift = randGen(7331 + w.dive.site.id)
    for (let j = 0; j < raft; j++) {
      let x: number, z: number
      if (park) {
        x = -6.7 - 7.8 * drift()
        z = (j / raft - .5) * 25 + 2 * (drift() - .5)
      } else {
        const bearing = PI - 1.25 + 2.5 * (j + drift()) / raft
        const r = 6.1 + 7.2 * drift()
        x = r * cos(bearing)
        z = r * sin(bearing)
      }
      const open = () => {
        const s = Math.max(0, Math.min(8 * slant[0], (-x - z - .49) / 2))
        return hypot(x + s, z + .49 + s)
      }
      while (open() < 2.6) { x *= 1.04; z *= 1.04 }
      const size = 1.3 + .7 * drift(), turn = 2.4 + .8 * drift()
      const seed = (j % 2 ? .5 : 0) + .02 + .46 * drift(), tone = drift()
      rootY = -9
      for (let row = 0; row < 3; row++) for (let col = -1; col <= 1; col++) {
        const u = (row - 1) * size, v = col * size
        const y = -.012 - .034 * drift()
        vertexAt([x + u * cos(turn) - v * sin(turn), y, z + u * sin(turn) + v * cos(turn)], [0, 1, 0], row / 2, col, 0, -3,
          [seed, 1, .1 + .5 * tone, 1])
      }
      ladder(2, 3, pictures)
      clusters.push([x, -.03, z, 2.4 * size * size, size * .9])
    }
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
        // The columns beside the line are bare at the foot, where divers pass.
        const kept = next() > lower * .42 + .3 * smooth((missing - .7) / .7) || rest < 1.2
        if (kept && !(frond.near && h < 3)) list.push({ frond, h })
        // New blades split from the growing tip and separate with age. The
        // columns beside the line carry most of the leaves.
        h += spacing * (frond.near ? .74 : 1.12) * (.72 + .56 * next()) * (.36 + .64 * smooth(rest / 1.4))
      }
    }
    return list
  }
  const cost = (list: { frond: Frond }[]) =>
    list.reduce((sum, { frond }) => sum + 4 + (frond.steps + 1) * (frond.near && !low ? 3 : 2), positions.length / 3)
  let spacing = .15, list = nodes(spacing)
  while (cost(list) > ceiling) list = nodes(spacing *= 1.05)
  let previous: Frond | undefined, count = 0
  for (const { frond, h } of list) {
    if (frond !== previous) count = 0
    previous = frond
    const { stem, height, near, flow, root, tone, steps } = frond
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
      light: shade, steps, gutter: near && !low,
      azimuth: heading, turn: -side * (.2 + .7 * random()),
      pitch: .35 + .6 * tilt, fall: lifted ? .1 + .5 * random() : 1.3 + (near ? 1.15 : .85) * random(),
      roll: side * (.25 + .8 * random()), twist: 1.7 * (random() - .5), wave: (near ? .1 : .06) + (near ? .2 : .1) * random(),
    })
    if (!kept) {
      positions.length = 3 * start
      normals.length = traits.length = 4 * start
      uv.length = blade.length = 2 * start
      roots.length = start
      indices.length = faces
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('normal', new T.Int8BufferAttribute(normals.map(n => Math.round(127 * Math.max(-1, Math.min(1, n)))), 4, true))
  geo.setAttribute('uv', new T.Int16BufferAttribute(uv, 2, true))
  geo.setAttribute('blade', new T.Float32BufferAttribute(blade, 2))
  geo.setAttribute('trait', new T.Uint8BufferAttribute(traits.map(n => Math.round(255 * Math.max(0, Math.min(1, n)))), 4, true))
  geo.setAttribute('rootY', new T.Float32BufferAttribute(roots, 1))
  // Nearer leaves are drawn first and hide much of what stands behind them.
  geo.setIndex([...indices, ...pictures])
  if (cove || park) w.canopyShade = canopyShade(geo, bottom, low, clusters)
  const { trains, strength } = seaState(w.dive.site)
  const train = ([x, z, rate, lift]) => ({ value: new T.Vector4(x, z, rate, lift * strength) })
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    // Antialias the outlines cut by the shader with the existing samples.
    alphaToCoverage: true,
    uniforms: { ...sea.u, trainA: train(trains[0]), trainB: train(trains[1]), clusters: { value: frondAtlas(low) }, tissueMap: { value: tissueMap() } },
    defines: { CLUSTER: clusterWidth.toFixed(2), CROWN: (park ? .64 : .52).toFixed(2), ...(park ? { AVALON: 1 } : {}), ...(low ? { LEAN: 1 } : {}), ...(w.zone===4 ? {SWIMMING:1} : {}) },
    vertexShader: surge,
    fragmentShader: frond,
  })
  const plants = mesh(scene, geo, material, 0, 0, 0)
  plants.name = 'Giant kelp'
  // Coverage is not transparency. In the canvas it would clip the brightest
  // leaves of a saved photo. Mask it, as blending it away would make the GPU
  // shade every hidden leaf.
  const alpha = (write: boolean) => (r: T.WebGLRenderer) => r.getContext().colorMask(true, true, true, write)
  plants.onBeforeRender = alpha(false)
  plants.onAfterRender = alpha(true)
  plants.userData.sceneryMargin = 1.1 // Include both surge and blade bend.
}
