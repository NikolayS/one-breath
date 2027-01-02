// Long Island, The Bahamas. Nominal axes and minimum chamber span from
// https://verticalblue.net/deans-blue-hole. Orientation, lips and rock are art.
import * as T from 'three'
import { common, mesh, randGen } from './ocean.ts'
import { mix, smooth } from './engine.ts'
import { cliffLight, ledgeShadows, outcropMesh } from './seascape.ts'
import { reefDen } from './reef-den.ts'
import { morayInDen } from './red-sea.ts'

const { sin, cos, PI } = Math
const ellipse = (a, x, z) => 1 / Math.hypot(sin(a) / x, cos(a) / z)
const rim = (a) => ellipse(a, 12.5, 17.5)
// The eroded shelves do not break into the chamber at one constant
// depth. Vary the spring line around the rim, with a continuous wrap.
function undercut(a: number) {
  return 14.5 + 1.36*sin(5*a+.48*sin(8*a)) + .73*cos(13*a) + .24*sin(27*a)
}
export function deansSection(a, d) {
  const ledge = smooth((d - 1.1) / 3.1)
  const opening = ellipse(a, 22.5, 27.5)
  const throat = rim(a)
  // A wide sloping shelf, two balconies and the undercut below them.
  const lip = .67 * smooth((d - .4) / 7.3) + .33 * smooth((d - 8.1) / 2.1)
  const bowl = mix(mix(opening, throat, lip), 51.5, smooth((d - undercut(a)) / 12.5))
  const folds = 0.51 * sin(11 * a - 0.29 * d) + 0.28 * cos(26 * a + d * 0.56) + 0.18 * sin(d * 3.6 + 4 * a)
  return (
    bowl +
    .48 * sin(4 * a) + .33 * cos(7 * a) - .19 * sin(13 * a) +
    ledge * (0.2 + folds) +
    0.65 * sin(2 * a + d * 0.61)
  )
}
export function bahamas(world, material) {
  const { scene, low } = world
  const rng = randGen(172)
  const across = low ? 112 : 176
  const rows = low ? 85 : 135
  const wall = new T.PlaneGeometry(1, 1, across, rows)
  const p = wall.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = (i % (across + 1)) / across
    const v = Math.floor(i / (across + 1)) / rows
    const d = 0.31 + 40 * (0.32 * v + 0.68 * v * v)
    const a = PI * (0.62 + 2 * u)
    const side = smooth((d - 1.15) / 2.1)
    // Vertical solution channels interrupt the bedding. Fade the small
    // cuts on the coarser grid so they never alias into diagonal stripes.
    const slot = 7*a + .071*d + .53*sin(3*a+.16*d) + .16*cos(17*a-.51*d)
    const cleft = Math.max(0,1-3.1*Math.abs(sin(slot)))
    const seam = d+.46*sin(8*a+.5*d)+.29*cos(16*a-.43*d)+.78*cleft
    const lip = .28*Math.tanh(3.3*sin(2.13*seam))*(.68+.48*cos(5*a+.17*d))
    const grain = (low ? .09 : .19)*sin(43*a+.36*d)*cos(2.7*d+12*a)
    const r = deansSection(a,d) + side*(lip+grain+.86*cleft)
    const edge = 0.08 * sin(11 * a + d) + 0.15 * side * sin(3 * d + a * 17)
    p.setXYZ(i, r * sin(a), -d + edge, r * cos(a))
  }
  wall.computeVertexNormals()
  material.defines.CLIFF_LIGHT = 1
  cliffLight(wall,across,rows)
  const shadow = ledgeShadows(wall,across)
  const chamber = mesh(scene, wall, material)
  chamber.userData.sceneryMargin = .02
  chamber.renderOrder = 5
  const count = low ? 85 : 176
  const stone = outcropMesh('bank',low)
  const boulders = (world.reefRocks = new T.InstancedMesh(stone, material, count))
  const ob = new T.Object3D()
  for (let i = 0; i < count; i++) {
    const a = 2 * PI * rng()
    const d = 2.25 + rng() ** 1.45 * 16
    // Pick the nearest point of the eroded wall, rather than placing
    // suspended boulders on its average radius.
    const row=Math.round(rows*(Math.sqrt(.32**2+2.72*(d-.31)/40)-.32)/1.36)
    const col=Math.round(((a/(PI*2)+.69)%1)*across)
    const j=row*(across+1)+col
    const k = 0.18 + rng() ** 2 * 0.81
    ob.position.fromBufferAttribute(p,j)
    ob.rotation.set(0.21 * rng(), a, -.18 + .36 * rng(),'YXZ')
    ob.scale.set(k * (1.46+.64*sin(6*a-d)), k * (.64+.26*cos(13*a)), k * (.42+.17*sin(11*a+d)))
    ob.updateMatrix()
    shadow(j,ob.matrix)
    boulders.setMatrixAt(i, ob.matrix)
  }
  // The last visible ledge leaves the diver’s view during the duck dive.
  // Keep the transition into the expensive chamber shader stable.
  boulders.renderOrder = 4
  boulders.userData.keepDraw = true
  scene.add(boulders)
  boulders.userData.sceneryMargin = .02
  if (world.waterDay) {
    // A shaded crack where the player can look down from the edge of
    // the swim area. Use the same stone and light as the adjacent wall.
    // The animal is representative of the region, not a sighting report.
    const rig = new T.Group()
    rig.name = 'West ledge'
    rig.position.set(-16.97,-5.03,0)
    rig.rotation.y = PI/2
    const shape = { radius: 1.62, above: 1.02, below: 1.63, width: .35, height: .136,
      depth: .59, tail: 2, climb: .18, sweep: 2.25, foot: .4, shoulders: .35, light: .84, seed: 937 }
    scene.add(rig)
    const rock = reefDen(rig, shape, low, material)
    rig.updateMatrixWorld()
    const animate = morayInDen(world, rig, { species:'green', size:1.04, rise:.38 }, rock, shape)
    world.ledgeLife = (time: number, player: T.Vector3) => {
      rig.visible = player.y > -19
      if (rig.visible) animate(time,player)
    }
  }
}

