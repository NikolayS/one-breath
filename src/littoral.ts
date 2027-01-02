import * as T from 'three'
import { limestone, randGen, vec, mesh, valueNoise } from './ocean.ts'
import { dahabShore } from './reef-light.ts'
import { casinoPoint } from './casino-point.ts'
import { domeOptics } from './wave-optics.ts'
import { seaState } from './swell.ts'
import { smooth } from './engine.ts'

// Local scenery in front of the photographic horizon. The radius, arc
// and elevations describe the reconstruction, not navigable shorelines.
type Fringe = [radius: number, arc: number, height: number, shore: 'limestone'|'sand'|'lava'|'reef'|'karst']
const ledges: Record<number, Fringe> = {
  0: [30,1.46,.54,'sand'], 1: [42,1.44,.37,'limestone'],
  3: [90,1.08,.48,'sand'], 7: [98,1.08,1.44,'limestone'],
  9: [67,1.16,.36,'sand'], 21: [33,1.8,2.13,'karst'],
  24: [76,1.18,.88,'limestone'], 25: [77,1.15,.60,'limestone'],
  26: [110,1.04,1.48,'lava'], 27: [64,1.33,1.85,'limestone'],
  28: [80,1.11,.74,'lava'], 29: [83,1.17,1.02,'limestone'],
  32: [24,1.61,.60,'limestone'],
  41: [96,1.14,.82,'lava'],
  42: [107,1.58,.18,'reef'], 43: [91,1.3,1.99,'limestone'],
  44: [74,1.15,.46,'limestone'], 45: [96,1.13,.79,'limestone'],
  47: [101,1.03,.77,'sand'],
}
const stone = { limestone: 0xb69f7d, sand: 0xdaba8a, lava: 0x524940, karst: 0x6d7066, reef: 0x658785 }
// Sandy sectors in the front panoramas. Angles are relative to the
// coastline bearing. The last two values control the width of the
// shallows in metres and the light scattered back from the bed.
// Dean's pale beach runs between x=578 and x=1128 in coast0.
const beaches: Record<number, [number, number, number, number]> = {
  0: [-.314, .607, 11.6, .71],
  3: [-.97, .37, 15, .57],
  9: [-.86, .55, 12.4, .34],
  47: [-.68, .77, 16.2, .46],
}
// The wings of the limestone face run out to sea at ±1.52 radians.
// Keep the beach bearings fixed and leave enough pixels per degree
// on the wings. Both the 3D ledge and the sky use this projection.
export const islandBearing = `
float limestoneU(float a){
 float arc=abs(a);
 float beach=.28717*arc+.057*sin(2.*arc);
 float rock=.229+.289*(arc-.607);
 return .5+sign(a)*mix(beach,rock,smoothstep(.60,.86,arc));
}
`
const { sin, cos } = Math
// Two narrow inlets break up the exposed limestone. Keep the loose
// blocks clear of the same openings as the continuous shelf mesh.
const islandChannel=(a:number)=>smooth((Math.abs(a+.813)-.065)/.052)*smooth((Math.abs(a-1.09)-.095)/.071)
export function littoral(world) {
  const { dive: { site }, sea, scene, low } = world
  if (site.id === 39) return casinoPoint(world)
  const profile = ledges[site.id]
  if (!profile) return
  const [radius, arc, height, kind] = profile
  const beach=beaches[site.id]
  const sandAt=(a:number)=>beach ? smooth((a-beach[0]+.121)/.208)*smooth((beach[1]+.12-a)/.208) : 0
  const rng=randGen(3217+site.id*47)
  const exposure=site.fresh ? 0 : kind==='reef' ? 1 : .23 + .74*seaState(site).strength
  const north=site.id === 1 ? dahabShore : 0
  const pos: number[] = [], paint: number[] = [], idx: number[] = []
  const longIsland=site.id===0
  const rock=vec(longIsland ? 0xc6bba1 : stone[kind])
  const bed=kind==='sand' ? vec(site.id===0 ? 0xeed8bb : 0xc5a781) : rock
  const steps = longIsland ? (low ? 204 : 416) : low ? 138 : 267
  const outline=(a:number)=>radius*(.94+.046*sin(a*6.75+site.id)+.019*cos(a*26.3))
  const margin=(a:number)=>smooth((arc-Math.abs(a))/.28)
  const heightAt=(a:number)=>height*(.32+.44*sin(a*7+site.id)+.22*cos(a*15.3)+.13*sin(a*53.6))
  function emit(a:number,r:number,y:number,c:T.Color,b:number){
    pos.push(sin(a+north)*r,y,-cos(a+north)*r)
    paint.push(c.r*b,c.g*b,c.b*b)
  }
  for(let i=0;i<=steps;i++){
    const a=arc*(2*i/steps-1)
    const footing=outline(a)
    // The bright beach is on the far bank. Between it and the diver
    // the sand continues *under* the water. A raised ring here looks
    // like a breakwater, especially at the low recovery camera angle.
    const sand=sandAt(a)
    const ridge=margin(a)*(.104+.51*Math.max(.07,heightAt(a))+.09*rng())-.075
    const cove=site.id===1 ? .14*smooth((cos(a*13+sin(a*19))-.32)/.45) : 0
    const top=ridge*(1-sand)-sand*(.078+.026*cos(9*a))-cove
    const toe=footing-.34-.23*rng()
    const s=pos.length/3
    if(longIsland){
      // Two limestone shoulders flank the cove. Erode a dark notch
      // into the foot of the wall. The higher ledges lean out over
      // this notch and break into smaller steps towards the sand.
      const wall=margin(a)*smooth((Math.abs(a-.14)-.467)/.18)*(1-sand)
      const cut=Math.abs(sin(8.43*a+1.12*cos(12.7*a)+.23*sin(43*a)))
      const gap=.14+.86*smooth((cut-.02)/.32)
      const channel=islandChannel(a)
      const shelf=channel*wall*gap*(.75+.31*sin(6.22*a)+.09*cos(37*a)+.081*sin(63*a)+.22*rng())
      const reach=footing+1.6*wall*(1-cut)-.54*gap
      const lip=wall*(.43+.18*cos(23*a)+.11*rng())
      const bedrock=rock.clone().lerp(bed,sand)
      const base=Math.min(.04,top)-.14*(1-channel)-.064*(1-gap)-.091*(1-wall)
      emit(a,toe-.14-1.3*sand,-.29,bedrock,.49)
      emit(a,reach-.44,base+.056*shelf,bedrock,.66)
      emit(a,reach+.04,base+.21*shelf,bedrock,.59+.17*rng())
      emit(a,reach-lip,base+.48*shelf,bedrock,.81+.13*rng())
      emit(a,reach-.62*lip+.14*cos(41*a),base+.75*shelf,bedrock,.94+.17*rng())
      emit(a,reach+.47,base+shelf,bedrock,.91+.23*rng())
      emit(a,reach+1.75,-.26,bedrock,.63)
      if(i)for(let j=0;j<6;j++){
        const k=s+j
        idx.push(k-7,k,k+1,k-7,k+1,k-6)
      }
      continue
    }
    // The wash is evaluated on the moving water in horizon.ts. A thin
    // strip of white triangles flickered in and out of the depth buffer.
    const edge=beach ? rock.clone().lerp(bed,sand) : bed
    emit(a,toe+.05-sand*1.49,-.21-.12*sand,edge,.43)
    emit(a,footing,top*.68,edge,.67+.20*rng())
    emit(a,footing+1.15,top,edge,.88+.16*rng())
    emit(a,footing+2.13,-.17,bed,.48)
    if(i)for(const j of [0,1,2]) {
      const k=s+j
      idx.push(k-4,k,k+1,k-4,k+1,k-3)
    }
  }
  // Fracture each projecting point into facets. Generate every ring
  // around a real base below the water rather than hovering billboards.
  for(let i=0;i<(low?95:203) && kind!=='reef';i++){
    const a=(rng()-.5)*arc*1.98
    const lobe=heightAt(a)
    const sand=sandAt(a)
    const scale=longIsland?islandChannel(a):1
    if(lobe<.06 || sand>.71 || scale<=.16)continue
    const r=outline(a)-.27-rng()**2*(longIsland?2.36:1.61)
    const h=(.15+lobe*(.12+1.02*rng()))*margin(a)*(1-sand)*(longIsland?1.18*scale:1)
    const breadth=(kind==='karst'?.39:.92)*(.38+1.86*rng())*(1-.67*sand)*scale
    const slope=rng()-.5
    const offset=rng()*1.77
    for(let k=0;k<3;k++){
      const start=pos.length/3
      for(let j=0;j<7;j++){
        const theta=j*2*Math.PI/7+offset
        const reach=breadth*(k===2?.36:.72)*(.74+.47*rng())
        const level=k===0?-.31:h*(k===1?.61:1)*(.86+.27*rng()+.28*slope*sin(theta))
        emit(a+(cos(theta)*reach+k*slope*.27)/r,r+sin(theta)*reach,level,rock,.62+.41*rng())
        if(k){
          const l=start+j,m=start+(j+1)%7
          idx.push(l-7,l,m,m,m-7,l-7)
        }
        if(k===2 && j>1)idx.push(start,start+j-1,start+j)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setIndex(idx)
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('coating',new T.Float32BufferAttribute(paint,3))
  geometry.computeVertexNormals()
  // Share the tile and its mip chain with the submerged reef. From far
  // offshore a metre of ledge may be only one or two pixels high.
  const grainMap = !low && world.reefRocks?.material?.uniforms?.stone
  const mat = new T.ShaderMaterial({
    side:T.DoubleSide,
    defines:{ BAHAMAS:longIsland, BLUE_HOLE:site.id===1, ROCK_GRAIN:!!grainMap },
    uniforms:{
      t:sea.u.t,dusk:sea.u.dusk, exposure:{value:exposure},
      ...(grainMap && {stone:grainMap}),
      lensPlane:sea.u.lensPlane, mirrorPass:sea.u.mirrorPass,
    },
    vertexShader:`
      varying vec3 P,N;
      varying vec3 C;
      attribute vec3 coating;
      void main(){
        P=position; N=normal; C=coating;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:valueNoise+`
      uniform float t,dusk,exposure,mirrorPass;
      #ifdef ROCK_GRAIN
      ${limestone}
      #endif
      ${domeOptics}
      #ifdef BAHAMAS
      ${islandBearing}
      uniform sampler2D coast;
      uniform float loaded;
      uniform vec3 nearShore;
      #endif
      varying vec3 P,N;
      varying vec3 C;
      void main(){
        // The distant shore belongs only on the air side of the lens.
        // Its reflection still needs the full outline on the mirror pass.
        if(mirrorPass<.5 && lensPlane.w<.5 && domeLine(normalize(P-cameraPosition))<0.)discard;
        float toe=noise(P.xz*1.71+P.y);
        float splash=exposure*(.062+.087*sin(1.7*t-.59*P.x+.29*P.z));
        float wet=1.-smoothstep(.016,.20,P.y-splash-.076*toe);
        vec3 stone=C.rgb;
        vec3 n=normalize(N);
        if(dot(n,cameraPosition-P)<0.)n=-n;
        float key=max(.0,dot(n,normalize(vec3(-.74,.79,.39))));
        vec2 q=vec2(P.x+.74*P.z,P.y*2.3);
        float detail=noise(P.xz*12.+P.y*14.);
        float pixel=length(fwidth(P));
        float close=1.-smoothstep(.018,.11,pixel);
        float grain=noise(q*7.2+toe)+.63*mix(.5,noise(q*21.4+detail),close);
        #ifdef ROCK_GRAIN
        // Use the face as well as the smoothed normal at a fold. Preserve
        // the local mineral colour and break up the wet edge with pores.
        vec3 face=normalize(cross(dFdx(P),dFdy(P)));
        vec3 axis=normalize(mix(n,face,.56));
        vec3 pores=stoneAlbedo(P,axis);
        float fleck=clamp(dot(pores,vec3(.38,.51,.11)),.1,.9);
        float relief=mix(.34,.8,close);
        grain=mix(grain,fleck*1.62,relief);
        wet=clamp(wet+wet*(1.-wet)*(fleck-.5)*1.3,0.,1.);
        stone*=1.+relief*(fleck-.5)*.63;
        #endif
        float band=abs(fract(P.y*4.6+.38*toe+.21*detail)-.5);
        #ifdef BAHAMAS
        // Pitted limestone, dark at the splash line. Turquoise light
        // from the pool reaches the underside of the overhang.
        float hollow=noise(vec2((P.x-.82*P.z)*3.8,P.y*2.16)+.41*toe);
        float pocket=1.-smoothstep(.15,.42,hollow*.68+detail*.32);
        float broken=smoothstep(.06,.35,band+.18*(toe-.5));
        float scoured=smoothstep(.18,.86,P.y+.42*(toe-.5)+.22*(detail-.5));
        vec3 lime=mix(vec3(.39,.55,.54),vec3(1.08,1.09,1.1),scoured);
        float daylight=.61+.29*key+.13*max(0.,n.y);
        stone*=lime*daylight*(.59+.36*toe+.18*detail+.14*grain);
        stone*=.87+.13*broken-.38*pocket;
        if(loaded>.5){
          // Project the lower cliff face in the same cylindrical
          // coordinates as the atlas. The projection stays fixed in
          // world space, so the shelf has parallax when swimming.
          float a=atan(P.x,-P.z);
          float u=limestoneU(a);
          float v=nearShore.y-.011-3.76*(1.54*P.y+.28*toe-.08)/length(P.xz);
          vec3 cliff=texture2D(coast,vec2(u,1.-.25*(nearShore.x+v))).rgb;
          float join=smoothstep(.008,.19,P.y)*(1.-smoothstep(1.27,1.5,abs(a)));
          float coat=1.-.21*pocket-.15*(1.-broken)+.165*(grain-.72);
          stone=mix(stone,cliff*coat,join*.77);
        }
        float glint=.5+.5*sin(P.x*6.+3.2*P.y+1.19*t+toe*4.);
        stone+=vec3(.029,.15,.14)*max(0.,.35-n.y)*(.41+.53*glint)*(1.-scoured);
        stone*=1.-.27*wet;
        float lap=.01+.041*sin(2.32*t+.64*P.x-.39*P.z+toe)+.022*detail;
        float foam=(1.-smoothstep(.003,.07,abs(P.y-lap)))*smoothstep(.52,.99,grain);
        stone=mix(stone,vec3(.51,.77,.74),foam*.59);
        #else
        #ifdef BLUE_HOLE
        // The low reef is wet even between waves. Keep the exposed
        // crests muted as they shrink to a few pixels at the buoy.
        stone*=vec3(.85,.89,.98)*(.68+.39*key)*(.61+.27*toe+.14*detail+.18*grain);
        #else
        stone*=(.52+.63*key)*(.33+.38*toe+.44*detail+.35*grain);
        #endif
        stone*=.78+.22*smoothstep(.02,.13,band);
        stone=mix(stone,stone*vec3(.34,.46,.43),wet);
        #endif
        float haze=.27*smoothstep(30.,118.,length(P-cameraPosition));
        vec3 color=mix(stone,vec3(.65,.76,.84),haze);
        color*=mix(vec3(1.),vec3(.54,.52,.62),smoothstep(.0,.56,dusk));
        color*=mix(vec3(1.),vec3(.156,.332,.423),smoothstep(.56,1.,dusk));
        gl_FragColor=vec4(color,1.);
      }`,
  })
  const rim=mesh(scene,geometry,mat)
  rim.name='Intertidal '+kind
  rim.userData.wash=new T.Vector4(radius,north,arc,exposure)
  if(beach)rim.userData.beach=new T.Vector4(...beach)
  rim.userData.phase=site.id
  rim.layers.enable(1)
  rim.userData.sceneryMargin=.65
  return rim
}
