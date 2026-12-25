import * as T from 'three'
import { common, V, vec, mesh } from './ocean.ts'
import { sceneImage } from './scene-image.ts'
import * as data from './assets/swimmer.ts'

const joints = Object.entries(data.bind)
const sizes = joints.length
const vertex = `
attribute vec4 joints,weights,detail;
attribute vec3 correction,normalFix;
uniform vec2 reach;
uniform vec2 focus;
uniform vec4 expression;
uniform vec4 torsoQ;
uniform mat4 tubeFrame;
uniform vec3 tubeShape;
uniform vec4 realQ[${sizes}],dualQ[${sizes}];
uniform float inhale,mouth,relief,cheek,rounded,foamOffset;
attribute vec2 portraitUV;
attribute vec3 smile;
varying vec2 faceUV;
varying vec3 local,P,N;
varying vec4 fabric;
varying float compression;

vec3 rotateBy(vec3 p, vec4 q) {
  return p + 2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);
}
void main(){
  // Hemisphere-correct normalized dual quaternion blend. Avoid the volume loss
  // of a linear matrix blend through the shoulders, wrists and hip flexors.
  ivec4 i=ivec4(joints);
  vec4 a=realQ[i.x],b=realQ[i.y],c=realQ[i.z],d=realQ[i.w];
  vec4 w=weights*vec4(1.,mix(vec3(-1.),vec3(1.),step(vec3(0.),vec3(dot(a,b),dot(a,c),dot(a,d)))));
  vec4 r=w.x*a+w.y*b+w.z*c+w.w*d;
  vec4 q=w.x*dualQ[i.x]+w.y*dualQ[i.y]+w.z*dualQ[i.z]+w.w*dualQ[i.w];
  // Loss of length before normalisation measures the angular spread of
  // all weighted rotations, independent of bone order or overall pose.
  compression=clamp(2.8*sqrt(max(0.,1.-dot(r,r))),0.,1.);
  float s=inversesqrt(dot(r,r));
  r*=s;q*=s;
  vec3 t=2.*(r.w*q.xyz-q.w*r.xyz+cross(r.xyz,q.xyz));
  faceUV=portraitUV;
  local=position;
  fabric=detail;
  float rib=smoothstep(.13,.36,position.y)*(1.-smoothstep(.43,.54,position.y))*(1.-detail.g);
  vec3 p=position+rib*inhale*vec3(position.x*.03,.003,(position.z-.03)*.061);
  // Offset the 3 mm rest mesh only where there is foam. Ease back
  // to the fitted cuff, boot, hood and belt so hardware stays seated.
  float sleeve=dot(vec3(abs(local.x),local.yz)-vec3(.515,.151,.227),vec3(.503,-.485,.716));
  float foam=(1.-detail.a)*(1.-smoothstep(.47,.55,local.y));
  foam*=mix(smoothstep(.027,.081,abs(local.y-.09)),1.-smoothstep(-.13,-.055,sleeve),detail.g);
  p+=normal*(foamOffset*foam);
  if(local.y>.60 && local.z>.093){
    float edge=length(vec2(local.x/.068,(local.y-.709)/.081));
    float rolled=1.-smoothstep(.008,.093,abs(edge-1.026));
    p+=normal*(.0033*rolled*smoothstep(.093,.127,local.z));
    float jaw=smoothstep(.608,.638,local.y)*(1.-smoothstep(.65,.707,local.y));
    p.x+=local.x*jaw*(.018*mouth+.009*inhale);
    if(local.y>.709 && local.y<.779){
      // A soft lid covers the globe on closure. Draw the brow and
      // upper cheek together in the first squint after mask removal.
      vec2 socket=vec2(abs(local.x)-.0315,local.y-.737);
      float cover=1.-smoothstep(.011,.022,length(socket*vec2(.88,1.48)));
      float bare=smoothstep(.112,.131,local.z);
      float blink=expression.x;
      float tension=focus.y+.21*expression.z;
      // The socket folds back under the eyelid. Lay its interior
      // along the globe too, so an oblique view has no step in depth.
      float dome=.159-.228*socket.x-17.*socket.x*socket.x+.19*socket.y;
      p.z=mix(p.z,dome,.986*bare*cover);
      p.z+=.00095*blink*cover*bare;
      float brow=1.-smoothstep(.002,.018,abs(socket.y-.017));
      float pad=1.-smoothstep(.001,.014,abs(socket.y+.011));
      float width=1.-smoothstep(.011,.03,abs(socket.x));
      float ease=relief+max(0.,-rounded)*.56;
      p.y+=bare*width*(tension*(.00167*pad-.00109*brow)+(.00128+local.x*.013)*brow*ease
        +.00119*pad*ease-.00064*blink*cover);
    }
  }
  float chin=smoothstep(.602,.632,local.y)*(1.-smoothstep(.666,.673,local.y))*smoothstep(.11,.16,local.z);
  if(cheek>0. && local.y>.61 && local.y<.73) {
    vec3 cheekCoord=(vec3(abs(local.x),local.y,local.z)-vec3(.044,.677,.128))/vec3(.026,.032,.044);
    float fill=cheek*exp(-dot(cheekCoord,cheekCoord));
    p+=vec3(.008*sign(local.x),-.0007,.006)*fill;
  }
  p+=smile*relief;
  p.y-=chin*.012*mouth;
  p.z-=chin*.003*mouth;
  if(local.y>.635 && local.y<.702 && local.z>.112){
    vec2 uv=(local.xy-vec2(0.,.67))/vec2(.032,.013);
    float lips=exp(-dot(uv,uv))*smoothstep(.112,.146,local.z);
    p.x-=lips*rounded*.39*local.x;
    p.z+=lips*(.0046*rounded+.0012*mouth);
    float corner=smoothstep(.009,.023,abs(local.x));
    p.y+=lips*(mouth*.0011*sign(local.y-.67)+corner*(relief-.48*rounded)*(.0029-.066*local.x));
  }
  float lift=position.x<0.?reach.x:reach.y;
  vec3 posed=rotateBy(p,r)+t+lift*rotateBy(correction,torsoQ);
  if(detail.g>.2 && sleeve>-.1){
    // Project each wrist into the other hand's bind space. The palm
    // casts a small contact shadow on the fingers beneath it as the
    // hands stack. Use the existing joint palette and occlusion channel.
    int other=position.x<0.?${joints.findIndex(([name])=>name==='LeftHand')}:${joints.findIndex(([name])=>name==='RightHand')};
    vec4 rot=realQ[other], dual=dualQ[other];
    vec3 offset=2.*(rot.w*dual.xyz-dual.w*rot.xyz+cross(rot.xyz,dual.xyz));
    vec3 palm=rotateBy(posed-offset,vec4(-rot.xyz,rot.w));
    palm.x*=-sign(position.x);
    palm-=vec3(.51543,.15066,.22695);
    vec3 uvw=vec3(dot(palm,vec3(-.5065,.5785,.6394)),
                  dot(palm,vec3(.428,-.475,.769))-.068,
                  dot(palm,vec3(-.749,-.663,.007)))/vec3(.069,.123,.058);
    fabric.x*=.45+.55*smoothstep(.19,1.55,dot(uvw,uvw));
  }
  P=(modelMatrix*vec4(posed,1.)).xyz;
  // Suppress reflected sky and water where fingers meet the cover.
  // Match the round training buoy and the flatter compact shells.
  if(tubeShape.x>0. && detail.g>.2 && sleeve>-.05){
    vec3 point=(tubeFrame*vec4(P,1.)).xyz;
    vec2 section=abs(vec2(length(point.xz)-tubeShape.x,point.y-.014));
    float gap=length(section)-tubeShape.y;
    if(tubeShape.z>0.){
      vec2 curve=pow(section/tubeShape.yz,vec2(2./.59));
      gap=(pow(curve.x+curve.y,.59/2.)-1.)*tubeShape.y;
    }
    fabric.x*=.37+.63*smoothstep(-.001,.015,gap);
  }
  N=mat3(modelMatrix)*(rotateBy(normal,r)+lift*rotateBy(normalFix,torsoQ));
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const fragment =
  common +
  `
