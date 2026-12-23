import * as T from 'three'
import { randGen, vec, mesh, valueNoise } from './ocean.ts'
import { dahabShore } from './reef-light.ts'
import { seaState } from './swell.ts'
import { smooth } from './engine.ts'

// Local scenery in front of the photographic horizon. The radius, arc
// and elevations describe the reconstruction, not navigable shorelines.
type Fringe = [radius: number, arc: number, height: number, shore: 'limestone'|'sand'|'lava'|'reef'|'karst']
const ledges: Record<number, Fringe> = {
  0: [30,1.55,.54,'sand'], 1: [42,1.44,.37,'limestone'],
  3: [90,1.08,.48,'sand'], 7: [98,1.08,1.44,'limestone'],
  9: [67,1.16,.36,'sand'], 21: [33,1.8,2.13,'karst'],
  24: [76,1.18,.88,'limestone'], 25: [77,1.15,.60,'limestone'],
  26: [110,1.04,1.48,'lava'], 27: [64,1.33,1.85,'limestone'],
  28: [80,1.11,.74,'lava'], 29: [83,1.17,1.02,'limestone'],
  32: [24,1.61,.60,'limestone'], 39: [89,1.07,1.23,'limestone'],
  40: [86,1.36,1.24,'lava'], 41: [96,1.14,.82,'lava'],
  42: [107,1.58,.18,'reef'], 43: [91,1.3,1.99,'limestone'],
  44: [74,1.15,.46,'limestone'], 45: [96,1.13,.79,'limestone'],
  47: [101,1.03,.77,'sand'],
}
const stone = { limestone: 0xb69f7d, sand: 0xdaba8a, lava: 0x524940, karst: 0x6d7066, reef: 0x658785 }
const { sin, cos } = Math
export function littoral(world) {
  const { dive: { site }, sea, scene, low } = world
  const profile = ledges[site.id]
  if (!profile) return
  const [radius, arc, height, kind] = profile
  const rng=randGen(3217+site.id*47)
  const exposure=site.fresh ? 0 : kind==='reef' ? 1 : .23 + .74*seaState(site).strength
  const north=site.id === 1 ? dahabShore : 0
  const pos: number[] = [], paint: number[] = [], idx: number[] = []
  const rock=vec(site.id===0 ? 0x756c61 : stone[kind])
  const bed=kind==='sand' ? vec(site.id===0 ? 0xeed8bb : 0xc5a781) : rock
  const steps = low ? 138 : 267
  const outline=(a:number)=>radius*(.94+.046*sin(a*6.75+site.id)+.019*cos(a*26.3))
  const margin=(a:number)=>smooth((arc-Math.abs(a))/.28)
  const heightAt=(a:number)=>height*(.32+.44*sin(a*7+site.id)+.22*cos(a*15.3)+.13*sin(a*53.6))
  function emit(a:number,r:number,y:number,c:T.Color,b:number,foam=0){
    pos.push(sin(a+north)*r,y,-cos(a+north)*r)
    paint.push(c.r*b,c.g*b,c.b*b,foam)
  }
  for(let i=0;i<=steps;i++){
    const a=arc*(2*i/steps-1)
    const footing=outline(a)
    const beach=kind==='sand' && Math.abs(a)<.62
    const top=margin(a)*(.104+(beach?.03:.51)*Math.max(.07,heightAt(a))+.09*rng())-.075
    const toe=footing-.34-.23*rng()
    const s=pos.length/3
    // The narrow, irregular wash follows the toe of the bank. It runs
    // up the rock with the wave train and drops out at the sheltered ends.
    emit(a,toe-.85,.003,bed,1,2)
    emit(a,toe,.022,bed,1,1)
    emit(a,toe+.05,-.21,bed,.43)
    emit(a,footing,top*.68,bed,.67+.20*rng())
    emit(a,footing+1.15,top,bed,.88+.16*rng())
    emit(a,footing+2.13,-.17,bed,.48)
    if(i)for(const j of [0,2,3,4]) {
      const k=s+j
      idx.push(k-6,k,k+1,k-6,k+1,k-5)
    }
  }
  // Fracture each projecting point into facets. Generate every ring
  // around a real base below the water rather than hovering billboards.
  for(let i=0;i<(low?95:203) && kind!=='reef';i++){
    const a=(rng()-.5)*arc*1.98
    const lobe=heightAt(a)
    if(lobe<.06 || (kind==='sand' && Math.abs(a)<.62))continue
    const r=outline(a)-.27-rng()**2*1.61
    const h=(.15+lobe*(.12+1.02*rng()))*margin(a)
    const breadth=(kind==='karst'?.39:.92)*(.38+1.86*rng())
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
  geometry.setAttribute('coating',new T.Float32BufferAttribute(paint,4))
  geometry.computeVertexNormals()
  const mat = new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{ t:sea.u.t,dusk:sea.u.dusk, exposure:{value:exposure}, heading:{value:north}, arc:{value:arc} },
    vertexShader:`
      varying vec3 P,N;
      varying vec4 C;
      attribute vec4 coating;
      uniform float exposure,t;
      void main(){
        P=position; N=normal; C=coating;
        if(C.a>.5){
          float surge=.54+.46*sin(t*1.7-.59*P.x+.29*P.z);
          P.y+=exposure*(2.-C.a)*(.14+.22*surge);
          P.xz-=normalize(P.xz)*surge*.46*exposure;
        }
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:valueNoise+`
      uniform float t,dusk,exposure,heading,arc;
      varying vec3 P,N;
      varying vec4 C;
      void main(){
        float a=abs(atan(P.x,-P.z)-heading);
        float toe=noise(P.xz*1.71+P.y);
        float splash=exposure*(.062+.087*sin(1.7*t-.59*P.x+.29*P.z));
        float wet=1.-smoothstep(.016,.20,P.y-splash-.076*toe);
        vec3 stone=C.rgb;
        if(C.a>.5){
          float chop=noise(P.xz*2.54+vec2(t*.82,P.y));
          float spray=exposure*(.67*toe+.44*chop+.19*sin(t*2.08+.81*P.x));
          if((C.a-1.)+.028>spray*smoothstep(.0,.24,arc-a))discard;
          stone=vec3(.84,.94,.95)*(.64+.46*chop);
        }else{
          vec3 n=normalize(N);
          if(dot(n,cameraPosition-P)<0.)n=-n;
          float key=max(.0,dot(n,normalize(vec3(-.74,.79,.39))));
          vec2 q=vec2(P.x+.74*P.z,P.y*2.3);
          float detail=noise(P.xz*12.+P.y*14.);
          float grain=noise(q*7.2+toe)+.63*noise(q*21.4+detail);
          float band=abs(fract(P.y*4.6+.38*toe+.21*detail)-.5);
          stone*=(.52+.63*key)*(.33+.38*toe+.44*detail+.35*grain);
          stone*=.78+.22*smoothstep(.02,.13,band);
          stone=mix(stone,stone*vec3(.34,.46,.43),wet);
        }
        float haze=.27*smoothstep(30.,118.,length(P-cameraPosition));
        vec3 color=mix(stone,vec3(.65,.76,.84),haze);
        color*=mix(vec3(1.),vec3(1.08,.72,.57),smoothstep(.0,.56,dusk));
        color*=mix(vec3(1.),vec3(.078,.24,.46),smoothstep(.56,1.,dusk));
        gl_FragColor=vec4(color,1.);
      }`,
  })
  const rim=mesh(scene,geometry,mat)
  rim.name='Intertidal '+kind
  rim.layers.enable(1)
  rim.userData.sceneryMargin=.65
  return rim
}
