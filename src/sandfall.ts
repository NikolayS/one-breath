// Long Island, The Bahamas. Nominal axes and minimum chamber span from
// https://verticalblue.net/deans-blue-hole. Orientation, lips and rock are art.
import * as T from 'three'
import { common, mesh, randGen, vertex } from './ocean.ts'
import { mix, smooth } from './engine.ts'
import { cliffLight, ledgeShadows, outcropMesh } from './seascape.ts'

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
}

// Overlapping irregular curtains, curved out from the lip. Their edges
// sharpen at the spill, then roll up and widen in the trailing plume.
export function sandfalls({ scene, low, sea }) {
  const mat = new T.ShaderMaterial({
    uniforms: sea.u,
    vertexShader: vertex,
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    fragmentShader:
      common +
      `
    varying vec3 P; varying vec2 vUv;
    void main(){
      if(cameraPosition.y>=0. || mirrorPass>.5 || depth>32.) discard;
      float age=1.-vUv.y;
      float x=(vUv.x-.5)*2.;
      float d=-P.y;
      float plume=smoothstep(4.,14.,d);
      float phase=dot(normalize(P.xz),vec2(2.1,2.7));
      float travel=d*(1.12-.011*d)-t*.85;
      // Narrow strands slide over the shelf. Once the ledge drops
      // away, eddies widen the streaks into overlapping clouds.
      // Offset neighbouring flows in space. Multiplying elapsed time
      // by azimuth would stretch them into stripes on a long ascent.
      vec2 uv=vec2(x*4.2+phase,travel*1.51+phase);
      float curl=noise(uv*.67+phase)-.5;
      float roll=noise(uv.yx*.89+phase)-.5;
      uv+=vec2(curl,roll)*(.41+1.04*plume);
      float w=noise(uv);
      float f=noise(uv*2.8+vec2(.12,-t*.13));
      float stream=noise(vec2(uv.x*5.3+f+sin(d*.82+uv.x),travel*.67));
      float s=noise(uv*vec2(13.,4.)+.33*f);
      float grains=noise(vec2(uv.x*25.,travel*9.7)+s);
      float val=.34*w+.26*f+.19*s+.21*grains;
      float edge=abs(x+(.12+.35*plume)*curl);
      float core=(1.-smoothstep(.16,.89,edge))*(1.-smoothstep(.77,.99,abs(x)));
      float flow=smoothstep(.26,.73,val+.26*curl+.24*roll+.26*(stream-.5));
      float a=core*smoothstep(.09,.29,age)*(1.-smoothstep(.56,.98,age));
      a*=mix(.16+.84*stream,.16+.70*flow,plume)*(.20+.80*flow);
      // Thin gaps in the flow open as the grains spread over the drop.
      a*=1.-plume*smoothstep(.61,.84,age)*(.84-.84*smoothstep(.14,.69,w+.27*curl));
      a*=1.-smoothstep(21.,32.,depth);
      if(a<.002) discard;
      vec3 lit=mix(vec3(.29,.42,.46),vec3(1.,.95,.83),.19*flow+.81*val);
      lit*=(1.36+.54*caustic(P))*(1.-.28*plume)*exp(-.024*d)*(1.-.91*dusk);
      gl_FragColor=vec4(fogMix(lit,P),a);
    }`,
  })
  // Separate tongues of sand spill over different parts of the rim.
  const sheets = [
    [-1.71, 1.72, 21],
    [-2.16, 2.2, 26],
    [-2.55, 1.39, 17],
    [-0.62, 1.51, 23],
    [0.25, 1.27, 19],
    [2.61, 0.88, 13],
  ]
  const positions = [],
    uv = [],
    indices = []
  const m = low ? 6 : 12,
    n = low ? 30 : 56
  for (const [az, width, height] of sheets) {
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
            shelf - .09 - 1.17 * smooth((d - .65) / 3.1) -
            .084 * d - 1.5 * smooth((d - 6) / 9) +
            0.16 * cos(a * 28 + d * 0.39) +
            0.45 * layer +
            0.17 * sin(v * 17 + u * 8)
          positions.push(r * sin(a), -d, r * cos(a))
          uv.push(u, 1 - v)
          const i = base + x + y * (m + 1)
          if (x < m && y < n) indices.push(i, i + 1, i + m + 1, i + 1, i + m + 2, i + m + 1)
        }
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  mat.forceSinglePass = true
  // The six spills cover most of the rim, but the lens usually sees
  // only one or two. The motion lives entirely in the fragment shader.
  mesh(scene, geo, mat).userData.sceneryMargin = .02
}
