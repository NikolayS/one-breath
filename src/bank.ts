// The edge of the four open jungle basins. A limestone lip with an undercut
// at the waterline, trees that lean out over it and three depths of forest.
// The atlas only supplies what lies beyond. Everything here is in metres,
// stays clear of the swimmer and reflects in the water.
import * as T from 'three'
import { V, common, limestone, mesh, randGen, valueNoise } from './ocean.ts'
import { mix, smooth } from './engine.ts'
import { bankRadius, logAt } from './drift.ts'
import { domeOptics } from './wave-optics.ts'
import { clearingBeams, clearingGap, clearingLight } from './clearing.ts'

const { PI, cos, sin, max, min, abs, floor, hypot } = Math
const tau = 2 * PI
// What a vertex belongs to. Leaves are cut out of their cards in the shader.
const stone = 0, wood = 1, cord = 2, twig = 3, fan = 4, fern = 5, broad = 6, litter = 7, vine = 8, spark = 9, timber = 10, wing = 11

interface Plan {
  rise: number // Height of the lip above the water, away from the low places.
  relief: number
  low: [bearing: number, width: number, height: number][]
  figs: number[] // Bearings of the trees that reach over the water.
  steps?: number
}
// Heights and planting are composed for the game. Only the 30 m opening at
// Angelita comes from the site description. Bearing 0 faces Steve.
const plans: Record<number, Plan> = {
  2: { rise: 1.55, relief: .62, low: [[.09, .40, .36], [-1.57, .25, .66]],
    figs: [-.37, .84, 1.42, 2.2, 2.86, 3.52, 4.2, 5.3], steps: -1.57 },
  35: { rise: 2.15, relief: .55, low: [[2.35, .42, .7]], figs: [.45, 1.55, 3.05, 4.2, 5.35] },
  36: { rise: .56, relief: .2, low: [[3.14, .8, .36]], figs: [.7, 1.75, 4.3, 5.4] },
  37: { rise: 1.7, relief: .5, low: [[.2, .4, .55]], figs: [.95, 2.1, 3.4, 4.7, 5.75] },
}

