// Hard corals of the upper reef, where its small fish take cover. Bushes of
// Stylophora, a table of Acropora and the net fire coral that basslets crowd
// round. All the colonies of a site are one draw.
// https://www.coralsoftheworld.org/species_factsheets/species_factsheet_summary/stylophora-pistillata/
import * as T from 'three'
import { common, mesh, randGen, V } from './ocean.ts'
import { glare, reefSkin } from './reef-skin.ts'
import { reefSites } from './drift.ts'
import { lipCover } from './reef-light.ts'

const { sin, cos, PI, sqrt, max, min } = Math
const mix = T.MathUtils.lerp
export type Growth = 'bush' | 'table' | 'fan'
// Where a colony is rooted, the way it grows, the side that faces open
// water, its reach in metres and a shade from 0 to 1. `fine` ones are seen
// from an arm's length.
export type Colony = { kind: Growth, at: T.Vector3, up: T.Vector3, out: T.Vector3, size: number, tone: number, seed: number, fine: boolean, lift?: number }
// The broadest plate of a table: held almost level by a stalk at its back,
// `lift` of its size above the rock.
export const plateTilt = (out: T.Vector3) => V(0,1,0).addScaledVector(out,.10).normalize()
export const plateOf = ({ at, up, out, size, lift = .30 }: Pick<Colony,'at' | 'up' | 'out' | 'size' | 'lift'>) =>
  at.clone().addScaledVector(up,lift*size).addScaledVector(out,.40*size)

