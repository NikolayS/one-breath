// Doryteuthis opalescens, the market squid that comes up from La Jolla's
// canyon. A slim mantle with two fins at its pointed end, a large eye on each
// side and a cone of short arms. It travels fins first, one jet after another.
import { visit } from './visitors.ts'
import * as T from 'three'
import { clamp, smooth } from './engine.ts'
import { avoid, course, giveWay, place } from './fish-motion.ts'
import { common, V } from './ocean.ts'

const { cos, hypot, max, min, PI, sin } = Math

// The tip of the mantle points along -X. Everything is in total lengths, with
// the arms stretched out: position along the body, half height, half width.
const mantle = [
  [-.5,.002,.002],[-.488,.010,.011],[-.455,.021,.023],[-.40,.034,.036],[-.315,.047,.049],
  [-.21,.056,.059],[-.09,.061,.064],[.03,.061,.064],[.11,.058,.061],[.142,.059,.062],
]
const head = [[.118,.034,.036],[.152,.036,.043],[.192,.036,.044],[.246,.021,.024]]

// `part` holds the kind of tissue and two values that run across it.
const MANTLE = 0, HEAD = 1, EYE = 2, FIN = 3, ARM = 4, COLLAR = 5

function shape(low: boolean) {
  const positions: number[] = [], parts: number[] = [], faces: number[] = []
  function point(x: number, y: number, z: number, kind: number, u: number, v: number) {
    positions.push(x, y, z)
    parts.push(kind, u, v)
    return positions.length/3 - 1
  }
  // Join two rows of points, closed into a ring or left open like a sheet.
  // Rings that follow each other towards the arms face outwards.
  function join(a: number[], b: number[], ring = true) {
    for (let i = 0; i < a.length - (ring ? 0 : 1); i++) {
      const j = (i + 1)%a.length
      faces.push(a[i], a[j], b[i], a[j], b[j], b[i])
    }
  }
  const circle = (sides: number, make: (c: number, s: number) => number) =>
    Array.from({ length: sides }, (_, k) => make(cos(2*PI*k/sides), sin(2*PI*k/sides)))
  // The collar rises to a point over the nape.
  const nape = (x: number, c: number) => x + (x > .14 ? .016*max(0, c)**3 : 0)
  function tube(kind: number, rings: number[][], sides: number, middle = 0) {
    const rows = rings.map(([x, height, width]) => circle(sides, (c, s) =>
      point(kind === MANTLE ? nape(x, c) : x, middle + height*c, width*s, kind, c, x)))
    rows.forEach((row, i) => i && join(rows[i - 1], row))
    return rows
  }
  const sides = low ? 8 : 10
  tube(MANTLE, low ? [0,2,3,4,6,8,9].map(i => mantle[i]) : mantle, sides)
  if (!low) {
    // Water enters around the neck, through the gap inside the collar.
    const [x, height, width] = mantle.at(-1)!
    join(circle(sides, (c, s) => point(nape(x, c), height*c, width*s, COLLAR, c, 1)),
      circle(sides, (c, s) => point(.126, .044*c, .046*s, COLLAR, c, 0)))
    tube(HEAD, [[.105,.016,.018],[.176,.009,.011]], 5, -.044)
  }
  tube(HEAD, low ? [head[0], head[2], head[3]] : head, low ? 6 : 8)
  for (const side of [1, -1]) {
    // A low dome under a clear cornea.
    const dome = (r: number) => circle(low ? 6 : 8, (c, s) =>
      point(.186 + .0225*r*c, -.001 + .0215*r*s*side, side*(.036 + .017*(1 - r*r)), EYE, c, r))
    const rim = dome(1), middle = point(.186, -.001, side*.053, EYE, 0, 0)
    const inner = low ? rim : dome(.6)
    if (!low) join(rim, inner)
    inner.forEach((a, i) => faces.push(middle, a, inner[(i + 1)%inner.length]))
    // Each fin is half of a wide diamond with a rounded corner.
    const steps = low ? 4 : 7, across = low ? [0, 1] : [0, .55, 1]
    let last: number[] | undefined
    for (let i = 0; i <= steps; i++) {
      const u = i/steps, x = -.494 + .29*u, girth = .064*smooth((x + .52)/.40)
      const rear = u/.54, front = (max(0, 1 - u)/.52)**.62
      const span = .146*(rear + front - Math.sqrt((rear - front)**2 + .02))/2
      const row = across.map(v => point(x + .018*v*(u - .3), .30*girth, side*(.88*girth + span*v), FIN, u, v))
      if (last) join(last, row, false)
      last = row
    }
    // Four arms on each side, held together in a cone behind the eyes.
    const lengths = [.165,.200,.222,.205]
    lengths.forEach((length, i) => {
      const a = (.24 + .86*i)*side, stations = low ? [0, 1] : [0, .5, 1]
      const arm = stations.map(u => circle(3, (c, s) => {
        const ring = .021 - .011*u, thick = .0118 - .0088*u
        return point(.238 + length*u, ring*cos(a) + thick*c, 1.1*ring*sin(a) + thick*s, ARM, cos(a), u)
      }))
      arm.forEach((row, k) => k && join(arm[k - 1], row))
    })
    // The two tentacles stay folded in and show only as a pair of clubs.
    const tentacle = (low ? [0, 1] : [0, .72, 1]).map(u => circle(3, (c, s) => {
      const thick = u > .7 && !low ? .0058*(1.25 - u)/.5 : .0036
      return point(.245 + .255*u, -.004 + thick*c, side*.0075 + thick*s, ARM, -.4, u)
    }))
    tentacle.forEach((row, k) => k && join(tentacle[k - 1], row))
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('part', new T.Float32BufferAttribute(parts, 3))
  g.setIndex(faces)
  g.computeVertexNormals()
  const normal = g.getAttribute('normal')
  parts.forEach((kind, i) => { if (i%3 === 0 && kind === FIN) normal.setXYZ(i/3, 0, 1, 0) })
  return g
}

const vertexShader = `
attribute vec3 part;
attribute float squidId;
// Girth of the mantle, phase and reach of the fins, bend of the arms.
attribute vec4 gait;
// How far the skin has flushed, and how much of the animal is in view yet.
attribute vec2 mood;
varying vec3 P,N,q,fin;
varying float variation,flush,coverage;
void main(){
  q=position;
  fin=part;
  variation=fract(.37+.618*squidId);
  flush=mood.x;
  vec3 p=q,n=normal;
  // A stiff pen in the back holds the length. Only the girth follows the jet.
  float squeeze=1.+gait.x*smoothstep(-.5,-.22,q.x);
  if(part.x<.5||part.x>4.5)p.yz*=squeeze;
  else if(part.x>2.5&&part.x<3.5){
    // Ripples run along the fins towards the arms. In a jet they fold down.
    float wave=gait.y-19.*q.x,free=part.z*part.z;
    float fold=(1.-gait.z)*part.z;
    p.yz*=mix(squeeze,1.,part.z);
    p.y+=.034*gait.z*free*sin(wave)-.034*fold;
    p.z*=1.-.20*fold;
    n=normalize(vec3(.62*gait.z*free*cos(wave),1.,.45*fold*sign(q.z)));
  }else if(part.x>3.5){
    // The arms trail. They loosen between jets and swing wide in a turn.
    float trail=part.z*part.z;
    p.yz*=1.+.55*gait.z*trail;
    p.y+=trail*(.010*sin(.5*gait.y-2.4*part.z+2.*part.y)-.012);
    p.z+=.11*gait.w*trail;
  }
  N=mat3(instanceMatrix)*n;
  P=(instanceMatrix*vec4(p,1.)).xyz;
  coverage=mood.y*smoothstep(.12,.26,distance(P,cameraPosition));
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = common + `
varying vec3 P,N,q,fin;
varying float variation,flush,coverage;
void main(){
  if(coverage<1. && hash(floor(gl_FragCoord.xy))>=coverage)discard;
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  float kind=fin.x,above=fin.y;
  bool sheet=kind>2.5&&kind<3.5;
  if(sheet&&dot(n,v)<0.)n=-n;
  float facing=max(0.,dot(n,v));
  // Sacs of pigment, crowded along the back and sparse below. Each cell of a
  // grid through the body holds one, so no seam shows anywhere.
  // The grid is turned against the body, or the spots would stand in rows.
  vec3 g=mat3(.80,.36,-.48,-.48,.86,-.16,.36,.36,.86)*q*82.+11.*variation;
  vec3 cell=floor(g),c=g-cell-.5;
  float a=hash(cell.xy+cell.z*vec2(17.,29.)),b=hash(cell.yz+cell.x*vec2(31.,13.));
  c-=.5*(vec3(a,b,fract(9.7*a+3.1*b))-.5);
  float back=sheet?.30*(1.-fin.z):smoothstep(-.75,.95,above);
  float size=(.10+.27*b*b)*(.45+.90*back)*(1.+.75*flush);
  vec3 step_=fwidth(g);
  float fine=1.-smoothstep(.20,.62,max(step_.x,max(step_.y,step_.z)));
  float spot=mix(4.6*size*size*size,smoothstep(size+.09,size-.05,length(c)),fine);
  // An open sac is spread thin, and the spots run together into one brown.
  vec3 pigment=mix(mix(vec3(.30,.115,.075),vec3(.56,.34,.12),step(.62,a)),vec3(.44,.245,.170),.7*flush);
  vec3 skin=mix(vec3(.700,.690,.645),vec3(.690,.605,.530),.8*back)*(.90+.20*noise(q.xz*vec2(34.,58.)+7.*variation));
  float glass=.40,sheen=.5,shade=1.;
  if(kind<.5){
    // Seen through the wall of the mantle: a pale gland behind, and the
    // silver-black ink sac forward.
    float gland=smoothstep(-.42,-.30,q.x)*smoothstep(-.02,-.14,q.x)*smoothstep(.75,-.1,above);
    float ink=smoothstep(-.075,-.01,q.x)*smoothstep(.105,.05,q.x)*smoothstep(.55,-.35,above);
    skin=mix(skin,vec3(.86,.83,.76),.55*gland);
    skin=mix(skin,vec3(.20,.21,.20),.62*ink);
    glass=mix(.58,.38,facing)*(1.-.45*max(gland,ink));
    // The line of the pen along the back.
    skin*=1.-.26*smoothstep(.955,.995,above);
    shade*=1.-.35*smoothstep(.134,.142,q.x)*step(above,.8);
  }else if(kind<1.5){
    glass=.16;
    skin*=.93;
    shade*=1.-.45*smoothstep(.155,.118,q.x);
  }else if(kind<2.5){
    float r=fin.z,rim=fwidth(r);
    vec3 iris=mix(vec3(.34,.62,.60),vec3(.80,.77,.52),smoothstep(-.6,.8,n.y));
    skin=mix(vec3(.010,.014,.018),iris,smoothstep(.56-rim,.56+rim,r));
    skin=mix(skin,vec3(.42,.36,.30),smoothstep(.84,.97,r));
    glass=0.;
    sheen=2.4;
    spot=0.;
  }else if(kind<3.5){
    // Thin enough to glow, but the mantle often lies right behind it.
    skin*=.88;
    glass=.36+.16*fin.z;
  }else if(kind<4.5){
    glass=mix(.18,.42,fin.z);
    shade*=.84+.16*smoothstep(0.,.25,fin.z);
  }else{
    // Open at the sides and below. Over the nape the skin bridges the gap.
    skin=mix(vec3(.20,.17,.15),skin*.92,smoothstep(.0,.75,above));
    glass=0.;
    sheen=0.;
    spot=0.;
  }
  skin=mix(skin,pigment,.86*min(1.,spot));
  skin*=mix(vec3(1.),vec3(.76,.54,.44),flush*(.30+.60*back)*step(.05,glass));
  vec3 sun=normalize(vec3(-.47,1.,-.26));
  float sky_=.5+.5*n.y,key=max(0.,dot(n,sun)),dapple=caustic(P);
  // Light passes through a fin and leaves both sides alike.
  if(sheet){sky_=.52+.2*sky_;key*=.4;}
  float patch_=sunPatch(P);
  vec3 light=vec3(.97,1.,.96)*(.40+.42*sky_*sky_+key*(.24+.18*patch_+.38*dapple));
  light+=vec3(.74,.90,.80)*(1.-sky_)*(.36+.08*patch_);
  vec3 col=skin*light;
  // Clear flesh lets the water behind it through.
  col=mix(col,deep(-v)*1.18+tint*.05,glass);
  // Wet skin, and thin plates that turn from green to rose with the angle.
  vec3 r=reflect(-v,n);
  float edge=1.-facing,glint=max(0.,dot(r,sun));
  glint*=glint; glint*=glint; glint*=glint;
  vec3 film=.5+.5*cos(6.283*(1.25*facing+.3*variation+vec3(.10,.42,.70)));
  col+=sheen*(film*.075*sky_*(.4+.6*key)+vec3(.72,.95,.88)*(.16*edge*edge*edge*sky_+.34*glint*(.4+dapple)));
  col*=shade;
  float torch=lamp(P);
  col*=mix(vec3(.96,.97,.98),vec3(.70,.82,.95),smoothstep(3.,18.,-P.y));
  col*=1.-.78*dusk;
  col+=skin*shade*torch*(.13+.13*facing*facing);
  gl_FragColor=vec4(fogMix(col,P),1.);
}`

// Metres behind the leader, to the left of it and above.
const places = [[0,0,0],[.44,.42,.11],[.60,-.36,-.10],[1.04,.10,.20],[1.22,.63,-.05]]
const pace = .52
export const squidName = 'Market squid'

// The way they come. Only the first nineteen metres are ever in sight, and the
// last marks lead back round to the start, out in the murk.
const sight = 19
const ways = {
  // Down the middle of the reserve, over the leopard shark's patrol.
  survey: [
    [-1.2,-11.5],[-1.5,-9.5],[-1.6,-7.5],[-1.35,-5.5],[-1.15,-3.5],[-1.3,-1.5],[-1.5,.5],[-1.45,2.5],[-1.2,4.5],[-1.1,6.5],
    [-1.3,8.5],[-1.5,10.5],[-3,14],[-9,16],[-15,12],[-17,2],[-15,-9],[-8,-15],[-2.5,-14.5],
  ],
  // Round the athlete on the open side of the rope, then off past the bow.
  // Every usual place of the lens lies outside this bend, and the safety diver
  // and the rays keep to the other side.
  line: [
    [1.3,-11.2],[1.6,-9.2],[1.85,-7.2],[2.0,-5.2],[2.1,-3.2],[2.05,-1.3],[1.6,.5],[.45,1.75],[-1.25,2.2],[-3.2,2.3],
    [-5.2,2.3],[-7.2,2.2],[-9.2,2.0],[-12.5,0],[-14,-5],[-12,-11],[-6,-14.5],[-.5,-13.8],
  ],
}

// A short, infrequent passage. The squid are incidental wildlife, never an
// album requirement. A fixed clock also makes the sighting repeatable in a
// replay. They keep the period of the rays and never share the water with them.
export function marketSquid(w, target: number) {
  const pod = places.map(([behind, left, above], i) => ({
    behind, left, above, start: 2.4*i, tempo: 5.7 + .5*sin(3.7*i), length: .262 - .011*i + .018*(i%2),
    flush: 0,
  }))
  const count = pod.length, geometry = shape(w.low)
  const attribute = (name: string, size: number) => {
    const a = new T.InstancedBufferAttribute(new Float32Array(size*count), size)
    a.setUsage(T.DynamicDrawUsage)
    geometry.setAttribute(name, a)
    return a
  }
  const gait = attribute('gait', 4), mood = attribute('mood', 2)
  geometry.setAttribute('squidId', new T.InstancedBufferAttribute(Float32Array.from(pod, (_, i) => i), 1))
  // As legible through the haze as the leopard sharks.
  const fog = { get value() { return (w.sea.u.fog?.value ?? .24)*.78 } }
  const mesh = new T.InstancedMesh(geometry, new T.ShaderMaterial({
    uniforms: { ...w.sea.u, fog }, vertexShader, fragmentShader, side: T.DoubleSide,
  }), count)
  mesh.name = squidName
  mesh.userData.girth = { half: [.5, .09, .15], pace: -pace, margin: .22 }
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.visible = false
  w.scene.add(mesh)

  const level = target ? -min(3.95, .5*target) : -4.05
  const way = course((target ? ways.line : ways.survey).map(([x, z]) => [x, level, z]))
  const middle = target ? (target === 15 ? 24 : 12) + 81 : 47
  const half = (sight + 1.4)/2/pace
  // The steady course. The body keeps this heading through every stroke.
  function steady(i: number, t: number, p: T.Vector3) {
    const { behind, left, above, start } = pod[i], run = sight/2 + .7 + pace*t - behind
    const curve = way.at(run, p, ahead), across = left + .07*sin(.53*t + start)
    p.x += ahead.z*across
    p.y += above + .05*sin(.41*t + 1.7*start)
    p.z -= ahead.x*across
    return { run, curve }
  }
  const matrix = new T.Matrix4(), p = V(), v = V(), ahead = V(), diver = V(), wake = V()
  const yielding = w.swimmer && giveWay(w, count, .7)
  const dt = 1/30
  let clock = NaN
  return (time: number) => {
    // On a planned dive they come with the visit, or not at all.
    const met = visit(w, 'squid')
    const t = met ? met.now : ((time - middle)%149 + 149 + 74.5)%149 - 74.5
    mesh.visible = met !== null && Math.abs(t) < half
    if (!mesh.visible) return
    const step = t - clock
    clock = t
    const body = w.player?.root.position ?? w.actor?.root.position
    yielding?.begin(t)
    pod.forEach((m, i) => {
      // The stroke is a quick squeeze and a slow refill. Speed builds while the
      // mantle empties, and the squid sinks a little as it fills again.
      const beat = m.tempo*t + m.start, jet = beat + .5*sin(beat), power = .64 + .36*sin(.37*t + 1.9*i)
      steady(i, t + dt, v)
      const { run, curve } = steady(i, t, p), seen = smooth(min(run, sight - run)/.9)
      v.sub(p)
      p.addScaledVector(ahead, -.050*power*cos(jet))
      p.y -= .008*power*cos(jet - .9)
      let turn = pace*curve, rush = 0
      if (yielding) {
        const { drift, turn: swing } = yielding.steer(i, p, v, i%2 ? 1 : -1, 1)
        turn = swing
        rush = min(1, drift.length()/.9)
        // Their skin darkens in an instant when somebody hurries towards them, and
        // pales again over seconds. A diver who floats hardly troubles them.
        const hurry = smooth(1.2*w.swimmer.v.length())
        const alarm = max(hurry*smooth(1.7 - p.distanceTo(w.swimmer.pos)), (.3 + .7*hurry)*smooth(1.5*rush - .3))
        const follow = alarm > m.flush ? 9 : .7
        m.flush += (alarm - m.flush)*(step >= 0 && step < .5 ? 1 - Math.exp(-step*follow) : 1)
      } else if (body) {
        diver.copy(body)
        wake.set(0, -(w.dive.v || 0)*dt, 0)
        turn += 2*avoid(p, v, diver, wake, { b: .7 }, 1.7)
        m.flush = smooth(1.5 - p.distanceTo(diver)/1.5)
      }
      // Fold the fins while the jet does the work.
      const thrust = max(0, cos(jet))*power
      gait.setXYZW(i, clamp(-(.105*power + .05*rush)*sin(jet), -.15, .15),
        (11.6*t + 2.1*m.start)%(4*PI), clamp(1 - .72*thrust - .5*rush, .12, 1), clamp(.55*turn, -.8, .8))
      mood.setXY(i, m.flush, seen)
      // Heavier than water, they hold the fins high and the arms low, and
      // level out while a jet carries them.
      v.y += v.length()*(.12 - .07*power*sin(jet - .4))
      place(matrix, p, v, clamp(.32*turn, -.55, .55) + .05*sin(.9*t + m.start), m.length, m.length)
      mesh.setMatrixAt(i, matrix)
    })
    mesh.instanceMatrix.needsUpdate = gait.needsUpdate = mood.needsUpdate = true
  }
}
