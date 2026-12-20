// A scenic reconstruction for the game. The approximate saddle, roof depth and
// span use published figures. The cross sections, relief and currents are art.
import * as T from './assets/three.module.min.js'
import { V, group, mesh, common, surfaceLight, randGen } from './ocean.js'
import { clamp, smooth, mix } from './engine.js'
const { PI, sin, cos, pow } = Math
const near = 14,
  far = 40
export const archSpan = { near, far }
const tau = PI * 2
// The reef has two distinct connections. The shallow saddle is a notch
// in its crest, well above the deep arch. Only the nominal depth is sourced.
export function saddleDepth(x, along) {
  const trough = x - 1.6 * sin(.22 * along) - .64 * sin(.49 * along)
  const shoulder = smooth((Math.abs(trough) - 1.5) / 6.8)
  const lumps = .25*fault(x*.81,along*.61)+.09*fault(x*2.2,along*2.7)
  return mix(6.1 + .13*cos(along*.47),.85,shoulder) + lumps
}
// A common centreline for the rock and the swimmer. The local forward
// direction is -Z. The competition view rotates the entire reef toward the sea.
export function section(s) {
  const a = clamp((s - near) / (far - near))
  return {
    x: 1.12 * sin(a * 5.1) - 0.43 * sin(a * 9.2),
    y: -68.6 + 2.5 * smooth(a) + 0.48 * cos(a * 5),
    w: 10.9 - 0.74 * sin(PI * a) + 0.67 * cos(3 * PI * a),
    h: 13.1 - 0.48 * sin(tau * a) + 0.32 * cos(PI * a),
  }
}
// Sample fractures in the cliff's own plane. Radial bands would show
// through the reef wherever the annular grid opens into the cliff face.
function fault(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y)
  const lattice = (u, v) => {
    const a = sin(127.1 * u + 311.7 * v) * 43758.5453
    return 2 * (a - Math.floor(a)) - 1
  }
  const dx = smooth(x - i)
  return mix(
    mix(lattice(i, j), lattice(i + 1, j), dx),
    mix(lattice(i, j + 1), lattice(i + 1, j + 1), dx),
    smooth(y - j),
  )
}

// Fractured cap rock, two differently undercut shoulders and a floor that
// falls away below the player. The moving envelope fits inside this shell.
function formation(s, a, skirt, lip, outside, jitter) {
  const { x, y, w, h } = section(s)
  const side = sin(a),
    up = cos(a)
  const along = (s - near) / (far - near)
  const end = smooth((along - 0.48) / 0.42)
  const angle = a + 0.09 * sin(s * 0.39)
  const seam = (centre, width) => Math.exp(-((1 - cos(angle - centre)) / (width * width)))
  // The broken cap is nearly flat in places. It steps down at the left
  // abutment and is notched by an overhanging buttress on the seaward side.
  const ledge =
    (0.47 + 0.98 * end) * seam(-0.78, 0.14) + (0.5 + 1.19 * end) * seam(1.11, 0.18) + 0.68 * seam(-1.66, 0.11)
  const strata =
    0.49 * sin(4 * a + s * 0.46) +
    0.28 * cos(7 * a - s * 0.63) +
    0.18 * cos(15 * a + s * 0.28) * sin(1.1 * s) +
    0.125 * sin(28 * a - 1.49 * s)
  const chip = 0.079 * sin(49 * a + 3.51 * s) + 0.17 * jitter
  const relief = strata + chip - ledge
  const flare = Math.max(0, -up)
  const X =
    x +
    side * (w * (1 - 0.095 * up + 0.135 * up * up) + 4 * flare + relief + skirt * 42) +
    up * (0.76 * sin(0.34 * s) + 0.84 * end)
  const Y =
    y +
    up *
      (h * (1 + 0.423 * side * side) +
        relief +
        skirt * 64 +
        12.3 * flare * flare +
        0.56 * sin(0.51 * s + 2 * a)) +
    0.52 * sin(3 * a + 0.21 * s) +
    side * end * 1.1
  const curve = outside < 0 ? -Math.min(19, 1.35 + X * X * 0.03) : 1.32 + 0.023 * X * X
  let Z = s + 0.32 * (sin(7 * a + Y * 0.44) + jitter * 0.7)
  if (lip > 0) {
    // Outside the mouth, bedding runs across the cliff. Fade out
    // the angular displacement of the tunnel before it forms spokes.
    const exposed = smooth((skirt - .008) / .126)
    Z = mix(Z, s, exposed)
    const shelf = fault(0.19 * X + end * 9, 0.28 * Y + 0.07 * X)
    const fold = fault(0.32 * X - 0.17 * Y, 0.93 * Y + 0.12 * X + 0.45 * shelf)
    const pit = fault(0.93 * X + 0.3 * fold, 1.42 * Y - 0.23 * X)
    const terrace = fault(.104 * X + .024 * Y, .47 * Y + .052 * X + .23 * shelf)
    Z += lip * (curve + 1.34 * shelf + .68 * fold + .42 * pit + .48 * jitter +
      exposed * (.82 * terrace - .24 * jitter))
  }
  return V(X, Y > -7 ? Math.min(Y, -saddleDepth(X,Z)) : Y, -Z)
}

