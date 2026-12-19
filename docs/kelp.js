import * as T from './assets/three.module.min.js'
import { mesh, common, vertex } from './ocean.js'
import { smooth } from './engine.js'

const { PI, sin, cos, pow, hypot } = Math
const tau = 2 * PI

// The swell propagates through stipes, floats and blades together. The local
// flex term starts at zero at the petiole and increases towards the tip.
const surge =
  `
  uniform float t;
  attribute vec2 blade;
  varying float hue;
` +
  vertex.replace(
    'P=(modelMatrix*p).xyz;',
    `
  hue=blade.y;
  float freeEnd=blade.x*blade.x;
  float surge=.73*t+p.z*.22+.32*p.y;
  float drag=.44*sin(surge)+.21*sin(.49*t+.15*p.x-p.y*.31);
  float crossFlow=.24*sin(.55*t+p.y*.38+p.x*.31);
  float bend=sin(2.8*t+3.4*p.z+3.2*p.y-3.8*blade.x);
  float height=smoothstep(-BOTTOM,-BOTTOM+6.,p.y);
  p.x+=drag*height+freeEnd*(.17*sin(surge)+.05*bend);
  p.z+=crossFlow*height+freeEnd*(.13*cos(surge)+.055*bend);
  p.y+=freeEnd*(.105*bend+.19*cos(surge)+.045*uv.y*sin(5.3*t+p.z*4.));
  n.y-=.16*height*cos(surge)*n.x;
  n.x+=freeEnd*.34*bend*n.y;
  P=(modelMatrix*p).xyz;`,
  )

const frond =
  common +
  `
  varying vec3 P,N;
  varying vec2 vUv;
  varying float hue;
  void main(){
    vec3 n=normalize(N);
    vec3 v=normalize(cameraPosition-P);
    if(dot(n,v)<0.) n=-n;
    float side=abs(vUv.y);
    float margin=smoothstep(.74,.99,side);
    float midrib=1.-smoothstep(.015,.1,side);
    float tissue=noise(P.xz*3.7+P.y*.71);
    float veins=sin(vUv.x*102.-side*4.);
    vec3 leaf=mix(vec3(.34,.27,.063),vec3(.82,.61,.119),hue);
    leaf*=.77+.36*tissue+.18*midrib+.068*veins+.27*margin;
    vec3 sun=normalize(vec3(-.47,1.,.31));
    float transmission=max(0.,dot(-n,sun));
    float wrap=clamp(.53+.47*dot(n,sun),0.,1.);
    float shine=pow(max(dot(reflect(-v,n),sun),0.),23.);
    float surface=exp(min(0.,P.y)*.046);
    float caustics=caustic(P);
    float light=surface*(.36+.45*wrap+.47*caustics);
    vec3 col=leaf*(vec3(.35,.57,.51)+vec3(.86,1.04,.88)*light);
    col+=surface*vec3(.57,.39,.065)*transmission*(.49+.53*tissue+.3*margin);
    col+=vec3(.69,.92,.84)*shine*.24*surface;
    col*=1.-.7*dusk;
    // Thin fronds catch the backlight much farther out than opaque rock.
    float path=max(0.,length(cameraPosition-P)-1.);
    float fogAmount=1.-exp(-pow(path*fog*.67,1.63));
    vec3 water=deep(-v)*(1.-.77*dusk);
    gl_FragColor=vec4(mix(col,water,fogAmount),1.);
  }`

// Broken ledges slope down toward the blue. Keep the plate clear and place
// each rock on the same terrain sampled by the ground vertices.
function reef({ scene, sea, low }, rng, bottom) {
  const mat = sea.reefMaterial()
  function height(x, z) {
    const r = hypot(x, z)
    const bank = smooth((r - 2.5) / 4)
    return (
      -bottom +
      0.26 +
      0.18 * sin(x * 1.75 + z) +
      0.07 * cos(3.7 * z - x) +
      bank * (0.91 + 0.87 * cos(z * 0.92 + x * 0.51) + 0.42 * sin(x * 1.83 + z * 2.2)) -
      5 * smooth((r - 9) / 8)
    )
  }
  const count = low ? 76 : 132
  const ground = new T.PlaneGeometry(40, 40, count, count)
  ground.rotateX(-PI / 2)
  const p = ground.attributes.position
  for (let j = 0; j < p.count; j++) p.setY(j, height(p.getX(j), p.getZ(j)))
  ground.computeVertexNormals()
  mesh(scene, ground, mat, 0, 0, 0)
  const geo = new T.IcosahedronGeometry(1, low ? 1 : 2)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    const ripple = 1 + 0.17 * sin(x * 6 + y * 4) * cos(z * 5 + x * 3) + 0.065 * cos(y * 15 - x * 4)
    pos.setXYZ(i, x * ripple, y * ripple, z * ripple)
  }
  geo.computeVertexNormals()
  const rocks = new T.InstancedMesh(geo, mat, low ? 80 : 190)
  const pivot = new T.Object3D()
  for (let i = 0; i < rocks.count; i++) {
    const az = rng() * tau
    const r = 1.45 + 10 * rng()
    const x = r * cos(az),
      z = r * sin(az)
    const size = (0.17 + 1.35 * pow(rng(), 2)) * (0.33 + 0.67 * smooth((r - 1.4) / 3))
    pivot.position.set(x, height(x, z) - 0.06, z)
    pivot.scale.set(size, 0.34 * size + 0.35 * rng() * size, size * (0.65 + 0.57 * rng()))
    pivot.rotation.set(rng() * 0.38, az + 0.6 * rng(), 0.43 * (rng() - 0.5))
    pivot.updateMatrix()
    rocks.setMatrixAt(i, pivot.matrix)
  }
  scene.add(rocks)
  return height
}

