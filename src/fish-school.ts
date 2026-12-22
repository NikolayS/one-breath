import * as T from 'three'
import { randGen, V } from './ocean.ts'
import { clamp } from './engine.ts'
import { bottom } from './habitat.ts'
const { sin, cos, PI, sqrt } = Math

// The nose points along local -X. Build the frame from the actual direction
// of travel so that the tail never leads the fish on the way back. Rolling
// about this axis keeps the nose on course even when climbing or banking.
function place(mat: T.Matrix4, p: T.Vector3, v: T.Vector3, bank: number, length: number, height: number) {
  const m = mat.elements
  const flat = sqrt(v.x * v.x + v.z * v.z) || 1
  const sx = v.z / flat, sz = -v.x / flat
  v.normalize()
  const ux = v.y * sz, uy = v.z * sx - v.x * sz, uz = -v.y * sx
  const c = cos(bank), s = sin(bank)
  m[0] = -v.x * length
  m[1] = -v.y * length
  m[2] = -v.z * length
  m[4] = (ux * c + sx * s) * height
  m[5] = uy * c * height
  m[6] = (uz * c + sz * s) * height
  m[8] = (sx * c - ux * s) * length
  m[9] = -uy * s * length
  m[10] = (sz * c - uz * s) * length
  m[12] = p.x
  m[13] = p.y
  m[14] = p.z
}

type Member = {
  a: number, b: number, c: number, e: number, f: number,
  length: number, lane: number, index: number
}

// Bend a corridor around the swimmer, not around the orbiting camera.
// Neighbours take the same side unless the swimmer goes through the middle
// of a school. Smooth entry and falloff make the two streams rejoin. This is
// a function of the current pose, so seeking backwards reproduces the split.
function avoid(p: T.Vector3, v: T.Vector3, diver: T.Vector3, travel: T.Vector3, member: Member, radius: number) {
  const x = p.x - diver.x, y = p.y - diver.y, z = p.z - diver.z
  const distance2 = x*x + y*y + z*z
  if (distance2 >= radius*radius) return 0
  const approach = -((v.x - travel.x)*x + (v.y - travel.y)*y + (v.z - travel.z)*z)
  const k = 1 - distance2 / (radius * radius)
  const wide = sqrt(v.x * v.x + v.z * v.z) || 1
  const nx = v.z / wide, nz = -v.x / wide
  // A radial deflection lets even the tightest kelp patrol hold its turn.
  // Its derivative gives the heading as each fish peels off and returns.
  const push = .65 * k*k * (3 - 2*k)
  const rate = .65 * 12 * k * (1 - k) * approach / (radius * radius)
  const side = nx*x + nz*z
  p.x += x * push
  p.z += z * push
  p.y += y * push * .21
  v.x += (v.x - travel.x) * push + x * rate
  v.z += (v.z - travel.z) * push + z * rate
  v.y += ((v.y - travel.y) * push + y * rate) * .21
  let turn = rate * side
  if (distance2 < 4) {
    // At the centre of a crossing there is no radial escape. The leading
    // edge splits to pass on either side, including a truly head-on meet.
    const near = 1 - .25 * distance2
    const bias = side + (member.b > .5 ? .3 : -.3)
    const across = .86 * bias / sqrt(.068 + bias*bias)
    const spread = across * near*near * (3 - 2*near)
    const bend = across * 3 * near * (1 - near) * approach
    p.x += nx * spread
    p.z += nz * spread
    v.x += nx * bend
    v.z += nz * bend
    turn += bend
  }
  return clamp(turn / wide, -.96, .96)
}

