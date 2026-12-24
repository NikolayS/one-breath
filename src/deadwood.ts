// Static roots and windfall, built in place in one draw. Sweep rings using a
// transported frame so the bark follows the grain through each fork.
import * as T from 'three'
import { common, mesh, randGen, V, vertex } from './ocean.ts'
import { bankRadius, forestSites } from './drift.ts'
const { sin, cos, PI } = Math
function stand(parent, sea, low, rng) {
  const indices = [],
    positions = [],
    woodUV = [],
    sides = low ? 5 : 8
  function grow(start, direction, length, radius, depth, down, grain = rng() * 20) {
    let p = start.clone()
    const steps = Math.max(3, Math.ceil(length * (low ? 2 : 3.4)))
    const tangent = direction.clone().normalize()
    const normal = V(0.33, 0.65, 0.38).cross(tangent).normalize()
    const along = V()
    const branches: Parameters<typeof grow>[] = []
    const twist = 0.3 + rng() * 1.3
    const broken = depth > 1 && rng() < 0.43
    const forkCount = depth > 0 ? (low ? 2 : 3) : 0
    const base = positions.length / 3
    for (let j = 0; j <= steps; j++) {
      const u = j / steps
      const r =
        radius *
        (0.97 - (broken ? 0.59 : 0.94) * Math.pow(u, 1.18)) *
        (1 + 0.12 * sin(u * 16 + grain) + 0.3 * Math.exp(-u * 16))
      const kink = 1.3 * twist * u + 0.2 * sin(5 * u)
      normal.addScaledVector(tangent, -tangent.dot(normal)).normalize()
      along.crossVectors(tangent, normal)
      for (let k = 0; k <= sides; k++) {
        const a = (2 * PI * k) / sides + kink,
          rr = r * (1 + 0.062 * sin(a * 3 + grain) + 0.118 * cos(5 * a + 8 * u))
        const v = p
          .clone()
          .addScaledVector(normal, rr * cos(a))
          .addScaledVector(along, rr * sin(a))
        if (j === steps && broken) v.addScaledVector(tangent, 0.55 * radius * sin(13 * a))
        positions.push(...v.toArray())
        woodUV.push(k / sides, grain + u * length)
        if (j < steps && k < sides) {
          const m = base + j * (sides + 1) + k
          indices.push(m, m + 1, m + sides + 1, m + sides + 1, m + 1, m + sides + 2)
        }
      }
      for (let k = 0; k < forkCount; k++) {
        if (j !== Math.max(1, Math.round((0.31 + (0.54 * k) / forkCount) * steps))) continue
        const yaw = 2.4 * k + grain
        const dir = tangent
          .clone()
          .multiplyScalar(0.68)
          .addScaledVector(normal, cos(yaw))
          .addScaledVector(along, sin(yaw))
        dir.y += down ? -0.53 : 0.18
        branches.push([
          p.clone(),
          dir,
          length * (0.21 + 0.3 * rng()),
          r * (0.39 + 0.33 * rng()),
          depth - 1,
          down,
        ])
      }
      tangent.addScaledVector(normal, (rng() - 0.5) * 0.43).addScaledVector(along, (rng() - 0.5) * 0.32)
      tangent.y += down ? -0.17 : -0.034
      tangent.normalize()
      p = p.clone().addScaledVector(tangent, length / steps)
    }
    for (let k = 0; k < branches.length; k++) grow(...branches[k])
  }
  function finish() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(woodUV, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    return mesh(
      parent,
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: sea.u,
        vertexShader: vertex,
        fragmentShader:
          common +
          `
      varying vec3 P,N;
      varying vec2 vUv;
      void main(){
        vec3 n=normalize(N);
        float bark=noise(vUv*vec2(23.,6.3)+.41*noise(P.xz*9.3));
        float grain=noise(vUv*vec2(62.,13.)-.58*bark);
        float silt=smoothstep(-.23,.92,n.y+.76*(bark-.5));
        vec3 wood=mix(vec3(.108,.084,.053),vec3(.27,.218,.157),bark*.65+grain*.35);
        wood=mix(wood,vec3(.38,.384,.264),silt*.76);
        float shallow=exp(.078*min(P.y,0.));
        vec3 lit=wood*mix(vec3(.25,.61,.57),vec3(.79,.95,.82),shallow);
        lit*=.58+.37*silt+.43*grain+.22*bark+.88*shallow*caustic(P);
        lit*=1.-.46*fade;
        // Soft light from the pale suspension under the broken crown.
        float mist=smoothstep(21.,28.,-P.y)*(1.-smoothstep(30.,32.,-P.y));
        lit+=vec3(.12,.165,.135)*mist*(.4+.6*grain)*(.78-.43*n.y)*(1.-dusk);
        float back=mist*smoothstep(.23,.91,silt+.21*grain)*(1.-dusk);
        back*=1.-smoothstep(4.,10.,length(P-cameraPosition));
        gl_FragColor=vec4(fogMix(lit,P)+back*vec3(.088,.126,.094),1.);
      }`,
      }),
    )
  }
  return { grow, finish }
}

