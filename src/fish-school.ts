import * as T from 'three'
import { randGen, V, vec } from './ocean.ts'
import { fish, schools, livery } from './ecology.ts'
import { clamp } from './engine.ts'
import { bottom } from './habitat.ts'
import { dahabAxis } from './reef-light.ts'
import { garibaldiMesh, territories } from './garibaldi.ts'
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
function avoid(p: T.Vector3, v: T.Vector3, diver: T.Vector3, travel: T.Vector3, member: Pick<Member,'b'>, radius: number) {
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

// Territorial damselfish share the swimmer avoidance and orientation of
// schooling fish, but each patrol has its own fixed centre and duration.
function garibaldiPatrol(world) {
  const stations = territories(world)
  const group = garibaldiMesh(world,stations.length)
  const matrix = new T.Matrix4(), p = V(), v = V(), ahead = V(), travel = V()
  const dt = 1 / 30
  return (t: number) => {
    const diver = world.swimmer?.pos ?? world.player?.root.position ?? world.actor?.root.position
    if (world.swimmer?.v) travel.copy(world.swimmer.v).multiplyScalar(dt)
    else travel.set(0, -(world.dive.v || 0) * dt, 0)
    for (const m of stations) {
      m.path(t,p)
      m.path(t+dt,v).sub(p)
      m.path(t+.46,ahead).sub(p).normalize()
      const veer = diver ? avoid(p,v,diver,travel,m,2.8) : 0
      const roll = (v.x*ahead.z-v.z*ahead.x) / (v.length() || 1)
      const bank = clamp(.68*roll+.49*veer+.053*sin(2.2*t+m.index),-.4,.4)
      place(matrix,p,v,bank,m.length,m.length)
      group.setMatrixAt(m.index,matrix)
    }
    group.instanceMatrix.needsUpdate = true
  }
}

// Tapered body, forked tail, paired fins. Each fish bends along the local axis.
export function fishSchool(world, offshore = false) {
  const { sea, scene, dive: { site } } = world
  const rng = randGen(122 + site.id)
  const { feature, water } = site
  const tank = site.design?.style === 'aquarium'
  if (!tank && (site.indoor || site.pool)) return
  const mass = feature === 'sardines' || feature === 'jacks'
  const shelf = feature === 'canyon' || feature === 'casa'
  const saddle = !offshore && world.zone == null && site.id === 1
  if (water === 'kelp') {
    world.school = garibaldiPatrol(world)
    return
  }
  const cenote = water === 'cenote'
  const [first, second, count, ...levels] = schools[site.id]
  const flank = [fish[first], fish[second]]
  const N = offshore ? (world.low ? 36 : 76) : world.low && !shelf
    ? Math.max(4, Math.round(count * (mass ? 1/3 : .48))) : count
  const pos = [],
    uv = [],
    indices = []
  // At the saddle the fish patrol several metres off the line. Keep
  // the fork, pectorals and full body length but use fewer rings for
  // these small silhouettes. Close-range photo subjects stay detailed.
  const rings = saddle ? 12 : 18, sides = saddle ? 8 : 12
  for (let j = 0; j < rings; j++) {
    const a = j / (rings-1),
      x = a - 0.43,
      profile = Math.pow(Math.max(0.001, sin(PI * a)), 0.6),
      r = 0.14 * profile * (1.52 - a)
    for (let i = 0; i < sides; i++) {
      const f = (i * PI) / (sides/2)
      pos.push(x, sin(f) * r, r * 0.42 * cos(f))
      uv.push(a, sin(f) * r)
      const k = j * sides + i,
        l = j * sides + ((i + 1) % sides)
      if (j) indices.push(k - sides, l - sides, k, l - sides, l, k)
    }
  }
  // Side profiles of the tail and dorsal fin, mirrored below the spine.
  const fins = [[0.49, 0], [0.76, 0.19], [0.662, 0.04], [0.59, 0], [0.1, 0.06], [0.28, 0.213], [0.015, 0.1]]
  for (const s of [-1, 1]) {
    const k = pos.length / 3
    for (const [x, y] of fins) {
      pos.push(x, y * s, 0)
      uv.push(x + 0.43, y * s)
    }
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 4, k + 5, k + 6)
    // Paired pectorals extend out of the flank. Leave the span from
    // snout to fork untouched so the measured lengths stay consistent.
    const reach = .063 * s
    pos.push(-.155,.009,reach*.7, -.072,.034,reach, .109,-.049,reach*1.78, .014,-.083,reach*1.4)
    uv.push(.275,.009, .358,.034, .539,-.049, .444,-.083)
    indices.push(k+7,k+8,k+9,k+7,k+9,k+10)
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
          : water === 'dahab'
            ? 0xe5ae66
            : 0x8bb5c3,
      0.97,
      feature === 'casa' ? .27 : 0.09,
    )
    .clone()
  Object.assign(mat.uniforms, sea.u, {
    flankA: { value: vec(flank[0][0]) }, flankB: { value: vec(flank[1][0]) },
    trimA: { value: vec(flank[0][1]) }, trimB: { value: vec(flank[1][1]) },
    markings: { value: new T.Vector2(flank[0][5], flank[1][5]) },
  })
  // Slight variations in cadence and pauses break up parallel rows of
  // synchronised tails. Bend the normal with the spine for moving highlights.
  mat.vertexShader =
    'uniform float t;attribute float fishId;varying float coverage,individual;\n' +
    mat.vertexShader.replace(
      'p=instanceMatrix*p;',
      `individual=fishId;
       float rhythm=fract(fishId*.618);
       float stroke=.27+.73*smoothstep(-.55,.1,sin(t*1.78+fishId*4.));
       float drive=.196*stroke;
       if(abs(p.z)>.075)p.y+=.026*sin(t*9.+fishId);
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
    'varying float coverage;\n' + livery +
    mat.fragmentShader.replace(
      'vec3 paint=base;',
      `if(coverage<1. && hash(floor(gl_FragCoord.xy))>coverage)discard;
       float eye=distance(vUv,vec2(.145,.036));
       vec3 paint=flankPaint(vUv);
       paint=mix(paint,vec3(.89,.77,.53),.56*(1.-smoothstep(.029,.041,eye)));
       paint=mix(vec3(.035,.023,.016),paint,smoothstep(.018,.028,eye));`,
    )
  if (saddle) {
    // Sun on turning flanks. Apply this before the ordinary path loss
    // so fish passing below the ledges lose the warm return first.
    mat.fragmentShader = mat.fragmentShader.replace('vec3 result=fogMix(c,P);', `
      float sun=(1.-smoothstep(4.,12.,-P.y))*(1.-dusk);
      float side=smoothstep(.18,.93,dot(n,v));
      c+=paint*vec3(1.,.61,.38)*sun*(.32+.79*side+.35*nl);
      vec3 result=fogMix(c,P);`)
  }
  const school = new T.InstancedMesh(geo, mat, N)
  school.name = 'School'
  if (offshore) {
    mat.defines.ARCH_SWIM = 1
    school.position.set(0, -58.5, -43)
  }
  school.frustumCulled = false
  scene.add(school)

  // x=-.43 to x=.76 includes the forked tail. Set the complete length
  // in metres. Keep the cenote fish small, sparse and in the light.
  const members: Member[] = Array.from({ length: N }, (_, index) => {
    const a = rng(), b = rng(), c = rng(), e = rng(), f = rng()
    const lane = index % 4
    const [, , , min, max] = flank[lane >> 1]
    const size = tank ? .18 + .31*f : Math.min(cenote ? .155 : offshore ? .225 : 1, min + (max - min)*f)
    return { index, a, b, c, e, f, lane, length: size / 1.19 }
  })

  const survey = world.zone != null
  const east = cos(dahabAxis), south = sin(dahabAxis)
  const depths = survey ? [1.7, 2.35, 3.1, 3.8] : levels.map(d => Math.min(d, site.max - 2.5))
  const confined = cenote || water === 'lake'
  function path(t: number, m: Member, p: T.Vector3) {
    const { a, b, c, e, f, index: i, lane: g } = m
    if (offshore) {
      const run = t*(.088 + .023*e) + (a - .5)*2.3 + i%3*1.1 - 1.2
      p.set(
        6.6*sin(run),
        1.14*sin(1.48*run + .47) + 2.65*(b - .5) - i%3*.61 + .09*sin(t*1.53 + c*5),
        2.4*cos(run) + 3.2*(c - .5),
      )
    } else if (saddle && g<3) {
      // Two pockets of goldies hold just off the coral lips. Individuals
      // turn back to cover in a ripple. A longer run of fusiliers passes
      // below them. Keep the fourth group beside the deep line.
      const side = g===0 ? -1 : 1
      const goldie = g<2
      const drift = goldie ? .42 : .16
      const phase = drift*t + g*2.64 + 1.66*a + .18*sin(t*.49 + 4*c)
      const along = (goldie ? 6.96 : 5.56) + (.46 + .37*b)*cos(phase) + .73*(c-.5)
      const across = goldie
        ? side*(2.68+1.98*(b-.5)) + (.51+.41*f)*sin(phase)
        : 3.78*sin(phase) + 2.05*(b-.5)
      const depth = (goldie ? 4.31+.94*g : 7.45) + (goldie ? 1.37 : 1.88)*(e-.5)
        + .38*cos(phase+.8*b) + .11*sin(t*1.3+5*a)
      p.set(east*across - south*along, -depth, -south*across - east*along)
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
      const kind = g < 2 ? first : second
      const graze = kind === 'anthias' || kind === 'damselfish' || kind === 'tang'
      const compact = graze || confined
      const pace = graze ? .226 : confined ? .143 : .129
      const phase = t*pace + g*1.55 + .85*c + .12*sin(.57*t + 5*a) + site.id*.452
      const rx = (compact ? 1.04 : 2.23) + .42*b
      const x = (compact ? -2.96 : -4.2) - 1.79*a + rx*cos(phase)
      const z = (compact ? .88 : 2.18)*sin(phase) + b*1.26 + (compact ? .77 : -.12) + .15*cos(phase*2.6 + e)
      const d = depths[g] + (compact || survey ? .47 : 1.18)*e + .16*sin(.83*t + b*6) + .14*cos(1.4*phase)
      p.set(x, -d, z)
    }
    if (survey) p.y = Math.max(p.y, .84 - bottom(p.x, p.z, world.zone))
    else if (world.shoreFloor && feature !== 'casa') p.y = Math.max(p.y, .85 - world.shoreFloor(p.x, p.z))
  }

  const matrix = new T.Matrix4(), p = V(), v = V(), swimmer = V(), travel = V()
  const dt = 1 / 30
  // The deep canyon stations are beyond the species' rocky shelf range.
  const marginFish = shelf && (world.dive.target ?? 10) <= 30 ? garibaldiPatrol(world) : null
  world.school = (t: number, d: number) => {
    marginFish?.(t)
    school.visible = offshore ? d > 36 : d < (shelf || cenote ? 17 : mass ? 35 : 63)
    if (!school.visible) return
    const diver = world.swimmer?.pos ?? world.player?.root.position ?? world.actor?.root.position
    if (diver) swimmer.copy(diver).sub(school.position)
    if (world.swimmer?.v) travel.copy(world.swimmer.v).multiplyScalar(dt)
    else travel.set(0, -(world.dive.v || 0) * dt, 0)
    const radius = mass ? 4.55 : 3.25
    for (const m of members) {
      path(t, m, p)
      path(t + dt, m, v)
      v.sub(p)
      const veer = diver ? avoid(p, v, swimmer, travel, m, radius) : 0
      const bank = .11*sin(t*1.18 + m.e*6) + .49*veer
      place(matrix, p, v, bank, m.length, m.length * flank[m.lane >> 1][2])
      school.setMatrixAt(m.index, matrix)
    }
    school.instanceMatrix.needsUpdate = true
  }
}