// A rough-capped spur between the faces. Give the shoreward edge a
// worn, stepped profile so the saddle reads in silhouette from the line.
function reefCrest(low, rock) {
  const nx=low ? 64 : 112, nz=low ? 40 : 81
  const g=new T.PlaneGeometry(1,1,nx,nz)
  const p=g.attributes.position
  const ao=new Float32Array(p.count)
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*32
    const v=p.getY(i)+.5
    const edge=9.6-.024*x*x+1.22*fault(x*.45,2)+.44*fault(x*2.54,3)
    const s=mix(edge,44+x*x*.023,smooth(v))
    const lip=1-smooth(v/.19)
    const front=lip*(1.25+.74*fault(x*.68,v*22))
    const end=smooth((v-.87)/.13)
    const d=saddleDepth(x,s)+9*lip**3+front+8*end**3
    p.setXYZ(i,x,-d,-s+.22*lip*sin(x*5+v*53))
    ao[i]=.75+.14*fault(x*2.6,s*2)+.09*cos(x*2.4)
  }
  g.setAttribute('lightAccess',new T.BufferAttribute(ao,1))
  g.computeVertexNormals()
  const top=new T.Mesh(g,rock)
  top.name='Saddle'
  return top
}

// Non-uniform spacing keeps most of the vertex budget in the overhang.
// Both mouths and both cliff faces share the same watertight ring vertices.
function rockSurface(low) {
  const geometry = new T.BufferGeometry(),
    vertices = [],
    indices = []
  const columns = low ? 100 : 168,
    runs = low ? 68 : 116,
    edge = low ? 23 : 40
  const rng = randGen(6941)
  for (let j = -edge; j <= runs + edge; j++) {
    const s = near + (far - near) * clamp(j / runs)
    const outside = (Math.min(0, j) + Math.max(0, j - runs)) / edge
    const skirt = pow(Math.abs(outside), 1.64)
    const lip = smooth(Math.abs(outside) * 5)
    const irregular = smooth((skirt - .009) / .13)
    const turn = .053 * sin(j * .28) + .031 * sin(j * .72)
    for (let i = 0; i < columns; i++) {
      const u = (i * tau) / columns
      // Vary the sampling grid on the exterior only. The route and
      // clearances inside the tunnel keep the same cross sections.
      const jitter = rng() - .5
      const a = u - 0.48 * sin(u) + irregular * (turn + .034 * sin(7*u - .48*j))
      const row = skirt * (1 + irregular * .49 * jitter / Math.max(1, Math.abs(outside) * edge))
      const p = formation(s, a, row, lip, outside, jitter)
      const k = vertices.length / 3,
        l = i === columns - 1 ? k + 1 - columns : k + 1
      vertices.push(p.x, p.y, p.z)
      if (j > -edge) indices.push(k - columns, k, l, l, l - columns, k - columns)
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  // Estimate trapped light per vertex from the two principal curvatures.
  const { position, normal } = geometry.attributes
  const occlusion = new Float32Array(position.count).fill(1)
  const p = V(),
    n = V(),
    v = V()
  for (let i = columns; i < position.count - columns; i++) {
    p.fromBufferAttribute(position, i)
    n.fromBufferAttribute(normal, i)
    const col = i % columns
    let horizon = 0
    for (const offset of [-columns, columns, col ? -1 : columns - 1, col < columns - 1 ? 1 : 1 - columns]) {
      horizon += n.dot(
        v
          .fromBufferAttribute(position, i + offset)
          .sub(p)
          .normalize(),
      )
    }
    occlusion[i] = clamp(0.77 - 0.43 * horizon, 0.14, 1.18)
  }
  geometry.setAttribute('lightAccess', new T.BufferAttribute(occlusion, 1))
  // Attach growth directly to a triangle, including on coarse mobile meshes.
  function anchor(u, f, r, q, shoulder = 0) {
    const row = edge + Math.floor(clamp(f) * runs + shoulder * edge)
    const i = ((Math.floor((u * columns) / tau) % columns) + columns) % columns
    const first = row * columns + i,
      next = row * columns + ((i + 1) % columns)
    const tri = r + q <= 1 ? [first, next, first + columns] : [next + columns, first + columns, next]
    if (r + q > 1) {
      r = 1 - r
      q = 1 - q
    }
    return V()
      .fromBufferAttribute(position, tri[0])
      .multiplyScalar(1 - r - q)
      .addScaledVector(v.fromBufferAttribute(position, tri[1]), r)
      .addScaledVector(v.fromBufferAttribute(position, tri[2]), q)
  }
  return { geometry, anchor }
}

// Small eroded colonies break the skyline at a second scale. One instanced
// draw for the entire reef. Every colony grows from the actual wall.
function colonies(low, anchor, material) {
  const seed = randGen(34615)
  const geometry = new T.IcosahedronGeometry(1, low ? 0 : 1)
  const p = geometry.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const radius = 1 + 0.21 * sin(x * 7 + y * 4) + 0.13 * cos(z * 7 - 2 * x)
    p.setXYZ(i, radius * x, radius * y, radius * z)
  }
  geometry.computeVertexNormals()
  const access = Float32Array.from({ length: p.count }, (_, i) => 0.77 + p.getY(i) * 0.27)
  geometry.setAttribute('lightAccess', new T.BufferAttribute(access, 1))
  const inner = low ? 830 : 1440,
    count = inner + (low ? 124 : 318)
  const result = new T.InstancedMesh(geometry, material, count)
  const ob = new T.Object3D()
  for (let i = 0; i < count; i++) {
    const u = (seed() - 0.5) * (i % 4 ? 3.7 : 4.8)
    let f = seed()
    if (i % 3) f = (i % 2 ? 1 : 0) + (i % 2 ? -1 : 1) * f ** 2 * 0.32
    const face = i >= inner
    const shoulder = face ? (i % 2 ? 1 : -1) * (0.17 + seed() ** 2 * 0.36) : 0
    const origin = anchor(u, face ? Number(shoulder > 0) : f, seed(), seed(), shoulder)
    const size = (0.071 + 0.31 * seed() ** 3) * (face ? 1.85 : 1)
    ob.position.copy(origin)
    ob.rotation.set(seed() * 0.6, seed() * 4, seed() * 0.9 - 0.45)
    ob.scale.set(size * (0.7 + seed()), size * (0.38 + seed()), size * (0.71 + seed()))
    ob.updateMatrix()
    result.setMatrixAt(i, ob.matrix)
  }
  result.name = 'Encrusted reef'
  return result
}

// Fine hydroid growth on the fractured lip. Each clump is a tuft of
// tapered, forked stems. Using one instanced mesh keeps it visible at scale.
function fringe(low, anchor, material) {
  const seed = randGen(7109),
    positions = [],
    indices = [],
    access = []
  function sprig(p, length, radius, tilt, direction, forks) {
    const dx = sin(direction),
      dz = cos(direction)
    const q = p.clone().addScaledVector(V(dx * sin(tilt), cos(tilt), dz * sin(tilt)), length)
    const base = positions.length / 3
    for (const [v, r, light] of [
      [p, radius, 0.6],
      [q, radius * 0.45, 1],
    ]) {
      for (let i = 0; i < 3; i++) {
        const phi = (i * tau) / 3
        positions.push(v.x + r * sin(phi), v.y, v.z + r * cos(phi))
        access.push(light)
      }
    }
    for (let i = 0; i < 3; i++) {
      const a = base + i,
        b = base + ((i + 1) % 3)
      indices.push(a, a + 3, b, b, a + 3, b + 3)
    }
    if (forks) {
      sprig(q, length * 0.69, radius * 0.52, tilt * 0.73 + 0.19, direction + 0.62, false)
      sprig(q, length * 0.61, radius * 0.47, tilt * 0.62, direction - 1.09, false)
    }
  }
  for (let j = 0; j < 5; j++) {
    sprig(V(), 0.44 + seed() * 0.39, 0.058 + 0.024 * seed(), seed() * 1.14, j * 2.4, true)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('lightAccess', new T.Float32BufferAttribute(access, 1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const count = low ? 194 : 565
  const result = new T.InstancedMesh(geometry, material, count)
  const ob = new T.Object3D()
  for (let i = 0; i < count; i++) {
    const u = (seed() - 0.5) * 4.38
    const a = u - 0.48 * sin(u)
    const f = seed() ** 2 * 0.17
    const origin = anchor(u, i % 4 ? 1 - f : f, seed(), seed())
    const height = 0.083 + seed() ** 1.9 * 0.25
    ob.position.copy(origin)
    ob.rotation.set(0.17 - seed() * 0.34, 0, PI - a + (seed() - 0.5) * 0.34)
    ob.rotateY(tau * seed())
    ob.scale.setScalar(height)
    ob.updateMatrix()
    result.setMatrixAt(i, ob.matrix)
  }
  result.name = 'Rim hydroids'
  return result
}

// The brightest part of the far water is just under the roof. Vertical
// attenuation and the shadow of the reef give the view its depth. No sky
// photograph or light shafts drawn in screen space.
const blue = `
  uniform vec3 outward;
  vec3 archOffshore(vec3 ray){
    float s=dot(cameraPosition,outward);
    float axial=dot(ray,outward);
    float across=dot(ray,cross(outward,vec3(0.,1.,0.)));
    float exitLight=smoothstep(-.52,.89,axial);
    float outdoors=smoothstep(31.,49.,s);
    float openSide=mix(.78,1.,max(exitLight,outdoors));
    float tilt=ray.y+.045*across+.011*sin(15.*across+ray.y*.4);
    float elevation=tilt+.018*(cameraPosition.y+63.);
    float reach=clamp((43.-s)/40.,.59,1.);
    float top=1.-exp(-exp(min(2.,(elevation*reach-.115)*7.9)));
    float wallShade=1.-.42*smoothstep(.018,.52,abs(across+.03))*(1.-outdoors);
    float scatter=noise(vec2(12.*across+.032*t,2.2*elevation+.016*t));
    float sheen=.85+.235*scatter+.058*noise(vec2(48.*across+.057*t,elevation*5.));
    // The cliff screens diffuse skylight from the edges of open water.
    float key=across/(1.4-tilt)+.07*axial;
    float screen=mix(.81,1.,noise(vec2(key*11.-.005*t,elevation*1.9+.01*t)));
    sheen*=mix(1.,screen*1.12,smoothstep(-.31,.16,elevation));
    float cone=exp(-1.6*across*across);
    float altitude=smoothstep(-.36,.4,elevation);
    vec3 water=vec3(.006,.021,.073)+vec3(.021,.16,.435)*altitude;
    water+=vec3(.095,.45,.69)*top*sheen;
    water+=vec3(.31,.29,.135)*smoothstep(.035,.46,elevation)*cone;
    // Broad bands survive the long path down from the sunlit surface.
    // Sample a fixed patch offshore, rather than locking the shimmer to
    // the screen. Let the lower water fall away into a uniform blue.
    vec3 crossing=cameraPosition+ray*mix(17.,31.,reach);
    float veil=sunPatch(crossing*vec3(.57,.32,.57));
    float soft=smoothstep(-.29,.39,elevation)*cone;
    water*=1.+.083*(veil-.35)*soft;
    water+=vec3(.014,.038,.045)*soft*(.3+.7*veil);
    // The distant surface only resolves into ripples looking steeply up.
    // Use the same moving water texture as the upper part of the reef.
    float window=smoothstep(.46,.89,ray.y)*outdoors;
    if(window>0.){
      vec3 ceiling=cameraPosition+ray*(-cameraPosition.y/max(.42,ray.y));
      float swell=caustic(ceiling*.27);
      water+=vec3(.063,.182,.059)*window*(.78+.51*swell);
    }
    if(water.b>.82) water.b=1.-.18*exp(-((water.b-.82)/.18));
    return water*wallShade*openSide*(1.-.81*dusk);
  }
`
const reefVertex = `
  attribute float lightAccess;
  varying float access;
  uniform vec3 outward;
  varying vec2 opening;
  varying vec3 P,N;
  void main(){
    vec4 p=vec4(position,1.);
    vec3 n=normal;
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      mat3 m=mat3(instanceMatrix);
      n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
    #endif
    P=(modelMatrix*p).xyz;
    N=normalize(mat3(modelMatrix)*n);
    access=lightAccess;
    // The outer water illuminates the arch from above and behind.
    // Interpolate the broad falloff between vertices, leaving the
    // fragment stage to resolve the porous stone and shadow edges.
    float forward=dot(P,outward);
    float across=dot(P,cross(outward,vec3(0.,1.,0.)));
    vec2 offset=vec2(across*.084,(P.y+66.)*.076);
    float band=1.-smoothstep(.77,2.28,dot(offset,offset));
    float high=1.-smoothstep(64.,90.,-P.y);
    float span=smoothstep(34.,51.,-P.y);
    opening=vec2(band*span,span*high*(.57+.43*smoothstep(10.,37.,forward)));
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`
const limestone =
  common +
  surfaceLight +
  blue +
  `
  varying vec3 P,N;
  varying float access;
  varying vec2 opening;
  uniform sampler2D stone;
  uniform float fan;
  void main(){
    // The mesh, including the saddle, ends below the interface. No
    // fragment discard here so hidden stretches can fail depth early.
    vec3 ray=normalize(P-cameraPosition);
    float range=distance(P,cameraPosition);
    vec3 n=normalize(N);
    if(dot(n,ray)>0.)n=-n;
    float along=dot(P,outward);
    float seaSide=smoothstep(23.,34.,along);
    float day=1.-.81*dusk;
    // Light from the two mouths decays independently inside the passage.
    float fromHole=exp(-max(.0,along-13.)*.14);
    float fromSea=exp(-max(.0,41.-along)*.12);
    float cave=1.-max(fromHole,fromSea);
    float holeKey=max(.0,dot(n,normalize(-outward+vec3(.0,1.45,.0))));
    float seaKey=max(.0,dot(n,normalize(outward+vec3(.0,1.27,.0))));
    float sun=holeKey*fromHole*.72+seaKey*fromSea*1.2;
    float up=clamp(.45+.55*n.y,.0,1.);
    float heightLight=exp(min(0.,(P.y+55.)*.063));
    vec3 albedo;
    if(fan<.5) {
      vec3 axes=pow(abs(n),vec3(3.6));
      axes/=max(.001,dot(axes,vec3(1.)));
      // World-space grain breaks up the tiling and crosses mesh seams.
      vec3 q=P*vec3(.124,.206,.124);
      q+=.036*sin(P.zxy*1.11+P.yzx*.69);
      vec3 texel=axes.x*texture2D(stone,q.zy).rgb+axes.y*texture2D(stone,q.zx).rgb+axes.z*texture2D(stone,q.xy).rgb;
      float grain=texture2D(stone,P.xy*.54+P.zy*.47).g;
      float mineral=noise(vec2(P.y*1.79+.15*P.x,P.z*.47+P.x*.3));
      albedo=pow(texel+.026,vec3(1.12))*(.52+1.15*grain+.39*mineral);
    } else albedo=vec3(.27,.18,.14);
    vec3 key=mix(vec3(.13,.48,.60),vec3(.13,.43,.92),seaSide);
    float graze=pow(1.-clamp(abs(dot(n,ray)),.0,1.),3.);
    vec3 lit=albedo*key*(.133+.26*up+.94*sun)*access;
    lit+=vec3(.008,.044,.099)*graze*(.25+sun)*access;
    lit*=day*(.42+.58*heightLight);
    lit+=albedo*vec3(.28,.59,.67)*(1.-smoothstep(4.,48.,-P.y))*(.53+.86*caustic(P))*day;
    // A reef viewed into the light reads in silhouette. On a close
    // sideways pass the porous surface and ledges emerge from the shade.
    float backlit=smoothstep(.3,.96,abs(dot(outward,ray)));
    float interior=1.-smoothstep(34.,42.,dot(cameraPosition,outward));
    lit*=(1.19+1.42*(1.-backlit))*(1.-.38*backlit*interior*smoothstep(3.,14.,range));
    vec3 fogColor=mix(vec3(.008,.037,.058),vec3(.006,.036,.105),seaSide);
    fogColor+=vec3(.005,.018,.052)*up*heightLight;
    fogColor*=day*(1.-.22*cave)*(1.52-.91*backlit*interior);
    vec3 trans=exp(-max(.0,range-.8)*vec3(.089,.061,.047));
    vec3 color=mix(fogColor,lit,trans);
    float reveal=opening.y*access*(.15+.52*up+.56*sun);
    float rim=opening.x*(.08+.95*graze+.28*max(.0,n.y));
    vec3 bounce=(.17+albedo)*vec3(.026,.17,.29)*reveal;
    bounce+=vec3(.011,.094,.17)*rim*access;
    color+=bounce*day*sqrt(trans);
    color+=vec3(.005,.023,.061)*day*opening.x*(1.-trans);
    color+=vec3(.001,.003,.009)*day;
    color+=lamp(P)*(albedo*.56+vec3(.009,.012,.016));
    // The inner wall is relatively bare. Reserve warm coral colour for
    // shallow ridges and let the sunlit water show through the cut.
    if(P.y>-32.){
      float upper=1.-smoothstep(5.,32.,-P.y);
      float reef=1.-smoothstep(5.7,13.8,-P.y);
      float mottle=noise(P.xz*.87+.35*P.y)+.21*noise(P.xy*7.3);
      vec3 ochre=mix(vec3(.31,.53,.42),vec3(.88,.49,.23),smoothstep(.49,.69,mottle));
      // The upper reef is a rough, sunlit face. Recover a relief normal
      // from the stone sample already in the fragment, without extra maps.
      vec3 dx=dFdx(P),dy=dFdy(P);
      vec3 a=cross(dy,n),b=cross(n,dx);
      float det=dot(dx,a);
      vec3 slope=dFdx(albedo.g)*a+dFdy(albedo.g)*b;
      vec3 relief=normalize(n-.11*sign(det)*slope/max(.000001,abs(det)));
      float exposure=max(.0,dot(relief,normalize(vec3(-.47,1.,-.26))));
      float shaft=(.18+.43*up+1.26*exposure)*(.69+.91*sunPatch(P)+.96*caustic(P));
      vec3 shelf=(albedo+.085)*ochre*shaft*access*day;
      color+=shelf*sqrt(trans)*reef*1.56;
      vec3 veil=deep(ray)*(.69+.13*up)*day;
      color=mix(color,veil,upper*(1.-exp(-.035*range)));
      color+=daylight(ray,range);
    }
    if(P.y>-1.)color=mix(openRay(ray),color,smoothstep(.16,.97,-P.y));
    gl_FragColor=vec4(color,1.);
  }
`
// Sea fans are branches grown in a mostly flat plane facing into the flow.
// Their small branches remain silhouettes against the two openings.
function fans(low, anchor) {
  const rng = randGen(7977)
  const positions = [],
    indices = []
  function branch(point, heading, basis, span, girth, angle, levels) {
    const next = point
      .clone()
      .addScaledVector(heading, cos(angle) * span)
      .addScaledVector(basis, sin(angle) * span)
    const normal = V().crossVectors(basis, heading)
    const width = basis.clone().multiplyScalar(cos(angle)).addScaledVector(heading, -sin(angle))
    const k = positions.length / 3
    for (const [v, r] of [
      [point, girth],
      [next, girth * 0.68],
    ]) {
      for (let j = 0; j < 3; j++)
        positions.push(
          ...v
            .clone()
            .addScaledVector(width, cos((tau * j) / 3) * r)
            .addScaledVector(normal, sin((tau * j) / 3) * r)
            .toArray(),
        )
    }
    for (let j = 0; j < 3; j++) {
      const here = k + j,
        after = k + ((j + 1) % 3)
      indices.push(here, after, after + 3, here, after + 3, here + 3)
    }
    if (levels <= 0) return
    for (const sign of [-1, 1]) {
      const diff = 0.23 + rng() * 0.55
      branch(
        next,
        heading,
        basis,
        span * (0.66 + 0.27 * rng()),
        girth * 0.68,
        angle * 0.76 + sign * diff,
        levels - 1,
      )
    }
  }
  // Thin lace at the openings, denser at the sunlit lip. Keep the large
  // fans sparse, and vary the plane of each colony with the local current.
  for (let i = 0; i < (low ? 26 : 52); i++) {
    const f = i % 5 ? (i % 3 ? 1 - rng() ** 2 * 0.21 : rng() ** 2 * 0.18) : rng()
    const u = (rng() - 0.5) * (i % 4 ? 3.2 : 4.5)
    const a = u - 0.48 * sin(u)
    const direction = V(-sin(a), -cos(a), 0.45 * (rng() - 0.5)).normalize()
    const pt = anchor(u, f, rng(), rng()).addScaledVector(direction, -0.043)
    const size = 0.068 + rng() ** 2 * 0.265
    branch(
      pt,
      direction,
      V(cos(a), -sin(a), 1.38 * (rng() - 0.5)).normalize(),
      size,
      0.009 + size * 0.027,
      0,
      low ? 4 : i % 2 ? 5 : 6,
    )
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.setAttribute(
    'lightAccess',
    new T.BufferAttribute(new Float32Array(positions.length / 3).fill(0.62), 1),
  )
  return geometry
}

export function archReef(w, angle = 0) {
  const { sea, scene, low } = w
  const reef = group(scene, 0, 0, 0)
  reef.rotation.y = angle
  const forward = V(-sin(angle), 0, -cos(angle))
  const rock = sea.reefMaterial()
  const outward = { value: forward }
  const uniforms = { ...rock.uniforms, outward }
  rock.uniforms = { ...uniforms, fan: { value: 0 } }
  rock.vertexShader = reefVertex
  rock.fragmentShader = limestone
  const gorgonian = new T.ShaderMaterial({
    vertexShader: reefVertex,
    fragmentShader: limestone,
    uniforms: { ...uniforms, fan: { value: 1 } },
    side: T.DoubleSide,
  })
  sea.rimMaterials?.add(gorgonian)
  const { geometry, anchor } = rockSurface(low)
  mesh(reef, geometry, rock).name = 'Arch limestone'
  if(w.dive?.site?.id===1) reef.add(reefCrest(low,rock))
  // Each colony is a watertight, outward-wound stone. Only the front
  // surface can be seen. The open reef and the fans stay two-sided.
  const crust = new T.ShaderMaterial({
    uniforms: rock.uniforms, vertexShader: reefVertex, fragmentShader: limestone, side: T.FrontSide,
  })
  sea.rimMaterials?.add(crust)
  reef.add(colonies(low, anchor, crust))
  reef.add(fringe(low, anchor, gorgonian))
  mesh(reef, fans(low, anchor), gorgonian).name = 'Sea fans'
  for (const piece of reef.children) piece.userData.sceneryMargin = .03
  if (sea.back) {
    const sky = sea.back.material
    sky.uniforms = { ...sky.uniforms, outward }
    sky.fragmentShader =
      common +
      blue +
      `
      varying vec3 P;
      void main(){
        vec3 ray=normalize(P-cameraPosition);
        gl_FragColor=vec4(mix(underwater(ray),archOffshore(ray),smoothstep(38.,56.,depth)),1.);
      }`
  }
  return reef
}
