import { sardineGeometry, sardineMotion, silverSkin } from './silver-school.ts'
import * as T from 'three'
import { randGen, V, vec } from './ocean.ts'
import { fish, schools, livery, type Stock } from './ecology.ts'
import { clamp } from './engine.ts'
import { bottom } from './habitat.ts'
import { avoid, giveWay, place } from './fish-motion.ts'
import { dahabAxis } from './reef-light.ts'
import { garibaldiMesh, territories } from './garibaldi.ts'
import { topsmelt } from './topsmelt.ts'
import { shoalRoute } from './shoals.ts'
const { sin, cos, PI, sqrt } = Math

type Member = {
  a: number, b: number, c: number, e: number, f: number,
  length: number, lane: number, index: number
}

// Territorial damselfish share the swimmer avoidance and orientation of
// schooling fish, but each patrol has its own fixed centre and duration.
function garibaldiPatrol(world) {
  const stations = territories(world)
  if (!stations.length) return () => {}
  const group = garibaldiMesh(world,stations.length)
  const matrix = new T.Matrix4(), p = V(), v = V(), ahead = V(), travel = V()
  const { gait } = group.geometry.attributes
  const yielding = world.swimmer && giveWay(world,stations.length)
  const dt = 1 / 30
  return (t: number) => {
    const diver = world.swimmer?.pos ?? world.player?.root.position ?? world.actor?.root.position
    if (world.swimmer?.v) travel.copy(world.swimmer.v).multiplyScalar(dt)
    else travel.set(0, -(world.dive.v || 0) * dt, 0)
    yielding?.begin(t)
    for (const m of stations) {
      m.path(t,p)
      m.path(t+dt,v).sub(p)
      const soon = m.path(t+.46,ahead).sub(p).length()/(.46*m.length)
      // Bold fish. They let a swimmer come almost within arm's reach.
      const steered = yielding?.steer(m.index,p,v,m.b>.5 ? 1 : -1,.5)
      const veer = diver && !steered ? avoid(p,v,diver,travel,m,2.8) : 0
      // Lean and bend into the turn that comes next.
      const flat = Math.hypot(v.x,v.z) || 1, wide = Math.hypot(ahead.x,ahead.z) || 1
      const turn = steered ? clamp(.46*steered.turn,-1,1) : (v.z*ahead.x-v.x*ahead.z)/(flat*wide)
      const bank = clamp(.62*turn+.49*veer+.053*sin(2.2*t+m.index),-.42,.42)
      // Strokes follow the work. They build as the fish pulls away and fade
      // to a slow sweep while the pectorals hold it in place.
      const speed = v.length()/(dt*m.length)
      const effort = Math.min(1.1,.12+.27*speed+.8*Math.max(0,soon-speed))
      gait.setXYZW(m.index,(2*PI*((m.travelled(t)+(steered?.swum ?? 0))/(.72*m.length)+.55*t)+4.81*m.index)%(2*PI),effort,
        clamp(.8*turn+.5*veer,-.75,.75),0)
      // It hangs level on those fins too, and tips only as far as it swims.
      v.y *= flat/(flat+.24*dt)
      place(matrix,p,v,bank,m.length,m.length)
      group.setMatrixAt(m.index,matrix)
    }
    group.instanceMatrix.needsUpdate = gait.needsUpdate = true
  }
}

