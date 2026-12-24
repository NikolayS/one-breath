// A seasonal visitor on the seaward margin of the Avalon kelp forest.
// https://wildlife.ca.gov/Conservation/Marine/MPAs/Casino-Point
// https://www.aquariumofpacific.org/reportcard/info/giant_sea_bass
// https://spottinggiantseabass.msi.ucsb.edu/aboutBass.jsp
import * as T from 'three'
import { common } from './ocean.ts'
import { sheephead } from './sheephead.ts'

const { sin, cos, PI } = Math

function giantBass(low: boolean) {
  // Stereolepis gigas. Each station gives x, dorsal, ventral and
  // half-breadth in total lengths. Deep shoulders, a blunt upturned jaw.
  const stations = [
    [-.359,.002,-.007,.002],[-.332,.048,-.051,.027],[-.282,.056,-.063,.041],
    [-.228,.075,-.082,.055],[-.164,.111,-.099,.073],[-.105,.137,-.127,.094],
    [-.023,.163,-.159,.119],[.058,.185,-.177,.13],[.153,.19,-.181,.131],
    [.219,.185,-.173,.122],[.276,.166,-.153,.116],[.343,.131,-.135,.101],
    [.39,.081,-.121,.081],[.426,.051,-.103,.071],[.457,.043,-.081,.06],
    [.468,.035,-.067,.047],[.465,.012,-.06,.044],[.493,.022,-.046,.035],
    [.5,.009,-.032,.019],[.497,-.009,-.016,.001],
  ]
  const positions: number[] = [], fins: number[] = [], indices: number[] = []
  function sheet(kind: number, rows: number, cols: number, point: (row: number, span: number) => number[]) {
    let i = positions.length / 3
    for (let j = 0; j <= rows; j++) for (let k = 0; k <= cols; k++, i++) {
      positions.push(...point(j, k / cols))
      fins.push(kind, k / cols, j / rows)
      if (j && k) indices.push(i-cols-2, i-1, i, i-cols-2, i, i-cols-1)
    }
  }
  sheet(0, stations.length - 1, low ? 12 : 24, (j, s) => {
    const [x, high, base, w] = stations[j], a = 2 * PI * s
    return [x, .5*(high+base + (high-base)*cos(a)), w*sin(a)]
  })
  // A broad, almost squared-off tail with subtly lengthened outer rays.
  sheet(1, 16, low ? 2 : 4, (j, b) => {
    const f = j/8 - 1
    return [-.311-b*(.18+.01*f*f-.013*f**8), f*(.032+.111*b), b*.004*(j%2)]
  })
  // The two dorsal lobes join at a deep notch. The anterior spines are
  // distinct from the taller, softer rear rays. Anal fin trails beneath.
  for (const side of [1,-1]) {
    const tips = side === 1 ? [.002,.047,.085,.089,.056,.013,.062,.086,.079,.023] :
      [.002,.012,.068,.057,.009]
    sheet(2, (tips.length-1)*2, 2, (j, b) => {
      const i = Math.floor(j/2), u = j%2, k = side === 1 ? 1 : 2
      const a = stations[i+1], next = stations[i+1+u]
      const h = .5*(tips[i]+tips[i+u]) - u*(i>=5 ? .014 : .005)
      const x = .5*(a[0]+next[0]), y = .5*(a[k]+next[k])
      return [x-b*Math.min(.053-.055*x,.57*(x+.319)), y+side*(h*b-.017*(1-b)), .002*u*b]
    })
    sheet(3, 12, 3, (j, b) => {
      const f = j/12
      return [.214 - b*(.148+.086*sin(f*PI)**.69-.074*f), -.022-.039*f+b*(.035-.107*f),
        side*(.109+b*(.093+.018*sin(f*PI)))]
    })
    sheet(4, 6, 2, (j, b) =>
      [.151-.13*b+.045*j/6, -.139-b*(.04+.058*j/6), side*(.037+b*.039)])
  }
  const shape = new T.BufferGeometry()
  shape.setAttribute('position', new T.Float32BufferAttribute(positions,3))
  shape.setAttribute('fin', new T.Float32BufferAttribute(fins,3))
  shape.setIndex(indices)
  shape.computeVertexNormals()
  return shape
}

