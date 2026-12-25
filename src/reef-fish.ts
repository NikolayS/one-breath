// Fish that live over the corals of the northern Red Sea. One instanced draw
// for each species. Fin counts, sizes and habits:
// Pseudanthias squamipinnis, the sea goldie or jewel fairy basslet
// https://www.fishbase.se/summary/Pseudanthias-squamipinnis.html
// Chaetodon semilarvatus, the bluecheek butterflyfish of the Red Sea
// https://www.fishbase.se/summary/Chaetodon-semilarvatus.html
// Scarus ferrugineus, the rusty parrotfish of the Red Sea
// https://www.fishbase.se/summary/Scarus-ferrugineus.html
import * as T from 'three'
import { common } from './ocean.ts'
import { glare, reefSkin } from './reef-skin.ts'

const { sin, cos, PI, max, min, abs, sign } = Math
export type Kind = 'goldie' | 'bluecheek' | 'parrot'

// Nose along +X, in standard lengths. The mouth is at .5 and the tail fin
// starts at -.5. Fins are listed from front to back along their base:
// position, height, and how far the tip trails behind its root.
type Fin = { rays: number, edge: number[][] }
type Plan = {
  // x, back, belly, half the width. `coarse` lists the rows a phone draws.
  trunk: number[][], coarse: number[], lens: number, sides: [number, number]
  dorsal: Fin, anal: Fin
  // From the lower lobe to the upper one: height at the root, then the tip.
  tail: { rays: number, edge: number[][] }
  // Root, length, half the spread in radians and the angle it rests at.
  pectoral: { at: number[], length: number, spread: number, lie: number, rays: number }
  pelvic: { at: number[], length: number, rays: number }
}
const plans: Record<Kind, Plan> = {
  goldie: {
    trunk: [[ .505, .014,-.022,.012],[ .466, .060,-.060,.041],[ .415, .095,-.090,.057],[ .345, .131,-.122,.071],[ .250, .160,-.148,.080],
      [ .130, .171,-.163,.081],[ .000, .165,-.162,.074],[-.130, .146,-.145,.062],[-.260, .114,-.112,.045],[-.390, .074,-.071,.025],[-.520, .058,-.056,.008]],
    coarse: [0,1,3,5,7,9,10], lens: 1.12, sides: [8,6],
    dorsal: { rays: 26, edge: [[ .245,.020,.030],[ .200,.085,.045],[ .130,.112,.060],[ .020,.112,.070],[-.090,.108,.085],[-.190,.122,.120],[-.280,.118,.165],[-.340,.060,.120]] },
    anal: { rays: 10, edge: [[-.070,.030,.030],[-.120,.118,.075],[-.200,.140,.130],[-.290,.095,.150],[-.330,.040,.090]] },
    tail: { rays: 17, edge: [[-.054,-.205,-.330],[-.044,-.172,-.205],[-.027,-.092,-.130],[0,0,-.108],[.027,.092,-.130],[.044,.172,-.205],[.054,.205,-.330]] },
    pectoral: { at: [.205,-.040,.076], length: .235, spread: .52, lie: .50, rays: 16 },
    pelvic: { at: [.165,-.150,.026], length: .20, rays: 6 },
  },
  bluecheek: {
    trunk: [[ .505, .004,-.018,.009],[ .488, .024,-.036,.018],[ .458, .045,-.058,.026],[ .420, .081,-.092,.035],[ .372, .152,-.140,.048],
      [ .312, .238,-.200,.062],[ .236, .310,-.262,.075],[ .140, .358,-.318,.084],[ .030, .374,-.346,.086],[-.085, .358,-.340,.079],
      [-.195, .308,-.300,.067],[-.292, .234,-.232,.052],[-.372, .156,-.156,.036],[-.434, .099,-.099,.023],[-.482, .074,-.074,.014],[-.520, .070,-.070,.009]],
    coarse: [0,2,4,5,7,9,11,13,15], lens: 1.35, sides: [14,8],
    dorsal: { rays: 37, edge: [[ .150,.018,.040],[ .100,.062,.060],[ .020,.078,.075],[-.080,.090,.095],[-.180,.110,.120],[-.265,.140,.145],[-.335,.168,.140],[-.392,.160,.098],[-.434,.108,.052],[-.462,.044,.024]] },
    anal: { rays: 24, edge: [[-.030,.020,.030],[-.080,.082,.060],[-.170,.112,.100],[-.255,.140,.135],[-.325,.166,.132],[-.386,.158,.094],[-.430,.106,.050],[-.460,.042,.024]] },
    tail: { rays: 17, edge: [[-.066,-.120,-.196],[-.050,-.088,-.212],[-.026,-.046,-.220],[0,0,-.222],[.026,.046,-.220],[.050,.088,-.212],[.066,.120,-.196]] },
    pectoral: { at: [.170,-.060,.078], length: .235, spread: .58, lie: .42, rays: 15 },
    pelvic: { at: [.130,-.300,.034], length: .215, rays: 6 },
  },
  parrot: {
    trunk: [[ .505, .016,-.030,.022],[ .494, .038,-.052,.038],[ .468, .072,-.080,.054],[ .420, .112,-.108,.070],[ .345, .149,-.139,.085],
      [ .240, .177,-.166,.095],[ .115, .187,-.180,.096],[-.020, .180,-.176,.089],[-.150, .158,-.155,.075],[-.270, .127,-.125,.057],
      [-.370, .098,-.098,.040],[-.450, .084,-.084,.026],[-.520, .086,-.086,.014]],
    coarse: [0,1,3,4,6,8,10,12], lens: 1.0, sides: [14,8],
    dorsal: { rays: 19, edge: [[ .250,.030,.020],[ .200,.082,.040],[ .090,.092,.050],[-.040,.094,.055],[-.170,.094,.060],[-.290,.092,.080],[-.370,.084,.110],[-.392,.030,.060]] },
    anal: { rays: 12, edge: [[-.080,.030,.020],[-.130,.084,.040],[-.230,.088,.055],[-.330,.084,.085],[-.386,.076,.110],[-.402,.030,.060]] },
    tail: { rays: 13, edge: [[-.080,-.176,-.330],[-.062,-.126,-.232],[-.034,-.062,-.196],[0,0,-.186],[.034,.062,-.196],[.062,.126,-.232],[.080,.176,-.330]] },
    pectoral: { at: [.212,.000,.094], length: .275, spread: .46, lie: .30, rays: 14 },
    pelvic: { at: [.150,-.166,.034], length: .20, rays: 6 },
  },
}
// Smooth between unevenly spaced rows.
function along(table: number[][], u: number) {
  const f = u*(table.length-1), i = min(table.length-2,Math.floor(f)), k = f-i
  const [a,b,c,d] = [table[max(0,i-1)],table[i],table[i+1],table[min(table.length-1,i+2)]]
  return b.map((_,n) => b[n]+.5*k*(c[n]-a[n]+k*(2*a[n]-5*b[n]+4*c[n]-d[n]+k*(3*(b[n]-c[n])+d[n]-a[n]))))
}
function profile(plan: Plan, x: number) {
  const i = min(plan.trunk.length-1,max(1,plan.trunk.findIndex(r => r[0] <= x)))
  const a = plan.trunk[i-1], b = plan.trunk[i], k = T.MathUtils.clamp((x-a[0])/(b[0]-a[0]),0,1)
  return a.map((_,n) => T.MathUtils.lerp(a[n],b[n],k))
}