function fishGeometry(compact: boolean, jack: boolean) {
  const pos = [],
    uv = [],
    indices = []
  const rings = jack ? 13 : compact ? 12 : 18
  const sides = jack ? 10 : compact ? 8 : 12
  // Blunt brow, deep shoulder and narrow peduncle before the swept fork.
  const shoulder = [.009,.109,.142,.16,.162,.151,.131,.109,.082,.054,.031,.019,.015]
  for (let j = 0; j < rings; j++) {
    const a = j / (rings-1),
      x = a - 0.43,
      profile = Math.pow(Math.max(0.001, sin(PI * a)), 0.6),
      r = jack ? shoulder[j] : 0.14 * profile * (1.52 - a)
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
  const fins = jack
    ? [[.496,0],[.76,.212],[.7,.094],[.577,0],[-.077,.144],[.148,.22],[.057,.132]]
    : [[0.49, 0], [0.76, 0.19], [0.662, 0.04], [0.59, 0], [0.1, 0.06], [0.28, 0.213], [0.015, 0.1]]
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
  geo.setIndex(indices)
  return geo
}

// Tapered body, forked tail, paired fins. Each fish bends along the local axis.
// A site can add a second cast, on a route of its own.
type Cast = { stock: Stock, glow?: number, small?: boolean, route?: (time: number, member: Member, at: T.Vector3) => void }
export function fishSchool(world, offshore = false, cast?: Cast) {
  const { sea, scene, dive: { site } } = world
  const rng = randGen(122 + site.id + (cast ? 1000 + cast.stock[3] : 0))
  const { feature, water } = site
  const tank = site.design?.style === 'aquarium'
  if (!tank && (site.indoor || site.pool)) return
  const mass = feature === 'sardines' || feature === 'jacks'
  const saddle = !offshore && world.zone == null && site.id === 1
  if (water === 'kelp') {
    world.school = garibaldiPatrol(world)
    return
  }
  if (!offshore && (feature === 'canyon' || feature === 'casa')) {
    const shoal = topsmelt(world)
    // The deep canyon stations are beyond the species' rocky shelf range.
    const reef = (world.dive.target ?? 10) <= 30 ? garibaldiPatrol(world) : null
    world.school = (t: number, d: number) => {
      reef?.(t)
      shoal(t, d)
    }
    return
  }
  const cenote = water === 'cenote'
  const [first, second, count, ...levels] = cast?.stock ?? schools[site.id]
  const flank = [fish[first], fish[second]]
  const N = offshore ? (world.low ? 36 : 76) : world.low
    ? Math.max(4, Math.round(count * (mass ? 1/3 : .48))) : count
  const bait = feature === 'sardines' && !cast
  const jack = feature === 'jacks' && !cast
  const compact = saddle || cast?.small || site.id === 8 || mass
  const geo = bait ? sardineGeometry() : fishGeometry(compact, jack)
  geo.setAttribute('fishId', new T.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => i), 1))
  geo.computeVertexNormals()
  const mat = sea
    .mat(
      tank ? 0xf7cc47 : water === 'dahab' ? 0xe5ae66 : 0x8bb5c3,
      0.97,
      cast?.glow ?? 0.09,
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
    (bait ? 'attribute float neighbour;\n' : '') +
    'uniform float t;attribute float fishId;varying float coverage,individual;\n' +
    mat.vertexShader.replace(
      'p=instanceMatrix*p;',
      `${bait ? sardineMotion : 'float id = fishId;'}
       individual=id;
       float rhythm=fract(id*.618);
       float stroke=.27+.73*smoothstep(-.55,.1,sin(t*1.78+id*4.));
       float drive=.196*stroke;
       if(abs(p.z)>.075)p.y+=.026*sin(t*9.+id);
       float beat=t*(6.2+rhythm*3.7)+id*13.+.68*sin(1.46*t+id)-p.x*4.3;
       float span=max(.0,p.x+.18);
       n.x-=n.z*drive*span*(2.*sin(beat)-4.3*span*cos(beat));
       p.z+=drive*sin(beat)*span*span;
       p=instanceMatrix*p;
       ${bait ? 'p.xyz+=shift;' : ''}
       // Fade the entire instance when a chase lens passes through a school.
       // Never resize or steer an animal in response to camera rotation.
       vec3 delta=(modelMatrix*(instanceMatrix[3]${bait ? '+vec4(shift,0.)' : ''})).xyz-cameraPosition;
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
       paint=mix(vec3(.035,.023,.016),paint,smoothstep(.018,.028,eye));${cast?.glow && sea.u.dusk.value ? 'paint*=1.-.72*dusk;' : ''}`,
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
  const survey = world.zone != null
  const local = !survey && !offshore && !cast && shoalRoute(site.id, world.waterDay?.visit, sea.u.dusk?.value >= .65)
  if (local) {
    // Bind the tail beats to the same visit clock as the formation.
    mat.uniforms.t = { value: 0 }
    if (bait || jack) silverSkin(mat, bait)
    else if (site.id === 8) {
      mat.fragmentShader = 'uniform float shoalTime;\n' + mat.fragmentShader.replace('vec3 result=fogMix(c,P);', `
        float turn=sin(.84*P.z+.74*shoalTime+.28*P.y+.44*fract(.618*individual));
        float glint=smoothstep(.71,.99,turn)*smoothstep(.28,.91,dot(n,v));
        c+=vec3(.65,.84,.91)*(.058+.46*glint)*(.4+.6*nl)*(1.-dusk);
        vec3 result=fogMix(c,P);`)
      mat.uniforms.shoalTime = mat.uniforms.t
    }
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

  const east = cos(dahabAxis), south = sin(dahabAxis)
  const depths = survey ? [1.7, 2.35, 3.1, 3.8] : levels.map(d => Math.min(d, site.max - 2.5))
  const confined = cenote || water === 'lake'
  function path(t: number, m: Member, p: T.Vector3) {
    const { a, b, c, e, f, index: i, lane: g } = m
    if (cast?.route) cast.route(t, m, p)
    else if (local) local(t, m, p)
    else if (offshore) {
      const run = t*(.088 + .023*e) + (a - .5)*2.3 + i%3*1.1 - 1.2
      p.set(
        6.6*sin(run),
        1.14*sin(1.48*run + .47) + 2.65*(b - .5) - i%3*.61 + .09*sin(t*1.53 + c*5),
        2.4*cos(run) + 3.2*(c - .5),
      )
    } else if (saddle && g<3) {
      // Three runs of fusiliers pass in front of the coral lips, one above
      // the other. Keep the fourth group beside the deep line.
      const phase = .16*t + g*2.64 + 1.66*a + .18*sin(t*.49 + 4*c)
      const along = 5.56 + (.46 + .37*b)*cos(phase) + .73*(c-.5)
      const across = 3.78*sin(phase) + 2.05*(b-.5)
      const depth = 5.15 + 1.15*g + 1.88*(e-.5) + .38*cos(phase+.8*b) + .11*sin(t*1.3+5*a)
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
    else if (world.shoreFloor) p.y = Math.max(p.y, .85 - world.shoreFloor(p.x, p.z))
  }

  const matrix = new T.Matrix4(), p = V(), v = V(), swimmer = V(), travel = V()
  // In the dense curtain five neighbours share one flow sample and
  // avoidance response. Preserve individual lengths, tail phases and
  // lens culling. Fixed offsets in the water keep turns from whipping
  // the outer fish around the centre of the group.
  const curtain = local && site.id === 44
  const centre = V(), velocity = V()
  const dt = 1 / 30
  const yielding = world.swimmer && giveWay(world, N)
  world.school = (t: number, d: number) => {
    school.visible = offshore ? d > 36 : d < (cenote ? 17 : mass ? 35 : 63)
    if (!school.visible) return
    if (local) mat.uniforms.t.value = t
    const diver = world.swimmer?.pos ?? world.player?.root.position ?? world.actor?.root.position
    if (diver) swimmer.copy(diver).sub(school.position)
    if (world.swimmer?.v) travel.copy(world.swimmer.v).multiplyScalar(dt)
    else travel.set(0, -(world.dive.v || 0) * dt, 0)
    const radius = mass ? 4.55 : 3.25
    yielding?.begin(t)
    let veer = 0, wave = 0
    for (const m of members) {
      if (!curtain || m.index%5 === 0) {
        path(t, m, p)
        // Wrasse dart, then reverse away from the gills. The shoulders
        // follow the preceding fraction of a second through the turn.
        if (local && site.id === 43 && m.lane < 2) {
          path(t-.2, m, v)
          v.sub(p).multiplyScalar(-dt/.2)
        } else {
          path(t + dt, m, v)
          v.sub(p)
        }
        veer = yielding ? clamp(.2*yielding.steer(m.index, p, v, m.b > .5 ? 1 : -1, .95).turn, -.96, .96)
          : diver ? avoid(p, v, swimmer, travel, m, radius) : 0
        if (local) wave = bait ? .47*sin(1.23*p.z+1.93*t+.68*p.y)
          : jack ? .34*sin(.94*p.y+1.47*t-.68*p.z)
          : .21*sin(.84*p.z+.74*t+.28*p.y)
        if (curtain) {
          centre.copy(p)
          velocity.copy(v)
        }
      } else {
        const pulse = 1.21*t + 6*m.e
        p.set(centre.x+.48*(m.b-.5)+.032*sin(pulse), centre.y+.58*(m.c-.5), centre.z+.94*(m.a-.5))
        v.copy(velocity)
        v.x += .032*1.21*dt*cos(pulse)
      }
      const bank = .11*sin(t*1.18 + m.e*6) + .49*veer + wave
      place(matrix, p, v, bank, m.length, m.length * flank[m.lane >> 1][2])
      school.setMatrixAt(m.index, matrix)
    }
    school.instanceMatrix.needsUpdate = true
  }
}