const vert = `
uniform float t,dusk,shoreRadius;
attribute vec4 species;
varying vec3 P,N;
varying vec2 leaf;
varying vec4 kind;
varying vec2 lit;
${valueNoise}${clearingGap}${clearingBeams}
void main(){
  P=position;
  N=normal;
  leaf=uv;
  kind=vec4(species.x,species.yzw/255.);
  float sway=kind.w;
  if(kind.x>6.5&&kind.x<7.5){
    // Fallen leaves turn slowly on the surface. Those on land lie still.
    float bob=t*.71+kind.y*23., afloat=1.-sway;
    P.xz+=vec2(.084*sin(bob*.4),.045*cos(.31*bob))*afloat;
    P.y+=.004*sin(2.*bob)*afloat;
  }else if(sway>0.&&kind.x>.5){
    // A gust crosses the clearing. Tips move, forks hardly do.
    float gust=.62+.38*sin(t*.37+P.x*.13+P.z*.08);
    float w=sin(P.x*.74+P.z*.97+P.y*.5+t*1.14)+.37*sin(2.61*t+P.z*4.+P.y*2.6);
    P.xz+=vec2(.052,.036)*w*gust*sway;
    P.y+=.016*sway*sin(1.7*t+P.x*3.1);
  }
  if(kind.x>8.5&&kind.x<9.5){
    // A firefly wanders and glows for part of each few seconds.
    float own=kind.y*41.;
    float beat=fract(t*(.13+.09*kind.z)+kind.y*7.);
    float glow=smoothstep(.0,.09,beat)*(1.-smoothstep(.2,.42,beat))*smoothstep(.3,.6,dusk);
    P+=vec3(sin(t*.41+own),.5*sin(t*.67+own*2.),cos(t*.33+own*1.7))*.34;
    vec3 across=normalize(cross(vec3(0.,1.,0.),cameraPosition-P));
    vec3 up=cross(normalize(cameraPosition-P),across);
    P+=(across*uv.x+up*uv.y)*(.055+.0040*distance(cameraPosition,P))*glow;
    kind.w=glow;
  }else if(kind.x>10.5){
    // Butterflies. One is at rest and fans its wings, the others wander over
    // the bank until the light goes.
    float phase=kind.z*6.283, size=.047, open;
    vec3 fwd=normal;
    if(kind.w>.5){
      float a=t*(.23+.11*kind.z)+phase;
      P+=vec3(1.1*sin(a)+.34*sin(2.7*a),.30*sin(1.9*a)+.06*sin(3.1*t+phase),.8*cos(.8*a)+.27*sin(3.1*a));
      fwd=normalize(vec3(1.1*cos(a)+.92*cos(2.7*a),.12*sin(3.1*t),-.64*sin(.8*a)+.84*cos(3.1*a)));
      open=.55+.85*sin(t*17.+phase);
      size*=1.15*(1.-smoothstep(.18,.42,dusk));
    }else open=mix(1.36,.22,smoothstep(-.35,.85,sin(t*.83+phase)));
    vec3 across=normalize(cross(vec3(0.,1.,0.),fwd));
    P+=(across*sign(uv.x)*cos(open)+vec3(0.,1.,0.)*sin(open))*abs(uv.x)*size+fwd*uv.y*size*.82;
    N=normalize(vec3(0.,1.,0.)*cos(open)-across*sign(uv.x)*sin(open));
    leaf=vec2(abs(uv.x),uv.y);
  }else if((kind.x>1.5&&kind.x<2.5)||(kind.x>7.5&&kind.x<8.5)){
    // Lianas are strips that turn toward the eye. Keep about a pixel of
    // width in the distance so that they thin out instead of breaking up.
    vec3 away=P-cameraPosition;
    float range=length(away);
    vec3 across=cross(normal,away/range);
    across/=max(.05,length(across));
    P+=across*sign(uv.x)*max(abs(uv.x),.00062*range);
    N=across;
    leaf.x=sign(uv.x);
  }
  // Haze on the way to the eye, and the patch of sun that a leaf hangs in.
  lit=vec2(sunbeams(vec3(cameraPosition.x,max(0.,cameraPosition.y),cameraPosition.z),P),sunGap(P));
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const frag = 'uniform float shoreRadius;\n' + common + limestone + domeOptics + clearingLight + `
varying vec3 P,N;
varying vec2 leaf;
varying vec4 kind;
varying vec2 lit;
// Pairs of leaflets along a stem. Returns how far a point lies inside one,
// with its position across and along that leaflet and a number of its own.
float leaflets(vec2 p,float pairs,float lean,float breadth,float seed,out vec3 at){
  float side=p.x<0.?-1.:1.;
  float x=abs(p.x);
  float s=p.y*pairs+.25*side-x*lean;
  float row=floor(s);
  float own=hash(vec2(row*3.7+side*11.+seed*57.,seed*131.+2.));
  float seat=clamp((row+.6)/pairs,0.,1.)*.80+.17;
  float len=(.34+2.64*seat*(1.-seat))*(.72+.34*own);
  float u=x/len;
  float swell=clamp(u*.95+.05,0.,1.);
  float w=breadth*sqrt(4.*swell*(1.-swell));
  float across=fract(s)-.5;
  at=vec3(across*2.,u,own);
  // Leaflets finer than a pixel merge into the outline of the whole leaf.
  float inside=row<0.?-1.:w-abs(across)+min(.16,.30*fwidth(p.y)*pairs)*step(u,1.);
  float stem=(.026*(1.3-p.y)-x)*pairs;
  if(stem>inside){at=vec3(0.,0.,.5);return stem;}
  return inside;
}
// A palm fan. The segments are joined near the hub and split toward the rim.
float palmFan(vec2 p,float seed,out vec3 at){
  float r=length(p),a=atan(p.x,p.y+.0001);
  float s=a*4.6+.5;
  float row=floor(s);
  float own=hash(vec2(row,seed*91.));
  float len=(.99-.055*a*a)*(.86+.14*own);
  float w=.5-.5*smoothstep(.34,1.,r/len);
  float across=fract(s)-.5;
  at=vec3(across*2.,r/len,own);
  if(abs(a)>2.7||r>len)return -1.;
  return w-abs(across)+.012;
}
// Four independent value noises for one tap. The texture holds a random value
// for each lattice point and its filter interpolates between them.
uniform sampler2D lattice;
vec4 grains(vec2 p){
  vec2 q=floor(p),f=p-q;
  return textureLod(lattice,(q+f*f*(3.-2.*f)+.5)/128.,0.);
}
// Pores and beds from the photographed stone. Its reef crusts stay out of
// the dry wall. Compare a second tap toward the light for relief.
vec3 dryStone(vec3 n,out float relief,out float lum,out float hollow,out float damp){
  const vec2 tile=vec2(941./1672.,1.);
  const vec3 luma=vec3(.30,.55,.15);
  float level=smoothstep(.52,.86,abs(n.y));
  vec2 face=leaf*tile*.36, top=P.xz*tile*.33+.27;
  lum=relief=0.;
  if(level<1.){
    float a=dot(texture2D(stone,face).rgb,luma);
    float b=dot(texture2D(stone,face+vec2(-.0011,.0030)).rgb,luma);
    lum+=a*(1.-level); relief+=(a-b)*(1.-level);
  }
  if(level>0.){
    float a=dot(texture2D(stone,top).rgb,luma);
    float b=dot(texture2D(stone,top+vec2(-.0026,-.0026)).rgb,luma);
    lum+=a*level; relief+=(a-b)*level;
  }
  vec4 wide=grains(leaf*vec2(.43,.72)+vec2(38.3,45.2)); // Warm stone where the sun falls.
  float broadPatch=wide.r;
  damp=wide.g;
  float bed=grains(vec2(leaf.x*.31+7.,P.y*6.3+1.7*broadPatch)).r;
  // Fresh breaks are cream, old faces grey. Lichen and algae cover the rest.
  vec3 fresh=vec3(.335,.268,.172), grey=vec3(.150,.146,.122), black=vec3(.024,.027,.021);
  vec3 c=mix(grey,fresh,smoothstep(.40,.74,broadPatch+.40*(lum-.42)+.13*(bed-.5)));
  c*=.74+.40*bed;
  hollow=0.;
  if(level<.99){
  // Solution pockets and the dark joints between the beds.
  vec4 mid=grains(leaf*vec2(.9,1.3)+11.), small=grains(leaf*vec2(3.7,4.6)), deep=grains(leaf*vec2(2.3,4.4)+.9*broadPatch);
  float old=.6*mid.r+.4*small.r;
  c=mix(c,vec3(.070,.088,.042),.55*smoothstep(.50,.72,old)*(1.-level));
  float pocket=deep.r*.62+grains(leaf*vec2(6.1,9.7)).r*.38;
  float wander=.55*mid.g+.22*small.g;
  float joint=abs(fract(P.y*1.9+2.1*broadPatch+wander)-.5);
  float broken=smoothstep(.42,.70,deep.g);
  hollow=max(smoothstep(.59,.80,pocket),.46*broken*(1.-smoothstep(.0,.13,joint)))*(1.-level);
  c*=1.-.62*hollow;
  // Dark films grow where rain runs down the face.
  float streak=grains(vec2(leaf.x*3.3+.6*broadPatch,leaf.y*.42)).b*.62+grains(vec2(leaf.x*9.1,leaf.y*1.1)).a*.38;
  c=mix(c,black,.84*kind.w*smoothstep(.47,.72,streak+.16*(broadPatch-.5)+.05*P.y)*(1.-level));
  }
  c*=.24+.85*lum+1.25*lum*lum;
  return c;
}
void main(){
  vec3 dpx=dFdx(P),dpy=dFdy(P);
  vec2 dux=dFdx(leaf),duy=dFdy(leaf);
  float type=floor(kind.x+.5);
  vec3 gap=cameraPosition-P;
  float dist=length(gap);
  vec3 v=gap/dist;
  vec3 n=normalize(N);
  // Keep the actual roots and rock lip in a nearby snorkeler's view.
  // The rest of the bank belongs in the air or the surface reflection.
  if(mirrorPass<.5 && domeLine(-v)<0.){
    if(P.y>.068 || dist>=7. || (type>1.5&&type<9.5) || type>10.5)discard;
    if(dot(n,v)<0.)n=-n;
    float fleck=caustic(P);
    vec3 coat;
    if(type<.5){
      vec3 rock=stoneAlbedo(P,n)*mix(vec3(.49,.89,.91),tint,.25);
      coat=rock*bankTint(P,1.)*(.79+fleck*1.48)*(.81+.25*n.y+.18*n.x);
    }else{
      float grain=noise(P.xz*39.+P.y*17.);
      float bark=noise(vec2(leaf.x*19.,leaf.y*5.)+grain);
      coat=mix(vec3(.082,.071,.052),vec3(.28,.26,.158),.19+.61*kind.y);
      coat*=(.49+.66*bark+.35*grain)*(.64+.24*n.y+1.15*fleck);
    }
    vec3 wet=fogMix(coat*(1.-.58*dusk),P);
    if(dist>3.15)wet=mix(wet,underwater(-v),smoothstep(3.15,7.,dist));
    gl_FragColor=vec4(wet,1.);
    return;
  }
  vec3 key=keyLight(P.y);
  if(type>8.5&&type<9.5){
    // A solid core. The glow around it thins out grain by grain.
    float r=length(leaf);
    float grain=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    if(r>1.||kind.w<=.01||(r>.30&&grain>.62*pow(1.-r,2.2)))discard;
    gl_FragColor=vec4(mix(vec3(.55,.66,.12),vec3(1.,1.,.62),smoothstep(.42,.10,r)),1.);
    return;
  }
  vec3 at=vec3(0.,.5,.5);
  bool foliage=(type>2.5&&type<8.5)||type>10.5;
  if(foliage){
    float inside;
    if(type<3.5)inside=leaflets(leaf,5.+floor(3.*fract(kind.y*17.)),1.15,.47,kind.y,at);
    else if(type<4.5)inside=palmFan(leaf,kind.y,at);
    else if(type<5.5)inside=leaflets(leaf,15.,2.3,.43,kind.y,at);
    else if(type<6.5){
      // A broad leaf with a drip tip, notched where it meets the stalk.
      float y=clamp(leaf.y,0.,1.);
      inside=.93*pow(max(0.,sin(3.1416*pow(y,.66))),.72)*(1.-.18*y)-abs(leaf.x);
      at=vec3(leaf.x,y,kind.y);
    }else if(type<7.5){
      float y=clamp(leaf.y,0.,1.);
      inside=.62*pow(max(0.,sin(3.1416*y)),.8)*(1.1-.4*y)-abs(leaf.x+.12*sin(y*5.+kind.y*9.));
      at=vec3(leaf.x,y,kind.y);
    }else if(type>10.5){
      // Two wings on each side, black at the edges.
      vec2 f=leaf-vec2(.50,.40), h=leaf-vec2(.34,-.32);
      f=vec2(.91*f.x+.42*f.y,-.42*f.x+.91*f.y)/vec2(.56,.30);
      inside=max(1.-length(f),1.-length(h/vec2(.40,.44)));
      at=vec3(leaf.y,leaf.x,inside);
    }else{
      // Young leaves on a hanging stem, some of them missing.
      float side=leaf.x<0.?-1.:1.;
      float s=leaf.y*8.5+.25*side-abs(leaf.x)*.55;
      float own=hash(vec2(floor(s)*3.1+side*7.,kind.y*77.));
      float u=abs(leaf.x)/(.45+.6*own);
      inside=own<.34?-1.:.40*pow(max(0.,sin(3.1416*clamp(u,0.,1.))),.7)-abs(fract(s)-.5);
      at=vec3(fract(s)*2.-1.,u,own);
      inside=max(inside,.13-abs(leaf.x));
    }
    if(inside<=0.)discard;
    // A flat leaf seen from its edge is a line that no plant would draw.
    if((type<3.5||(type>5.5&&type<6.5))&&abs(dot(normalize(cross(dpx,dpy)),v))<.075)discard;
    // Dissolve what brushes past the lens.
    if(dist<.40&&hash(floor(gl_FragCoord.xy*.5))>smoothstep(.14,.40,dist))discard;
  }else if(type>1.5&&type<2.5&&dist<.35&&hash(floor(gl_FragCoord.xy*.5))>smoothstep(.12,.35,dist))discard;

  float ao=kind.z;
  float direct=foliage?lit.y:sunGap(P);
  // Colours fade by moonlight, except within reach of the lamp.
  float torch=lamp(P), night=nightfallHere()*(1.-min(1.,torch*1.3));
  vec3 opening=normalize(vec3(-.55*P.x,12.5-P.y,-.55*P.z));
  float out1=length(P.xz)-shoreRadius;
  float sky=mix(1.,.36,smoothstep(-.5,7.,out1-.22*P.y));
  vec3 dome=domeLight(), under=leafLight();
  vec3 paint;
  if(!foliage){
    float relief=0.,lum=.5,shine=0.,hollow=0.;
    vec3 coat;
    if(type<.5){
      float damp;
      coat=dryStone(n,relief,lum,hollow,damp);
      float green=grains(P.xz*1.7+P.y).r*.6+grains(P.xz*7.+3.*P.y).g*.4;
      // Moss on what faces the sky, then leaf litter farther back.
      // On the gentle banks it comes in cushions, with soil in between.
      float up=smoothstep(.38,.84,n.y+.9*(green-.55)+.35*(lum-.45))*smoothstep(-.01,.09,P.y);
      if(up>0.){
      float cushion=smoothstep(.36,.60,.6*grains(P.xz*1.15+5.).b+.4*grains(P.xz*3.7).a);
      vec3 soil=mix(vec3(.030,.021,.012),vec3(.118,.082,.044),lum*lum*2.6);
      coat=mix(coat,soil,up*smoothstep(.70,.93,n.y)*.86);
      coat=mix(coat,mix(vec3(.020,.036,.007),vec3(.110,.165,.022),green*lum*2.),up*(1.-kind.y)*mix(.92,.92*cushion,smoothstep(.62,.9,n.y)));
      float mat1=grains(P.xz*13.).r*.6+grains(P.zx*31.).g*.4;
      coat=mix(coat,mix(vec3(.028,.019,.011),vec3(.155,.095,.045),mat1*mat1*1.5),kind.y*smoothstep(.2,.7,n.y+.3*lum));
      }
      float drip=P.y+.10*(green-.5)+.05*lum+kind.w*.34*(damp-.5);
      // Algae and seepage keep the rock dark above the waterline.
      coat*=mix(vec3(.26,.31,.24),vec3(1.),smoothstep(.05,.42,drip));
      shine=1.-smoothstep(.02,.24,drip);
      n=normalize(n+vec3(-.45,.75,-.25)*relief*1.25);
      ao*=1.-.55*hollow;
    }else if(type>9.5){
      // Weathered sawn boards.
      float grain=grains(vec2(leaf.x*26.,leaf.y*1.7)+kind.y*19.).r;
      float fine=grains(vec2(leaf.x*88.,leaf.y*4.1)+kind.y*7.).g;
      coat=mix(vec3(.105,.074,.047),vec3(.36,.285,.20),.25+.42*grain+.3*fine*kind.y)*(.72+.5*kind.y);
      coat*=mix(vec3(.38,.43,.36),vec3(1.),smoothstep(-.02,.26,P.y));
      relief=.16*(fine-.5);
      shine=1.-smoothstep(.0,.14,P.y);
    }else{
      if(type>1.5)n=normalize(N*leaf.x+v*sqrt(max(.04,1.-leaf.x*leaf.x)));
      float turn=type>1.5?leaf.x*.23:leaf.x;
      float grain=grains(vec2(turn*17.,leaf.y*2.7)+kind.y*31.).r;
      float ridge=grains(vec2(turn*41.,leaf.y*7.)+kind.y*13.+grain).g;
      // Grey bark, pale chaka and rust brown roots.
      coat=mix(vec3(.088,.064,.042),vec3(.33,.285,.215),kind.y);
      coat=mix(coat,vec3(.20,.092,.047),.62*smoothstep(.42,.5,kind.y)*(1.-smoothstep(.55,.64,kind.y)));
      coat*=.34+.62*grain+.72*ridge*ridge;
      if(type<1.5){
        // Fissures along the trunk and fine grain between them, as far as a
        // pixel can hold them. Lichen grows in small spots.
        vec2 bark=vec2(leaf.x*29.+.7*grain,leaf.y*3.4)+kind.y*17.;
        float fine=grains(bark*vec2(3.7,6.1)).b, hold=1.-smoothstep(.25,.9,length(fwidth(bark))*3.);
        float crack=smoothstep(.70,.96,1.-abs(2.*grains(bark).a-1.));
        coat*=(1.-.58*crack)*mix(1.,.62+.76*fine,hold);
        float lichen=.52*grains(vec2(leaf.x*5.,leaf.y*1.6)+kind.y*47.).r+.48*mix(.5,grains(bark*vec2(1.3,2.9)+5.).g,hold);
        coat=mix(coat,vec3(.235,.262,.198)*(.55+.8*fine),.58*smoothstep(.58,.70,lichen)*(1.-.7*crack));
        ridge=mix(ridge,.6*fine+.4*ridge-.3*crack,hold);
      }
      float damp=grains(P.xz*4.+P.y*1.3).b;
      coat=mix(coat,vec3(.062,.094,.018)*(.4+ridge),smoothstep(.45,.95,n.y*.55+damp*.85)*(1.-smoothstep(1.,3.4,P.y))*step(type,1.5));
      coat*=mix(vec3(.34,.37,.30),vec3(1.),smoothstep(-.02,.22,P.y));
      shine=1.-smoothstep(.0,.12,P.y);
      relief=.3*(ridge-.5);
    }
    if(dot(n,v)<0.&&type>.5&&type<1.5)n=-n;
    float lam=max(0.,dot(n,sunAt));
    float open=.5+.5*dot(n,opening);
    float reach;
    float ripple=waterBounce(P,n,reach);
    float cover=smoothstep(.12,.55,ao);
    vec3 light=key*lam*direct*cover*(1.+1.7*relief);
    light+=dome*open*open*ao*sky*1.1+under*(.62-.38*n.y)*ao+lastLight(P,n)*cover*(1.+1.7*relief);
    light+=(key*.30+dome*.16)*vec3(.55,.92,.70)*ripple*(1.+1.6*relief);
    light+=torch*vec3(.62,.56,.46)*(.25+.75*max(0.,dot(n,v)))*(1.+1.7*relief)*ao;
    paint=coat*light;
    float edge=pow(1.-max(0.,dot(n,v)),4.);
    vec3 half1=normalize(v+sunAt);
    float spark=shine>0.?smoothstep(.62,.86,grains(P.xz*41.+P.y*29.).r):0.;
    paint+=shine*(key*direct*cover*.16*spark*pow(max(0.,dot(n,half1)),46.)+dome*(.03+.09*edge)*ao)
      +(key*.30)*vec3(.6,.95,.75)*ripple*shine*.09;
  }else{
    // Each leaflet hangs at its own angle around the shape of the crown.
    float turn1=dux.x*duy.y-dux.y*duy.x;
    float way=turn1<0.?-1.:1.;
    vec3 U=normalize((dpx*duy.y-dpy*dux.y)*way+vec3(.00001));
    vec3 W=normalize((dpy*dux.x-dpx*duy.x)*way+vec3(.00001));
    n=normalize(n+U*(at.x*.42+(at.z-.5)*.5)+W*(fract(at.z*7.3)-.5)*.72);
    float lam=dot(n,sunAt);
    bool front=lam*dot(n,v)>0.;
    float rib=abs(at.x);
    float vein=abs(fract(at.y*(type>5.5&&type<6.5?8.:5.)-rib*.9+at.z)-.5)*2.;
    float age=fract(kind.y*5.7+at.z*.31);
    // Old leaves are dark and blue, new ones thin and yellow.
    vec3 pigment=mix(vec3(.027,.092,.013),vec3(.100,.172,.014),age*age);
    vec3 thin=mix(vec3(.120,.290,.012),vec3(.33,.43,.022),age);
    if(type>3.5&&type<4.5){pigment=mix(vec3(.036,.100,.022),vec3(.090,.150,.020),age);thin=vec3(.17,.31,.02);}
    if(type>6.5&&type<7.5){pigment=mix(vec3(.16,.125,.028),vec3(.30,.115,.028),kind.y);thin=pigment*.6;}
    if(type<3.5&&kind.y>.93){pigment=vec3(.17,.105,.03);thin=vec3(.38,.24,.05);}
    pigment*=.80+.24*vein+.34*(1.-smoothstep(.03,.16,rib));
    if(type>10.5){
      pigment=kind.y<.4?vec3(.86,.21,.010):kind.y<.7?vec3(.90,.62,.035):vec3(.030,.17,.72);
      thin=pigment*.8;
      pigment*=smoothstep(.10,.20,at.z)*(.7+.3*smoothstep(.0,.05,abs(sin(at.y*9.+at.x*4.))-.12));
    }
    float cover=smoothstep(.05,.8,ao);
    vec3 light=front?key*abs(lam)*direct*cover*1.08:vec3(0.);
    float open=.5+.5*dot(faceforward(n,-v,n),opening);
    light+=dome*open*ao*sky*.98+under*ao*(.72-.2*n.y)+lastLight(P,faceforward(n,-v,n))*cover;
    float reach;
    float ripple=waterBounce(P,-n*sign(n.y+.0001),reach);
    light+=(key*.24+dome*.12)*vec3(.6,.95,.7)*ripple*.8;
    light+=torch*vec3(.62,.56,.46)*(.4+.6*abs(dot(n,v)))*ao;
    paint=pigment*light;
    if(!front)paint+=thin*key*abs(lam)*direct*cover*.50*(.72+.4*vein);
    paint+=thin*(dome*.17+under*.30)*ao*ao*(.35+.65*sky);
    // Against the sun the outer leaves glow and the ones behind stay dark.
    // After sunset the western sky shines through them for a while.
    float glow=againstSun(v)*(1.-nightfallHere())*cover;
    if(glow>0.)paint+=mix(thin*key*.085,mix(thin,vec3(.24,.22,.16),.55)*vec3(.92,.45,.26),evening())
      *glow*smoothstep(.3,mix(2.2,3.8,evening()),P.y)*(.25+.75*vein)*smoothstep(.42,.66,grains(P.xz*.83+P.y*.6).r);
    // Waxy cuticle. A broad cool sheen of sky and a small hot glint.
    vec3 face=dot(n,v)<0.?-n:n;
    float edge=pow(1.-max(0.,dot(face,v)),4.);
    vec3 half1=normalize(v+sunAt);
    float gloss=type>3.5&&type<5.?.7:1.;
    paint+=dome*(.005+.040*edge)*ao*ao*sky*gloss
      +key*direct*cover*.12*gloss*pow(max(0.,dot(face,half1)),34.);
  }
  // Haze separates the ranks of trees. It glows where the sun enters.
  vec4 air=forestAir(dist);
  paint=mix(paint,vec3(dot(paint,vec3(.2,.6,.2)))*vec3(.46,.93,1.62),.86*night);
  paint=mix(paint,air.rgb,air.a)+key*vec3(.00016,.00023,.00013)*lit.x;
  paint=show(paint);
  // The upper half is still in air even when the centre of the lens
  // dips a few millimetres below the waterline.
  gl_FragColor=vec4(P.y>-.18 && mirrorPass<.5 ? paint : fogMix(paint,P),1.);
}`

// Smooth value noise on a lattice, for the shape of the rock.
function relief(seed: number) {
  const at = (x: number, y: number, z: number) => {
    let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1442695041) ^ seed
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296
  }
  return (x: number, y: number, z: number) => {
    const i = floor(x), j = floor(y), k = floor(z)
    const a = smooth(x - i), b = smooth(y - j), c = smooth(z - k)
    const row = (n: number, m: number) => mix(at(i, n, m), at(i + 1, n, m), a)
    return mix(mix(row(j, k), row(j + 1, k), b), mix(row(j, k + 1), row(j + 1, k + 1), b), c) * 2 - 1
  }
}

type Leaf = { hue?: number, ao?: number, sway?: number, fold?: number, droop?: number, steps?: number, out?: T.Vector3, roll?: number }

// One indexed mesh for the stone, the wood and every leaf.
export function forestBank({ scene, dive, sea, low }, stoneMap: T.IUniform = { value: null }) {
  const id: number = dive.site.id
  const rand = randGen(6234 + 981 * id), pick = randGen(3307 + 419 * id) // Leaves have their own dice.
  const rim = bankRadius(id)
  const plan = plans[id] ?? plans[2]
  const grain = relief(911 + id * 37)
  const position: number[] = [], normal: number[] = [], uv: number[] = [], species: number[] = [], indices: number[] = []
  const point = (a: number, r: number, y: number) => V(r * sin(a), y, r * cos(a))
  const between = (a: number, b: number) => a + (b - a) * rand()
  const byte = (x: number) => Math.round(255 * min(1, max(0, x)))
  const wrap = (a: number) => Math.atan2(sin(a), cos(a))
  function emit(p: T.Vector3, n: T.Vector3 | null, u: number, v: number, type: number, hue = .5, ao = 1, sway = 0) {
    position.push(p.x, p.y, p.z)
    normal.push(n ? n.x : 0, n ? n.y : 0, n ? n.z : 0)
    uv.push(u, v)
    species.push(type, byte(hue), byte(ao), byte(sway))
  }
  function quad(a: number, b: number) {
    indices.push(a, a + 1, b, b, a + 1, b + 1)
  }
  // Coves and points along the waterline, never inside the swimmer's reach.
  const cove = (a: number) => {
    const x = rim * sin(a), z = rim * cos(a)
    return rim + .17 + .26 * grain(x / 3.1, 4, z / 3.1) + .09 * grain(x / .9, 9, z / .9)
  }
  const height = (a: number) => {
    const x = rim * sin(a), z = rim * cos(a)
    let h = plan.rise + plan.relief * (1.05 * grain(x / 5.3, 21, z / 5.3) + .4 * grain(x / 1.7, 33, z / 1.7))
    for (const [bearing, width, level] of plan.low)
      h = mix(level + .1 * grain(x, 3, z), h, smooth((abs(wrap(a - bearing)) - width) / (3.3 / rim)))
    return max(.3, h)
  }
  // Bays of the profile, from the submerged foot to the forest floor.
  // [offset, height, height as a share of the lip, light] for a wall and a slope.
  const wall = [
    [1.55, -1.64, 0, .3], [.42, -.62, 0, .35], [.2, -.2, 0, .3], [.5, -.05, 0, .16], [.66, .08, 0, .07], [.56, .22, .06, .09],
    [.14, .27, .16, .28], [0, .3, .3, .66], [.05, .2, .47, .78], [.15, .14, .63, .84], [.07, .08, .79, .92], [.2, .03, .94, 1],
    [.5, .03, 1, .95], [1.15, .12, 1, .72], [2.4, .34, 1, .5], [5, .8, 1, .36], [11, 1.6, 1, .26], [25, 2.7, 1, .2],
  ]
  const slope = [
    [1.55, -1.64, 0, .3], [.5, -.62, 0, .35], [.16, -.2, 0, .4], [.05, -.03, 0, .5], [.09, .04, .02, .6], [.17, .07, .1, .66],
    [.3, .09, .22, .74], [.48, .08, .4, .82], [.66, .06, .56, .88], [.86, .05, .7, .92], [1.05, .04, .82, .95], [1.28, .03, .92, .92],
    [1.6, .03, 1, .85], [2.1, .1, 1, .7], [3, .32, 1, .5], [5.4, .8, 1, .36], [11, 1.6, 1, .26], [25, 2.7, 1, .2],
  ]
  // Where the pool has not cut into the wall, the rock stands in the water.
  const pier: Record<number, number[]> = {
    3: [.18, -.08, 0, .34], 4: [.15, .0, 0, .38], 5: [.11, .08, .01, .46], 6: [.06, .17, .04, .56],
  }
  // Arches along the foot of the wall, 0 on a pier and 1 in a hollow.
  const arch = (a: number) => {
    const x = rim * sin(a), z = rim * cos(a)
    return smooth(.56 + 1.1 * grain(x / 2.3, 51, z / 2.3) + .34 * grain(x / 1.2, 57, z / 1.2))
  }
  const rows = low ? [0, 1, 2, 3, 4, 5, 6, 7, 9, 11, 12, 13, 14, 16, 17] : wall.map((_, i) => i)
  function profile(a: number) {
    const h = height(a), r = cove(a), steep = smooth((h - .5) / .62), hollow = arch(a)
    const x = sin(a), z = cos(a)
    return rows.map((k) => {
      const [d0, y0, s0, l0] = slope[k], [d1, y1, s1, l1] = pier[k] ? pier[k].map((v, i) => mix(v, wall[k][i], hollow)) : wall[k]
      let d = mix(d0, d1, steep), y = mix(y0 + s0 * h, y1 + s1 * h, steep)
      const free = k > 3 && k < 13 ? 1 : k < 15 && k > 1 ? .5 : 0
      // The lip follows the face above it, so no shelf catches the sun below.
      const q = r + d, level = k < 7 ? mix(y, mix(slope[7][1] + slope[7][2] * h, wall[7][1] + wall[7][2] * h, steep), steep) : y
      d += free * (.21 * grain(q * x * .95, level * 1.5, q * z * .95) + .1 * grain(q * x * 2.6, level * 3.4 + 7, q * z * 2.6)) * mix(.5, 1, steep)
      if (k > 12) y += .13 * grain(q * x * .8, 5, q * z * .8) + (k > 14 ? .34 * grain(q * x * .24, 8, q * z * .24) : 0)
      // Nothing solid inside the pool below head height.
      return { r: max(rim - .06, r + d), y, light: mix(l0, l1, steep) }
    })
  }
  // The rock is drawn from the same columns that roots and ferns rest on.
  const segments = Math.round(rim * (low ? 15 : 29))
  const columns = Array.from({ length: segments }, (_, i) => profile(i * tau / segments))
  const section = (a: number) => columns[((Math.round(a * segments / tau) % segments) + segments) % segments]
  // The front of the rock at a height, or the lip that a root hangs from.
  function front(a: number, y: number) {
    const s = section(a)
    let r = Infinity
    for (let k = 3; k < s.length - 2; k++) {
      const p = s[k], q = s[k + 1]
      if (q.y < y && p.y < y) continue
      if (p.y >= y) r = min(r, p.r)
      else r = min(r, mix(p.r, q.r, (y - p.y) / max(.001, q.y - p.y)))
      if (p.y > y + 1.2) break
    }
    return Number.isFinite(r) ? r : s[s.length - 4].r
  }

  // The face itself at a height, back into the undercut.
  function skin(a: number, y: number) {
    const at = a * segments / tau, i = floor(at)
    const one = (n: number) => {
      const s = columns[((n % segments) + segments) % segments]
      let r = Infinity
      for (let k = 3; k < s.length - 3; k++) {
        const p = s[k], q = s[k + 1]
        if ((p.y - y) * (q.y - y) <= 0) r = min(r, mix(p.r, q.r, (y - p.y) / ((q.y - p.y) || 1)))
      }
      return Number.isFinite(r) ? r : cove(a) + .4
    }
    return mix(one(i), one(i + 1), at - i)
  }
  // The part of the face between two heights that stands out farthest.
  const brow = (a: number, y0: number, y1: number) => {
    let r = Infinity
    for (let i = 0; i < 6; i++) r = min(r, skin(a, max(.08, mix(y0, y1, i / 5))))
    return r
  }
  // The forest floor at a distance behind the waterline.
  function ground(a: number, r: number) {
    const s = section(a)
    for (let k = s.length - 2; k > 4; k--) if (s[k].r <= r)
      return mix(s[k].y, s[k + 1].y, min(1, (r - s[k].r) / max(.001, s[k + 1].r - s[k].r)))
    return s[5].y
  }
  // It rises behind the lip and has humps. What grows there stays on top.
  function clear(p: T.Vector3, above: number) {
    const a = Math.atan2(p.x, p.z), r = hypot(p.x, p.z), step = tau / segments
    p.y = max(p.y, above + max(ground(a, r), ground(a - step, r), ground(a + step, r)))
    return p
  }

  // Leaves on the water. A few reach the middle and pass the swimmer.
  function leaf(p: T.Vector3, span: number, ashore = 0) {
    const b = rand() * tau, hue = rand(), base = position.length / 3
    const n = V(0, 1, 0), along = point(b, span, .006 + ashore * between(-.2, .5) * span), side = point(b + PI / 2, span * .5, 0)
    for (const v of [0, 1]) for (const u of [-1, 1])
      emit(p.clone().addScaledVector(along, v).addScaledVector(side, u), n, u, v, litter, hue, ashore ? .8 : 1, ashore)
    quad(base, base + 2)
  }
  for (let i = 0, count = low ? 250 : 460; i < count; i++) {
    const edge = i % 5 < 3
    const r = edge ? rim - .12 - 2.6 * rand() ** 2.2 : rim * Math.sqrt(between(.02, .86))
    leaf(point((i + rand()) * tau / count, r, .008), between(.045, edge ? .13 : .1))
  }

  // The rock. Texture coordinates run along the profile, so the pores keep
  // their size on overhangs and ledges.
  const first = position.length / 3, before = indices.length
  for (let i = 0; i <= segments; i++) {
    const a = (i % segments) * tau / segments, s = columns[i % segments]
    let run = 0
    s.forEach(({ r, y, light }, j) => {
      if (j) run += hypot(r - s[j - 1].r, y - s[j - 1].y)
      emit(point(a, r, y), null, i * tau / segments * rim, run - 1.4, stone, smooth((r - rim - 1.3) / 1.8), light, 1)
      if (i && j) quad(first + (i - 1) * s.length + j - 1, first + i * s.length + j - 1)
    })
  }

  const rock = indices.splice(before)
  // Blocks that have come off the lip, half sunk into the slope or the water.
  function boulder(c: T.Vector3, size: number, seed: number) {
    const rings = low ? 5 : 7, sides = low ? 7 : 11, base = position.length / 3
    const p = V(), n = V()
    const radius = (x: number, y: number, z: number) =>
      size * (1 + .34 * grain(x * 1.3 + seed, y * 1.3, z * 1.3) + .15 * grain(x * 3.1 + seed, y * 3.1, z * 3.1))
    for (let j = 0; j <= rings; j++) for (let i = 0; i <= sides; i++) {
      const v = j / rings * PI, u = (i % sides) / sides * tau + seed
      n.set(sin(v) * sin(u), cos(v), sin(v) * cos(u))
      const r = radius(n.x, n.y, n.z)
      p.set(n.x * r * 1.2, n.y * r * .66, n.z * r).add(c)
      n.x /= 1.2; n.y /= .66
      emit(p, n.normalize(), i / sides * tau * size, v * size + seed, stone, 0, mix(.35, 1, smooth((n.y + .5) / 1.1)))
      if (j && i) quad(base + j * (sides + 1) + i - 1, base + (j - 1) * (sides + 1) + i - 1)
    }
  }
  const debris: [number, number, number][] = []
  for (const [bearing, width] of plan.low) for (let i = 0, count = low ? 7 : 12; i < count; i++)
    debris.push([bearing + (i / (count - 1) - .5) * 2 * (width + .13) + .03 * (rand() - .5), between(.15, 1.3), between(.14, .42)])
  for (const [a, back, size] of debris) {
    if (plan.steps !== undefined && abs(wrap(a - plan.steps)) < .07) continue
    const r = max(cove(a) + back, rim + size * 1.5)
    boulder(point(a, r, ground(a, r) - size * .3), size, rand() * 40)
  }
  // Leaf litter on the slopes and around the plants.
  for (let i = 0, count = low ? 150 : 620; i < count; i++) {
    const a = (i + rand()) * tau / count, r = cove(a) + between(.35, 3.4)
    leaf(point(a, r, ground(a, r) + .014), between(.05, .14), 1)
  }

  // Swept wood. `path` is followed with a parallel frame.
  function limb(path: T.Vector3[], r0: number, r1: number, hue: number, { ao = .85, sway = 0, flare = 0, sides = 0 } = {}) {
    sides ||= r0 < .022 ? 3 : r0 < .06 ? 4 : low || r0 < .11 ? 5 : 8
    let run = rand() * 9
    const axis = V(), across = V(.33, .21, .9), over = V(), n = V()
    path.forEach((p, i) => {
      const u = i / (path.length - 1)
      if (i) run += p.distanceTo(path[i - 1])
      axis.subVectors(path[min(i + 1, path.length - 1)], path[max(0, i - 1)]).normalize()
      across.addScaledVector(axis, -axis.dot(across)).normalize()
      over.crossVectors(axis, across)
      const r = mix(r0, r1, u) * (1 + flare * Math.exp(-u * 7))
      for (let k = 0; k <= sides; k++) {
        const a = k * tau / sides
        const rib = 1 + (r0 > .06 ? .12 * sin(3 * a + run) + flare * .16 * Math.exp(-u * 6) * cos(5 * a) : 0)
        n.copy(across).multiplyScalar(cos(a)).addScaledVector(over, sin(a))
        emit(p.clone().addScaledVector(n, r * rib), n, k / sides, run, wood, hue, ao, sway * u)
        if (i && k) {
          const m = position.length / 3 - 2
          quad(m - sides - 1, m)
        }
      }
    })
  }
  // A root or climber that hangs with a few kinks of its own.
  // It lies over each bulge of the rock and falls free below the last one.
  function dangle(a: number, from: number, to: number, width: number, hue: number, type: number, sway: number) {
    const parts = low ? 5 : 8, wave = rand() * tau, sweep = between(-.16, .16)
    let r = Infinity
    strand(Array.from({ length: parts + 1 }, (_, k) => {
      const f = k / parts, y = mix(from, to, f)
      const b = a + (sweep * f + (.035 * sin(7 * f + wave) + .02 * sin(17 * f + 2 * wave)) * min(1, f * 4)) / rim
      r = min(r, brow(b, y, mix(from, to, min(1, f + 1 / parts))) - .02)
      return point(b, k ? r - .02 * (1 + cos(9 * f + wave)) * f : r + .05, y)
    }), width, hue, { type, sway, ao: .7 })
  }
  const curve = (points: T.Vector3[], n: number) => new T.CatmullRomCurve3(points).getPoints(n)
  // A strip that faces the eye. Bare for roots, leafy for climbers.
  function strand(path: T.Vector3[], width: number, hue: number, { ao = .8, sway = .3, type = cord, taper = .4 } = {}) {
    let run = rand() * 30
    const axis = V()
    path.forEach((p, i) => {
      const u = i / (path.length - 1)
      if (i) run += p.distanceTo(path[i - 1])
      axis.subVectors(path[min(i + 1, path.length - 1)], path[max(0, i - 1)]).normalize()
      const w = width * (1 - taper * u)
      emit(p, axis, -w, run, type, hue, ao, sway * u)
      emit(p, axis, w, run, type, hue, ao, sway * u)
      if (i) quad(position.length / 3 - 4, position.length / 3 - 2)
    })
  }
  // A card for the shader to cut leaves from, folded along its midrib.
  const side = V(), face = V(), up = V(0, 1, 0)
  function blade(base: T.Vector3, dir: T.Vector3, length: number, width: number, type: number,
    { hue = rand(), ao = .8, sway = .6, fold = 0, droop = .25, steps = 1, out, roll = (rand() - .5) * 1.5 }: Leaf = {}) {
    side.crossVectors(dir, abs(dir.y) > .93 ? point(rand() * tau, 1, 0) : up).normalize()
    face.crossVectors(side, dir).normalize()
    const across = side.clone().multiplyScalar(cos(roll)).addScaledVector(face, sin(roll))
    const n = V().crossVectors(across, dir).normalize()
    if (n.y < 0) n.negate()
    const soft = out ? n.clone().lerp(out, .55).normalize() : n
    const lanes = fold ? 3 : 2
    for (let j = 0; j <= steps; j++) {
      const u = j / steps
      const mid = base.clone().addScaledVector(dir, length * u)
      mid.y -= droop * length * u * u
      for (let k = 0; k < lanes; k++) {
        const x = k * 2 / (lanes - 1) - 1
        const p = mid.clone().addScaledVector(across, x * width)
        if (fold) p.addScaledVector(n, -fold * width * abs(x))
        emit(p, soft, x, u, type, hue, ao, sway * (.25 + .75 * u))
        if (j && k) {
          const m = position.length / 3 - 2
          quad(m - lanes, m)
        }
      }
    }
  }
  // A twig with a pair of leaves halfway and three at the tip. Nothing green
  // hangs in the air alone.
  const span = (a: number, b: number) => a + (b - a) * pick()
  function spray(root: T.Vector3, node: T.Vector3, heading: T.Vector3, size: number,
    { ao = .9, hue = .5, sway = .7, out = heading, type = twig, stem = .007 } = {}) {
    const bend = V(mix(root.x, node.x, .40), mix(root.y, node.y, .62), mix(root.z, node.z, .40))
    // A twig moves as much as the leaves it carries.
    strand([root, bend, node], stem, .3, { ao: ao * .7, sway: sway * .25, taper: .5 })
    const across = V().crossVectors(heading, up)
    if (across.lengthSq() < .01) across.set(1, 0, 0)
    across.normalize()
    for (let k = 0; k < 5; k++) {
      const tip = k < 3, turn = tip ? (k - 1) * span(.6, 1.15) + span(-.15, .15) : (k * 2 - 7) * span(.9, 1.5)
      const dir = heading.clone().multiplyScalar(cos(turn)).addScaledVector(across, sin(turn))
      dir.y = tip ? dir.y + span(-.28, .2) : dir.y * .4 + span(-.1, .35)
      const length = size * span(.78, 1.2) * [.92, 1.1, .92, .84, .84][k] * (type === broad ? .74 : 1)
      blade(tip ? node : bend, dir.normalize(), length, length * (type === broad ? .40 : span(.28, .36)), type,
        { hue: (hue + .34 * pick()) % .92, ao: ao * (tip ? span(.8, 1) : span(.55, .8)), out, sway: tip ? sway : sway * .6, droop: span(.12, .4), roll: span(-.5, .5) })
    }
  }
  // Sprays over the surface of an ellipsoid. The ones underneath are dim.
  function crown(center: T.Vector3, rx: number, ry: number, count: number, size: number,
    { ao = .9, hue = rand(), floor: base = -.35, sway = .7, root = center, type = twig, stem = .007 } = {}) {
    const sprays = Math.round(count / 5)
    for (let i = 0; i < sprays; i++) {
      const y = mix(base, 1, (i + pick()) / sprays), a = i * 2.39996 + pick()
      const flat = Math.sqrt(max(0, 1 - y * y))
      const out = V(flat * sin(a), y, flat * cos(a)), inner = span(.3, .8)
      const node = clear(center.clone().add(V(out.x * rx * inner, out.y * ry * inner, out.z * rx * inner)), .07)
      const heading = out.clone().add(V(span(-.35, .35), span(-.25, .1), span(-.35, .35))).normalize()
      spray(root, node, heading, size, { hue, out, sway, type, stem,
        ao: ao * mix(.42, 1, smooth((y + .45) / 1.1)) * mix(.62, 1, inner) })
    }
  }
  const ferny = (p: T.Vector3, heading: number, count: number, size: number, ao: number, hang = 0) => {
    for (let i = 0; i < count; i++) {
      const a = heading + (i / max(1, count - 1) - .5) * between(2.5, 3.6)
      const dir = V(sin(a), between(.25, 1.1) - hang, cos(a)).normalize()
      const length = size * between(.7, 1.2)
      blade(p, dir, length, length * between(.13, .17), fern,
        { ao, steps: low ? 2 : 3, droop: between(.45, .85), hue: rand() * .8, roll: (rand() - .5) * .5, sway: .5 })
    }
  }
  // Chit palm. Fans on slender stalks, each folded and turned to the light.
  function palm(base: T.Vector3, heading: number, tall: number, size: number, count: number, ao: number) {
    if (tall > .5) limb(curve([base, base.clone().add(V(.06 * sin(heading), tall * .5, .06 * cos(heading))),
      base.clone().add(V(.2 * sin(heading), tall, .2 * cos(heading)))], low ? 3 : 5), .045, .036, .32, { ao: ao * .8 })
    const top = base.clone().add(V(.2 * sin(heading), tall, .2 * cos(heading)))
    for (let i = 0; i < count; i++) {
      const a = heading + (i / count - .5) * tau * .9 + (rand() - .5) * .4
      const rise = between(.1, 1.15)
      const dir = V(sin(a), rise, cos(a)).normalize()
      const reach = size * between(.75, 1.25)
      const hub = top.clone().addScaledVector(dir, reach)
      hub.y -= .1 * reach
      strand([top, top.clone().addScaledVector(dir, reach * .55), hub], .011, .3, { ao: ao * .8, sway: .3, taper: .3 })
      const spread = dir.clone()
      spread.y -= between(.5, 1.1)
      spread.normalize()
      const r = size * between(.52, .74), hue = rand()
      // The hub sits a little inside the card so the fan wraps around it.
      fanCard(hub, spread, r, hue, ao * between(.75, 1))
    }
  }
  function fanCard(hub: T.Vector3, dir: T.Vector3, r: number, hue: number, ao: number) {
    side.crossVectors(dir, up).normalize()
    const n = V().crossVectors(side, dir).normalize()
    if (n.y < 0) n.negate()
    const lines = low ? [-.5, .25, 1] : [-.5, 0, .5, 1]
    lines.forEach((v, j) => {
      for (let k = 0; k < 3; k++) {
        const x = k - 1
        const p = hub.clone().addScaledVector(dir, v * r).addScaledVector(side, x * r)
        p.addScaledVector(n, -.2 * r * abs(x))
        p.y -= .17 * r * v * abs(v)
        emit(p, n, x, v, fan, hue, ao, .35 + .35 * abs(v))
        if (j && k) {
          const m = position.length / 3 - 2
          quad(m - 3, m)
        }
      }
    })
  }

  // Trees with their roots over the lip and their limbs over the water.
  const figs = plan.figs.slice().sort((a, b) => a - b)
  figs.forEach((a0, index) => {
    const pale = id === 2 && index === 0
    const h = height(a0), scale = pale ? .86 : between(.82, 1.2)
    const inward = point(a0 + PI, 1, 0), aside = point(a0 + PI / 2, 1, 0)
    const lean = pale ? 1.5 : between(.75, 1.2), drift = pale ? .85 : between(-.5, .5)
    const hue = pale ? .93 : [.24, .52, .16, .34][index % 4]
    const base = point(a0, cove(a0) + (pale ? .5 : .82), h - .12)
    const at = (y: number, into: number, across: number) =>
      base.clone().addScaledVector(inward, into).addScaledVector(aside, across).add(V(0, y, 0))
    const girth = (pale ? .15 : between(.17, .26)) * scale
    const tall = (pale ? 2 : between(2.5, 3.3)) * scale + max(0, 1.2 - h) * .6
    const trunk = curve([base, at(tall * .32, lean * .1, drift * .15), at(tall * .68, lean * .55, drift * .5),
      at(tall, lean * 1.25, drift)], low ? 7 : 12)
    limb(trunk, girth, girth * .66, hue, { flare: 1.25, ao: .85 })
    const fork = trunk.at(-1)
    const reach = pale ? 2.1 : between(2.1, 3.3) * scale
    // [into the pool, across, up, thickness, leaves]
    const arms = [
      [reach, drift * .8, between(.5, .95), .6, 1], [reach * .42, 1.75, between(.9, 1.5), .46, 1],
      [reach * .5, -1.75, between(.7, 1.4), .46, 1], [-.5, .5, 3.5, .6, 1.2], [.35, -.9, 2.7, .44, 1.1],
    ].slice(0, pale ? 3 : 5)
    const green = rand()
    arms.forEach(([into, across, rise, thick, leafy], n) => {
      const to = (f: number, sag: number) => fork.clone().addScaledVector(inward, into * f).addScaledVector(aside, across * f)
        .add(V(0, rise * Math.pow(f, .7) - sag, 0))
      const jog = between(-.22, .22)
      const path = curve([fork, to(.3, jog * .4), to(.62, -jog * .5), to(1, n < 3 ? .24 : 0)], low ? 5 : 8)
      limb(path, girth * thick, .012, hue, { ao: .85, sway: .12 })
      // Side shoots carry the leaves in open, flattened sprays.
      const shoots = low ? 4 : 6
      for (let k = 0; k < shoots; k++) {
        const f = mix(.42, 1, k / (shoots - 1)), p = path[Math.round(f * (path.length - 1))]
        const bearing = a0 + PI + (k % 2 ? 1 : -1) * between(.5, 1.6)
        const twigEnd = p.clone().add(V(sin(bearing) * between(.3, .75), between(.02, .4), cos(bearing) * between(.3, .75)))
        if (k < shoots - 1) strand([p, p.clone().lerp(twigEnd, .5).add(V(0, .06, 0)), twigEnd], .012, hue, { sway: .3 })
        crown(k === shoots - 1 ? p : twigEnd, between(.42, .62) * leafy, between(.2, .32) * leafy,
          Math.round((low ? 10 : 15) * leafy * (pale ? .75 : 1)), low ? .42 : .34, { hue: green, ao: .95, floor: -.6 })
      }
      // Lianas. Some trail in the water, others stop above it.
      if (n > 2) return
      for (let k = 0; k < (low ? 3 : 5); k++) {
        const p = path[Math.round(between(.25, 1) * (path.length - 1))]
        const wet = rand() < .34, end = wet ? -.12 : between(.25, p.y * .62)
        const sweep = between(-.22, .22), twist = rand() * tau
        const drop: T.Vector3[] = []
        const parts = low ? 5 : 8
        for (let j = 0; j <= parts; j++) {
          const f = j / parts
          drop.push(V(p.x + sweep * sin(PI * f) + .05 * sin(5 * f + twist), mix(p.y, end, f), p.z + sweep * .6 * sin(PI * f) + .05 * cos(4 * f + twist)))
        }
        const leafyVine = k % 3 === 1
        strand(drop, leafyVine ? .075 : between(.008, .016), leafyVine ? rand() : .55, { type: leafyVine ? vine : cord, sway: wet ? .12 : .75, taper: .35 })
      }
    })
    // Roots grip the lip, hang across the undercut and enter the water.
    if (pale) return
    const roots = low ? 7 : 12
    for (let j = 0; j < roots; j++) {
      // Most drop straight down. The outer ones run along the ledge first.
      const lane = (j + .7 * rand()) / roots - .5, spread = 2 * lane * abs(lane) ** .35 * between(1.5, 2.6) / rim
      const run = between(.14, .5), wave = rand() * tau
      const path = [base.clone().add(V(0, .24, 0))]
      const parts = low ? 7 : 12
      let hold = Infinity
      for (let k = 0; k <= parts; k++) {
        const f = k / parts
        const b = a0 + spread * (smooth(f / run) * .8 + .2 * f) + (.1 * sin(5.3 * f + wave) + .05 * sin(13 * f + 2 * wave)) / rim
        const fall = smooth((f - run * .55) / (1 - run * .55)) * .55 + .45 * max(0, (f - run * .55) / (1 - run * .55))
        const y = mix(height(b) + .05, -.42, fall)
        // Look one joint ahead, so that no bulge cuts through between two.
        hold = min(hold, y > height(b) - .05 ? cove(b) + .36 : brow(b, y, y - .3))
        path.push(point(b, hold - .015 - .035 * ((j * 5) % 3) / 2, y))
      }
      limb(path, girth * between(.24, .44), .014, hue * .7 + .16, { ao: .72 })
    }
    for (let j = 0; j < (low ? 6 : 14); j++) {
      const b = a0 + between(-1.5, 1.5) / rim
      dangle(b, height(b) * between(.7, 1), rand() < .5 ? -.2 : .1, between(.007, .014), between(.1, .3), cord, .1)
    }
  })

  // Weathered steps down to the water, for a sense of scale and a way in.
  if (plan.steps !== undefined) {
    const a = plan.steps, away = point(a, 1, 0), across = point(a + PI / 2, 1, 0)
    const board = (r: number, off: number, y: number, long: number, wide: number, thick: number, hue: number, rise = 0) => {
      // Long axis across the stairs unless it rises along them.
      const l = rise ? away.clone().multiplyScalar(cos(rise)).add(V(0, sin(rise), 0)) : across.clone()
      const s = rise ? across.clone() : away.clone(), t1 = V().crossVectors(l, s).normalize()
      if (t1.y < 0) t1.negate()
      const c = away.clone().multiplyScalar(r).addScaledVector(across, off).add(V(0, y, 0))
      for (const [n, u, w, hn, hu, hw] of [[t1, l, s, thick, long, wide], [s, l, t1, wide, long, thick], [l, s, t1, long, wide, thick]] as [T.Vector3, T.Vector3, T.Vector3, number, number, number][])
        for (const sign of [-1, 1]) {
          const facing = n.clone().multiplyScalar(sign), base = position.length / 3
          for (const j of [-1, 1]) for (const k of [-1, 1])
            emit(c.clone().addScaledVector(facing, hn / 2).addScaledVector(u, j * hu / 2).addScaledVector(w, k * hw / 2),
              facing, k * hw / 2, j * hu / 2 + r, timber, hue, .9)
          quad(base, base + 2)
        }
    }
    const post = (r: number, off: number, y0: number, y1: number, hue: number) =>
      limb([point(a, r, y0).addScaledVector(across, off), point(a, r, y1).addScaledVector(across, off)], .045, .042, hue, { sides: low ? 5 : 7 })
    const stair = rim - .42, rise = .2, run = .33, treads = 8
    for (let i = 0; i < treads; i++) {
      const y = -.36 + i * rise, r = stair + i * run
      board(r, .02 * sin(i * 3), y, 1.52, .29, .05, between(.3, .95))
    }
    const pitch = Math.atan2(rise, run), middle = stair + run * 3.5, level = -.36 + rise * 3.5
    for (const off of [-.7, .7]) {
      board(middle, off, level - .14, 3.2, .06, .22, .3, pitch)
      board(middle + .16, off, level + .92, 3.1, .055, .07, .8, pitch)
      for (const i of [1, 4, 7]) post(stair + i * run, off, -.95 + i * rise, .62 + i * rise, .4)
    }
    // A landing and its uprights at the head of the stairs.
    for (let i = 0; i < 6; i++) board(stair + treads * run + i * .2, .015 * sin(i * 7), 1.1, 1.7, .18, .05, between(.3, .95))
  }

  // Ferns, moss and seedlings along the lip, denser where it is low.
  const tufts = low ? 110 : 240
  for (let i = 0; i < tufts; i++) {
    const a = (i + rand()) * tau / tufts
    if (plan.steps !== undefined && abs(wrap(a - plan.steps)) < .075) continue
    const h = height(a), onFace = rand() < .3 && h > .9
    const y = onFace ? h * between(.45, .85) : h
    const r = onFace ? front(a, y) - .01 : cove(a) + mix(between(.5, 1.7), .28, smooth((h - .5) / .6)) + .3 * rand()
    const p = point(a, r, onFace ? y : ground(a, r) - .01)
    const inside = a + PI
    if (i % 3 === 0) ferny(p, inside, low ? 4 : 7, onFace ? between(.2, .38) : between(.30, .54), .82, onFace ? .8 : .35)
    else if (i % 3 === 1) crown(p.clone().add(V(0, .1, 0)), between(.24, .46), between(.2, .36), low ? 10 : 20, low ? .30 : .24,
      { ao: .85, floor: -.2, root: p, type: i % 2 ? broad : twig, stem: .005 })
    else for (let j = 0, n = low ? 4 : 7; j < n; j++) {
      const b = inside + (rand() - .5) * 2.7, len = between(.1, onFace ? .17 : .24)
      const dir = V(sin(b), between(-.2, .7), cos(b)).normalize()
      const stalk = p.clone().addScaledVector(dir, len * .7)
      if (!onFace) clear(stalk, .03)
      strand([p, stalk], .007, .2, { sway: .2, ao: .6 })
      dir.y -= .8
      blade(stalk, dir.normalize(), len, len * .42, broad, { ao: .82, fold: .3, steps: 2, droop: .3, roll: (rand() - .5) * .6 })
    }
  }
  // Curtains of fine roots and climbers over the undercut.
  for (let i = 0, count = low ? 46 : 100; i < count; i++) {
    const a = (i + rand()) * tau / count, h = height(a)
    if (h < .85) continue
    const y = h * between(.86, 1.02)
    const leafyVine = i % 4 === 0, end = leafyVine ? between(.1, .5) * y : rand() < .4 ? -.15 : between(.02, .5)
    dangle(a, y, end, leafyVine ? .07 : between(.006, .013), leafyVine ? rand() : between(.1, .35), leafyVine ? vine : cord, .3)
  }
  // Fan palms stand in groups just behind the lip.
  const groves = low ? 13 : 21
  for (let i = 0; i < groves; i++) {
    const a = (i + .8 * rand()) * tau / groves
    if (plan.steps !== undefined && abs(wrap(a - plan.steps)) < .12) continue
    const r = cove(a) + between(.95, 2.3), h = ground(a, r) - .02
    palm(point(a, r, h), a + PI, i % 3 ? between(.1, .7) : between(1.2, 2.3), between(.55, .82), low ? 5 : 8, .85)
  }
  // Shrubs in three ranks close the gaps between the trunks. Each rank slides
  // behind the one in front as the swimmer moves.
  const shrubs = low ? 138 : 246
  for (let i = 0; i < shrubs; i++) {
    const a = (i + pick()) * tau / shrubs, rank = i % 3
    const r = cove(a) + [span(1.2, 2.2), span(2.5, 4), span(4, 6.8)][rank]
    if (plan.steps !== undefined && abs(wrap(a - plan.steps)) < .11 && r < rim + 3.6) continue
    const h = ground(a, r), size = [span(.45, .85), span(.7, 1.2), span(1, 1.7)][rank]
    crown(point(a, r, h + (rank ? .5 : .25) * size + .12), size, size * span(.75, 1.2), low ? 15 : 25, (low ? .58 : .46) * mix(.8, 1.15, size),
      { ao: [.8, .72, .62][rank], hue: pick(), root: point(a, r, h - .03), type: pick() < .68 ? twig : broad, stem: .009 })
  }
  // Sprouts on the forest floor.
  for (let i = 0, count = low ? 84 : 190; i < count; i++) {
    const a = (i + pick()) * tau / count, r = cove(a) + span(1.1, 5.4), b = pick() * tau
    if (plan.steps !== undefined && abs(wrap(a - plan.steps)) < .09) continue
    const root = point(a, r, ground(a, r) - .03), tall = span(.14, .42)
    const node = clear(root.clone().add(V(sin(b) * tall * .4, tall, cos(b) * tall * .4)), .1)
    spray(root, node, V(sin(b), span(.1, .8), cos(b)).normalize(), span(.26, .42) * (low ? 1.25 : 1), { ao: .72, hue: pick(), type: i % 3 ? broad : twig, stem: .005 })
  }
  // The second rank. Trunks of every girth, with their crowns out of reach.
  const trees = low ? 26 : 44
  for (let i = 0; i < trees; i++) {
    const a = (i + .92 * rand()) * tau / trees
    if (plan.steps !== undefined && abs(wrap(a - plan.steps)) < .1) continue
    const r = cove(a) + 1.9 + 5.2 * rand() ** 1.3, h = ground(a, r)
    const tall = between(6.4, 10.4), girth = .035 + .13 * rand() ** 2.2
    const base = point(a, r, h - .15), b = rand() * tau, lean = between(.1, 1.5)
    const bow = (f: number) => base.clone().add(V(sin(b) * lean * f * f + .16 * sin(3 * f + i), tall * f, cos(b) * lean * f * f + .16 * cos(4 * f + i)))
    const parts = low ? 5 : 8
    limb(Array.from({ length: parts + 1 }, (_, k) => bow(k / parts)), girth, girth * .4, [.2, .62, .5, .3, .86][i % 5], { flare: .7, ao: .6 })
    const green = rand()
    const heads = low ? 2 : 3
    for (let k = 0; k < heads; k++) {
      const f = mix(.62, 1, k / (heads - 1)), p = bow(f), turn = b + k * 2.4
      const wide = between(.95, 1.7)
      p.add(V(sin(turn) * wide * .6, .3, cos(turn) * wide * .6))
      crown(p, wide, wide * .62, low ? 20 : 30, low ? .94 : .80, { hue: green, ao: .85, floor: -.7, sway: 1, root: bow(f), stem: .016 })
    }
  }
  // Beyond them the forest is a mass of leaves with light behind it.
  const mass = low ? 300 : 540
  for (let i = 0; i < mass; i++) {
    const a = (i + pick()) * tau / mass
    const r = rim + span(5.6, 13), y = height(a) * .7 + 1 + 8.4 * pick() ** 1.25
    if (plan.steps !== undefined && abs(wrap(a - plan.steps)) < .05 && y < 3) continue
    const out = V(-sin(a) * .7 + span(-.5, .5), span(.5, 1), -cos(a) * .7 + span(-.5, .5)).normalize()
    // Boughs reach for the light of the clearing.
    const heading = V(-sin(a) * .5 + span(-1, 1), span(-.35, .5), -cos(a) * .5 + span(-1, 1)).normalize()
    const node = point(a, r, y), root = node.clone().addScaledVector(heading, -span(.7, 1.3)).add(V(0, -.25, 0))
    spray(root, node, heading, 1.22 * (low ? 1.3 : 1), { ao: mix(.36, .9, smooth(y / 7)), out, sway: .8, hue: .9 * pick(), stem: .014, type: i % 4 ? twig : broad })
  }
  for (let i = 0, count = low ? 26 : 52; i < count; i++) {
    const a = (i + rand()) * tau / count, r = rim + between(5, 11), lean = between(-.6, .6)
    strand([point(a, r, 1), point(a + lean * .02, r, 4.4), point(a + lean * .06, r, 9.6)], between(.035, .085), [.2, .7, .4][i % 3], { sway: 0, ao: .5, taper: .3 })
  }
  // Fireflies come out over the bank at dusk.
  for (let i = 0, count = low ? 34 : 72; i < count; i++) {
    const p = point(i * 2.39996, rim + between(-2.6, 2.4), between(.45, 3.2)), hue = rand(), own = rand()
    const base = position.length / 3
    for (const y of [-1, 1]) for (const x of [-1, 1]) emit(p, up, x, y, spark, hue, own)
    quad(base, base + 2)
  }
  // By day a few butterflies cross the same air. One has found Steve.
  const butterfly = (p: T.Vector3, heading: T.Vector3, hue: number, phase: number, flying: number) => {
    for (const x of [-1, 1]) {
      const base = position.length / 3
      for (const v of [-1, 1]) for (const u of [.02, 1]) emit(p, heading, x * u, v, wing, hue, phase, flying)
      quad(base, base + 2)
    }
  }
  for (let i = 0; i < 7; i++)
    butterfly(point((i + rand()) * tau / 7, rim + between(-1.4, 1.2), between(.8, 2.3)), point(rand() * tau, 1, 0), [.2, .5, .9, .5, .2, .5, .9][i], rand(), 1)
  if (id === 2) butterfly(V(logAt.x + .588, .1955, logAt.z + .019), V(-.52, .20, -.83).normalize(), .2, .31, 0)

  // Draw the stone last. It takes the most work per pixel, and by then the
  // leaves in front of it are in the depth buffer.
  for (const i of rock) indices.push(i)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  geo.setIndex(indices)
  // Smooth the rock from its faces, which are all wound toward the air.
  // The two ends of the ring share a normal.
  const count = (segments + 1) * rows.length
  const a = V(), b = V(), c = V()
  for (let i = 0; i < indices.length; i += 3) {
    const [k, l, m] = [indices[i], indices[i + 1], indices[i + 2]]
    if (k < first || k >= first + count) continue
    a.fromArray(position, k * 3); b.fromArray(position, l * 3); c.fromArray(position, m * 3)
    b.sub(a); c.sub(a); b.cross(c)
    for (const n of [k, l, m]) { normal[n * 3] += b.x; normal[n * 3 + 1] += b.y; normal[n * 3 + 2] += b.z }
  }
  for (let j = 0; j < rows.length; j++) for (let k = 0; k < 3; k++) {
    const p = (first + j) * 3 + k, q = p + segments * rows.length * 3
    normal[p] = normal[q] = normal[p] + normal[q]
  }
  const packed = new Int8Array(normal.length)
  for (let i = 0; i < normal.length; i += 3) {
    const n = hypot(normal[i], normal[i + 1], normal[i + 2]) || 1
    for (let k = 0; k < 3; k++) packed[i + k] = Math.round(127 * normal[i + k] / n)
  }
  geo.setAttribute('normal', new T.BufferAttribute(packed, 3, true))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('species', new T.BufferAttribute(new Uint8Array(species), 4))
  // Height and steepness of the lip on each bearing. The water reflects it
  // where there is no mirror pass.
  const outline = new Uint8Array(256 * 4)
  for (let i = 0; i < 256; i++) {
    const h = height((i + .5) * tau / 256)
    outline.set([byte(h / 4), byte(1 - smooth((h - .5) / .62)), 0, 255], i * 4)
  }
  const skyline = new T.DataTexture(outline, 256, 1)
  skyline.wrapS = T.RepeatWrapping
  skyline.minFilter = skyline.magFilter = T.LinearFilter
  skyline.needsUpdate = true
  const dice = randGen(4177)
  const lattice = new T.DataTexture(Uint8Array.from({ length: 128 * 128 * 4 }, () => 256 * dice()), 128, 128)
  lattice.wrapS = lattice.wrapT = T.RepeatWrapping
  lattice.minFilter = lattice.magFilter = T.LinearFilter
  lattice.needsUpdate = true
  const mat = new T.ShaderMaterial({
    // Both textures are listed here so that they are released with the bank.
    uniforms: { ...sea.u, shoreRadius: { value: rim }, stone: stoneMap, bankLine: { value: skyline }, lattice: { value: lattice } },
    vertexShader: vert,
    fragmentShader: frag,
    side: T.DoubleSide,
  })
  const bank = mesh(scene, geo, mat)
  bank.layers.enable(1)
  bank.userData.sceneryMargin = .2 // Leaf flutter, liana width and bobbing litter.
  return bank
}
