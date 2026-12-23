// Semicossyphus pulcher on the rocky side of La Jolla. Body profile,
// dimorphism and the white chin follow Monterey Bay Aquarium's species guide.
// https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/california-sheephead
import * as T from 'three'
import { common } from './ocean.ts'

const { PI, sin, cos } = Math

function wrasse(low: boolean) {
  // From the narrow caudal peduncle through the shoulder to the lips.
  // x, dorsal line, ventral line and half-width in body lengths.
  const sections = [
    [-.374, .007, -.014, .002], [-.342, .054, -.061, .031], [-.275, .057, -.062, .039],
    [-.184, .1, -.095, .054], [-.062, .139, -.129, .078], [.061, .155, -.157, .09],
    [.159, .167, -.162, .094], [.235, .174, -.151, .087], [.293, .164, -.14, .075],
    [.355, .128, -.113, .064], [.398, .056, -.095, .051], [.448, .007, -.08, .037],
    [.473, -.009, -.062, .027], [.491, -.012, -.045, .018], [.493, -.025, -.027, .001],
  ]
  const xyz: number[] = [], fin: number[] = [], faces: number[] = []
  function grid(rows: number, cols: number, kind: number, point: (a: number, b: number) => number[]) {
    let i = xyz.length / 3
    for (let j = 0; j <= rows; j++) for (let k = 0; k <= cols; k++, i++) {
      xyz.push(...point(j, k / cols))
      fin.push(kind, k / cols)
      if (j && k) faces.push(i-cols-2, i-1, i, i-cols-2, i, i-cols-1)
    }
  }
  grid(sections.length - 1, low ? 12 : 20, 0, (j, b) => {
    const [x, top, bottom, width] = sections[j], a = 2 * PI * b
    return [x, .5 * (top + bottom + (top - bottom) * cos(a)), width * sin(a)]
  })
  // Rounded, paddle-shaped tail and a long unbroken spiny dorsal fin.
  grid(14, 3, 1, (j, b) => {
    const f = j / 7 - 1
    return [-.307 - b * (.194 - .032*f*f), f * (.043 + .082*b), .006*sin(j*PI/3)*b]
  })
  for (const side of [-1, 1]) {
    const end = side > 0 ? 7 : 5
    grid(2 * (end - 1), 2, 2, (j, b) => {
      const i = Math.floor(j / 2) + 1, u = j / (2 * (end - 1))
      const [x, y] = [0, side > 0 ? 1 : 2].map(k =>
        .5 * (sections[i][k] + sections[i + j % 2][k]))
      const h = .066 * sin(PI * u) ** .55 + (j % 2) * .009
      return [x - b * (.027 + .054*(1-u)), y + side * (h*b - .019*(1-b)), 0]
    })
    grid(8, 3, 3, (j, b) => {
      const f = j / 8
      return [.217 - b * (.127+.056*sin(f*PI)), -.014 - b*(.117*f-.031), side*(.071+b*.066)]
    })
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('fin', new T.Float32BufferAttribute(fin, 2))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return geometry
}

const vertexShader = `
uniform float t;
attribute vec2 fin;
varying vec3 P,N,q;
varying vec2 edge;
varying float proximity;
flat varying float male;
void main(){
  male=gl_InstanceID==0?1.:0.;
  proximity=smoothstep(.54,.89,length(cameraPosition-instanceMatrix[3].xyz));
  vec3 p=position;
  q=p;
  edge=fin;
  float offset=float(gl_InstanceID)*2.37;
  float stroke=t*6.77+offset+.65*sin(t*1.47+offset);
  float bend=smoothstep(.0,.53,-p.x);
  float beat=sin(stroke+p.x*5.7);
  p.z+=bend*.113*beat;
  p.x+=bend*.032*beat*beat;
  // Females have a less pronounced forehead hump.
  p.y-=(1.-male)*.04*smoothstep(.03,.14,p.y)*smoothstep(.19,.31,p.x);
  if(fin.x>2.5){
    float row=stroke*1.36+sign(p.z)*.58;
    p.z+=sign(p.z)*fin.y*.053*sin(row);
    p.y+=fin.y*.035*cos(row);
  }
  vec3 n=normal;
  n.x+=n.z*.34*bend*beat;
  N=normalize(mat3(instanceMatrix)*n);
  P=(instanceMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = common + `
varying vec3 P,N,q;
varying vec2 edge;
varying float proximity;
flat varying float male;
void main(){
  if(proximity<1. && fract(dot(gl_FragCoord.xy,vec2(.443,.743)))>proximity)discard;
  vec3 v=normalize(cameraPosition-P);
  vec3 n=normalize(N);
  if(dot(n,v)<0.) n=-n;
  float flank=1.-smoothstep(.16,.19,abs(q.x-.052+.16*q.y));
  vec3 charcoal=vec3(.069,.084,.1);
  vec3 body=mix(vec3(.56,.287,.264),mix(charcoal,vec3(.87,.227,.115),flank),male);
  if(edge.x>.5){
    float rays=sin((q.y+q.x*.26)*290.);
    body=mix(body,charcoal,.53)*(.72+.28*rays);
  }else{
    float chin=smoothstep(.229,.37,q.x)*(1.-smoothstep(-.032,.004,q.y+.29*(.44-q.x)));
    body=mix(body,vec3(.86,.815,.71),chin);
    float lip=abs(q.y+.029-.065*(q.x-.49));
    body*=1.-.75*(1.-smoothstep(.001,.006,lip))*smoothstep(.393,.469,q.x);
    float gill=abs(q.x-.216-q.y*q.y*3.);
    body*=1.-.37*(1.-smoothstep(.002,.012,gill))*(1.-smoothstep(.06,.12,abs(q.y)));
    float eye=length(q.xy-vec2(.346,.054));
    body=mix(body,vec3(.74,.234,.08),1.-smoothstep(.016,.021,eye));
    body=mix(body,vec3(.021,.018,.017),1.-smoothstep(.007,.013,eye));
    body+=.88*(1.-smoothstep(.001,.004,length(q.xy-vec2(.35,.059))));
    float scale=sin(134.*q.x+2.2*sin(213.*q.y));
    body*=.96+.057*scale;
  }
  vec3 sun=normalize(vec3(-.47,1.,-.26));
  float spec=pow(max(.0,dot(reflect(-v,n),sun)),28.);
  vec3 col=body*(.69+.25*n.y+.42*caustic(P)+.2*sunPatch(P));
  col*=mix(vec3(.63,.87,.91),vec3(1.),smoothstep(.0,.71,lamp(P)))*(1.-.74*dusk);
  col+=body*lamp(P)+vec3(.31,.44,.41)*spec;
  gl_FragColor=vec4(fogMix(col,P),1.);
}`

export function sheephead(world) {
  const fish = new T.InstancedMesh(wrasse(world.low), new T.ShaderMaterial({
    uniforms: world.sea.u, vertexShader, fragmentShader, side: T.DoubleSide,
  }), 3)
  fish.name = 'California sheephead'
  fish.frustumCulled = false
  fish.instanceMatrix.setUsage(T.DynamicDrawUsage)
  world.scene.add(fish)
  const o = new T.Object3D()
  const levels = [14.51, 12.36, 15.1]
  // Independent foraging circuits. Slow at each inspection, dip the snout,
  // then resume cruising. No integration state, so replay seeks are exact.
  return (t: number, depth: number) => {
    fish.visible = depth > 2
    if (!fish.visible) return
    for (let i = 0; i < fish.count; i++) {
      const f = t*(.59 + .046*i) + 3.8*i
      const phase = 2.13*i + .73 + .235*(f-.59*sin(f))
      const a = i === 1 ? -phase : phase
      const radius = 2.16 + .8*i
      const inspect = (.5+.5*cos(f))**3
      const d = levels[i] + .82*sin(.33*f) + .77*inspect
      o.position.set(radius*cos(a), -d, -.49 + radius*sin(a))
      o.rotation.set(.096*sin(f), -a + (i === 1 ? PI/2 : -PI/2), -.1*cos(.33*f)-.49*inspect+.21*sin(f), 'YZX')
      o.scale.setScalar(i === 0 ? .59 : i === 1 ? .348 : .41)
      o.updateMatrix()
      fish.setMatrixAt(i,o.matrix)
    }
    fish.instanceMatrix.needsUpdate = true
  }
}
