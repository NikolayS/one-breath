// Atherinops affinis, the small silver fish of La Jolla's sandy shallows.
// Slender, with a bright band along each flank, a short spiny fin ahead of
// the soft dorsal, a long anal fin and a forked tail.
import * as T from 'three'
import { fish, schools } from './ecology.ts'
import { clamp, smooth } from './engine.ts'
import { avoid, giveWay, place } from './fish-motion.ts'
import { common, randGen, V } from './ocean.ts'

const { cos, floor, hypot, max, min, PI, sin } = Math
const lerp = T.MathUtils.lerp

// Nose along -X, in total lengths. Back, belly and half width.
const trunk = [
  [-.5,.003,-.007,.004],[-.483,.019,-.023,.017],[-.452,.034,-.040,.028],[-.405,.047,-.054,.037],
  [-.34,.058,-.066,.043],[-.25,.067,-.076,.046],[-.14,.071,-.080,.045],[-.02,.069,-.076,.041],
  [.09,.060,-.064,.034],[.19,.047,-.048,.025],[.27,.034,-.034,.016],[.325,.027,-.027,.010],[.352,.026,-.026,.004],
]

function shape(low: boolean) {
  const rings = low ? [0,2,4,6,7,8,9,11,12].map(i => trunk[i]) : trunk
  const sides = low ? 6 : 8
  const positions: number[] = [], parts: number[] = [], faces: number[] = []
  rings.forEach(([x, back, belly, width], j) => {
    for (let k = 0; k < sides; k++) {
      const a = 2*PI*k/sides
      positions.push(x, (back + belly + (back - belly)*cos(a))/2, width*sin(a))
      parts.push(0, cos(a), 0)
      if (!j) continue
      const i = j*sides + k, l = j*sides + (k + 1)%sides
      faces.push(i - sides, i, l - sides, l - sides, i, l)
    }
  })
  // Fins are single sheets, seen from both sides. The second and third
  // values of `part` run along the fin and out to its free edge.
  function sheet(kind: number, points: number[][], triangles: number[]) {
    const first = positions.length/3
    for (const [x, y, z, u, v] of points) {
      positions.push(x, y, z)
      parts.push(kind, u, v)
    }
    faces.push(...triangles.map(i => first + i))
  }
  for (const s of [1, -1]) sheet(1, [[.335,.0,0,.5,0],[.338,s*.026,0,.4,0],[.415,s*.069,0,.2,.55],[.5,s*.104,0,0,1],[.446,s*.012,0,.8,.8]],
    [0,1,2, 0,2,4, 2,3,4])
  sheet(2, [[-.052,.067,0,0,0],[-.012,.110,0,.4,1],[.034,.062,0,1,0]], [0,1,2])
  sheet(2, [[.066,.060,0,0,0],[.098,.113,0,.2,1],[.186,.052,0,1,.4],[.178,.046,0,1,0]], [0,1,2, 0,2,3])
  sheet(2, [[-.004,-.072,0,0,0],[.036,-.122,0,.2,1],[.186,-.054,0,1,.4],[.178,-.046,0,1,0]], [0,1,2, 0,2,3])
  for (const s of [1, -1]) {
    sheet(3, [[-.312,.026,s*.040,0,0],[-.300,-.006,s*.043,1,0],[-.186,.050,s*.070,0,1],[-.196,.010,s*.074,1,.9]], [0,1,2, 1,3,2])
    sheet(4, [[-.128,-.076,s*.014,0,0],[-.092,-.078,s*.010,1,0],[-.050,-.108,s*.032,.4,1]], [0,1,2])
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('part', new T.Float32BufferAttribute(parts, 3))
  g.setIndex(faces)
  g.computeVertexNormals()
  // The cap at the snout has no area of its own to light.
  const normal = g.getAttribute('normal')
  for (let k = 0; k < sides; k++) normal.setXYZ(k, -.93, .37*cos(2*PI*k/sides), .37*sin(2*PI*k/sides))
  return g
}

const vertexShader = `
attribute vec3 part;
attribute float fishId;
// Phase of the tail, effort of the stroke, bend of the body, spread fins.
attribute vec4 gait;
varying vec3 P,N,q,fin;
varying float variation,coverage;
void main(){
  q=position;
  fin=part;
  variation=fract(.37+.618*fishId);
  vec3 p=q,n=normal;
  // The wave grows from just behind the head to the tip of the tail. One
  // wavelength fits along the body, and a coasting fish lies nearly straight.
  float h=p.x+.5;
  float sway=.020-.082*h+.162*h*h;
  float wave=gait.x-6.1*h;
  float side=gait.y*sway*sin(wave);
  float slope=gait.y*((.324*h-.082)*sin(wave)-6.1*sway*cos(wave));
  // A turn bends the whole trunk around the inside of the curve.
  float arc=h-.40;
  side+=.5*gait.z*arc*arc;
  slope+=gait.z*arc;
  p.x-=.5*slope*side;
  p.z+=side;
  if(part.x>2.5){
    // Pectorals fold flat under power, then open to steer and slow down.
    float s=sign(q.z),open=gait.w*(part.x<3.5?1.:.55);
    float scull=open*(.62+.30*sin(.53*gait.x+1.7*s+2.*variation));
    p.z+=s*part.z*.082*scull;
    p.x-=part.z*.030*scull;
    p.y+=part.z*.018*open*sin(.53*gait.x+1.7*s+2.*variation+1.1);
    n=normalize(vec3(-.5*scull*s,.35,s));
  }else if(part.x>.5)n=vec3(0.,0.,1.);
  n=normalize(vec3(n.x-n.z*slope,n.y,n.z+n.x*slope));
  N=mat3(instanceMatrix)*n;
  P=(instanceMatrix*vec4(p,1.)).xyz;
  coverage=smoothstep(.09,.20,distance(P,cameraPosition));
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`

const fragmentShader = common + `
varying vec3 P,N,q,fin;
varying float variation,coverage;
void main(){
  // Only the parts about to touch the lens dissolve.
  if(coverage<1. && hash(floor(gl_FragCoord.xy))>coverage)discard;
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  if(dot(n,v)<0.)n=-n;
  float grain=noise(q.xy*vec2(170.,230.)+31.*variation)-.5;
  float patch_=sunPatch(P),dapple=caustic(P);
  vec3 skin;
  float mirror=0.,shade=1.,web=0.;
  if(fin.x>.5){
    float count=fin.x<1.5?13.:fin.x<2.5?10.:8.;
    float ray=.5+.5*cos(6.283*count*fin.y);
    ray=mix(.5,ray,1.-smoothstep(.15,.55,count*fwidth(fin.y)));
    skin=mix(vec3(.47,.51,.40),vec3(.60,.55,.34),fin.x<1.5?.55:.2)*(.74+.34*ray);
    skin*=1.-.34*smoothstep(.72,1.,fin.z)*step(fin.x,1.5);
    web=.62*(1.-.45*ray)*smoothstep(.02,.3,fin.z);
  }else{
    float x=q.x,w=fin.y;
    float gill=-.332+.030*w*w;
    float behind=smoothstep(-.004,.006,x-gill);
    // Olive back with a fine net of scale edges, a broad bright band from
    // the gill to the tail, and a pale belly.
    vec2 plate=vec2(x*52.,q.y*78.);
    plate.x+=.5*mod(floor(plate.y),2.);
    vec2 cell=fract(plate)-.5;
    float fine=1.-smoothstep(.25,.8,max(fwidth(plate.x),fwidth(plate.y)));
    float edge=smoothstep(.20,.46,cell.x+.7*cell.y*cell.y)*fine*behind;
    vec3 back=mix(vec3(.150,.235,.190),vec3(.225,.320,.245),.5+grain+.3*(variation-.5));
    back*=1.-.36*edge;
    vec3 flank=vec3(.545,.620,.585)*(1.+.10*grain-.14*edge);
    vec3 belly=vec3(.735,.765,.715)*(1.+.05*grain);
    float upper=smoothstep(.34,.50,w+.05*grain);
    float band=smoothstep(.02,.10,w)*(1.-smoothstep(.30,.37,w))*behind*(1.-smoothstep(.335,.352,x));
    skin=mix(mix(flank,belly,smoothstep(-.25,-.75,w)),back,upper);
    skin=mix(skin,vec3(.93,1.,.97),.88*band);
    // A thin blue-green line sits on top of the band.
    skin=mix(skin,vec3(.10,.27,.27),.62*smoothstep(.30,.36,w)*(1.-smoothstep(.40,.50,w))*behind);
    mirror=mix(.62,.10,upper)+.38*band-.30*smoothstep(-.55,-.95,w);
    // Cheek, gill cover, mouth and a large eye.
    float cheek=1.-behind;
    skin=mix(skin,mix(vec3(.72,.73,.58),back*1.25,smoothstep(.30,.55,w)),.75*cheek);
    shade*=1.-.24*smoothstep(.007,.001,abs(x-gill))*smoothstep(-1.,-.6,w)*smoothstep(.9,.4,w);
    float lip=abs(q.y+.006+.30*(x+.5));
    shade*=1.-.55*smoothstep(.0035,.0006,lip)*(1.-smoothstep(-.474,-.462,x));
    float eye=length(vec2(x+.437,(q.y-.006)*1.02));
    float rim=fwidth(eye);
    vec3 iris=mix(vec3(.80,.78,.55),vec3(.55,.60,.52),smoothstep(-.006,.014,q.y-.006));
    skin=mix(skin,iris,smoothstep(.0225+rim,.0225-rim,eye));
    skin=mix(skin,vec3(.012,.018,.022),smoothstep(.0118+rim,.0118-rim,eye));
    shade*=1.-.35*smoothstep(.006,.0,abs(eye-.0245));
    mirror*=smoothstep(.018,.026,eye);
  }
  // Sun and sky from above and a weaker return from the sand.
  vec3 sun=normalize(vec3(-.47,1.,-.26));
  float above=.5+.5*n.y,key=max(0.,dot(n,sun));
  vec3 light=vec3(.97,1.,.96)*(.38+.42*above*above+key*(.26+.20*patch_+.40*dapple));
  light+=vec3(.74,.90,.80)*(1.-above)*(.38+.08*patch_);
  vec3 col=skin*light;
  // Stacked plates in the skin work as mirrors. Level, the flank returns the
  // water beside it and nearly disappears. Rolled, it catches the surface.
  vec3 r=reflect(-v,n);
  float lift=smoothstep(.02,.72,r.y);
  vec3 beside=deep(normalize(vec3(r.x,min(r.y,.25),r.z)))*1.25+vec3(.060,.085,.075);
  vec3 bright=vec3(.80,1.,.94)*(.55+.42*patch_+.60*dapple);
  float glint=max(0.,dot(r,sun));
  glint*=glint; glint*=glint; glint*=glint;
  vec3 seen=mix(beside,bright,lift*lift)+vec3(1.,.98,.90)*glint*(.25+1.1*dapple);
  col=mix(col,seen,mirror*(.26+.46*lift));
  // The brighter side shows through the thin fins.
  col=mix(col,deep(-v)*1.12+tint*.04,web);
  col*=shade;
  float torch=lamp(P);
  col*=mix(vec3(.96,.97,.98),vec3(.70,.82,.95),smoothstep(3.,18.,-P.y));
  col*=mix(vec3(1.),vec3(1.1),smoothstep(0.,.7,torch))*(1.-.78*dusk);
  // The lamp sits beside the lens. Only plates that face it send it back.
  float flash=max(0.,dot(n,v));
  flash*=flash*flash;
  col+=skin*shade*torch*(.14+.28*mirror*flash*flash);
  gl_FragColor=vec4(fogMix(col,P),1.);
}`

// A closed course through a few marks. The curvature of a uniform cubic
// B-spline is continuous, so the fish ease into each turn and out again.
function course(marks: number[][]) {
  const n = marks.length, steps = 24*n
  // Position, heading and the signed curvature on the level, positive to the left.
  function spline(s: number, p: T.Vector3, v: T.Vector3) {
    const i = floor(s), f = s - i, g = 1 - f
    const a = marks[i%n], b = marks[(i + 1)%n], c = marks[(i + 2)%n], d = marks[(i + 3)%n]
    const mix = (j: number, wa: number, wb: number, wc: number, wd: number) => wa*a[j] + wb*b[j] + wc*c[j] + wd*d[j]
    const pa = g*g*g/6, pb = 2/3 - f*f*(1 - f/2), pd = f*f*f/6, pc = 1 - pa - pb - pd
    p.set(mix(0,pa,pb,pc,pd), mix(1,pa,pb,pc,pd), mix(2,pa,pb,pc,pd))
    const va = -g*g/2, vb = f*(1.5*f - 2), vd = f*f/2, vc = -va - vb - vd
    v.set(mix(0,va,vb,vc,vd), mix(1,va,vb,vc,vd), mix(2,va,vb,vc,vd))
    const ax = mix(0, g, 3*f - 2, 1 - 3*f, f), az = mix(2, g, 3*f - 2, 1 - 3*f, f)
    const curve = (v.z*ax - v.x*az)/hypot(v.x, v.z)**3
    v.normalize()
    return curve
  }
  // The marks are not evenly spaced. Look the parameter up by distance.
  const far = new Float64Array(steps + 1), even = new Float64Array(steps + 1), p = V(), q = V(), v = V()
  spline(0, q, v)
  for (let i = 1; i <= steps; i++, q.copy(p)) {
    spline(i*n/steps, p, v)
    far[i] = far[i - 1] + p.distanceTo(q)
  }
  const length = far[steps]
  for (let i = 1, j = 0; i <= steps; i++) {
    const s = length*i/steps
    while (j < steps - 1 && far[j + 1] < s) j++
    even[i] = (j + (s - far[j])/(far[j + 1] - far[j]))*n/steps
  }
  return {
    length,
    at(distance: number, p: T.Vector3, v: T.Vector3) {
      const s = distance/length, f = (s - floor(s))*steps, i = min(steps - 1, floor(f))
      return spline(even[i] + (f - i)*(even[i + 1] - even[i]), p, v)
    },
  }
}

// One lap around a line at (0, -.49). It swings past the seaward side, where
// the lens follows a dive, and turns once more in the water behind the
// athlete that even a narrow frame looks into.
const lap = [
  [2.6,-.75],[1.8,1.75],[.25,2.2],[-.8,2.0],[-2.65,.55],[-3.6,-2.05],[-2.45,-3.45],
  [.8,-2.45],[1.8,-3.8],[.95,-5.0],[-.8,-4.45],[-.6,-2.8],[1.65,-2.7],[2.0,-1.9],
]
const level = (high: number, low: number) => lap.map(([x, z], i) =>
  [x, -(high + low)/2 + (high - low)/2*cos(2*PI*i/lap.length), z])
const courses = {
  // The rays cross the shallow line above this level.
  shores: level(4.9,5.9),
  // Above the rock fingers and the garibaldi that hold them.
  casa: level(6.5,7.5),
  // Ahead of the player's first strokes, on the line of sight to the shark.
  // Then round behind while the rays go by, and out over the shark's patrol.
  // One lap to each visit.
  survey: [
    [1.8,-1.3],[.35,.35],[-.85,1.75],[-.05,3],[1.9,2.8],[3.9,2.4],[5.6,1.4],[6.6,-.2],[6.3,-2.1],[4.9,-3.4],[3.1,-4],[1.1,-4.1],
    [-1,-3.9],[-3,-3.6],[-5,-3.3],[-6.9,-2.7],[-8.3,-1.4],[-8.4,.5],[-7,1.7],[-5,1.5],[-3.5,.2],[-2.4,-1.6],[-.9,-3.1],[1,-3],
  ].map(([x, z], i) => [x, -3.85 - .6*cos(2*PI*(i - 2)/24), z]),
}

type Animal = {
  node: T.Object3D, index: number, squash: number, room: number, pace: number
  near: boolean, at: T.Vector3, ahead: T.Vector3
}

// Every animal large enough to scatter a shoal, in metres.
function hunters(scene: T.Scene) {
  const list: Animal[] = [], scale = V(), matrix = new T.Matrix4()
  scene.traverse(node => {
    const body = node.userData.body ?? node.userData.girth
    if (!body || node.userData.formation) return
    const crowd = node instanceof T.InstancedMesh ? node : null
    for (let index = 0; index < (crowd ? crowd.instanceMatrix.count : 1); index++) {
      crowd?.getMatrixAt(index, matrix)
      const size = crowd ? scale.setFromMatrixScale(matrix).x : node.getWorldScale(scale).x
      const half = body.half[0]*size, room = max(body.half[1], body.half[2])*size + .26
      if (half > .3) list.push({
        node, index, room, squash: room/(half + .22), pace: body.pace*size, near: false, at: V(), ahead: V(),
      })
    }
  })
  return list
}

export function topsmelt(world) {
  const { scene, sea, dive: { site } } = world
  const survey = world.zone != null, casa = site.feature === 'casa'
  const [guild, , count] = schools[site.id], [, , , small, large] = fish[guild]
  const rng = randGen(417 + site.id)
  const route = course(survey ? courses.survey : casa ? courses.casa : courses.shores)
  const pace = survey ? route.length/149 : casa ? .34 : .32

  // Fish of one size keep company, about a body length apart. The best of
  // several candidates gives an even spacing that never looks like a grid.
  const spread = Math.cbrt(count/8), spots: number[][] = []
  while (spots.length < count) {
    let best = [0,0,0], widest = -1
    for (let k = 0; k < 40; k++) {
      const a = 2*rng() - 1, b = 2*rng() - 1, c = 2*rng() - 1
      if (a*a + b*b + c*c > 1) continue
      const spot = [.62*spread*a, .35*spread*b, .25*spread*c]
      const room = min(...spots.map(s => hypot(.62*(s[0] - spot[0]), s[1] - spot[1], 1.1*(s[2] - spot[2]))))
      if (room > widest) { widest = room; best = spot }
    }
    spots.push(best)
  }
  const middle = lerp(small, large, casa ? .62 : .36)
  const members = spots.map(([behind, across, above], index) => ({
    index, behind, across, above, b: rng(), start: 2*PI*rng(), tempo: 3.1 + 1.1*rng(),
    side: rng() < .5 ? -1 : 1, length: middle*(.91 + .18*rng()),
  }))

  const geometry = shape(world.low)
  geometry.setAttribute('fishId', new T.InstancedBufferAttribute(Float32Array.from(members, m => m.index), 1))
  const gait = new T.InstancedBufferAttribute(new Float32Array(4*count), 4)
  gait.setUsage(T.DynamicDrawUsage)
  geometry.setAttribute('gait', gait)
  const mesh = new T.InstancedMesh(geometry, new T.ShaderMaterial({
    uniforms: sea.u, vertexShader, fragmentShader, side: T.DoubleSide,
  }), count)
  mesh.name = 'School'
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  scene.add(mesh)

  const dt = 1/30, matrix = new T.Matrix4(), pose = new T.Matrix4()
  const p = V(), v = V(), q = V(), nose = V(), own = V(), swimmer = V(), wake = V()
  const at = V(), ahead = V(), go = V(), aside = V(), bias = V()
  const yielding = world.swimmer && giveWay(world, count)
  let animals: Animal[]
  // Measure along the animal's own axis in units that make its body round.
  const squeeze = (r: T.Vector3, by: number) => r.addScaledVector(ahead, (by - 1)*r.dot(ahead))
  // Let the animal through. Each fish moves off the line of the encounter,
  // so the shoal opens ahead of the snout, streams past both flanks and
  // closes again behind the tail.
  function part(point: T.Vector3, { squash, room }: Animal, rate: number) {
    squeeze(aside.subVectors(point, at), squash)
    const along = aside.dot(go), length = room + max(.55, .95*rate)
    if (Math.abs(along) >= length) return
    aside.addScaledVector(go, -along)
    const reach = room + 1.05, near = 1 - aside.lengthSq()/(reach*reach)
    if (near <= 0) return
    // A fish dead ahead takes the side it already swims on, and rather goes
    // around the animal than over its back.
    const gap = room*((1 - (along/length)**2)*near)**2
    aside.add(bias).y *= .6
    point.addScaledVector(squeeze(aside.normalize(), 1/squash), gap)
  }
  return (t: number, depth: number) => {
    mesh.visible = depth < 17
    if (!mesh.visible) return
    const diver = world.swimmer?.pos ?? world.player?.root.position ?? world.actor?.root.position
    if (world.swimmer?.v) wake.copy(world.swimmer.v).multiplyScalar(dt)
    else wake.set(0, -(world.dive.v || 0)*dt, 0)
    if (diver) swimmer.copy(diver)
    // They hold their ground for a calm swimmer and give way to a fast one.
    const shy = 2.05 + 1.05*smooth(wake.length()/dt/1.2)
    yielding?.begin(t)
    animals ??= hunters(scene)
    for (const animal of animals) {
      const { node, index } = animal
      animal.near = true
      for (let n: T.Object3D | null = node; n; n = n.parent) animal.near &&= n.visible
      if (!animal.near) continue
      if (node instanceof T.InstancedMesh) node.getMatrixAt(index, pose)
      else {
        // Posed earlier in this frame, and not drawn since.
        node.updateWorldMatrix(true, false)
        pose.copy(node.matrixWorld)
      }
      animal.at.setFromMatrixPosition(pose)
      animal.ahead.setFromMatrixColumn(pose, 0).normalize()
    }
    // The shoal presses on for a few seconds, then eases. Its fish close up
    // and drift apart on their own, slower rhythm.
    const run = pace*(t + .75*sin(.4217*t + .6) + .28*sin(.9276*t))
    const rate = pace*(1 + .316*cos(.4217*t + .6) + .26*cos(.9276*t))
    const loose = 1 + .13*sin(.2530*t + 1.1)
    for (const m of members) {
      const beat = m.tempo*t + m.start, stray = .39*t + 2.3*m.start, sway = .63*t + 3.7*m.start, rise = .47*t + 5.1*m.start
      const s = run - m.behind*loose + .05*sin(stray) + .014*sin(beat)
      const speed = rate + .05*.39*cos(stray) + .014*m.tempo*cos(beat)
      const curve = route.at(s, p, v)
      const flat = hypot(v.x, v.z), lx = v.z/flat, lz = -v.x/flat
      const across = m.across*loose + .045*sin(sway)
      p.set(p.x + lx*across, p.y + m.above*loose + .035*sin(rise), p.z + lz*across)
      own.set(lx*m.across, m.above, lz*m.across)
      nose.copy(v)
      v.multiplyScalar(speed*(1 - curve*across)*dt)
      v.x += lx*.045*.63*cos(sway)*dt
      v.y += .035*.47*cos(rise)*dt
      v.z += lz*.045*.63*cos(sway)*dt
      let rush = 0, veer = 0, turn = curve*rate, bend = curve, swum = s
      if (yielding) {
        const steered = yielding.steer(m.index, p, v, m.side, .9)
        nose.copy(v).normalize()
        turn = steered.turn
        bend = turn*dt/max(.2*dt, v.length())
        swum += steered.swum
        rush = .45*steered.drift.length()
      } else if (diver) veer = avoid(p, v, swimmer, wake, m, shy)
      for (const animal of animals) {
        const { near, pace, squash } = animal
        if (!near || animal.at.distanceToSquared(p) > 16) continue
        at.copy(animal.at)
        ahead.copy(animal.ahead)
        const calm = v.length(), rate = squeeze(go.copy(v).divideScalar(dt).addScaledVector(ahead, -pace), squash).length()
        go.divideScalar(rate)
        squeeze(bias.copy(own), squash).multiplyScalar(.4)
        bias.addScaledVector(go, -bias.dot(go))
        q.copy(p).add(v)
        part(p, animal, rate)
        at.addScaledVector(ahead, pace*dt)
        part(q, animal, rate)
        v.subVectors(q, p)
        rush += max(0, v.length() - calm)/dt
      }
      const flash = m.side*max(0, sin(.47*t + 4.3*m.start))**64
      const lean = clamp(1.25*turn + .49*veer, -.6, .6) + .06*sin(1.13*t + 2.9*m.start) + .72*flash
      // About one and a half strokes to a body length, a steady beat even at
      // rest, and a coast after every burst.
      const burst = smooth((.45 - sin(beat))/1.05)
      const effort = min(1.3, (.26 + .74*burst)*(.72 + .28*rate/pace) + .8*rush)
      gait.setXYZW(m.index, (2*PI*(swum/(.66*m.length) + .32*t) + 9*m.start)%(2*PI), effort,
        clamp(bend*m.length*1.6 + .5*veer, -.7, .7), 1 - min(1, effort))
      // A fish held up almost to a stop keeps its nose on course and drifts.
      // In a hurry it slips up or down faster than its body tips.
      v.addScaledVector(nose, .17*dt)
      const tip = .7*hypot(v.x, v.z)
      v.y = tip*Math.tanh(v.y/tip)
      place(matrix, p, v, lean, m.length, m.length)
      mesh.setMatrixAt(m.index, matrix)
    }
    mesh.instanceMatrix.needsUpdate = gait.needsUpdate = true
  }
}
