import * as T from 'three'
import { common, V, vec, mesh } from './ocean.ts'
import { sceneImage } from './scene-image.ts'
import * as data from './assets/swimmer.ts'
import { sculptHead, throatLine, type HeadStreams } from './face.ts'
import { faceFragment, faceVertex } from './complexion.ts'
import { sealCode } from './mask-fit.ts'

const joints = Object.entries(data.bind)
const sizes = joints.length
// Nothing of the swimmer comes closer than this to their own eyes, in metres.
export const lensRoom = .055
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
uniform float inhale,mouth,relief,cheek,rounded,foamOffset,rescue,masked,firstPerson;
uniform vec4 frame;
attribute vec2 portraitUV;
attribute vec3 smile;
varying vec2 faceUV;
varying vec3 local,P,N;
varying vec4 fabric;
varying float compression;

vec3 rotateBy(vec3 p, vec4 q) {
  return p + 2.*cross(q.xyz,cross(q.xyz,p)+q.w*p);
}
${faceVertex}
${sealCode}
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
  vec3 p=position+rib*inhale*vec3(position.x*.03,.003,(position.z-.03)*.061), shape=normal;
  // Offset the 3 mm rest mesh only where there is foam. Ease back
  // to the fitted cuff, boot, hood and belt so hardware stays seated.
  float sleeve=dot(vec3(abs(local.x),local.yz)-vec3(.515,.151,.227),vec3(.503,-.485,.716));
  float foam=(1.-detail.a)*(1.-smoothstep(.47,.55,local.y));
  foam*=mix(smoothstep(.027,.081,abs(local.y-.09)),1.-smoothstep(-.13,-.055,sleeve),detail.g);
  p+=normal*(foamOffset*foam);
  if(local.y>.56){
    float jaw=smoothstep(.608,.638,local.y)*(1.-smoothstep(.65,.707,local.y))*step(.093,local.z);
    p.x+=local.x*jaw*(.018*mouth+.009*inhale);
    if(cheek>0. && local.y>.61 && local.y<.73) {
      vec3 cheekCoord=(vec3(abs(local.x),local.y,local.z)-vec3(.044,.677,.128))/vec3(.026,.032,.044);
      float fill=cheek*exp(-dot(cheekCoord,cheekCoord));
      // A worn mask holds the skin down along its lower edge.
      if(frame.w>.022)fill*=1.-masked*(1.-smoothstep(-.004,.016,maskSeal(abs(local.xy))));
      p+=vec3(.008*sign(local.x),-.0007,.006)*fill;
    }
    p+=smile*relief;
    p=expressFace(p,shape);
  }
  // Above the neck the corrective holds the features of the safety diver.
  float lift=position.x<0.?reach.x:reach.y;
  if(position.y>${throatLine}){
    lift=0.;
    p+=rescue*correction;
    shape+=rescue*normalFix;
  }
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
  N=mat3(modelMatrix)*(rotateBy(shape,r)+lift*rotateBy(normalFix,torsoQ));
  shadeFace(P);
  vec4 seen=viewMatrix*vec4(P,1.);
  // A hand at the nose is closer than the front of the lens, which would slice
  // it open. Step back along the line of sight. The picture stays the same.
  float near=length(seen.xyz);
  if(firstPerson>.5 && near<${(2 * lensRoom).toFixed(3)})
    seen.xyz*=${lensRoom.toFixed(3)}/max(near,1e-4)+near*${(.25 / lensRoom).toFixed(4)};
  gl_Position=projectionMatrix*seen;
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
uniform float livery,firstPerson,masked,mouth,rescue,relief,rounded,veil;
uniform vec4 expression;
uniform vec2 focus;
float ripple; // moving light on this fragment, for skin and cloth alike
float edge(float v,float w){
  float aa=max(.00012,fwidth(v));
  return 1.-smoothstep(w-aa,w+aa,abs(v));
}
${faceFragment}
// The bare hand at this fragment: its own colour, and how much of it there is.
vec4 ownSkin=vec4(0.);
// A torch an arm away is brighter than the picture can hold. The light rolls off, and
// the hand keeps its colour and its shape where a thumb used to burn out to white.
vec3 underTorch(vec3 c,vec3 before){
  float peak=max(c.r,max(c.g,c.b)), top=max(ownSkin.r,max(ownSkin.g,ownSkin.b));
  float share=clamp(1.-max(before.r,max(before.g,before.b))/max(peak,1e-4),0.,1.);
  float held=peak<.66?peak:.66+.29*(1.-exp((.66-peak)/.45));
  return mix(c,mix(c/max(peak,1e-4),ownSkin.rgb/top,.35*share)*held,ownSkin.a*smoothstep(0.,.35,share));
}
vec3 wetsuit(){
  float x=abs(local.x), y=local.y, z=local.z;
  float arm=fabric.g, hood=smoothstep(.54,.63,y),foot=fabric.a;
  vec3 n=normalize(N), v=normalize(cameraPosition-P);
  float face=length(vec2(x/.068,(y-.709)/.081));
  float maskZone=smoothstep(.093,.127,z);
  float cuff=dot(vec3(x,y,z)-vec3(.515,.151,.227),vec3(.503,-.485,.716))+.021;
  float hand=smoothstep(-.0007,.0007,cuff)*arm;
  float skin=hand;

  // Follow the seams of the hood round the skull itself. Straight planes
  // would show every facet of the mesh as a kink in the piping.
  float skull=length((local-vec3(0.,.735,.061))/vec3(.083,.126,.116));
  float xh=x/mix(1.,skull,smoothstep(.62,.68,y));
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
  float panel=mix(smoothstep(-.002,.002,stripe),smoothstep(-.001,.001,xh-.059),hood);
  float kit=(1.-foot)*(1.-skin);
  float shoulder=smoothstep(.445,.52,y)*torso;
  float eps=.0012;
  float seam=max(edge(stripe,.0013),edge(chest,eps)*torso);
  seam=max(seam,edge(sleeveline,eps)*arm);
  seam=max(seam,max(edge(y-.566+.57*x*x,eps)*torso,edge(y+.443-z*.15,eps)*torso));
  seam=max(seam,max(edge(xh-.048,eps)*hood,edge(cuff+.024,eps)*arm));
  float band=mix(edge(stripe-.009,.0026+.004*livery),edge(xh-.053,.0015),hood);
  band*=smoothstep(-.79,-.59,y);
  band=max(band,arm*edge(sleeveline+.022,.008+.008*livery));
  band=max(band,arm*edge(cuff+.031,.003));
  band=max(band,edge(y+.675+.21*(x-.18),.006)*smoothstep(.18,.215,x));
  // The opening is bound in a smooth strip of rubber, 7 mm wide along the
  // surface, with a line of stitches where it meets the cloth.
  float seal=0., welt=0.;
  if(y>.58 && z>.08){
    vec3 away=vec3(local.x/.004624,(y-.709)/.006561,0.)/max(face,.01);
    vec3 cloth=normalize(mix(intoHead(N),normalize((local-vec3(0.,.735,.061))/vec3(.0069,.0159,.0135)),.8*smoothstep(.65,.69,y)));
    float ribbon=(face-1.)/max(3.,length(away-cloth*dot(away,cloth)));
    seal=maskZone*(1.-smoothstep(-1.,1.,(ribbon-.0070)/max(.00022,fwidth(ribbon))));
    float stitch=step(.38,fract(atan(local.x,y-.709)*34.));
    welt=maskZone*edge(ribbon-.0082,.00035)*stitch*(1.-smoothstep(.0003,.0009,length(fwidth(local))));
  }
  float footprint=length(fwidth(local));
  float weave=1.-smoothstep(.12,.5,footprint*260.);
  float fibre=sin(2800.*(x+z))*sin(2800.*y);
  vec2 thread=(local.xy+local.z*vec2(.19,.63))*1140.;
  // Up close the grain of the cloth is round, not square.
  bool macro=footprint<.00045;
  float grain=.052*((macro?noise(thread):hash(floor(thread)))-.5);
  float creases=exp(-abs(y+.432)*61.)+arm*exp(-abs(cuff+.257)*68.);
  creases+=.49*torso*exp(-abs(y-.172)*33.);
  float fold=creases*(.32+1.73*compression)*sin(420.*y+90.*z+42.*x+sin(46.*x)*3.1+compression*1.9);
  n=normalize(n+vec3(.022,.046,.028)*fold);
  float baseS=.74+.38*panel+.08*shoulder+.22*fold;
  vec3 hairline=mix(vec3(.018,.029,.044),neoprene,.21);
  // The skirt of a worn mask lies over the edge of the hood, so its dark
  // silicone is all that shows through the glass there.
  float lap=frame.w>.022?0.:.13, skirt=y>.70&&z>.08?smoothstep(.9,1.,masked)*(1.-smoothstep(lap-.05,lap,cover(x,y))):0.;
  kit*=1.-skirt;
  vec3 paint=neoprene*baseS;
  paint=mix(paint,paint*.93+vec3(.047,.071,.094),panel*.81);
  paint=mix(paint,piping,.22*panel*arm*livery);
  paint=mix(paint,hairline,clamp(seam*.8+seal+foot,0.,1.));
  paint*=1.+(grain+weave*.11*fibre)*(1.-seal);
  paint+=welt*(piping*.30+.05);
  float logo=0.;
  // Paired wave mark, die-cut in reflective film above the sternum.
  vec2 uv=(vec2(local.x,y)-vec2(.071,.417))/.019;
  float ring=edge((length(uv)-.9)*.019,.0019);
  float wave=edge((uv.y-.23*sin(4.*uv.x))*.019,.0017);
  logo=max(wave*(1.-smoothstep(.99,1.07,length(uv))),ring)*smoothstep(.082,.132,z);
  // The rubber binding of the opening lies over the piping.
  float ink=clamp(band*kit*(1.-seal)+logo,0.,1.)*(1.-skirt);
  // The thin transfer sits flat on the suit. Keep its colour in air
  // but let it lose contrast with the backing as the light falls off.
  float wetInk=smoothstep(.0,5.,-P.y)*(1.-isPool);
  paint=mix(paint,piping,ink*(1.-wetInk*.29));
  paint=mix(paint,hoodColor,rescue*max(hood*.83*(1.-seal),step(.337,y)*step(y,.453)*(1.-arm))*.96);

  paint=mix(paint,vec3(.030,.040,.048),skirt);
  // Orthographic albedo is registered to the neutral mesh. The UVs travel
  // with the lips and chin. The actual jaw movement is in the vertex stage.
  vec3 flesh=mix(vec3(.688,.449,.316),vec3(.47,.264,.180),rescue);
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
    // Along the sides of a finger they would do the same, so lean them over there.
    organic=vec2(u,h)+dot(palm,vec3(-.749,-.663,.007))*vec2(.71,.43);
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
  paint=mix(paint,flesh,skin);
  vec3 l=normalize(vec3(-.56,1.,.23));
  vec3 ref=reflect(-v,n);
  float front=max(dot(v,n),0.);
  float nl=dot(n,l);
  float fres=pow(1.-front,3.5);
  float polish=(.71+.21*panel+.34*seal)*(1.-.68*skin)*(1.-.84*seam*(1.-seal))*(1.-.9*skirt);
  float lh=max(dot(l,ref),0.);
  float glitter=pow(lh,62.)*.43+pow(lh,8.)*.16;
  float skyGlow=smoothstep(.37,1.,ref.y);
  float horizon=exp(-abs(ref.y-.18)*13.);
  float flash=ripple;
  float air=exp(-depth*.043);
  vec3 env=mix(vec3(.48,.84,1.),tint,.25);
  vec3 reflection=env*(skyGlow*.13+horizon*.036+fres*.115+glitter*.71);
  reflection+=vec3(.11,.21,.24)*pow(max(0.,dot(ref,normalize(vec3(.66,.48,-.67)))),14.);
  float occlusion=fabric.x*(1.-seal*.24)*(1.-.65*skirt);
  occlusion+=hand*.16*(1.-occlusion);
  // The soft shadow of the elastic follows its split behind the ear, and
  // leaves the hood as soon as the bands begin to lift away.
  if(masked>.9 && y>.69 && y<.79 && z<.15){
    bool slim=frame.w<.022;
    float gap=strapGap(local+vec3(0.,.0016,0.),slim)-(slim?.0032:.0050);
    float shade=1.-smoothstep(-.0012,.0075,gap);
    shade=max(shade,(1.-smoothstep(0.,.22,cover(x,y)))*smoothstep(.10,.12,z));
    occlusion*=1.-.52*shade*smoothstep(.92,1.,masked);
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
    vec3 specular=vec3(.62,.8,1.)*(flashSky*.27+fres*.61+horizon*.12*(1.-.9*hood*(1.-seal)))*polish;
    specular+=vec3(1.,.93,.84)*pow(max(dot(ref,sun),0.),87.)*.76*polish;
    // Droplets stay attached to the moving suit and hood. Their highlights
    // change with the viewing direction and fade when they fall below a pixel.
    vec2 grid=organic*vec2(194.,169.);
    vec2 seed=floor(grid);
    vec2 bead=fract(grid)-vec2(.19+.62*hash(seed),.17+.66*hash(seed+5.));
    bead.y*=.74;
    float radius2=dot(bead,bead);
    float coverage=step(.61,hash(seed-3.))*(1.-smoothstep(.18,.65,length(fwidth(grid))));
    float drop=coverage*(1.-smoothstep(.012,.026,radius2));
    float shine=coverage*(1.-smoothstep(.0006,.0031,dot(bead-vec2(-.044,.054),bead-vec2(-.044,.054))));
    if(y>.58){
      // The same beads as on the face run on across the hood.
      vec4 pearl=beads(vec2(atan(local.x,z-.045)*.108,y),.0052,.30,footprint);
      vec2 spot=pearl.xy-vec2(-.26,.34);
      drop=pearl.z;
      shine=pearl.z*(1.-smoothstep(.012,.10,dot(spot,spot)));
    }
    shine*=1.-.73*hand;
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
      float film=wet*smoothstep(.49,.61,y)*(1.-arm);
      float streak=line*trail*smoothstep(.12,.48,variation);
      warm*=1.-film*(.044+.073*streak);
      specular+=film*vec3(.77,.9,1.)*(.25*flashSky+.68*fres+.27*key)*(.095+.38*streak);
    }
    float weave=.5+((macro?noise(organic*914.):hash(floor(organic*914.)))-.5)*mix(1.,skinDetail,skin);
    specular*=1.-kit*(.30+.16*weave)-skin*(.24+.26*weave);
    // The thin film of water catches a broken highlight on the knuckles.
    float glint=pow(max(dot(ref,sun),0.),48.);
    float filmStrength=(.22+.33*weave)*(.51+1.02*mottling);
    specular+=vec3(.86,.94,1.)*skin*filmStrength*(.26*glint+.082*flashSky+.109*fres);
    specular*=1.-hand*(.19+.21*palmSide);
    specular+=vec3(.91,.96,1.)*nailPlate*(.068*flashSky+.19*glint);
    warm+=hand*vec3(.067,.018,.011)*(1.-key)*smoothstep(.116,.164,cuff);
    specular+=tint*(.15+.09*flash)*fres*underside;
    warm+=vec3(.036,.012,.006)*skin*(1.-front)*(1.-key);
    vec3 top=(warm+specular)*occlusion*(1.-dusk*.5);
    float line=P.y-waterY;
    top*=1.-kit*.32*(1.-smoothstep(.006,.065,abs(line)));
    float wavelet=sin(63.*P.x+46.*P.z+5.*t)+.55*sin(111.*P.z-64.*P.x-8.2*t);
    float meniscus=abs(line-.004-.0038*wavelet);
    float wetEdge=1.-smoothstep(.0004,.0028+fwidth(line),meniscus);
    top+=kit*vec3(.24,.37,.42)*(.31+.69*fres)*wetEdge*(.64+.34*wavelet);
    surf=mix(surf,top,smoothstep(-.024,.009,line));
  }
  // Give saturated trims the same water path as the rest of the suit.
  // A short diffuse path leaves detail for the broadcast fill at depth.
  float submersion=max(-P.y,0.)*(1.-.72*isPool);
  surf*=mix(vec3(.18,.63,.76),vec3(1.),exp(-vec3(.118,.062,.05)*submersion));
  if(dusk>.42){
    vec3 cameraFill=paint*vec3(.95,1.,1.06)*(.18+.78*front);
    cameraFill+=vec3(.53,.78,.89)*polish*(.074+.21*fres+.24*pow(front,24.));
    float boost=cameraPosition.y<0.?.79:.54;
    // The lamp is the only light under a cloud. Do not let the wet rubber
    // glow against the black water.
    if(shroud.w>0.)boost*=.56+.44*underCloud(cameraPosition.y).g;
    boost*=1.-.42*skin;
    ownLight=lamp(P)*cameraFill*occlusion*boost;
  }
  // One skin, one light. Under water the hands follow the face, whatever is near them.
  float bare=skin*(1.-(cameraPosition.y>0.||mirrorPass>.5?smoothstep(-.024,.009,P.y-waterY):0.));
  if(bare>0.){
    ownSkin=vec4(flesh,bare);
    vec3 lit, flesh1=bareHand(flesh,n,v,occlusion,lit);
    surf=mix(surf,flesh1,bare);
    if(dusk>.42)ownLight=mix(ownLight,lamp(P)*lit*(cameraPosition.y<0.?.52:.36),bare);
    // Through the mask the diver's own torch lights the hand that reaches for the
    // tag, beside its beam. It finds the colour of the skin, not the little that
    // daylight has left of it. At night the lamp above already does.
    if(firstPerson>.5&&torchSource.w>0.){
      vec3 d=P-torchSource.xyz;
      float gap=dot(d,d), ahead=dot(d,torchAxis.xyz)/sqrt(gap+.001);
      ownLight+=bare*torchSource.w*mix(step(dusk,.42),.42,ownEyes)*smoothstep(.0,.62,ahead)/(1.+2.6*gap)*lit;
    }
  }
  return surf;
}
void main(){
  if(firstPerson>.5 && local.y>.592)discard;
  if(veil>.5)discard;
  ripple=caustic(P);
  vec4 colour;
  if(feature.x>.5)colour=complexion();
  else colour=vec4(wetsuit(),1.);
  vec3 seen=fogMix(colour.rgb,P);
  if(ownSkin.a>0.)seen=underTorch(seen,colour.rgb);
  gl_FragColor=vec4(seen,colour.a);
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
  // Height on the mesh against the row of the colour map. The brow, both
  // lid margins, the nostrils and the chin all sit on their landmarks.
  const levels = [
    [0.6, 1.05],
    [0.632, 1],
    [0.643, 0.945],
    [0.657, 0.835],
    [0.668, 0.767],
    [0.696, 0.56],
    [0.738, 0.267],
    [0.7425, 0.2389],
    [0.7457, 0.2241],
    [0.75, 0.2089],
    [0.7615, 0.1435],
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
    // Follow the surface round the cheekbones and under the chin, where a
    // flat projection would drag the pores into streaks.
    const around = 1.5 * Math.max(0, 0.15 - z) * ramp(side, 0.036, 0.05) * (1 - ramp(y, 0.728, 0.75)) * Math.sign(x)
    const under = 5 * Math.max(0, 0.1645 - 8.5 * side * side - z) * (1 - ramp(y, 0.636, 0.65))
    uv.set([0.51 + x * width + around, 1 - (a + ((b - a) * (y - lo)) / (hi - lo) + under)], i * 2)
    const corner =
      Math.exp(-(((side - 0.025) / 0.015) ** 2) - ((y - 0.668) / 0.019) ** 2) * ramp(z, 0.135, 0.158)
    const cheek =
      Math.exp(-(((side - 0.038) / 0.018) ** 2) - ((y - 0.71) / 0.016) ** 2) * ramp(z, 0.114, 0.144)
    smile.set(
      [Math.sign(x) * corner * 0.003, corner * 0.0033 + cheek * 0.0024, cheek * 0.0029 - corner * 0.0014],
      3 * i,
    )
  }
  // Lips, eyes, lashes and teeth carry coordinates of their own. The
  // eyelids shift theirs by a negative amount.
  streams.chart.forEach((v, i) => {
    if (v < 0 && i % 2 && uv[i] > 0) uv[i] -= v
    else if (!Number.isNaN(v)) uv[i] = v
  })
  fingertips(uv, streams)
  return { uv, smile }
}
let expressions
let streams: HeadStreams & { correction?: Float32Array, normalFix?: Float32Array }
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
// The outer edge of the hand and the root of the thumb are folded sharply where they
// meet the wrist, and show as corners in the outline. Draw each point there towards its
// neighbours, and back out by as much as that would shrink the hand.
function roundHeel({position,joints:ids,index}: typeof streams) {
  const ease = T.MathUtils.smoothstep, palm = joints.map(([name]) => /(Hand|ForeArm|HandThumb1)$/.test(name))
  const first = new Map<number,number>(), twin = new Int32Array(ids.length/4).fill(-1)
  const near = new Map<number,Set<number>>(), pull = new Map<number,number>()
  for (let i=0;i<twin.length;i++) {
    const x=Math.abs(position[3*i])-.51543, y=position[3*i+1]-.15066, z=position[3*i+2]-.22695
    if (x*x+y*y+z*z > .13**2) continue
    const u=-.5065*x+.5785*y+.6394*z, h=.4279*x-.4752*y+.7689*z
    // Stored as 16 bit integers, so three of them fit in one exact number.
    const key = ((position[3*i]+1)*65536*32767+(position[3*i+1]+1)*32767)*65536+(position[3*i+2]+1)*32767
    if (!first.has(key)) first.set(key,i)
    twin[i] = first.get(key)
    const share = ease(h,-.03,0)*(u<0 ? ease(-u,.018,.032)*(1-ease(h,.072,.086)) : ease(u,.018,.032)*(1-ease(h,.045,.062)))
    if (palm[ids[4*i]] && share) pull.set(twin[i],share), near.has(twin[i]) || near.set(twin[i],new Set())
  }
  for (let i=0;i<index.length;i++) {
    const a=twin[index[i]], b=a<0 ? a : twin[index[i%3===2 ? i-2 : i+1]]
    if (b>=0 && a!==b) near.get(a)?.add(b), near.get(b)?.add(a)
  }
  const points = [...pull].map(([i,share]) => ({ at: 3*i, share, around: Uint16Array.from(near.get(i)) }))
  const next = new Float32Array(3*points.length)
  for (let pass=0;pass<12;pass++) {
    const by = pass%2 ? -.52 : .5
    points.forEach(({at,share,around},n) => {
      for (let k=0;k<3;k++) {
        let mean = 0
        for (const j of around) mean += position[3*j+k]
        next[3*n+k] = position[at+k]+(mean/around.length-position[at+k])*share*by
      }
    })
    points.forEach(({at},n) => { for (let k=0;k<3;k++) position[at+k]=next[3*n+k] })
  }
  twin.forEach((own,i) => { if (own>=0 && own!==i && pull.has(own)) position.copyWithin(3*i,3*own,3*own+3) })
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
  for (const field of ['joints','weights','detail','trait','horizonA','horizonB'] as const) {
    const values = body[field]
    const extended = new (values.constructor as typeof Uint8Array)(values.length+copy.length*4)
    extended.set(values)
    copy.forEach((i,k)=>extended.set(values.subarray(4*i,4*i+4),values.length+4*k))
    body[field] = extended as never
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
    const safety = sculptHead(streams)
    softenWrist(streams)
    roundHeel(streams)
    roundPads(streams)
    fitBackPanel(streams.position)
    const delta = unpack(Int16Array, data.corrective)
    streams.correction = new Float32Array(streams.position.length)
    streams.normalFix = new Float32Array(streams.position.length)
    streams.correction.set(safety.shift)
    streams.normalFix.set(safety.turn)
    for (let k = 0; k < delta.length; k += 7) {
      for (let j = 0; j < 3; j++) {
        streams.correction[delta[k] * 3 + j] = 0.0001 * delta[k + j + 1]
        streams.normalFix[delta[k] * 3 + j] = 0.0001 * delta[k + j + 4]
      }
    }
  }
  const g = new T.BufferGeometry()
  for (const [name, array] of Object.entries(streams)) {
    if (name === 'chart') continue
    if (name === 'index') g.setIndex(new T.BufferAttribute(array, 1))
    else
      g.setAttribute(
        name,
        new T.BufferAttribute(
          array,
          array.length === streams.position.length ? 3 : 4,
          !['joints', 'position', 'correction', 'normalFix'].includes(name),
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
      veil: { value: 0 },
      neoprene: { value: vec(safety ? 0x192130 : paint[kit.suitModel] || paint[0]) },
      piping: { value: vec(kit.suit || (safety ? 0xffdd38 : 0x6be6eb)) },
      livery: { value: kit.livery || safety ? 1 : 0 },
      rescue: { value: safety ? 1 : 0 },
      hoodColor: { value: vec(kit.suit || 0xffa309) },
      // Centre and half-size of one lens, to shade the skin around it.
      frame: { value: kit.optic ? new T.Vector4(.036, .738, .0245, .0185) :
        kit.maskModel ? new T.Vector4(.040, .7395, .0335, .0285) : new T.Vector4(.041, .740, .034, .0265) },
    }
    const material = new T.ShaderMaterial({
      uniforms: this.uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
      // Only the lashes, last in the mesh, are ever less than opaque.
      // The head keeps its place among the solid objects of the scene.
      blending: T.CustomBlending,
      blendSrc: T.SrcAlphaFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.OneFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor,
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
