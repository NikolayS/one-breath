// Hypsypops rubicundus. Adult proportions, ray counts, eye and tail.
// https://biogeodb.stri.si.edu/sftep/en/thefishes/species/1624
// https://www.aquariumofpacific.org/reportcard/info/garibaldi
// https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/garibaldi
import * as T from 'three'
import { common, randGen } from './ocean.ts'
import { shoreDepth } from './habitat.ts'
import { fish, schools } from './ecology.ts'

const { sin, cos, PI } = Math

// Nose along -X. Each station is x, dorsal line, ventral line and
// half-width, measured in total lengths. The high forehead drops into
// a small mouth. The tall compressed trunk ends in a short peduncle.
function shape(low: boolean) {
  const rings = [
    [-.475,-.019,-.027,.004],[-.461,-.006,-.043,.023],[-.45,-.005,-.053,.031],
    [-.42,.039,-.084,.053],[-.393,.096,-.119,.068],[-.353,.148,-.143,.082],
    [-.292,.19,-.175,.099],[-.212,.215,-.195,.109],[-.121,.227,-.208,.115],
    [-.011,.221,-.204,.111],[.082,.19,-.176,.094],[.158,.15,-.144,.074],
    [.219,.099,-.099,.054],[.264,.066,-.062,.034],[.326,.048,-.045,.022],
    [.348,.006,-.006,.002],
  ]
  const positions: number[] = [], fins: number[] = [], faces: number[] = []
  function surface(kind: number, rows: number, cols: number, point: (u:number, v:number) => number[]) {
    let i = positions.length/3
    for (let j=0; j<=rows; j++) for (let k=0; k<=cols; k++, i++) {
      positions.push(...point(j/rows, k/cols))
      fins.push(kind, j/rows, k/cols)
      if (j && k) faces.push(i-cols-2, i, i-1, i-cols-2, i-cols-1, i)
    }
  }
  surface(0, rings.length-1, low ? 10 : 16, (u,v) => {
    const [x, high, base, width] = rings[Math.round(u*(rings.length-1))]
    return [x, (high+base+(high-base)*cos(v*2*PI))*.5, width*sin(v*2*PI)]
  })
  // Two softly rounded lobes, each borne on its own fan of rays.
  surface(1, low ? 14 : 18, 2, (u,v) => {
    const f = u*2-1, lobe = sin(f*1.99)**2
    return [.292+v*(.181+.052*lobe-.021*f**8), f*(.044+.129*v), .004*v*sin(PI*16*u)]
  })
  // Continuous dorsal with raised anterior spines. The soft rays aft
  // curve around to meet the peduncle. A shorter anal fin mirrors them.
  for (const top of [true,false]) {
    const count = top ? 8 : 5
    const tips = top ? [.004,.044,.052,.062,.075,.094,.086,.057,.008] :
      [.007,.044,.075,.084,.055,.003]
    surface(top ? 2 : 3, count*(low ? 2 : 4), low ? 1 : 2, (u,v) => {
      const i = Math.min(count-1,Math.floor(count*u)), f = count*u-i
      const k = top ? 1 : 2
      const a = rings[13-count+i], b = rings[14-count+i]
      const x = a[0]+f*(b[0]-a[0]), y = a[k]+f*(b[k]-a[k])
      const spine = top && u<.52 ? .011*sin(PI*24*u)**2 : 0
      const height = tips[i]+f*(tips[i+1]-tips[i])-spine
      return [x+v*(.03+.051*sin(PI*u)**2), y+(top?1:-1)*(height*v-.022*(1-v)), 0]
    })
  }
  for (const side of [-1,1]) {
    surface(4, low ? 6 : 9, low ? 2 : 3, (u,v) => {
      const fan = sin(PI*u)**.68
      return [-.195+v*(.157+.086*fan-.077*u), -.013-.052*u+v*(.082-.147*u),
        side*(.094+v*(.086+.012*fan))]
    })
    surface(5, 4, 2, (u,v) => [-.165+v*(.156-.077*u), -.144-v*(.052+.056*u), side*(.052+v*.043)])
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions,3))
  g.setAttribute('fin', new T.Float32BufferAttribute(fins,3))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

