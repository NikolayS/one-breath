// Hypsypops rubicundus. Adult proportions, ray counts, eye and tail.
// https://biogeodb.stri.si.edu/sftep/en/thefishes/species/1624
// https://www.aquariumofpacific.org/reportcard/info/garibaldi
// https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/garibaldi
import * as T from 'three'
import { common, randGen } from './ocean.ts'
import { shoreDepth } from './habitat.ts'
import { fish, schools } from './ecology.ts'
import { frontRow } from './kelp.ts'

const { sin, cos, PI } = Math

// Nose along -X. Each station is x, dorsal line, ventral line and
// half-width, measured in total lengths. The high forehead drops into
// a small mouth. The tall compressed trunk ends in a short peduncle.
function shape(low: boolean) {
  const rings = [
    [-.475,.002,-.032,.015],[-.467,.019,-.048,.028],[-.453,.040,-.067,.040],
    [-.431,.077,-.092,.054],[-.406,.113,-.117,.068],[-.366,.154,-.146,.083],
    [-.297,.196,-.177,.099],[-.212,.220,-.198,.109],[-.121,.227,-.209,.114],
    [-.015,.217,-.207,.110],[.078,.188,-.185,.095],[.155,.146,-.147,.075],
    [.215,.103,-.106,.054],[.262,.070,-.073,.035],[.322,.055,-.054,.022],
    [.348,.008,-.008,.002],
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
    return [.292+v*(.171+.068*lobe-.047*f**10), f*(.048+.122*v), .015*v*v*sin(PI*u)]
  })
  // Continuous dorsal with raised anterior spines. The soft rays aft
  // curve around to meet the peduncle. A shorter anal fin mirrors them.
  for (const top of [true,false]) {
    const count = top ? 8 : 5
    const tips = top ? [.004,.040,.049,.054,.060,.084,.116,.102,.010] :
      [.006,.046,.094,.118,.090,.006]
    surface(top ? 2 : 3, count*(low ? 2 : 4), 1, (u,v) => {
      const i = Math.min(count-1,Math.floor(count*u)), f = count*u-i
      const k = top ? 1 : 2
      const a = rings[13-count+i], b = rings[14-count+i]
      const x = a[0]+f*(b[0]-a[0]), y = a[k]+f*(b[k]-a[k])
      const spine = top && u<.52 ? .011*sin(PI*24*u)**2 : 0
      const blend=f*f*(3-2*f)
      const height = tips[i]+blend*(tips[i+1]-tips[i])-spine*.64
      return [x+v*(.028+(top ? .094*u*u*(3-2*u) : .040+.056*u)), y+(top?1:-1)*(height*v-.022*(1-v)),
        .009*v*sin(2*PI*u)]
    })
  }
  for (const side of [-1,1]) {
    surface(4, low ? 5 : 9, low ? 2 : 3, (u,v) => {
      const fan = sin(PI*u)**.68
      return [-.195+v*(.151+.098*fan-.064*u), -.014-.052*u+v*(.057-.125*u),
        side*(.094+v*(.049+.017*fan)+.024*sin(PI*v))]
    })
    surface(5, 3, 1, (u,v) => [-.185+.085*u+v*(.165-.095*u),
      -.172-v*(.128-.088*u+.022*sin(PI*u)), side*(.046+v*.040)])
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
// Phase of the tail, effort of the stroke and bend of the body in a turn.
attribute vec4 gait;
varying vec3 P,N,q,wing;
varying float variation,coverage;
void main(){
  q=position;
  wing=fin;
  vec3 p=q, n=normal;
  variation=fract(.32+.618*fishId);
  float pace=t*(.77+.46*variation)+fishId*4.81;
  // The paired pectorals scull during a hover. The caudal fin takes over
  // as the fish gets under way, and its wave runs down the rear half.
  float thrust=gait.y;
  float phase=gait.x-6.3*p.x;
  float bend=clamp((p.x+.14)/.66,0.,1.);
  float beat=.126*thrust*sin(phase);
  p.z+=bend*bend*beat;
  p.x-=bend*bend*2.7*beat*beat;
  n.x-=n.z*bend*(3.03*beat-.794*bend*thrust*cos(phase));
  // Head and tail both swing to the inside of a turn.
  float arc=p.x+.09;
  p.z+=.5*gait.z*arc*arc;
  p.x-=.5*gait.z*gait.z*arc*arc*arc*step(0.,arc);
  n.x-=n.z*gait.z*arc;
  if(fin.x==4.){
    // Slow sweep and quick recovery. Propagate the twist out to the
    // free edge, rotating normals with the blade so the light travels.
    float scull=pace*9.1+.46*sign(p.z)-1.15*fin.z+.36*sin(1.86*pace);
    float push=.5+.5*sin(scull+.31*sin(scull));
    float angle=sign(q.z)*(.51*push-.093+.17*(fin.y-.5))*(1.12-.62*thrust);
    mat2 stroke=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    vec2 root=vec2(-.195,sign(q.z)*.094);
    p.xz=root+stroke*(p.xz-root);
    n.xz=stroke*n.xz;
    p.y+=fin.z*.031*cos(scull);
  }
  if(fin.x==2.||fin.x==3.){
    // The soft rays ripple from front to back. The spines settle as the
    // tail takes over and rise again while the fish holds station.
    float rear=smoothstep(-.16,.2,p.x);
    float ripple=pace*7.3-15.*p.x+(fin.x==3.?1.9:0.);
    p.z+=fin.z*rear*.019*sin(ripple);
    n.x+=n.z*fin.z*rear*.28*cos(ripple);
    float settle=fin.z*thrust*(1.-.55*rear);
    p.x+=.026*settle;
    p.y-=(fin.x==2.?.017:-.010)*settle;
  }
  if(fin.x==0.){
    float breathe=sin(7.*pace);
    p.z*=1.+.042*breathe*(1.-smoothstep(.0,.085,abs(p.x+.205)));
    p.y+=.003*breathe*(1.-smoothstep(-.47,-.421,p.x));
  }
  if(fin.x==6.)n=normalize(vec3((q.x+.343)*28.-.23,(q.y-.048)*31.+.11,sign(q.z)));
  N=normalize(mat3(instanceMatrix)*n);
  P=(instanceMatrix*vec4(p,1.)).xyz;
  // Only the parts about to touch the lens dissolve.
  coverage=smoothstep(.15,.27,distance(P,cameraPosition));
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
  float sunGlint=0., web=0.;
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
    float count=wing.x==2.?34.:wing.x==4.?20.:26.;
    float u=wing.y*count+.22*wing.z*sin(wing.y*4.8)+.10*grain;
    float legible=1.-smoothstep(.14,.6,fwidth(u));
    float rays=(.5+.5*cos(6.283*u))*legible+.5*(1.-legible);
    float margin=smoothstep(.72,1.,wing.z);
    // The web between the rays is thinner toward the edge. Light from the
    // far side warms it, and a narrow pale hem outlines the open fin.
    skin*=mix(vec3(1.),vec3(1.02,1.10,1.12),wing.z);
    skin*=.86+.20*rays+.06*grain;
    web=(.35+.65*wing.z)*(1.-.45*rays);
    skin=mix(skin,vec3(1.,.63,.30),.20*margin);
    skin*=.70+.30*smoothstep(.0,.22,wing.z);
  } else {
    vec2 p=q.xy;
    float back=smoothstep(.017,.22,p.y);
    skin=mix(skin,vec3(1.,.665,.339),.71*(1.-smoothstep(-.214,-.045,p.y)));
    skin*=vec3(1.,1.-.192*back,1.)*(1.-.194*back);
    // Staggered rows of overlapping scales and a short lateral line.
    float arc=p.y-.095+.91*(p.x+.092)*(p.x+.092);
    float mottling=noise(vec2(p.x*13.,p.y*19.)+.31*variation)-.5;
    vec2 at=vec2(p.x*36.,arc*41.)+.13*mottling+.04*grain;
    float detail=1.-smoothstep(.22,.85,max(fwidth(at.x),fwidth(at.y)));
    float shoulder=smoothstep(-.272,-.127,p.x)*(1.-smoothstep(.14,.199,abs(p.y)));
    vec2 cell=vec2(at.x+floor(at.y)*.5,at.y);
    vec2 f=fract(cell)-.5;
    float r=f.x+.68*f.y*f.y;
    float ridge=smoothstep(.21,.38,r)*(1.-smoothstep(.38,.5,r));
    skin*=1.+.12*grain+.119*mottling+shoulder*detail*(.085*ridge-.055*smoothstep(-.42,-.16,-r)*step(r,.21)+.050*(hash(floor(cell))-.5));
    skin*=1.-.063*shoulder*(1.-smoothstep(.0,.005,abs(arc)));
    sunGlint=.063*ridge*shoulder*detail;
    float gill=p.x+.223+2.1*p.y*p.y-.019*sin(p.y*18.);
    float cheek=1.-smoothstep(.096,.169,abs(p.y));
    skin*=1.-cheek*(.24*(1.-smoothstep(.0,.007,abs(gill)))+.15*smoothstep(-.001,.004,gill)*(1.-smoothstep(.004,.030,gill)));
    skin*=1.+.07*cheek*(1.-smoothstep(.0,.02,abs(gill+.018)));
    float socket=length(p-vec2(-.343,.048));
    skin*=.68+.32*smoothstep(.026,.047,socket);
    skin*=1.-.53*(1.-smoothstep(.002,.006,length(p-vec2(-.415,.018))));
    float lip=abs(p.y+.022+.22*(p.x+.47));
    float mouth=1.-smoothstep(-.438,-.418,p.x);
    skin*=1.+mouth*(.16*(1.-smoothstep(.006,.017,lip))-.66*(1.-smoothstep(.0008,.0042,lip)));
  }
  vec3 sun=normalize(vec3(-.47,1.,-.26));
  float key=max(0.,dot(n,sun)), above=.5+.5*n.y;
  float sky=max(0.,reflect(-v,n).y);
  float spec=pow(max(0.,dot(reflect(-v,n),sun)),24.)*smoothstep(.02,.34,dot(n,v));
  float patch_=sunPatch(P), dapple=caustic(P);
  // Sun and sky from above, a weaker blue-green return from the water
  // below. The far side of each thin fin still passes some of the sun.
  vec3 light=vec3(1.,.98,.95)*(.43+.42*above*above+key*(.33+.22*patch_+.44*dapple));
  light+=vec3(.66,.90,.98)*(1.-above)*(.33+.07*patch_);
  light+=vec3(1.,.93,.80)*web*(.16+.40*max(0.,-dot(n,sun)))*(.7+.6*patch_);
  float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
  vec3 col=skin*light+vec3(.52,.68,.62)*(.15*spec*(.5+dapple)+sunGlint*(.4+.6*above)+.105*rim*(.35+.65*above)+.07*sky*sky);
  float depthLoss=smoothstep(3.,18.,-P.y);
  vec3 water=mix(vec3(.99,.94,.96),vec3(.67,.78,.94),depthLoss);
  col*=mix(water,vec3(1.),smoothstep(.0,.71,lamp(P)))*(1.-.78*dusk);
  gl_FragColor=vec4(fogMix(col,P),1.);
}`

export function garibaldiMesh(world,count:number) {
  const geo = shape(world.low)
  // The visibility pass preserves source IDs when compacting instances.
  geo.setAttribute('fishId',new T.InstancedBufferAttribute(Float32Array.from({length:count},(_,i)=>i),1))
  const gait = new T.InstancedBufferAttribute(new Float32Array(4*count),4)
  gait.setUsage(T.DynamicDrawUsage)
  geo.setAttribute('gait',gait)
  const fish = new T.InstancedMesh(geo,new T.ShaderMaterial({
    uniforms:world.sea.u, vertexShader, fragmentShader, side:T.DoubleSide,
  }),count)
  fish.name = 'Garibaldi'
  // This mesh faces the other way, with the snout along -X.
  fish.userData.girth = { half: [.5, .3, .16], pace: -.25, margin: .32 }
  fish.frustumCulled = false
  fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
  world.scene.add(fish)
  return fish
}

// They hold a patch of rock or kelp and rest in a crevice at night. There is
// neither on the sand of the Shores. These are boulders and fingers of
// sandstone clear of the scuba divers' way, and how far above the bed a fish
// stays there, over the top of the stone.
const rock: Record<number, number[][]> = {
  30: [[.55,4.35,1.05]],
  39: [[1.95,-1.97,1.05],[-5.7,-2.6,2.3]],
  70: [[.6,-2.8,1.75],[-1.05,-2.6,1.6],[0,4.85,2.3]],
}
// Metres between a fish and the frond that it keeps to, on the side of the
// line, and how far from the line it can still be told from the leaves.
const beside = .95, visible = 6.3
function stations(world): number[][] {
  const { site, target = 10 } = world.dive
  if (site.id === 31 || (world.sea.u.dusk?.value ?? 0) > .7) return []
  const park = site.id === 39, count = schools[site.id][2]
  if (world.zone == null) {
    const shoreFloor = (x:number,z:number) => world.shoreFloor?.(x,z) ?? site.max
    const low = rock[site.id].map(([x,z,up]) => [x,z,shoreFloor(x,z)-up])
    if (site.id === 70) return low
    // The others stay with the front row of the forest, one above another.
    const row = frontRow(world.dive,shoreFloor), n = 7-low.length, deepest = park ? target-3 : site.max-.9
    return [...low,...Array.from({length:n}, (_,i) => {
      const depth = 3.6+(deepest-3.6)*i/(n-1), tall = row.filter(frond => frond.top < depth), [x,z] = tall[i%3].at(depth)
      const away = Math.hypot(x,z+.49), share = Math.min(away-beside,visible)/away
      return [x*share,(z+.49)*share-.49,depth]
    })]
  }
  // Photo swims cross the whole park. Leave room in the channel for the sea
  // bass on both legs of its patrol.
  const span = park ? target-1.96 : site.max-2.55
  return Array.from({length:count}, (_,i) => {
    const d = 1.34+span*i/(count-1)
    if (i===2 || i===6 || i===9) return [1.95,-1.97,d]
    return [park && i>=7 ? -4.72 : -2.22-.63*(i%3),[-.69,2.26,-2.09,.81][i%4],d]
  })
}

export function territories(world) {
  const { site } = world.dive, survey = world.zone != null
  const rng = randGen(3974+site.id)
  const [, , , min, max] = fish.garibaldi
  return stations(world).map(([x,z,level], index) => {
    const reach = .37+.16*rng(), sweep = .64+.18*rng()
    const b = rng(), side = index%2 ? -1 : 1
    const start = index*2.49+1.34*b
    const rate = .327+.165*rng()
    const bed = (x:number,z:number) => world.shoreFloor?.(x,z) ?? (world.zone===3 ? shoreDepth(x,z) : site.max)
    // Near a line, clear the highest ground on the whole way round.
    const floor = survey ? bed(x,z) : Math.min(...Array.from({length:8}, (_,k) => bed(x+reach*cos(k*PI/4),z+sweep*sin(k*PI/4))))
    const center = Math.min(level,floor-(survey ? 1.46 : 1.05),site.id===70 ? floor : site.max-.38)
    const bearing = (t:number, cycle = start+t*rate) => cycle+.23*sin(cycle*2)+.1*sin(t*.62+start)
    const swum = new Float64Array(65)
    for (let i=1; i<65; i++) swum[i] = swum[i-1]+Math.hypot(reach*sin((i-.5)*PI/32),sweep*cos((i-.5)*PI/32))*PI/32
    return {
      index, b, length: min+(max-min)*(.32+.68*rng()),
      // Metres covered along the circuit, to keep the tail in step.
      travelled(t:number) {
        const laps = bearing(t)/(2*PI), whole = Math.floor(laps), f = (laps-whole)*64, i = Math.min(63,Math.floor(f))
        return whole*swum[64]+swum[i]+(f-i)*(swum[i+1]-swum[i])
      },
      path(t:number,p:T.Vector3) {
        // Speed up through the crossing, pause at a territory boundary
        // and angle down to inspect the substrate before returning.
        const cycle = start+t*rate
        const a = bearing(t,cycle)
        const dip = .5+.5*cos(cycle*1.55+b*6.28)
        return p.set(x+reach*cos(a),-center+.087*sin(1.23*cycle)-.103*dip**4,
          z+side*sweep*sin(a)+.058*sin(2.3*a))
      },
    }
  })
}