// The part, then how far along its base and how far out from it. The last
// number is the side of the body, or 1 for the one long filament of a male.
export const PART = { skin: 0, tail: 1, dorsal: 2, anal: 3, pectoral: 4, pelvic: 5 } as const
function anatomy(kind: Kind, low: boolean) {
  const plan = plans[kind], position: number[] = [], fin: number[] = [], index: number[] = []
  const put = (p: number[], ...tag: number[]) => {
    position.push(...p)
    fin.push(...tag)
    return position.length/3-1
  }
  const sheet = (part: number, side: number, nu: number, nv: number, point: (u: number, v: number) => number[]) => {
    for (let j = 0; j <= nu; j++) for (let k = 0; k <= nv; k++) {
      const id = put(point(j/nu,k/nv),part,j/nu,k/nv,side)
      if (j && k) index.push(id-nv-2,id-nv-1,id-1, id-1,id-nv-1,id)
    }
  }
  const rows = low ? plan.coarse.map(i => plan.trunk[i]) : plan.trunk, around = plan.sides[+low]
  for (const [j,[x,back,belly,half]] of rows.entries()) for (let k = 0; k < around; k++) {
    // Flattened from side to side, with a keel along the back and belly.
    const a = 2*PI*k/around, s = sin(a)
    const id = put([x,(back+belly)/2+(back-belly)/2*cos(a),half*sign(s)*abs(s)**plan.lens],PART.skin,0,0,0)
    if (j) {
      const next = id-k+(k+1)%around
      index.push(id-around,id,next-around, next-around,id,next)
    }
  }
  const skinned = position.length/3
  for (const [part,up] of [[PART.dorsal,1],[PART.anal,-1]] as const) {
    const { edge } = part === PART.dorsal ? plan.dorsal : plan.anal, n = low ? Math.ceil(edge.length*.6) : edge.length*(kind === 'goldie' ? 1 : 2)-1
    sheet(part,0,n,low || kind === 'goldie' ? 1 : 2,(u,v) => {
      const [x,tall,trail] = along(edge,u), [,back,belly] = profile(plan,x)
      // The base is sunk into the muscle of the back.
      return [x-trail*v,(up > 0 ? back : belly)+up*(max(.004,tall)*v-.016*(1-v)),0]
    })
  }
  sheet(PART.tail,0,low ? 6 : kind === 'goldie' ? 8 : 12,low ? 1 : 2,(u,v) => {
    const [root,tip,reach] = along(plan.tail.edge,u)
    return [-.492+v*(reach-.008),T.MathUtils.lerp(root,tip,v**.8),0]
  })
  for (const side of [1,-1]) {
    const { at: [x,y,z], length, spread, lie } = plan.pectoral
    sheet(PART.pectoral,side,low ? 2 : kind === 'goldie' ? 3 : 7,low || kind === 'goldie' ? 1 : 2,(u,v) => {
      // The upper rays are the longest. Every ray leaves one short root.
      const a = spread*(1-2*u)-.18, r = length*v*(1-.36*u**1.7)*(.90+.10*sin(PI*u))
      return [x-.004*u-r*cos(a)*cos(lie),y+.020*(.5-u)+r*sin(a),side*(z-.006+r*cos(a)*sin(lie))]
    })
    const { at: [px,py,pz], length: pl } = plan.pelvic
    sheet(PART.pelvic,side,low ? 1 : 2,1,(u,v) => [px-.050*u-v*pl*(1-.42*u),py+.012-v*pl*(.40-.24*u),side*(pz+v*pl*.16)])
  }
  // The third spine of a male goldie. Females fold it away to nothing.
  if (kind === 'goldie') sheet(PART.dorsal,1,1,low ? 1 : 2,(u,v) => [.150-.022*u-.17*v*v,.168+.10*v+.215*v*(1-.35*v),0])
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('fin',new T.Float32BufferAttribute(fin,4))
  g.setIndex(index)
  g.computeVertexNormals()
  // A flat fin takes the light of the flank beside it, not of its own edge.
  const n = g.attributes.normal
  for (let i = skinned; i < n.count; i++) if (n.getZ(i) < 0) n.setXYZ(i,-n.getX(i),-n.getY(i),-n.getZ(i))
  return g
}