export function kelp(w, rng) {
  const { sea, scene, low } = w
  const bottom = w.dive.site.max + 3
  const ground = reef(w, rng, bottom)
  const positions = [],
    uv = [],
    blade = [],
    indices = []
  // Each blade has a rolled edge and a raised central vein. The primary
  // stipe has a triangular cross section to keep it visible from the side.
  function strip(steps, hue, stipe, path) {
    const cols = stipe ? 4 : low ? 2 : 3
    let i = positions.length / 3
    for (let j = 0; j <= steps; j++) {
      const a = j / steps
      for (let k = 0; k < cols; k++, i++) {
        const side = (2 * k) / (cols - 1) - 1
        positions.push(...path(a, side))
        uv.push(a, side)
        blade.push(stipe ? 0 : a, hue)
        if (j && k) indices.push(i - cols - 1, i - 1, i, i - cols - 1, i, i - cols)
      }
    }
  }
  for (let j = 0; j < (low ? 16 : 28); j++) {
    const az = j * 2.39996 + 0.53
    const radius = 4.85 + rng() * 6.5
    const x = -1.5 - Math.abs(cos(az)) * radius,
      z = sin(az) * radius
    const root = ground(x, z) - 0.41
    const phase = rng() * tau
    const height = -root * (j % 4 === 0 ? 0.38 + 0.36 * rng() : 0.8 + 0.2 * rng())
    const lean = 0.45 + 1.5 * rng()
    const stem = (a) => [
      x + 0.36 * sin(height * a * 0.66 + phase) + a * lean,
      root + height * a,
      z + 0.43 * cos(height * a * 0.44 + phase) + a * 0.34 * sin(phase),
    ]
    strip(48, 0.31, true, (a, k) => {
      const [X, Y, Z] = stem(a)
      return [X + 0.018 * cos(k * PI), Y, Z + 0.018 * sin(k * PI)]
    })
    let angle = phase
    for (let h = 0.17; h < height; h += 0.19 + 0.19 * rng()) {
      const [X, Y, Z] = stem(h / height)
      angle += 2.14 + 0.72 * rng()
      const width = 0.044 + 0.069 * rng(),
        span = 0.5 + 1.13 * rng(),
        twist = 2.07 * rng() - 1
      const towards = cos(angle),
        across = sin(angle)
      const hue = 0.17 + 0.65 * rng()
      strip(low ? 8 : 14, hue, false, (a, k) => {
        const rib = pow(Math.max(0.001, sin(PI * pow(a, 0.83))), 0.7)
        const edge = k * width * rib * (1 + 0.14 * sin(a * 43 + phase))
        const roll = twist + a * 1.74 + sin(5 * a + angle) * 0.71
        const axis = a * span * (0.59 - 0.24 * a + 0.25 * sin(a * 2.2))
        const wide = edge * cos(roll)
        return [
          X + towards * axis + across * wide + 0.53 * span * a * a,
          Math.min(
            -0.028,
            Y +
              span * a * (0.9 - 0.63 * a) +
              edge * sin(roll) +
              0.052 * a * sin(12 * a + phase) -
              0.026 * rib * k * k,
          ),
          Z + across * axis - towards * wide + twist * a * a * 0.52,
        ]
      })
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('blade', new T.Float32BufferAttribute(blade, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: sea.u,
    defines: { BOTTOM: bottom.toFixed(1) },
    vertexShader: surge,
    fragmentShader: frond,
  })
  const plants = mesh(scene, geo, material, 0, 0, 0)
  plants.name = 'Giant kelp'
}