varying vec3 local,P,N;
varying vec4 fabric;
varying float compression;
uniform vec4 headQ;
uniform mat4 modelMatrix;
uniform float waterY;
uniform vec3 neoprene,piping,hoodColor;
varying vec2 faceUV;
uniform sampler2D portrait;
uniform float hasPortrait;
uniform float livery,firstPerson,masked,mouth,rescue,relief,rounded;
uniform vec4 expression;
uniform vec2 focus;
float edge(float v,float w){
  float aa=max(.00012,fwidth(v));
  return 1.-smoothstep(w-aa,w+aa,abs(v));
}
void main(){
  float x=abs(local.x), y=local.y, z=local.z;
  float arm=fabric.g, hood=smoothstep(.54,.63,y),foot=fabric.a;
  if(firstPerson>.5 && y>.592)discard;
  vec3 n=normalize(N), v=normalize(cameraPosition-P);
  float face=length(vec2(x/.068,(y-.709)/.081));
  float maskZone=smoothstep(.093,.127,z);
  float aperture=maskZone*(1.-smoothstep(.964,1.,face));
  float cuff=dot(vec3(x,y,z)-vec3(.515,.151,.227),vec3(.503,-.485,.716))+.021;
  float hand=smoothstep(-.0007,.0007,cuff)*arm;
  float skin=max(hand,aperture);

  // Seam distances are measured in bind space. The stitched side panel,
  // forearm gusset, knee pads and hood seal all follow the moving cloth.
  float torso=1.-max(arm,hood);
  float side=x-(.093+.081*smoothstep(.19,.49,y)-.078*smoothstep(.45,.55,y));
  side+=.23*(abs(z-.036)-.048);
  float chest=y-.433-.28*x;
  float sleeveline=y-.427+.31*(x-.25)-.26*z;
  float outer=x+.31*y-.166+.42*(z-.014);
  float leg=x-.149+.066*(y+.44)+.39*(abs(z-.022)-.058);
  float stripe=mix(mix(leg,side,smoothstep(-.115,.056,y)),outer,arm);
  float sh=smoothstep(.185,.29,x)*smoothstep(.18,.34,y);
  stripe=mix(stripe,x+.39*y-.416-.33*z,sh);
  float panel=mix(smoothstep(-.002,.002,stripe),smoothstep(-.001,.001,x-.059),hood);
  float kit=(1.-foot)*(1.-skin);
  float shoulder=smoothstep(.445,.52,y)*torso;
  float eps=.0012;
  float seam=max(edge(stripe,.0013),edge(chest,eps)*torso);
  seam=max(seam,edge(sleeveline,eps)*arm);
  seam=max(seam,max(edge(y-.566+.57*x*x,eps)*torso,edge(y+.443-z*.15,eps)*torso));
  seam=max(seam,max(edge(x-.048,eps)*hood,edge(cuff+.024,eps)*arm));
  float band=mix(edge(stripe-.009,.0026+.004*livery),edge(x-.053,.0015),hood);
  band*=smoothstep(-.79,-.59,y);
  band=max(band,arm*edge(sleeveline+.022,.008+.008*livery));
  band=max(band,arm*edge(cuff+.031,.003));
  band=max(band,edge(y+.675+.21*(x-.18),.006)*smoothstep(.18,.215,x));
  float seal=maskZone*edge(face-1.016,.042);
  n=normalize(n+vec3(local.x*2.8,(y-.709)*2.4,.05)*seal);
  float footprint=length(fwidth(local));
  float weave=1.-smoothstep(.12,.5,footprint*260.);
  float fibre=sin(2800.*(x+z))*sin(2800.*y);
  float grain=.052*(hash(floor((local.xy+local.z*vec2(.19,.63))*1140.))-.5);
  float creases=exp(-abs(y+.432)*61.)+arm*exp(-abs(cuff+.257)*68.);
  creases+=.49*torso*exp(-abs(y-.172)*33.);
  float fold=creases*(.32+1.73*compression)*sin(420.*y+90.*z+42.*x+sin(46.*x)*3.1+compression*1.9);
  n=normalize(n+vec3(.022,.046,.028)*fold);
  float baseS=.74+.38*panel+.08*shoulder+.22*fold;
  vec3 hairline=mix(vec3(.018,.029,.044),neoprene,.21);
  vec3 paint=neoprene*baseS;
  paint=mix(paint,paint*.93+vec3(.047,.071,.094),panel*.81);
  paint=mix(paint,piping,.22*panel*arm*livery);
  paint=mix(paint,hairline,clamp(seam*.8+seal+foot,0.,1.));
  paint*=1.+grain+weave*.11*fibre;
  float logo=0.;
  // Paired wave mark, die-cut in reflective film above the sternum.
  vec2 uv=(vec2(local.x,y)-vec2(.071,.417))/.019;
  float ring=edge((length(uv)-.9)*.019,.0019);
  float wave=edge((uv.y-.23*sin(4.*uv.x))*.019,.0017);
  logo=max(wave*(1.-smoothstep(.99,1.07,length(uv))),ring)*smoothstep(.082,.132,z);
  float ink=clamp(band*kit+logo,0.,1.);
  // The thin transfer sits flat on the suit. Keep its colour in air
  // but let it lose contrast with the backing as the light falls off.
  float wetInk=smoothstep(.0,5.,-P.y)*(1.-isPool);
  paint=mix(paint,piping,ink*(1.-wetInk*.29));
  paint=mix(paint,hoodColor,rescue*max(hood*.83*(1.-seal),step(.337,y)*step(y,.453)*(1.-arm))*.96);

  // Orthographic albedo is registered to the neutral mesh. The UVs travel
  // with the lips and chin. The actual jaw movement is in the vertex stage.
  vec3 flesh=mix(vec3(.691,.452,.337),vec3(.50,.274,.19),rescue);
  vec2 organic=local.xy+local.z*vec2(.192,.489);
  // The breakup across wet skin is smaller than a pixel in wide shots.
  // Fade to its mean before it starts sparkling as the head turns.
  float skinDetail=1.-smoothstep(.00056,.00198,footprint);
  float nailPlate=0.;
  float palmSide=0.;
  float mottling=.5;
  if(skin>0.){
    // Use the neutral mesh for both scales so the broken water film
    // stays on the same area of skin when a wrist rolls over.
    vec2 tissue=local.xy+local.z*vec2(.58,-.84);
    mottling=.62*noise(119.*tissue)+.38*noise(281.*tissue);
    mottling=mix(.5,mottling,1.-smoothstep(.002,.007,footprint));
  }
  if(hand>0.){
    // Bind-space palm axes run from the wrist towards the middle
    // finger and across to the thumb. Folds follow the underlying skin.
    vec3 palm=vec3(x,y,z)-vec3(.51543,.15066,.22695);
    float u=dot(palm,vec3(-.5065,.5785,.6394));
    float h=dot(palm,vec3(.428,-.475,.769));
    // Project grain and water beads along the back of each hand.
    // The torso mapping stretches them into streaks on the wrist.
    organic=vec2(u,h);
    float pores=(hash(floor(organic*1140.))-.5)*skinDetail;
    float flush=exp(-abs(cuff-.105)*63.)+.85*smoothstep(.145,.18,cuff);
    flesh*=vec3(.88,.94,.99)+.067*pores+vec3(.064,-.028,-.032)*flush;
    flesh*=1.+(mottling-.5)*vec3(.108,.17,.20);
    float inner=smoothstep(.002,.014,dot(palm,vec3(-.749,-.663,.007)));
    palmSide=inner;
    float pad=smoothstep(.017,.042,h)*(1.-smoothstep(.103,.119,h));
    float thenar=u-.004-9.*(h-.041)*(h-.041)+.14*(h-.052);
    float crossFold=h-.073-.20*u+.0009*sin(168.*u);
    float distal=h-.092-.13*u+5.*u*u;
    float crease=.25*edge(thenar,.00093)+.18*edge(crossFold,.00103)
      +.16*edge(distal,.00081)*(1.-smoothstep(.004,.023,u));
    float heel=.17*edge(h-.011+.092*u,.0012);
    float foldShade=.23+.25*(1.-smoothstep(.013,.044,abs(u)));
    flesh*=1.-inner*(pad*crease+heel)*foldShade;
    flesh+=inner*pad*vec3(.035,.024,.022)*(.45+.55*sin(95.*u+.8));
    // A narrow free edge above the pink bed, recessed at the cuticle.
    // Fade it before the nail shrinks to the size of a single pixel.
    if(fabric.b>0. && footprint<.006){
      vec2 bed=faceUV;
      // A curved cuticle and a narrower free edge. Keep the border
      // soft where it rolls into the skin on either side of the nail.
      vec2 d=abs(bed)-vec2(.28-.065*bed.y,.39+.055*bed.y);
      float edgeDist=length(max(d,0.))-.64;
      float aa=clamp(footprint*90.,.054,.51);
      float back=fabric.b*(1.-smoothstep(.0022,.006,footprint));
      nailPlate=back*(1.-smoothstep(-aa,aa,edgeDist));
      float fold=1.-smoothstep(.01,.12+aa,abs(edgeDist-.048));
      float ridge=bed.y+3.32+.12*bed.x*bed.x;
      float crease=1.-smoothstep(0.,.12+aa,abs(abs(ridge)-.14));
      flesh*=1.-.082*back*crease;
      float tip=smoothstep(.84-aa,.96+aa,bed.y+.17*bed.x*bed.x);
      float moon=1.-smoothstep(.41-aa,.54+aa,length(bed+vec2(0.,1.07)));
      flesh*=1.-.058*back*fold;
      flesh+=nailPlate*(vec3(.036,.021,.035)+vec3(.069,.095,.09)*(tip+.39*moon));
    }
  }
  float eye=0.;
  float coveredLid=0.;
  float mouthShadow=0.;
  float lidFilm=0.;
  float catchLight=0.;
  vec3 globe=vec3(0.);
  if(aperture>0.){
    vec3 texel=texture2D(portrait,faceUV).rgb;
    float available=hasPortrait*(1.-smoothstep(.058,.068,x))*
                       smoothstep(.629,.646,y)*(1.-smoothstep(.776,.796,y));
    // De-light the nasal fold and jaw slightly to leave room for the sun.
    vec3 albedo=texel*vec3(.946,.98,1.)+vec3(.064,.048,.039);
    albedo*=mix(vec3(1.),vec3(.71,.59,.51),rescue);
    flesh=mix(flesh,albedo,available);
    float pore=(hash(floor(organic*1530.))-.5)*skinDetail;
    float stubble=(1.-smoothstep(.622,.655+.65*x,y));
    flesh*=1.+pore*.057-stubble*.19+pore*.21*stubble+(mottling-.5)*.054;
    float strain=expression.z;
    float corners=(.00155-.00195*relief+.0006*strain+.0012*rounded)*smoothstep(.012,.03,x);
    float width=.026-.009*max(.0,rounded)-.002*rounded;
    float slit=1.-smoothstep(.31,1.,x/width);
    float line=y-.6698+corners+.00026*sin(local.x*130.)+.00045*(1.-smoothstep(.00001,.005,x));
    float cavity=.00028+.0044*mouth*slit;
    float inside=edge(line,cavity)*slit;
    mouthShadow=inside;
    // Feather the wet lip into the corners and break the reflection
    // over the fine vertical ridges of the lower lip.
    float vermilion=(1.-smoothstep(.001,.006,abs(line+cavity+.002)))*slit;
    float ridge=mix(.5,noise(vec2(local.x*790.,y*123.)),skinDetail);
    flesh*=1.+vec3(.032,-.012,-.014)*vermilion*(.46+ridge);
    flesh*=1.-.12*slit*(1.-smoothstep(.001,.005,abs(line+cavity+.009)));
    float lowerLip=edge(line+cavity+.0016,.00055)*slit;
    flesh+=vec3(.104,.082,.078)*lowerLip*(.25+ridge);
    float innerLip=inside*(1.-smoothstep(.0001,.0014,abs(line+cavity)));
    flesh=mix(flesh,vec3(.119,.044,.046)+innerLip*vec3(.139,.051,.045),inside);
    // Keep the incisors recessed under the upper lip and let the
    // edges fall into shadow with the corners of the open mouth.
    float enamel=1.-smoothstep(.0016,.0042,abs(line-.00115));
    float incisor=1.-smoothstep(.00006,.00063,abs(fract(local.x*124.+.5)-.5)*.008);
    float teeth=inside*smoothstep(.23,.59,mouth)*smoothstep(.00008,.00124,line-.00031*incisor)*
      (1.-smoothstep(.007,.018,x))*(.52+.48*enamel-.14*incisor);
    flesh=mix(flesh,vec3(.72,.613,.52),teeth*(.85-.56*max(rounded,.0)));
    // The portrait contains a fixed pair of eyes. Replace the exposed
    // sockets with a moving cornea and lids in head coordinates. Keep
    // the original brow, tear trough and fine lines outside the folds.
    if(x>.007 && x<.056 && y>.716 && y<.755){
      float blink=expression.x;
      float signX=sign(local.x);
      float ex=(x-.0315)/.01545;
      float u=clamp(ex,-1.,1.);
      float arc=max(0.,1.-u*u);
      // A tapered outer corner and a slightly lower tear duct. The
      // high point of the upper lid sits inside the pupil, the low
      // point of the lower lid just outside it.
      float lid=mix(arc,sqrt(arc),.28-.18*u);
      float eyeY=y-.73635-.00115*u+.00063*(1.-arc);
      float narrow=clamp(.13+focus.y*(.83+.1*signX)+.19*relief,0.,1.);
      // The two corners stay pinned. The upper lid travels further
      // and meets the lower one in a shallow bow below the pupil.
      float closeLine=-.00244*arc+.00038*lid*u;
      float upper=lid*(.00438-.0008*strain-.00208*narrow-.00145*focus.x-.00196*u+.00023*signX);
      // Keep the canthi at rest as the lower lid rounds under the iris.
      // Flatten the rim as the cheeks rise during a squint or a smile.
      float bow=1.-smoothstep(.28,.68,narrow+.44*abs(expression.y)+.35*relief);
      float lower=arc*(-.00356+.00131*narrow+.00048*relief-.00135*u+.00158*u*u
        +bow*(.00218*u*u-.00016));
      float top=mix(upper,closeLine,blink);
      float bottom=mix(lower,closeLine,blink);
      float above=eyeY-top,below=bottom-eyeY;
      float socket=ex*ex*.69+eyeY*eyeY*mix(7460.,5300.,smoothstep(-.003,.005,eyeY));
      float orbit=1.-smoothstep(.58,1.49,socket);
      float rim=1.-smoothstep(.80,1.025,abs(ex));
      float aa=clamp(.68*fwidth(eyeY),.00043,.0017);
      eye=rim*(1.-smoothstep(-aa,aa,max(above,below)))*
        smoothstep(.00001,.00096,top-bottom);
      coveredLid=orbit*(1.-eye);
      // Carry the colour and grain of the skin below the eye onto the
      // moving upper lid without duplicating the painted iris or lashes.
      vec2 lidUV=vec2(faceUV.x,.63+eyeY*2.9-.015*u);
      vec3 skinTone=texture2D(portrait,lidUV).rgb*vec3(.946,.98,1.)+vec3(.064,.048,.039);
      skinTone=mix(vec3(.67,.42,.31),skinTone,hasPortrait);
      skinTone*=mix(vec3(1.),vec3(.71,.59,.51),rescue);
      float fold=above-.00153-lid*(.00145+.0031*blink)-.00037*u;
      float recess=1.-smoothstep(.0003,.0025,abs(fold));
      float bulge=1.-smoothstep(.0005,.0048,abs(above-.00147));
      float shade=.848+.046*lid+.061*bulge-.167*recess-.067*strain+.068*pore;
      skinTone*=vec3(1.,.98,.974)*shade;
      // Soften the socket normals across overlapping mesh edges and
      // roll the lid highlight forward as the eye closes.
      float roll=clamp(eyeY*23.-recess*.13+.083*bulge+.175*smoothstep(.0002,.0046,below)
        +.10*lid*(1.-smoothstep(.00025,.0025,abs(below-.00113))),-.34,.42);
      vec3 lidN=normalize(vec3((.219+.285*u)*signX,roll,1.));
      lidN=mat3(modelMatrix)*(lidN+2.*cross(headQ.xyz,cross(headQ.xyz,lidN)+headQ.w*lidN));
      n=normalize(mix(n,normalize(lidN),1.-smoothstep(.91,1.48,socket)));
      flesh=mix(flesh,skinTone,orbit);
      float lashes=(1.-smoothstep(.0004,.00156+.00074*lid+aa*.59,abs(above-.00047)))*
        rim*smoothstep(-1.,-.64,u);
      float crease=(1.-smoothstep(.0001,.00075+aa*.4,abs(fold)))*rim;
      float roots=.91+.18*(noise(vec2(x*1290.,above*330.))-.5)*skinDetail;
      flesh*=1.-(.64+.11*lid+.05*u)*lashes*roots-.13*crease;
      // Curl the lower lid out over the tear film. The narrow reflection
      // follows the wet edge and vanishes behind the upper lid on a blink.
      float waterline=(1.-smoothstep(.00012,.00062+aa*.51,abs(below-.00044)))*lid*(1.-blink);
      float lowerShade=(1.-smoothstep(.00006,.00184+aa*.44,abs(below-.00059)))*rim;
      flesh*=1.-vec3(.09,.16,.17)*lowerShade*(1.-blink);
      lidFilm=waterline*(.53+.27*cos(10.*u+.36*signX)+.33*roots);
      flesh+=vec3(.16,.13,.13)*lidFilm;
      float trough=below-.0022-.0024*lid-.0012*u;
      flesh*=1.-.085*(1.-smoothstep(.00017,.0023,abs(trough)))*lid;
      float aim=(.00021+.00355*expression.y)*signX;
      vec2 iris=vec2(x-.03086-aim,y-.73748+.00293*focus.x);
      float radius=length(iris);
      vec3 sclera=mix(vec3(.657,.623,.593),vec3(.49,.262,.228),smoothstep(.37,.98,abs(ex)));
      float fibre=hash(floor(normalize(iris+vec2(.000001))*91.))-.5;
      vec3 brown=vec3(.287,.157,.08)*(.98+.48*fibre-.13*smoothstep(.002,.0049,radius));
      brown=mix(vec3(.042,.031,.03),brown,smoothstep(.00162,.00226,radius)*(1.-smoothstep(.00421,.00557,radius)));
      globe=mix(brown,sclera,smoothstep(.00473-aa*.54,.00634+aa*.54,radius));
      vec3 cornea=normalize(vec3(iris.x*signX,iris.y,.0117));
      cornea=mat3(modelMatrix)*(cornea+2.*cross(headQ.xyz,cross(headQ.xyz,cornea)+headQ.w*cornea));
      vec3 sun=normalize(vec3(-.55,.78,.53));
      float light=smoothstep(-.00011,.0045,-above);
      float cornerShade=smoothstep(.54,1.,abs(ex));
      globe*=(.75+.36*max(dot(cornea,sun),0.))*(.44+.56*light)*(1.-.18*cornerShade);
      globe*=.91+.09*smoothstep(.0,.00131,-below);
      globe=mix(globe,skinTone*vec3(.79,.58,.59),1.-smoothstep(-.97,-.72,u));
      // A broad sky reflection and one compact highlight move with
      // the lens. Occlude both under the moving lash line.
      vec3 reflection=reflect(-v,cornea);
      float film=smoothstep(.11,.44,reflection.y)*(1.-smoothstep(.55,.91,reflection.y));
      globe+=vec3(.165,.219,.273)*film*(.35+.65*light);
      catchLight=.79*pow(max(0.,dot(reflection,sun)),72.);
      catchLight+=.88*(1.-smoothstep(.00021,.0014+aa*.6,length(iris-vec2(-.00182*signX,.00046))));
      catchLight*=smoothstep(-.00011,.00133,-above);
      flesh=mix(flesh,globe,eye);
    }
    vec2 cheekUV=(vec2(x,y)-vec2(.039,.701))/vec2(.022,.017);
    flesh*=1.+strain*vec3(.14,-.08,-.055)*exp(-dot(cheekUV,cheekUV));
    // The lip of the hood shades the temples, particularly away from
    // the sun. Keep a gradual transition into the rubber face seal.
    // Damp colour under the silicone seal, concentrated over the
    // cheekbones. Keep the eye itself clear of the soft contact mark.
    float orbitRadius=length((vec2(x,y)-vec2(.035,.74))/vec2(.030,.026));
    float sealTrace=1.-smoothstep(.02,.26,abs(orbitRadius-1.));
    float press=(1.-masked)*smoothstep(.011,.03,x)*(1.-smoothstep(.725,.736,y));
    flesh*=1.+vec3(.009,-.047,-.038)*sealTrace*press;
    float philtrum=(1.-smoothstep(.007,.022,x))*(1.-smoothstep(.001,.010,abs(y-.687)));
    flesh*=1.-.19*philtrum;
    float hoodShade=.35+.14*smoothstep(-.05,.062,local.x);
    flesh*=1.-hoodShade*smoothstep(.73,1.,face)-masked*.49*exp(-abs(y-.733)*41.);
  }
  paint=mix(paint,flesh,skin);
  vec3 l=normalize(vec3(-.56,1.,.23));
  vec3 ref=reflect(-v,n);
  float front=max(dot(v,n),0.);
  float nl=dot(n,l);
  float fres=pow(1.-front,3.5);
  float polish=(.71+.21*panel)*(1.-.68*skin)*(1.-.84*seam);
  float lh=max(dot(l,ref),0.);
  float glitter=pow(lh,62.)*.43+pow(lh,8.)*.16;
  float skyGlow=smoothstep(.37,1.,ref.y);
  float horizon=exp(-abs(ref.y-.18)*13.);
  float flash=caustic(P);
  float air=exp(-depth*.043);
  vec3 env=mix(vec3(.48,.84,1.),tint,.25);
  vec3 reflection=env*(skyGlow*.13+horizon*.036+fres*.115+glitter*.71);
  reflection+=vec3(.11,.21,.24)*pow(max(0.,dot(ref,normalize(vec3(.66,.48,-.67)))),14.);
  float occlusion=mix(fabric.x,1.,max(max(eye,coveredLid),.69*aperture))*(1.-seal*.24);
  occlusion+=hand*.16*(1.-occlusion);
  // Follow the split in the elastic over the ear. The soft shadow
  // leaves the hood as soon as the bands begin to lift away.
  if (masked>.92 && y>.697 && y<.79 && z<.132) {
    float spread=smoothstep(.0,.175,.148-z);
    float centre=.734+.012*spread+.004*sin(3.14159*spread);
    float gap=abs(abs(y+.0018-centre)-(.006+.012*spread));
    float shade=(1.-smoothstep(.004,.012,gap))*(1.-smoothstep(.092,.132,z));
    occlusion*=1.-.46*shade*smoothstep(.92,1.,masked);
  }
  vec3 radiance=vec3(.51+.14*n.y+.56*max(0.,nl+skin*.19));
  vec3 surf=paint*radiance+reflection*polish;
  surf+=env*flash*air*(.22+.66*max(0.,nl))*(.52+.48*polish);
  surf+=paint*ink*.055;
  surf*=occlusion*(1.-.56*fade)*(1.-.53*dusk);
  // Soft light through the water outlines the neoprene as the athlete
  // rolls. Keep the mask, skin and stitching out of the fabric highlights.
  if(cameraPosition.y<.065 && mirrorPass<.5){
    vec3 throughSurface=surf;
    float sky=clamp(.58+.42*n.y,0.,1.);
    if(depth<40. && isPool<.5){
      float sunBand=sunPatch(P);
      float power=air*(1.-smoothstep(24.,40.,depth))*(1.-dusk)*max(.0,nl);
      surf+=power*(sunBand-.29)*(paint*.61+env*(.065+.12*polish));
    }
    float rolloff=pow(1.-front,3.45)*smoothstep(-.33,.72,n.y);
    // Direct light returns gradually as the lens clears the float.
    // Near the eyes the bright sky reflection leaves the sleeves
    // first. The much longer camera path in a broadcast stays blue.
    float housing=smoothstep(.0,.22,-cameraPosition.y);
    float closeArm=arm*firstPerson*occlusion;
    float transmission=(1.-.64*fade)*(1.-.78*dusk)*(1.-.81*(1.-housing)*firstPerson);
    vec3 rim=mix(env,vec3(.63,1.,.94),kelpForest*.43);
    float shoulderLight=sky*(.42+.58*front);
    surf+=transmission*occlusion*kit*(
      rim*(rolloff*.21*polish+.067*max(0.,n.y))+paint*(.21+.18*sky+rescue*.22)+
      env*(.061+.084*panel)*sky*polish+
      rim*shoulderLight*(.074+.123*panel)*polish*(1.-ink)*(1.-isPool));
    // Recover detail in the near-side shoulder and working legs while
    // retaining the dark open water behind the swimmer.
    float deepFill=smoothstep(23.,58.,depth)*(1.-.76*dusk);
    // The moving shoulder and fins pick up the last broad window of
    // blue water. Keep the deepest creases and the hood seal dark.
    float sideLight=sky*(1.-front)*(.42+.58*sky);
    surf+=deepFill*occlusion*kit*(rim*(.028+.075*rolloff+.094*sky*polish+.12*sideLight)+paint*.28);
    // Broad lateral return from the open side of the reef. The edge
    // of a moving arm still picks up the water column below a ledge.
    float bounce=(1.-firstPerson)*(1.-isPool)*(1.-dusk)*occlusion;
    surf+=rim*bounce*(kit*(.048+.22*fres+.14*sideLight)+skin*(.072+.11*fres));
    // Matte socks have no glossy suit panels. Scatter a little light
    // along the instep so that bare heels read against dark water.
    surf+=rim*occlusion*foot*(.82*transmission+.62*deepFill)*
      (.076+.079*sky+.26*rolloff+.21*sideLight);
    // A diffuse blue return on bare fingers and cheeks. Retain the
    // separation between a closed hand, the neoprene and the dark water.
    surf+=deepFill*occlusion*skin*vec3(.19,.43,.56)*(.13+.27*sky+.18*rolloff);
    // Light scattered up off the upper walls fills the hands and
    // brow even when the primary light is behind the swimmer.
    surf+=skin*occlusion*transmission*vec3(.136,.203,.237)*(.53+.47*front);
    // Daylight passes through the thin edges of the fingers. Give
    // open palms a broader return from the bright surface window.
    float scatter=transmission*bounce*(.31+.53*air);
    // The fingers transmit more sunlight when backlit. Deeper down,
    // the diffuse fill dominates as the surface light falls away.
    float direct=1.-smoothstep(1.,14.,depth);
    float backlight=1.-.57*direct*(1.-smoothstep(0.,.72,-nl));
    surf+=hand*scatter*backlight*(vec3(.52,.29,.245)*(.49+.51*front)+rim*(.166*sky+.187*fres));
    surf+=foot*scatter*rim*(.13+.22*sky+.17*rolloff);
    // The fingers wrap back towards the face. Close to the mask the
    // underside catches a soft return through the surrounding water.
    float palmFill=firstPerson*housing*hand*occlusion*transmission*smoothstep(9.,24.,depth);
    surf+=palmFill*(paint*.36+rim*(.065+.095*front+.125*rolloff));
    // A broad reflection across wet rubber fades with depth. It rolls
    // off the curved shoulder and calf rather than tracing every seam.
    float sheen=pow(max(.0,1.-abs(ref.y-.54)),3.);
    surf+=rim*occlusion*kit*polish*transmission*(1.-isPool)*
      (.17*sheen+.11*(1.-front)*(.49+.51*sky));
    surf*=1.-closeArm*(kit*(.26+.13*sky)+skin*.08)*(1.-deepFill);
    surf*=mix(vec3(1.),vec3(.918,.951,.97),hand*firstPerson*housing*(1.-deepFill));
    // Skin and dark rubber have different highlight ranges. Keep the
    // hue as the brightest channel rolls off, preserving fine wrinkles.
    float rubber=kit*(1.-ink)*(1.-smoothstep(.21,.52,max(paint.r,max(paint.g,paint.b))));
    float peak=max(surf.r,max(surf.g,surf.b));
    float onset=mix(.32,.53,hand);
    float excess=max(.0,peak-onset);
    float compressed=onset+excess/(1.+excess*mix(2.37,2.02,hand));
    surf*=mix(1.,compressed/max(onset,peak),(hand*direct+rubber*air*air*.68)*(1.-firstPerson));
    // Fade in the water column's fill light over the lens housing.
    surf=mix(throughSurface,surf,smoothstep(-.065,.14,-cameraPosition.y));
  }
  if(cameraPosition.y>0.||mirrorPass>.5){
    vec3 sun=normalize(vec3(-.55,.78,.53));
    float daylight=dot(n,sun);
    float key=mix(max(0.,daylight),smoothstep(-.39,1.12,daylight),skin);
    // Daylight scattered back by the water reaches the shadow side
    // of a raised wrist and the underside of the chin. Use the site's
    // tint and the live caustics already sampled for the wet suit.
    float height=max(0.,P.y-waterY);
    float underside=clamp(.35-.73*n.y,.0,1.);
    float surfaceFill=underside*(1.-.76*key)/(1.+3.*height);
    vec3 bounce=(vec3(.084,.113,.144)+tint*vec3(.27,.30,.34))*(.56+.83*flash);
    vec3 fill=vec3(.52,.57,.63)+.18*n.y;
    vec3 warm=paint*(fill+vec3(.752,.646,.56)*key+bounce*surfaceFill);
    warm+=bounce*surfaceFill*(.12+.14*kit+.07*hand);
    float flashSky=smoothstep(-.1,.93,ref.y);
    warm*=1.-aperture*(.32*masked*exp(-max(.0,.693-y)*186.)*(1.-smoothstep(.016,.031,x))*(1.-smoothstep(.7,.708,y)));
    warm+=flesh*aperture*(.046+.113*max(0.,-n.y)+.115*isPool*(1.-key));
    vec3 specular=vec3(.62,.8,1.)*(flashSky*.27+fres*.61+horizon*.12)*polish;
    specular+=vec3(1.,.93,.84)*pow(max(dot(ref,sun),0.),87.)*.76*polish;
    // Droplets stay attached to the moving suit and hood. Their highlights
    // change with the viewing direction and fade when they fall below a pixel.
    vec2 grid=organic*vec2(194.,169.);
    vec2 seed=floor(grid);
    vec2 bead=fract(grid)-vec2(.19+.62*hash(seed),.17+.66*hash(seed+5.));
    bead.y*=.74;
    float radius2=dot(bead,bead);
    float coverage=step(.61,hash(seed-3.))*(1.-smoothstep(.18,.65,length(fwidth(grid))));
    coverage*=1.-aperture*(1.-smoothstep(.009,.017,abs(y-.737)));
    float drop=coverage*(1.-smoothstep(.012,.026,radius2));
    float shine=coverage*(1.-smoothstep(.0006,.0031,dot(bead-vec2(-.044,.054),bead-vec2(-.044,.054))));
    // Break up the light more softly over stubble and the lip line.
    shine*=1.-aperture*(.55+.33*(1.-smoothstep(.665,.708,y)))-.73*hand;
    warm*=1.-(.132-.087*hand)*drop;
    specular+=vec3(.76,.89,1.)*(.097*drop+.64*shine)*key;
    // Separate trails below the hood and down the neck. The film thins
    // into the stationary beads as the swimmer settles at the surface.
    float drain=expression.w;
    if(drain>0. && drain<1.){
      float wet=smoothstep(0.,.06,drain)*(1.-smoothstep(.27,1.,drain));
      float lane=(local.x+.19*z+.0016*sin(70.*y+39.*x))*73.;
      float variation=hash(vec2(floor(lane),2.));
      float streamY=.815-.42*drain*(.48+.64*variation)-.07*variation;
      float trail=1.-smoothstep(.018,.135,abs(y-streamY));
      float line=1.-smoothstep(.015,.173,abs(fract(lane)-.5));
      float film=wet*smoothstep(.49,.61,y)*(1.-eye)*(1.-arm);
      float streak=line*trail*smoothstep(.12,.48,variation);
      warm*=1.-film*(.044+.073*streak);
      specular+=film*vec3(.77,.9,1.)*(.25*flashSky+.68*fres+.27*key)*(.095+.38*streak);
    }
    float weave=.5+(hash(floor(organic*914.))-.5)*mix(1.,skinDetail,skin);
    specular*=1.-kit*(.30+.16*weave)-skin*(.24+.26*weave+.36*coveredLid);
    // The thin film of water catches a broken highlight on cheekbones
    // and knuckles, leaving the blinking eyelids matte.
    float wetSkin=skin*(1.-max(eye,coveredLid));
    float glint=pow(max(dot(ref,sun),0.),48.);
    float filmStrength=(.22+.33*weave)*(.51+1.02*mottling);
    specular+=vec3(.86,.94,1.)*wetSkin*filmStrength*(.26*glint+.082*flashSky+.109*fres);
    specular*=1.-hand*(.19+.21*palmSide);
    specular+=vec3(.91,.96,1.)*nailPlate*(.068*flashSky+.19*glint);
    warm+=hand*vec3(.067,.018,.011)*(1.-key)*smoothstep(.116,.164,cuff);
    specular+=tint*(.15+.09*flash)*fres*underside*(1.-eye);
    warm+=vec3(.036,.012,.006)*skin*(1.-front)*(1.-key);
    if(aperture>0.){
      // The thin water film breaks up over pores. Wet lashes and the
      // lower lid catch the sky even when the cheek turns into shade.
      float film=noise(organic*417.);
      float wetness=mix(.5,film,1.-smoothstep(.001,.004,footprint));
      float cheek=(1.-smoothstep(.012,.033,length(vec2(x-.034,y-.708))));
      vec3 reflected=vec3(.76,.89,1.)*(.068+.09*flashSky+.071*key);
      specular*=1.+aperture*(wetness-.54)*1.03;
      specular+=reflected*(lidFilm+cheek*(.10+.35*wetness)*key*aperture);
      float nose=1.-smoothstep(.004,.019,length(vec2(x,(y-.703)*.71)));
      float lip=1.-smoothstep(.003,.015,length(vec2(x*.52,y-.68)));
      specular*=1.-(.68*nose+.54*lip)*aperture;
      specular*=1.-.91*mouthShadow;
    }
    vec3 top=(warm+specular)*occlusion*(1.-dusk*.5);
    float line=P.y-waterY;
    top*=1.-kit*.32*(1.-smoothstep(.006,.065,abs(line)));
    float wavelet=sin(63.*P.x+46.*P.z+5.*t)+.55*sin(111.*P.z-64.*P.x-8.2*t);
    float meniscus=abs(line-.004-.0038*wavelet);
    float wetEdge=1.-smoothstep(.0004,.0028+fwidth(line),meniscus);
    top+=kit*vec3(.24,.37,.42)*(.31+.69*fres)*wetEdge*(.64+.34*wavelet);
    surf=mix(surf,top,smoothstep(-.024,.009,line));
  }
  surf=mix(surf,(globe+vec3(.82,.95,1.)*catchLight)*(1.-.64*dusk),eye*.94);
  // Give saturated trims the same water path as the rest of the suit.
  // A short diffuse path leaves detail for the broadcast fill at depth.
  float submersion=max(-P.y,0.)*(1.-.72*isPool);
  surf*=mix(vec3(.18,.63,.76),vec3(1.),exp(-vec3(.118,.062,.05)*submersion));
  if(dusk>.42){
    vec3 cameraFill=paint*vec3(.95,1.,1.06)*(.18+.78*front);
    cameraFill+=vec3(.53,.78,.89)*polish*(.074+.21*fres+.24*pow(front,24.));
    float boost=cameraPosition.y<0.?.79:.54;
    boost*=1.-.42*skin;
    surf+=lamp(P)*cameraFill*occlusion*boost;
  }
  gl_FragColor=vec4(fogMix(surf,P),1.);
}`

function unpack<A extends Int16Array | Uint8Array | Uint16Array>(type: new (buffer: ArrayBuffer) => A, src: string): A {
  const str = atob(src),
    result = new Uint8Array(str.length)
  for (let i = 0; i < str.length; i++) result[i] = str.charCodeAt(i)
  return new type(result.buffer)
}
// Share one photograph for all suits in a scene, released with the scene.
const portraits = new WeakMap()
function skinTexture(sea) {
  if (!portraits.has(sea)) {
    const ready = { value: 0 }
    const image =
      typeof document === 'undefined'
        ? null
        : sceneImage('assets/complexion.webp', {}, () => {
            ready.value = 1
            sea.portraitReady?.()
          })
    if (image?.image) ready.value = 1
    portraits.set(sea, { portrait: { value: image }, hasPortrait: ready })
  }
  return portraits.get(sea)
}

// Reuse the portrait UVs on the hands. Each nail is measured along
// the last joint, so the nail bed bends and rolls with the fingertip.
// The thumb's dorsal surface faces across the palm in the bind pose.
function fingertips(uv: Float32Array, {position,joints: ids,detail}: typeof streams) {
  const tips = joints.filter(([name]) => /^LeftHand.*3$/.test(name))
  const frames = new Map(tips.map(([name, coords]) => {
    const [x,y,z,u,v,w] = coords.map(n => n * .01) // mm
    const thumb = name.includes('Thumb'), little = name.includes('Pinky')
    const axis = V(u-x,v-y,w-z).normalize()
    const back = thumb ? V(-.5065,.5785,.6394) : V(.7486,.663,-.0068)
    const across = V().crossVectors(axis,back).normalize()
    const dorsal = V().crossVectors(across,axis)
    const length = little ? 5.2 : thumb ? 7.4 : 6.5
    const width = little ? 4.1 : thumb ? 6.8 : 5.1
    return [name, {tip: V(u,v,w), axis, across, dorsal, length, width}] as const
  }))
  const finger = joints.map(([name]) => frames.get(name.replace(/^Right/,'Left').replace(/[12]$/, '3')))
  const p = V()
  for (let i=0; i<ids.length; i+=4) {
    // The unused cuff channel carries the back of each fingertip.
    detail[i+2] = 0
    const f = finger[ids[i]]
    if (!f) {
      if (detail[i+1] && !uv[i/2+1]) uv[i/2+1] = -8
      continue
    }
    p.fromArray(position,3*i/4).multiplyScalar(1000)
    p.x = Math.abs(p.x)
    p.sub(f.tip)
    uv[i/2] = p.dot(f.across)/f.width
    uv[i/2+1] = (p.dot(f.axis)+f.length+2.6)/f.length
    detail[i+2] = Math.round(255*T.MathUtils.smoothstep(p.dot(f.dorsal),-.7,2.6))
  }
}

// Landmark measurements in metres in the unposed MakeHuman mesh. A separate
// cheek corrective lifts both corners and firms the lower lids after speaking.
function features(pos) {
  const count = pos.length / 3
  const uv = new Float32Array(count * 2)
  const smile = new Float32Array(count * 3)
  const levels = [
    [0.6, 1.05],
    [0.643, 0.984],
    [0.6695, 0.767],
    [0.696, 0.56],
    [0.738, 0.267],
    [0.756, 0.157],
    [0.795, 0.009],
    [1, 0],
  ]
  const ramp = (x, a, b) => T.MathUtils.smoothstep(x, a, b)
  for (let i = 0; i < count; i++) {
    const x = pos[3 * i],
      y = pos[3 * i + 1],
      z = pos[3 * i + 2],
      side = Math.abs(x)
    if (y < 0.6 || z < 0.07 || side > 0.09) continue
    const j = levels.findIndex(([h]) => h > y)
    if (j <= 0) continue
    const [lo, a] = levels[j - 1],
      [hi, b] = levels[j]
    const lid = ramp(y, 0.706, 0.735)
    const width = 7.21 - 0.175 * lid + 0.4 * Math.exp(-(((y - 0.698) / 0.017) ** 2))
    const sx = x * (width - 1.26 * ramp(side, 0.05, 0.077))
    uv.set([0.51 + sx, 1 - (a + ((b - a) * (y - lo)) / (hi - lo))], i * 2)
    const corner =
      Math.exp(-(((side - 0.025) / 0.015) ** 2) - ((y - 0.668) / 0.019) ** 2) * ramp(z, 0.135, 0.158)
    const cheek =
      Math.exp(-(((side - 0.038) / 0.018) ** 2) - ((y - 0.71) / 0.016) ** 2) * ramp(z, 0.114, 0.144)
    smile.set(
      [Math.sign(x) * corner * 0.003, corner * 0.0033 + cheek * 0.0024, cheek * 0.0029 - corner * 0.0014],
      3 * i,
    )
  }
  fingertips(uv, streams)
  return { uv, smile }
}
let expressions
let streams: {
  position: Float32Array, joints: Uint8Array, weights: Uint8Array, detail: Uint8Array,
  index: Uint16Array, correction?: Float32Array, normalFix?: Float32Array
}
// The mesh has a row of fully hand-weighted vertices at the base
// of the little finger, immediately beside a row shared with the
// forearm. Ease this transition once, in bind space. Leave the actual
// finger joints, thumb opposition and the sleeve weights intact.
function softenWrist({position,joints:ids,weights}: typeof streams) {
  for (const side of ['Left','Right']) {
    const forearm = joints.findIndex(([name]) => name===side+'ForeArm')
    const hand = joints.findIndex(([name]) => name===side+'Hand')
    for (let i=0;i<ids.length;i+=4) {
      if (ids[i]!==hand && ids[i]!==forearm) continue
      if (weights[i+2] || (weights[i+1] && ids[i+1]!==hand && ids[i+1]!==forearm)) continue
      const k=i/4*3
      const x=Math.abs(position[k])-.51543, y=position[k+1]-.15066, z=position[k+2]-.22695
      const h=.4279*x-.4752*y+.7689*z
      const u=-.5065*x+.5785*y+.6394*z
      if (h<=0 || h>=.072 || u>=0) continue
      const blend=T.MathUtils.smoothstep(-u,0,.024)*T.MathUtils.smoothstep(h,0,.014)
      const was=ids[i]===hand ? weights[i] : weights[i+1]
      const next=Math.round(was+blend*(255*T.MathUtils.smoothstep(h,-.022,.071)-was))
      ids[i]=next>127?hand:forearm
      ids[i+1]=next>127?forearm:hand
      weights[i]=Math.max(next,255-next)
      weights[i+1]=255-weights[i]
    }
  }
}
// The rest mesh narrows abruptly above the pelvis. Bridge that hollow
// with the back panel of the suit before computing the surface normals.
function fitBackPanel(position: Float32Array) {
  const ease = T.MathUtils.smoothstep
  for (let i = 0; i < position.length; i += 3) {
    const x = Math.abs(position[i]), y = position[i+1], z = position[i+2]
    if (x >= .142 || y <= .045 || y >= .27 || z >= .016) continue
    const back = (1 - ease(x, .041, .142)) * (1 - ease(z, -.04, .016))
    position[i+2] -= .018 * back * ease(y, .045, .128) * (1 - ease(y, .135, .27))
  }
}
// Round long edges on the pads once in bind space. Both ends must
// follow the same rigid phalanx, so the new point needs no new joint
// weights. Sharing it across neighbouring triangles keeps the skin closed.
function roundPads(body: typeof streams) {
  const { position, joints: ids, weights, index } = body
  const tip = joints.map(([name]) => /Hand.*3$/.test(name))
  const source = new T.BufferGeometry()
  source.setAttribute('position', new T.BufferAttribute(position,3))
  source.setIndex(new T.BufferAttribute(index,1))
  source.computeVertexNormals()
  const normals = source.attributes.normal
  const extra: number[] = [], copy: number[] = [], triangles: number[] = []
  const midpoints = new Map<number,number>()
  const p = V(), q = V(), n = V(), m = V(), offset = V()
  function midpoint(a: number,b: number) {
    if (!tip[ids[4*a]] || ids[4*a]!==ids[4*b] || weights[4*a]!==255 || weights[4*b]!==255) return 0
    const key = Math.min(a,b)*65536 + Math.max(a,b)
    const prev = midpoints.get(key)
    if (prev) return prev
    p.fromArray(position,3*a)
    q.fromArray(position,3*b).sub(p)
    if (q.lengthSq() < .0032**2) return 0
    n.fromBufferAttribute(normals,a)
    m.fromBufferAttribute(normals,b)
    // Hermite midpoint using the two surface tangents. Bound the
    // adjustment to preserve clearance under a gripping fingertip.
    offset.copy(n).multiplyScalar(-q.dot(n)).addScaledVector(m,q.dot(m)).multiplyScalar(.125)
    if (offset.lengthSq() < .00020**2 || offset.dot(n) <= 0 || offset.dot(m) <= 0) return 0
    p.addScaledVector(q,.5).add(offset.clampLength(0,.00053))
    const id = position.length/3+copy.length
    extra.push(p.x,p.y,p.z)
    copy.push(a)
    midpoints.set(key,id)
    return id
  }
  for (let i=0; i<index.length; i+=3) {
    const a=index[i], b=index[i+1], c=index[i+2]
    const ab=midpoint(a,b), bc=midpoint(b,c), ca=midpoint(c,a)
    if (ab && bc && ca) triangles.push(a,ab,ca, ab,b,bc, ca,bc,c, ab,bc,ca)
    else if (ab && bc) triangles.push(a,ab,c, ab,b,bc, ab,bc,c)
    else if (bc && ca) triangles.push(b,bc,a, bc,c,ca, bc,ca,a)
    else if (ca && ab) triangles.push(c,ca,b, ca,a,ab, ca,ab,b)
    else if (ab) triangles.push(a,ab,c, ab,b,c)
    else if (bc) triangles.push(b,bc,a, bc,c,a)
    else if (ca) triangles.push(c,ca,b, ca,a,b)
    else triangles.push(a,b,c)
  }
  body.position = new Float32Array(position.length+extra.length)
  body.position.set(position)
  body.position.set(extra, position.length)
  body.index = new Uint16Array(triangles)
  for (const field of ['joints','weights','detail'] as const) {
    const values = body[field]
    const extended = new Uint8Array(values.length+copy.length*4)
    extended.set(values)
    copy.forEach((i,k)=>extended.set(values.subarray(4*i,4*i+4),values.length+4*k))
    body[field] = extended
  }
  source.dispose()
}
function geometry() {
  if (!streams)
    streams = {
      position: Float32Array.from(unpack(Int16Array, data.position), (v) => v / 32767),
      joints: unpack(Uint8Array, data.joints),
      weights: unpack(Uint8Array, data.weights),
      detail: unpack(Uint8Array, data.detail),
      index: unpack(Uint16Array, data.triangles),
    }
  if (!streams.correction) {
    softenWrist(streams)
    roundPads(streams)
    fitBackPanel(streams.position)
    const delta = unpack(Int16Array, data.corrective)
    streams.correction = new Float32Array(streams.position.length)
    streams.normalFix = new Float32Array(streams.position.length)
    for (let k = 0; k < delta.length; k += 7) {
      for (let j = 0; j < 3; j++) {
        streams.correction[delta[k] * 3 + j] = 0.0001 * delta[k + j + 1]
        streams.normalFix[delta[k] * 3 + j] = 0.0001 * delta[k + j + 4]
      }
    }
  }
  const g = new T.BufferGeometry()
  for (const [name, array] of Object.entries(streams)) {
    if (name === 'index') g.setIndex(new T.BufferAttribute(array, 1))
    else
      g.setAttribute(
        name,
        new T.BufferAttribute(
          array,
          array.length === streams.position.length ? 3 : 4,
          name === 'weights' || name === 'detail',
        ),
      )
  }
  expressions ||= features(streams.position)
  g.setAttribute('portraitUV', new T.BufferAttribute(expressions.uv, 2))
  g.setAttribute('smile', new T.BufferAttribute(expressions.smile, 3))
  g.computeVertexNormals()
  return g
}

// Bind coordinates are in metres
// relative to the pelvis and each joint's rotation is absolute in model space.
export class Joint {
  declare name: string
  declare start: T.Vector3
  declare stop: T.Vector3
  declare axis: T.Vector3
  declare length: number
  declare unit: T.Vector3
  declare pos: T.Vector3
  declare q: T.Quaternion
  declare to: T.Vector3
  declare index: number

  constructor(name, coords, index) {
    this.name = name
    const a = coords.map((x) => x * 0.00001)
    this.start = V(...a.slice(0, 3))
    this.stop = V(...a.slice(3))
    this.axis = this.stop.clone().sub(this.start)
    this.length = this.axis.length()
    this.unit = this.axis.clone().normalize()
    this.pos = this.start.clone()
    this.q = new T.Quaternion()
    this.to = this.stop.clone()
    this.index = index
  }
  set(p, q) {
    this.pos.copy(p)
    this.q.copy(q)
    this.to.copy(this.axis).applyQuaternion(q).add(p)
    return this
  }
  point(p, out = V()) {
    return out.subVectors(p, this.start).applyQuaternion(this.q).add(this.pos)
  }
  child(parent, q = parent.q) {
    return this.set(parent.point(this.start, this.pos), q)
  }
}
const pivot = V()
// A neoprene sock conforms to the inside of the foot pocket. Fit it in
// pocket space once per cut, leaving the original bare mesh untouched.
const socks = new Map()
function fittedFeet(style, bones, angle) {
  if (socks.has(style)) return socks.get(style)
  const p = streams.position.slice()
  const mono = style === 'mono', c = Math.cos(angle), s = Math.sin(angle)
  const ease = T.MathUtils.smoothstep
  for (let i = 0; i < p.length; i += 3) {
    const foot = (p[i] < 0 ? bones.RightFoot : bones.LeftFoot).start
    const dy = p[i+1] - foot.y, dz = p[i+2] - foot.z
    if (dy > .054) continue
    const x = p[i] - foot.x, y = s * dz - c * dy, z = c * dz + s * dy
    const fit = 1 - ease(dy, -.008, .054)
    const toe = ease(y, .035, .17)
    // Settle the heel in its cup and follow the rake through the instep.
    // The monofin has a steeper ramp and a shorter, inturned toe box.
    const along = y * (mono ? .87 : .99)
    const arch = mono ? Math.min(.069, .51 * along) : .005 + .246 * along
    const center = -.021 + .36 * y
    const target = arch + .029 * Math.tanh((z - center) / .047)
    const width = .043 * Math.tanh(x / .046) - (mono ? .009 : 0) * Math.sign(foot.x) * toe
    p[i] += (width - x) * fit
    p[i+1] += (s * target - c * along - dy) * fit
    p[i+2] += (c * target + s * along - dz) * fit
  }
  socks.set(style, p)
  return p
}
export class Suit {
  declare list: Joint[]
  declare bones: Record<string, Joint>
  declare real: Float32Array
  declare dual: Float32Array
  declare uniforms: Record<string, T.IUniform>
  declare mesh: T.Mesh
  declare footwear: string | null

  constructor(parent, sea, kit, safety) {
    this.list = joints.map(([name, coords], i) => new Joint(name, coords, i))
    this.bones = Object.fromEntries(this.list.map((b) => [b.name, b]))
    this.real = new Float32Array(4 * sizes)
    this.dual = new Float32Array(4 * sizes)
    const paint = [0x131d29, 0x151f26, 0x391827, 0x8eaaba, 0x15303d, 0x1c2430, 0x132a38, 0x272333]
    this.uniforms = {
      ...sea.u,
      ...skinTexture(sea),
      realQ: { value: this.real },
      dualQ: { value: this.dual },
      reach: { value: new T.Vector2() },
      torsoQ: { value: this.bones.Spine2.q },
      headQ: { value: this.bones.Head.q },
      waterY: { value: 0 },
      tubeFrame: { value: new T.Matrix4() },
      tubeShape: { value: V() },
      inhale: { value: 0 },
      foamOffset: { value: 0 },
      cheek: { value: 0 },
      relief: { value: 0 },
      expression: { value: new T.Vector4() },
      focus: { value: new T.Vector2() },
      mouth: { value: 0 },
      rounded: { value: 0 },
      masked: { value: 1 },
      firstPerson: { value: 0 },
      neoprene: { value: vec(safety ? 0x192130 : paint[kit.suitModel] || paint[0]) },
      piping: { value: vec(kit.suit || (safety ? 0xffdd38 : 0x6be6eb)) },
      livery: { value: kit.livery || safety ? 1 : 0 },
      rescue: { value: safety ? 1 : 0 },
      hoodColor: { value: vec(kit.suit || 0xffa309) },
    }
    const material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
    })
    this.mesh = mesh(parent, geometry(), material)
    this.mesh.frustumCulled = false
    this.upload()
  }
  fitFeet(style, angle) {
    if (this.footwear === style) return
    this.footwear = style
    const position = this.mesh.geometry.attributes.position as T.BufferAttribute
    position.array = style ? fittedFeet(style, this.bones, angle) : streams.position
    position.needsUpdate = true
  }
  upload() {
    const a = this.real,
      b = this.dual
    for (const bone of this.list) {
      const i = bone.index * 4,
        { x, y, z, w } = bone.q
      pivot.copy(bone.start).applyQuaternion(bone.q)
      const tx = (bone.pos.x - pivot.x) * 0.5,
        ty = (bone.pos.y - pivot.y) * 0.5,
        tz = (bone.pos.z - pivot.z) * 0.5
      a[i] = x
      a[i + 1] = y
      a[i + 2] = z
      a[i + 3] = w
      b[i] = tx * w + ty * z - tz * y
      b[i + 1] = ty * w + tz * x - tx * z
      b[i + 2] = tz * w + tx * y - ty * x
      b[i + 3] = -tx * x - ty * y - tz * z
    }
  }
}
