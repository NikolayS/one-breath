// Shading for the swimmer's face. The suit's program calls these for the
// fragments that belong to skin, eyes, lashes and teeth, so a face still
// draws with the body in a single call. Lengths are metres in bind space.
import { EYE, globe } from './face.ts'
import { bandCode, sealCode } from './mask-fit.ts'

const f = (n: number) => n.toFixed(6)
const eyeball = `vec3(${f(globe.x)},${f(globe.y)},${f(globe.z)})`

// Direction of the sun in air, and of the bright surface under water.
const sources = `
const vec3 SUN=vec3(-.50381,.71449,.48549), WINDOW=vec3(-.47905,.85545,.19675);
// How far the upper and the lower lid have moved towards a full blink.
vec2 lids(){
  float squint=clamp(.13+.83*focus.y+.19*relief,0.,1.);
  vec2 rest=vec2(.25*squint+.10*expression.z+.175*focus.x,1.6*squint+.55*relief);
  return mix(rest,vec2(1.),expression.x);
}`

// An effort, as the brows and the lips show it.
const effort = `
float effort(){return clamp(.95*expression.z+1.05*focus.y-.10,0.,1.);}`

export const faceVertex = `
attribute vec4 trait,horizonA,horizonB;
uniform vec4 headQ;
uniform float waterY;
varying vec4 feature;
${sources}${effort}
// Lids turn about the centre of the eye. The jaw, the brow and the lips
// follow weights that were eased across the mesh itself.
vec3 expressFace(vec3 p,inout vec3 n){
  float kind=floor(trait.z*4.+.5), x=abs(position.x), y=position.y;
  if(kind<1.5 && y>.709 && y<.779){
    vec2 socket=vec2(x-.0315,y-.737);
    float bare=smoothstep(.112,.131,position.z)*(1.-min(1.,2.2*abs(trait.x)));
    float tension=focus.y+.21*expression.z;
    float brow=1.-smoothstep(.002,.018,abs(socket.y-.017));
    float pad=1.-smoothstep(.001,.014,abs(socket.y+.011));
    float width=1.-smoothstep(.011,.03,abs(socket.x));
    float ease=relief+max(0.,-rounded)*.56;
    p.y+=bare*width*(tension*(.00167*pad-.00109*brow)
      +(.00128+position.x*.013)*brow*ease+.00119*pad*ease);
    // The brows draw down and together. Their inner ends go farthest.
    float tight=bare*effort()*(1.-smoothstep(.002,.0215,abs(y-.7565)));
    float inner=1.-smoothstep(.012,.040,x);
    p.y-=tight*(.0012+.0032*inner);
    p.x-=sign(position.x)*tight*.0026*smoothstep(.003,.013,x)*inner;
    p.z+=tight*.0010*inner;
  }
  if(trait.x!=0.){
    vec2 shut=lids();
    float a=trait.x*(trait.x>0.?shut.x:shut.y), c=cos(a), s=sin(a);
    vec2 q=p.yz-${eyeball}.yz;
    p.yz=${eyeball}.yz+vec2(q.x*c-q.y*s,q.y*c+q.x*s);
    n.yz=vec2(n.y*c-n.z*s,n.z*c+n.y*s);
  }
  // The lids press the eye back as they close over the tear duct.
  if(abs(kind-${EYE}.)<.5)p.z-=.0024*expression.x*expression.x;
  // The gathered skin above the eye rolls out over it on a blink.
  float fold=max(0.,trait.w), shutting=lids().x;
  if(kind>2.5)p.yz-=fold*fold*shutting*vec2(.0036,.0008)*step(kind,3.5);
  else if(fold>0.){
    // Shut, it takes the curve of the eye in place of its own crease.
    p.z+=.0136*fold*(1.-fold)*shutting;
    vec3 dome=normalize(vec3((x-${f(globe.x)})*(position.x<0.?-.55:.55),p.yz-${eyeball}.yz));
    n=normalize(mix(n,dome,smoothstep(0.,.32,fold)*shutting*shutting));
  }
  p.yz-=trait.y*mouth*vec2(.012,.003);
  if(kind<3.5 && y>.635 && y<.702 && position.z>.112){
    vec2 uv=(position.xy-vec2(0.,.67))/vec2(.032,.013);
    float lips=exp(-dot(uv,uv))*smoothstep(.112,.146,position.z);
    p.x-=lips*rounded*.39*position.x;
    p.z+=lips*(.0046*rounded+.0012*mouth);
    float corner=smoothstep(.009,.023,x);
    // Lips pressed together, against the urge to breathe.
    float press=lips*effort()*(1.-smoothstep(.02,.18,mouth));
    p.y+=press*.22*(.6667-y);
    p.z-=press*.0011;
    p.y+=lips*(mouth*.0011*(1.-2.*trait.y)+corner*(relief-.48*rounded)*(.0029-.066*x));
  }
  return p;
}
// Look up how high the face rises around this point in the direction of
// the light. The surplus crosses zero at the edge of a cast shadow.
void shadeFace(vec3 world){
  feature=vec4(floor(trait.z*4.+.5),1.,0.,0.);
  if(feature.x<.5)return;
  vec3 light=world.y>waterY?SUN:WINDOW;
  light=normalize(light*mat3(modelMatrix));
  light=rotateBy(light,vec4(-headQ.xyz,headQ.w));
  float turn=mod(atan(light.y,light.x)*${f(4 / Math.PI)}+8.,8.);
  float slot=floor(turn);
  vec4 at=vec4(0.,1.,2.,3.), one=vec4(equal(at,vec4(mod(slot,4.)))), two=vec4(equal(at,vec4(mod(slot+1.,4.))));
  float a=dot(slot<3.5?horizonA:horizonB,one), b=dot(slot<2.5||slot>6.5?horizonA:horizonB,two);
  feature.y=light.z-(2.*mix(a,b,turn-slot)-1.);
  feature.zw=vec2(light.z,trait.w);
}`

