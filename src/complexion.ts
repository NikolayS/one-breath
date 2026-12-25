// Shading for the swimmer's face. The suit's program calls these for the
// fragments that belong to skin, eyes, lashes and teeth, so a face still
// draws with the body in a single call. Lengths are metres in bind space.
import { globe } from './face.ts'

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

export const faceVertex = `
attribute vec4 trait,horizonA,horizonB;
uniform vec4 headQ;
uniform float waterY;
varying vec4 feature;
${sources}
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
  }
  if(trait.x!=0.){
    vec2 shut=lids();
    float a=trait.x*(trait.x>0.?shut.x:shut.y), c=cos(a), s=sin(a);
    vec2 q=p.yz-${eyeball}.yz;
    p.yz=${eyeball}.yz+vec2(q.x*c-q.y*s,q.y*c+q.x*s);
    n.yz=vec2(n.y*c-n.z*s,n.z*c+n.y*s);
  }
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

export const faceFragment = `
varying vec4 feature;
uniform vec4 frame;
${sources}
vec3 decode(vec3 c){c=max(c,0.);return c*(c*(c*.3053+.6822)+.0125);}
vec3 encode(vec3 c){
  vec3 a=sqrt(max(c,0.)),b=sqrt(a);
  return max(.5851*a+.7831*b-.3683*sqrt(b),0.);
}
vec3 turnHead(vec3 a){
  a+=2.*cross(headQ.xyz,cross(headQ.xyz,a)+headQ.w*a);
  return normalize(mat3(modelMatrix)*a);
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
float shine(float nh,float rough){
  float a=rough*rough, d=nh*nh*(a*a-1.)+1.;
  return min(a*a/(4.*d*d),60.);
}
float fresnel(float c,float base){float k=1.-c,s=k*k;return base+(1.-base)*s*s*k;}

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

// Distance from the outline of the glass, relative to its size.
float lensEdge(float x,float y){
  vec2 rim=abs((vec2(x,y)-frame.xy)/frame.zw);
  return pow(pow(rim.x,2.6)+pow(rim.y,2.6),1./2.6)-1.;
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
  float ripple=caustic(P), reach=exp(-depth*.043);
  float submersion=max(-P.y,0.)*(1.-.72*isPool);
  vec3 filtered=mix(vec3(1.,.99,.96),vec3(.25,.78,1.14),1.-exp(-.085*submersion));
  vec3 toLight=mix(WINDOW,SUN,dry);
  vec3 key=mix(filtered*(.36+1.25*ripple*reach),vec3(1.16,1.0,.83),dry);
  vec3 sky=mix(filtered*vec3(.62,.70,.74)*(.46+.54*reach),vec3(.40,.47,.58),dry);
  vec3 sea=mix(filtered*vec3(.10,.16,.19),vec3(.075,.12,.14)+.30*tint*tint*(.6+.8*ripple),dry);
  sea+=isPool*(1.-dry)*filtered*vec3(.24,.27,.27)*(.7+.6*ripple);
  // A glass and its skirt keep direct light off the eyes and the brow.
  vec2 rim=(vec2(x,y)-frame.xy)/frame.zw;
  float ring=lensEdge(x,y);
  float bridge=length((vec2(x,y)-vec2(0.,.705))/vec2(.021,.027))-1.;
  if(frame.w>.022)ring=min(ring,bridge*.8);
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
      float w=(.050+.028*a)*sqrt(max(0.,1.-u));
      float hair=clamp((w-d)/fw+.5,0.,1.)*min(1.,2.6*w/fw)*step(u,1.);
      cover=max(cover,mix(hair,2.*w/spacing,smoothstep(.28,.8,fw/spacing)));
    }
    cover=max(cover,.86*(1.-smoothstep(.02,.12,t)));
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
  float recess=0.;
  vec3 wrap=vec3(.36,.17,.10);
  float rough=.50, wet=.0, oil=1.;
  vec3 h=normalize(toLight+v);

  if(kind<1.5){
    // Skin. The colour map is registered to the resting face.
    float cover=hasPortrait;
    // The map folds back on itself past the cheekbones and the chin.
    vec2 at=vec2(abs(faceUV.x-.51),1.-faceUV.y);
    at=vec2(at.x>.425?.85-at.x:at.x,at.y>.992?1.984-at.y:at.y);
    // A closed lid unfolds out of its crease and faces the light. Skin that
    // was gathered at rest has no fine detail of its own to stretch.
    float lid=max(feature.w,0.), folded=lid*shut.x;
    vec3 photo=texture2D(portrait,vec2(.51+at.x*(faceUV.x<.51?-1.:1.),1.-at.y)).rgb;
    if(folded>.03){
      vec2 clean=vec2(.51+(.232+(x-.032)*6.8)*(faceUV.x<.51?-1.:1.),.545-.10*(1.-lid));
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
    float broad=noise(sheet*210.), fine=noise(sheet*1450.), grit=noise(sheet*3300.);
    albedo=decode(tone*vec3(1.,.985,.975)+vec3(.012,.008,.006));
    // Melanin darkens the fair areas more than the lips and scars.
    albedo=mix(albedo,pow(albedo,vec3(1.18,1.16,1.15))*vec3(.40,.365,.345),rescue);
    albedo*=1.+(broad-.5)*vec3(.05,.10,.10);
    if(folded>.05){
      // Thin skin over the eye: a flush, fine creases and faint veins.
      float line=abs(fract(lid*6.+.35*noise(vec2(x*260.,lid*3.)))-.5);
      albedo*=1.-folded*vec3(.10,.17,.17)*(1.-smoothstep(.05,.24,line))*(.4+.6*fine);
      albedo*=1.+folded*(vec3(.02,-.03,-.02)+(fine-.5)*.16);
    }
    float strain=expression.z;
    vec2 cheekUV=(vec2(x,y)-vec2(.039,.701))/vec2(.022,.017);
    albedo*=1.+strain*vec3(.16,-.09,-.07)*exp(-dot(cheekUV,cheekUV));

    // Moist linings of the eyelids, the lips and the mouth.
    float lining=max(0.,-feature.w), mouthArea=step(y,.70);
    // Behind the lips there is little to light it but the opening itself.
    float throat=lining*mouthArea*smoothstep(.1665,.1570,local.z);
    float tongue=smoothstep(.0005,-.0065,y-.6665)*smoothstep(.0225,.012,x);
    shelter*=1.-(.95-.16*tongue*smoothstep(.1,.7,mouth))*throat; sunlit*=1.-.97*throat; recess=throat;
    vec3 membrane=mix(vec3(.62,.36,.31),mix(vec3(.46,.19,.18),vec3(.42,.17,.16),throat),mouthArea);
    albedo=mix(albedo,decode(membrane),lining*mix(.62,.86,mouthArea));
    vec2 lipUV=(vec2(x,y)-vec2(0.,.6665))/vec2(.0275,.0098);
    float lips=(1.-smoothstep(.62,1.05,length(lipUV)));

    // Fine relief: pores, the grain of the lips and the map itself.
    float relief1=(fine-.5)*.000030+(grit-.5)*.000014;
    relief1=mix(relief1,(noise(vec2(local.x*1300.,y*170.))-.5)*.000085,lips);
    relief1+=luma*.00016*(1.-smoothstep(.735,.752,y));
    vec3 px=dFdx(P), py=dFdy(P), r1=cross(py,n), r2=cross(n,px);
    float det=dot(px,r1);
    vec3 slope=sign(det)*(dFdx(relief1)*r1+dFdy(relief1)*r2)*near;
    n=normalize(abs(det)*n-clamp(slope,-.5*abs(det),.5*abs(det)));

    // A thin film of water, broken into beads where it has drained.
    float seal=masked*within;
    // Under water there is no film at all, and skin turns matte.
    wet=dry*(1.-.8*seal)*(1.-lining*.5);
    vec2 zone=vec2(x*42.,(y-.704)*36.);
    oil=(1.+.4*exp(-dot(zone,zone)))*(1.-.35*smoothstep(.70,.64,y)*(1.-lips))*(1.-.55*lid);
    rough=mix(mix(.52,.36,lips),.24,lining);
    vec3 tangent=normalize(cross(vec3(0.,1.,.001),n)), rise=cross(n,tangent);
    vec3 lh=vec3(dot(toLight,tangent),dot(toLight,rise),0.);
    float veil=smoothstep(.36,.70,.65*broad+.35*noise(sheet*74.));
    float facing=smoothstep(-.02,.07,open)*sunlit;
    vec4 drops=vec4(0.);
    if(near>.02 && wet>.3){
      float clear=(1.-smoothstep(.55,1.,.7*lips+lining))*smoothstep(.0100,.0150,length(vec2((x-.0305)*.62,y-.7385)));
      float gather=smoothstep(.30,.62,noise(sheet*46.+3.));
      vec4 a=beads(sheet,.0068,.36*gather+.05,pixel), b=beads(sheet+.0117,.0031,.40*gather+.08,pixel);
      drops=a.z>.01?a:b.z>.01?b:a.w>b.w?a:b;
      drops.zw*=clear*wet*near;
    }
    albedo*=1.-.20*drops.w*(1.-drops.z)*facing;
    if(drops.z>.01){
      // Each bead is a small lens. It mirrors the light as one hard point
      // and throws a soft glow across its far side.
      vec3 dome=normalize(n+1.05*(tangent*drops.x+rise*drops.y)/sqrt(max(.2,1.45-dot(drops.xy,drops.xy))));
      float far=dot(drops.xy,-normalize(lh.xy+1e-4));
      albedo*=1.+drops.z*(facing*.30*far*(.4+.6*length(drops.xy))-.07);
      float lit=facing*step(0.,dot(n,toLight));
      spec+=drops.z*(key*lit*.030*shine(max(dot(dome,h),0.),.13)
        +surroundings(reflect(-v,dome),dry)*fresnel(max(dot(dome,v),.25),.022)*shelter*.7);
    }
    // Continuous film between the beads, rippled by the skin beneath it.
    float film=wet*(.22+.78*veil)*(1.-drops.z)*(1.-.6*lid);
    vec2 jitter=near>.02?near*.17*(vec2(noise(sheet*640.+5.),noise(sheet*640.+31.))-.5):vec2(0.);
    vec3 damp=normalize(n+tangent*jitter.x+rise*jitter.y);
    vec3 r=reflect(-v,n);
    float nh=max(dot(n,h),0.), vh=max(dot(v,h),0.), nl=max(dot(n,toLight),0.);
    float lit=facing*smoothstep(0.,.12,nl);
    float fh=fresnel(vh,.028);
    spec+=key*lit*nl*fh*oil*(.72*shine(nh,rough)+.28*shine(nh,rough*.62));
    spec+=key*lit*nl*fresnel(vh,.02)*(film*.62+.5*lips+.6*lining)*shine(max(dot(damp,h),0.),.21);
    // Rough skin never mirrors like glass, least of all inside a fold.
    float grazing=.028+.42*pow(1.-nv,5.);
    float hidden=clamp(pow(nv+shelter,1.6)-1.+shelter,0.,1.)*shelter;
    spec+=surroundings(r,dry)*hidden*(grazing-.010)*(.34*oil+.55*film+.35*lips+.4*lining);
    spec*=mix(.20,1.,dry);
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
    spec+=surroundings(reflect(-v,n),dry)*(.04+.3*pow(1.-nv,5.))*shelter*.8;
  }else{
    // The eye. A clear cornea bulges over a flat iris set behind it.
    vec3 centre=${eyeball}; centre.x*=side;
    // Meet the sphere itself, since the disc that carries it has facets.
    vec3 vh1=intoHead(v), o=local-centre;
    float b1=dot(o,vh1), d1=b1*b1-dot(o,o)+${f(globe.r ** 2)};
    if(d1>0.)o+=vh1*clamp(sqrt(d1)-b1,-.0012,.0012);
    vec3 e=normalize(o);
    vec3 axis=normalize(vec3((3.55*expression.y-.9*side)*.0806,-(1.05+2.93*focus.x)*.0806,1.));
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
    vec3 outer=mix(vec3(.275,.165,.098),vec3(.205,.118,.070),rescue);
    vec3 inner=mix(vec3(.410,.250,.130),vec3(.330,.190,.105),rescue);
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
    shelter=mix(shelter,1.,.45)*lidShade;
    sunlit*=lidShade;
    wrap=mix(vec3(.42,.30,.26),vec3(.25),inside1);
    n=normalize(mix(turnHead(e),ne,.35));
    vec3 r=reflect(-v,ne), rh=intoHead(r);
    float nve=max(dot(ne,v),0.), fe=.024+.30*pow(1.-nve,5.);
    // The brow, the lids and the lashes cut off the upper reflection.
    float free=(1.-smoothstep(.50,.93,rh.y+.35*(1.-smoothstep(.2,2.2,over))))*smoothstep(.05,.8,over);
    vec3 mirror=surroundings(r,dry);
    // The nose and the cheekbone fill the lower half of the mirror.
    free*=smoothstep(-.35,.30,rh.y)*mix(.35,1.,smoothstep(.15,.75,nve))*smoothstep(.0,.5,shelter);
    spec+=mirror*fe*free*(1.+.7*inside1)*(1.-.55*within);
    float glint=shine(max(dot(ne,h),0.),.085)*smoothstep(-.10,.02,open)*smoothstep(.05,.6,over);
    spec+=key*glint*.030*(1.-.6*within);
    // A small soft catch of light high on the cornea, from the open sky.
    vec2 spark=q-vec2(-.00170,.00205), pane=abs(spark+vec2(.00012,-.0002)*spark.x/.0006)-vec2(.00036,.00026);
    float catch1=(1.-smoothstep(.00008,.00046+.8*pixel,length(max(pane,0.))))*smoothstep(.1,.9,over);
    catch1+=.05*(1.-smoothstep(.0002,.0011+pixel,length(q-vec2(.0021,-.0023))));
    spec+=mix(vec3(.30,.46,.52),vec3(.86,.93,1.),dry)*catch1*(1.-.5*within)*(1.-.5*dusk);
    // The tear film climbs the lower lid and shines along its edge.
    float tear=(1.-smoothstep(.05,.42+.4*pixel*1000.,abs(under-.16)))*(1.-expression.x);
    spec+=mix(sea,sky,.75)*tear*.34*(.45+.55*noise(vec2(x*820.,1.)));
    rough=.35;
    // An eyelid covers everything when it is down.
    shelter*=1.-.4*expression.x;
  }

  // Diffuse light. Red travels furthest through living tissue, so the
  // edge of a shadow is warm and never quite hard.
  float nl=dot(n,toLight);
  vec3 soft=clamp((nl+wrap)/((1.+wrap)*(1.+wrap)),0.,1.);
  vec3 shadow=smoothstep(-.14*(.35+wrap*1.8),.10*(.4+wrap),vec3(open));
  vec3 bounce=mix(sea,sky,smoothstep(-.10,1.08,up));
  float room=mix(shelter,1.,.10*(1.-recess));
  // Light that has already met skin returns redder from creases.
  vec3 cavity=pow(vec3(room),vec3(.72,.98,1.08));
  // Whatever hides the sky from a fold is lit skin as well.
  vec3 near1=mix(vec3(.30,.125,.075),vec3(.10,.045,.028),rescue)*key*(1.-room)*(1.-.75*within)*step(kind,1.5)*(1.-.97*recess);
  vec3 surf=albedo*(key*soft*shadow*sunlit*mix(shelter,1.,.55)+bounce*cavity+near1)+spec+glow;

  // Hold the colour of bright skin while it rolls off towards white.
  float peak=max(surf.r,max(surf.g,surf.b));
  float limit=peak<.56?peak:.56+.44*(1.-exp(-(peak-.56)/.44));
  surf=mix(surf*limit/max(peak,1e-4),min(surf,1.),.25);
  surf=encode(surf);
  surf*=mix((1.-.50*fade)*(1.-.53*dusk),1.-.5*dusk,dry);

  if(dusk>.42){
    float front=max(dot(v,n),0.);
    float boost=cameraPosition.y<0.?.52:.36;
    ownLight=lamp(P)*encode(albedo)*vec3(.95,1.,1.06)*(.18+.78*front)*shelter*boost;
  }
  return vec4(surf,1.);
}`