const vertexShader = `
uniform float fishTime;
attribute vec3 fin;
varying vec3 P,N,q,wing;
varying float proximity;
void main(){
  float t=fishTime;
  vec3 p=position, n=normal;
  q=p;
  wing=fin;
  proximity=smoothstep(.96,1.72,length(cameraPosition-modelMatrix[3].xyz));
  // The thick head stays almost still. The travelling wave grows past
  // the second dorsal, with a pause between bursts of tail beats.
  float stroke=t*3.07+.57*sin(.83*t);
  float drive=.58+.42*smoothstep(-.6,.75,sin(t*1.27));
  float bend=smoothstep(-.07,.59,-p.x);
  float phase=stroke+5.9*p.x;
  float beat=.101*drive*sin(phase);
  // The tangent swings across the channel in each tight turn. Lead with
  // the nose and let the tail trail around the inside of the arc.
  float steer=smoothstep(.15,.97,abs(normalize(modelMatrix[0].xyz).x));
  p.z+=bend*(beat-.114*steer)-.036*steer*smoothstep(.21,.5,p.x);
  p.x+=2.4*bend*beat*beat;
  n.x+=n.z*bend*(2.7*beat-.59*drive*cos(phase)-.31*steer);
  if(fin.x==0.){
    float breath=.5+.5*sin(3.85*t+.33*sin(.42*t));
    p.z*=1.+.046*breath*(1.-smoothstep(.0,.096,abs(p.x-.238)));
    p.y-=.008*breath*smoothstep(.35,.48,p.x)*(1.-smoothstep(-.062,.009,p.y));
  }
  if(fin.x==3.){
    float paddle=1.32*stroke+.71*sign(q.z);
    p.z+=sign(q.z)*fin.y*.028*sin(paddle);
    p.y+=.024*fin.y*cos(paddle);
  }
  N=normalize(mat3(modelMatrix)*n);
  P=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = common + `