// One program for all of them. The driver takes longer to build a second one
// than any of these branches costs.
const kinds = `
uniform float kind,males;
uniform vec3 shoulder;
uniform vec4 gait,rayCount;
#define goldie (kind<.5)
#define bluecheek (kind<1.5)
#define parrot (kind>1.5)`
const vertexShader = `
uniform float t;
${kinds}
attribute vec4 fin;
attribute float fishId;
varying vec3 P,N,L;
varying vec4 F;
varying float id,near;
void main(){
  L=position;F=fin;id=fishId;
  vec3 p=position,n=normal;
  // The spare row of the matrix: tail beat, its strength, bend of the body.
  float beat=instanceMatrix[0].w,effort=instanceMatrix[1].w,turn=instanceMatrix[2].w;
  float own=fract(fishId*.618+.13),clock=t*(.86+.28*own)+own*19.;
  if(fin.x>1.5&&fin.x<3.5){
    // Raised when the fish holds still, folded back when it darts.
    float up=fin.x<2.5?1.:-1.,fold=fin.z*effort*(1.-.45*fin.y);
    if(goldie&&fin.w>.5){
      float male=step(fishId,males-.5);
      p.xy=mix(vec2(.150,.150),p.xy,male);
      p.z+=male*fin.z*fin.z*.05*sin(3.1*clock-1.6*fin.z);
      fold*=.6*male;
    }
    p.xy+=fold*vec2(-.050,-.050*up);
    float ripple=clock*6.2+9.*p.x+up;
    float loose=fin.z*fin.z*smoothstep(.25,.8,fin.y)*(1.-.6*effort);
    p.z+=loose*.018*sin(ripple);
    n.x-=loose*.22*cos(ripple)*n.z;
  }else if(fin.x>3.5&&fin.x<4.5){
    vec3 root=vec3(shoulder.xy,fin.w*shoulder.z);
    if(parrot){
      // Parrotfish fly. Both wings press down together, twisting as they
      // go, and recover edge on. The tail only joins in for a sprint.
      float row=beat-.9*fin.z,lift=(.18+.62*effort)*sin(row)-.12,feather=.55*effort*cos(row)*(fin.y-.35);
      vec3 arm=p-root;
      float open=mix(.35,.95,effort);
      arm.xz=mat2(cos(open),-fin.w*sin(open),fin.w*sin(open),cos(open))*arm.xz;
      float c=cos(lift),s=sin(lift)*fin.w;
      arm.yz=mat2(c,-s,s,c)*arm.yz;
      n.yz=mat2(c,-s,s,c)*n.yz;
      arm.x+=feather*fin.z*.16;
      p=root+arm;
    }else{
      // The fans scull in turn, a quick beat and a slower return.
      float row=clock*(9.+3.*own)+1.7*fin.w-1.3*fin.z-.8*fin.y;
      float swing=fin.w*((.10+.40*(1.-effort))*sin(row+.35*sin(row))+.18-.62*effort);
      vec3 arm=p-root;
      float c=cos(swing),s=sin(swing);
      arm.xz=mat2(c,-s,s,c)*arm.xz;
      n.xz=mat2(c,-s,s,c)*n.xz;
      arm.y+=.03*fin.z*cos(row);
      p=root+arm;
    }
  }else if(fin.x>4.5){
    p.y+=fin.z*effort*.055;
    p.z+=fin.w*fin.z*.012*sin(clock*3.+2.*fin.y);
  }
  // The lyre of a male is far longer than the plain fork of a female.
  if(goldie&&fin.x>.5&&fin.x<1.5){
    float male=step(fishId,males-.5),lobe=abs(2.*fin.y-1.);
    float grow=male*pow(lobe,5.)*fin.z*fin.z;
    p.x-=.20*grow;
    p.y+=sign(p.y)*.035*grow;
    p.z+=grow*.030*sin(clock*3.7+2.*sign(p.y));
  }
  // Where the body starts to bend, over what length, the wave and its reach.
  float stiff=gait.x,span=gait.y,wave=gait.z,swing_=gait.w;
  // The beat grows towards the tail and runs backwards along the body.
  float drive=parrot ? .10+.9*smoothstep(.72,1.,effort) : .16+.84*effort;
  float phase=(parrot ? 1.6 : 1.)*beat+wave*p.x;
  float q=clamp((stiff-p.x)/span,0.,1.2);
  float slope=swing_*drive*(-2.*q/span*sin(phase)+q*q*wave*cos(phase));
  p.z+=swing_*drive*q*q*sin(phase);
  // Leading with the head, the whole body bends into a turn.
  float bow=p.x-.12;
  p.z+=turn*bow*bow;
  slope+=2.*turn*bow;
  n.x-=slope*n.z;
  P=instanceMatrix[3].xyz+mat3(instanceMatrix)*p;
  N=normalize(mat3(instanceMatrix)*n);
  // Only the parts about to touch the lens dissolve.
  near=smoothstep(.10,.24,distance(P,cameraPosition));
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = common + `
varying vec3 P,N,L;
varying vec4 F;
varying float id,near;
${kinds}
`+reefSkin+`
// Overlapping scales, as rows of arcs that open towards the head. Returns
// the pale crescent, the shadow under it and the middle of each scale.
vec3 scales(vec2 q,vec2 size,float legible){
  vec2 at=q/size;
  float row=floor(at.y);
  vec2 f=vec2(fract(at.x+.5*row),fract(at.y))-.5;
  float r=-f.x+1.1*f.y*f.y;
  return legible*vec3(smoothstep(.10,.34,r),smoothstep(.36,.49,r),1.-smoothstep(.10,.34,length(f)));
}
// A dark pupil in a bright ring. Returns the colour and its cover.
vec4 eyeball(vec2 e,float r,vec3 ring,vec3 outer,float px){
  float d=length(e)/r,soft=px/r+.04;
  vec3 c=mix(ring,outer,smoothstep(.62,.95,d));
  c*=.86+.30*smoothstep(-.9,.9,e.y/r);
  c=mix(vec3(.012,.016,.022),c,smoothstep(.50-soft,.50+soft,d));
  return vec4(c,1.-smoothstep(1.-soft,1.+soft,d));
}
void main(){
  if(near<1.&&hash(floor(gl_FragCoord.xy))>near)discard;
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  if(dot(n,v)<0.)n=-n;
  vec2 q=L.xy;
  float side=L.z<0.?-1.:1.,own=fract(id*.618+.13);
  float px=max(length(dFdx(q)),length(dFdy(q)))+1e-5;
  float legible=1.-smoothstep(.006,.022,px),fine=1.-smoothstep(.0025,.0090,px);
  float grain=fine>0.?mix(.5,noise(q*140.+own*31.),fine)-.5:0.,cloud=noise(q*vec2(9.,7.)+own*17.+side)-.5;
  vec3 skin;
  float a=1.,web=0.,cavity=1.,gloss=.12,shine=20.,glint=0.;
  // Rays from the base of a fin to its edge, and the thin skin between.
  float count=F.x<1.5?rayCount.x:F.x<2.5?rayCount.y:F.x<3.5?rayCount.z:F.x<4.5?rayCount.w:6.;
  float ray=F.y*count,rays=1.-smoothstep(.10,.34,abs(fract(ray)-.5)*(1.3-.5*F.z));
  rays=mix(.42,1.-rays,1.-smoothstep(.22,.62,fwidth(ray)));
  if(goldie){
  float male=step(id,males-.5);
  // Females glow orange over a golden belly. Males of the Red Sea are
  // mauve with a gold fleck on every scale.
  vec3 back=mix(vec3(.940,.290,.050),vec3(.500,.150,.310),male),flank=mix(vec3(1.,.460,.110),vec3(.800,.270,.430),male);
  vec3 under=mix(vec3(1.,.700,.420),vec3(.940,.540,.480),male);
  flank=mix(flank,flank*vec3(1.,1.16,1.1),own-.4);
  if(F.x<.5){
    float up=q.y/.165;
    skin=mix(flank,back,smoothstep(.05,.85,up));
    skin=mix(skin,under,smoothstep(.15,.95,-up));
    skin*=1.+.16*cloud+.12*grain;
    vec3 scale=scales(q-vec2(0.,.02*sin(q.x*3.)),vec2(.040,.042),fine);
    float mail=smoothstep(.33,.22,q.x);
    skin=mix(skin,mix(skin*1.18,vec3(1.,.66,.22),.75*male),mail*scale.z*mix(.30,.72,male));
    skin*=1.-.17*mail*scale.y;
    glint=.06*mail*scale.x;
    // An orange streak edged with violet runs from the eye to the fin.
    vec2 from=vec2(.405,.012),to=vec2(.205,-.056);
    float s=clamp(dot(q-from,to-from)/dot(to-from,to-from),0.,1.);
    float off=dot(q-mix(from,to,s),normalize(vec2(to.y-from.y,from.x-to.x)));
    float ends=1.-smoothstep(.0,.02,length(q-mix(from,to,s))-abs(off));
    skin=mix(skin,vec3(.560,.320,.760),ends*.68*(1.-smoothstep(.004+px,.009+px,abs(abs(off)-.0165))));
    skin=mix(skin,vec3(1.,.500,.060),ends*.6*(1.-smoothstep(.006,.012+px,abs(off))));
    // Cheek and throat are pinker, and the gill cover has a free edge.
    skin=mix(skin,skin*vec3(1.,.86,1.05)+vec3(.02,.0,.05),smoothstep(.24,.36,q.x)*(1.-smoothstep(-.05,.05,q.y)));
    float gill=q.x-.232+1.4*(q.y+.03)*(q.y+.03),cheek=1.-smoothstep(.07,.12,abs(q.y+.02));
    cavity*=1.-.36*legible*cheek*smoothstep(-.016,.0,gill)*(1.-smoothstep(.0,.004+px,gill));
    float lip=q.y+.012+.36*(.5-q.x);
    cavity*=1.-.55*legible*smoothstep(.435,.450,q.x)*(1.-smoothstep(.002,.006+px,abs(lip)));
    vec4 eye=eyeball(q-vec2(.396,.044),.041,vec3(.76,.48,.62),vec3(.50,.24,.62),px);
    skin=mix(skin,eye.rgb,eye.a);
    gloss=mix(gloss,.8,eye.a);shine=mix(shine,60.,eye.a);
  }else{
    vec3 thin=mix(vec3(1.,.560,.170),vec3(.900,.330,.400),male);
    skin=mix(mix(flank,back,.4),thin,smoothstep(.0,.35,F.z));
    skin*=.84+.26*rays+.08*grain;
    a=mix(.96,.62+.26*rays,smoothstep(.05,.4,F.z));
    web=(1.-.5*rays)*smoothstep(.0,.4,F.z);
    if(F.x<1.5){
      // The outer rays of the fork are solid and end in points.
      float lobe=abs(2.*F.y-1.);
      skin=mix(skin,mix(vec3(1.,.400,.100),vec3(.700,.220,.520),male),smoothstep(.62,.9,lobe));
      a=mix(a,.97,smoothstep(.6,.85,lobe));
      skin=mix(skin,vec3(1.,.780,.420),.45*(1.-lobe)*F.z*(1.-male));
    }else if(F.x<2.5){
      skin=mix(skin,mix(vec3(.80,.42,.80),vec3(.95,.52,.70),male),.60*smoothstep(.72,.95,F.z));
      a=mix(a,.95,F.w);
      skin=mix(skin,vec3(.90,.34,.42),F.w);
      // Skin dips between the stiff spines in front.
      a*=1.-(1.-F.w)*step(F.y,.55)*smoothstep(.70,1.,F.z)*(1.-rays)*legible;
    }else if(F.x>3.5&&F.x<4.5){
      a=mix(.80,.36+.30*rays,smoothstep(.0,.3,F.z));
      float blot=length((vec2(F.y,F.z)-vec2(.24,.78))*vec2(1.7,2.4));
      skin=mix(skin,vec3(.780,.080,.260),.85*male*(1.-smoothstep(.22,.56,blot)));
      a=mix(a,.90,male*(1.-smoothstep(.22,.56,blot)));
    }
    gloss=.04;
  }
  }else if(bluecheek){
  vec3 gold=mix(vec3(1.,.790,.090),vec3(1.,.690,.040),smoothstep(.15,-.40,q.x))*1.10;
  gold=mix(gold,vec3(.930,.620,.030),smoothstep(.12,.36,q.y));
  if(F.x<.5){
    skin=gold*(1.+.10*cloud+.08*grain);
    // Fine rust lines cross the flank from the back to the belly.
    float bow=q.x+.55*q.y*q.y-.030*q.y,line=(bow-.245)/.0440;
    float field=smoothstep(.252,.232,bow)*smoothstep(-.420,-.385,bow);
    float thread=abs(fract(line)-.5+.10*(noise(q*vec2(5.,11.)+own*9.)-.5))*.0440;
    float ink=1.-smoothstep(.0022-.3*px,.0056+.9*px,.0220-thread);
    skin=mix(skin,vec3(.780,.330,.040),field*ink*(.62+.24*noise(q*9.+own*5.))*(1.-.55*smoothstep(.012,.030,px)));
    vec3 scale=scales(q,vec2(.034,.036),fine);
    skin*=1.-.09*scale.y;
    glint=.05*scale.x;
    // The snout is paler. A slate-blue patch covers the eye and cheek.
    skin=mix(skin,vec3(1.,.800,.420),smoothstep(.405,.470,q.x));
    vec2 c=q-vec2(.292,-.004);
    c=vec2(c.x*.93-c.y*.36,c.x*.36+c.y*.93);
    float patch_=length(c*vec2(1.,.80)+vec2(.0,.016*sin(c.x*40.)))-.092+.010*cloud;
    float cover=.90*(1.-smoothstep(-.030-px,.012+px,patch_));
    skin=mix(skin,mix(vec3(.170,.225,.340),vec3(.300,.385,.520),.5+.9*cloud+.4*scale.z),cover);
    skin*=1.-.20*cover*scale.y;
    float gill=q.x-.200+1.1*(q.y+.02)*(q.y+.02),cheek=1.-smoothstep(.11,.17,abs(q.y+.02));
    cavity*=1.-.34*legible*cheek*smoothstep(-.012,.0,gill)*(1.-smoothstep(.0,.003+px,gill));
    float lip=abs(q.y+.007);
    cavity*=1.-.5*legible*smoothstep(.470,.482,q.x)*(1.-smoothstep(.0012,.004+px,lip));
    vec4 eye=eyeball(q-vec2(.352,.060),.036,vec3(.86,.62,.16),vec3(.12,.16,.24),px);
    skin=mix(skin,eye.rgb,eye.a);
    gloss=mix(.16,.9,eye.a);shine=mix(24.,70.,eye.a);
  }else{
    skin=gold*(.90+.16*rays+.06*grain);
    a=mix(1.,.86+.10*rays,F.z);
    web=.7*F.z;
    if(F.x<1.5){
      skin=mix(skin,vec3(.560,.200,.030),.75*smoothstep(.70,.76,F.z)*(1.-smoothstep(.82,.88,F.z)));
      a*=mix(1.,.45,smoothstep(.88,.94,F.z));
    }else if(F.x<3.5){
      // A thin dark line inside a pale blue hem.
      float soft=smoothstep(.25,.55,F.y);
      skin=mix(skin,vec3(.400,.150,.040),.85*soft*smoothstep(.84,.90,F.z)*(1.-smoothstep(.92,.96,F.z)));
      skin=mix(skin,vec3(.620,.780,.900),.8*soft*smoothstep(.93,.98,F.z));
      if(F.x<2.5)a*=1.-step(F.y,.30)*smoothstep(.66,1.,F.z)*(1.-rays)*legible;
    }else if(F.x<4.5){
      a=mix(.90,.34+.30*rays,smoothstep(.0,.35,F.z));
      skin=mix(skin,vec3(1.,.850,.480),.5);
    }
    gloss=.05;
  }
  }else{
  // One blue-green male leads. His harem is tawny with a yellow tail.
  float male=step(id,.5);
  vec3 teal=vec3(.100,.470,.420),salmon=vec3(.800,.420,.320),azure=vec3(.100,.400,.600);
  if(F.x<.5){
    float up=q.y/.18;
    vec3 his=mix(teal,vec3(.075,.340,.260),smoothstep(.1,.9,up));
    his=mix(his,vec3(.240,.660,.640),smoothstep(.2,1.,-up));
    vec3 scale=scales(q-vec2(0.,.03*q.x),vec2(.047,.048),legible);
    float mail=smoothstep(.255,.200,q.x);
    his=mix(his,salmon,mail*(.62*scale.x*(1.-.4*scale.y)+.16)*(1.-.45*smoothstep(-.15,-.5,q.x)));
    his=mix(his,his*mix(1.,.92,cloud+.5),1.);
    // Rosy cheeks with bands of blue round the beak and through the eye.
    float head=smoothstep(.215,.275,q.x+.4*q.y*q.y);
    his=mix(his,mix(vec3(.690,.440,.330),vec3(.250,.430,.330),smoothstep(-.05,.10,q.y)),head*.9);
    float bill=length((q-vec2(.505,-.008))*vec2(1.,.92));
    his=mix(his,azure,.85*head*(1.-smoothstep(.052,.070+px,bill)));
    float streak=abs(q.y-.054+.30*(q.x-.375))-.010;
    his=mix(his,azure,head*(1.-smoothstep(-.002,.003+px,streak))*smoothstep(.455,.400,q.x)*.9);
    float lower=abs(q.y+.020+.42*(q.x-.375))-.008;
    his=mix(his,vec3(.10,.52,.60),head*(1.-smoothstep(-.002,.003+px,lower))*smoothstep(.470,.420,q.x)*.8);
    vec3 hers=mix(vec3(.560,.400,.210),vec3(.330,.210,.120),smoothstep(-.4,.8,up));
    float bar=smoothstep(.30,.75,.5+.5*sin(q.x*30.+1.2+1.4*q.y))*smoothstep(-.42,-.25,q.x)*smoothstep(.36,.22,q.x);
    hers=mix(hers,vec3(.200,.120,.080),.55*bar*(.7+cloud));
    hers=mix(hers,vec3(.93,.680,.090),smoothstep(-.33,-.45,q.x));
    hers=mix(hers,vec3(.740,.560,.330),.6*smoothstep(.38,.48,q.x));
    hers*=1.-.22*mail*scale.y+.10*mail*scale.x;
    skin=mix(hers,his,male)*(1.+.10*cloud+.10*grain);
    glint=.07*mail*scale.x;
    // Fused teeth, always on show.
    float beak=1.-smoothstep(.022,.029+px,length((q-vec2(.505,-.008))*vec2(1.15,.80)));
    skin=mix(skin,mix(vec3(.800,.760,.640),vec3(.360,.600,.600),male),beak);
    float bite=abs(q.y+.008+.12*(q.x-.5));
    cavity*=1.-.75*legible*smoothstep(.448,.462,q.x)*(1.-smoothstep(.001,.004+px,bite));
    float gill=q.x-.205+1.2*(q.y+.01)*(q.y+.01),cheek=1.-smoothstep(.10,.15,abs(q.y+.01));
    cavity*=1.-.38*legible*cheek*smoothstep(-.016,.0,gill)*(1.-smoothstep(.0,.004+px,gill));
    vec4 eye=eyeball(q-vec2(.365,.066),.026,vec3(.95,.55,.20),vec3(.30,.26,.16),px);
    skin=mix(skin,eye.rgb,eye.a);
    gloss=mix(.18,.9,eye.a);shine=mix(26.,70.,eye.a);
  }else{
    vec3 his=mix(azure,salmon,smoothstep(.20,.34,F.z)*(1.-smoothstep(.70,.84,F.z)));
    vec3 hers=vec3(.500,.270,.140);
    if(F.x<1.5){
      float lobe=abs(2.*F.y-1.);
      his=mix(teal*1.2,salmon,smoothstep(.42,.56,F.z)*(1.-smoothstep(.72,.82,F.z))*(1.-smoothstep(.70,.88,lobe)));
      his=mix(his,azure*1.1,max(smoothstep(.78,.92,lobe),smoothstep(.86,.95,F.z)));
      hers=vec3(.980,.720,.080);
    }else if(F.x>3.5&&F.x<4.5){
      his=mix(vec3(.24,.60,.66),azure,smoothstep(.16,.04,F.y));
      hers=vec3(.80,.56,.30);
    }
    skin=mix(hers,his,male)*(.86+.22*rays+.08*grain);
    a=F.x>3.5&&F.x<4.5?mix(.92,mix(.34+.34*rays,.95,smoothstep(.14,.03,F.y)),smoothstep(.0,.3,F.z)):mix(1.,.84+.12*rays,F.z);
    web=.7*F.z;
    gloss=.05;
  }
  }
  // Round the form off towards its outline and shade the belly.
  float facing=dot(n,v);
  if(F.x<.5){
    cavity*=(.58+.42*smoothstep(0.,.70,facing))*(.66+.34*smoothstep(-.9,.35,n.y));
    skin*=mix(vec3(1.),vec3(.86,.93,1.),.6*smoothstep(.1,-.8,n.y));
  }
  vec3 c=daylit(skin,n,web,cavity);
  // They still look orange in blue shade.
  if(goldie)c+=skin*skin*.15;
  vec3 mirror=reflect(-v,n),sun=normalize(vec3(-.47,1.,-.26));
  float rim=pow(1.-clamp(facing,0.,1.),3.),light=.35+.65*sunPatch(P)+.8*caustic(P);
  c+=vec3(.60,.76,.74)*cavity*(gloss*pow(max(0.,dot(mirror,sun)),shine)*light+glint*light*max(0.,n.y+.55)+.07*rim*(.35+.65*max(0.,n.y)));
  gl_FragColor=vec4(submerged(c),clamp(a,0.,1.));
}`

const shapes = new Map<string, T.BufferGeometry>()
const order: Kind[] = ['goldie', 'bluecheek', 'parrot']
const gaits: Record<Kind, number[]> = { goldie: [.30,1.10,5.6,.115], bluecheek: [-.08,.70,4.4,.070], parrot: [.12,.95,4.8,.095] }
// The first `males` of a shoal of goldies are males.
export function reefFish(w, kind: Kind, count: number, males = 0) {
  const key = kind+w.low, plan = plans[kind]
  if (!shapes.has(key)) shapes.set(key,anatomy(kind,w.low))
  const g = shapes.get(key)!.clone()
  // The visibility pass packs the fish in view and keeps their ids.
  g.setAttribute('fishId',new T.InstancedBufferAttribute(Float32Array.from({length:count},(_,i) => i),1))
  const { tail, dorsal, anal, pectoral } = plan
  const shoal = new T.InstancedMesh(g,new T.ShaderMaterial({
    uniforms: { ...w.sea.u, kind: { value: order.indexOf(kind) }, males: { value: males }, gait: { value: gaits[kind] },
      shoulder: { value: pectoral.at }, rayCount: { value: [tail.rays,dorsal.rays,anal.rays,pectoral.rays] } },
    vertexShader, fragmentShader, side: T.DoubleSide, alphaToCoverage: true, defines: glare(w),
  }),count)
  shoal.name = { goldie: 'Sea goldies', bluecheek: 'Bluecheek butterflyfish', parrot: 'Rusty parrotfish' }[kind]
  shoal.frustumCulled = false
  shoal.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return shoal
}

// Nose along `ahead`, back towards the light. The spare row of the matrix
// carries the beat of the tail, its strength and the bend of the body.
export function setFish(m: Float32Array, i: number, p: T.Vector3, ahead: T.Vector3, roll: number, length: number,
  beat: number, effort: number, turn: number) {
  const { x, y, z } = ahead, flat = Math.hypot(x,z) || 1, c = cos(roll), s = sin(roll), o = 16*i
  // Right-hand side of the fish, then its back.
  const rx = -z/flat, rz = x/flat, ux = -rz*y, uy = rz*x-rx*z, uz = rx*y
  m[o] = x*length; m[o+1] = y*length; m[o+2] = z*length; m[o+3] = beat
  m[o+4] = (ux*c+rx*s)*length; m[o+5] = uy*c*length; m[o+6] = (uz*c+rz*s)*length; m[o+7] = effort
  m[o+8] = (rx*c-ux*s)*length; m[o+9] = -uy*s*length; m[o+10] = (rz*c-uz*s)*length; m[o+11] = turn
  m[o+12] = p.x; m[o+13] = p.y; m[o+14] = p.z; m[o+15] = 1
}
// From the mouth to the tips of the tail, over the standard length.
export const span: Record<Kind, number> = { goldie: 1.33, bluecheek: 1.22, parrot: 1.33 }