const vertexShader = `
uniform float t;
attribute vec3 fin;
attribute float fishId;
varying vec3 P,N,q,wing;
varying float variation,coverage;
void main(){
  q=position;
  wing=fin;
  vec3 p=q, n=normal;
  variation=fract(.32+.618*fishId);
  float pace=t*(.77+.46*variation)+fishId*4.81;
  // The paired pectorals scull during a hover. A burst of the caudal
  // fin propagates down the rear half of the body, followed by a coast.
  float thrust=.16+.84*smoothstep(-.26,.82,sin(pace*1.51)+.23*sin(pace*3.05));
  float phase=pace*12.2+p.x*(-6.3)+.4*sin(pace*3.1);
  float bend=smoothstep(.0,.55,p.x);
  float beat=.13*thrust*sin(phase);
  p.z+=bend*beat;
  p.x-=bend*2.7*beat*beat;
  n.x-=n.z*bend*(2.3*beat-.819*thrust*cos(phase));
  if(fin.x==4.){
    float scull=pace*10.1+.72*sign(p.z)-fin.z;
    p.z+=sign(q.z)*fin.z*.042*sin(scull);
    p.y+=fin.z*.031*cos(scull);
    p.x+=fin.z*.021*cos(scull);
  }
  if(fin.x==0.) {
    p.z*=1.+.043*sin(7.*pace)*(1.-smoothstep(.0,.085,abs(p.x+.205)));
  }
  N=normalize(mat3(instanceMatrix)*n);
  P=(instanceMatrix*vec4(p,1.)).xyz;
  float lens=max(1.,.5*max(projectionMatrix[0][0],projectionMatrix[1][1]));
  float width=length(instanceMatrix[0].xyz);
  coverage=smoothstep(1.19,2.03,length(instanceMatrix[3].xyz-cameraPosition)/(width*lens));
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = common + `
varying vec3 P,N,q,wing;
varying float variation,coverage;
void main(){
  if(coverage<1. && hash(floor(gl_FragCoord.xy))>coverage)discard;
  vec3 v=normalize(cameraPosition-P), n=normalize(N);
  vec3 skin=mix(vec3(.94,.283,.029),vec3(1.,.426,.04),variation);
  if(wing.x>.5){
    if(dot(n,v)<0.)n=-n;
    float count=wing.x==2.?28.:wing.x==4.?15.:16.;
    float u=wing.y*count;
    float rays=.5+.5*cos(6.283*u)*(1.-smoothstep(.14,.6,fwidth(u)));
    float rim=smoothstep(.87,1.,wing.z);
    skin=mix(skin,vec3(.92,.51,.138),.47*wing.z);
    skin*=.79+.27*rays-.15*rim;
    if(wing.x==4.)skin*=.78+.20*wing.z;
  } else {
    vec2 p=q.xy;
    float back=smoothstep(.017,.22,p.y);
    skin=mix(skin,vec3(1.,.62,.23),.57*(1.-smoothstep(-.214,-.075,p.y)));
    skin*=vec3(1.,1.-.32*back,1.)*(1.-.16*back);
    // Staggered rows of overlapping scales and a short lateral line.
    float arc=p.y-.095+.91*(p.x+.092)*(p.x+.092);
    vec2 at=vec2(p.x*31.,arc*35.);
    float detail=1.-smoothstep(.22,.85,max(fwidth(at.x),fwidth(at.y)));
    float shoulder=smoothstep(-.231,-.15,p.x);
    vec2 cell=vec2(at.x+floor(at.y)*.5,at.y);
    vec2 f=fract(cell)-.5;
    float r=f.x+.68*f.y*f.y;
    float ridge=smoothstep(.21,.38,r)*(1.-smoothstep(.38,.5,r));
    skin*=1.+shoulder*detail*(.19*ridge+.137*(hash(floor(cell))-.65));
    skin*=1.-.14*shoulder*(1.-smoothstep(.0,.006,abs(arc)));
    float gill=p.x+.223+2.1*p.y*p.y-.019*sin(p.y*18.);
    float cheek=1.-smoothstep(.096,.169,abs(p.y));
    skin*=1.-.39*cheek*(1.-smoothstep(.001,.01,abs(gill)));
    skin+=vec3(.114,.08,.023)*cheek*(1.-smoothstep(.0,.012,abs(gill+.015)));
    float lip=abs(p.y+.022+.22*(p.x+.47));
    skin*=1.-.83*(1.-smoothstep(.001,.008,lip))*(1.-smoothstep(-.448,-.401,p.x));
    // The dark pupil sits inside a narrow green iris with a bronze rim.
    vec2 e=(p-vec2(-.351,.049))*1.19;
    float eye=length(e);
    skin*=.57+.43*smoothstep(.046,.065,eye);
    skin=mix(skin,vec3(.851,.503,.124),1.-smoothstep(.043,.049,eye));
    skin=mix(skin,vec3(.136,.362,.273),1.-smoothstep(.032,.04,eye));
    skin=mix(skin,vec3(.023,.02,.024),1.-smoothstep(.023,.029,eye));
    skin+=.9*(1.-smoothstep(.003,.011,length(e-vec2(-.011,.014))));
  }
  vec3 sun=normalize(vec3(-.47,1.,-.26));
  float spec=pow(max(0.,dot(reflect(-v,n),sun)),34.)*smoothstep(.02,.34,dot(n,v));
  float light=.81+.28*n.y+.34*caustic(P)+.13*sunPatch(P);
  vec3 col=skin*light+vec3(.38,.354,.285)*spec;
  float depthLoss=smoothstep(3.,18.,-P.y);
  vec3 water=mix(vec3(.99,.94,.96),vec3(.67,.78,.94),depthLoss);
  col*=mix(water,vec3(1.),smoothstep(.0,.71,lamp(P)))*(1.-.78*dusk);
  gl_FragColor=vec4(fogMix(col,P),1.);
}`

export function garibaldiMesh(world,count:number) {
  const geo = shape(world.low)
  // The visibility pass preserves source IDs when compacting instances.
  geo.setAttribute('fishId',new T.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i),1))
  const fish = new T.InstancedMesh(geo,new T.ShaderMaterial({
    uniforms:world.sea.u, vertexShader, fragmentShader, side:T.DoubleSide,
  }),count)
  fish.name = 'Garibaldi'
  fish.frustumCulled = false
  fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
  world.scene.add(fish)
  return fish
}

// The four areas have very different substrates. Only a pair strays
// over the sand at the Shores. Casa fish stay above the rock fingers.
function stations(world): number[][] {
  const { site, target = 10 } = world.dive
  if (site.id === 31) {
    if (world.zone === 3) return [[-3.64,2.78,4.52],[-5.62,-2.96,4.71]]
    return [[-1.48,-2.12,target+.19],[-1.77,2.12,target+.28]]
  }
  if (site.id === 70) return [
    [.74,-2.68,9.34],[-2.39,.83,9.24],[-1.14,-2.51,9.46],[2.08,-1.84,9.22],
  ]
  // The Avalon line moves seaward with a deeper announcement. Leave
  // room in the channel for the sea bass on both legs of its patrol.
  const park = site.id === 39
  const span = park ? target-1.96 : site.max-2.55
  const count = schools[site.id][2]
  return Array.from({length:count}, (_,i) => {
    const d = 1.34+span*i/(count-1)
    if (i===2 || i===6 || i===9) return [1.95,-1.97,d]
    return [park && i>=7 ? -4.72 : -2.22-.63*(i%3),[-.69,2.26,-2.09,.81][i%4],d]
  })
}

export function territories(world) {
  const { site } = world.dive
  const rng = randGen(3974+site.id)
  const [, , , min, max] = fish.garibaldi
  return stations(world).map(([x,z,level], index) => {
    const reach = .37+.16*rng(), sweep = .64+.18*rng()
    const b = rng(), side = index%2 ? -1 : 1
    const start = index*2.49+1.34*b
    const rate = .327+.165*rng()
    const floor = world.shoreFloor?.(x,z) ?? (world.zone===3 ? shoreDepth(x,z) : site.max)
    const center = Math.min(level,floor-1.46,site.max-.38,29.6)
    return {
      index, b, length: min+(max-min)*(.32+.68*rng()),
      path(t:number,p:T.Vector3) {
        // Speed up through the crossing, pause at a territory boundary
        // and angle down to inspect the substrate before returning.
        const cycle = start+t*rate
        const a = cycle+.23*sin(cycle*2)+.1*sin(t*.62+start)
        const dip = .5+.5*cos(cycle*1.55+b*6.28)
        return p.set(x+reach*cos(a),-center+.087*sin(1.23*cycle)-.103*dip**4,
          z+side*sweep*sin(a)+.058*sin(2.3*a))
      },
    }
  })
}