varying vec3 P,N,q,wing;
varying float proximity;
void main(){
  if(proximity<1. && fract(dot(gl_FragCoord.xy,vec2(.443,.743)))>proximity)discard;
  vec3 v=normalize(cameraPosition-P), n=normalize(N);
  // Body rings wind inward. Keep their smooth outward normals even at
  // a grazing angle, where a per-pixel flip flashes along the belly.
  if(wing.x<.5 || dot(n,v)<0.)n=-n;
  vec3 body;
  if(wing.x>.5){
    float rays=wing.z*(wing.x==1.?16.:wing.x==2.?18.:12.);
    float rib=.5+.5*cos(6.283*rays)*(1.-smoothstep(.1,.55,fwidth(rays)));
    body=mix(vec3(.148,.157,.156),vec3(.418,.404,.375),.26*rib+.33*wing.y);
    body*=1.-.26*smoothstep(.83,.99,wing.y);
    body+=.095*(1.-smoothstep(.1,.57,wing.y));
  }else{
    vec2 p=q.xy;
    float grain=noise(p*144.);
    float cloud=noise(p*15.+.21*grain);
    body=mix(vec3(.3,.296,.29),vec3(.608,.585,.513),.51*cloud+.49*grain);
    body*=1.-.59*smoothstep(.01,.195,p.y);
    // Each flank has its own fixed constellation. Several ragged rows
    // of charcoal spots fade into the pale silver underside.
    vec2 field=p*vec2(12.9,13.8)+vec2(.32*cloud, .21*grain)+sign(q.z)*7.59;
    vec2 cell=floor(field);
    float seed=hash(cell);
    vec2 dotPos=fract(field)-.5+.42*(vec2(hash(cell+6.),hash(cell+19.))-.5);
    float spots=(1.-smoothstep(.035+.13*seed,.23+.12*seed,length(dotPos)))*step(.15,seed);
    float flank=smoothstep(-.149,-.06,p.y)*(1.-smoothstep(.174,.27,p.x));
    body*=1.-(.42+.29*seed)*spots*flank;
    body=mix(body,vec3(.704,.69,.65),.89*(1.-smoothstep(-.155,-.076,p.y-.027*cloud)));
    float lateral=p.y-.048+.55*(p.x-.083)*(p.x-.083);
    body+=.054*(1.-smoothstep(.0,.011,abs(lateral)))*flank;
    // Relief at the operculum, hinge, fleshy lips and amber eye ring.
    float gill=p.x-.218-2.83*p.y*p.y-.012*sin(p.y*29.);
    float jaw=p.y-.012+(.469-p.x)*(.15+2.43*(.469-p.x));
    float cheek=1.-smoothstep(.07,.124,abs(p.y));
    body*=1.-.51*(1.-smoothstep(.001,.012,abs(gill)))*cheek;
    body+=.089*(1.-smoothstep(.0,.014,abs(gill-.012)))*cheek;
    body*=1.-.66*(1.-smoothstep(.002,.008,abs(jaw)))*smoothstep(.32,.365,p.x);
    body+=.14*(1.-smoothstep(.0,.014,abs(jaw+.016)))*smoothstep(.365,.437,p.x);
    vec2 eye=p-vec2(.357,.057);
    float r=length(eye);
    body*=.41+.59*smoothstep(.018,.039,r);
    body=mix(body,vec3(.729,.488,.227)*(.51+grain),1.-smoothstep(.017,.021,r));
    body=mix(body,vec3(.027,.039,.053),1.-smoothstep(.01,.016,r));
    body+=.9*(1.-smoothstep(.002,.006,length(eye-vec2(.004,.006))));
  }
  vec3 sun=normalize(vec3(-.47,1.,-.26));
  float spec=pow(max(0.,dot(reflect(-v,n),sun)),26.);
  vec3 col=body*(.72+.32*n.y+.51*caustic(P)+.15*sunPatch(P));
  col+=vec3(.28,.334,.32)*spec*smoothstep(.0,.24,dot(n,v));
  col*=mix(vec3(.57,.858,.94),vec3(1.),smoothstep(.0,.71,lamp(P)))*(1.-.76*dusk);
  gl_FragColor=vec4(fogMix(col,P),1.);
}`

function seaBass(world, parent: T.Object3D, fishTime: T.IUniform<number> = { value: 0 }) {
  const bass = new T.Mesh(giantBass(world.low), new T.ShaderMaterial({
    uniforms: { ...world.sea.u, fishTime }, vertexShader, fragmentShader, side: T.DoubleSide,
  }))
  bass.name = 'Giant sea bass'
  bass.scale.setScalar(1.37)
  parent.add(bass)
  return bass
}

export function bassPortrait(world, root: T.Group) {
  // Alarm can speed up a subject's stroke without speeding up the caustics.
  const clock = { value: 0 }
  seaBass(world, root, clock)
  return (t: number) => { clock.value = t }
}

export function casinoLife(world) {
  const bass = seaBass(world, world.scene, world.sea.u.t)
  const target = world.dive.target ?? world.dive.site.max
  const patrol = sheephead(world, [6.57,4.32,5.84])
  // Cruise down the open lane and turn back at the edge of the kelp.
  // Use the tangent of the same analytic curve on a replay seek.
  return (t: number, depth: number) => {
    patrol(t, depth)
    const a = .116*(t-6.5-.51*target)+.046*sin(.81*t)
    const s = sin(a), c = cos(a)
    const x = -2.43+.82*c+.26*s, z = -5.24*s
    const d = 2.17+.744*target+.11*z+.16*sin(a*2)
    bass.position.set(x,-d,z)
    const dx = -.82*s+.26*c, dz = -5.24*c, dy = -.11*dz-.32*cos(2*a)
    bass.rotation.set(.044*sin(t*1.08)-.18*s**6,Math.atan2(-dz,dx),Math.atan2(dy,Math.hypot(dx,dz)),'YZX')
  }
}
