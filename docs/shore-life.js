// La Jolla Shores. Colonies share a single draw and remain fixed to the
// same bottom as the animal paths and camera.
import * as T from './assets/three.module.min.js'
import { common, randGen, vertex, V, vec } from './ocean.js'
import { smooth } from './engine.js'

const { PI, sin, cos } = Math
const tau = 2 * PI

const inshore = vec(0x175343),
  below = vec(0x074665),
  sunlit = vec(0x81c6ac),
  filtered = vec(0x54a6c8)

export function waterColumn(sea, depth) {
  const deep = smooth((depth - 8) / 26)
  sea.u.tint?.value.lerpColors(sunlit, filtered, deep)
  sea.u.abyss?.value.lerpColors(inshore, below, deep)
}

export function sandDollars(w, floor) {
  const rng = randGen(3400)
  const shell = new T.SphereGeometry(1, w.low ? 7 : 11, w.low ? 4 : 6)
  const position = shell.attributes.position
  for (let i = 0; i < position.count; i++) {
    shell.attributes.uv.setXY(i, position.getX(i), position.getZ(i))
    position.setY(i, position.getY(i) * 0.142)
  }
  shell.computeVertexNormals()
  const skin = new T.ShaderMaterial({
    uniforms: w.sea.u,
    vertexShader: vertex,
    fragmentShader:
      common +
      `
    varying vec3 P,N;
    varying vec2 vUv;
    void main(){
      // Five paired grooves on the upper side of the test.
      vec2 q=vUv+vec2(.0,.12);
      float r=length(q);
      float a=atan(q.y,q.x)*5.;
      float groove=abs(cos(a)-.22-r*.71);
      float star=(1.-smoothstep(.03,.19,groove))*(1.-smoothstep(.52,.76,r))*smoothstep(.03,.1,r);
      vec3 c=mix(vec3(.185,.127,.196),vec3(.48,.37,.48),.39*noise(P.xz*326.)+.61*star);
      c*=.64+.27*N.y+.8*caustic(P);
      gl_FragColor=vec4(fogMix(c*(1.-.74*dusk),P),1.);
    }`,
  })
  const field = new T.InstancedMesh(shell, skin, w.low ? 250 : 590)
  field.name = 'Sand dollar bed'
  const p = new T.Object3D()
  const patches = [
    [-1.9, -1.3],
    [-4.2, 1.68],
    [-8.35, -1.44],
    [-6.4, 4.5],
    [-8.1, -6.3],
    [-12.2, -8.4],
  ]
  // Tilt living sand dollars into the current in groups, with exposed edges.
  for (let i = 0; i < field.count; i++) {
    const [cx, cz] = patches[i % patches.length]
    const a = 2.399963 * i
    const r = Math.sqrt(i / field.count)
    const x = cx + 1.31 * r * cos(a) + 0.09 * rng()
    const z = cz + 0.55 * r * sin(a) + 0.14 * rng()
    const size = 0.027 + rng() * 0.024
    p.position.set(x, -floor(x, z) + size * 0.27, z)
    p.scale.set(size, size, size * 0.92)
    p.rotation.set(0.87 + 0.47 * rng(), 0.29 + 0.32 * rng(), rng() * 0.29 - 0.14, 'YXZ')
    p.updateMatrix()
    field.setMatrixAt(i, p.matrix)
  }
  w.scene.add(field)
}

// A loose planar fan of branching sea whips. Adjacent branches share a
// base point, so the current can bend the whole colony without gaps.
function fanGeometry(rng) {
  const coords = [],
    indices = []
  function grow(base, tilt, length, width, rank) {
    const points = [base]
    let angle = tilt
    const n = rank === 0 ? 3 : 6
    for (let i = 1; i <= n; i++) {
      angle += 0.41 * (rng() - 0.5) - angle * 0.081
      const step = V(sin(angle), cos(angle), 0.32 * (rng() - 0.5)).multiplyScalar(length / n)
      points.push(points[i - 1].clone().add(step))
    }
    for (let j = 0; j <= n; j++) {
      const axis = points[Math.min(j + 1, n)]
        .clone()
        .sub(points[Math.max(0, j - 1)])
        .normalize()
      const across = V(-axis.y, axis.x, 0).normalize()
      const r = width * (1 - (0.72 * j) / n)
      const start = coords.length / 3
      for (let k = 0; k < 4; k++) {
        const point = points[j].clone().addScaledVector(across, r * cos(k * 0.5 * PI))
        point.z += r * sin(k * 0.5 * PI)
        coords.push(point.x, point.y, point.z)
        if (j) {
          const a = start + k,
            b = start + ((k + 1) % 4)
          indices.push(a - 4, b - 4, b, a - 4, b, a)
        }
      }
    }
    if (rank)
      for (let i = 1; i < n; i++) {
        const side = (i % 2 ? 1 : -1) * (0.6 + 0.48 * rng())
        const arc = tilt * 0.64 + side
        grow(points[i], arc, length * (0.49 + 0.33 * rng() - 0.046 * i), width * 0.56, rank - 1)
      }
  }
  grow(V(), -0.15, 0.85, 0.023, 2)
  grow(V(), 0.74, 0.65, 0.018, 1)
  grow(V(), -0.82, 0.56, 0.017, 1)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(coords, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

export function canyonFans(w, floor) {
  const rng = randGen(7491)
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: w.sea.u,
    vertexShader:
      'uniform float t;\n' +
      vertex.replace(
        'p=instanceMatrix*p;',
        `
      p=instanceMatrix*p;
      float tip=max(position.y,0.);
      p.z+=tip*tip*(.056*sin(1.09*t+p.x)+.037*sin(1.76*t+p.y));`,
      ),
    fragmentShader:
      common +
      `
    varying vec3 P,N;
    void main(){
      float polyps=noise(P.xy*191.);
      vec3 c=mix(vec3(.4,.127,.074),vec3(.61,.34,.275),polyps);
      c*=vec3(.47,.74,.86)*(.66+.17*N.y+.44*caustic(P));
      c*=1.-.59*fade;
      gl_FragColor=vec4(fogMix(c*(1.-.73*dusk),P),1.);
    }`,
  })
  const colony = new T.InstancedMesh(fanGeometry(rng), material, w.low ? 8 : 15)
  colony.name = 'Canyon sea fans'
  const p = new T.Object3D()
  let count = 0
  for (let i = 0; i < 125 && count < colony.count; i++) {
    const radius = 2.25 + 6.6 * rng()
    const a = tau * rng()
    const x = radius * cos(a),
      z = radius * sin(a)
    const d = floor(x, z)
    // Attach only to an exposed canyon face within the observed range.
    if (d < 19 || d > 64 || Math.hypot(floor(x + 0.38, z) - d, floor(x, z + 0.38) - d) < 0.135) continue
    p.position.set(x, -d - 0.058, z)
    const size = 0.33 + 0.61 * rng()
    p.scale.set(size * (0.71 + 0.57 * rng()), size, size)
    p.rotation.set(0.24 * rng(), tau * rng(), 0.19 * (rng() - 0.5))
    p.updateMatrix()
    colony.setMatrixAt(count++, p.matrix)
  }
  colony.count = count
  w.scene.add(colony)
}
