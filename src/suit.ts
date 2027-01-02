import * as T from 'three'
import { common, V, vec, mesh } from './ocean.ts'
import { sceneImage } from './scene-image.ts'
import * as data from './assets/swimmer.ts'
import { globe, sculptHead, throatLine, type HeadStreams } from './face.ts'
import { faceFragment, faceVertex } from './complexion.ts'
import { sealCode } from './mask-fit.ts'

const joints = Object.entries(data.bind)
const sizes = joints.length
// Median radii in the resting mesh, measured about 7/10 of the way
// along the last bone. Each pad shades only its immediate neighbours.
const padRadii = { Thumb: .0108, Index: .0088, Middle: .0085, Ring: .0088, Pinky: .0067 }
const fingerPads = ['Left', 'Right'].flatMap(side => Object.entries(padRadii).map(([digit, radius]) =>
  ({ name: side + 'Hand' + digit + '3', radius })))
// Nothing of the swimmer comes closer than this to their own eyes, in metres.
export const lensRoom = .055
const vertex = `
attribute vec4 joints,weights,detail;
attribute vec3 correction,normalFix;
uniform vec2 reach;
uniform vec3 focus;
uniform vec4 expression;
uniform vec4 torsoQ;
uniform mat4 tubeFrame;
uniform vec3 tubeShape;
uniform vec4 realQ[${sizes}],dualQ[${sizes}];
uniform vec4 pads[${fingerPads.length}];
uniform vec4 maskGrip;
uniform vec3 gripNormal;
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
// A soft, local contact shadow. As two fingers close only the surfaces
// facing the other pad lose light, not the nails on the far side.
float padShade(float neighbour,vec3 p,vec3 n){
  if(neighbour<=0.)return 0.;
  vec4 pad=pads[int(neighbour*255.+.5)-1];
  vec3 d=pad.xyz-p;
  float r=length(d);
  return (1.-smoothstep(.9*pad.w,3.*pad.w,r))*smoothstep(-.76,.34,dot(n,d)/max(.0001,r));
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
    if(cheek!=0. && local.y>.61 && local.y<.73) {
      vec3 cheekCoord=(vec3(abs(local.x),local.y,local.z)-vec3(.044,.677,.128))/vec3(.026,.032,.044);
      float fill=cheek*exp(-dot(cheekCoord,cheekCoord));
      // A worn mask holds the skin down along its lower edge.
      if(frame.w>.022)fill*=1.-masked*(1.-smoothstep(-.004,.016,maskSeal(abs(local.xy))));
      p+=vec3(.008*sign(local.x),-.0007,.006)*fill;
    }
    p+=smile*relief;
    p=expressFace(p,shape);
  }
  // How far the finger that starts at this knuckle has closed. The knuckle
  // rises as it does, and so does the next one where the finger itself bends.
  float closed=0.;
  if(horizonB.x>0. && detail.g>.5){
    closed=smoothstep(.008,.09,1.-abs(dot(realQ[int(horizonB.x*255.+.5)],
      realQ[position.x<0.?${joints.findIndex(([name])=>name==='RightHand')}:${joints.findIndex(([name])=>name==='LeftHand')}])));
    p+=normal*(.0030*horizonA.w*closed+.0011*horizonB.y*compression);
  }
  // Above the neck the corrective holds the features of the safety diver.
  float lift=position.x<0.?reach.x:reach.y;
  if(position.y>${throatLine}){
    lift=0.;
    p+=rescue*correction;
    shape+=rescue*normalFix;
  }
  vec3 posed=rotateBy(p,r)+t+lift*rotateBy(correction,torsoQ);
  vec3 facing=rotateBy(shape,r)+lift*rotateBy(normalFix,torsoQ);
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
    if(horizonA.x>.42){
      float shade=max(padShade(horizonB.z,posed,facing),padShade(horizonB.w,posed,facing));
      fabric.x*=1.-.76*shade*smoothstep(.42,.65,horizonA.x);
    }
    // The right hand lifts the mask. Approximate the nearer pane by
    // a disc and find the closest point on it, including the rim.
    if(maskGrip.w>0. && position.x<0.){
      vec3 centre=maskGrip.xyz-posed;
      vec3 radial=centre-gripNormal*dot(centre,gripNormal);
      vec3 nearest=centre-radial*min(1.,frame.w/max(.0001,length(radial)));
      float gap=length(nearest);
      float toward=smoothstep(-.73,.35,dot(nearest,facing)/max(gap,.004));
      fabric.x*=1.-.8*maskGrip.w*toward*(1.-smoothstep(.003,.025,gap));
    }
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
  N=mat3(modelMatrix)*facing;
  shadeFace(P);
  // The hands carry their own map: along a digit, across it, towards its back.
  if(horizonB.x>0. && detail.g>.5)feature=vec4(.4*closed,horizonA.xyz);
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
uniform float livery,firstPerson,masked,mouth,rescue,relief,rounded,veil,closeUp;
uniform vec4 expression;
uniform vec3 focus;
float ripple; // moving light on this fragment, for skin and cloth alike
float edge(float v,float w){
  float aa=max(.00012,fwidth(v));
  return 1.-smoothstep(w-aa,w+aa,abs(v));
}
${faceFragment}
// How far an ear lifts the rubber that lies over it, in metres, over depth and
// height of the head.
float earRelief(vec2 at){
  vec2 p=at-vec2(.046,.727);
  p=vec2(p.x*.97+p.y*.24,p.y*.97-p.x*.24)/vec2(.0150-.0040*smoothstep(.0,-.026,p.y),.0290);
  float r=length(p), hollow=length((p-vec2(.16,-.08))/vec2(.60,.56));
  return .0030*(1.-smoothstep(.55,1.42,r))+.0011*exp(-pow((r-.80)/.22,2.))-.0017*(1.-smoothstep(.35,1.15,hollow));
}
// A rounded pad, with zero slope where it meets the rest of the skin.
float handPad(vec2 p){
  float v=max(0.,1.-dot(p,p));
  return v*v;
}
// Across the palm, from the little finger towards the thumb. The two
// pads stand above the hollow and the transverse folds taper into it.
// Return height in metres, the creases and the flush over the pads.
vec3 palmRelief(vec2 p,float grain,float detail){
  float u=p.x,h=p.y;
  float heel=handPad((p-vec2(.023,.048))/vec2(.026,.042));
  float outer=handPad((p-vec2(-.031,.057))/vec2(.019,.046));
  float hollow=handPad((p-vec2(-.006,.066))/vec2(.027,.031));
  float warp=.0011*grain;
  if(detail>0.)warp+=.0024*detail*(noise(p*vec2(91.,123.))-.5);
  float thenar=u-.004-10.*(h-.043)*(h-.043)+.12*(h-.052)+warp;
  float across=h-.075-.29*u+.0009*sin(168.*u)-warp;
  float distal=h-.095-.12*u+4.*u*u+warp;
  float pad=smoothstep(.014,.037,h)*(1.-smoothstep(.095,.113,h));
  float arch=edge(thenar,.00048)*(1.-smoothstep(.083,.102,h));
  float mid=edge(across,.00041)*smoothstep(-.044,-.018,u)*(1.-smoothstep(.013,.029,u));
  float high=edge(distal,.00036)*(1.-smoothstep(-.002,.018,u));
  float lines=pad*(max(arch,.86*mid)+.82*high)*(.8+.74*grain);
  lines+=.5*edge(h-.011+.092*u+warp,.00062);
  if(detail>0.){
    float fork=edge(across+.003+.17*u+warp,.00026)*(1.-smoothstep(.008,.028,abs(u)));
    float small=edge(thenar+.003+.21*(h-.056)-warp,.00024)*(1.-smoothstep(.012,.027,abs(h-.056)));
    lines+=detail*(.61*fork+.43*small);
  }
  // Soft pads just below the knuckles, on the far side of the upper fold.
  float base=handPad((p-vec2(.026,.110))/vec2(.016,.015))+
    handPad((p-vec2(.001,.108))/vec2(.014,.014))+
    handPad((p-vec2(-.021,.102))/vec2(.013,.014))+
    handPad((p-vec2(-.040,.093))/vec2(.013,.013));
  float bulge=heel+.74*outer+.28*base;
  lines*=1.-smoothstep(.033,.053,abs(u));
  return vec3(.0042*bulge-.0022*hollow-.00018*lines,lines,bulge-hollow);
}
// The skin of a hand close up. Folds over the knuckles lie loose on a straight
// finger and pull flat as it bends, while those of the palm close. The cords of
// the back run from the wrist to the knuckles. Returns the height in metres.
float handRelief(vec2 palm,vec2 grain,out float folds,out float tight,out float vein,out float strung,out float pad){
  float s=feature.y*3.6-.5, a=feature.z*2.-1., bent=smoothstep(.10,.62,compression), closed=feature.x*2.5;
  float back=smoothstep(.42,.70,feature.w), front=1.-smoothstep(.24,.44,feature.w);
  float warp=noise(grain*430.)-.5, body=1.-smoothstep(-.12,.06,s);
  // Distance from each joint in mm.
  vec3 q=vec3(s-.52,s-1.,s-2.)*vec3(35.,s<1.?35.:28.,s<2.?28.:26.);
  vec2 loose=pow(.5+.5*cos(q.yz*(1.+.3*a*a)*vec2(3.1,4.)+3.2*warp),vec2(4.))*exp(-q.yz*q.yz/vec2(24.,8.));
  vec3 one=q+.5*warp+.64*a*a-vec3(0.,.8,0.), two=q+.5*warp-.48*a*a+vec3(1.7,1.2,0.);
  vec3 crease=exp(-one*one/.13)+vec3(.7,.8,0.)*exp(-two*two/.10);
  // The thumb has one joint less.
  float finger=1.-smoothstep(.042,.049,palm.x);
  crease.xy*=finger;loose.x*=finger;
  float rough=noise(grain*vec2(980.,1500.))-.5;
  folds=back*(1.-bent)*(loose.x+.7*loose.y)*(1.-.55*a*a)+front*(1.-.34*a*a)*dot(crease,vec3(.55,.6+.4*bent,.6+.4*bent));
  // The soft finger pads rise between the creases. The last one
  // wraps over the end of each digit, underneath the nail.
  pad=front*(.42*handPad(vec2(a,(s-.78)*3.9))+.62*handPad(vec2(a,(s-1.5)*2.2))+
    handPad(vec2(a,(s-2.61)*1.94)));
  // One cord for each finger, fanned out from the wrist.
  vec4 along=vec4(palm.y)-vec4(.1199,.1192,.1123,.1011), aside=vec4(palm.x)-vec4(.0302,0.,-.0225,-.044);
  vec4 off=vec4((palm.x+.002)/(palm.y+.030))-vec4(.2148,.0134,-.1441,-.3204);
  off*=palm.y+.030;
  vec4 cord=exp(-off*off/.0000050)*(1.-smoothstep(vec4(-.016),vec4(-.004),along));
  vec4 head=exp(-(along*along+aside*aside)/.000062);
  strung=back*body*max(max(cord.x,cord.y),max(cord.z,cord.w))*smoothstep(.014,.040,palm.y);
  float knuckle=back*max(max(head.x,head.y),max(head.z,head.w));
  tight=max(knuckle*closed,back*bent*exp(-q.y*q.y/38.));
  float winding=abs(noise(palm*vec2(88.,37.)+vec2(7.,2.))-.5);
  vein=back*body*(1.-smoothstep(.0,.10,winding))*smoothstep(.022,.045,palm.y)*(1.-smoothstep(.085,.105,palm.y))*(1.-strung);
  strung*=.45+.55*abs(closed-.3)/.7;
  return .00125*strung+.00020*vein+.0006*knuckle*closed+.00135*pad-.00020*folds+(.000022+.000016*back*(1.-tight))*rough;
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
  // An ear lies flat under the hood and still lifts it, rim, hollow and lobe.
  float ear=closeUp*hood*(1.-seal)*(1.-smoothstep(.0007,.0020,footprint));
  if(ear>0.){
    vec2 at=vec2(z,y);
    if(abs(at.x-.046)<.034 && abs(at.y-.727)<.050 && x>.05){
      float lift=earRelief(at);
      vec2 slope=vec2(earRelief(at+vec2(.0004,0.)),earRelief(at+vec2(0.,.0004)))-lift;
      n=normalize(n-ear*(slope.x*turnHead(vec3(0.,0.,1.))+slope.y*turnHead(vec3(0.,1.,0.)))/.0004);
    }
  }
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
  // The mean of both cheeks on that map: the hands belong to the same person.
  vec3 flesh=vec3(.755,.502,.378);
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
    float close=feature.w>0.||feature.y>0.?closeUp*(1.-smoothstep(.00045,.0013,footprint)):0.;
    float flush=exp(-abs(cuff-.105)*63.)+.85*smoothstep(.145,.18,cuff);
    flesh*=1.+.067*pores+vec3(.034,-.018,-.018)*flush;
    flesh*=1.+(mottling-.5)*vec3(.108,.17,.20);
    float inner=smoothstep(.002,.014,dot(palm,vec3(-.749,-.663,.007)));
    // Palms and the inner side of the fingers are paler and pinker than the back.
    float inside=max(inner*(1.-smoothstep(.10,.16,feature.y)),step(.139,feature.y)*(1.-smoothstep(.24,.44,feature.w)));
    palmSide=inside;
    vec3 palmShape=vec3(0.);
    if(inner>0. && h<.126 && abs(u)<.055)
      palmShape=inner*palmRelief(vec2(u,h),mottling-.5,close);
    float depthOfFolds=0.;
    flesh*=1.+inside*vec3(.015,.085,.095);
    flesh*=1.-palmShape.y*vec3(.17,.26,.28)*(1.-smoothstep(.0015,.0048,footprint))+palmShape.z*vec3(.084,.005,.006);
    flesh*=1.+vec3(.01,-.038,-.038)*(1.-fabric.b)*smoothstep(.55,.87,feature.y);
    if(close>0.){
      float folds, tight, vein, strung, pad;
      depthOfFolds=handRelief(vec2(u,h),organic,folds,tight,vein,strung,pad);
      // Loose skin over a joint is darker. Stretched over the bone it turns pale.
      flesh*=1.-close*(vec3(.21,.28,.30)*min(1.,folds)-tight*vec3(.07,.12,.14)+vein*vec3(.055,.022,-.005)-strung*vec3(.06,.075,.08));
      // Blood shows through in patches, most of all at the pads and the joints.
      float blot=.55*noise(organic*47.+3.)+.45*noise(organic*131.)-.5;
      flesh*=1.+close*blot*(1.-.8*tight)*vec3(.12,.24,.24);
      flesh*=1.+close*inside*vec3(.012,-.028,-.022)*smoothstep(.25,.85,noise(organic*29.+11.));
      flesh*=1.+close*pad*vec3(.049,-.038,-.034);
      // A net of fine lines runs over the back, and is stretched out over the bone. Across the palm they lie along it.
      float fine1=close*(1.-smoothstep(.00016,.00040,footprint));
      if(fine1>0.){
        vec2 bend=organic+.0021*(vec2(noise(organic*230.),noise(organic*210.+7.))-.5)+.0009*(vec2(noise(organic*730.),noise(organic*690.+7.))-.5);
        vec2 net=vec2(dot(bend,mix(vec2(.80,.60),vec2(.99,.12),inside)),dot(bend,mix(vec2(-.70,.71),vec2(.95,-.31),inside)))*vec2(760.,670.);
        vec2 line=abs(fract(net)-.5);
        float cut=(1.-smoothstep(.02,.17,min(line.x,line.y)))*smoothstep(.15,.85,noise(organic*190.+5.));
        flesh*=1.-fine1*cut*(1.-tight)*vec3(.08,.11,.115);
      }
    }
    // Let the broad shape of the palm survive beyond the fine grain.
    // Fade the slope and not the height, so a change of angle cannot
    // put a ridge along the boundary between two facets.
    float shape=closeUp*(1.-smoothstep(.0014,.0038,footprint));
    if(shape>0.){
      vec3 px=dFdx(P), py=dFdy(P), r1=cross(py,n), r2=cross(n,px);
      float det=dot(px,r1), firm=smoothstep(.06,.35,abs(det)/max(1e-12,length(px)*length(py)));
      vec2 slope=shape*vec2(dFdx(palmShape.x),dFdy(palmShape.x))+close*vec2(dFdx(depthOfFolds),dFdy(depthOfFolds));
      vec3 change=sign(det)*(slope.x*r1+slope.y*r2)*firm*smoothstep(.10,.48,dot(n,v));
      n=normalize(max(1e-12,abs(det))*n-clamp(change,-.6*abs(det),.6*abs(det)));
    }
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
      flesh=mix(flesh,flesh*vec3(1.02,1.05,1.08)+vec3(.020,.018,.024),nailPlate);
      flesh=mix(flesh,vec3(.94,.86,.77),nailPlate*(.47*tip+.15*moon));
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
  vec3 damp=vec3(0.); // the wet shine of a hand in the air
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
    // A wet cylinder picks up the broad sky along its edge. A blade
    // passing across that window cuts the direct light without taking
    // the blue return out of the shadow of the sleeve.
    if(kit>.01 && isPool<.5){
      float border=(1.-front)*(1.-front);
      float top=dot(n,vec3(-.46,.76,-.46));
      float sweep=smoothstep(-.43,.87,top);
      float band=sky*border*(.31+.69*sweep);
      float clear=transmission*(1.-.91*gloom)*(1.-smoothstep(.17,.94,dusk));
      vec3 edge=mix(rim,vec3(.75,.99,.82),.37*kelpForest);
      surf+=edge*band*kit*occlusion*clear*polish*(.29+.19*panel)*(1.-.67*ink);
      // A pale sulfur cloud fills the underside of the suit from below.
      // This ceases before daylight is extinguished within the layer.
      if(shroud.w>0.){
        float gap=shroud.x+P.y;
        float back=smoothstep(-.3,1.2,gap)*(1.-smoothstep(2.,8.,gap));
        surf+=clear*back*kit*occlusion*vec3(.066,.135,.116)*(.72-.5*n.y)*(.32+border);
      }
    }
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
      vec2 round=vec2(atan(local.x,z-.045)*.108,y);
      vec4 pearl=beads(round,.0052,.30,footprint), run=runnels(round,footprint);
      if(run.z>pearl.z)pearl=run;
      vec2 spot=pearl.xy-vec2(-.26,.34);
      drop=pearl.z;
      shine=pearl.z*(1.-smoothstep(.012,.10,dot(spot,spot)));
    }
    shine*=1.-.73*hand;
    warm*=1.-(.132-.087*hand)*drop;
    specular+=vec3(.76,.89,1.)*(.097*drop+.64*shine)*key;
    // Separate trails below the hood and down the neck. The film thins
    // into the stationary beads as the swimmer settles at the surface.
    // The first second after the break the whole hood sheds a sheet the same way.
    float pour=runoff>0.?min(1.,runoff/1.5):0., drain=expression.w>0.?expression.w:pour;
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
      specular+=film*vec3(.77,.9,1.)*(.25*flashSky+.68*fres+.27*key)*(.095+.38*streak)*(expression.w>0.?1.:2.2);
    }
    // Just out of the water the rubber is one mirror. It dulls as it drains.
    specular*=mix(1.,soaked(),kit*smoothstep(.50,.60,y));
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
    damp=specular*occlusion*(1.-dusk*.5);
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
  // One skin, one light. The hands follow the face, whatever is near them.
  if(skin>0.){
    float dry=cameraPosition.y>0.||mirrorPass>.5?smoothstep(-.024,.009,P.y-waterY):0.;
    vec3 lit, flesh1=bareHand(flesh,n,v,occlusion,dry,lit);
    // The narrow space between pressing fingertips admits little sky.
    flesh1*=1.-hand*vec3(.18,.23,.25)*(1.-smoothstep(.1,.76,fabric.x));
    ownSkin.a=skin;
    surf=mix(surf,flesh1+dry*damp,skin);
    if(dusk>.42){
      // The lamp stands on its arm above and beside the lens. Close to it the back of
      // the hand is round: bright over the knuckles, dark between the fingers, and on
      // the far side only the water gives some light back.
      if(hand>0.&&closeUp>0.){
        vec3 toLamp=normalize(cameraPosition+vec3(.36,.30,0.)*mat3(viewMatrix)-P);
        vec3 soft=clamp((dot(n,toLamp)+vec3(.22,.13,.10))/vec3(1.22,1.13,1.10),0.,1.);
        float s=feature.y*3.6-.5, a=abs(feature.z*2.-1.), away=1.-soft.g;
        float gap=smoothstep(.15,.42,s)*smoothstep(.5,1.,a);
        float knuckle=smoothstep(.45,.75,feature.w)*exp(-60.*s*s)*(1.-a*a);
        vec3 wet=vec3(.86,.95,1.)*pow(max(dot(n,normalize(toLamp+v)),0.),36.)*(.05+.13*knuckle);
        lit=mix(lit,(ownSkin.rgb*(1.16*soft*soft*(1.+.5*knuckle)*(1.-.9*gap)+vec3(.05,.09,.12)*away)+wet)*occlusion,hand);
        ownSkin.rgb*=mix(vec3(1.),vec3(.66,1.,1.26),.72*hand*away*away)*(1.+hand*(.10*knuckle+.08*palmSide));
      }
      ownLight=mix(ownLight,lamp(P)*lit*(cameraPosition.y<0.?.52:.36),skin);
    }
    // A nail is smooth. It mirrors the sky, the window above, or the lamp over the lens.
    if(nailPlate>0.){
      surf+=nailPlate*surroundings(ref,dry)*(.10+.45*pow(1.-front,4.))*occlusion*(1.-.6*dusk);
      float mirrored=nailPlate*pow(max(dot(n,normalize(v+vec3(0.,.22,0.))),0.),70.)*step(.42,dusk);
      ownSkin.rgb=mix(ownSkin.rgb,vec3(.90,.97,1.),.62*mirrored);
      ownLight+=lamp(P)*mirrored*vec3(.30,.34,.36);
    }
    // Through the mask the diver's own torch lights the hand that reaches for the
    // tag, beside its beam. It finds the colour of the skin, not the little that
    // daylight has left of it. At night the lamp above already does.
    if(firstPerson>.5&&torchSource.w>0.){
      vec3 d=P-torchSource.xyz;
      float gap=dot(d,d), ahead=dot(d,torchAxis.xyz)/sqrt(gap+.001);
      ownLight+=skin*torchSource.w*mix(step(dusk,.42),.42,ownEyes)*smoothstep(.0,.62,ahead)/(1.+2.6*gap)*lit;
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
  // Soft return from the open water along a forest edge. Apply the
  // same exposure to the face and hands, before the camera path fades
  // their contrast. Preserve the relative brightness of nails and folds.
  // Corneas, lashes and teeth have their own specular response.
  if(feature.x<1.5 && kelpForest>.5 && sandyShelf<.5 && firstPerson<.5 && cameraPosition.y<0. && mirrorPass<.5){
    float canopyLight=smoothstep(.35,2.,-P.y)*(1.-smoothstep(9.,19.,-P.y))*(1.-smoothstep(.0,.42,dusk));
    float sleeve=fabric.g*(1.-ownSkin.a);
    vec3 lift=vec3(.245,.34,.385)*ownSkin.a+vec3(.12,.27,.32)*sleeve;
    float peak=max(colour.r,max(colour.g,colour.b));
    colour.rgb+=colour.rgb*lift*canopyLight*(1.-smoothstep(.50,.94,peak));
  }
  gl_FragColor=vec4(underLamps(fogMix(colour.rgb,P),colour.rgb),colour.a);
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
let streams: HeadStreams & { correction?: Float32Array, normalFix?: Float32Array, coarse?: Uint16Array }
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
// neighbours, and back out by as much as that would shrink the hand. The thumb had such
// corners at its knuckle and its tip. Its nail keeps its shape.
function roundHeel({position,joints:ids,index}: typeof streams) {
  const ease = T.MathUtils.smoothstep, palm = joints.map(([name]) => /(Hand|ForeArm|HandThumb[123])$/.test(name))
  const thumb = joints.map(([name,[,,,x,y,z]]) => {
    const nth = +(/HandThumb([123])$/.exec(name)?.[1] ?? 0)
    return nth && { nth, tip: V(Math.abs(x),y,z).multiplyScalar(.00001) }
  })
  const first = new Map<number,number>(), twin = new Int32Array(ids.length/4).fill(-1)
  const near = new Map<number,Set<number>>(), pull = new Map<number,number>()
  for (let i=0;i<twin.length;i++) {
    const x=Math.abs(position[3*i])-.51543, y=position[3*i+1]-.15066, z=position[3*i+2]-.22695
    if (x*x+y*y+z*z > .15**2) continue
    const u=-.5065*x+.5785*y+.6394*z, h=.4279*x-.4752*y+.7689*z
    // Stored as 16 bit integers, so three of them fit in one exact number.
    const key = ((position[3*i]+1)*65536*32767+(position[3*i+1]+1)*32767)*65536+(position[3*i+2]+1)*32767
    if (!first.has(key)) first.set(key,i)
    twin[i] = first.get(key)
    let share = ease(h,-.03,0)*(u<0 ? ease(-u,.018,.032)*(1-ease(h,.072,.086)) : ease(u,.018,.032)*(1-ease(h,.045,.062)))
    const digit = thumb[ids[4*i]]
    if (digit) {
      // Above the middle of the last joint lies the nail.
      const nail = digit.nth<3 ? 0 : ease(-.5065*(x+.51543-digit.tip.x)+.5785*(y+.15066-digit.tip.y)+.6394*(z+.22695-digit.tip.z),-.001,.004)
      share = Math.max(share,.6*ease(u,.02,.034)*(1-.85*nail))
    }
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
// Between the thumb and the first finger the mesh hands over from one bone to
// the next within a few millimetres. A closing grip folded that web through
// itself, which left a dark nick. Spread the change over the whole web, and do the
// same in the palm where the ring finger and the little one curl in.
function softenWeb({position,joints:ids,weights,index}: typeof streams) {
  const ease = T.MathUtils.smoothstep, hand = joints.map(([name]) => name.includes('Hand'))
  const first = new Map<string,number>(), twin = new Map<number,number>()
  const near = new Map<number,Set<number>>(), pull = new Map<number,number>()
  const mix = new Map<number,Float32Array>()
  for (let i=0;i<ids.length/4;i++) {
    if (!hand[ids[4*i]]) continue
    const p = position.subarray(3*i,3*i+3), key = p.join()
    if (!first.has(key)) first.set(key,i)
    const own = first.get(key)
    twin.set(i,own)
    if (own!==i) continue
    const x=Math.abs(p[0])-.51543, y=p[1]-.15066, z=p[2]-.22695
    const u=-.5065*x+.5785*y+.6394*z, h=.4279*x-.4752*y+.7689*z
    // The pad below the first finger stays with the palm: it bears on the rope.
    const pad=(1-ease(u,.022,.034))*ease(h,.088,.098)
    const share=ease(u,.002,.014)*(1-ease(u,.058,.07))*ease(h,.032,.050)*(1-ease(h,.094,.109))*(1-pad)
      + ease(-u,.014,.021)*(1-ease(-u,.032,.040))*ease(h,.080,.089)*(1-ease(h,.100,.110))*ease(-(.749*x+.663*y-.007*z),.010,.017)
    if (share) pull.set(i,.5*share)
    const part = new Float32Array(sizes)
    for (let k=4*i;k<4*i+4;k++) part[ids[k]]+=weights[k]/255
    mix.set(i,part)
    near.set(i,new Set())
  }
  for (let i=0;i<index.length;i+=3) for (let k=0;k<3;k++) {
    const a=twin.get(index[i+k]), b=twin.get(index[i+(k+1)%3])
    if (a===undefined || b===undefined) continue
    near.get(a).add(b)
    near.get(b).add(a)
  }
  for (let pass=0;pass<18;pass++) for (const [i,share] of pull) {
    const own=mix.get(i), around=near.get(i)
    for (let j=0;j<sizes;j++) {
      let mean=0
      for (const n of around) mean+=mix.get(n)[j]
      own[j]+=share*(mean/around.size-own[j])
    }
  }
  for (const [i,own] of twin) if (pull.has(own)) {
    const top=[...mix.get(own)].map((v,j)=>[v,j]).sort((a,b)=>b[0]-a[0]).slice(0,4)
    const sum=top.reduce((n,[v])=>n+v,0)
    top.forEach(([v,j],k)=>{ ids[4*i+k]=j; weights[4*i+k]=Math.round(255*v/sum) })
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
// Round long edges once in bind space with a new point halfway, wherever the skin
// curves away from them by more than `most.from` metres. Sharing the point across
// neighbouring triangles keeps the skin closed.
type OfEdge<R> = (a: number, b: number, normals: T.BufferAttribute) => R
type Rounding = { from: number, reach: OfEdge<number>, of: OfEdge<boolean> }
function roundEdges(body: typeof streams, most: Rounding) {
  const { position, joints: ids, weights, index } = body
  const source = new T.BufferGeometry()
  source.setAttribute('position', new T.BufferAttribute(position,3))
  source.setIndex(new T.BufferAttribute(index,1))
  source.computeVertexNormals()
  const normals = source.attributes.normal
  const extra: number[] = [], copy: [number, number][] = [], triangles: number[] = []
  const midpoints = new Map<number,number>()
  const p = V(), q = V(), n = V(), m = V(), offset = V()
  function midpoint(a: number,b: number) {
    if (!most.of(a,b,normals as T.BufferAttribute)) return 0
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
    if (offset.lengthSq() < most.from**2 || offset.dot(n) <= 0 || offset.dot(m) <= 0) return 0
    p.addScaledVector(q,.5).add(offset.clampLength(0,most.reach(a,b,normals as T.BufferAttribute)))
    const id = position.length/3+copy.length
    extra.push(p.x,p.y,p.z)
    copy.push([a,b])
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
    copy.forEach(([i],k)=>extended.set(values.subarray(4*i,4*i+4),values.length+4*k))
    body[field] = extended as never
  }
  // Between two bones the new point goes with both, as its neighbours do.
  copy.forEach(([a,b],k) => {
    const share = new Map<number,number>(), at = position.length/3*4+4*k
    for (const i of [a,b]) for (let j=4*i;j<4*i+4;j++) if (weights[j]) share.set(ids[j],(share.get(ids[j])??0)+weights[j])
    const top = [...share].sort((u,v)=>v[1]-u[1]).slice(0,4), sum = top.reduce((n,[,w])=>n+w,0)
    for (let j=0;j<4;j++) {
      body.joints[at+j] = top[j]?.[0] ?? 0
      body.weights[at+j] = Math.round(255*(top[j]?.[1] ?? 0)/sum)
      body.detail[at+j] = (body.detail[4*a+j]+body.detail[4*b+j])/2
    }
  })
  source.dispose()
}
// The pads grip things, so their skin stays close to what it was. Both ends follow the
// same phalanx there, all but rigidly.
function roundPads(body: typeof streams) {
  const { joints: ids, weights } = body, tip = joints.map(([name]) => /Hand.*3$/.test(name))
  roundEdges(body, { from: .00036, reach: () => .00053,
    of: (a,b) => tip[ids[4*a]] && ids[4*a]===ids[4*b] && weights[4*a]>=200 && weights[4*b]>=200 })
}
// Many pairs of triangles in the source hands meet along the wrong diagonal: it cuts
// across the round of a finger or the thumb, where the other one runs along it. Turn
// those. It takes no point and no triangle, so Low gets it as well.
function turnDiagonals(body: typeof streams) {
  const { position, joints: ids, detail, index } = body, hand = joints.map(([name]) => name.includes('Hand'))
  const own = (i: number) => hand[ids[4*i]] && detail[4*i+1]>127
  const source = new T.BufferGeometry()
  source.setAttribute('position', new T.BufferAttribute(position,3))
  source.setIndex(new T.BufferAttribute(index,1))
  source.computeVertexNormals()
  const normals = source.attributes.normal as T.BufferAttribute
  const q = V(), n = V(), m = V(), at = (i: number) => V().fromArray(position,3*i)
  // How far the skin stands off the middle of a line between two points.
  const off = (a: number, b: number) => {
    q.copy(at(b)).sub(at(a))
    return n.fromBufferAttribute(normals,a).multiplyScalar(-q.dot(n)).addScaledVector(m.fromBufferAttribute(normals,b),q.dot(m)).length()*.125
  }
  const face = (a: number, b: number, c: number) => at(b).sub(at(a)).cross(at(c).sub(at(a)))
  const key = (a: number, b: number) => a*65536+b, half = new Map<number,number>()
  for (let i=0;i<index.length;i++) if (own(index[i])) half.set(key(index[i],index[i%3===2 ? i-2 : i+1]),i)
  for (let pass=0;pass<3;pass++) for (const i of [...half.values()]) {
    // Triangles a b c and b a d, with the edge a b between them.
    const f = i-i%3, a = index[i], b = index[f+(i+1)%3], c = index[f+(i+2)%3], j = half.get(key(b,a))
    if (a>b || j===undefined || half.get(key(a,b))!==i) continue
    const g = j-j%3, d = index[g+(j+2)%3]
    if (![b,c,d].every(own) || half.has(key(c,d)) || half.has(key(d,c))) continue
    const now = off(a,b), then = off(c,d)
    if (now < .00025 || then > .6*now) continue
    const one = face(a,d,c), two = face(d,b,c), was = face(a,b,c).normalize().add(face(b,a,d).normalize()).normalize()
    const long = Math.max(at(c).distanceToSquared(at(d)),at(a).distanceToSquared(at(b)))
    if (one.dot(was) < .8*one.length() || two.dot(was) < .8*two.length() || Math.min(one.length(),two.length()) < .18*long) continue
    for (const [x,y] of [[a,b],[b,c],[c,a],[b,a],[a,d],[d,b]]) half.delete(key(x,y))
    index.set([a,d,c],f)
    index.set([d,b,c],g)
    for (const t of [f,g]) for (let k=0;k<3;k++) half.set(key(index[t+k],index[t+(k+1)%3]),t+k)
  }
  source.dispose()
}
// How far a point of a hand faces away from what the hand holds. The back of the thumb
// faces across the palm.
const onThumb = joints.map(([name]) => name.includes('Thumb')), onHand = joints.map(([name]) => name.includes('Hand'))
function outward({position,joints:ids,detail}: typeof streams, i: number, normals: T.BufferAttribute) {
  if (!onHand[ids[4*i]] || detail[4*i+1]<=127) return -Infinity
  const [x,y,z] = onThumb[ids[4*i]] ? [-.5065,.5785,.6394] : [.749,.663,-.007]
  return normals.getX(i)*Math.sign(position[3*i])*x+normals.getY(i)*y+normals.getZ(i)*z
}
// The thumb lies across the tag with its palm side to the lens, and was the coarsest skin
// of the hand. Round it on every side. What presses on the tag and the rope moves out no
// farther than the other pads.
function roundThumb(body: typeof streams, from: number, more: OfEdge<boolean> = () => false) {
  const { joints: ids, detail } = body, own = (i: number) => onThumb[ids[4*i]] && detail[4*i+1]>127
  roundEdges(body, { from, of: (a,b,normals) => own(a) && own(b) || more(a,b,normals),
    reach: (a,b,normals) => Math.min(outward(body,a,normals),outward(body,b,normals)) > -.2 ? .0010 : .00053 })
}
// From a hand's breadth the outline of the knuckles, the thumb and the edge of the palm
// was a row of straight lines. Under the fingers and in the palm, where the rope and the
// bar lie, the skin stays as it is. Low has no such lens, and keeps the coarse triangles.
function roundHand(body: typeof streams) {
  body.coarse = body.index
  roundThumb(body, .00040, (a,b,normals) => outward(body,a,normals) > -.2 && outward(body,b,normals) > -.2)
}
// Find every point of the bare hands on its digit, for the folds, cords and
// knuckles above. The head's light tables are free there. On the way give the
// fingers their joints: they were as even as sausages in the source mesh.
function mapHands({position,joints:ids,detail,horizonA,horizonB}: typeof streams) {
  const ease = T.MathUtils.smoothstep, bell = (x: number, w: number) => Math.exp(-((x/w)**2))
  const wrist = V(.51543,.15066,.22695), thumbward = V(-.5065,.5785,.6394), ahead = V(.428,-.475,.769), up = V(.749,.663,-.007)
  const digits = joints.map(([name, coords]) => {
    const phalanx = /^(Left|Right)Hand(Thumb|Index|Middle|Ring|Pinky)([123])$/.exec(name)
    if (!phalanx) return null
    const [x,y,z,u,v,w] = coords.map((n: number) => n*.00001)
    const axis = V(Math.abs(u)-Math.abs(x),v-y,w-z), length = axis.length(), thumb = phalanx[2]==='Thumb'
    axis.normalize()
    const back = (thumb ? thumbward : up).clone().addScaledVector(axis,-axis.dot(thumb ? thumbward : up)).normalize()
    const tip = fingerPads.findIndex(t => t.name===phalanx[1]+'Hand'+phalanx[2]+'3')
    return { start: V(Math.abs(x),y,z), axis, length, back, across: V().crossVectors(axis,back), nth: +phalanx[3]-1, thumb,
      previous: thumb ? 0 : tip, next: phalanx[2]==='Pinky' ? 0 : tip+2,
      root: joints.findIndex(([n]) => n===phalanx[1]+'Hand'+phalanx[2]+'1') }
  })
  const p = V(), radial = V()
  const byte = (v: number) => Math.round(255*T.MathUtils.clamp(v,0,1))
  for (let i=0;i<ids.length/4;i++) {
    const own = joints[ids[4*i]][0], k = 3*i, side = Math.sign(position[k])
    p.set(Math.abs(position[k]),position[k+1],position[k+2])
    if (!/Hand|ForeArm/.test(own) || !detail[4*i+1] || p.y>.19) continue
    let digit = digits[ids[4*i]], s: number, knuckle = 0, joint = 0
    const from = V().subVectors(p,wrist), h = from.dot(ahead), u = from.dot(thumbward)
    if (digit) {
      const t = radial.subVectors(p,digit.start).dot(digit.axis)
      radial.addScaledVector(digit.axis,-t)
      s = digit.nth+t/digit.length
      // The ball of the thumb is part of the palm up to its knuckle.
      if (digit.thumb && !digit.nth) s = -.5+1.45*ease(s,.6,1)
    } else {
      // The back of the hand belongs to the finger whose knuckle lies ahead.
      const rays = digits.filter(d => d && d.nth===0 && !d.thumb && joints[d.root][0].startsWith(own.slice(0,4)))
      const lean = (d: typeof digit) => Math.abs((u+.002)/(h+.03)-(radial.subVectors(d.start,wrist).dot(thumbward)+.002)/(radial.dot(ahead)+.03))
      digit = rays.reduce((a,b) => lean(b)<lean(a) ? b : a)
      s = radial.subVectors(p,digit.start).dot(digit.axis)/digit.length
      radial.copy(from).addScaledVector(ahead,-h)
    }
    const dorsal = .5+.5*radial.dot(digits[ids[4*i]] ? digit.back : up)/Math.max(1e-6,radial.length())
    const across = radial.dot(digit.across)/.009
    if (!digit.thumb) {
      const rise = p.clone().sub(digit.start), off = Math.hypot(rise.dot(ahead),rise.dot(thumbward))
      knuckle = s<.4 ? ease(rise.dot(up),.002,.008)*bell(off,.0095) : 0
      // Hollows between the knuckles.
      const hollow = s<.4 ? ease(rise.dot(up),.0,.006)*bell(rise.dot(ahead)+.002,.011)*ease(Math.abs(rise.dot(thumbward)),.006,.011) : 0
      p.addScaledVector(up,.0009*knuckle-.0011*hollow)
    }
    if (s>.3 && digits[ids[4*i]]) {
      const top = ease(dorsal,.12,.5)
      joint = ease(dorsal,.55,.9)*(bell(s-1,.16)+.6*bell(s-2,.12))
      const slim = .085*bell(s-.6,.2)+.075*bell(s-1.5,.24)-.03*bell(s-1,.13), fold = .05*(bell(s-1,.09)+bell(s-2,.1))
      p.addScaledVector(radial,-(fold+(slim-fold)*top)*(digit.thumb ? .6 : 1))
    }
    position[k] = side*p.x
    position[k+1] = p.y
    position[k+2] = p.z
    horizonA.set([byte((s+.5)/3.6), byte(.5+.5*across), byte(dorsal), byte(knuckle)],4*i)
    // Pad numbers are one-based so zero can mean no neighbour.
    horizonB.set([digit.root,byte(joint),digit.previous,digit.next],4*i)
  }
}
function geometry(low = false) {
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
    softenWeb(streams)
    turnDiagonals(streams)
    roundPads(streams)
    roundThumb(streams, .00066)
    roundHand(streams)
    mapHands(streams)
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
    if (name === 'chart' || name === 'coarse') continue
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
  if (low) g.setIndex(new T.BufferAttribute(streams.coarse, 1))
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
      pads: { value: fingerPads.map(() => new T.Vector4()) },
      maskGrip: { value: new T.Vector4(0,0,0,0) },
      gripNormal: { value: V() },
      reach: { value: new T.Vector2() },
      torsoQ: { value: this.bones.Spine2.q },
      headQ: { value: this.bones.Head.q },
      waterY: { value: 0 },
      runoff: { value: -1 },
      tubeFrame: { value: new T.Matrix4() },
      tubeShape: { value: V() },
      inhale: { value: 0 },
      foamOffset: { value: 0 },
      cheek: { value: 0 },
      relief: { value: 0 },
      expression: { value: new T.Vector4() },
      // In the unposed portrait the eyes meet just beyond the hands.
      focus: { value: new T.Vector3(0, 0, globe.x / .44) },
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
    this.mesh = mesh(parent, geometry(sea.u?.closeUp?.value === 0), material)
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
    for (let i = 0; i < fingerPads.length; i++) {
      const { name, radius } = fingerPads[i], bone = this.bones[name]
      pivot.lerpVectors(bone.pos, bone.to, .71)
      this.uniforms.pads.value[i].set(pivot.x, pivot.y, pivot.z, radius)
    }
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
