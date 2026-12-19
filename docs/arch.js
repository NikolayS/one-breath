// A scenic reconstruction for the game. Only the approximate roof depth and
// span use published figures. The cross sections, relief and currents are art.
import * as T from './assets/three.module.min.js'
import { V, group, mesh, common, surfaceLight, vertex, randGen } from './ocean.js'
import { clamp, smooth } from './engine.js'
const { PI, sin, cos, pow } = Math
const near = 14,
  far = 40
export const archSpan = { near, far }
const tau = PI * 2
// A common centreline for the rock and the swimmer. The local forward
// direction is -Z. The competition view rotates the entire reef toward the sea.
export function section(s) {
  const a = clamp((s - near) / (far - near))
  return {
    x: 1.12 * sin(a * 5.1) - 0.43 * sin(a * 9.2),
    y: -68.6 + 2.5 * smooth(a) + 0.48 * cos(a * 5),
    w: 8.1 - 1.08 * sin(PI * a) + 0.51 * cos(3 * PI * a),
    h: 13.1 - 0.48 * sin(tau * a) + 0.32 * cos(PI * a),
  }
}
function relief(s, a) {
  return (
    1 +
    0.042 * sin(a * 5.0 + s * 0.47) +
    0.058 * cos(3 * a + s * 0.33) +
    0.018 * sin(17 * a - 0.65 * s) * cos(s * 1.83)
  )
}
// The outer rows roll back over the lip into the surrounding two cliff faces.
// Each sector closes on the first vertex, so the silhouette has no seams.
function rockSurface(low) {
  const geometry = new T.BufferGeometry(),
    vertices = [],
    indices = []
  const columns = low ? 70 : 132,
    runs = low ? 52 : 102,
    edge = low ? 32 : 65
  const rng = randGen(6941)
  for (let j = -edge; j <= runs + edge; j++) {
    const s = near + (far - near) * clamp(j / runs)
    const outside = Math.max(-j, j - runs, 0) / edge
    const skirt = pow(outside, 1.64)
    const { x, y, w, h } = section(s)
    for (let i = 0; i < columns; i++) {
      const a = (i * tau) / columns
      const ripple = relief(s, a) + 0.014 * (rng() - 0.5) + 0.009 * sin(29 * a + s * 3.6)
      const side = sin(a),
        up = cos(a)
      const X = x + side * (ripple * w * (1 - 0.18 * up) + skirt * 42)
      const Y = y + up * (h * ripple + skirt * 64)
      const lip = smooth(outside * 5)
      const curve = j < 0 ? -Math.min(19, 1.35 + X * X * 0.03) : 1.32 + 0.023 * X * X
      const Z =
        s +
        curve * lip +
        (0.27 + 0.85 * lip) * (0.45 * sin(7 * a + Y * 0.44) + rng() - 0.5) +
        lip * (0.65 * cos(0.71 * X + 0.3 * Y) + 0.29 * cos(3.7 * X - 1.6 * Y))
      const k = vertices.length / 3,
        l = i === columns - 1 ? k + 1 - columns : k + 1
      vertices.push(X, Y, -Z)
      if (j > -edge) indices.push(k - columns, k, l, l, l - columns, k - columns)
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

// Light at the far end and a dimmer shaft inside the hole. The bright part
// of the view is sky behind actual rock, visible from either side of the arch.
const blue = `
  uniform vec3 outward;
  vec3 offshore(vec3 ray){
    float cone=dot(ray,outward);
    float seaSide=smoothstep(32.,46.,dot(cameraPosition,outward));
    float day=1.-.73*dusk;
    float horizontal=smoothstep(-.6,.61,ray.y);
    vec3 dark=vec3(.002,.013,.044);
    float opening=mix(.66,1.02,smoothstep(-.58,.73,cone))+.14*seaSide;
    vec3 sea=mix(dark,vec3(.012,.42,.80),horizontal);
    float surface=pow(max(.0,ray.y),2.);
    sea+=vec3(.086,.49,.37)*surface;
    float fan=dot(ray,cross(outward,vec3(0.,1.,0.)))/max(.15,1.18-ray.y);
    float beam=pow(noise(vec2(23.*fan+.07*t,.034*t+ray.y*.23))*.72+.42*noise(vec2(76.*fan-.05*t,.08*t)),3.);
    float shimmer=noise(vec2(125.*fan+.18*t,ray.y*.44+.16*t));
    sea+=beam*vec3(.045,.19,.21)*horizontal*(.55+.72*shimmer);
    return (dark+sea*opening)*day;
  }
`
const limestone =
  common +
  surfaceLight +
  blue +
  `
  varying vec3 P,N;
  uniform sampler2D stone;
  uniform float fan;
  void main(){
    if(P.y>-.025) discard;
    vec3 ray=normalize(P-cameraPosition);
    float range=distance(P,cameraPosition);
    vec3 n=normalize(N);
    if(dot(n,ray)>0.)n=-n;
    float along=dot(P,outward);
    float cave=smoothstep(12.,22.,along)*(1.-smoothstep(31.,42.,along));
    float side=smoothstep(22.,32.,along);
    float sun=max(0.,dot(n,normalize(outward*(side*2.-1.)+vec3(.0,1.26,.0))));
    float glancing=pow(max(0.,1.-abs(dot(n,ray))),2.);
    vec3 albedo;
    if(fan<.5) {
      vec3 axes=pow(abs(n),vec3(3.));
      axes/=max(.01,dot(axes,vec3(1.)));
      vec3 texel=axes.x*texture2D(stone,P.zy*.27).rgb+axes.y*texture2D(stone,P.zx*.27).rgb+axes.z*texture2D(stone,P.xy*.27).rgb;
      float grain=texture2D(stone, P.xy*1.87+P.zy*.81).r;
      float ledges=noise(vec2(P.y*3.+.22*P.x,P.z*.85));
      albedo=(texel*.9+.12)*(.48+.68*grain+.26*ledges);
    } else albedo=vec3(.31,.20,.11);
    vec3 key=mix(vec3(.15,.45,.57),vec3(.18,.65,.88),side);
    float up=clamp(.47+.48*n.y,0.,1.);
    vec3 reflected=albedo*(.091+sun*.65+.15*up)*key+vec3(.018,.055,.072)*glancing;
    float bounce=.22+.65*abs(dot(outward,n))+.28*up;
    reflected+=albedo*bounce*vec3(.028,.11,.18);
    reflected*=mix(.82,1.,side);
    reflected*=1.-.71*cave;
    reflected+=albedo*vec3(.18,.39,.49)*(1.-smoothstep(4.,54.,-P.y))*(.53+.86*caustic(P));
    reflected*=1.-.82*dusk;
    vec3 scatter=mix(deep(ray)*.43,offshore(ray)*.44,side);
    float transmission=exp(-max(0.,range-1.)*.055);
    vec3 color=mix(scatter*(1.-.72*cave),reflected,transmission);
    // Lift the foot of the tone curve to retain texture on the dark walls.
    color=mix(color,pow(max(color,vec3(.0)),vec3(.86,.80,.79)),smoothstep(30.,55.,-P.y));
    float waterline=smoothstep(.2,4.,-P.y);
    if(P.y>-4.)color=mix(openRay(ray),color,waterline);
    gl_FragColor=vec4(color,1.);
  }
`
// Sea fans are branches grown in a mostly flat plane facing into the flow.
// Their small branches remain silhouettes against the two openings.
function fans(low) {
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
  for (let i = 0; i < (low ? 15 : 34); i++) {
    const s = near + 1 + rng() * (far - near - 2)
    const a = (0.35 + rng() * 1.48) * (i % 2 === 0 ? 1 : -1)
    const { x, y, w, h } = section(s),
      r = relief(s, a)
    const direction = V(-sin(a), -cos(a), 0).normalize()
    const pt = V(x + w * r * sin(a) * (1 - 0.18 * cos(a)), y + h * r * cos(a), -s).addScaledVector(
      direction,
      -0.19,
    )
    branch(
      pt,
      direction,
      V(cos(a), -sin(a), 0.3 * (rng() - 0.5)).normalize(),
      0.26 + rng() * 0.44,
      0.029,
      0,
      low ? 4 : 6,
    )
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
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
  rock.fragmentShader = limestone
  const gorgonian = new T.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: limestone,
    uniforms: { ...uniforms, fan: { value: 1 } },
    side: T.DoubleSide,
  })
  mesh(reef, rockSurface(low), rock, 0, 0, 0).name = 'Arch limestone'
  mesh(reef, fans(low), gorgonian, 0, 0, 0).name = 'Sea fans'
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
        gl_FragColor=vec4(mix(underwater(ray),offshore(ray),smoothstep(38.,56.,depth)),1.);
      }`
  }
  return reef
}