export function corals(w, colonies: Colony[]) {
  const position: number[] = [], normal: number[] = [], coral: number[] = [], index: number[] = []
  const p = V(), n = V(), d = V(), u = V(), v = V()
  const put = (kind: number, along: number, tone: number, light: number) => {
    position.push(p.x,p.y,p.z)
    normal.push(n.x,n.y,n.z)
    coral.push(kind,along,tone,light)
    return position.length/3-1
  }
  // A branch with a closed tip. `flat` squeezes it across one direction.
  const limb = (kind: number, path: T.Vector3[], radii: number[], sides: number, from: number, to: number, tone: number, light: number[],
    across?: T.Vector3, flat = 1) => {
    const last = path.length-1
    for (const [j,c] of path.entries()) {
      d.copy(path[min(last,j+1)]).sub(path[max(0,j-1)]).normalize()
      u.copy(across ?? (Math.abs(d.y) < .9 ? V(0,1,0) : V(1,0,0)))
      u.addScaledVector(d,-u.dot(d)).normalize()
      v.crossVectors(d,u)
      for (let k = 0; k < sides; k++) {
        const a = 2*PI*(k+.5*(j%2))/sides, r = radii[j]
        n.copy(u).multiplyScalar(cos(a)/flat).addScaledVector(v,sin(a)).addScaledVector(d,j === last ? .7 : -.1).normalize()
        p.copy(c).addScaledVector(u,r*flat*cos(a)).addScaledVector(v,r*sin(a))
        const id = put(kind,mix(from,to,j/last*.94),tone,mix(light[0],light[1],j/last))
        if (j) {
          const next = id-k+(k+1)%sides
          index.push(id-sides,next-sides,id, id,next-sides,next)
        }
      }
    }
    p.copy(path[last]).addScaledVector(d,.8*radii[last])
    n.copy(d)
    const tip = put(kind,to,tone,light[1])
    for (let k = 0; k < sides; k++) index.push(tip-sides+k,tip-sides+(k+1)%sides,tip)
  }
  for (const c of colonies) {
    const rng = randGen(977+131*c.seed), { size, tone, at, up, fine } = c, low = !fine
    const side = V().crossVectors(up,c.out).normalize(), front = V().crossVectors(side,up)
    const ray = (a: number, tilt: number) => V().copy(up).multiplyScalar(cos(tilt)).addScaledVector(side,sin(tilt)*cos(a)).addScaledVector(front,sin(tilt)*sin(a))
    if (c.kind === 'bush') {
      // Blunt fingers fork near their ends into a rounded head.
      const stems = low ? 17 : 21
      for (let i = 0; i < stems; i++) {
        const share = (i+.5)/stems, tilt = 1.42*sqrt(share), a = i*2.39996+.5*rng(), go = ray(a,tilt)
        const long = size*(.80+.24*rng())*(1-.10*share), thick = size*(low ? .118 : .098)*(.85+.3*rng())
        const bend = ray(a+1.6*(rng()-.5),max(0,tilt-.35)), root = at.clone().addScaledVector(go,-.04*size)
        const mid = root.clone().addScaledVector(go,.52*long), end = mid.clone().addScaledVector(bend.lerp(go,.4).normalize(),.44*long)
        limb(0,[root,end],[.66*thick,1.15*thick],low ? 4 : 5,.05,1,tone,[.30,.72+.28*(1-tilt/2)])
        for (let k = 0; k < (low ? 0 : 2); k++) {
          const turn = ray(a+(k ? 1 : -1)*(.5+.7*rng()),tilt+.45*(rng()-.2)).lerp(go,.35).normalize()
          const fork = root.clone().lerp(mid,1).addScaledVector(go,.10*long*rng())
          limb(0,[fork,fork.clone().addScaledVector(turn,.42*long)],[.72*thick,.92*thick],4,.45,1,tone,[.45,.72+.28*(1-tilt/2)])
        }
      }
    } else if (c.kind === 'table') {
      // Broad plates in tiers, thin at the rim and held level, so that all of
      // them take the light.
      const slope = plateTilt(c.out), x = V().crossVectors(slope,c.out).normalize(), z = V().crossVectors(x,slope)
      const turn = rng() < .5 ? 1 : -1
      const tiers = [[0,0,0,1],[.62*turn,-.34,.17,.60],[-.52*turn,.42,-.13,.55]].slice(0,low ? 2 : 3)
      const middle = plateOf(c)
      for (const [dx,dz,dy,share] of tiers) {
        const r0 = .92*size*share, hub = middle.clone().addScaledVector(x,dx*size).addScaledVector(z,dz*size).addScaledVector(slope,dy*size)
        // One stalk, with a thinner arm for each of the smaller plates.
        if (share === 1) limb(1.5,[at.clone().addScaledVector(up,-.05*size),at.clone().lerp(hub,.45),hub.clone().addScaledVector(slope,-.17*size)],
          [.15*size,.085*size,.16*size],low ? 5 : 7,0,.2,tone,[.62,.72])
        else limb(1.5,[at.clone().lerp(middle,.55),at.clone().lerp(middle,.70).lerp(hub,.5),hub.clone().addScaledVector(slope,-.11*size)],
          [.055*size,.050*size,.095*size],low ? 4 : 6,0,.2,tone,[.62,.72])
        const sectors = low ? 15 : 44, wave = [rng()*6,rng()*6,rng()*6,rng()*6]
        // Lobes that have grown at their own pace, with a notch or two.
        const rim = (a: number) => 1+.10*sin(2*a+wave[0])+.08*sin(3*a+wave[1])+.06*sin(5*a+wave[2])+(low ? .03*sin(7*a+wave[3]) : .042*sin(9*a+wave[3])+.034*sin(17*a+wave[1])*sin(5*a))-(low ? 0 : .20*max(0,sin(a+wave[3]))**44+.13*max(0,sin(a+wave[0]))**70)
        const height = (a: number, r: number) => r0*(.13*r*r+.030*sin(3*a+wave[1])*r-.018*sin(5*a+4*r+wave[2])*r)
        const place = (k: number, r: number, thick: number) => {
          const a = 2*PI*k/sectors, R = r0*r*rim(a)
          p.copy(hub).addScaledVector(x,R*cos(a)).addScaledVector(z,R*sin(a)).addScaledVector(slope,height(a,r)-thick)
          return a
        }
        for (const top of [1,0]) {
          const rows = top ? (low ? [0,.6,1] : [0,.5,.86,1]) : [.13,1]
          for (const [j,r] of rows.entries()) for (let k = 0; k <= sectors; k++) {
            const a = place(k,r,top ? 0 : r0*(.034+.060*(1-r)))
            n.copy(slope).multiplyScalar(top ? 1 : -1).addScaledVector(x,(top ? -.24 : .14)*r*cos(a)).addScaledVector(z,(top ? -.24 : .14)*r*sin(a)).normalize()
            const id = put(top ? 1 : 1.5,r,tone,top ? 1 : mix(.66,1.05,r))
            if (j && k) index.push(...(top ? [id-sectors-2,id-1,id-sectors-1, id-sectors-1,id-1,id] : [id-sectors-2,id-sectors-1,id-1, id-1,id-sectors-1,id]))
          }
        }
        // The edge that joins the two faces looks outward all along.
        for (let k = 0; k <= sectors; k++) {
          for (const thick of [0,.034*r0]) {
            const a = place(k,1,thick)
            n.copy(slope).multiplyScalar(thick ? -.3 : .4).addScaledVector(x,cos(a)).addScaledVector(z,sin(a)).normalize()
            put(1.1,1,tone,.95)
          }
          const id = position.length/3
          if (k) index.push(id-4,id-3,id-2, id-2,id-3,id-1)
        }
      }
    } else {
      // Net fire coral. Flat branches fork in one plane, set across the
      // current, with bare white tips.
      const wide = ray(PI*rng()*.12,PI/2), across = V().crossVectors(up,wide).normalize()
      const grow = (from: T.Vector3, angle: number, long: number, thick: number, depth: number, along: number) => {
        const go = V().copy(up).multiplyScalar(cos(angle)).addScaledVector(wide,sin(angle)).addScaledVector(across,.16*(rng()-.5)).normalize()
        const to = from.clone().addScaledVector(go,long), end = depth ? along+.22 : 1
        limb(2,[from,to],[thick,depth ? .86*thick : .62*thick],4,along,end,tone,[mix(.45,1,along),mix(.45,1,end)],across,.55)
        if (!depth) return
        const spread = .30+.20*rng()
        grow(to,angle-spread,long*(.74+.2*rng()),.84*thick,depth-1,end)
        grow(to,angle+spread*(.8+.5*rng()),long*(.70+.24*rng()),.84*thick,depth-1,end)
      }
      for (const lean of low ? [-.42,.38] : [-.62,-.12,.44]) grow(at.clone().addScaledVector(up,-.05*size),lean+.12*(rng()-.5),.31*size,.052*size,low ? 2 : 3,.05)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('coral',new T.Float32BufferAttribute(coral,4))
  g.setIndex(index)
  const reef = mesh(w.scene,g,new T.ShaderMaterial({ uniforms: w.sea.u, side: T.DoubleSide,
    defines: w.zone == null && reefSites.includes(w.dive.site.id) ? { REEF_CREST: 1 } : glare(w), vertexShader: `
attribute vec4 coral;
varying vec3 P,N;
varying vec4 C;
void main(){
  C=coral;N=normal;P=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`, fragmentShader: common+`
varying vec3 P,N;
varying vec4 C;
`+reefSkin+lipCover+`
void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  if(dot(n,v)<0.)n=-n;
  vec3 face=abs(n);
  // Cups of the polyps, as rough grain on every side of a branch.
  vec2 q=face.y>.6?P.xz:face.x>face.z?P.zy:P.xy;
  float near=1.-smoothstep(.0016,.0075,max(length(dFdx(q)),length(dFdy(q))));
  float cup=near>0.?noise(q*260.)*near+.5*(1.-near):.5,patch_=noise(q*13.+C.z*9.);
  float tip=smoothstep(.70,1.,C.y);
  vec3 skin;
  if(C.x<.5){
    vec3 flesh=C.z<.5?mix(vec3(.780,.270,.390),vec3(.700,.340,.560),2.*C.z):mix(vec3(.740,.600,.340),vec3(.560,.620,.380),2.*C.z-1.);
    skin=mix(flesh*vec3(.62,.60,.60),flesh,smoothstep(.05,.62,C.y));
    skin=mix(skin,mix(flesh,vec3(1.,.900,.880),.62),tip);
  }else if(C.x<1.8){
    vec3 flesh=mix(vec3(.560,.440,.330),vec3(.430,.500,.360),C.z);
    flesh=mix(flesh,flesh.brg*vec3(1.1,1.1,1.3),.35*noise(P.xz*3.1+C.z*31.));
    // The growing edge is paler, but only in places and never as a line.
    float lobe=noise(P.xz*9.+C.z*17.),fresh=smoothstep(.72+.16*lobe,1.02,C.y);
    skin=mix(flesh*(.72+.34*noise(P.xz*24.)),mix(flesh,vec3(.850,.780,.690),.50),fresh*(.35+.65*lobe));
    // The shaded underside is browner. The edge itself is plain, so that no
    // row of bright dashes runs along it.
    if(C.x>1.2)skin=flesh*vec3(1.10,.92,.76)*(.80+.34*noise(P.xz*19.+C.z*7.));
    else if(C.x>1.01)skin=mix(flesh,vec3(.760,.690,.590),.30)*(.70+.30*noise(P.xz*47.));
    else{
      // Branchlets a centimetre apart, lighter at their tips. Further off
      // they run together into a dull nap.
      vec2 g=mat2(.86,.51,-.51,.86)*P.xz*104.;
      g+=1.9*vec2(noise(g*.27),noise(g*.27+9.));
      vec2 cell=floor(g),f=fract(g)-.5+.60*(vec2(hash(cell),hash(cell+7.3))-.5);
      float knob=1.-smoothstep(.05,.62,length(f)),clear=1.-smoothstep(.16,.62,length(fwidth(g)));
      float nap=noise(P.xz*41.+C.z*3.),swell=noise(P.xz*6.3+C.z*5.);
      skin*=mix(.72+.30*nap,.56+.50*knob+.22*hash(cell+3.1),clear)*(.70+.52*swell);
      n=normalize(n+clear*.5*vec3(f.x,0.,f.y)*(1.-knob)+.34*vec3(swell-.5,0.,noise(P.xz*6.3+31.)-.5));
    }
  }else{
    skin=mix(vec3(.560,.310,.070),vec3(.830,.540,.150),smoothstep(.1,.7,C.y));
    skin=mix(skin,vec3(1.,.940,.760),smoothstep(.84,1.,C.y));
  }
  skin*=(.80+.34*patch_)*(.72+.56*cup);
  n=normalize(n+.35*(cup-.5)*near*v);
  vec3 c=daylit(skin,n,0.,C.w*(.80+.20*smoothstep(0.,.5,dot(n,v))));
  c=submerged(c);
  #ifdef REEF_CREST
  // Melts into the light together with the stone it grows on.
  if(P.y>-5.2)c=mix(underwater(-v),c,lipCover(P));
  #endif
  gl_FragColor=vec4(c,1.);
}` }))
  reef.name = 'Hard corals'
  return reef
}