// Wet skin, cloth and rubber all carry the same water.
export const beadCode = `// Seconds since this diver came up through the water. Below zero before that.
uniform float runoff;
// How much water still stands on them. It leaves at once at first, then slowly.
float soaked(){return runoff<0.?1.:.50+1.35*exp(-runoff*.115);}
// Beads of water. Sizes vary widely, most are tiny, and they gather where
// the film has drained unevenly. Returns the slope, coverage and the soft
// shadow that seats a bead on the skin.
vec4 beads(vec2 p,float size,float amount,float pixel){
  vec2 grid=mat2(.857,.515,-.515,.857)*p/size, seed=floor(grid);
  float pick=hash(seed+3.7), spread=hash(seed+9.1);
  float r=mix(.09,.40,spread*spread)*step(pick,amount);
  if(r<.05)return vec4(0.);
  vec2 d=fract(grid)-.5-(vec2(hash(seed+1.3),hash(seed+6.1))-.5)*(.92-2.*r);
  d=d*mat2(.857,.515,-.515,.857)/r;
  d*=vec2(1.+.25*pick/amount,1.-.18*spread);
  float q=length(d), aa=clamp(1.4*pixel/(size*r),.08,.9);
  float seen=1.-smoothstep(.35,.8,pixel/(size*r));
  return vec4(d,seen*(1.-smoothstep(1.-aa,1.,q)),seen*(1.-smoothstep(.7,1.75,length(d-vec2(.28,-.42)))));
}
// Water on its way down, in the same terms as a bead: heavy drops that each draw
// a thread behind them, fewer and slower as the diver drains.
vec4 runnels(vec2 p,float pixel){
  vec4 best=vec4(0.);
  if(runoff<.03||runoff>16.||pixel>.0022)return best;
  float fallen=.36*(1.-exp(-1.7*runoff))+.034*runoff;
  for(int k=0;k<2;k++){
    float layer=float(k), pitch=.0118-.0041*layer;
    float x=p.x/pitch+17.3*layer+.17*sin(p.y*103.+layer)+.11*sin(p.y*247.+2.*layer);
    float r=hash(vec2(floor(x),2.+layer)), along=(fallen*(.62+.76*r)+p.y)/.112+7.*r;
    float w=fract(along), left=.84*exp(-runoff*.30)+.09-hash(vec2(floor(x),floor(along)+.5));
    if(left<=0.)continue;
    float size=(.00125+.0011*r)*smoothstep(0.,.14,left), nose=size/.112;
    float ahead=max(0.,1.-w/nose), half1=size*(w<nose?sqrt(1.-ahead*ahead):mix(1.,.40,smoothstep(nose,3.6*nose,w))*(1.-smoothstep(.34,.92,w)));
    if(half1<1e-5)continue;
    float across=(fract(x)-.5-.42*(hash(vec2(floor(x),9.))-.5))*pitch/half1, aa=clamp(1.3*pixel/half1,.08,.9);
    float seen=(1.-smoothstep(.45,1.5,pixel/half1))*(1.-smoothstep(1.-aa,1.+.4*aa,abs(across)));
    if(seen>best.z)best=vec4(clamp(across,-1.,1.),w<nose?-ahead:.34*sin(p.y*540.+9.*r),seen,seen);
  }
  return best;
}`