// A release from one lip arrives at the foot of the plume later. Different
// grains fall at different rates. The fine fraction hangs in the water long
// after the coarse sand has stopped. Durations are for the game, not field
// measurements. Daan Verhoeven's footage: youtube.com/watch?v=pYrT0KFPFmo
const spills = [
  // Bearing, width, reach, phase in seconds, interval, strength.
  [-1.71, 1.72, 21,  76, 104, .86],
  [-2.16, 2.20, 26, -13, 143, .98],
  [-2.55, 1.39, 17,  12, 112, .88],
  [ -.62, 1.51, 23,  54, 134, .74],
  [  .25, 1.27, 19,  24, 118, .52],
  [ 2.61,  .88, 13, -39, 107, .62],
]

export function sandfalls({ scene, low, sea }) {
  const mat = new T.ShaderMaterial({
    uniforms: sea.u,
    vertexShader: `
      uniform vec4 visit;
      attribute vec4 source;
      varying vec3 P;
      varying vec2 vUv, strength;
      void main(){
        P=position; vUv=uv;
        float d=-P.y, back=source.w;
        float plume=smoothstep(3.,14.,d);
        float release=visit.x+visit.y+source.x;
        float lag=(d-.6)*(.78+.57*plume)+plume*(back*3.+sin(uv.x*6.+source.x));
        float born=release-lag;
        float phase=mod(born,source.y);
        float burst=.83+.17*cos(4.9*floor(born/source.y)+source.x*.07);
        float span=(13.+17.*visit.w+8.*source.z)*(.66+.34*burst);
        float surge=smoothstep(0.,3.8,phase)*(1.-smoothstep(span*.52,span,phase));
        float silt=smoothstep(3.,13.,phase)*(1.-smoothstep(span,span+20.,phase));
        float wave=1.+.12*sin(phase*1.42+source.x)+.09*sin(phase*.81);
        strength=source.z*burst*vec2(surge*wave*(1.-back*.4),silt*plume);
        // The sheets share a lip but separate in open water.
        P.xz+=vec2(.18,.12)*plume*sin(.31*d-.23*release+source.x+back);
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    fragmentShader:
      common +
      `
    uniform vec4 visit;
    varying vec3 P; varying vec2 vUv,strength;
    void main(){
      float age=1.-vUv.y;
      float x=(vUv.x-.5)*2.;
      float fine=1.-smoothstep(.45,1.4,fwidth(x)*96.);
      if(cameraPosition.y>=0. || mirrorPass>.5 || depth>32. || max(strength.x,strength.y)<.004) discard;
      float d=-P.y;
      float plume=smoothstep(4.,14.,d);
      float phase=dot(normalize(P.xz),vec2(2.1,2.7));
      float clock=visit.x+visit.y;
      float travel=d*(.72+.028*d)-clock*.91;
      // Narrow strands slide over the shelf. Once the ledge drops
      // away, eddies widen the streaks into overlapping clouds.
      // Offset neighbouring flows in space. Multiplying elapsed time
      // by azimuth would stretch them into stripes on a long ascent.
      vec2 uv=vec2(x*4.2+phase,travel*1.51+phase);
      float curl=noise(uv*.67+phase)-.5;
      float roll=noise(uv.yx*.89+phase)-.5;
      uv+=vec2(curl,roll)*(.41+1.04*plume);
      float w=noise(uv);
      float f=noise(uv*2.8+vec2(.12,-clock*.13));
      float stream=noise(vec2(uv.x*5.3+f+sin(d*.82+uv.x),travel*.67));
      float s=noise(uv*vec2(13.,4.)+.33*f);
      float grains=noise(vec2(uv.x*25.,travel*9.7)+s);
      float val=.34*w+.26*f+.19*s+.21*grains;
      float edge=abs(x+(.12+.35*plume)*curl);
      float core=(1.-smoothstep(.16,.89,edge))*(1.-smoothstep(.77,.99,abs(x)));
      float flow=smoothstep(.26,.73,val+.26*curl+.24*roll+.26*(stream-.5));
      float body=mix(.04+.96*stream,.12+.80*flow,plume)*(.16+.84*flow);
      // Fines settle much more slowly and feather out to either side.
      // Give them a separate flow field. Otherwise a quiet patch of silt
      // inherits the same vertical streaks as freshly falling sand.
      vec2 eddy=vec2(phase+2.4*x+.24*sin(.84*d+phase+.19*clock),d*.61-clock*.066);
      float veil=noise(eddy+.46*noise(eddy.yx*.72+phase));
      float dust=.24*strength.y*smoothstep(.17,.85,veil);
      float a=smoothstep(.008,.14,age)*(1.-smoothstep(.60,.98,age));
      float grain=0.;
      if(fine>0. && strength.x>.01){
        vec2 q=vec2(96.*x+1.6*curl,travel*21.+phase);
        float h=hash(floor(q));
        float r=length(fract(q)-vec2(.29+.42*h,.5));
        grain=fine*smoothstep(.61,.94,h)*(1.-smoothstep(.08,.41,r));
      }
      float tail=1.-smoothstep(.16,.93,abs(x+.24*(veil-.5)));
      a*=core*strength.x*(.7*body+.52*grain)+tail*dust;
      // Thin gaps in the flow open as the grains spread over the drop.
      a*=1.-plume*smoothstep(.61,.84,age)*(.84-.84*smoothstep(.14,.69,w+.27*curl));
      a*=1.-smoothstep(21.,32.,depth);
      if(a<.002) discard;
      vec3 lit=mix(vec3(.38,.54,.54),vec3(1.,.93,.78),.26*flow+.74*val);
      // Resolve glints only where several pixels cover a grain cluster.
      lit+=vec3(.42,.35,.26)*grain*strength.x;
      lit*=(1.08+visit.z*(.23+.48*caustic(P)))*(1.-.24*plume)*exp(-.021*d)*(1.-.91*dusk);
      gl_FragColor=vec4(fogMix(lit,P),a);
    }`,
  })
  const positions = [],
    source = [],
    uv = [],
    indices = []
  const m = low ? 6 : 12,
    n = low ? 30 : 56
  for (const [az, width, height, offset, interval, rate] of spills) {
    for (let layer = 0; layer < (low ? 1 : 2); layer++) {
      const base = positions.length / 3
      for (let y = 0; y <= n; y++) {
        const v = y / n,
          d = 0.62 + height * (v * 0.29 + 0.71 * v * v)
        for (let x = 0; x <= m; x++) {
          const u = x / m
          const a = az + (u - 0.5) * width * (0.095 + 0.38 * v * v) + 0.036 * sin(d * 0.35 + az) + layer * 0.053
          // The falling grains leave the ledge and no longer trace the
          // grooves in the wall behind them.
          const shelf = mix(deansSection(a, d), rim(a), smooth((d - 5) / 6))
          const r =
            shelf + .27 - 1.53 * smooth((d - .65) / 3.1) -
            .084 * d - 1.5 * smooth((d - 6) / 9) +
            0.16 * cos(a * 28 + d * 0.39) +
            0.45 * layer +
            0.17 * sin(v * 17 + u * 8)
          positions.push(r * sin(a), -d, r * cos(a))
          source.push(offset, interval, rate, layer)
          uv.push(u, 1 - v)
          const i = base + x + y * (m + 1)
          if (x < m && y < n) indices.push(i, i + 1, i + m + 1, i + 1, i + m + 2, i + m + 1)
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('source', new T.Float32BufferAttribute(source, 4))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  mat.forceSinglePass = true
  // The six spills cover most of the rim, but the lens usually sees
  // only one or two. The motion lives entirely in the shaders.
  mesh(scene, geo, mat).userData.sceneryMargin = .24
}