// Tapered body, forked tail, paired fins. Each fish bends along the local axis.
export function fishSchool(world, offshore = false) {
  const { sea, scene, dive: { site } } = world
  const rng = randGen(122 + site.id)
  const { feature, water } = site
  const tank = site.design?.style === 'aquarium'
  const mass = feature === 'sardines' || feature === 'jacks'
  const shelf = feature === 'canyon' || feature === 'casa'
  const kelp = water === 'kelp', cenote = water === 'cenote'
  const N = feature === 'casa' ? 9 : offshore ? (world.low ? 36 : 76) : kelp ? 10 : shelf ? 4 :
    mass ? (world.low ? 180 : 540) : cenote ? (world.low ? 9 : 17) : world.low ? 34 : 85
  const pos = [],
    uv = [],
    indices = []
  for (let j = 0; j < 18; j++) {
    const a = j / 17,
      x = a - 0.43,
      profile = Math.pow(Math.max(0.001, sin(PI * a)), 0.6),
      r = kelp ? 0.25 * profile * (1.2 - 0.43 * a) : 0.14 * profile * (1.52 - a)
    for (let i = 0; i < 12; i++) {
      const f = (i * PI) / 6
      pos.push(x, sin(f) * r, r * 0.42 * cos(f))
      uv.push(a, sin(f) * r)
      const k = j * 12 + i,
        l = j * 12 + ((i + 1) % 12)
      if (j) indices.push(k - 12, l - 12, k, l - 12, l, k)
    }
  }
  // Side profiles of the tail and dorsal fin, mirrored below the spine.
  const fins = kelp
    ? [[0.49, 0], [0.76, 0.19], [0.73, 0.04], [0.72, 0], [-0.12, 0.21], [0.28, 0.286], [0.48, 0.1]]
    : [[0.49, 0], [0.76, 0.19], [0.662, 0.04], [0.59, 0], [0.1, 0.06], [0.28, 0.213], [0.015, 0.1]]
  for (const s of [-1, 1]) {
    const k = pos.length / 3
    for (const [x, y] of fins) {
      pos.push(x, y * s, 0)
      uv.push(x + 0.43, y * s)
    }
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 4, k + 5, k + 6)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('fishId', new T.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => i), 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const mat = sea
    .mat(
      shelf
        ? 0x88947f
        : tank
          ? 0xf7cc47
          : kelp
            ? 0xff6a19
            : world.dive.site.water === 'dahab'
              ? 0xe5ae66
              : 0x8bb5c3,
      kelp ? 0.39 : 0.97,
      kelp ? 0.84 : feature === 'casa' ? .27 : 0.09,
    )
    .clone()
  Object.assign(mat.uniforms, sea.u)
  // Slight variations in cadence and pauses break up parallel rows of
  // synchronised tails. Bend the normal with the spine for moving highlights.
  mat.vertexShader =
    'uniform float t;attribute float fishId;varying float coverage;\n' +
    mat.vertexShader.replace(
      'p=instanceMatrix*p;',
      `float rhythm=fract(fishId*.618);
       float drive=.15+.044*sin(t*1.36+fishId*4.);
       float beat=t*(6.2+rhythm*3.7)+fishId*13.+.68*sin(1.46*t+fishId)-p.x*4.3;
       float span=max(.0,p.x+.18);
       n.x-=n.z*drive*span*(2.*sin(beat)-4.3*span*cos(beat));
       p.z+=drive*sin(beat)*span*span;
       p=instanceMatrix*p;
       // Fade the entire instance when a chase lens passes through a school.
       // Never resize or steer an animal in response to camera rotation.
       vec3 delta=(modelMatrix*instanceMatrix[3]).xyz-cameraPosition;
       float width=length(instanceMatrix[0].xyz);
       // Use the narrow axis of the active lens. A forked tail adds 19%
       // to the body, so start thinning fish around 36% of that span.
       float lens=max(1.,.5*max(projectionMatrix[0][0],projectionMatrix[1][1]));
       coverage=smoothstep(1.9,3.3,length(delta)/(width*lens));`,
    )
  mat.fragmentShader =
    'varying float coverage;\n' +
    mat.fragmentShader.replace(
      'vec3 paint=base;',
      `if(coverage<1. && hash(floor(gl_FragCoord.xy))>coverage)discard;
       float eye=distance(vUv,vec2(.145,${kelp ? '.067' : '.036'}));
       vec3 paint=base*mix(1.18,.72,smoothstep(-.1,.115,vUv.y));
       float stripe=1.-smoothstep(.003,.013,abs(vUv.y-.009-.025*sin(3.1*vUv.x)));
       paint+=vec3(.10,.13,.14)*stripe*smoothstep(.2,.43,vUv.x)*(1.-smoothstep(.89,1.,vUv.x));
       paint=mix(paint,vec3(.89,.77,.53),.56*(1.-smoothstep(.029,.041,eye)));
       paint=mix(vec3(.035,.023,.016),paint,smoothstep(.018,.028,eye));`,
    )
  const school = new T.InstancedMesh(geo, mat, N)
  school.name = kelp ? 'Garibaldi' : 'School'
  if (offshore) {
    mat.defines.ARCH_SWIM = 1
    school.position.set(0, -58.5, -43)
  }
  school.frustumCulled = false
  scene.add(school)

  // x=-.43 to x=.76 includes the forked tail. Set the complete length
  // in metres. Keep the cenote fish small, sparse and in the light.
  const size = (u: number) =>
    kelp ? .2 + .1 * u : cenote ? .065 + .092 * u :
    offshore || feature === 'lighthouse' ? .09 + .14 * u :
    feature === 'sardines' ? .126 + .092 * u : feature === 'jacks' ? .34 + .23 * u :
    tank ? .18 + .31 * u : shelf ? .14 + .16 * u :
    water === 'open' ? .18 + .22 * u : .13 + .18 * u
  const members: Member[] = Array.from({ length: N }, (_, index) => {
    const a = rng(), b = rng(), c = rng(), e = rng(), f = rng()
    return { index, a, b, c, e, f, lane: index % 4, length: size(f) / 1.19 }
  })

  const survey = world.zone != null
  const depths = survey ? [1.7, 2.35, 3.1, 3.8] : cenote ? [1.4, 2.1, 3.25, 4.6] :
    [2, 9, 17, 33].map((d, i) => Math.min(d, (site.max - 3) * (i + 1) / 4))
  const height = feature === 'sardines' ? .64 : 1
  function path(t: number, m: Member, p: T.Vector3) {
    const { a, b, c, e, f, index: i, lane: g } = m
    if (kelp) {
      // Each garibaldi waits over its own piece of kelp, then crosses it.
      const phase = 2.4 * i + (.23 + .19*a) * t + .29 * sin(.43*t + 6*e)
      p.set(
        -2.1 - 1.1*a + (.42 + .28*b) * cos(phase),
        -1.35 - ((site.max - 2.6)*i)/(N - 1) + .17*sin(phase*1.7 + 6*e),
        -2.65 + i%3*1.95 + (.55 + .35*c)*sin(phase),
      )
    } else if (offshore) {
      const run = t*(.088 + .023*e) + (a - .5)*2.3 + i%3*1.1 - 1.2
      p.set(
        6.6*sin(run),
        1.14*sin(1.48*run + .47) + 2.65*(b - .5) - i%3*.61 + .09*sin(t*1.53 + c*5),
        2.4*cos(run) + 3.2*(c - .5),
      )
    } else if (mass) {
      // The ball contracts as it sweeps around. A slower drift of its centre
      // and a travelling wave in its rim keep its outline from looping.
      const orbit = t*.34 + a*PI*2 + .32*e
      const radius = 1.85 + 1.25*b + .44*sin(c*4 + t*.35) + .24*cos(2*orbit + t*.46)
      p.set(
        -5.54 + .43*cos(.24*t) + cos(orbit)*radius,
        -7.4 + 3.9*(c - .5) + 1.45*sin(orbit + 1.3*c + .12*t),
        -3.3 + .49*sin(.29*t) + radius*sin(orbit),
      )
    } else if (feature === 'casa') {
      const arc = t*.24 + g*1.84 + .64*a
      const x = .08 + 1.76*cos(arc) + .32*c, z = -2.47 + .38*sin(arc) - .63*f
      const floor = world.shoreFloor?.(x,z) ?? site.max
      p.set(x, -Math.min(8.72 + g*.61, floor - 1.08) + .167*sin(2.2*arc), z)
    } else if (shelf) {
      const arc = t*.145 + 3.2*(i >> 1) + .14*e
      const depth = Math.min(3.8 + (i >> 1)*3, (world.dive.target || 5) - 1.6)
      p.set(-3.8 + 1.42*cos(arc) - .71*b, -depth + .54*sin(arc + a) - .32*c, 5.6*sin(arc) + .76*i)
    } else if (tank) {
      const angle = t*.156 + g*2.25 + a*.95
      const radius = 3.6 + 1.48*b
      p.set(radius*cos(angle), -1.95 - 1.4*g - 1.1*c + .42*sin(t*.53 + a*4), radius*sin(angle))
    } else {
      // Four loose groups follow one another through the light. The phase of
      // each turn propagates through the group instead of snapping in unison.
      const phase = t*.103 + g*1.55 + .65*c + .14*sin(.52*t + 5*a)
      const rx = 2.67 + .53*b
      const x = -4.62 - 2.6*a + rx*cos(phase)
      const z = (cenote ? 3.04 : 4.32) * sin(phase) + b*1.9 - .82 + .25*cos(phase*2.6 + e)
      const d = depths[g] + (cenote || survey ? .47 : 1.39)*e + .22*sin(.83*t + b*6) + .13*cos(1.4*phase)
      p.set(x, -d, z)
    }
    if (survey) p.y = Math.max(p.y, .84 - bottom(p.x, p.z, world.zone))
    else if (world.shoreFloor && feature !== 'casa') p.y = Math.max(p.y, .85 - world.shoreFloor(p.x, p.z))
  }

  const matrix = new T.Matrix4(), p = V(), v = V(), swimmer = V(), travel = V()
  const dt = 1 / 30
  world.school = (t: number, d: number) => {
    school.visible = offshore ? d > 36 : d < (shelf || cenote ? 17 : mass ? 35 : 63)
    if (!school.visible) return
    const diver = world.swimmer?.pos ?? world.player?.root.position ?? world.actor?.root.position
    if (diver) swimmer.copy(diver).sub(school.position)
    if (world.swimmer?.v) travel.copy(world.swimmer.v).multiplyScalar(dt)
    else travel.set(0, -(world.dive.v || 0) * dt, 0)
    const radius = mass ? 4.55 : kelp ? 3.55 : 3.25
    for (const m of members) {
      path(t, m, p)
      path(t + dt, m, v)
      v.sub(p)
      const veer = diver ? avoid(p, v, swimmer, travel, m, radius) : 0
      const bank = .11*sin(t*1.18 + m.e*6) + .49*veer
      place(matrix, p, v, bank, m.length, m.length * height)
      school.setMatrixAt(m.index, matrix)
    }
    school.instanceMatrix.needsUpdate = true
  }
}