export const faceFragment = `
varying vec4 feature;
uniform vec4 frame;
${sources}${effort}
vec3 decode(vec3 c){c=max(c,0.);return c*(c*(c*.3053+.6822)+.0125);}
vec3 encode(vec3 c){
  vec3 a=sqrt(max(c,0.)),b=sqrt(a);
  return max(.5851*a+.7831*b-.3683*sqrt(b),0.);
}
vec3 turnHead(vec3 a){
  a+=2.*cross(headQ.xyz,cross(headQ.xyz,a)+headQ.w*a);
  return normalize(mat3(modelMatrix)*a);
}
// The bare skin at this fragment, for the light of a lamp: its own colour, and how
// much of it there is.
vec4 ownSkin=vec4(0.);
// A lamp near the lens is brighter than the picture can hold. Let it show the
// colour of the skin and roll off, where it bleached a brown face to chalk.
vec3 underLamps(vec3 c,vec3 before){
  if(ownSkin.a<=0.||dusk<.42&&crewLight<=0.&&torchSource.w<=0.)return c;
  float peak=max(c.r,max(c.g,c.b)), was=max(before.r,max(before.g,before.b));
  float share=clamp(1.-was/max(peak,1e-4),0.,1.), top=max(ownSkin.r,max(ownSkin.g,ownSkin.b));
  // It is the light that rolls off. The pores and veins keep their contrast.
  float strong=.78*peak/max(top,.05);
  float held=min(peak,(strong>.44?.44+.32*(1.-exp((.44-strong)/.32)):strong)*max(top,.05)/.78);
  vec3 hue=mix(c/max(peak,1e-4),ownSkin.rgb/max(top,1e-4),.8*share);
  return mix(c,hue*held,ownSkin.a*smoothstep(0.,.35,share));
}
// The same point seen from either eye. The nearer it is, the more the
// two axes turn in towards each other.
vec3 irisAxis(float side){
  return normalize(vec3(3.55*expression.y*.0806-side*focus.z,-(1.05+2.93*focus.x)*.0806,1.));
}
vec3 intoHead(vec3 a){
  a=normalize(a*mat3(modelMatrix));
  return a+2.*cross(-headQ.xyz,cross(-headQ.xyz,a)+headQ.w*a);
}
// Bright sky over a darker sea, or the window of the surface from below.
vec3 surroundings(vec3 r,float dry){
  vec3 air=mix(vec3(.62,.74,.86),vec3(.20,.38,.70),smoothstep(.02,.75,r.y));
  air=mix(vec3(.03,.10,.12)+.22*tint*tint,air,smoothstep(-.10,.05,r.y));
  air+=vec3(1.,.93,.80)*(.55*pow(max(dot(r,SUN),0.),14.));
  vec3 sea=mix(vec3(.02,.10,.16),vec3(.36,.72,.86),smoothstep(-.25,.85,r.y));
  return mix(sea,air,dry);
}
// Microfacet highlight over a dielectric, relative to a white diffuser.
// From afar a pixel spans many directions, which widens the highlight.
float spread;
float shine(float nh,float rough){
  float a=rough*rough, a2=min(1.,a*a+spread), d=nh*nh*(a2-1.)+1.;
  return min(a2/(4.*d*d),60.);
}
float fresnel(float c,float base){float k=1.-c,s=k*k;return base+(1.-base)*s*s*k;}

${beadCode}

// Distance from the outline of the glass, relative to its size.
float lensEdge(float x,float y){
  vec2 rim=abs((vec2(x,y)-frame.xy)/frame.zw);
  return pow(pow(rim.x,2.6)+pow(rim.y,2.6),1./2.6)-1.;
}
${sealCode}${bandCode}
// Distance outside whatever is worn over the eyes, in units of about 3 cm.
float cover(float x,float y){
  return frame.w>.022?maskSeal(vec2(x,y))*33.:lensEdge(x,y);
}

vec4 complexion(){
  float kind=feature.x, x=abs(local.x), y=local.y, side=local.x<0.?-1.:1.;
  vec3 v=normalize(cameraPosition-P), n=normalize(N+1e-6*v);
  vec2 shut=lids();
  float pixel=length(fwidth(local));
  bool above=cameraPosition.y>0.||mirrorPass>.5;
  float dry=above?smoothstep(-.024,.009,P.y-waterY):0.;
  float near=1.-smoothstep(.00022,.0009,pixel);

  // Light. Linear, with the sky and the sea as two hemispheres.
  // Water takes the red out of the light long before it reaches the skin,
  // which leaves a face pale and cool instead of dyeing it green.
  float reach=exp(-depth*.043);
  float submersion=max(-P.y,0.)*(1.-.72*isPool);
  vec3 filtered=mix(vec3(1.,.99,.96),vec3(.35,.81,1.115),1.-exp(-.19*submersion));
  vec3 toLight=mix(WINDOW,SUN,dry);
  vec3 key=mix(filtered*(.36+1.25*ripple*reach),vec3(1.16,1.0,.83),dry);
  vec3 sky=mix(filtered*vec3(.62,.70,.74)*(.46+.54*reach),vec3(.40,.47,.58),dry);
  vec3 sea=mix(filtered*vec3(.10,.16,.19),vec3(.075,.12,.14)+.30*tint*tint*(.6+.8*ripple),dry);
  sea+=isPool*(1.-dry)*filtered*vec3(.24,.27,.27)*(.7+.6*ripple);
  // A glass and its skirt keep direct light off the eyes and the brow.
  vec2 rim=(vec2(x,y)-frame.xy)/frame.zw;
  float ring=cover(x,y);
  float within=masked*(1.-smoothstep(-.06,.02,ring));
  float contact=masked*exp(-max(ring,0.)*7.)*(1.-within);
  float frameShade=masked*(1.-within)*(1.-smoothstep(0.,.75,ring))*smoothstep(.35,-.55,rim.y);

  float open=feature.y, up=.5+.5*n.y, nv=max(dot(n,v),.001);
  float shelter=fabric.x*(1.-.55*contact);
  shelter*=mix(1.,.62+.20*smoothstep(.9,-.6,rim.y),within);
  float sunlit=(1.-.72*frameShade)*mix(1.,.10+.34*smoothstep(-.15,-.85,rim.y),within);

  if(kind>2.5 && kind<3.5){
    // Lashes. Hairs of different lengths lean together towards the tips.
    // Once they are finer than a pixel only their mean density remains.
    float along=faceUV.x, t=faceUV.y, fw=max(fwidth(along),1e-4), cover=0.;
    for(int k=0;k<3;k++){
      float spacing=.86+.13*float(k), s=along/spacing+.37*float(k), id=floor(s);
      float a=hash(vec2(id,3.+float(k))), b=hash(vec2(id,8.+float(k)));
      float reach1=.42+.58*b, u=t/reach1;
      float d=abs(fract(s)-.5-(a-.5)*.50*(1.-.4*t)-((b-.5)*.5+(a-.5)*.75)*t*t)*spacing;
      float w=(.060+.034*a)*sqrt(max(0.,1.-u));
      float hair=clamp((w-d)/fw+.5,0.,1.)*min(1.,2.6*w/fw)*step(u,1.);
      cover=max(cover,mix(hair,2.*w/spacing,smoothstep(.28,.8,fw/spacing)));
    }
    cover=max(cover,.90*(1.-smoothstep(.05,.26,t)));
    // Past the edge of the face there is nothing behind them to blend
    // with yet, so there each hair is either solid or absent.
    vec3 from=intoHead(v);
    cover=mix(cover,step(.42,cover),1.-smoothstep(.55,.85,from.z+.35*side*from.x));
    if(cover<.03)discard;
    vec3 hair=decode(mix(vec3(.115,.082,.066),vec3(.075,.058,.052),rescue));
    vec3 c=hair*(key*sunlit*.55+mix(sea,sky,.62)*shelter)+.010*sky*(1.-t);
    return vec4(encode(c)*(1.-.5*dusk),cover*.94);
  }

  vec3 albedo=vec3(.4),spec=vec3(0.),glow=vec3(0.);
  // What the surface mirrors: a single direction, and how much of it.
  vec3 ray=n;
  float mirror=0., recess=0.;
  vec3 wrap=vec3(.36,.17,.10);
  float rough=.50, wet=.0, oil=1., lampPoint=0.;
  vec3 h=normalize(toLight+v), nx=dFdx(n), ny=dFdy(n);
  spread=kind<1.5?min(.18,.5*(dot(nx,nx)+dot(ny,ny))):0.;

  if(kind<1.5){
    // Skin. The colour map is registered to the resting face.
    float cover=hasPortrait;
    // The map folds back on itself past the cheekbones and the chin.
    vec2 at=vec2(abs(faceUV.x-.51),1.-faceUV.y);
    at=vec2(at.x>.425?.85-at.x:at.x,at.y>.992?1.984-at.y:at.y);
    float flip=faceUV.x<.51?-1.:1.;
    if(rescue>.5){
      // The safety diver wears the map the other way round, with a slimmer
      // and straighter brow.
      float arch=max(0.,at.x-.29), off=at.y-(.184-.09*at.x+4.*arch*arch);
      at.y+=(.34*off-.010*smoothstep(.12,.27,at.x))*(1.-smoothstep(.035,.090,abs(off)))*smoothstep(.02,.06,at.x);
      flip=-flip;
    }
    // A closed lid unfolds out of its crease and faces the light. Skin that
    // was gathered at rest has no fine detail of its own to stretch.
    float lid=max(feature.w,0.), folded=lid*shut.x;
    vec3 photo=texture2D(portrait,vec2(.51+at.x*flip,1.-at.y)).rgb;
    if(folded>.03){
      vec2 clean=vec2(.51+(.232+(x-.032)*6.8)*flip,.545-.10*(1.-lid));
      vec3 even=mix(textureLod(portrait,clean,5.).rgb,textureLod(portrait,clean,.6).rgb,.72);
      photo=mix(photo,even*vec3(.86,.845,.855),.88*smoothstep(.01,.20,folded));
    }
    float relaxed=smoothstep(.03,.40,lid)*shut.x;
    shelter=mix(shelter,.94*mix(1.,.72,within),relaxed);
    open=mix(open,.3+feature.z,.75*relaxed);
    vec3 plain=vec3(.735,.505,.385);
    vec3 tone=mix(plain,photo,cover);
    float luma=dot(tone,vec3(.35,.5,.15));
    // Wrapped around the head, so that beads and pores keep their shape
    // on the cheeks and along the jaw.
    vec2 sheet=vec2(atan(local.x,local.z-.045)*.108-side*.9*max(0.,local.z-.162),y-.35*max(0.,.64-y));
    float broad=noise(sheet*210.), fine=.5, grit=.5;
    if(near>0.){fine=noise(sheet*1450.);grit=noise(sheet*3300.);}
    albedo=decode(tone*vec3(1.,.985,.975)+vec3(.012,.008,.006));
    // Melanin darkens the fair areas more than the lips and scars.
    // Under water the eye adapts to the dim face beside a bright hood.
    albedo=mix(albedo,pow(albedo,vec3(1.18,1.16,1.15))*mix(vec3(.74,.70,.68),vec3(.43,.392,.370),dry),rescue);
    albedo*=1.+(broad-.5)*vec3(.05,.10,.10);
    float beard=0.;
    if(rescue>.5 && y<.712){
      // A trimmed beard. Its hairs are the stubble on the jaw of the same
      // photograph, laid over each other three times.
      float line=.6555+.043*smoothstep(.030,.064,x)+.006*(broad-.5);
      vec2 lip=(vec2(x,y)-vec2(0.,.6660))/vec2(.0315,.0135);
      float tache=smoothstep(.037,.028,x+.35*max(0.,y-.678))*smoothstep(.6925,.6865,y+.10*x)*smoothstep(.6690,.6725,y);
      beard=max(smoothstep(line+.0055,line-.0045,y),tache)*smoothstep(.86,1.10,length(lip));
      beard*=1.-.55*exp(-pow((x-.0115)/.0055,2.)-pow((y-.6500)/.0045,2.));
      vec2 grow=vec2(abs(sheet.x),sheet.y);
      float bare=1., lod=log2(max(1.,pixel*8600.));
      for(int k=0;k<3;k++){
        vec2 cell=fract(grow*(62.+7.*float(k))+vec2(.37,.61)*float(k)), rim1=min(cell,1.-cell);
        float inner=smoothstep(0.,.14,min(rim1.x,rim1.y));
        vec3 hairs=textureLod(portrait,vec2(.82+.085*cell.x,.17+.115*cell.y),lod).rgb;
        bare*=1.-inner*smoothstep(.50,.24,dot(hairs,vec3(.35,.5,.15)));
      }
      float dense=mix(1.-bare,.58,smoothstep(.8,3.2,lod));
      albedo=mix(albedo*(1.-.30*beard),vec3(.0125,.0095,.0085),beard*dense*.94);
      beard*=.35+.65*dense;
    }
    if(folded>.05){
      // Thin skin over the eye: a flush, fine creases and faint veins.
      float line=abs(fract(lid*6.+.35*noise(vec2(x*260.,lid*3.)))-.5);
      albedo*=1.-folded*vec3(.10,.17,.17)*(1.-smoothstep(.05,.24,line))*(.4+.6*fine);
      albedo*=1.+folded*(vec3(.02,-.03,-.02)+(fine-.5)*.16);
    }
    float strain=expression.z;
    // Two folds stand between the brows when they draw together.
    float between=x-.0062-.10*(y-.7555);
    albedo*=1.-effort()*.34*exp(-between*between/.0000016)*(1.-smoothstep(.004,.0155,abs(y-.7570)));
    vec2 cheekUV=(vec2(x,y)-vec2(.039,.701))/vec2(.022,.017);
    albedo*=1.+strain*vec3(.16,-.09,-.07)*exp(-dot(cheekUV,cheekUV));

    // Moist linings of the eyelids, the lips and the mouth.
    // Between shut lids the moist edge turns into a dark crease.
    float mouthArea=step(y,.70), lining=max(0.,-feature.w);
    float crease=smoothstep(0.,.35,lining)*expression.x*expression.x*(1.-mouthArea);
    lining*=1.-crease; albedo*=1.-.62*crease; shelter*=1.-.6*crease;
    // Behind the lips there is little to light it but the opening itself.
    float throat=lining*mouthArea*smoothstep(.1665,.1570,local.z);
    float tongue=smoothstep(.0005,-.0065,y-.6665)*smoothstep(.0225,.012,x);
    shelter*=1.-(.95-.16*tongue*smoothstep(.1,.7,mouth))*throat; sunlit*=1.-.97*throat; recess=throat;
    vec3 membrane=mix(vec3(.62,.36,.31),mix(vec3(.46,.19,.18),vec3(.42,.17,.16),throat),mouthArea);
    albedo=mix(albedo,decode(membrane),lining*mix(.62,.86,mouthArea));
    vec2 lipUV=(vec2(x,y)-vec2(0.,.6665))/vec2(.0275,.0098);
    float lips=(1.-smoothstep(.62,1.05,length(lipUV)));

    // The nostrils are deeper than the mesh. Only skin lights them.
    float pit=smoothstep(.34,.15,luma)*step(abs(y-.6945),.011)*step(x,.020);
    shelter*=1.-.80*pit;
    // The lids are the thinnest skin there is. Light from behind comes through
    // them, and only the red of it is left.
    float thin=.27*lid*(1.-.45*shut.x)*(1.-lining)*(1.-crease);
    glow+=vec3(.34,.062,.026)*key*thin*sunlit*(1.-.55*rescue)*smoothstep(.62,-.30,dot(n,toLight));

    // Fine relief: pores, the grain of the lips and the map itself.
    float relief1=(fine-.5)*.000030+(grit-.5)*.000014;
    if(lips*near>0.)relief1=mix(relief1,(noise(vec2(local.x*1300.,y*170.))-.5)*.000085,lips);
    relief1+=luma*.00016*(1.-smoothstep(.735,.752,y));
    vec3 px=dFdx(P), py=dFdy(P), r1=cross(py,n), r2=cross(n,px);
    float det=dot(px,r1);
    // Leave it out where the facets stand at an angle to the smooth normal.
    float firm=smoothstep(.06,.35,abs(det)/max(1e-12,length(px)*length(py)));
    vec3 slope=sign(det)*(dFdx(relief1)*r1+dFdy(relief1)*r2)*near*firm;
    n=normalize(abs(det)*n-clamp(slope,-.5*abs(det),.5*abs(det)));
    ray=reflect(-v,n);

    // A thin film of water, broken into beads where it has drained.
    float seal=masked*within;
    // Under water there is no film at all, and skin turns matte.
    wet=dry*(1.-.8*seal)*(1.-lining*.5);
    vec2 zone=vec2(x*42.,(y-.704)*36.);
    oil=(1.-.62*beard)*(1.+.4*exp(-dot(zone,zone)))*(1.-.35*smoothstep(.70,.64,y)*(1.-lips))*(1.-.55*lid);
    rough=mix(.52,.38,max(lips,lining));
    vec3 tangent=normalize(cross(vec3(0.,1.,.001),n)), rise=cross(n,tangent);
    vec3 lh=vec3(dot(toLight,tangent),dot(toLight,rise),0.);
    float facing=smoothstep(-.02,.07,open)*sunlit;
    float fresh=clamp(soaked()-1.,0.,1.);
    vec4 drops=vec4(0.);
    if(near>.02 && wet>.3){
      float clear=(1.-smoothstep(.12,.55,lips+lining))*smoothstep(.0100,.0150,length(vec2((x-.0305)*.62,y-.7385)));
      float gather=smoothstep(.30,.62,noise(sheet*46.+3.));
      vec4 a=beads(sheet,.0068,.36*gather+.05+.20*fresh,pixel), b=beads(sheet+.0117,.0031,.40*gather+.08+.22*fresh,pixel);
      drops=a.z>.01?a:b.z>.01?b:a.w>b.w?a:b;
      drops.zw*=clear*wet*near;
      vec4 run=runnels(sheet,pixel);
      run.zw*=min(1.,wet+.35)*clear*step(folded,.05);
      if(run.z>drops.z)drops=run;
    }
    albedo*=1.-.20*drops.w*(1.-drops.z)*facing;
    if(drops.z>.01){
      // Each bead is a small lens. It mirrors the light as one hard point
      // and throws a soft glow across its far side.
      vec3 dome=normalize(n+1.05*(tangent*drops.x+rise*drops.y)/sqrt(max(.2,1.45-dot(drops.xy,drops.xy))));
      float far=dot(drops.xy,-normalize(lh.xy+1e-4));
      albedo*=1.+drops.z*(facing*.30*far*(.4+.6*length(drops.xy))-.07);
      float lit=facing*step(0.,dot(n,toLight));
      spec+=drops.z*key*lit*.030*shine(max(dot(dome,h),0.),.13);
      ray=reflect(-v,normalize(mix(n,dome,drops.z)));
      mirror=drops.z*fresnel(max(dot(dome,v),.25),.022)*shelter*shelter*.8;
    }
    // Continuous film between the beads, rippled by the skin beneath it.
    float film=0.;
    vec3 damp=n;
    if(wet>.01){
      float veil=smoothstep(.36,.70,.65*broad+.35*noise(sheet*74.));
      film=wet*soaked()*(.22+.78*veil)*(1.-drops.z)*(1.-.6*lid);
      vec2 jitter=near>.02?near*.17*(vec2(noise(sheet*640.+5.),noise(sheet*640.+31.))-.5):vec2(0.);
      damp=normalize(n+tangent*jitter.x+rise*jitter.y);
    }
    float nh=max(dot(n,h),0.), vh=max(dot(v,h),0.), nl=max(dot(n,toLight),0.);
    // A crease is too narrow to mirror the whole sun.
    float lit=facing*smoothstep(0.,.12,nl)*mix(smoothstep(.40,.80,fabric.x),1.,max(lips,lining));
    float fh=fresnel(vh,.028);
    spec+=key*lit*nl*fh*oil*(.72*shine(nh,rough)+.28*shine(nh,rough*.62));
    spec+=key*lit*nl*fresnel(vh,.02)*(film*.62+.26*lips+.35*lining)*shine(max(dot(damp,h),0.),.21+.09*max(lips,lining)-.05*fresh);
    // Rough skin never mirrors like glass, least of all inside a fold.
    float grazing=.028+.42*pow(1.-nv,5.);
    float hidden=clamp(pow(nv+shelter,1.6)-1.+shelter,0.,1.)*shelter;
    mirror+=(1.-pit)*hidden*(grazing-.010)*(.34*oil+(.55+.75*fresh)*film+.35*lips+.4*lining);
    float matte=mix(.20+.20*rescue,1.,dry);
    spec*=matte; mirror*=matte;
    // Fine hairs and the outer skin brighten a grazing view.
    glow+=albedo*sky*hidden*.24*pow(1.-nv,3.)*(1.-lining);
    // The skirt leaves a faint, damp groove once the mask is off.
    float trace=(1.-masked)*exp(-abs(ring+.03)*17.)*smoothstep(.012,.03,x)*(1.-smoothstep(.735,.752,y));
    albedo*=1.-trace*vec3(.05,.13,.13);
    shelter*=1.-.10*trace;
  }else if(kind>3.5){
    // Teeth. Only the front ones catch any light behind the lips. Their
    // edges round off, so each one carries its own soft highlight.
    float a=abs(faceUV.x)*23.5, upper=step(.6642,y);
    vec2 span=a<8.4?vec2(4.2,4.2):a<15.?vec2(11.7,3.3):a<22.?vec2(18.5,3.5):vec2(26.,4.);
    if(upper<.5)span=vec2(floor(a/5.4)*5.4+2.7,2.7);
    float across1=(a-span.x)/span.y, bow=across1*across1;
    float gum=1.-smoothstep(.13,.24,faceUV.y-.10*bow);
    albedo=decode(mix(vec3(.875,.835,.755)*(1.-.10*smoothstep(7.,20.,a)),vec3(.66,.34,.31),gum*upper));
    albedo*=1.-.72*smoothstep(.80,1.,abs(across1));
    float edge1=mix(.965-.10*bow*bow,1.,1.-upper);
    albedo*=1.-.8*smoothstep(edge1-.02,edge1+.02,faceUV.y)*upper;
    float show=smoothstep(.06,.60,mouth);
    shelter=(.14+.50*show)*(1.-.72*smoothstep(5.,21.,a))*mix(.45,1.,smoothstep(.05,.8,mix(1.-faceUV.y,faceUV.y,upper)));
    sunlit*=.20*show; open=max(open,.2);
    rough=.30; wrap=vec3(.4);
    n=normalize(n+turnHead(vec3(1.,0.,0.))*across1*bow*.55*(local.x<0.?-1.:1.));
    ray=reflect(-v,n);
    mirror=(.04+.3*pow(1.-nv,5.))*shelter*.8;
  }else{
    // The eye. A clear cornea bulges over a flat iris set behind it.
    vec3 centre=${eyeball}; centre.x*=side;
    // Meet the sphere itself, since the disc that carries it has facets.
    vec3 vh1=intoHead(v), o=local-centre;
    float b1=dot(o,vh1), d1=b1*b1-dot(o,o)+${f(globe.r ** 2)};
    if(d1>0.)o+=vh1*clamp(sqrt(d1)-b1,-.0012,.0012);
    vec3 e=normalize(o);
    vec3 axis=irisAxis(side);
    vec3 right=normalize(cross(vec3(0.,1.,0.),axis)), top=cross(axis,right);
    vec2 q=vec2(dot(e,right),dot(e,top))*${f(globe.r)};
    float rho=length(q), iris=.00580, s=rho/iris;
    vec2 dir=q/max(rho,1e-6);
    vec3 ve=vec3(dot(vh1,right),dot(vh1,top),dot(vh1,axis));
    float inside1=1.-smoothstep(.93,1.07,s);
    vec3 bulge=normalize(mix(e,normalize(right*q.x/.0079+top*q.y/.0079+axis*sqrt(max(.05,1.-rho*rho/.0000624))),inside1));
    vec3 ne=turnHead(bulge);
    // Follow the refracted view down to the iris.
    vec2 deep1=q-ve.xy/max(ve.z+.35,.3)*.0021*max(0.,1.-s*s);
    float si=length(deep1)/iris;
    vec2 di=deep1/max(length(deep1),1e-6);
    float dark=clamp(1.-dry+dusk+.4*within,0.,1.);
    float pupil=mix(.30,.43,dark);
    float strands=.40*noise(di*(9.+1.6*si)+3.)+.36*noise(di*(23.+3.*si)+11.)+.24*noise(di*(48.+6.*si)+27.);
    float ringed=exp(-pow((si-pupil-.17-.05*strands)/.13,2.));
    vec3 outer=mix(vec3(.275,.165,.098),vec3(.165,.094,.058),rescue);
    vec3 inner=mix(vec3(.410,.250,.130),vec3(.255,.148,.085),rescue);
    vec3 colour=mix(outer,inner,ringed)*(.70+.60*strands);
    colour*=1.-.62*smoothstep(.80,1.0,si+.04*strands);
    // Light through the cornea gathers on the far side of the iris.
    vec3 lh=intoHead(toLight);
    colour*=.90+.62*clamp(dot(di*si,-vec2(dot(lh,right),dot(lh,top))),-.4,1.);
    float hole=smoothstep(pupil-.045,pupil+.045,si);
    colour=mix(vec3(.018,.014,.013),colour,hole);
    // Off-white, warmer and redder towards the corners.
    float cornerward=smoothstep(.0075,.0155,abs(local.x-centre.x+.0012*side));
    vec3 white=mix(vec3(.835,.795,.760),vec3(.735,.560,.500),cornerward);
    float vein=noise(vec2(local.x*side*900.+3.*noise(local.xy*700.),y*2600.));
    white*=1.-vec3(.02,.12,.12)*smoothstep(.62,.95,vein)*(.25+.75*cornerward)*near;
    float duct=1.-smoothstep(.0196,.0224,x-.12*abs(y-.7354));
    white=mix(white,vec3(.70,.415,.37),duct);
    albedo=decode(mix(white,colour,inside1));
    // Distances to both lid margins in mm, corrected for a blink.
    float gap=faceUV.x+faceUV.y;
    float over=faceUV.x-shut.x*max(0.,gap-.8), under=faceUV.y-.8*shut.y;
    float lidShade=mix(.20,1.,smoothstep(-.2,3.1,over));
    lidShade*=mix(.62,1.,smoothstep(-.1,.9,under));
    // The ball turns away into both corners, where the lids keep the light out.
    lidShade*=1.-.42*smoothstep(.0058,.0128,rho);
    shelter=mix(shelter,1.,.45)*lidShade;
    sunlit*=lidShade;
    wrap=mix(vec3(.42,.30,.26),vec3(.25),inside1);
    n=normalize(mix(turnHead(e),ne,.35));
    ray=reflect(-v,ne);
    vec3 rh=intoHead(ray);
    float nve=max(dot(ne,v),0.), fe=.024+.30*pow(1.-nve,5.);
    // The brow, the lids and the lashes cut off the upper reflection.
    float free=(1.-smoothstep(.50,.93,rh.y+.35*(1.-smoothstep(.2,2.2,over))))*smoothstep(.05,.8,over);
    // The nose and the cheekbone fill the lower half of the mirror.
    free*=smoothstep(-.35,.30,rh.y)*mix(.35,1.,smoothstep(.15,.75,nve))*smoothstep(.0,.5,shelter);
    mirror=fe*free*(1.+.7*inside1)*(1.-.55*within);
    float glint=shine(max(dot(ne,h),0.),.085)*smoothstep(-.10,.02,open)*smoothstep(.05,.6,over);
    spec+=key*glint*.030*(1.-.6*within);
    // A small soft catch of light high on the cornea, from the open sky.
    // Under water it is the bright surface, and follows it as the head turns over.
    vec3 hh=intoHead(h);
    vec2 over1=.0079*vec2(dot(hh,right),dot(hh,top));
    over1*=min(1.,.0022/max(length(over1),1e-6));
    vec2 spark=q-mix(over1,vec2(-.00170,.00205),dry), pane=abs(spark+vec2(.00012,-.0002)*spark.x/.0006)-mix(vec2(.00072,.00034),vec2(.00036,.00026),dry);
    float catch1=(1.-smoothstep(.00008,.00046+.8*pixel,length(max(pane,0.))))*smoothstep(.1,.9,over);
    // From farther off it fills whole pixels. Spread the same light over them, or
    // the iris turns to silver and the eye to a stare.
    float haze=min(1.,.00082/(.00036+.8*pixel));
    catch1*=mix(1.,haze*sqrt(haze),dry);
    catch1+=.05*(1.-smoothstep(.0002,.0011+pixel,length(q-vec2(.0021,-.0023))));
    spec+=mix(vec3(.60,.80,.86)*(.45+.55*reach),vec3(.86,.93,1.),dry)*catch1*(1.-.5*within*dry)*(1.-.5*dusk);
    // A lamp beside the lens stands in the wet eye as one hard point.
    if(dusk>.42){
      vec3 hl=intoHead(v+vec3(0.,.22,0.));
      vec2 to=.0079*vec2(dot(hl,right),dot(hl,top))/length(hl);
      lampPoint=(1.-smoothstep(.00018,.00056+.8*pixel,length(q-to)))*smoothstep(.1,.8,over)*(1.-expression.x);
    }
    // The tear film climbs the lower lid and shines along its edge.
    float tear=(1.-smoothstep(.05,.42+.4*pixel*1000.,abs(under-.16)))*(1.-expression.x);
    spec+=mix(sea,sky,.75)*tear*.34*mix(1.,.42/(.42+.4*pixel*1000.),dry)*(.45+.55*noise(vec2(x*820.,1.)));
    rough=.35;
    // Shut lids leave no more than the dark line between them.
    float dimmed=1.-.93*smoothstep(.70,1.,expression.x);
    albedo*=dimmed; spec*=dimmed; mirror*=dimmed;
  }

  spec+=surroundings(ray,dry)*mirror;

  // Diffuse light. Red travels furthest through living tissue, so the
  // edge of a shadow is warm and never quite hard.
  float nl=dot(n,toLight);
  vec3 soft=clamp((nl+wrap)/((1.+wrap)*(1.+wrap)),0.,1.);
  vec3 shadow=smoothstep(-.14*(.35+wrap*1.8),.10*(.4+wrap),vec3(open));
  vec3 bounce=mix(sea,sky,smoothstep(-.10,1.08,up));
  float room=mix(shelter,1.,.10*(1.-recess));
  // Deep in a fold the colour of the sea has been lost on the way.
  // Under water nearly all the red went before it reached the face.
  bounce=mix(bounce,dot(bounce,vec3(.3,.5,.2))*mix(vec3(.72,1.02,.98),vec3(1.25,.92,.80),dry),.8*smoothstep(.50,.12,shelter)*step(kind,1.5));
  // Light that has already met skin returns redder from creases.
  // Beside the mask the shade is that of black silicone, without colour.
  float rubber=masked*exp(-max(ring,0.)*3.2);
  vec3 cavity=pow(vec3(room),mix(vec3(.74,.98,1.06),vec3(.98),rubber));
  // Whatever hides the sky from a fold is lit skin as well.
  vec3 near1=mix(vec3(.28,.128,.080),vec3(.10,.045,.028),rescue)*key*(1.-room)*(1.-.92*rubber)*step(kind,1.5)*(1.-.97*recess);
  vec3 surf=albedo*(key*soft*shadow*sunlit*mix(shelter,1.,.55)+bounce*cavity+near1)+spec+glow;

  // Hold the colour of bright skin while it rolls off towards white.
  float peak=max(surf.r,max(surf.g,surf.b));
  float limit=peak<.56?peak:.56+.44*(1.-exp(-(peak-.56)/.44));
  surf=mix(surf*limit/max(peak,1e-4),min(surf,1.),.25);
  surf=encode(surf);
  surf*=mix((1.-.50*fade)*(1.-.53*dusk),1.-.5*dusk,dry);

  ownSkin=vec4(encode(albedo),1.);
  if(dusk>.42){
    float front=max(dot(v,n),0.);
    float boost=cameraPosition.y<0.?.52:.36;
    ownLight=lamp(P)*ownSkin.rgb*vec3(.95,1.,1.06)*(.18+.78*front)*shelter*boost;
    ownLight=mix(ownLight,.80*ownLight,step(1.5,kind))+lamp(P)*lampPoint*vec3(.86,.95,1.);
    // A wet point mirrors the lamp itself, not the colour of what lies below.
    ownSkin.rgb=mix(ownSkin.rgb,vec3(.90,.97,1.),lampPoint);
  }
  return vec4(surf,1.);
}

// Bare hands, in the light that falls on the face above. Light fills a hand by
// way of its own colour. A fill of its own turned it grey beside the face.
vec3 bareHand(vec3 tone,vec3 n,vec3 v,float shelter,float dry,out vec3 lit){
  float reach=exp(-depth*.043), submersion=max(-P.y,0.)*(1.-.72*isPool);
  vec3 filtered=mix(vec3(1.,.99,.96),vec3(.35,.81,1.115),1.-exp(-.19*submersion));
  vec3 key=mix(filtered*(.36+1.25*ripple*reach),vec3(1.16,1.0,.83),dry);
  vec3 sky=mix(filtered*vec3(.62,.70,.74)*(.46+.54*reach),vec3(.40,.47,.58),dry);
  vec3 sea=mix(filtered*(vec3(.10,.16,.19)+isPool*vec3(.24,.27,.27)*(.7+.6*ripple)),vec3(.075,.12,.14)+.30*tint*tint*(.6+.8*ripple),dry);
  vec3 albedo=decode(tone*vec3(1.,.985,.975)+vec3(.012,.008,.006));
  // The face of a safety diver is lifted under water, where mask and hood shade it.
  // Their hands are out in the light and need little of that.
  albedo=mix(albedo,pow(albedo,vec3(1.18,1.16,1.15))*mix(vec3(.61,.574,.558),vec3(.43,.392,.370),dry),rescue);
  const vec3 wrap=vec3(.36,.17,.10);
  float nl=dot(n,mix(WINDOW,SUN,dry)), nv=max(dot(n,v),.001);
  vec3 soft=clamp((nl+wrap)/((1.+wrap)*(1.+wrap)),0.,1.);
  vec3 bounce=mix(sea,sky,smoothstep(-.10,1.08,.5+.5*n.y));
  bounce=mix(bounce,dot(bounce,vec3(.3,.5,.2))*mix(vec3(.72,1.02,.98),vec3(1.25,.92,.80),dry),.8*smoothstep(.50,.12,shelter));
  float room=mix(shelter,1.,.10);
  vec3 near1=mix(vec3(.28,.128,.080),vec3(.10,.045,.028),rescue)*key*(1.-room);
  vec3 c=albedo*(key*soft*mix(shelter,1.,.55)+bounce*pow(vec3(room),vec3(.74,.98,1.06))+near1);
  c+=surroundings(reflect(-v,n),dry)*(.018+.42*pow(1.-nv,5.))*shelter*mix(.10,.34,dry)+albedo*sky*shelter*.24*pow(1.-nv,3.);
  float peak=max(c.r,max(c.g,c.b)), limit=peak<.56?peak:.56+.44*(1.-exp(-(peak-.56)/.44));
  c=mix(c*limit/max(peak,1e-4),min(c,1.),.25);
  ownSkin.rgb=encode(albedo);
  lit=ownSkin.rgb*vec3(.95,1.,1.06)*(.18+.78*nv)*shelter;
  return encode(c)*mix((1.-.50*fade)*(1.-.53*dusk),1.-.5*dusk,dry);
}`