export function rootCurtain({ scene, sea, low, dive }) {
  const rng = randGen(3687 + dive.site.id * 29)
  const { grow, finish } = stand(scene, sea, low, rng)
  // Start in the dry bank for open basins. In enclosed caves the roof
  // and shaft hide the base below the water, outside the rough wall.
  const forest = forestSites.includes(dive.site.id)
  const radius = forest ? bankRadius(dive.site.id) + 0.64 : 7.74
  for (const a of [-2.36, -0.73, -1.37, 0.036]) {
    const count = low ? 3 : 6
    const size = 2 + 3.5 * rng()
    for (let j = 0; j < count; j++) {
      const direction = a + (0.5 - rng()) * 0.3
      const x = sin(direction),
        z = cos(direction)
      grow(
        V(x * radius, (forest ? 0.046 : -0.22) + rng() * 0.016, z * radius),
        V(-0.92 * x, -0.74, -0.88 * z),
        size * (0.34 + 0.66 * rng()) * (forest ? 1.25 : 1),
        j ? 0.013 + rng() * 0.022 : 0.071,
        j ? 1 : 2,
        true,
      )
    }
  }
  return finish()
}
export function fallenTrees(parent, sea, low, rng) {
  const { grow, finish } = stand(parent, sea, low, rng)
  // A broken trunk with a bare crown, a fallen fork and snapped saplings.
  grow(V(-0.74, -1.39, 0.05), V(0.36, .86, .53), 4.82, 0.23, 3, false)
  grow(V(-0.43, -0.08, 0.17), V(0.49, 0.8, 0.16), 3.84, 0.126, 3, false)
  grow(V(0.37, -0.62, 0.14), V(-0.56, 0.63, -0.32), 3.78, 0.145, 3, false)
  grow(V(0.31, -0.74, -0.18), V(0.69, 0.25, -0.45), 2.33, 0.135, 2, false)
  grow(V(-1.12, -1.09, 0.15), V(-0.41, 0.62, 0.96), 3.61, 0.118, 2, false)
  // Windfall draped down the long slope into Angelita's pale layer.
  // Long low limbs cast a silhouette against the cloud as it rises.
  grow(V(-.81, -.54, -.15), V(.27, -.09, -1), 4.04, .187, 2, false)
  grow(V(-.32, -.39, .10), V(.4, -.16, 1), 4.44, .135, 2, false)
  grow(V(.32, -.74, -.43), V(.25, .08, -.93), 3.98, .106, 2, false)
  for (let i = 0; i < (low ? 6 : 14); i++) {
    const angle = i * 2.4
    const len = 0.4 + rng() * 1.2
    grow(
      V(0.46 * sin(angle), -0.43, 0.48 * cos(angle)),
      V(0.67 * sin(angle), 0.38 + rng(), 0.64 * cos(angle)),
      len,
      0.021 + 0.055 * rng(),
      1,
      false,
    )
  }
  return finish()
}
