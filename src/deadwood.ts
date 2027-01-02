// Static roots and windfall, built in place in one draw. Sweep rings using a
// transported frame so the bark follows the grain through each fork.
import * as T from 'three'
import { common, mesh, randGen, V, vertex } from './ocean.ts'
import { bankRadius, forestSites } from './drift.ts'
import { smooth } from './engine.ts'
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
        // The crowns of the roots reach into the undercut of the dry bank.
        if(P.y>0.&&cameraPosition.y>0.){
          gl_FragColor=vec4(wood*.40*(1.-.72*dusk),1.);
          return;
        }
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
  const curtain = finish()
  if (forest) {
    // The crowns bend back into the undercut of the bank at the waterline.
    const g = curtain.geometry, p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
      const k = 1 + .75 * smooth((y + .32) / .32) / Math.hypot(x, z)
      p.setXYZ(i, x * k, y, z * k)
    }
    g.computeVertexNormals()
  }
  return curtain
}
// Waterlogged trunks from the forest above. Each limb is swept along a
// wandering path. At a fork the parent leans away from the new arm, and a
// collar of thicker wood covers the joint.
const phi = 2.39996
function drowned(low: boolean, random: () => number) {
  const position: number[] = [], grain: number[] = [], index: number[] = []
  function limb(start: T.Vector3, heading: T.Vector3, length: number, radius: number, order: number,
    { broken = false, forks = (low ? [4, 3, 2, 0] : [5, 3, 3, 0])[order], sag = 0, bare = 0 } = {}) {
    const sides = (low ? [6, 4, 3, 3] : [10, 7, 4, 3])[order]
    const steps = Math.max(low ? 2 : 3, Math.min(low ? 8 : 16, Math.round(length / (low ? [.62, .5, .42, .42] : [.38, .28, .22, .22])[order])))
    const tangent = heading.clone().normalize(), across = V(.33, .65, .38).cross(tangent).normalize(), over = V()
    const p = start.clone(), base = position.length / 3
    const phase = 6.28 * random(), pace = 1.6 + 2.4 * random(), offset = 20 * random()
    const wander = [.17, .28, .41, .55][order]
    const arms: Parameters<typeof limb>[] = []
    let next = 0
    for (let j = 0; j <= steps; j++) {
      const u = j / steps
      across.addScaledVector(tangent, -tangent.dot(across)).normalize()
      over.crossVectors(tangent, across)
      const collar = 1 + (order ? .62 : .5) * Math.exp(-u * length / ((order ? 1.5 : 2.3) * radius))
      const r = radius * collar * (broken ? 1 - .4 * u : 1 - .93 * Math.pow(u, 1.12)) *
        (1 + .05 * sin(9 * u + phase))
      for (let k = 0; k <= sides; k++) {
        const angle = 2 * PI * k / sides
        const rib = order < 2 ? 1 + .075 * sin(3 * angle + phase + 2 * u) + .05 * sin(5 * angle - 3 * u) : 1
        const v = p.clone().addScaledVector(across, r * rib * cos(angle)).addScaledVector(over, r * rib * sin(angle))
        // Splinters stand up around a snapped end.
        if (broken && j === steps) v.addScaledVector(tangent, radius * (.2 + 1.7 * Math.abs(sin(2.3 * (k % sides) + phase))))
        position.push(v.x, v.y, v.z)
        grain.push(k / sides, offset + u * length)
        if (j < steps && k < sides) {
          const m = base + j * (sides + 1) + k
          index.push(m, m + 1, m + sides + 1, m + sides + 1, m + 1, m + sides + 2)
        }
      }
      if (j === steps) break
      while (next < forks && u >= bare + (.93 - bare) * (next + .55) / forks - .5 / steps && j) {
        const azimuth = next * phi + phase, open = .55 + .55 * random()
        const out = across.clone().multiplyScalar(cos(azimuth)).addScaledVector(over, sin(azimuth))
        const share = .44 + .3 * random()
        const arm = tangent.clone().multiplyScalar(cos(open)).addScaledVector(out, sin(open))
        arm.y += .1
        arms.push([p.clone().addScaledVector(arm, .3 * r), arm, length * (.27 + .34 * random() + (order > 1 ? .12 : 0)) * (1.12 - .55 * u),
          Math.max(.0035, r * share * (order > 1 ? .62 : 1)), Math.min(3, order + 1), { broken: order < 2 && random() < .3, sag }])
        tangent.addScaledVector(out, -.3 * share)
        next++
      }
      // A slow wander with an abrupt change of direction at old scars.
      tangent.addScaledVector(across, wander * sin(pace * u * 3 + phase) / Math.sqrt(steps) + .3 * wander * (random() - .5))
        .addScaledVector(over, wander * cos(pace * u * 2.3 - phase) / Math.sqrt(steps) + .3 * wander * (random() - .5))
      tangent.y -= sag / steps
      tangent.normalize()
      p.addScaledVector(tangent, length / steps)
    }
    if (broken) {
      // Close the hollow heart below the splinters.
      const m = base + steps * (sides + 1), heart = position.length / 3
      p.addScaledVector(tangent, -.5 * radius)
      position.push(p.x, p.y, p.z)
      grain.push(.5, offset + length)
      for (let k = 0; k < sides; k++) index.push(m + k, m + k + 1, heart)
    }
    for (const arm of arms) limb(...arm)
  }
  return { limb, position, grain, index }
}
export function fallenTrees(parent, sea, low: boolean, random: () => number, ground: (reach: number, bearing: number) => T.Vector3) {
  const { limb, position, grain, index } = drowned(low, random)
  // The local +X axis points at the line. Everything leans or lies away
  // from it, along the ridge and out over the cloud.
  // A leaning snag with most of its crown, the tallest silhouette.
  limb(V(-1.28, -.62, .55), V(-.10, .94, .28), 5.4, .24, 0, { bare: .3, forks: 5 })
  // The windfall. Its trunk rests on the crest and dips into the layer.
  limb(V(-.52, -.02, -.95), V(.20, -.045, 1), 6.9, .235, 0, { bare: .34, forks: low ? 4 : 5, sag: .30 })
  // Torn roots at the butt of the same trunk.
  for (let i = 0; i < (low ? 5 : 9); i++) {
    const a = i * phi
    limb(V(-.54 + .1 * cos(a), .02 + .1 * sin(a), -.90), V(.92 * cos(a) - .1, .86 * sin(a) + .16, -.52 - .5 * random()),
      .55 + .75 * random(), .05 + .035 * random(), 2, { forks: low ? 1 : 2, sag: .3 })
  }
  // A second trunk, snapped, falls the other way.
  limb(V(-.62, -.10, .30), V(.05, .03, -1), 5.4, .165, 0, { broken: true, bare: .22, forks: 4, sag: .42 })
  limb(V(-.75, -.3, -.55), V(.12, .92, -.44), 3.6, .105, 1, { forks: 4 })
  limb(V(-2.3, -.9, -.8), V(-.62, .72, -.30), 3.3, .115, 1, { broken: true, forks: 3 })
  limb(V(-.05, -.62, .75), V(.30, .52, .80), 2.0, .062, 1, { forks: 3 })
  // Drowned trunks stand on the slope beneath and break the surface of
  // the cloud. Below it they lead the eye down into the dark.
  for (const [reach, bearing, tall, girth, x, z] of [
    [.40, .02, 6.1, .15, .02, .16], [.36, -2.72, 5.3, .125, -.05, -.2],
    [.45, -.78, 6.4, .17, -.12, .08], [.53, -2.02, 5.6, .14, -.16, -.12], [.30, .42, 3.6, .085, -.05, .24],
  ] as const) limb(ground(reach, bearing).add(V(0, -.3, 0)), V(x, 1, z), tall, girth, 0, { broken: girth > .13, bare: .5, forks: low ? 3 : 4 })
  // Timber wedged in the scarp below the cloud, clear of the line.
  for (const [reach, bearing, x, y, z, length, girth] of [
    [.46, .72, -.10, -.42, 1, 3.4, .13], [.55, 2.45, .02, .50, -1, 2.9, .10],
    [.68, .95, -.05, .34, 1, 2.6, .085], [.76, 2.2, -.12, -.30, -1, 3.1, .12],
  ] as const) limb(ground(reach, bearing).add(V(-.35, 0, -.25 * z)), V(x, y, z), length, girth, 1, { broken: girth > .11, forks: 3, sag: .2 })
  // Brushwood caught along the crest.
  for (let i = 0; i < (low ? 5 : 18); i++) {
    const bearing = PI * (.98 + 1.1 * random()), reach = .04 + .24 * random(), turn = i * phi
    limb(ground(reach, bearing).add(V(0, .02, 0)), V(sin(turn), .22 + .5 * random(), cos(turn)),
      .5 + 1.3 * random(), .014 + .026 * random(), 2, { forks: low ? 1 : 3 })
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(position, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(grain, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return mesh(parent, g, new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: sea.u,
    vertexShader: vertex,
    fragmentShader: common + drownedWood,
  }))
}
// Under the cloud a torch is the only light. Stone and wood show warm in it.
export const saltTorch = `
vec3 saltTorch(vec3 paint,vec3 n,vec3 p){
  float under=1.-smoothstep(.02,.30,underCloud(p.y).g);
  return under>0. ? paint*under*(farTorch(n,p,10.)+lamp(p)*vec3(1.5,1.05,.72)) : vec3(0.);
}
`
const drownedWood = saltTorch + `
varying vec3 P,N;
varying vec2 vUv;
void main(){
  vec3 n=normalize(N);
  if(!gl_FrontFacing)n=-n;
  // Mirror the grain around the trunk. Long fibres, deep checks along
  // them and a coarser pattern where bark still holds.
  float around=abs(fract(vUv.x)*2.-1.);
  // Fade each band of grain before it reaches the pixel grid. Twigs keep
  // the shading of their round section only.
  vec2 rate=fwidth(vUv);
  float fine=1.-smoothstep(.16,.50,max(rate.x*62.,rate.y*2.6));
  float coarse=1.-smoothstep(.16,.55,max(rate.x*27.,rate.y*1.2));
  float bark=mix(.5,noise(vec2(around*5.,vUv.y*1.7)+7.*floor(vUv.y*.07)),1.-smoothstep(.3,1.,rate.x*10.));
  float fibre=mix(.5,noise(vec2(around*31.+1.3*bark,vUv.y*2.6)),fine);
  // A crack thinner than a pixel keeps its colour and loses its relief.
  float seam=4.*noise(vec2(around*13.+2.*bark,vUv.y*1.1+9.))-2., wide=.72+1.1*fwidth(seam);
  float check=coarse*(1.-smoothstep(0.,wide,abs(seam))), thin=.72/wide;
  float relief=.34*fibre-.40*check*thin*thin*thin+.30*bark;
  vec3 dx=dFdx(P), dy=dFdy(P);
  vec3 r1=cross(dy,n), r2=cross(n,dx);
  float det=dot(dx,r1);
  n=normalize(abs(det)*n-.010*coarse*sign(det)*(dFdx(relief)*r1+dFdy(relief)*r2));
  // Silt settles on whatever faces up. In the layer itself a pale film
  // coats the wood.
  float silt=smoothstep(.12,.86,n.y+.5*(bark-.5)+.25*(fibre-.5));
  vec3 wood=mix(vec3(.054,.042,.030),vec3(.215,.172,.120),.22+.58*bark+.4*(fibre-.5));
  wood*=1.-.55*check;
  wood=mix(wood,vec3(.37,.345,.255)*(.7+.6*fibre),silt*(.42+.5*smoothstep(.3,.7,bark)));
  float film=smoothstep(28.2,29.5,-P.y)*(1.-smoothstep(31.2,32.6,-P.y));
  wood=mix(wood,vec3(.53,.57,.49)*(.7+.5*bark),film*(.22+.4*silt)*(.45+.55*fibre));
  // Skylight from the opening, and light returned by the cloud below.
  float up=.5+.5*n.y;
  float key=max(0.,dot(n,normalize(vec3(-.47,1.,-.26))));
  float bounce=smoothstep(24.6,29.,-P.y)*(1.-smoothstep(29.6,30.6,-P.y))*(1.-up)*(1.-dusk);
  vec3 lit=wood*mix(vec3(.30,.57,.60),vec3(.68,1.02,.93),up)*(.30+.56*up+.82*key*(.55+.75*sunPatch(P)));
  lit+=wood*vec3(.74,1.08,.98)*bounce*1.25;
  // Pale deposits catch the diffuse light above the mist. Bare wood
  // stays dark around the forks and in the lee of the ridges.
  float crown=smoothstep(21.,26.,-P.y)*(1.-smoothstep(29.,30.4,-P.y));
  float grainLight=smoothstep(.30,.82,bark+.32*(fibre-.5));
  lit*=1.+crown*(.94*silt+.68*grainLight-.33);
  lit+=vec3(.054,.09,.068)*crown*grainLight*silt*(1.-check);
  lit*=1.-.46*fade;
  ownLight=saltTorch(wood,n,P);
  gl_FragColor=vec4(fogMix(lit,P),1.);
}`
