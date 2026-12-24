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
    [-.475,-.012,-.029,.012],[-.462,-.002,-.042,.024],[-.45,.003,-.061,.034],
    [-.429,.049,-.087,.053],[-.409,.109,-.119,.068],[-.37,.16,-.144,.082],
    [-.297,.205,-.175,.099],[-.212,.223,-.195,.109],[-.121,.227,-.208,.115],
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
      if (j && k) {
        // The first ring of each cornea is a triangle fan.
        if (kind!==6 || k!==1) faces.push(i-cols-2, i, i-1)
        faces.push(i-cols-2, i-cols-1, i)
      }
    }
  }
  surface(0, rings.length-1, low ? 10 : 16, (u,v) => {
    const [x, high, base, width] = rings[Math.round(u*(rings.length-1))]
    return [x, (high+base+(high-base)*cos(v*2*PI))*.5, width*sin(v*2*PI)]
  })
  // Two softly rounded lobes, each borne on its own fan of rays.
  surface(1, low ? 10 : 18, 2, (u,v) => {
    const f = u*2-1, lobe = sin(f*1.94)**2
    return [.292+v*(.191+.044*lobe-.047*f**10), f*(.044+.114*v), .015*v*v*sin(PI*u)]
  })
  // Continuous dorsal with raised anterior spines. The soft rays aft
  // curve around to meet the peduncle. A shorter anal fin mirrors them.
  for (const top of [true,false]) {
    const count = top ? 8 : 5
    const tips = top ? [.004,.044,.052,.062,.075,.094,.086,.057,.008] :
      [.007,.044,.075,.084,.055,.003]
    surface(top ? 2 : 3, count*(low ? 2 : 4), 1, (u,v) => {
      const i = Math.min(count-1,Math.floor(count*u)), f = count*u-i
      const k = top ? 1 : 2
      const a = rings[13-count+i], b = rings[14-count+i]
      const x = a[0]+f*(b[0]-a[0]), y = a[k]+f*(b[k]-a[k])
      const spine = top && u<.52 ? .011*sin(PI*24*u)**2 : 0
      const blend=f*f*(3-2*f)
      const height = tips[i]+blend*(tips[i+1]-tips[i])-spine*.64
      return [x+v*(.035+.044*sin(PI*u)**2), y+(top?1:-1)*(height*v-.022*(1-v)),
        .009*v*sin(2*PI*u)]
    })
  }
  for (const side of [-1,1]) {
    surface(4, low ? 5 : 9, low ? 2 : 3, (u,v) => {
      const fan = sin(PI*u)**.68
      return [-.195+v*(.151+.098*fan-.064*u), -.014-.052*u+v*(.057-.125*u),
        side*(.094+v*(.049+.017*fan)+.024*sin(PI*v))]
    })
    surface(5, 3, 1, (u,v) => [-.165+v*(.165-.11*u),
      -.159-v*(.076+.014*u+.011*sin(PI*u)), side*(.052+v*.043)])
    // Embed a small convex cornea in the sloping cheek. Giving it real
    // relief keeps the near eye readable in a three-quarter view.
    surface(6, low?8:14, low?1:2, (u,v)=>{
      const r=.031*v
      const x=-.343+r*cos(2*PI*u), y=.048+.94*r*sin(2*PI*u)
      const j=rings.findIndex(row=>row[0]>=x), a=rings[j-1], b=rings[j]
      const section=(k:number)=>T.MathUtils.lerp(a[k],b[k],(x-a[0])/(b[0]-a[0]))
      const h=(2*y-section(1)-section(2))/(section(1)-section(2))
      const width=section(3)*Math.sqrt(1-h*h)
      return [x,y,side*(width+.012-.015*v*v)]
    })
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions,3))
  g.setAttribute('fin', new T.Float32BufferAttribute(fins,3))
  g.setIndex(faces)
  g.computeVertexNormals()
  // Close the lighting seam where the last column wraps onto the first.
  const normal = g.getAttribute('normal')
  const width=low?10:16
  const n = new T.Vector3(), other = new T.Vector3()
  for (let j=0;j<rings.length;j++) {
    const i=j*(width+1)
    n.fromBufferAttribute(normal,i).add(other.fromBufferAttribute(normal,i+width)).normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
    normal.setXYZ(i+width,n.x,n.y,n.z)
  }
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
  float thrust=.19+.81*smoothstep(-.26,.82,sin(pace*1.51)+.23*sin(pace*3.05));
  float phase=pace*12.2-6.3*p.x+.4*sin(pace*3.1);
  float bend=clamp((p.x+.14)/.66,0.,1.);
  float beat=.126*thrust*sin(phase);
  p.z+=bend*bend*beat;
  p.x-=bend*bend*2.7*beat*beat;
  n.x-=n.z*bend*(3.03*beat-.794*bend*thrust*cos(phase));
  if(fin.x==4.){
    // Slow sweep and quick recovery. Propagate the twist out to the
    // free edge, rotating normals with the blade so the light travels.
    float scull=pace*9.1+.46*sign(p.z)-1.15*fin.z+.36*sin(1.86*pace);
    float push=.5+.5*sin(scull+.31*sin(scull));
    float angle=sign(q.z)*(.51*push-.093+.17*(fin.y-.5))*(1.-.33*thrust);
    mat2 stroke=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    vec2 root=vec2(-.195,sign(q.z)*.094);
    p.xz=root+stroke*(p.xz-root);
    n.xz=stroke*n.xz;
    p.y+=fin.z*.031*cos(scull);
  }
  if(fin.x==0.){
    float breathe=sin(7.*pace);
    p.z*=1.+.042*breathe*(1.-smoothstep(.0,.085,abs(p.x+.205)));
    p.y+=.003*breathe*(1.-smoothstep(-.47,-.421,p.x));
  }
  if(fin.x==6.)n=normalize(vec3((q.x+.343)*28.-.23,(q.y-.048)*31.+.11,sign(q.z)));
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
  vec3 skin=mix(vec3(.955,.338,.074),vec3(1.,.454,.069),variation);
  float grain=noise(q.xy*149.+q.z*16.)-.5;
  float sunGlint=0.;
  if(wing.x>5.5){
    vec2 uv=(q.xy-vec2(-.343,.048))/vec2(.031,.029);
    float iris=length(uv);
    vec3 silver=mix(vec3(.123,.192,.148),vec3(.598,.653,.418),
      clamp(.49-.41*uv.y+.21*grain,.0,1.));
    skin=mix(vec3(.017,.025,.031),silver,smoothstep(.52,.655,iris));
    skin=mix(skin,vec3(.255,.158,.072),smoothstep(.79,.93,iris));
    vec3 reflected=reflect(-v,n);
    sunGlint=.22*max(0.,reflected.y)+.57*pow(max(0.,reflected.y),16.);
  } else if(wing.x>.5){
    if(dot(n,v)<0.)n=-n;
    float count=wing.x==2.?28.:wing.x==4.?15.:16.;
    float u=wing.y*count+.22*wing.z*sin(wing.y*4.8)+.14*grain;
    float rays=.5+.5*cos(6.283*u)*(1.-smoothstep(.14,.6,fwidth(u)));
    float rim=smoothstep(.72,1.,wing.z);
    // Less pigment between rays and near their tips. A blue-green
    // underwater return softens the edge of the translucent membranes.
    skin=mix(skin,vec3(.85,.52,.21),.25*wing.z);
    skin*=.934+.103*rays+.074*grain;
    skin=mix(skin,vec3(.27,.49,.444),(.075+.16*rim)*(1.-.48*rays));
    if(wing.x==4.)skin*=.82+.16*wing.z;
  } else {
    vec2 p=q.xy;
    float back=smoothstep(.017,.22,p.y);
    skin=mix(skin,vec3(1.,.665,.339),.71*(1.-smoothstep(-.214,-.045,p.y)));
    skin*=vec3(1.,1.-.192*back,1.)*(1.-.194*back);
    // Staggered rows of overlapping scales and a short lateral line.
    float arc=p.y-.095+.91*(p.x+.092)*(p.x+.092);
    float mottling=noise(vec2(p.x*13.,p.y*19.)+.31*variation)-.5;
    vec2 at=vec2(p.x*34.,arc*38.)+.16*mottling+.055*grain;
    float detail=1.-smoothstep(.22,.85,max(fwidth(at.x),fwidth(at.y)));
    float shoulder=smoothstep(-.272,-.127,p.x)*(1.-smoothstep(.14,.199,abs(p.y)));
    vec2 cell=vec2(at.x+floor(at.y)*.5,at.y);
    vec2 f=fract(cell)-.5;
    float r=f.x+.68*f.y*f.y;
    float ridge=smoothstep(.21,.38,r)*(1.-smoothstep(.38,.5,r));
    skin*=1.+.12*grain+.119*mottling+shoulder*detail*(.051*ridge+.067*(hash(floor(cell))-.5));
    skin*=1.-.063*shoulder*(1.-smoothstep(.0,.005,abs(arc)));
    sunGlint=.063*ridge*shoulder*detail;
    float gill=p.x+.223+2.1*p.y*p.y-.019*sin(p.y*18.);
    float cheek=1.-smoothstep(.096,.169,abs(p.y));
    skin*=1.-.211*cheek*(1.-smoothstep(.0,.008,abs(gill)));
    skin+=vec3(.091,.069,.032)*cheek*(1.-smoothstep(.0,.017,abs(gill+.015)));
    float socket=length(p-vec2(-.343,.048));
    skin*=.68+.32*smoothstep(.026,.047,socket);
    skin*=1.-.53*(1.-smoothstep(.002,.006,length(p-vec2(-.415,.018))));
    float lip=abs(p.y+.022+.22*(p.x+.47));
    skin*=1.-.63*(1.-smoothstep(.001,.006,lip))*(1.-smoothstep(-.446,-.408,p.x));
  }
  vec3 sun=normalize(vec3(-.47,1.,-.26));
  float key=clamp(.26+.74*dot(n,sun),0.,1.);
  float sky=max(0.,reflect(-v,n).y);
  float spec=pow(max(0.,dot(reflect(-v,n),sun)),24.)*smoothstep(.02,.34,dot(n,v));
  float light=.665+.363*key+.198*n.y+(.12+.29*key)*caustic(P)+.104*sunPatch(P);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  vec3 col=skin*light+vec3(.52,.68,.62)*(.179*spec+sunGlint+.092*rim+.098*sky*sky);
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
