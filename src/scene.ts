import { signedCopy } from './address.ts'
import { lightGraphics, openCanvas, retiredCanvas, retireCanvas } from './graphics.ts'
import { poolScene } from './pool-deck.ts'
import { hasCliff, sceneryView } from './visibility.ts'
import { WarmUp, shareInstanced, shareLayout } from './warm-up.ts'
import { type DiveTeams, diveTeams } from './dive-teams.ts'
import { NightTeams, nightTeams } from './night-teams.ts'
import { holdAll } from './pair-view.ts'
import { ascentView } from './ascent-view.ts'
import { archView, dahabAxis, splitCliff } from './reef-light.ts'
import { fault } from './arch.ts'
import { drawLabel, plateFace, plateTags } from './tags.ts'
import { fishSchool } from './fish-school.ts'
import { benthos, cliffLight, geology, ledgeShadows, outcropMesh, relief } from './seascape.ts'
import { littoral } from './littoral.ts'
import { DeepSafety, scooterTeam } from './safety.ts'
import { enough, sharpness, thin } from './companion.ts'
import { type Sight, blinkDuration, creatures, glimpse, liveFace, recoveringFace, watchful } from './gaze.ts'
import { Officials, answerer, outside, comeRound, faceBearing, gather, laneEscort, meetEyes, official, pairBearing, regard, reply, restsAhead, roundFront, shoulderTurn, turnTo } from './observer.ts'
import { shoal } from './shoal.ts'
import { rootCurtain } from './deadwood.ts'
import { Strata } from './strata.ts'
import { roofed, waterColumn } from './layers.ts'
import { shoresAngle } from './bathymetry.ts'
import { restingCroc } from './steve.ts'
import { driftPose, driftCamera, floatHead, forestSites, bankRadius, reefSites } from './drift.ts'
import { forestBank } from './bank.ts'
import { broadcastShot, cameraPod, escortApproach, escortDepth, hoodHeight, pilot, runPod } from './broadcast.ts'
import { flotation } from './buoy.ts'
import { boardStone, liftBag, sledRig } from './sled.ts'
import { compactFloat, floatCover, tubeRadii } from './float-fit.ts'
import { DiveLine } from './dive-line.ts'
import { carabiner, lanyard, settleRig } from './lanyard.ts'
import { waterline, snorkelPose, clearSurface } from './surface.ts'
import { laneMotion, seatAtWall, wallHeading } from './pool-motion.ts'
import { blockCamera } from './block-start.ts'
import { EyeMist } from './eye-mist.ts'
import { exchangeBearing, holdView, settling } from './static.ts'
import { Horizon, pacificSwell } from './horizon.ts'
import { current } from './swell.ts'
import { mist } from './mist.ts'
import { FrameBudget } from './performance.ts'
import { uploadWith } from './scene-image.ts'
import * as T from 'three'
import { Sea, settle, V, group, mesh, cyl, ell, cube, randGen, torchLight, cloudLight } from './ocean.ts'
import { forestShade } from './forest-light.ts'
import { ambientDusk, fitTorch, torchPlan } from './head-torch.ts'
import { shoalFish } from './vedra-reef.ts'
import { shoalGrowth } from './vedra-growth.ts'
import { craterFish, craterReef } from './molokini-reef.ts'
import { breach } from './breach.ts'
import { entryCloud, surfaceSpray } from './effects.ts'
import { releaseGrip } from './release.ts'
import { Athlete, strokePose, stowFins } from './diver.ts'
import { finsWide, tagCarry, tagClose, type PlateTurn, type TagCarry } from './plate-turn.ts'
import { pinchOn } from './tag-grip.ts'
import { chamber, reefGarden } from './architecture.ts'
import { landmarks } from './landmarks.ts'
import { redSeaLife } from './red-sea.ts'
import { livingReef, livingSites } from './living-reef.ts'
import { crestDepth, reefTop } from './reef-top.ts'
import { bahamas } from './sandfall.ts'
import { prepareWater, waterClock, type WaterDay } from './water-day.ts'
import { fimRelease, turnAge, Dive, clamp, mix, smooth, stoneOffset, stoneStop, floatApproach } from './engine.ts'
import { lensClearance } from './lens-clearance.ts'
export { fishSchool }
const { PI, sin, cos, abs } = Math
const up = V(0, 1, 0),
  forward = V(0, 0, 1)
// The rig faces +Z. A Three camera looks along its local -Z.
const eyesForward = new T.Quaternion().setFromAxisAngle(up, PI)
// How long the eyes take to leave the plate, and where they look while the
// body swings around the arm. The hips take a different path in each
// discipline, so the eyes need their own.
const plateGaze = {
  CWT: { over: .7, yaw: -.26, pitch: -.93 },
  CWTB: { over: .7, yaw: -.20, pitch: -.66 },
  CNF: { over: .7, yaw: -.42, pitch: -.66 },
  FIM: { over: .43, yaw: -.39, pitch: -.69 },
}
// The resting hand follows the sloping outside of the tube. Roll the entire
// contact patch about the local tube tangent so the wrist, palm and fingertips
// stay registered to one surface even as the buoy pitches under the arm.
const tubeRadius = V(0.524, 0, 0.241).normalize()
const tubeCentre = tubeRadius.clone().multiplyScalar(0.465).setY(0.014)
const gripRoll = new T.Quaternion().setFromAxisAngle(V().crossVectors(up, tubeRadius), 0.75)
// Approach the shoulder of the tube from behind it. The fingers then
// point forward over the float and the elbow can open out to the side.
const aroundTube = new T.Quaternion().setFromAxisAngle(up, 1.0)
const restingFrame = aroundTube.clone().multiply(gripRoll)
const tabTilt = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.12)
const plateOffset = -0.959
const tabHeight = plateOffset + 0.064
const tabDepth = -0.49 + 0.227

// Both meshes describe the same tab. In the hand it hangs from the pinch. Let go, it
// folds back about that point, lies along the back of the hand and slides down onto
// the cuff. All transforms are derived from the current pose so that a backward seek
// is reversible.
function carryTag(tag, body, elapsed, carry: TagCarry | null, code: string) {
  const pinchPoint = pinchOn(code)
  const { mount, card, end } = body.arms[0]
  const tilt = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), .14 + .016 * sin(7 * elapsed))
  // From the back of the hand to the outside of the cuff. The tab turns as it passes the
  // wrist and keeps its distance from the bones, also in a hand rolled against the cuff.
  const slide = carry ? carry.slide : 1
  const lie = end.quaternion.clone().slerp(mount.quaternion, slide * slide)
  const at = V(-.004, .094, 0).applyQuaternion(end.quaternion).add(end.position)
    .lerp(V(0, -.043, 0).applyQuaternion(mount.quaternion).add(mount.position), slide)
    .add(V(0, 0, -mix(.016, .0397, slide)).applyQuaternion(lie))
  const turn = lie.multiply(tilt)
  if (carry && card) {
    at.add(pinchPoint.clone().applyQuaternion(turn))
    turn.copy(card.turn.clone().slerp(turn, carry.fold))
    // The fingers are behind the tab and open as it leaves. It goes round them on the
    // side of the thumb: first out of the hand, then behind it.
    at.copy(card.at.clone().lerp(at, carry.fold * carry.fold))
      .add(V(.044 * sin(PI * carry.fold ** .7), 0, -.05 * sin(PI * carry.fold ** .9)).applyQuaternion(end.quaternion)).sub(pinchPoint.clone().applyQuaternion(turn))
  }
  tag.quaternion.copy(turn)
  tag.position.copy(at)
}
const gripPoint = V(0.524, 0.208, 0.241).sub(tubeCentre).applyQuaternion(gripRoll).add(tubeCentre).applyQuaternion(aroundTube)
const compactFrame = new T.Quaternion().setFromAxisAngle(V(-.522,0,-.853).normalize(),-.10).multiply(restingFrame)
let renderer
export function sharedRenderer() {
  // Every view reuses one context. After the browser drops it, start afresh
  // so Retry and the gear views don't inherit a dead canvas.
  if (renderer && (renderer.getContext().isContextLost() || retiredCanvas(renderer.domElement))) {
    retireCanvas(renderer.domElement)
    renderer.dispose()
    renderer.domElement.remove()
    renderer = null
  }
  if (!renderer) {
    renderer = new T.WebGLRenderer({ ...openCanvas(), alpha: false })
    // The dive shaders already write display RGB. Match Three's render
    // target transfer so stepping off the split view doesn't invalidate
    // every program. The browser drawing buffer remains sRGB.
    renderer.outputColorSpace = T.LinearSRGBColorSpace
    // The browser turns an extension on only after every shader in the works
    // is done. Three.js asks for this one with the first filtered texture,
    // which is right behind the shaders. Ask before there are any.
    renderer.capabilities.getMaxAnisotropy()
    uploadWith(renderer)
  }
  return renderer
}
function laneBearing(world, water) {
  const offset = world.state.view === 1 ? 1.05 * water.sideline : 0
  const root = world.player.root
  const end = smooth((abs(root.position.z) - 15) / 5)
  return mix((1.01 - offset) * cos(root.rotation.y), -.32 * Math.sign(root.position.z), end)
}

function rig(world) {
  const { scene, sea, dive: d } = world,
    r = (world.lineGroup = group(scene, 0, 0, -0.49))
  const glow = sea.u.dusk.value > 0.8
  const cream = sea.mat(glow ? 0xaed0c4 : 0xeff8e1, 0.4, glow ? 0.12 : 0.41, 2),
    black = sea.mat(0x0d1520),
    orange = sea.mat(0xff5527, 0.35, 0.76),
    metal = sea.mat(0x8ca1a4, 1, 0.19)
  world.diveLine = new DiveLine(d.target)
  world.diveLine.mount(r, cream)
  flotation(r, world, black, metal)
  cyl(r, metal, 0, -0.5, 0, 0.033, 0.078)
  // Render all tape of each colour in one draw. Keep the printed
  // numbers separate so only the two nearest ones need to be visible.
  const small = [],
    major = []
  for (let i = 1; i < d.target; i++) {
    if (i % 5 === 0) {
      major.push(i)
      world.labels.push(drawLabel(r, sea, i + ' m', 0, -i, 0))
    } else small.push(i)
  }
  function tape(stations, material, radius, height) {
    if (!stations.length) return
    const shape = new T.CylinderGeometry(radius, radius, height, 10)
    const marks = new T.InstancedMesh(shape, material, stations.length)
    world.diveLine.tape(marks, stations)
    r.add(marks)
  }
  tape(small, black, 0.012, 0.03)
  tape(major, orange, 0.012, 0.14)
  tape(major, cream, 0.0121, 0.024)
  world.diveLine.wrap(r, orange, d.e.style === 'pull')
  ell(r, orange, 0, -d.target + 0.056, 0, 0.059, 0.061, 0.059)
  const plate = (world.plate = group(r, 0, -d.target + plateOffset, 0))
  plateFace(plate, sea)
  cyl(plate, orange, 0, -0.02, 0, 0.282, 0.014, 0.272, 60)
  cyl(plate, black, 0, -0.164, 0, 0.087, 0.27, 0.07)
  cyl(plate, black, 0, 0.045, 0, 0.034, 0.16)
  world.tag = plateTags(plate, sea, d.target)
  ell(plate, black, 0.205, 0.035, 0, 0.047, 0.044, 0.044)
  world.ring = carabiner(r, sea.mat(0xd5e4e7, 1, .36), orange)
  // Resolve the weave close to the wrist. The thin sheath still needs
  // some fill at depth but shouldn't glow white against the cuff.
  world.cord = lanyard(scene, sea.mat(0xa7b7b4, .32, .47, 4))
  if (d.sled) Object.assign(world, sledRig(r, sea, d.code))
}
export function cliff(world) {
  const { scene, sea, dive, low } = world,
    rng = randGen(127 + dive.site.id * 311)
  const lake = dive.site.water === 'lake',
    green = dive.site.water === 'cenote',
    flat = reefSites.includes(dive.site.id)
  if (!hasCliff(dive.site)) return
  if (dive.site.feature==='belize') return
  const material = sea.reefMaterial(dive.site.id===0)
  const bed = geology(dive.site)
  material.defines = { ...material.defines, ['BED_' + bed.toUpperCase()]: 1 }
  if (dive.site.id === 1) material.defines = { ...material.defines, DAHAB_RIM: 1 }
  if (forestSites.includes(dive.site.id)) material.defines = { ...material.defines, FOREST_RIM: 1 }
  if (livingSites.includes(dive.site.id)) material.defines = { ...material.defines, LIVING_ROCK: 1 }
  if (dive.site.id===0) return bahamas(world,material)
  material.defines.CLIFF_LIGHT=1
  if (dive.site.id === 21) {
    // Heat shimmer at the reverse thermocline. Only refract the distant
    // limestone across the interface. The line and the athlete stay still.
    material.vertexShader = 'uniform vec4 visit;\n' + material.vertexShader.replace(
      'gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);', `
        float offset=visit.x+visit.y;
        float layer=-10.+.26*sin(.71*P.x+.43*offset);
        float crossLayer=1.-smoothstep(.15,1.41,abs(P.y-layer));
        float through=1.-smoothstep(.04,.88,abs(cameraPosition.y-layer));
        float reach=smoothstep(1.5,6.,length(cameraPosition-P));
        float bend=reach*(.032*crossLayer+.016*through);
        vec3 look=P+vec3(sin(6.4*P.x+2.95*offset),sin(7.7*P.x+3.3*P.y-3.1*offset),0.)*bend;
        gl_Position=projectionMatrix*viewMatrix*vec4(look,1.);`)
  }
  if (flat) material.defines.REEF_CREST=1
  // A rough vertical cliff with a recessed neck, ledges and a ragged silhouette.
  const span = Math.min(dive.target + 22, green ? 50 : 68),
    cols = low ? 40 : 90,
    rows = Math.floor((low ? 2 : 4) * span)
  const geo = new T.PlaneGeometry(30, span, cols, rows)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i),
      y = pos.getY(i) - span / 2 - 0.36
    // Rows lie closer together at the crest of a reef, where the same
    // roughness would turn into spikes.
    const calm = flat ? 1 - .75 * smooth((y + 3.4) / 1.8) : 1
    const jag = () => calm < 1 ? .5 + (rng() - .5) * calm : rng()
    let z =
      5.8 +
      1.05 * cos(x * 0.39 + y * 0.15) +
      0.46 * sin(x * 0.93 - y * 0.55) +
      0.28 * sin(x * 3.5 + y * 1.8) +
      0.33 * jag()
    if (dive.site.id !== 1) z += relief(bed,x,y,dive.site.id)
    // Water enough to swim across the crest. Deeper rows stay in place.
    if (flat) y = crestDepth(y) + (1 - calm) * (.15 * sin(x * 1.1 + dive.site.id) + .10 * sin(x * 2.9))
    x += rng() * 0.18
    y += jag() * 0.18
    if (dive.site.id === 1) {
      // Match the concave landward side of the sinkhole. Leave a clear
      // sector for the separate saddle and the arch on the seaward side.
      // Spend the same rows more sparsely in darkness. Otherwise the
      // back wall ends in a horizontal edge right at the 68 m tag.
      const skirt = Math.max(0, -2 * y / span - 1)
      y -= (dive.target + 55 - span) * skirt * skirt
      // Wrap both ends into the seaward reef. A cut along one
      // bearing exposed a vertical step where the two faces overlap.
      const offset = pos.getX(i)
      const flank = smooth((abs(offset) - 12) / 3)
      const flare = .036 * sin(y * .54 + offset) + .024 * sin(y * 1.13 + .84)
      const theta = dahabAxis + offset * .113 + Math.sign(offset) * flank * (.079 + flare)
      // The landward face fractures on the same scales as the arch.
      // Distort the beds before cutting them so no ledge runs in a ring.
      const fold = fault(.32 * offset + y * .053, .3 * y - .12 * offset)
      const level = y + .88 * fold + .37 * sin(offset * .8 - .19 * y)
      const lip = fault(.53 * offset - .11 * y, .74 * level)
      const ledge = .62 * Math.tanh(3.7 * lip) + .49 * fold
      const radius = 20.5 + (z - 5.8) * 1.41 + 3 * smooth((-y - 14) / 44)
        + ledge * smooth(-y / 4) + 2.15 * flank * flank
      x = radius * sin(theta)
      z = radius * cos(theta)
    } else if (dive.site.id === 2) {
      // A wide vertical limestone shaft opens out below the density break.
      // The old flat wall cut back in just five metres below the surface.
      const angle = pos.getX(i) * PI / 15
      const join = smooth((15 - abs(pos.getX(i))) / 1.65)
      const relief = (z - 5.8) * join * smooth(-y / 3.5)
      // The rim runs back into the undercut of the bank at the waterline.
      const radius = bankRadius(2) + 0.48 + relief + 3.2 * smooth((-y - 29.5) / 14) + 1.1 * smooth((y + 1.05) / 0.85)
      x = radius * sin(angle)
      z = radius * cos(angle)
      y = mix(pos.getY(i) - span / 2 + 0.08, y, join * smooth(-y / 2))
    } else if (forestSites.includes(dive.site.id)) z += (bankRadius(dive.site.id)-4.4)*smooth((y+5)/3.8)
    pos.setXYZ(i, x, y, z)
  }
  geo.computeVertexNormals()
  cliffLight(geo,cols,rows)
  const wall = mesh(scene, geo, material)
  wall.renderOrder = 5
  wall.userData.sceneryMargin = .02
  if (green || lake) wall.rotation.y = -0.04
  const boulder = outcropMesh(bed, low)
  const shadow = bed === 'reef' ? ledgeShadows(geo,cols) : null
  const cuts = randGen(351+dive.site.id)
  const ob = new T.Object3D(),
    count = low ? 175 : 520,
    rocks = new T.InstancedMesh(boulder, material, count)
  for (let i = 0; i < count; i++) {
    const j = (rng() * pos.count) | 0
    ob.position.fromBufferAttribute(pos, j)
    ob.rotation.set(rng(), rng(), rng())
    const k = rng() ** 1.8 + 0.24
    if (bed === 'karst' || bed === 'lava') {
      ob.rotation.set(.18 * rng(), rng()*5, .41 * rng()-.22)
      ob.scale.set(k*(.53+.54*rng()), k*(.72+.76*rng()), k*.91)
      ob.position.y = Math.min(ob.position.y,-.46 - k*1.79)
    } else if (bed === 'shelf') {
      ob.rotation.set(.14*rng(),rng()*4,.28*rng()-.14)
      ob.scale.set(k*(1.08+.55*rng()),k*(.32+.41*rng()),k*(.7+.41*rng()))
    } else if (bed === 'reef') {
      // Follow the strike of the bedding. Embed the backs in the cliff
      // and keep the broad sides of the shelves facing open water.
      const radial = dive.site.id===1 ? Math.atan2(ob.position.x,ob.position.z) : 0
      const dip = .15*sin(ob.position.x*.8+ob.position.y*.44)
      const mound = cuts()**1.6
      ob.rotation.set(.49*cuts()-.21,radial+1.63*(cuts()-.5),dip+.64*(cuts()-.5),'YXZ')
      const thickness = .46+.81*mound+.24*cuts()
      ob.scale.set(k*(.72+1.05*cuts()),k*thickness,k*(.72+.44*cuts()))
      // Thin lips emerge only a short distance from the stone. Sink
      // most of their footprint into the wall instead of balancing a
      // large, flat slab on a single vertex.
      const back = k*(.59-.35*mound)
      ob.position.z+=back*cos(radial)
      ob.position.x+=back*sin(radial)
    } else ob.scale.set(k * 1.28, k * 0.87, k * 0.95)
    ob.position.y = Math.min(ob.position.y, (flat ? -1.05 : -0.23) - k * 1.51)
    ob.updateMatrix()
    shadow?.(j,ob.matrix)
    rocks.setMatrixAt(i, ob.matrix)
  }
  rocks.renderOrder = 4
  scene.add(rocks)
  rocks.userData.sceneryMargin = .02
  world.reefRocks = rocks
  if (green) rootCurtain(world)
  return { wall, rocks }
}
export function plankton(world, arch = false) {
  const site = world.dive?.site,
    pacific = [30, 31, 70].includes(site?.id),
    basin = site?.water === 'cenote',
    sediment = site?.id === 31,
    box = sediment ? 14 : 22,
    rnd = randGen(),
    n = arch ? (world.low ? 1260 : 4520) :
      pacific ? (world.low ? 960 : 3680) : world.low ? 520 : 1850,
    a = new Float32Array(n * 3)
  for (let i = 0; i < a.length; i++) a[i] = (rnd() - .5) * box
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(a, 3))
  // Only the open-water line camera borrows points from the far
  // suspension. Other habitats already have their own particle fields.
  const eyeShare = { value: 0 }
  if (!arch && !pacific && !basin && site && !site.pool && !site.indoor) world.eyeShare = eyeShare
  const mat = new T.ShaderMaterial({
    uniforms: { ...world.sea.u, eyeShare },
    defines: arch ? { REEF_DRIFT: 1 } :
      sediment ? { PACIFIC_DRIFT: 1, SHORE_SEDIMENT: 1 } :
      pacific ? { PACIFIC_DRIFT: 1 } : basin ? { BASIN_DRIFT: 1 } : {},
    vertexShader: `
 uniform float t,dusk,gloom,crewLight,eyeShare,ownEyes;varying float opacity;
 ${torchLight}
 #define VERTEX_LIGHT
 ${cloudLight}
 #ifdef FOREST_LIGHT
 uniform sampler2D lightField;
 ${forestShade}
 #endif
 void main(){
   vec3 p=position;
   #if defined(PACIFIC_DRIFT) || defined(BASIN_DRIFT)
     float grain = fract(position.x*49.15+position.z*3.32);
     p.y-=t*(.005+.037*grain*grain);
     #ifdef PACIFIC_DRIFT
       p.z+=.28*sin(t*.38+position.y*.42)+t*(.064+.028*grain);
     #endif
   #else
     p.y+=t*.054;
   #endif
   p.x+=sin(t*.35+position.y)*.085;
   p.z+=cos(t*.26+p.x)*.12;
   // Keep the grains in world space. The actual travel of the lens
   // controls their speed, including a stalled pull or a reversed seek.
   float cell=${box}.;
   float grainKey=fract(dot(position,vec3(.61,1.4,7.93)));
   bool closeGrain=grainKey>=1.-eyeShare;
   if(closeGrain){
     cell=7.4+3.2*fract(position.z*35.71);
     p.y-=t*(.045+.032*grainKey);
   }
   vec3 centre=cameraPosition;
   #ifdef BASIN_DRIFT
     // Below a sulfide cloud nothing shows beyond the reach of the lamps.
     // Gather the same grains there, around the lens and in the beam. The
     // change falls in the middle of the layer, where no lens can see it.
     bool gathering=shroud.w>0. && -cameraPosition.y>shroud.x+.6*shroud.y;
     // A few flecks of detritus hang above the debris cone. Retain
     // the original count and only concentrate a fraction near the lens.
     bool detritus=grainKey>.76 && shroud.w>0.;
     if(detritus)cell=10.;
     if(gathering){
       cell=9.;
       if(torchSource.w>0. && grainKey>.45) centre=torchSource.xyz+2.4*torchAxis.xyz;
     }
   #endif
   p=mod(p-centre+cell*.5,cell)-cell*.5;
   #ifdef BASIN_DRIFT
     float border=gathering||detritus ? 1.-smoothstep(.27*cell,.49*cell,length(p)) : 1.;
     p+=centre-cameraPosition;
   #endif
   vec4 view=viewMatrix*vec4(p+cameraPosition,1.);
   gl_Position=projectionMatrix*view;
   gl_PointSize=clamp(11./max(.2,-view.z),1.15,11.);
   opacity=(1.-smoothstep(3.,11.,length(p)))*(.23+.18*sin(t*1.1+position.z));
   #if defined(PACIFIC_DRIFT) || defined(BASIN_DRIFT)
     gl_PointSize*=.53+.56*grain*grain;
     opacity*=smoothstep(.21,.97,length(p))*(.38+.69*grain);
     #ifdef SHORE_SEDIMENT
       // A smaller wrap volume thickens the suspension without more points.
       opacity*=(1.-smoothstep(3.,6.95,length(p)))*
         (1.-smoothstep(-.17,.0,p.y+cameraPosition.y))*(.92+.31*grain);
       gl_PointSize*=1.+.47*(1.-smoothstep(.5,1.7,length(p)));
       // Coarser grains turn in the current, catching the light
       // intermittently. The fine silt stays diffuse.
       float flake=smoothstep(.72,.98,grain);
       float glitter=sin(.84*t+position.y*18.+p.z*.6);
       opacity*=1.+flake*(.69+.54*glitter);
       gl_PointSize*=1.+.62*flake;
     #endif
     #ifdef BASIN_DRIFT
       opacity*=1.-.74*smoothstep(12.,32.,-cameraPosition.y);
       // Below a sulfide cloud a flake shows only in the light of a lamp.
       float shine=opacity;
       if(detritus && !gathering){
         float distanceToLayer=shroud.x+p.y+cameraPosition.y;
         float loft=smoothstep(.18,1.12,distanceToLayer)*(1.-smoothstep(2.,9.,distanceToLayer));
         opacity*=.74+2.4*loft;
         gl_PointSize*=.87+.48*loft;
       }
       opacity*=underCloud(cameraPosition.y).g;
     #endif
   #endif
   #ifdef REEF_DRIFT
     // Silt picks up light close to the reef mouths. Defocus near the lens.
     float distanceToLens=length(p);
     float glint=.39+.28*cos(position.y*4.+t*.66);
     float rim=smoothstep(3.,14.,abs(cameraPosition.z+p.z+27.));
     gl_PointSize*=.7+.37*glint+.43*(1.-smoothstep(.4,2.1,distanceToLens));
     opacity*=glint*(.91+.84*rim)*smoothstep(.24,1.3,distanceToLens);
   #endif
   #ifdef FOREST_LIGHT
   {
     // A grain flares up as it drifts through a beam, most of all against
     // the sun, and fades in the shade of the canopy.
     vec3 at=p+cameraPosition;
     float towards=max(0.,dot(normalize(p),forestSun));
     float lit=forestSunlight(at)*(.55+1.5*towards*towards)*(1.-smoothstep(.08,.68,dusk));
     float body=fract(position.x*7.13+position.y*3.71);
     opacity*=mix(.42+1.9*lit,1.,smoothstep(.3,.7,dusk));
     // Mostly fine silt, with a few flakes and shreds of kelp.
     gl_PointSize*=.62+.55*body+1.5*smoothstep(.965,.99,body);
   }
   #endif
   if(closeGrain){
     float range=length(p);
     float soft=1.-smoothstep(.3,1.3,range);
     float fleck=fract(position.x*37.51+position.y*22.45);
     gl_PointSize*=.53+.46*fleck+.81*soft;
     opacity=(.14+.16*fleck)*(1.-.48*soft);
   }
   #ifndef BASIN_DRIFT
     float shine=opacity;
   #endif
   // Daylight on a grain goes with the light of the water around it. The
   // lamps of the crew take over at night and far down.
   float night=smoothstep(.51,.92,dusk);
   float lit=max(night,(1.-ownEyes)*crewLight);
   opacity*=mix(1.,.15,night)*(1.-gloom);
   if(lit>0.){
     float beam=smoothstep(.82,.97,-normalize(view.xyz).z);
     float sparkle=.58+.42*pow(abs(sin(.68*t+position.y)),10.);
     #ifdef BASIN_DRIFT
       beam*=1.-ownEyes;
     #endif
     opacity+=1.78*beam*sparkle*shine*lit;
   }
   opacity+=.66*torchIrradiance(p+cameraPosition);
   #ifdef BASIN_DRIFT
     // A loose flake dims into the dark before its cell repeats.
     opacity*=border;
   #endif
   // The underwater part of a split frame already sees the suspension.
   // Let it appear through the surface without scattering in the air.
   opacity*=(1.-smoothstep(-.18,0.,p.y+cameraPosition.y))*(1.-smoothstep(-.06,.28,cameraPosition.y));
   // Feather even the torch contribution before a grain wraps around.
   if(closeGrain) opacity*=smoothstep(.12,.97,length(p))*
     (1.-smoothstep(.27*cell,.49*cell,length(p)))*
     (1.-smoothstep(-.25,.0,p.y+cameraPosition.y));
 }`,
    fragmentShader: `varying float opacity;void main(){
   float a=1.-smoothstep(.04,.49,length(gl_PointCoord-.5));
   #ifdef SHORE_SEDIMENT
     gl_FragColor=vec4(.87,.93,.68,a*opacity);
   #else
     gl_FragColor=vec4(.72,.94,1.,a*opacity);
   #endif
 }`,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  })
  const obj = (world.particles = new T.Points(geo, mat))
  obj.frustumCulled = false
  world.scene.add(obj)
}
export function releaseTree(scene, retained = null) {
  const geo = new Set<T.BufferGeometry>(),
    mat = new Set<T.Material & { map?: T.Texture, uniforms?: Record<string, T.IUniform> }>(),
    tex = new Set<T.Texture>()
  scene.traverse((m) => {
    if (m.geometry) geo.add(m.geometry)
    if (Array.isArray(m.material)) m.material.forEach(material => mat.add(material))
    else if (m.material) mat.add(m.material)
    if (m.isInstancedMesh) m.dispose()
  })
  for (let m of mat) {
    if (retained?.has(m)) continue
    if (m.map) tex.add(m.map)
    for (const [k, u] of Object.entries(m.uniforms || {}))
      if (
        u.value?.isTexture &&
        k !== 'shelfLight' &&
        k !== 'forestLight' &&
        k !== 'lightField' &&
        k !== 'coast' &&
        k !== 'outlook' &&
        !(retained && k === 'portrait')
      )
        tex.add(u.value)
    m.dispose()
  }
  for (let g of geo) g.dispose()
  for (let t of tex) t.dispose()
}
// Swing about the hand on the line instead of the middle of the body. The
// shoulder travels a short path around the grip and the pelvis hangs off
// it, so the hips drop past the hand while the head comes up over it.
const trunk = .40
function swingFromHand(at: T.Vector3, turn: PlateTurn, pitch: number, age: number, lane: number, d) {
  const w = turn.anchor
  const rise = smooth((age - .47) / .88)
  // With fins, wait for the legs to come over before the shoulders pass the
  // line. That keeps the diver at arm's length and the head off the disc.
  const pass = lane ? smooth((age - .52) / .95) : smooth((age - .16) / 1.02)
  // As the arm straightens the push carries the whole body off the hand.
  // It meets the rope nearly straight and gives as the weight comes onto it,
  // so the head stays above the disc until the legs are on their way.
  const reach = .055 * (1 - smooth(age / .42))
  const shoulderY = -d.target - trunk + reach - .06 * turn.sink + .62 * rise + (d.target - d.d) * (d.up ? smooth((age - .66) / .5) : 1)
  const shoulderZ = -.045 - .56 * pass
  at.y = mix(at.y, shoulderY - trunk * Math.cos(pitch), w)
  at.z = mix(at.z, shoulderZ - trunk * Math.sin(pitch), w)
  // Give the shoulder on the near side room to pass over the cable.
  const wide = .08 * smooth((age - .42) / .36)
  if (lane) {
    at.x = mix(at.x, .356 + .13 * smooth(age / .26) - (d.code === 'CWT' ? .13 : .16) * smooth((age - .3) / .4) + wide, d.up ? w : 0)
    // Swing out around the line as the hand lets go, then settle back.
    at.x += .1 * smooth((age - .78) / .3) * (1 - smooth((age - 1.25) / .45))
  } else at.x = mix(at.x, turn.side + .24 * smooth(age / .42) + wide, w)
  // Hold that gap until the free arm has come forward past the cable.
  if (!lane) at.x += .11 * smooth((age - .9) / .28) * (1 - smooth((age - (d.code === 'FIM' ? 1.2 : 1.32)) / .4))
}

// Leave room to bend the supporting arm in front of the chest, then
// move into the resting stance as the palm settles on the buoy.
const buoyOffset = V(.106, 0, -.155)
function buoyReach(pose: { arrival?: number, pose: number }) {
  return smooth(((pose.arrival || 0) - .43) / .37) * (1 - smooth((pose.pose - .34) / .64))
}

export class DiveScene {
  declare waterDay?: WaterDay
  declare dive: Dive
  declare state: ReturnType<typeof import('./equipment.ts').fresh>
  declare host: HTMLElement
  declare low: boolean
  declare scene: T.Scene
  declare camera: T.PerspectiveCamera
  declare renderer: T.WebGLRenderer
  declare sea: Sea
  declare labels: T.Object3D[]
  declare time: number
  declare yaw: number
  declare pitch: number
  declare distance: number
  declare instruments: boolean
  declare autoAscent?: boolean
  declare alpha: number
  declare kitView: number
  declare budget: FrameBudget
  declare rival: Athlete
  declare silversides: T.Mesh
  declare steve: ReturnType<typeof restingCroc>
  declare bank: T.Group
  declare coastline?: T.Mesh
  declare strata: Strata
  declare warmUp?: WarmUp | null
  declare rehearsing?: boolean
  declare reefSchool?: (time: number, depth: number) => void
  declare school?: (time: number, depth: number) => void
  declare animalPass?: (time: number, depth: number) => void
  declare residents?: ReturnType<typeof redSeaLife>
  declare ledgeLife?: (time: number, player: T.Vector3) => void
  declare reefFlat?: ReturnType<typeof reefTop>
  declare alive?: T.Group
  declare teams?: DiveTeams | NightTeams
  // The bottom as divers follow it, boulders included.
  declare seabed?: (x: number, z: number) => number
  declare arch?: T.Group
  declare cord: ReturnType<typeof lanyard>
  declare sled?: T.Group
  declare bag?: T.Group
  declare shadows?: T.Vector3[]
  declare chamber?: { radius: number, upper: number }
  declare shoreFloor?: (x: number, z: number) => number
  declare clearReef?: (camera: T.Vector3, target: T.Vector3) => void
  declare clearRocks?: (camera: T.Vector3, target: T.Vector3) => void
  declare clearAnimals?: ReturnType<typeof lensClearance>
  declare creatures?: ReturnType<typeof creatures>
  declare clearPod?: ReturnType<typeof lensClearance>
  declare updatePool?: () => void
  declare eyeMist?: EyeMist
  declare fogUp?: WarmUp
  declare paneDrops?: T.Points<T.BufferGeometry, T.ShaderMaterial>
  declare paneUp?: WarmUp
  // The view that the curtain rose on.
  declare openedAs?: number
  declare safety: Athlete
  // Set while the safety diver brings the diver up after a blackout.
  declare rescue?: import('./rescue.ts').Rescue
  declare helper?: Athlete
  declare deepSafety?: DeepSafety
  declare officials?: Officials
  declare drone: ReturnType<typeof cameraPod>
  declare frameScenery: (camera: T.Camera, mirror?: boolean, dryLens?: boolean) => void
  declare escortView: T.Frustum
  declare escortBounds: T.Sphere
  declare escortMatrix: T.Matrix4
  formStudy = false
  reviewInset = 0
  declare player: Athlete
  declare updateTorch?: ReturnType<typeof fitTorch>
  declare returnTag: T.Group
  declare parked: ReturnType<typeof stowFins>
  declare horizon: Horizon
  declare opening: boolean
  declare bubbles: (d: Dive) => void
  declare spray: ReturnType<typeof surfaceSpray>
  declare w: number
  declare h: number
  declare arrivalTime: number
  declare feed: string
  declare capturing: boolean
  declare framing?: { free: boolean, yaw: number, pitch: number, orbit: number, zoom: number }
  declare buoy: T.Group
  declare lineGroup: T.Group
  declare diveLine: DiveLine
  declare plate: T.Object3D
  declare ring: T.Object3D
  declare watch: T.Vector3
  declare palm: T.Vector3
  declare fingerPads: T.Vector3[]
  declare tag: T.Mesh
  declare particles: T.Points
  declare eyeShare?: T.IUniform<number>
  declare followFin?: boolean
  declare previousView?: number
  outsideView = 0

  constructor(host, dive, state, previous = null) {
    this.dive = dive
    this.state = state
    this.host = host
    // Replays share the same host but have no live instruments.
    this.instruments = !!host.querySelector?.('#hud')
    this.renderer = sharedRenderer()
    this.low = lightGraphics() || state.quality === 'Low'
    const live = !previous && host.id === 'game'
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(52, 1, 0.022, 160)
    if (!previous) host.prepend(renderer.domElement)
    this.waterDay = prepareWater(dive, state.logs, previous?.dive)
    const water = this.waterDay
    // Only the rendered water changes. Keep the site used for scoring,
    // equipment, weather reports and wave contact untouched.
    this.sea = new Sea(this.scene, water ? { ...dive.site, vis: water.visibility } : dive.site)
    if (water) {
      this.sea.u.visit.value.set(0, water.phase, water.sun, water.load)
      this.sea.u.sunWater.value.z = water.sun
    }
    this.sea.u.closeUp.value = Number(!this.low)
    if (!dive.pool) this.sea.evening = this.sea.u.dusk.value = ambientDusk(dive.site, state.lighting)
    const lamp = dive.pool || state.headTorch === false ? null : torchPlan(dive.site, dive.target, this.sea.u.dusk.value)
    this.labels = []
    this.time = 0
    this.yaw = 0
    this.pitch = 0
    this.distance = 1
    this.alpha = 0
    this.kitView = previous?.kitView || 0
    this.budget = previous?.budget || new FrameBudget(host, state)
    if (previous) {
      for (const key of ['time', 'yaw', 'pitch', 'distance', 'arrivalTime', 'previousView', 'outsideView']) this[key] = previous[key]
    }
    if (dive.pool) {
      poolScene(this)
      if (dive.race) this.rival = new Athlete(this.scene, this.sea, dive.race.ghost.gear)
    } else {
      rig(this)
      if (dive.site.indoor) {
        chamber(this)
        if (dive.site.design.style === 'aquarium') fishSchool(this)
      } else {
        const formation = cliff(this)
        this.silversides = shoal(this)
        if (dive.site.id === 2) this.steve = restingCroc(this)
        if (formation && forestSites.includes(dive.site.id)) this.bank = forestBank(this, formation.wall.material.uniforms.stone)
        landmarks(this)
        this.coastline = littoral(this)
        const layers = waterColumn(dive.site.id)
        if (layers) this.strata = new Strata(this, layers)
        fishSchool(this)
        if (dive.site.id === 71) { shoalFish(this); shoalGrowth(this) }
        if (dive.site.id === 40) { craterReef(this); craterFish(this) }
        if (this.arch) {
          // The same shoal, viewed from much farther away on the line.
          const mouth = { dive, sea: this.sea, scene: this.arch, low: true, school: this.reefSchool }
          fishSchool(mouth, true)
          this.reefSchool = mouth.school
        }
        const alive = livingSites.includes(dive.site.id)
        if (['reef', 'dahab'].includes(dive.site.water) && !alive) reefGarden(this)
        if ((formation || dive.site.id === 0) && dive.site.id !== 1) benthos(this)
        // Place the coral using the original boulder order before
        // sorting the rock instances by their distance below the rim.
        if (formation) {
          splitCliff(formation.wall, formation.rocks)
          this.reefFlat = reefTop(this, formation.wall)
        }
        if (alive && live) WarmUp.linkReef(this, !!lamp)
        this.residents = redSeaLife(this, formation, this.reefFlat?.flat)
        this.alive = livingReef(this, formation)?.reef
      }
      this.safety = new Athlete(this.scene, this.sea, { snorkelColor: 0xffdc33 }, true)
      if (scooterTeam(dive)) this.deepSafety = new DeepSafety(this.scene, this.sea)
      this.drone = cameraPod(this)
    }
    // In depth training the near safety swimmer is the one to answer.
    if (dive.pool || official(dive)) this.officials = new Officials(this.scene, this.sea, dive, this.low)
    this.clearAnimals = lensClearance(this.scene)
    this.creatures = creatures(this.scene)
    this.clearPod = lensClearance(this.scene)
    this.frameScenery = sceneryView(this.scene)
    // Skinned suits have no static bounding box. Keep a conservative
    // reach around the safety swimmer, including the bifin tips.
    this.escortView = new T.Frustum()
    this.escortBounds = new T.Sphere(V(), 1.96)
    this.escortMatrix = new T.Matrix4()
    plankton(this)
    this.player = new Athlete(this.scene, this.sea, dive.gear)
    if (lamp) this.updateTorch = fitTorch(this.player.head, this.sea, lamp)
    if (!dive.pool) {
      this.returnTag = mesh(this.player.root, this.tag.geometry, this.tag.material)
      this.returnTag.rotation.x = 0.23
    }
    if (dive.gear.stowed) this.parked = stowFins(this)
    this.teams = nightTeams(this, previous?.teams) ?? diveTeams(this, previous?.teams)
    this.horizon = new Horizon(this, previous?.horizon)
    if (live) {
      this.opening = true
      host.classList.add('awaitScenery')
    }
    this.sea.portraitReady = () => this.horizon.onLoad?.()
    this.bubbles = entryCloud(this)
    this.spray = surfaceSpray(this)
    // Some parts are only built during the dive.
    this.sea.settled = material => settle(material, this.sea.u, !!lamp)
    this.scene.traverse(({ material }: any) => material?.isShaderMaterial && this.sea.settled(material))
    this.horizon.materials.forEach(this.sea.settled)
    shareInstanced(this.scene)
    shareLayout(this.scene)
    this.resize()
    this.render(0, true)
    if (live && state.quality !== 'High' && !lightGraphics()) rehearse(this)
  }
  // Get the driver ready without holding up the page. False if the player has
  // left in the meantime.
  async prepare(wanted: () => boolean) {
    const gl = this.renderer.getContext()
    while (this.warmUp?.left && !gl.isContextLost()) {
      await new Promise(resume => setTimeout(resume))
      if (!wanted()) return false
      this.warmUp.step()
    }
    if (gl.isContextLost()) {
      // The page hears of it and leaves. If not, no shader will ever be done.
      await new Promise(resume => setTimeout(resume, 250))
      if (!wanted()) return false
      throw Error('The browser stopped the 3D view.')
    }
    this.render(0)
    // The driver may still be building. A pixel is only there once it is done.
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4))
    return true
  }
  resize() {
    const w = this.host.clientWidth || innerWidth,
      h = this.host.clientHeight || innerHeight
    this.w = w
    this.h = h
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    const ratio = this.budget.density(w, h, this.state.quality, devicePixelRatio || 1)
    this.renderer.setDrawingBufferSize(w, h, ratio)
  }
  rotate(dx: number, dy: number) {
    const frame = this.framing
    const zoom = frame?.zoom ?? 1
    // A rightward drag turns the view toward screen right. In Three.js
    // that is a negative rotation about the camera's local up axis.
    if (frame?.free) {
      frame.yaw -= dx * 0.0038 / zoom
      // The free lens applies its pitch directly, unlike the inverted
      // orbit control. Dragging up should lift the gaze in both modes.
      frame.pitch = clamp(frame.pitch - dy * 0.0038 / zoom, -1.2, 1.2)
      return
    }
    const swim = this.dive?.drift
    const turn = dx * 0.006 / zoom
    if (!swim && this.state.view === 2 && this.dive.phase !== 'ready') {
      this.yaw = clamp(this.yaw - turn, -1.04, 1.04)
      this.pitch = clamp(this.pitch + dy * .005 / zoom, -1.34, .65)
      return
    }
    if (frame && swim) {
      // A paused photo orbit must leave the swim heading untouched.
      frame.orbit -= turn
    } else {
      // The fin camera measures its azimuth from +X towards +Z.
      this.yaw += this.followFin && this.player.monoRoot.visible ? turn : -turn
    }
    this.pitch = clamp(this.pitch + (!frame && swim?.eyes ? -dy : dy) * 0.005 / zoom, -1.1, 0.95)
  }
  recenter(dt, approach = false) {
    // Return via the shorter arc. A large look-around needs more time
    // than a small correction, especially right before the face close-up.
    const heading = Math.atan2(sin(this.yaw), cos(this.yaw))
    const retain = Math.exp(-dt * (approach ? 1.75 : 4.3))
    this.pitch *= retain
    this.yaw = approach ? heading - clamp(heading * (1 - retain), -dt, dt) : heading * retain
    this.distance = 1 + (this.distance - 1) * retain
  }
  switchView(next: number) {
    if (next === 2 && this.state.view !== 2) this.outsideView = this.state.view
    this.state.view = next
    this.reset()
  }
  reset() {
    this.pitch = this.yaw = 0
    this.distance = 1
    this.autoAscent = undefined
  }
  // Pass round an animal at the lens. If the way round leads down to the bed
  // or into a boulder, ease back up as far as the detour went.
  passWildlife(eye: T.Vector3, aim: T.Vector3, moved: number) {
    if (!moved) return false
    const y = eye.y = Math.min(eye.y, -.23)
    if (this.shoreFloor) eye.y = Math.max(y, .57 - this.shoreFloor(eye.x, eye.z))
    this.clearRocks?.(eye, aim)
    eye.y = mix(y, eye.y, smooth(moved / .3))
    return true
  }
  private interrupted?: { dive: Dive, turnAt: number, release: ReturnType<typeof releaseGrip> }
  private posePlayer(d: Dive, t: number) {
    const body = this.player, root = body.root, pool = d.pool
    const water = waterline(d)
    const { ready, surface, rising, air, shot, depart } = water
    // The hand and the line both choose a station from this stroke, including in replay.
    this.alpha = d.drift?.cycle ?? d.filmPhase ?? d.cycle
    const pose = strokePose(d, this.alpha, t)
    pose.torch = !!this.updateTorch
    const reverse = pose.reverse
    const slipped = smooth(d.t / 2.13),
      up = d.up || d.braking || (surface && !pool)
    const atTurn = turnAge(d),
      u = reverse?.rotation ?? (up ? smooth(atTurn / 1.68) : 0)
    const turn = pose.turn
    const plant = pose.plant
    // Carry the no-fins swimmer diagonally off the buoy. Settle alongside
    // the line after the first few kicks, sooner on short announcements.
    const cnfEntry = d.code === 'CNF' && !d.drift
      ? smooth((d.target - d.d - 2) / 5) * (1 - smooth((d.d - 7.4) / 3.6)) : 0
    const lineApproach = cnfEntry * (pose.duck?.exit ?? 1) * (up ? 1 - smooth(atTurn / .48) : 1) * (1 - pose.reach)
    const rest = ready && !pool ? smooth(d.rest || 0) * (d.phase === 'count' ? smooth((d.count - 1.31) / 1.66) : 1) : 0
    pose.rest = rest
    const { prone, tube, grasp } = snorkelPose(d)
    pose.tube = tube
    pose.grasp = grasp
    pose.snorkel = prone
    pose.mouth = mix(pose.mouth, .22, tube)
    const sway = 0.043 * sin(t * 0.87)
    let tilt = 0
    if (pool) {
      laneMotion(d, root, pose, 0, t, water)
      if (this.rival) {
        const g = d.race.at(d.t + (surface ? d.surfaceTime : 0))
        if (ready && g.blockStart) {
          g.phase = d.phase
          g.count = d.count
        }
        const rival = this.rival.root
        const other = strokePose(g, g.filmPhase, t + 3)
        laneMotion(g, rival, other, -2.5, t + 3, waterline(g))
        this.rival.animate(other)
        seatAtWall(this.rival, other)
        this.sea.u.laneB.value.copy(rival.position)
      }
    } else {
      const duck = pose.duck
      const down = duck ? duck.pitch : -0.072 + (PI + 0.072) * smooth(d.t / 1.88)
      // A line reversal rolls forward over the catch. Unwrap the
      // descending angle before interpolating to avoid a backward flip.
      const wrap = reverse ? 2 * PI : 0
      // Alternating fins cancel in pitch. The pelvis and ribs take up the
      // rest, so the hands keep pointing down the line.
      const nodding = d.e.style === 'mono' ? .018 : d.finnedDepth ? .009 : .051
      tilt = mix(down - wrap, 0, u) + sin(d.cycle * PI * 2) * d.drive * nodding
      const swell = (x,z) => pacificSwell(d.site,x,z,t)
      this.buoy.position.y = swell(0,-0.49) + 0.011 + 0.011 * sin(2.1 * t + 0.39)
      this.buoy.rotation.set(0.018 * sin(1.81 * t), 0.014 * sin(t * 0.84), 0.026 * cos(t * 1.58))
      this.buoy.rotation.x += swell(0,-.99) - swell(0,.01)
      this.buoy.rotation.z += swell(.5,-.49) - swell(-.5,-.49)
      // Transfer weight onto the pad during the exhale. The end of the
      // tube under the hand dips, then rebounds as the fingers leave it.
      const upright = (1 - prone) * (1 - rest) * (1 - (d.drift?.away || 0))
      const balance = upright * smooth((pose.pose - .78) / .22) *
        (1 - smooth(pose.remove / .7)) * (duck ? 1 - smooth(duck.time / .2) : 1)
      const load = balance * (.83 - .47 * pose.breath + .13 * sin(2.32 * t + .64))
      this.buoy.position.y -= .004 * load
      this.buoy.rotation.z -= .016 * load
      this.buoy.rotation.x -= .009 * load
      pose.balance = balance
      pose.heave = balance * clamp(12 * (this.buoy.position.y - swell(1.19,-1.01)), -1, 1)
      // Settle into the plate reach over the last metre and carry that
      // attitude into the first part of the turn.
      tilt = mix(tilt, PI - 0.057 - wrap, pose.reach * (1 - smooth(u / 0.25)))
      if (plant) tilt = mix(tilt, (PI - .057) * (1 - plant.roll), up ? 1 - smooth((atTurn - 1.2) / .7) : plant.anchor)
      // Look down the last length of line, then tuck toward the tab.
      // The torch is rigid on the hood, including through the turn.
      if (this.updateTorch && !d.sled) {
        const descending = up ? 1 - smooth(atTurn / .56) : 1
        const approach = smooth((d.d - d.target + 4.4) / 2.4)
        pose.checkTag = approach * descending
        // The bifin diver is offset to one side of the rope. Incline the
        // head toward it, then look directly at the plate on approach.
        if (d.e.style === 'bi') pose.lineSight = smooth((d.d - 2) / 3) * (1 - pose.reach) * descending
      }
      const diveY = -d.d + 0.04 * smooth((d.d - d.target + 1.5) / 1.5)
      // Pivot beside the cable at the plate. The head and trailing fin
      // pass on opposite sides of the plate, with the whole body to the
      // right of the line. Emerge from the turn facing the recovery side.
      const cross = reverse ? reverse.cross : up ? smooth((atTurn - .18) / 1.33) : 0
      // Sweep the trailing feet around the line, then keep the shoulder
      // outside it until the reaching elbow has passed the cable.
      const immersionTurn = up && d.e.style === 'pull' && !reverse
      const bow = sin(PI * (immersionTurn ? smooth(atTurn / 1.92) : u))
      const immersionRoll = immersionTurn && d.tag ? smooth((atTurn - .06) / .74) * (1 - smooth((atTurn - .94) / .77)) : 0
      const clearance = immersionTurn ? .103 * sin(PI * smooth(atTurn / .68)) +
        .113 * sin(PI * smooth((atTurn - .65) / 1.27)) - .073 * immersionRoll : 0
      const near = up ? floatApproach(d.d, atTurn, d.code === 'FIM') : 0
      const outside = Math.max(air, near)
      // Approach the tag beside the line, before the trailing fins
      // swing across it. The sled still needs a centred grip on the way down.
      const seated = d.code === 'VWT' ? 1 - smooth((d.best - d.target + 2.8) / 2.1) : 0
      const leaveSled = up ? smooth(atTurn / .42) : 0
      const width = d.e.style === 'mono' ? (d.sled ? mix(.375, .435, leaveSled) : .435) : d.e.style === 'bi' ? .375 : 0
      const lane = width * (1 - seated * (1 - leaveSled))
      // Calculate the line before orienting the body or solving either hand.
      if (this.diveLine?.target !== d.target) this.diveLine = new DiveLine(d.target)
      this.diveLine.update(d, t, u, this.buoy.position.y - .011, pose.reach, pose.eq)
      const square = lane && !d.sled ? pose.reach : 0
      const pullingOff = up && d.tag && d.finnedDepth && atTurn < .9
      // Turn around the support hand. The torso stays close to the
      // line through the catch, then moves out to clear the blade.
      const pivotIn = pullingOff ? smooth(atTurn / .37) * (1 - smooth((atTurn - .39) / .51)) : 0
      // The diver settles onto the supporting arm instead of bobbing
      // freely through the fixed grip. Keep a little motion in the legs.
      const secured = d.sled ? 0 : pose.reach
      pose.supportLoad = secured ? d.braceLoad * secured : 0
      const arc = reverse ? (lane ? .60 - .82 * lane : .78) * reverse.clear : (.55 - .64 * lane) * bow + clearance
      const lateral = outside * 1.19 + arc * (1 - air)
      const closeToLine = smooth((d.d - 2) / 1.6) * (1 - pose.reach) * (reverse ? 1 - reverse.curl : up ? smooth(atTurn / 1.9) : 1)
      // The loaded cable follows the hand inward. Let the shoulder
      // pass outside that bow so the line clears a simultaneous pinch.
      const drawPhase = (d.filmPhase ?? d.cycle) % .5
      const outsideBow = d.e.style === 'pull' && !d.drift
        ? d.drive * smooth((drawPhase - .016) / .085) * (1 - smooth((drawPhase - .18) / .096)) : 0
      // Save a little reach for the first, shorter pull off the plate.
      const room = up && d.tag ? .063 + .036 * smooth((atTurn - 1.9) / 1.2) : .099
      let lineZ = .026 * sin(t * .64) - (d.e.style === 'pull' ? .044 + (.055 - room * outsideBow) * closeToLine : 0)
      // The pelvis carries each bifin a little further forward. Swim a hand's
      // width back from the line so the blade still passes it wide.
      if (d.code === 'CWTB' && !d.drift) lineZ += .066 * closeToLine
      // Clear the edge of the plate with the ankle and its line when
      // slipping back between pulls. Ease in again as the hand reaches.
      const ankleClearance = up && d.tag && d.e.lanyard === 'ankle'
        ? .17 * smooth((d.d - d.target + .5) / .56) * smooth((atTurn - 1) / .85) : 0
      const hauling = d.e.style === 'sled' || d.e.style === 'stone'
      const gripClearance = hauling ? .08 * cross * (1 - outside) : 0
      const along = mix(lineZ, -.98 - lineZ, cross) - ankleClearance - gripClearance -
        (reverse ? (.092 - .04 * cross) * reverse.curl : 0)
      const headroom = swell(lateral, -1.01) - .498 + .012 * sin(t * 2.12) + .033 * pose.breath
      // Ease to the supported waterline without briefly bobbing above it.
      const freeY = diveY + sway * (1 - .78 * secured) - .029 * pose.supportLoad
      const stop = .44
      const gap = Math.max(0, stop - abs(freeY - headroom))
      const supported = Math.min(freeY, headroom) - gap * gap / (4 * stop)
      const launchY = mix(freeY, headroom, air) - .04 * sin(PI * air)
      const lift = up ? smooth(atTurn / .64) : 0
      root.position.set(
        lateral,
        mix(launchY, mix(freeY, supported, outside), lift),
        mix(along, -1.01, outside),
      )
      if (duck) {
        // Keep the blade clear of the float. Only move onto the line once
        // the whole athlete has pivoted through the surface.
        const joint = reverse ? duck.blend * (1 - smooth((duck.time - 2.48) / .46) * smooth(atTurn / .21)) : duck.blend
        root.position.x = mix(root.position.x, duck.x, joint)
        root.position.z = mix(root.position.z, duck.z + lineZ * duck.exit, joint)
        root.position.y = mix(root.position.y, headroom+duck.lift,(1-duck.exit)*joint)
      }
      const cover = floatCover(d.gear)
      if (cover) {
        const contact = duck ? mix(outside, 1 - smooth((duck.time - .25) / 1.35), duck.blend) : outside
        root.position.x += cover.shiftX * contact
        root.position.z += cover.shiftZ * contact
      }
      // Keep both fin types beside the line. The shoulder can still reach
      // the tab while the full span of the moving blade clears the rope.
      if (lane) {
        root.position.x += lane * (1 - outside) * (duck ? duck.exit : 1)
        root.position.x += (.356 - lane) * square
        root.position.z -= (.054 + lineZ) * square
        root.position.x -= .028 * pivotIn
        root.position.z -= .012 * pivotIn
        if (up && (d.e.style === 'mono' || (d.code === 'CWTB' && d.tag))) {
          // Push clear of the weighted end before the first loaded upstroke.
          // The spiral section below the stopper cannot bow out of the way.
          const push = smooth((atTurn - .78) / .8) * (1 - smooth((atTurn - 1.8) / 1.2))
          if (d.e.style === 'mono') root.position.z -= (d.tag ? .175 : .135) * push * smooth((d.d - 2.6) / 2.8)
          else {
            // In a slow departure the inside bifin is still at tag
            // height when the legs unfold. Carry the hips outboard.
            const sweep = push * smooth((d.d - 15) / 25)
            root.position.x += .115 * sweep
            root.position.z -= .18 * sweep
          }
        }
      }
      root.rotation.order = 'XYZ'
      // Find the float with the eyes, then bring the right shoulder
      // forward as the hand settles. No axial spin in the final metres.
      const settle = near * (1 - air)
      // Let the hips unwind before the shoulders, clear of the cable.
      const hips = .43 * square * smooth((square - .08) / .92) * (up ? 1 - smooth(atTurn / .46) : 1)
      pose.coil = .67 * square - hips + .23 * pivotIn
      // Once clear of the buoy, face the line through the entire descent,
      // including trim kicks. Rotate around the long axis so the wide blade
      // sweeps in a radial plane. Hand off to the planted shoulder at the tag.
      const straight = up
        // The bearing to the line flips over as the hips pass below it.
        ? (d.tag ? 0 : 1 - smooth(atTurn / .69)) + smooth((atTurn - 1.35) / 1.65) * smooth((d.d - 4.6) / 4.1)
        : 1
      const align = d.e.style === 'mono' && !d.drift
        ? smooth((d.d - 1.6) / 2.8) * (1 - square) * straight * (1 - outside) * (d.sled ? leaveSled : 1) : 0
      if (up && hauling && d.tag) {
        // Circle the rig instead of pivoting the shoulders through
        // the ballast. Step back from the line again on final release.
        root.position.x += .32 * smooth((atTurn - .31) / .55) * (1 - smooth((atTurn - 1.35) / .58))
        root.position.z -= .16 * smooth((atTurn - .98) / .36) * (1 - smooth((atTurn - 1.66) / .51))
      }
      if (up && hauling && (d.tag || d.code === 'SKA')) {
        const exit = d.tag ? 1 : smooth((atTurn - 1.25) / .9)
        root.position.z -= .34 * exit * smooth((d.d - 1.3) / 1.4) * (1 - smooth((d.d - 3.8) / 1.4))
      }
      let heading = .012 * air - .19 * settle - hips
      root.position.x += .5 * lineApproach
      heading -= .54 * lineApproach
      if (up && d.code === 'CNF' && !d.drift) {
        // Pivot around the supporting hand, then swim up the outside
        // of the line. Rejoin the buoy gradually in the final metres.
        const pivot = d.tag ? .21 * smooth((atTurn - .65) / .57) : 0
        const release = smooth((atTurn - 1.17) / .93)
        const clear = release * smooth((d.d - 3) / 5) * (1 - outside)
        root.position.x += pivot * (1 - release) + .22 * clear
        root.position.z -= .225 * clear
        // Turn the chest back toward the line to keep it in view.
        heading -= .23 * clear
      }
      if (plant && up && d.e.style !== 'pull') {
        // Turn the ribs toward the hand on the line. That brings its
        // shoulder close enough to pull and takes the free arm clear.
        const twist = smooth(lane ? (atTurn - .04) / .46 : (atTurn - .1) / .5) * (1 - smooth((atTurn - .88) / .6))
        // Lead over from the square approach. Adding the two would wind the
        // spine well past what a back can do.
        pose.coil = mix(pose.coil, 1.02, twist)
        heading -= .23 * twist
      }
      if (immersionRoll) {
        // Roll the chest onto the left hand and let the hips travel
        // around that fixed grip. Unwind as the hand lets go.
        pose.coil += 1.08 * immersionRoll
        heading -= .23 * immersionRoll
        root.position.z -= .18 * immersionRoll
        root.position.x -= .019 * smooth((atTurn - .61) / .31) * (1 - smooth((atTurn - .94) / .41))
        root.position.y = mix(root.position.y, -d.target - .175,
          smooth((atTurn - .41) / .51) * (1 - smooth((atTurn - .92) / .62)))
      }
      if (plant?.anchor) swingFromHand(root.position, plant, tilt, up ? atTurn : 0, lane, d)
      if (reverse) {
        // Lead with the near shoulder, then send the pelvis past the
        // stationary grip. Keep the long fin outboard as it follows.
        heading -= .28 * reverse.curl * (1 - align)
        pose.coil += .17 * reverse.curl
        const endStop = smooth((d.best - d.target + .38) / .36)
        root.position.y += .11 * (reverse.curl * endStop - reverse.clear) - .27 * reverse.swing * (1 - endStop)
        root.position.z += .39 * smooth(atTurn / .5) * (1 - smooth((atTurn - .74) / .81))
      }
      if (align) {
        const line = this.diveLine.sample(d.d, V()).add(this.lineGroup.position)
        heading += align * Math.atan2(line.x - root.position.x, abs(root.position.z - line.z))
      }
      if (up) {
        pose.glance -= .34 * settle
        pose.arrival = near
        // Turn the shoulders toward the buoy without steering the fins.
        const reach = buoyReach(pose)
        pose.coil += .132 * reach
        root.position.addScaledVector(buoyOffset, reach)
      }
      // Lead the pivot with the shoulder and bank the trailing wing
      // outboard before it passes the line, even on an early reversal.
      const bank = d.e.style === 'mono' && up
        ? .073 * smooth(atTurn / .27) * (1 - smooth((atTurn - .31) / .55)) : 0
      // The shoulders lead the hips toward the rope as the feet submerge.
      const leadIn = cnfEntry
        ? .19 * smooth((d.t - 1.12) / .82) * (1 - smooth((d.t - 2.05) / .86)) * (1 - u) : 0
      // Bare legs have no blade to show the kick. Let the hips swing toward
      // the line as they open, so neither shin points at the camera.
      const open = d.code === 'CNF' ? .15 * smooth((atTurn - .8) / .3) * (1 - smooth((atTurn - 1.3) / .4)) : 0
      root.rotation.set(mix(tilt, -.036, rising), heading, bank + leadIn + .024 * sin(t * .76) * (1 - align) + .08 * settle + (plant ? .32 * plant.lean - open : 0) + (reverse && d.code === 'CNF' ? .3 * reverse.lean : 0))
      if (reverse) {
        // Swing no further out than the holding arm reaches with a soft elbow.
        const shoulder = V(-.213, .463, .12).applyQuaternion(root.quaternion).add(root.position)
        const arm = shoulder.sub(this.diveLine.sample(this.diveLine.pivotDepth, V()).add(this.lineGroup.position))
        const spare = arm.length() - .54
        root.position.addScaledVector(arm.normalize(), -reverse.tether * .02 * Math.log1p(Math.exp(spare / .02)))
      }
      // Rest diagonally behind the grip. The elbow can then hang in
      // front of the ribs, rather than pointing straight out to the side.
      // Keep the planted wrist independent of the torso drifting in the swell.
      const moored = upright * (duck ? 1 - smooth((duck.time - .09) / .71) : air)
      const rock = .016 * sin(t * 1.12) + .01 * sin(t * .63 - .87)
      // Turn the chest partway toward the float and give the upper
      // arm room to open. The hand remains planted on the same pad.
      // On recovery square up to the responder for the hand signal.
      const openChest = moored * (ready ? 1 : up ? .16 * (1 - smooth(pose.remove / .68)) : 1 - smooth(depart / .21))
      root.rotation.y -= .275 * openChest
      root.position.x += .025 * openChest - (.111 + rock) * moored
      root.position.z += .023 * openChest - (.079 + .021 * cos(t * .89 - .54)) * moored
      // Clear the shoulder of the float before rolling onto the sled.
      // Turning in place sends the cuff through the tube at mid-roll.
      if (d.sled && d.t < 1.12 && !ready && !surface) {
        const clear = smooth((d.t - .11) / .32) * (1 - smooth((d.t - .49) / .63))
        root.position.x += .25 * clear
        root.position.z -= .068 * clear
      }
      if (d.sled && d.t < 1.92 && !ready && !surface) {
        // Bring both shoulders over the waiting grips as the roll ends.
        const step = smooth((d.t - .85) / .57) * (1 - smooth((d.t - 1.43) / .49))
        root.position.z += .14 * step
        root.position.x -= .082 * step
      }
      if (d.sled && d.e.style === 'mono' && pose.sledEntry) {
        // Roll the hips around the bridle, then settle over the handles.
        // A straight somersault would sweep the wide blade through the cable.
        const bank = .12 * pose.sledEntry
        root.rotation.z += bank
        root.position.x += .65 * sin(bank)
      }
      if (duck && duck.time < .86) {
        duck.vertical = V(0,1,0).applyQuaternion(root.quaternion.clone().invert())
        duck.height = root.position.y - swell(root.position.x, root.position.z)
      }
    }
    if (prone && !pool) {
      // Pivot around the shoulder on the buoy. Its hand stays registered
      // to the same handle even while the legs float up behind the body.
      const angle = 1.54 * prone
      root.position.y += .49 * (1 - cos(angle)) + .024 * prone
      root.position.z -= .484 * sin(angle) * cos(root.rotation.y)
      root.position.x -= .484 * sin(angle) * sin(root.rotation.y)
      root.rotation.x += angle
    }
    if (d.drift) {
      const s = d.drift
      driftPose(this,pose,root,t,pacificSwell(d.site,s.x,s.z,t))
      if(pool) this.sea.u.laneA.value.copy(root.position)
    }
    if (rest) {
      // Lay back around the shoulder joint and keep the same grip on the
      // tube. Let the pelvis trail behind the chin during the roll.
      const angle = 1.26 * rest
      const lift = 0.493 * (1 - cos(angle)) - 0.023*rest
      const slide = 0.484 * sin(angle)
      root.position.y += lift
      root.position.z += slide*cos(root.rotation.y)
      root.position.x += slide*sin(root.rotation.y)
      root.rotation.x -= angle
    }
    if (plant && up && plant.hold) {
      // The tag hand comes away first. Keep the other hand wrapped
      // around the same station while the elbow circles the cable.
      const swing = smooth((atTurn - .24) / .85)
      const inverse = root.quaternion.clone().invert()
      pose.lineHold = plant.hold
      pose.brace = root.worldToLocal(this.diveLine.sample(d.target + .44, V()).add(this.lineGroup.position))
      pose.braceAxis = V(0, -1, 0).applyQuaternion(inverse)
      // Once the fingers are open the hand travels with the body. Chasing
      // the old grip leaves it down at the hip with too far to go overhead.
      if (d.code === 'CNF') pose.brace.lerp(V(-.16, .39, .49), smooth((atTurn - .9) / .12))
      if (d.code === 'FIM') pose.brace.lerp(V(-.36, .48, .54), smooth((atTurn - .93) / .3))
      // A fin diver arrives turned a little toward the line.
      const palmAt = d.finnedDepth ? .32 + .415 * smooth(atTurn / .4) : .735
      const angle = palmAt - .79 * swing - .25 * sin(PI * smooth(atTurn / .72))
      pose.pivotPalm = V(-cos(angle), 0, -sin(angle)).applyQuaternion(inverse)
      // The elbow stays up while the shoulder hangs below the hand, then
      // drops under it as the body climbs past. That keeps the forearm level
      // enough for the palm to hold its place on the rope.
      const elbow = mix(.55, -1.1, smooth((atTurn - .68) / .27))
      pose.pivotPole = V(.73, -.285, .25).lerp(V(.74 - swing, elbow, -.88).applyQuaternion(inverse), smooth(atTurn / .24))
    }
    pose.tagCarry = up && d.tag ? tagCarry(d.code, atTurn) : null
    pose.tagCode = d.code
    pose.tagClose = tagClose(d)
    if (!pool && pose.reach > 0) {
      // Approach with the open hand just above the orange tab. Stay registered
      // to it during a wait at the plate, including the idle torso motion.
      const contact = V(0, -d.d + tabHeight, tabDepth)
      // Lift the tag clear of the disc before the hips have started up.
      // The hand then leaves this target as the shoulder rolls through.
      if (pose.pivotPalm && d.e.style === 'pull') contact.y += .22 * smooth((atTurn - .08) / .46)
      else if (up && d.tag && d.code === 'CNF') contact.y += .09 * smooth((atTurn - .145) / .145)
      // With fins the shoulders swing at once. Draw the tab out of its slot first.
      else if (up && d.tag && d.finnedDepth && !d.sled) contact.y += .045 * smooth((atTurn - .01) / .15)
      contact.add(pinchOn(d.code).applyQuaternion(tabTilt))
      pose.tab = root.worldToLocal(contact)
      if (!d.sled && !pose.brace) {
        // The line passes through the curled fingers. Register a station
        // in world space so bobbing and compression can't slide the grip.
        const gap = Math.max(0, d.target - d.d)
        const station = pose.lineHold != null ? -d.target - .44 : -d.d - .44 - .18 * Math.tanh(gap / .18)
        // Hold the short catch fixed until the palm can slide into its
        // turning position. Stop chasing the grip once it is out of reach.
        if (pose.haul?.plateGrip)
          pose.braceShift = clamp(station + this.diveLine.station, -.4, .13) * smooth((gap - .012) / .192)
        pose.brace = root.worldToLocal(this.diveLine.sample(-station, V()).add(this.lineGroup.position))
        pose.braceAxis = V(0, -1, 0).applyQuaternion(root.quaternion.clone().invert())
      }
    }
    if (reverse && reverse.hand > 0) {
      const anchor = this.diveLine.pivotDepth
      pose.turnGrip = root.worldToLocal(this.diveLine.sample(anchor, V()).add(this.lineGroup.position))
      // Align the knuckles with the loaded section between thumb and
      // pinky. At a reversal the rope slopes away on both sides.
      pose.braceAxis = this.diveLine.sample(anchor + .037, V())
        .sub(this.diveLine.sample(anchor - .037, V())).normalize()
        .applyQuaternion(root.quaternion.clone().invert())
    }
    if (!pool && (pose.pose > .34 || pose.arrival > .54)) {
      // Anchor the resting hand in float coordinates while both bodies bob.
      const grip = gripPoint.clone()
      const cover = floatCover(d.gear)
      if (cover) grip.add(V(cover.shiftX, cover.gripY, cover.shiftZ))
      pose.anchor = root.worldToLocal(this.buoy.localToWorld(grip))
      pose.tubeBasis = root.quaternion.clone().invert().multiply(this.buoy.quaternion)
      pose.gripFrame = pose.tubeBasis.clone().multiply(cover ? compactFrame : restingFrame)
    }
    if (d.sled) {
      // The same line station drives the prop and both hands. Leave
      // the variable weight sled behind as the swimmer rolls away.
      const returnWithLoad = up && d.code !== 'VWT'
      const stone = d.code === 'SKA'
      let moving = (up && !returnWithLoad ? d.best : d.d) + .46
      if (returnWithLoad && stone) {
        // On an early reversal the low hand crosses the line as the
        // torso unwinds. Sweep behind the rope before reaching for it.
        if (!d.tag) root.position.z -= .164 * smooth((atTurn - .94) / .39) * (1 - smooth((atTurn - 1.43) / .31))
        else root.position.z += .181 * smooth((atTurn - .08) / .22) * (1 - smooth((atTurn - .4) / .46))
        // If the teammate hasn't started hauling yet, the slab stays
        // above the plate and the diver climbs up the stationary rope.
        moving = d.d + stoneOffset(atTurn)
        const stop = Math.max(0, moving - (d.target + stoneStop))
        root.position.y += stop
        moving -= stop
      } else if (returnWithLoad) moving -= .61 * u
      // Park below the buoy until the hands catch up. A soft stop over
      // the last 28 cm takes up the load without jerking the shoulders.
      const overlap = Math.max(0, .28 - Math.abs(moving - 3.39))
      // Stop below the float on the return too. The swimmer lets go
      // before the last few metres and the equipment stays submerged.
      const station = Math.max(3.39, moving) + overlap * overlap / 1.12
      const hub = this.diveLine.sample(station, V())
      this.sled?.position.copy(hub)
      const release = (1 - smooth((5.2 - d.d) / 1.75)) * (1 - pose.pose)
      if (stone && returnWithLoad && !surface)
        pose.stoneRide = boardStone(root, this.diveLine, this.lineGroup.position, station, atTurn, d.d, d.filmPhase ?? d.cycle)
      const returning = returnWithLoad && !stone ? smooth((atTurn - 1.41) / .86) * release : 0
      const load = (1 - pose.reach) * Math.max(pose.sledGrip, returning)
      if (load > 0) {
        hub.add(this.lineGroup.position)
        if (!stone) hub.y += .22
        pose.handle = {
          center: root.worldToLocal(hub),
          returning: returning > 0,
          axis: V(1, 0, 0).applyQuaternion(root.quaternion.clone().invert()),
          load,
        }
      }
    }
    if (d.e.style === 'pull') {
      const inverse = root.quaternion.clone().invert()
      const axis = V(0, 1, 0).applyQuaternion(inverse)
      // After an early turn the free hand takes the rope from beside it, while
      // the body is still coming round. At any other time it waits for the line.
      const beside = d.earlyTurn && d.up && d.calm
      const level = beside ? 0 : .56
      if (abs(axis.y) > level) {
        const contact = this.diveLine.sample(this.diveLine.station, V()).add(this.lineGroup.position)
        // During the glide the diver has moved beyond the last planted grip.
        // Aim the free hand at the section of line now beside the wrist.
        const wristDepth = this.lineGroup.position.y - root.position.y - 1.16 * axis.y
        const ahead = this.diveLine.sample(wristDepth, V()).add(this.lineGroup.position)
        // A loaded span slopes away from the stopper. Fit the hand to
        // the local tangent while keeping the same station on the line.
        const slope = this.diveLine.sample(this.diveLine.station - .04, V())
          .sub(this.diveLine.sample(this.diveLine.station + .04, V())).normalize().applyQuaternion(inverse)
        pose.rope = {
          axis, tilt: new T.Quaternion().setFromUnitVectors(axis, slope),
          lead: ahead.sub(root.position).applyQuaternion(inverse),
          point: V(contact.x - root.position.x, 0, contact.z - root.position.z).applyQuaternion(inverse),
          offset: contact.y - root.position.y,
          grip: smooth((abs(axis.y) - level) / (beside ? .9 : .42)) * (1 - smooth((Math.abs(root.position.x)-(beside ? .3 : .09))/.38)),
        }
      }
    }
    pose.glance *= 1 - .84 * prone
    if (d.tag && d.up && d.e.lanyard === 'waist') {
      pose.harnessClearance = smooth((d.d - d.target + 1.4) / .7)
      pose.stopperClearance = smooth((d.d - d.target + .68) / .55)
    }
    if (pose.idle) {
      const { x, z } = current(d.site, root.position.x, root.position.z, t)
      pose.wash = V(x, 0, z).applyQuaternion(root.quaternion.clone().invert())
    }
    // The surface protocol and its final gesture use the selected camera.
    const first = d.drift ? d.drift.eyes : this.state.view === 2 && !this.rescue
    // A judge at the float and a swimmer in the next lane can be well
    // off to the side. Turn the head towards their station before solving
    // the grip. The eyes follow the person once both rigs are posed.
    // In first person regard() already frames the face and the sign.
    const since = surface ? d.surfaceTime + (d.presentation || 0) : 0
    const sinceTurn = up ? atTurn + since : 0
    if (pose.finish && this.officials && !first && !this.rescue) {
      const { x, z } = answerer(d, root.position, sinceTurn)
      pose.focus = root.worldToLocal(V(x, .2, z))
      pose.attention = smooth(since / .4)
    }
    this.rescue?.settle(pose)
    body.animate(pose)
    return { water, ready, surface, rising, air, shot, depart, pose, reverse, slipped, up, atTurn, u, turn, plant, cnfEntry, lineApproach, rest, prone, first, since, sinceTurn }
  }
  render(dt, openingFrame = false) {
    if (this.w !== this.host.clientWidth || this.h !== this.host.clientHeight) this.resize()
    const d = this.rescue?.view ?? this.dive,
      cam = this.camera,
      body = this.player,
      root = body.root
    this.time += dt
    if (this.arrivalTime != null && !this.framing) this.arrivalTime = Math.min(3.56, this.arrivalTime + dt)
    const t = this.time,
      depth = d.depth,
      pool = d.pool
    // An opening above the water first draws every hidden animal once.
    const priming = openingFrame && depth < 3
    const waterTime = this.waterDay ? waterClock(d, t) : t
    const shoalTime = waterTime + (this.waterDay?.phase ?? 0)
    this.parked?.(t, depth)
    if (!this.framing) {
      const showKit = this.parked && !pool && d.phase === 'ready' && !d.drift && !this.state.view
      this.kitView = this.state.motion ? clamp((this.kitView || 0) + (showKit ? .74 : -.82) * dt) : Number(!!showKit)
    }
    const before = d.interruptedPull
    const leaving = before && d.earlyTurn && turnAge(d) < fimRelease.duration
    if (!leaving) this.interrupted = undefined
    else if (this.interrupted?.dive !== d || this.interrupted.turnAt !== d.turnAt) {
      // Solve the last pull once, even on a backwards seek with no previous draw.
      const approach = Object.assign(Object.create(d), before, {
        best: before.d, phase: 'down', turnAt: -1, t: d.turnAt, filmPhase: before.cycle,
      })
      this.posePlayer(approach, t - (d.t - d.turnAt))
      this.interrupted = { dive: d, turnAt: d.turnAt,
        release: releaseGrip(body, this.diveLine, this.lineGroup.position, before.v * d.turnPace) }
    }
    const { water, ready, surface, rising, air, shot, depart, pose, reverse, slipped, up, atTurn, u, turn, plant, cnfEntry, lineApproach, rest, prone, first, since, sinceTurn } = this.posePlayer(d, t)
    if (this.interrupted) {
      const line = this.diveLine, depth = line.pivotDepth
      const axis = line.sample(depth + .037, V()).sub(line.sample(depth - .037, V())).normalize()
      this.interrupted.release(body, turnAge(d), line.sample(depth, V()).add(this.lineGroup.position), axis)
    }

    if (pool) {
      seatAtWall(body, pose)
      this.sea.u.laneA.value.copy(root.position)
    }
    // With the hands flat on the horizontal bar the wrist eye needs
    // to clear the forearm as the slider changes from taut to slack.
    // Keep the side fitting for the opposing palms on the stone.
    if (body.linePoint === 'wrist' && (d.e.style === 'sled' || d.e.style === 'stone')) {
      const bar = d.code === 'NLT' ? pose.handle?.load ?? 0 : 0
      body.lineFittings.wrist.mount.rotateY((-1.58 + .97 * bar) * (1 - smooth(pose.pose / .74)))
    }
    if (!pool && body.linePoint) settleRig(body, d)
    if (d.drift) floatHead(body, pose, pacificSwell(d.site, root.position.x, root.position.z, t))
    // Through the athlete's eyes the person they answer stands a little to
    // the side, to leave room for the hand.
    const ownEyes = first && !d.drift
    root.visible = true
    body.firstPerson(first)
    body.suit.uniforms.waterY.value = depth<2 && !pool ? pacificSwell(d.site,root.position.x,root.position.z,t) : 0
    root.updateMatrixWorld()
    if (!pool) {
      const arm = body.arms[0]
      arm.end.getWorldPosition(this.watch)
      root.localToWorld(this.palm.copy(arm.fingers[2][1].pos))
      const { tubeFrame, tubeShape } = body.suit.uniforms
      if (pose.gripFrame) {
        const [radius, section] = tubeRadii(d.gear)
        tubeFrame.value.copy(this.buoy.matrixWorld).invert()
        tubeShape.value.set(radius, section, (floatCover(d.gear)?.height || 0) / 2)
      } else tubeShape.value.x = 0
      // The last joint extends past the closest point of each pad.
      // Project the soft part of the finger onto the cover instead.
      if (this.fingerPads) for (let i = 0; i < 5; i++) {
        const end = arm.fingers[i][2]
        this.fingerPads[i].lerpVectors(end.pos, end.to, i ? .75 : .63).applyMatrix4(root.matrixWorld)
      }
      // The equipment close-up omits the foreground line and its fittings.
      this.lineGroup.visible = !this.followFin
      if (this.lineGroup.visible) {
        if (!d.drift && body.monoRoot.visible) this.diveLine.passBlade(body.mono.object, this.lineGroup.position)
        this.diveLine.draw()
      }
      this.cord.visible = this.ring.visible = !this.followFin && !!body.linePoint
      if (this.cord.visible) {
        const eye = body.lineFittings[body.linePoint].eye
        this.cord.follow(eye, this.ring, d, up ? u : 0, rest, this.diveLine, plant?.anchor)
      }
      this.tag.visible = !d.tag
      this.returnTag.visible = d.tag
      if (d.tag) carryTag(this.returnTag, body, atTurn, pose.tagCarry, d.code)
      this.plate.visible = depth > d.target - 13
      for (const l of this.labels) {
        l.visible = abs(depth + l.position.y) < 6
        if (l.visible) {
          const station = -l.position.y
          this.diveLine.sample(station, l.position)
          // Put the flag on the side of the rope, clear of the mask
          // on the close return lane in free immersion and no fins.
          // Pressure ahead of the descending swimmer folds the
          // marker away from the mask, then it streams back out.
          const wash = d.code === 'FIM' ? smooth((5.9 - Math.abs(station - depth)) / 4.2) *
            (1 - u) * smooth((d.target - station - 1.4) / 2) : 0
          const angle = d.finnedDepth ? 1.69 : d.sled ? 3.04 : 3.34 - 1.29 * wash
          const drift = this.state.motion ? .047 * sin(.93 * t + station) : 0
          l.rotation.set((d.finnedDepth ? -.11 : .174) + drift, angle + drift, 0, 'YXZ')
        }
      }
      if (this.bag) liftBag(this.bag, up ? atTurn : 0, d.d)
      this.steve?.(t,depth)
      if (this.bank) this.bank.visible = depth < 8
      // The small fish part around the larger animals, so pose those first.
      if (!priming) this.animalPass?.(waterTime, depth)
      this.school?.(shoalTime, depth)
      this.reefSchool?.(t, depth)
      if(this.silversides)this.silversides.visible=depth<38
      const s = this.safety
      this.deepSafety?.update(d, t, depth, up, atTurn)
      const meeting = escortDepth(up ? d.best : d.target)
      // Keep the safety swimmer at the buoy through the descent. Meet
      // the ascending diver progressively from above the camera frustum.
      s.root.visible = !up ? depth < 10 : depth < meeting + 5 || surface
      if (s.root.visible) {
        const coming = smooth((meeting + 5 - depth) / 7)
        // Roll the safety swimmer face-down alongside the tube, clear
        // of the departing blade. Ease out if the player turns early.
        const leaving = up && d.best <= meeting + 5
          ? 1 - smooth(sinceTurn / escortApproach(d))
          : 0
        const tread = up ? Math.max(air, leaving) : 1
        const watch = !ready && !surface
          ? smooth(d.t / .86) * (up ? leaving * (1 - air) : 1)
          : 0
        // The safety diver attends to the swimmer, then checks the line.
        // Let the shoulders follow slowly and keep the head free to track
        // a swimmer who has moved away, without spinning at the rear seam.
        const standing = tread * (1 - watch)
        // With a judge in front the safety swimmer only stands by.
        const watching = official(d)
        const answering = surface && !watching ? reply(d) : 0
        // Hold still behind the raised hand. Idle drift would carry it in
        // front of the mask in the athlete's other hand.
        const idle = standing * (1 - answering)
        const sweep = t * 2.17 + .48 * sin(.81 * t)
        // Reach the far side of the tube before crossing toward the
        // diver. Track the last metres by position so a replay seek or
        // a shallow reversal cannot start the approach a second time.
        const released = up ? smooth(sinceTurn / 3.6) : 0
        const round = up && (ownEyes || !official(d)) ? roundFront(d, depth, sinceTurn) : 0
        const behind = ownEyes || !official(d) ? 0 : released
        const shelter = smooth((5 - depth) / 4) * behind
        const join = smooth((3.3 - depth) / 3.3) * behind
        // The catch and the breaststroke both need room for an open
        // arm on the escort's side. Close up as the hands come in.
        const room = (d.code === 'FIM' || d.code === 'CNF') ? .37 * (1 - tread) * (1 - shelter) : 0
        // Join in the lane just behind the rope when a second diver is
        // already covering the far shoulder. Leave the catch lane clear.
        const team = this.deepSafety ? released * (1 - shelter) : 0
        // Wait just outside the reaching arm. Close the last gap from
        // below while the swimmer's hand passes over the tube.
        const handoff = released * smooth((2.5 - depth) / 1.48)
        // Swim diagonally in, then round the turn with one compact
        // scull. Let the fins catch up before the next driving beat.
        const tracking = released * smooth((depth - 2.8) / 2.2)
        const drop = (1 - coming) * 8
        const incoming = mix(drop, Math.max(0, depth - .65), leaving)
        const approach = tracking * smooth((incoming - .27) / 2.62)
        const turnScull = tracking * smooth((incoming - .08) / .84) * (1 - smooth((incoming - 1.13) / 1.4))
        // Clear the approaching hand without closing the gap above
        // the long pulling arm in free immersion.
        const hauling = d.code === 'FIM'
        const incomingRoom = d.code === 'CWT' ? .22 * approach + .17 * turnScull : .49 * approach + .32 * turnScull
        const lineRoom = d.finnedDepth ? incomingRoom + .226 * team
          : hauling ? .18 * (approach + turnScull) : 0
        const pullClearance = hauling && !this.deepSafety ? .345 * tracking * smooth((depth - 7) / 4) : 0
        let side = -.92 + (d.finnedDepth ? .11 : .05) * team - .33 * watch + .044 * idle * sin(t * .77) + 1.35 * join - room -
          .43 * handoff * smooth(depth / 1.16) - lineRoom + .042 * tracking * sin(sweep * .53)
        let fore = mix(mix(-.47 + .07 * cos(t), -.97, tread) - .82 * watch,
          -2.31 + .27 * join, shelter) + .043 * idle * sin(t * .94 - .53) - room +
          (d.finnedDepth ? -.27 : .19) * team + .05 * approach - .07 * turnScull + pullClearance
        if (round) [side, fore] = comeRound(d, round, side, fore)
        const localSwell = pacificSwell(d.site, side, fore, t)
        const floatY = -.486 + localSwell + .019 * sin(t * 1.9)
        if (s.suit) s.suit.uniforms.waterY.value = localSwell
        const dx = root.position.x - side, dz = root.position.z - fore
        const yaw = mix(1.08 - .32 * watch - .45 * join, turnTo(dx, dz) + (official(d) ? 0 : shoulderTurn(d) * round), smooth(round * 4)) +
          idle * (.054 * sin(sweep - .93) + .085 * sin(.58 * t))
        const focus = Math.hypot(dx, dz) + .001
        const facing = (dx * sin(yaw) + dz * cos(yaw)) / focus
        const follow = (dx * cos(yaw) - dz * sin(yaw)) / focus * smooth((facing + .63) / 1.2)
        const check = ready ? smooth((sin(t * .73 + .46 * sin(.36 * t) - 2.8) - .54) / .42) : 0
        // Keep eye contact through changes of pace. A swimmer who
        // glides slowly gets a shorter flutter and a small overrun.
        const speed = smooth((-d.v - .19) / 1.07)
        const stroke = t * .46 + (up ? .23 * (d.best - depth) : 0) + .053 * sin(1.11 * t)
        const coast = tracking * coming * (.19 - .28 * speed + .058 * sin(sweep * .73))
        s.root.position.set(side, mix(-depth + .15 + drop + coast, floatY, tread) - .076 * watch, fore)
        // Watch the swimmer through the last metre before lifting the
        // mask into the air. Rise together on the same local swell.
        const alongside = released * smooth((2.65 - depth) / 1.5) * (1 - smooth((.7 - depth) / .61))
        s.root.position.y = mix(s.root.position.y, root.position.y - .065, alongside) -
          .13 * handoff * smooth(depth / .83)
        // The escort turns towards the ascending swimmer while still
        // above them. Tip the chest into the approach, leaving the fins
        // trailing clear of the swimmer, then level out alongside.
        const attend = up ? smooth(sinceTurn / 1.65) * smooth((depth - .86) / 1.36) : 0
        const lookDown = attend * Math.atan2(s.root.position.y - root.position.y, focus)
        const pitch = .036 + watch * (.77 + .035 * sin(t * 1.47)) + .029 * standing * cos(sweep)
        // The body angles in towards the athlete, then the head
        // counter-rotates to keep them in sight throughout the handoff.
        const bank = attend * smooth((depth-2.5)/2.4) * (.19 - .116 * team + .052*sin(sweep-.4))
        // Give the leaning head room outside the line in the tracking view.
        s.root.position.x -= .81*bank
        const angle = .77 * approach + .22 * turnScull
        const roll = tracking * (.06 * sin(sweep - .91) + .05 * sin(stroke * 2 * PI - .42))
        s.root.rotation.set(pitch * (1 - attend) + .78 * lookDown + bank + angle,
          yaw + .56 * follow * attend + roll,
          .04 - .45 * bank - .25 * turnScull + watch * (.15 + .047 * sin(t * 1.08)) + .051 * standing * sin(sweep + .28), 'YXZ')
        s.animate({
          cycle: stroke,
          power: (.42 + .37 * speed + .11 * sin(t * 1.17 - .46)) * (1 - tread) * (1 - .58 * turnScull) + .16 * watch,
          escortTurn: turnScull,
          escortGlide: tracking * coming * (1 - turnScull) * (1 - .58 * speed),
          // Correct for the actual mask position after the torso rolls.
          focus: attend || round ? s.root.worldToLocal(body.head.localToWorld(V(0, .09, .1))) : undefined,
          attention: Math.max(attend, round),
          watch,
          time: t + 0.7,
          up: true,
          glance: mix(standing * (mix(1.04 * follow, -.18, check) + .039 * sin(1.32 * t)) +
            (1 - tread) * .36 * follow, .62 * follow, attend),
          tuckHead: standing * (.25 * check + .035 * sin(1.16 * t)) + .28 * lookDown - .76 * bank - angle,
          balance: standing,
          acknowledge: watching ? 0 : pose.finish?.acknowledged ?? 0,
          signal: answering,
          answering: !!answering,
          signalRoll: watching ? 0 : outside.roll,
          pose: up ? Math.max(tread, smooth(1 - depth / 3.2)) : tread,
          breath: 0.34 * tread * sin(t * 1.28),
        })
        if (round && s.suit) meetEyes(s, body.head.localToWorld(V(0, .096, .155)), t, round, .7 * answering)
      }
    }
    // In a pool the one who stood beside the athlete is the one who helps.
    if (d.drift || pool && this.rescue) this.officials?.hide()
    else this.officials?.update(d, t, root, body.head.localToWorld(V(0, .096, .155)), water, sinceTurn, pose,
      first || this.w > this.h ? undefined : this.state.view === 1 ? 'chase' : 'side')
    if (!this.rescue && !priming) this.liven(d, t, pose, first)
    if (this.rescue) {
      const helper = this.safety ?? (this.helper ??= new Athlete(this.scene, this.sea, { snorkelColor: 0xffdc33 }, true))
      this.rescue.place(helper.root, root)
      helper.animate(pool ? { up: true, pose: 1, balance: 1, time: t, tuckHead: .25 } :
        { scooter: true, tow: 1, up: true, pose: 0, time: t, cycle: t * .55, power: .3, tuckHead: .1 })
    }
    const portrait = this.w < this.h,
      aspect = this.w / this.h
    const target = root.position.clone()
    let deckAngle = 0
    // As the plate comes into sight, lift the orbit above the sand flat.
    // Leave the canyon, diver's eyes and broadcast camera on their own paths.
    const shelf = this.state.view === 0 && !d.drift && !this.followFin && !d.sled && d.site.id === 31 && d.target <= 15
      ? smooth((d.d - d.target + 6.2) / 5.8) * smooth((d.d - 1.7) / 4) : 0
    const airing = this.state.view === 3 && !this.followFin && !d.drift
    const deck = this.state.view === 3 && d.drift && !first && d.drift.away < 1
    const path = !pool && (this.drone || airing) ? pilot(d, this.chamber, this.state.motion, t) : null
    // Speed of the lens along the line. Start and end each leg at rest, so a
    // hard stop at the plate cannot turn the camera's way round an animal.
    const climb = -(d.v || 0) * (up ? smooth(atTurn / 1.2) : smooth((d.target - d.d) / 1.4))
    const giveWay = (eye: T.Vector3, aim: T.Vector3, steer = this.clearAnimals) =>
      !!steer && !priming && this.passWildlife(eye, aim, steer(eye, aim, climb, t))
    if (path) giveWay(path.location, path.aim, this.clearPod)
    this.feed = ''
    if (airing || deck) {
      broadcastShot(this, path, water)
      if (deck) this.feed = ''
    } else if (this.followFin && body.monoRoot.visible) {
      // Track the rigid bridge rather than chasing a flexing tip at every kick.
      body.mono.root.localToWorld(target.set(0, 0.36, 0))
      if (cam.fov !== 52) {
        cam.fov = 52
        cam.updateProjectionMatrix()
      }
      const distance = 1.43 * this.distance * Math.max(1, 0.87 / aspect)
      const az = (pool ? 0.88 : -PI / 2) + this.yaw,
        elev = this.pitch * 0.83 + (pool ? 0.76 : 0)
      target.y -= distance * 0.067
      cam.up.set(0, 1, 0)
      cam.position
        .set(distance * cos(az) * cos(elev), distance * sin(elev), distance * sin(az) * cos(elev))
        .add(target)
      // Follow the blade through the surface on entry. Clamping the lens
      // below water here used to frame an air-borne fin as submerged.
      if (water.jumping) {
        cam.position.y = mix(Math.max(.24, target.y + .35), Math.min(-.075, cam.position.y), smooth((depart - 1.21) / .27))
      } else if (!pool && d.phase === 'down' && d.t < 2.9) {
        const entry = smooth((d.t - 0.9) / 0.26)
        const breach = smooth((target.y + 0.55 + 0.1 * smooth((d.t - 1.5) / 0.3)) / 0.59) * entry
        cam.position.y = mix(Math.min(-0.075, cam.position.y), Math.max(0.26, target.y + 0.16), breach)
      } else cam.position.y = Math.min(-0.075, cam.position.y)
      if (pool) {
        cam.position.y = Math.max(-2.36, cam.position.y)
        cam.position.z = clamp(cam.position.z, -24.83, 24.83)
      }
      giveWay(cam.position, target)
      cam.lookAt(target)
    } else if (first) {
      const dir = V(0, 1, 0).applyQuaternion(root.quaternion)
      const ahead = V(0, 0, 1).applyQuaternion(root.quaternion)
      // At the nose pocket the view through the other lens dominates.
      // Move to its optical centre before the fingers close so the
      // near plane cannot slice through the palm between the eyes.
      const clearEye = smooth((pose.eq-.28)/.54)
      // As the skirt breaks its seal, see through the lens opposite
      // the grip. A midpoint camera looks through the nose pocket.
      const unseal = surface ? smooth((pose.remove - .23) / .23) * (1 - smooth((pose.remove - .55) / .25)) : 0
      // The free hand changes at opposite walls. Use the other eye as
      // the fingers close, so the knuckles clear the person across the lane.
      const pinch = pool && surface ? pose.lane.landing * smooth(pose.unclip / .42) * (1 - smooth((pose.unclip - .54) / .33)) : 0
      const offset = -(pose.pinchSide || 1)*.027*clearEye + .032 * (unseal + (pose.lane?.side || 0) * pinch)
      cam.position.copy(body.head.localToWorld(V(offset, .096+.008*clearEye+.009*(unseal+pinch), .155+.033*clearEye-.004*unseal)))
      cam.up.copy(d.sta ? dir : ahead.clone().negate())
      // Leaning over the plate brings it round in front of the face, where the
      // back of the head no longer tells which way is up. The crown does.
      if (plant) cam.up.addScaledVector(dir, plant.anchor)
      const focus = cam.position
        .clone()
        .addScaledVector(dir, d.sta ? .34 : 1.8)
        .addScaledVector(ahead, d.sta ? 1.8 : pool ? 0.23 : 0.62)
      // The plate is close enough here that a few centimetres of sway turn
      // the head sharply. Let the point slide along as the shoulder moves off.
      const aside = plant && up && (d.code === 'CNF' || d.code === 'FIM') ? root.position.x - plant.side : 0
      if (!pool) focus.lerp(V(aside, -d.target - 0.92, -0.336), smooth((d.d - d.target + 1.9) / 1.9) * (1 - u))
      cam.lookAt(focus)
      // The crown leads the dive. Rest the gaze across the line (or
      // toward the tiles) between the entry and the next plate/wall check.
      let relaxed = 0
      if (!d.drift && !d.sta) {
        const clear = pool ? Math.min(25 - abs(root.position.z), d.target - d.d) : d.target - d.d
        relaxed = smooth((depart - (pool ? 1.48 : 1.94)) / 2.15) * smooth((clear - 1.7) / 3.3)
        if (relaxed > 0) {
          // Damp stroke-induced head motion in body space. This also
          // keeps a seek to the same instant independent of frame rate.
          const neutral = new T.Quaternion().slerp(body.head.quaternion, .36)
          neutral.premultiply(root.quaternion).multiply(eyesForward)
          cam.quaternion.slerp(neutral, relaxed)
          if (!pool) {
            // Bifins travel to one side of the rope. The hood light
            // pose already turns the head partway toward it.
            // The monofin swimmer unwinds to approach the buoy outside
            // the rope. Carry that change of bearing with the eyes.
            const offset = d.e.style === 'bi' ? (d.sled ? u : 1) :
              d.code === 'CWT' && up ? u * (1 - smooth((d.d - 4.6) / 4.1)) : 0
            if (d.e.style !== 'pull') cam.rotateY((.10 - .88 * offset + .42 * (pose.lineSight || 0)) * relaxed)
          }
          cam.rotateX(-.064 * relaxed)
          if (d.e.style === 'pull') {
            // Lead the next hand with the eyes. Following the rope itself
            // would snap the camera every time a loaded grip springs back.
            const settle = reverse ? 1 - reverse.withdraw + smooth((atTurn - 1.4) / .7) : 1
            const track = relaxed * smooth((d.d - 2) / 1.5) * settle
            const work = track * d.drive * (1 - pose.freefall)
            const stroke = 2 * PI * ((d.filmPhase ?? d.cycle) - .12)
            const line = this.diveLine.sample(-cam.position.y, V()).add(this.lineGroup.position)
            const eye = line.sub(cam.position).applyQuaternion(cam.quaternion.clone().invert())
            const drift = Math.atan2(eye.x, Math.max(.17, -eye.z))
            // As the pinching hand rises, sight past it through the
            // other lens. Let the eyes lead the grip back into view.
            const pinch = .115 * pose.eq * (pose.pinchSide || 1)
            cam.rotateY(-.235 * cos(stroke) * work - (.32 * drift + pinch) * track)
            cam.rotateX(.26 * work)
          }
        }
      }
      // After taking a tag, follow the supporting hand through the pivot.
      // Keep this in body space so the eyes can move independently of the
      // hood light and a replay seek has no previous frame to depend on.
      if (up && d.tag && (d.finnedDepth || d.code === 'CNF' || d.code === 'FIM') && atTurn < 4.35) {
        const gaze = plateGaze[d.code]
        const follow = smooth(atTurn / gaze.over) * (1 - smooth((atTurn - 1.95) / 2.4))
        const eyes = root.quaternion.clone().multiply(eyesForward)
        // The first pull of a free immersion bends the line beside the eyes.
        const line = this.lineGroup.position.clone()
        if (d.code === 'FIM') line.add(this.diveLine.sample(-cam.position.y, V()))
        line.y = cam.position.y
        line.sub(cam.position).applyQuaternion(root.quaternion.clone().invert())
        const bearing = clamp(.86 * Math.atan2(line.x, Math.max(.32, line.z)), -.92, .32)
        const yaw = mix(gaze.yaw, bearing, smooth((atTurn - (d.code === 'FIM' ? 1.25 : 1.13)) / 1.02))
        // Look ahead to the next catch as the stopper passes the face.
        const pitch = mix(gaze.pitch, d.code === 'FIM' ? .98 : .60, smooth((atTurn - 1.26) / 1.2))
        const aim = new T.Quaternion().setFromEuler(new T.Euler(pitch, yaw, 0, 'YXZ'))
        eyes.multiply(aim)
        cam.quaternion.slerp(eyes, follow)
      }
      // Preserve peripheral vision as the hands come up, especially
      // with the narrow horizontal field on phones held upright.
      const narrow = smooth((1.28 - aspect) / .82)
      const sign = pose.signal * (1 - pose.handRelease)
      const face = air > 0 && (pool ? !d.drift : up)
        ? faceBearing(root, cam.position, answerer(d, root.position, sinceTurn, this.safety)) : 0
      // Glance down as the clip comes off, then leave it to the cord.
      // Make room for both the grip and the face, even after stopping
      // short of the wall where the angle between them can be larger.
      const unclip = surface && !d.drift ? smooth((pose.unclip - .04) / .54) * (1 - smooth((pose.unclip - .72) / .52)) : 0
      const gap = abs(face - root.rotation.y)
      const clipFov = pool && unclip ? 360 / PI * Math.atan((Math.tan(gap / 2) + .16) / aspect) : 0
      // With goggles at the buoy the clip otherwise drops behind the
      // protocol text. Short screens need a deeper glance. Let the lens
      // open with it so both faces still clear the top of the picture.
      const compact = !pool && unclip ? smooth((860 - this.h) / 280) : 0
      const room = pool ? Math.max(0, clipFov - 88) : 7 * narrow + mix(24, 20, narrow) * compact ** 2
      // The mask moves up and out to the diver's right. Follow part
      // of the arc with the eyes, then let the opposite hand enter
      // the frame. Avoid chasing it all the way down to the water.
      // When the player queues both signals at once, two simultaneous
      // smoothsteps can double the peak pan speed. Use a nearly steady
      // return with short acceleration and braking intervals instead.
      const pan = clamp((pose.remove-.844)/.45)
      const back = pan<.15 ? pan*pan/.255 : pan>.85 ? 1-(1-pan)**2/.255 : (pan-.075)/.85
      const peel = surface ? (pool ? smooth((pose.remove-.08)/.70) : smooth((pose.remove-.34)/.44))*(1-back) : 0
      // By a pool wall, and with a safety diver out at the buoy, the raised
      // hand opens away from the person it is meant for. Keep enough of the
      // water across a phone to hold both.
      const across = sign && (pool || !official(d)) ? 360/PI*Math.atan((pool ? mix(.60,.675,pose.lane.landing) : .76)/aspect) : 0
      // A lens that turns back round the face opens the view a little to the
      // sides, until it is lifted off.
      const wrap = d.gear.maskModel ? 3.5 * (1 - smooth(pose.remove / .62)) : 0
      const fov = mix(83, 65 + (6 + 17 * narrow) * rising, air) + wrap +
        10*peel + Math.max(pool ? 0 : 6*(1-narrow), across-88)*sign + room*unclip
      if (cam.fov !== fov) {
        cam.fov = fov
        cam.updateProjectionMatrix()
      }
      // At the surface the head turns about the vertical, whatever its pitch.
      // About the axis of a lowered head the horizon would lean with the heading.
      const above = surface && !d.drift ? (pool ? 1 : smooth(d.surfaceTime / .22)) : 0
      const turned = clamp(this.yaw, -1.04, 1.04) * above, tipped = clamp(this.pitch, -.52, .65) * above
      const half = Math.atan(Math.tan(fov * PI / 360) * aspect)
      if (water.jumping && air > 0) {
        const swim = cam.quaternion.clone()
        // Look down the lane while set. Pick up the leading wrists as
        // they pass the face, then follow them through the surface.
        const pitch = -.47 + .38 * smooth((depart - .22) / .48) - .56 * smooth((depart - .61) / .48)
        aimPitch(cam, this.yaw, pitch - clamp(this.pitch, -.52, .65))
        cam.quaternion.slerp(swim, 1 - air)
      } else if (!pool && up && air > 0) {
        // Lift straight from the resting view to the horizon.
        const swim = cam.quaternion.clone()
        const yaw = regard(d, root, cam.position, pose, narrow, rising, half, face, official(d) ? undefined : this.safety)
        // In landscape keep the safety clear of the instruments on the right.
        const glance = mix(yaw, root.rotation.y, .75 * (1 - narrow) * compact ** 2 * unclip)
        const follow = .20*peel*(1-smooth((pose.remove-.95)/.21)) - (.32 + .25*compact)*unclip
        aimPitch(cam, glance + turned, -.11 - .05*narrow + follow + .045*(1-narrow)*sign - .35*(pose.finish?.nod || 0) - tipped)
        cam.quaternion.slerp(swim, 1 - air)
      } else if (air > 0 || (!pool && !up && depart < 1.94)) {
        const swim = cam.quaternion.clone()
        // During the pike the neck counter-rotates against the folding
        // torso. Start tracking the descending line before immersion.
        const entry = pool ? 0 : smooth((depart - 0.08) / 1.48)
        const yaw = pool ? (d.drift ? wallHeading : regard(d, root, cam.position, pose, narrow, rising, half, face, official(d) ? undefined : this.officials?.lead, unclip))
          : mix(-1.19, -1.64 * (1 - smooth((depart - .02) / 1.26)), smooth((depart - .30) / .30))
        const pitch = pool ? -.08 - .25 * sin(PI * air) - .33 * unclip + .36 * peel + .045 * (1-narrow) * sign : -0.108 - 1.796 * entry
        const look = d.drift || surface ? 0 : air, level = look * (1 - entry)
        const nod = clamp(this.pitch, -0.36, 0.64)
        // Away from the buoy the gaze lifts from the hands to the horizon.
        aimPitch(cam, mix(yaw,0,rest + prone) + this.yaw * level + turned,
          pitch * mix(1, cos(this.yaw), level * (1 - rest) * (1 - prone)) + rest*1.37 - 1.1*prone - nod * level - tipped)
        // Past the fold the head points down, and turns with the swimmer.
        cam.rotateY(this.yaw * (look - level))
        cam.rotateX(-nod * (look - level))
        // Match the moving head at the end of the fold, including its roll.
        cam.quaternion.slerp(swim, d.sta ? smooth(settling(air) / .34) : pool ? 1 - air : smooth((depart - 1.34) / 0.6))
      }
      // Follow the line with the eyes as the chest settles at an angle.
      if (lineApproach && !surface) cam.rotateY(-(.14 + .30 * relaxed) * lineApproach)
      if (!pool && !d.drift && !surface && depart > .17 && depart < 2.6) {
        // Glance from the wrist tether to the marked dive line as the hood
        // submerges. Ease back toward the hands as the arms straighten.
        const check = (1 - rising) * smooth((depart - .17) / .56) * (1 - smooth((depart - .64) / 1.96))
        cam.rotateY((-.405 + .155 * smooth((depart - .71) / .46)) * check)
        cam.rotateX(-.24 * check * (1 - smooth((depart - .67) / .66)))
      }
      // Keep the lens at the eyes. Turn relative to the swimmer, even
      // during an inverted descent, without steering the body or torch.
      if (!d.drift && air < 1 && !surface && (this.yaw || this.pitch)) {
        const weight = 1 - air
        cam.rotateY(clamp(this.yaw, -1.04, 1.04) * weight)
        cam.rotateX(-clamp(this.pitch, -.52 - .82 * relaxed, .65) * weight)
      }
    } else {
      cam.up.set(0, 1, 0)
      if (cam.fov !== 52 && !this.chamber) {
        cam.fov = 52
        cam.updateProjectionMatrix()
      }
      const chase = this.state.view === 1 && !ready && !surface
      const approach = pool ? 0 : smooth((d.d - d.target + 3.5) / 3.5)
      const cloud = d.site.id === 2 ? waterColumn(d.site.id).cloud : 0
      const island = cloud && !chase ? smooth((d.d - cloud + 10) / 6) * (1 - smooth((d.d - cloud + 3) / 4.6)) : 0
      const autoArc = this.state.motion && this.state.view === 0 ? 0.064 * sin(t * 0.21) + 0.085 * turn : 0
      // Keep the line out of the middle of the silhouette. At the plate
      // reveal the length of the kick while the diver pivots beside it.
      const profile = !pool && d.e.style === 'mono' && this.state.view === 0
        ? slipped * (0.235 + 0.13 * approach) * (1 - air)
        : 0
      const reveal = !pool && !d.sled && this.state.view === 0
        ? smooth((d.d - d.target + 5.2) / 5.2) : 0
      // Keep the opening of the Dahab arch in the deep shot, just
      // off the line. Elsewhere show the full span between both hands.
      const acrossLine = d.e.style === 'mono' || d.e.style === 'bi'
      // A side-on camera collapses both legs into one during the frog
      // kick. Look past the hip so both heels clear the silhouette.
      const noFins = d.code === 'CNF'
      // Start level with the tag so the hood doesn't hide the hand.
      // Look across both shins before the opening whip kick.
      const showTag = noFins && !chase ? 1 - (up ? smooth((atTurn - .12) / 1.09) : 0) : 0
      // From behind a VWT diver the hood hides both the tag and the
      // ballast. Show their separation until the swimmer rolls clear.
      const sideSled = d.sled && this.state.view === 0
        ? approach * (up ? 1 - smooth((atTurn - .32) / 1.36) : 1) : 0
      // In the deep opening, sight along the arch with enough offset
      // for the monofin and cable to read as two separate silhouettes.
      const arch = d.site.id === 1 ? smooth((depth - 37) / 15) : 0
      // Hold the side of the plate until the knees fold, then look
      // across both blades before the first full flutter kick.
      const bifinExit = d.code === 'CWTB' && up && d.tag
        ? smooth((atTurn - .49) / 1.65) * smooth((d.target - 6) / 14) : 0
      const plateAngle = noFins ? .84 - .52 * showTag
        : d.code === 'CWTB' ? mix(-.76, .66, bifinExit)
        : acrossLine ? mix(-.42, PI / 2 - dahabAxis + .14, arch)
        : d.code === 'FIM' ? mix(.1, -.51, arch) : .1
      // Look across the blade's sweep. Looking along it projects the wing
      // over the rope even when they are well separated in world space.
      const alongLine = profile && up ? smooth((atTurn - .43 + .21 * arch) / 2.04) : 0
      // Near the tag, see the broad face of the blade against the open water.
      // Swing towards a profile as the swimmer gains speed so the outside
      // rail clears the line even on the widest kick.
      const climbBearing = .36 + .16 * smooth((atTurn - 1.74) / 3.26)
      const diveBearing = mix(mix(-.405, Math.min(plateAngle, -.24) - .24 + .28 * shelf, reveal), climbBearing, alongLine)
      // Look just past the loaded line on ascent. The tag arm would
      // otherwise disappear behind the torso in the first glide.
      const immersion = !pool && d.code === 'FIM' && this.state.view === 0
        ? smooth((d.d - 1.7) / 2.6) * (1 - approach) : 0
      // Look across the kick from outside the two safety divers. If the
      // swimmer reverses, give the camera longer than the arms to unwind.
      const entryView = cnfEntry * smooth((d.t - 1.02) / 1.74) * (up ? 1 - smooth(atTurn / 1.3) : 1)
      const az = chase
        ? pool ? -1.44 * cos(pose.lane?.heading ?? root.rotation.y) : .87
        : mix((pool ? .32 : noFins ? .91 + .74 * entryView : .59 - .25 * (1 - slipped)) + .25 * approach - profile - mix(.27, .145, u) * immersion,
          plateAngle, reveal) + autoArc - .68 * sideSled
      // Use one drag direction both above and below the water. Interpolate
      // the bearing before placing the cameras to avoid crossing the head.
      const approachView = water.approach
      const nearEnd = pool ? smooth((Math.abs(root.position.z) - 19) / 4) : 0
      const deckView = mix(az, -.27 * Math.sign(root.position.z), nearEnd)
      // Coming off a block the chase lens is already behind the fins.
      // The usual wall arc would swing back across a lane divider.
      const behind = d.blockStart && !d.laps && !d.drift && !approachView && chase
      const start = behind ? az : pool ? mix(deckView, (d.laps % 2 ? -1 : 1) * .32, water.launch)
        : profile ? mix(az, diveBearing + autoArc, smooth((d.t - 1.45) / 1.23)) : az
      // Start the side view before the two silhouettes meet. Keep
      // manual orbits relative to this bearing through the handover.
      const meetAt = escortDepth(d.best)
      const meeting = depth - meetAt
      const escort = !pool && up && this.state.view === 0
        ? smooth((atTurn - 1.35) / 2) * smooth((6 - meeting) / 5) : 0
      // Keep the gap between the open hand and line legible during FIM glides.
      const framingIn = d.code === 'FIM' && !this.deepSafety ? smooth((11 - depth) / 3) : 1
      // Sweep past the folding calves, then ease back before the first
      // pull so the near arm doesn't hide the mask.
      const catchAngle = noFins && up && this.state.view === 0
        ? (1 - showTag) * (.25 + .29 * (1 - smooth((atTurn - 1.01) / .82)) -
          .15 * smooth((atTurn - 3.4) / 4)) : 0
      // Keep the team centred as the swimmer crosses between the
      // escorts. A wide sweep here drove the pilot's fins off screen.
      // Stay off the line of the working forearm on the descent.
      // Look across the knuckles, then yield to the plate camera.
      const haul = immersion * (1 - u) * 1.016
      const profileView = mix(start - haul, .77 + (noFins ? .2 : 1) * autoArc, escort * framingIn) + catchAngle
      // Look across the planted hand before the heels swing past
      // the head. Ease back to the usual view as the legs open.
      const earlyView = !pool && !d.sled && !d.tag && up && this.state.view === 0
        ? smooth(atTurn / (.86 + .13 * cnfEntry)) * (1 - smooth((atTurn - 1.1) / 1.75)) * (1 - reveal) : 0
      const earlyAngle = noFins ? .36 + .35 * cnfEntry : d.code === 'CWTB' ? .51 : profile ? mix(-.96, -.15, u) : -.12
      const base = d.sta && !d.drift ? exchangeBearing(d, aspect) :
        mix(mix(profileView, earlyAngle, earlyView), pool ? this.poolBearing(water) : PI / 2 - .24, approachView)
        // Training keeps its course until the lens is out of the water. A turn
        // on the way up would leave out the other divers down there.
        - (pool || official(d) ? this.beside(water) * water.approach : 0)
      if (pool) deckAngle = PI / 2 - base
      const passage = !chase && !d.sled ? archView(d.site.id, depth, d.target, up ? atTurn : 0) : 0
      // Look past the near arm to the open sand, then follow the swimmer up.
      const sandView = shelf * (noFins ? .49 : d.code === 'FIM' ? .19 : 0)
      // The monofin needs the same three-quarter view in training
      // as in the replay. Open the angle through the pivot, then ease
      // back to leave room for the arriving safety swimmer and scooter.
      const mono = d.code === 'CWT' && this.state.view === 0
      const ease = mono && up ? smooth((atTurn - .35) / 2.8) * smooth((depth - .9) / 5) : 0
      const teamView = ease ? smooth((.8 - aspect) / .31) * smooth((30 - depth) / 7) : 0
      const swingOut = ease ? mix(.23, .63 - .35 * teamView, smooth((d.best - 18) / 8)) : 0
      const orbit = this.yaw - ease * swingOut * smooth((d.best - 8) / 5) * (1 - passage)
      // Hold both sides of the Dahab arch as the camera starts to turn
      // towards the plate, then hand control back to the tag view.
      const exit = mono && passage ? smooth((depth - 57) / 9) * (1 - passage) : 0
      const windowAngle = mono ? .015 + .09 * autoArc - .22 * exit : -.05 + autoArc
      const bearing = mix(base, PI / 2 - dahabAxis + windowAngle, passage) - orbit - sandView
      // Looking down the cable can superimpose the hood on the plate.
      // Meet the hand at its level, then track the upward extension.
      const plateView = profile * approach * (1 - u)
      const overFins = d.code === 'CWTB' && up && d.tag && !chase ? .24 * turn * reveal : 0
      // Rise above the swimmer on approach to the arch roof. Pivot
      // around the athlete so the opening comes into view below the
      // hood without cropping the blade or moving a first-person gaze.
      const roof = passage * (1 - smooth((depth - 51) / 9))
      let elev = chase
        ? pool
          ? behind ? mix(.14 * Math.min(1, aspect), .14, smooth((d.d - 5) / 3)) : .14
          : mix(mix(0.81, -0.81, u), -0.08, approachView)
        : this.pitch + (pool ? -0.102 : -0.15 - 0.082 * (1 - slipped)) +
          ([31,70].includes(d.site.id) ? 0.75 : 0.28) * approach + 0.52*island + (.27 + .32*profile) * shelf -
          .52 * plateView - .11 * showTag * reveal - .12 * sideSled + .35 * roof + overFins + (acrossLine ? -.09 : .19 + .21 * cnfEntry) * earlyView
      // Offset the moving chase angle without flipping over the vertical.
      if (chase) elev = clamp(elev + this.pitch, -1.36, 1.36)
      target.y += pool ? -0.2 : -0.23 + 0.22 * smooth(d.d / 2.5) * (1 - 2 * u)
      if (behind && portrait) target.z -= .42 * (1 - smooth((d.d - 4.7) / 2.2))
      // The scooter bow rides above both sets of fingertips on ascent.
      // Open the view before the first rendezvous, easing out as it peels away.
      const formation = this.deepSafety && up && this.state.view === 0
        ? smooth((d.best - 8) / 18) * smooth((atTurn - 1.35) / 2) *
          smooth((41 - depth) / 7) * smooth((depth - 2) / 3) : 0
      const narrowTeam = smooth((1 - aspect) / .35)
      // Hold the portrait shot on both divers as the athlete reaches.
      const frameReach = escort * narrowTeam * buoyReach(pose)
      if (frameReach) target.addScaledVector(buoyOffset, -frameReach)
      target.y += .34 * (1 - narrowTeam) * formation
      // Move the blade below the reserve meter on narrow phones.
      if (portrait && !chase) target.y += .31 * reveal * (1 - u)
      target.z -= pool ? 0 : 0.11
      if (entryView && portrait && !chase) {
        const space = .31 * entryView * (1 - smooth((d.d - 5) / 4))
        target.x -= space * sin(bearing)
        target.z += space * cos(bearing)
      }
      const rendezvous = mono && escort ? smooth((meeting + 3.4) / 3.2) * smooth((5.6 - meeting) / 3) : 0
      // On a short swim the escort is still near the buoy. Keep the
      // athlete centred until the escort starts down towards them.
      const arrival = mono && escort && d.best <= meetAt + 5
        ? .19 + .81 * smooth((atTurn / escortApproach(d) - .38) / .31) : 1
      if (portrait && mono && passage) {
        const shift = .27 * passage * narrowTeam
        target.x -= shift * sin(bearing)
        target.z += shift * cos(bearing)
      }
      if (portrait && (escort || formation)) {
        // First leave room on the scooter side, then recenter across
        // both sets of fins. Never chase the motion of individual kicks.
        const swing = smooth((depth - 20) / 2.5) * smooth((29 - depth) / 4)
        const side = d.finnedDepth ? mix(mono ? -.42 : -.18, .031 - .65 * sin(orbit) + (mono ? .62 : .12) * swing, escort)
          : noFins ? -.14 + .33 * swing : -.28 + .12 * swing
        const shift = this.deepSafety ? side * formation * narrowTeam :
          (d.code === 'FIM' ? .5 : noFins ? .97 : mono ? .85 + .47 * rendezvous : .826) *
          arrival * escort * (1 - approachView) * smooth((.95 - aspect) / .27) * cos(orbit)
        target.x -= shift * sin(bearing)
        target.z += shift * cos(bearing)
      }
      // The diver's centre of mass stays close to the rope while the
      // long bifins sweep out beyond the hips. Lead the arc slightly
      // on narrow screens so neither blade runs out of frame.
      const sweep = portrait && acrossLine && !pool && !chase && up
        ? turn * (1 + .28 * cos(PI * u)) * smooth((.83 - aspect) / .22) : 0
      target.z += (reverse ? 1 : -1) * (d.e.style === 'bi' ? .39 : .14) * sweep
      if (portrait && mono) target.z -= .15 * finsWide(d) * smooth((.83 - aspect) / .22)
      if ([31,70].includes(d.site.id)) target.y -= 0.3 * approach + .35 * shelf
      // Widen the shot as the rig loads so the clip stays above the
      // hand in frame and the fin clears the replay controls.
      const slip = !pool && up && d.tag && !chase ? smooth((d.d - d.target) / 1.9) : 0
      target.y += .34 * slip
      const teamRoom = mix(d.finnedDepth ? .105 : .14, noFins ? .76 : mono ? .54 : .51, narrowTeam)
      // Make space for the outside fin during the pivot. Ease the
      // camera back to the swimmer once the escort is alongside.
      const passing = this.deepSafety ? smooth((depth - 19.8) / 2.1) * smooth((28 - depth) / 2.7) : 1
      const escortRoom = (.15 * passing + .26 * rendezvous) * arrival * escort * narrowTeam * smooth((depth - 2.3) / 3)
      // A full-width speed graph can obscure the pulling hand. Widen
      // the side view and lower the aim as the available space shrinks.
      // Leave the eye camera, fin close-up and photograph untouched.
      const inset = this.reviewInset && !this.framing && !chase && !this.followFin
        ? this.reviewInset * (1 - shot) : 0
      const distance =
        (pool ? 3.77 : 3.48 + (noFins ? 1.02 : 1.52) * slipped - .37 * immersion - 0.31 * approach + 1.82 * slip) *
        this.distance * (1 + .076 * sweep + escortRoom + teamRoom * formation + 0.04 * shelf) * (1 + (pool ? 0 : .39 * inset)) *
        (this.formStudy && !chase && !pool && !portrait ? (this.h <= 540 ? 1.13 : 1.05) : 1) *
        (portrait ? Math.max(1, pool ? 1.03 / aspect : mix(1.03, 0.61, slipped) / aspect) : 1)
      // Leave room for the technique comparison panel below the feet.
      if (this.formStudy && !chase && !pool) target.y -= distance * (portrait ? .067 : this.h <= 540 ? .066 : .037)
      if (inset) target.y -= distance * Math.min(.112, (pool ? .19 : .29) * inset)
      // Keep a manual orbit or pinch already in progress at the turn.
      // Once underway, gestures act on the new shot without a jump.
      let widen = 1
      if (this.instruments && portrait && this.w <= 600 && this.state.view === 0 && !this.framing &&
          !this.followFin && !d.drift && !surface && (d.finnedDepth || noFins || d.code === 'FIM') &&
          (up || this.h < 640 && reveal && d.d > 0)) {
        this.autoAscent ??= !this.yaw && !this.pitch && this.distance === 1
        if (this.autoAscent) {
          const fit = ascentView(d, this.w, this.h, distance / this.distance, u, reveal, shot)
          // The escort shot already puts the swimmer to the right.
          const side = fit.side * (1 - .65 * escort * (1 - approachView))
          target.y += fit.lift
          target.x -= side * sin(bearing)
          target.z += side * cos(bearing)
          elev -= fit.tilt
          widen = fit.widen
        }
      } else this.autoAscent = undefined
      // A steep chase angle can leave all of Angelita's opaque cloud
      // between the lens and the swimmer. Cross it a metre behind them
      // in depth, above on descent and below on ascent. Ease the height
      // over a longer path at wider zooms so the lens keeps moving.
      let chaseScale = 1
      if (cloud && chase) {
        const span = Math.max(6, 1.35 * distance)
        const outside = Math.max(cloud - 2 - depth, depth - cloud - 4, 0)
        const alongside = smooth(1 - outside / span)
        if (alongside) {
          chaseScale = mix(1, .58, alongside)
          const rise = mix(distance * sin(elev), root.position.y - target.y + mix(1, -1, u), alongside)
          elev = Math.asin(clamp(rise / (distance * chaseScale), -1, 1))
        }
      }
      let camAt = V(distance * cos(bearing) * cos(elev), distance * sin(elev), distance * sin(bearing) * cos(elev)).add(
        target,
      )
      // A phone cannot hold two night divers beside the athlete. On the way up
      // look past the athlete to them, from as far as all three need.
      if (portrait && up && !chase && !surface && this.teams instanceof NightTeams) {
        const way = V(), k = this.teams.meeting(t, atTurn, way) * (1 - approachView) * smooth(1 - 1.4 * Math.abs(this.yaw))
        if (k > 0) {
          const { x, y, z } = root.position, room = [1, -1].map(end => new T.Vector4(x, y + end, z, .2))
          const from = holdAll([...room, ...this.teams.ends], way, [-.96, .72, -.58, .39], Math.tan(26 * PI / 180), aspect, V())
          target.lerp(way.multiplyScalar(from.distanceTo(root.position)).add(from), k)
          camAt.lerp(from, k)
        }
      }
      camAt.y = Math.min(camAt.y, -0.23)
      if (pool) {
        camAt.y = Math.max(-2.32, camAt.y)
        camAt.z = clamp(camAt.z, -24.7, 24.7)
      }
      if (hasCliff(d.site)) {
        if (['platform','lilies','skylight'].includes(d.site.feature))
          camAt.y = Math.max(camAt.y, -d.site.max + .16)
        // Keep the camera in front of ledges at every zoom, including in
        // portrait. Ease into the rail and compensate with a wider lens.
        const lip = d.site.id === 21 ? 2.47 : 3.26
        const cliff = cloud || d.site.id === 1 ? Infinity : (lip - target.z) / Math.max(0.001, camAt.z - target.z)
        // The shoulder on the far side of these lines projects into
        // open water. Only shorten the boom when orbiting toward it.
        const spur = d.site.id === 28 || d.site.id === 29 || d.site.id === 43 || d.site.id === 46
        const wall = spur ? Math.min(cliff, (5.12 + target.x) / Math.max(.001, target.x - camAt.x)) : cliff
        const behind = cloud ? smooth((-camAt.x+0.49)/2.82) * smooth((-camAt.y-cloud+7.5)/3.2) : 0
        // Full circular rim at Dean's and the calcite ledge in Belize.
        // Dolly in before the camera enters either bank, widening the lens
        // to preserve framing at the user's requested zoom.
        const feature=d.site.feature
        const radius=cloud?bankRadius(2)-3.5:d.site.id===1?6.6:d.site.id===0?5.65:feature==='belize'?6.7
          :d.site.water==='cenote' && feature?(['bells','kinha'].includes(feature)?3.7:4.46):Infinity
        const rail = radius / distance
        const bank = Math.min(rail, mix(1, Math.min(1, 2.43 / distance), behind), chaseScale)
        const scale = Math.min(bank, Math.min(1, wall) - 0.045 * Math.max(0, 1 - Math.abs(wall - 1)/0.18)**2)
        if (scale < 1) {
          camAt.lerp(target,1-scale)
          cam.fov = 360 / PI * Math.atan(Math.tan(26*PI/180)/scale)
          cam.updateProjectionMatrix()
        }
      }
      if (this.chamber) {
        camAt.y = Math.max(camAt.y, -d.site.max + 0.16)
        const r = mix(
          d.site.design?.style === 'thermal' ? 4.32 : 5.4,
          this.chamber.radius - 0.34,
          smooth((Math.max(depth, -camAt.y) - this.chamber.upper + 5.5) / 4),
        )
        const scale = Math.min(1, r / Math.max(0.01, Math.hypot(camAt.x, camAt.z)))
        camAt.x *= scale
        camAt.z *= scale
        cam.fov = (2 * Math.atan(Math.tan((26 * PI) / 180) / scale) * 180) / PI
        cam.updateProjectionMatrix()
      }
      if (this.shoreFloor) camAt.y = Math.max(camAt.y, 0.57 - this.shoreFloor(camAt.x, camAt.z))
      // Keep the existing boom clear of the walls. Widen the lens
      // before the waterline camera takes over for the finish.
      if (widen > 1) {
        cam.fov = 360 / PI * Math.atan(Math.tan(cam.fov * PI / 360) * widen)
        cam.updateProjectionMatrix()
      }
      this.clearReef?.(camAt, target)
      if (d.sta && !d.drift) {
        const { aim, x, y, z } = holdView(d, root.position.z, PI / 2 - deckAngle, this.state.view === 1, aspect, this)
        camAt.set(x, y, z)
        target.set(aim.x, aim.y, aim.z)
      }
      cam.position.copy(camAt)
      cam.lookAt(target)
      if (water.jumping) blockCamera(this, target)
      else if (shot > 0 && !this.followFin) this.surfaceCamera(water, t, target, rest, deckAngle, prone, frameReach)
      if (water.pad && d.d > 25 && !this.followFin) this.padCamera(water, target)
      // Make room for the animals last. The way to and from the surface
      // would otherwise lead the lens back to them.
      const boom = cam.position.distanceTo(target)
      if (giveWay(cam.position, target)) {
        // Hold the size of the athlete while the boom changes length.
        cam.fov = 360 / PI * Math.atan(Math.tan(cam.fov * PI / 360) * boom / cam.position.distanceTo(target))
        cam.updateProjectionMatrix()
        cam.lookAt(target)
      }
    }
    if (d.drift) driftCamera(this, prone)
    if (this.drone) runPod(this.drone, path, cam, airing)
    const framing = this.framing
    const zoom = framing?.zoom ?? 1
    if (cam.zoom !== zoom) {
      cam.zoom = zoom
      cam.updateProjectionMatrix()
    }
    if (framing?.free) {
      // A lens that looks along the horizon keeps it level as it turns.
      const right = V(1, 0, 0).applyQuaternion(cam.quaternion), ahead = cam.getWorldDirection(V())
      const level = (1 - smooth(abs(right.y) / .3)) * (1 - smooth((abs(ahead.y) - .5) / .35))
      const axis = V(0, 1, 0).applyQuaternion(cam.quaternion)
      axis.lerp(V(0, axis.y < 0 ? -1 : 1, 0), level).normalize()
      cam.rotateOnWorldAxis(axis, framing.yaw)
      cam.rotateX(framing.pitch)
    }
    // A lanyard without its diver would hang from nothing.
    if (body.unseen(first ? cam : undefined) && this.cord) this.cord.visible = false
    this.updatePool?.()
    // The underside of the waves should rise with the diver at the
    // float, including when the lens is still entirely underwater.
    const crest = !pool && up && shot > 0 ? smooth(shot / .65) *
      pacificSwell(d.site, root.position.x, root.position.z, t) : 0
    // The head torch takes over from the fill light of the entry.
    // At night in a cave the diver has no lamp but their own.
    if (roofed(d.site) && this.sea.u.ownEyes) this.sea.u.ownEyes.value = first ? smooth((this.sea.u.dusk.value - .55) / .45) : 0
    if (this.strata) {
      this.sea.u.ownEyes.value = first ? smooth((-cam.position.y - 2) / 4) : 0
      this.sea.u.lampLead.value = 1 - Math.min(1, 4.4 / Math.max(1, cam.position.distanceTo(root.position)))
    }
    // Somebody who lies face down has looked at the water for a while.
    this.sea.adapted = prone
    this.sea.update(t, depth, cam, crest, waterTime)
    this.updateTorch?.(this.plate, openingFrame, first ? cam : undefined)
    if (this.sea.u.nearField) {
      // Discount the extra oblique path from the raised orbit to the bed.
      const offset = Math.max(0, cam.position.distanceTo(root.position) - 1.7 + 1.65 * shelf)
      this.sea.u.nearField.value = first ? 0 : Math.min(5.8,offset) * smooth((10 - (this.waterDay?.visibility ?? d.site.vis)) / 5)
    }
    if (priming) this.animalPass?.(waterTime, depth)
    this.ledgeLife?.(shoalTime, root.position)
    this.residents?.(t, root.position)
    // From the air nothing of it shows through the surface.
    if (this.alive) this.alive.visible = openingFrame || cam.position.y < -.05
    if (d.drift) this.arch?.userData.approach?.(this.time)
    if (this.reefFlat) this.reefFlat.top.visible = !!d.drift
    if (this.reefFlat || this.arch) this.sea.u.reefTop.value = d.drift ? d.drift.away : 0
    this.teams?.update(t)
    this.shadows?.[3].copy(root.position)
    // Start the particle pass as the head tips, before the lens reaches
    // the water. The entry film follows as the hood goes under.
    this.particles.visible = this.state.motion && (cam.position.y < 0 || (!pool && d.phase === 'down' && d.t > .08))
    if (this.eyeShare) this.eyeShare.value = first && !d.drift && this.particles.visible ? (this.low ? .52 : .26) : 0
    if (body.mist) body.mist.value = mist(d)
    body.suit.uniforms.runoff.value = this.low || first ? -1 : breach(d)?.age ?? -1
    // Whoever escorts the diver on the last metres comes up at the same moment.
    if (this.safety?.suit) this.safety.suit.uniforms.runoff.value = d.pool ? -1 : body.suit.uniforms.runoff.value
    // The people around breathed at the same buoy, each behind their own lens.
    for (const [i, guard] of [this.safety, this.deepSafety?.diver, ...this.officials?.team || []].entries())
      if (guard?.mist) guard.mist.value = mist(d, guard.kit, i + 1)
    this.bubbles(d)
    // The drops on the glass are only for the diver's own eyes. Whoever changes over
    // to them during a dive gets their shader then, long before the surface.
    if (openingFrame) this.openedAs = this.state.view
    else if (this.paneDrops && !this.paneUp && !d.drift && first && (this.openedAs ?? 2) !== 2) this.paneUp = new WarmUp(this, [this.paneDrops as never], [null])
    this.paneUp?.step(1)
    this.spray(d, depart, surface, pose.remove)
    const splitView = this.horizon.expose(this)
    // No lens fogs in less than six seconds. The first picture does not wait
    // for that shader. The driver gets it while the diver breathes at the buoy.
    if (!this.eyeMist && !this.low && !openingFrame && (d.lens?.waited ?? 0) > 2) {
      this.eyeMist = new EyeMist(this.scene, this.horizon.scene, this.sea.u)
      this.fogUp = new WarmUp(this, [this.eyeMist.wet, this.eyeMist.dry])
    }
    this.fogUp?.step(1)
    if (!this.fogUp?.left) this.eyeMist?.update(this, dt, splitView)
    if (this.coastline) this.coastline.visible = splitView
    if (this.bank) this.bank.visible = splitView || !!(first && d.drift && d.drift.bankDistance < 8)
    this.frameScenery?.(cam, this.horizon.reflect, this.horizon.dry)
    const team = [this.safety, this.deepSafety?.diver, ...this.officials?.team || []].filter(guard => guard?.root.visible)
    if ((!splitView || ownEyes || pool) && this.escortView && team.length) {
      cam.updateMatrixWorld()
      this.escortView.setFromProjectionMatrix(this.escortMatrix.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
      for (const guard of team) {
        const at = this.escortBounds.center.copy(guard.root.position)
        guard.root.visible = this.escortView.intersectsSphere(this.escortBounds)
        if (guard.root.visible || !splitView) continue
        // Across the waterline a reflection can show what the lens misses.
        at.y *= -1
        guard.root.visible = this.escortView.intersectsSphere(this.escortBounds)
      }
    }
    // Far enough away, a body needs only part of its triangles.
    const { height = this.h } = this.renderer.domElement ?? {}
    const fine = (rig: Athlete) => sharpness(rig, cam, height) > enough
    for (const guard of this.officials?.team ?? []) thin(guard, this.low || !fine(guard))
    if (pool && this.low) thin(body, !ownEyes && !fine(body))
    // Update deep scenery even on split frames. Otherwise Angelita's
    // submerged island can pop into the view from a dry camera.
    const layered = this.strata?.active(-cam.position.y)
    // Only an opening above the water starts a dive. It draws everything once.
    if (openingFrame && cam.position.y > 0) this.warmUp = new WarmUp(this)
    if (this.warmUp && !this.rehearsing) {
      // The game shows its loading screen until prepare() is through.
      if (openingFrame && this.opening) return
      this.warmUp.finish()
      this.warmUp = null
    }
    if (splitView) this.horizon.render(this)
    else if (layered) this.strata.render(this)
    else if (this.horizon.resolve && this.horizon.useResolve(this)) this.horizon.submerged(this)
    else this.renderer.render(this.scene, cam)
    if (this.opening) {
      const {loaded, offshore, forest} = this.horizon.texture
      if (!splitView || this.time > 1.6 ||
        (loaded.value && offshore.value && (!forestSites.includes(this.dive.site.id) || forest.value))) {
        this.host.classList.remove('awaitScenery')
        this.opening = false
      }
    }
    if (!this.capturing && this.budget.sample(performance.now())) this.resize()
  }
  // Re-render at print resolution only for the exposure. The copy is taken
  // immediately, even on browsers that release WebGL's back buffer at paint.
  photograph(ready) {
    const r = this.renderer
    const density = r.getPixelRatio()
    const target = Math.min(2880 / Math.max(this.w, this.h), Math.sqrt(4700000 / (this.w * this.h)))
    this.capturing = true
    try {
      r.setPixelRatio(Math.max(density, target))
      this.render(0)
      signedCopy(r.domElement).toBlob(ready, 'image/png')
    } finally {
      try {
        r.setPixelRatio(density)
        this.render(0)
      } finally {
        this.capturing = false
        this.budget.clock.reset()
      }
    }
  }
  /** The faces of the athlete and of their safety divers, now that everything they
   * can look at is in its place. */
  liven(d: Dive, t: number, pose: ReturnType<typeof strokePose>, first: boolean) {
    const { player, safety, deepSafety } = this, mask = player.head.localToWorld(V(0, .096, .155))
    const crew = [safety, deepSafety?.diver].filter(rig => rig?.suit && rig.head && rig.root.visible)
    let before: ReturnType<typeof glimpse> | undefined
    // The first moment in the air starts from what they saw on the way up.
    const since = d.surfaceTime + (d.presentation || 0), landing = !!pose.finish && since < blinkDuration
    if (!first && (!pose.finish || landing)) {
      const sights: Sight[] = [{ at: player.head.localToWorld(V(.12, -.25, 2)), weight: .8 }]
      const add = (at: T.Vector3, weight: number) => { sights.push({ at, weight }) }
      const waiting = d.phase === 'ready' || d.phase === 'count', way = pose.up ? -1 : 1
      if (!d.pool && !d.drift) {
        const rope = (depth: number) => this.diveLine.sample(depth, V()).add(this.lineGroup.position)
        const near = clamp(1 - (d.target - d.d) / 6), sinceTurn = pose.up ? turnAge(d) : 0
        // Over the last metre the line has led them home. The eyes leave it for the people.
        const led = pose.up ? .1 + .9 * smooth((d.d - 1.1) / 1.6) : 1
        add(rope(Math.max(.2, d.d + way * 1.1)), 2.2 * led)
        add(rope(clamp(d.d + way * 3.4, .2, d.target)), (1.2 + 3 * near * Number(!pose.up)) * led)
        // The hand on its way to the tag, and the tag as it comes away.
        const hand = pose.up ? smooth(sinceTurn / .1) * (1 - smooth((sinceTurn - .9) / .4)) : smooth((pose.reach - .25) / .3)
        if (hand) add(player.root.localToWorld(player.arms[0].fingers[1][2].to.clone()), 30 * hand)
      }
      for (const { root, head } of crew) {
        const far = root.position.distanceTo(mask)
        if (far < 9) add(head.localToWorld(V(0, .09, .1)), waiting ? 1.2 : 5 * (1 - far / 9))
      }
      sights.push(...this.creatures?.(mask) ?? [])
      if (landing) before = glimpse(player, d, sights, since)
      else liveFace(player, d, t, waiting || !!d.drift, sights)
    }
    if (!first && pose.finish) {
      const lead = this.answering?.head ? this.answering : undefined, others: Sight[] = [{ at: player.head.localToWorld(V(-.1, -.12, 2)), weight: .9 }]
      // The safety diver, if it is a judge who gets the sign.
      if (since > 1.6) for (const rig of crew) if (rig !== lead && rig.root.position.distanceTo(mask) < 5) others.push({ at: rig.head.localToWorld(V(0, .09, .1)), weight: 1.6 })
      recoveringFace(player, pose.finish, since, lead, others, before)
    }
    if (!(this.officials && d.pool)) crew.forEach((rig, i) => {
      if (rig === safety && !d.drift && pose.up && (first || !official(d) && d.d < outside.from)) return
      watchful(rig, t, 3 + 2 * i, mask, [{ at: rig.head.localToWorld(V(.3, -.3, 2)), weight: .9 }])
    })
  }
  /** The person the sign goes to: a judge in competition, or else the safety
   * diver. In a pool they are both among the officials. */
  get answering(): Athlete | undefined {
    return this.officials?.lead ?? (this.dive.pool ? undefined : this.safety)
  }
  /** How far the finish camera moves round, to look past the shoulder of the
   * person who is answered and never through them. In a pool a wide screen
   * sees the two of them from the same bearing as a phone held upright. */
  beside(water) {
    const { dive: d } = this
    const wide = this.w > this.h
    if (d.drift || d.sta || d.pool && !wide || !this.answering) return 0
    const { position } = this.player.root
    if (d.pool) return this.rescue || restsAhead(d) ? .42 * Math.sign(position.z || 1) : laneBearing(this, water) - pairBearing(d, position)
    return official(d) ? wide ? .82 : .74 : outside.orbit
  }
  /** Room beside the athlete on a phone in a pool, for the one who gets the
   * sign. In a rescue the helper is right at their shoulder instead. */
  pairRoom(water) {
    if (this.w > this.h || !this.officials?.lead) return 0
    return gather(this.rescue?.view ?? this.dive, water) * (1 - (this.rescue?.near ?? 0))
  }
  poolBearing(water) {
    const lane = laneBearing(this, water), room = this.pairRoom(water)
    return room ? mix(lane, pairBearing(this.rescue?.view ?? this.dive, this.player.root.position), room ** 2) : lane
  }
  // Rise inside the lane. A broadside lens otherwise comes through
  // the red divider just as the swimmer takes a breath. Start the
  // arc several metres out and stay inside until the feet leave.
  private padCamera(water, aim) {
    const { camera: cam, dive: d } = this
    const leaving = d.laps ? 1 - smooth((water.depart - .56) / 1.2) : 0
    const arrival = smooth((8.5 - water.pad.gap) / 6.5)
    const amount = Math.max(leaving, arrival) * (1 - smooth(Math.abs(this.yaw) / .65))
    if (!amount) return
    const eye = cam.position
    const side = Math.sign(aim.z)
    const dx = eye.x - aim.x, dz = eye.z - aim.z
    const distance = Math.hypot(dx, dz)
    const inside = clamp(eye.x, -.93, .93) - aim.x
    if (Math.abs(inside) >= Math.abs(dx)) return
    // The higher chase view needs a little more room below the floats.
    if (this.state.view === 1) eye.y -= .16 * 4 * water.shot * (1 - water.shot) * amount
    const start = Math.atan2(dx, -side * dz)
    const angle = mix(start, Math.asin(inside / distance), amount)
    eye.x = aim.x + distance * Math.sin(angle)
    eye.z = aim.z - side * distance * Math.cos(angle)
    cam.lookAt(aim)
  }
  surfaceCamera(water, t, target, rest, deckAngle, prone, frameReach = 0) {
    const { air, approach, shot } = water
    const { camera: cam, dive: d } = this
    const root = this.player.root.position
    const anchor = frameReach ? root.clone().addScaledVector(buoyOffset, -frameReach) : root
    // An interrupted start can have both the entry and the return in
    // frame. Interpolate the lens, aim and distance together.
    const finish = d.pool
      ? (d.sprint && d.laps ? Math.max(approach, shot) : approach)
      : (d.up || d.braking ? smooth(turnAge(d) / .64) : Number(d.phase === 'protocol' || d.finished))
    const wide = this.w > this.h
    const bob = (this.state.motion ? 0.012 * Math.sin(t * 0.94) : 0) +
      0.42*pacificSwell(d.site,anchor.x,anchor.z,t)
    const arrival =
      this.arrivalTime != null && !this.state.view ? (1 - finish) * (1 - smooth(this.arrivalTime / 3.56)) : 0
    const follow = mix(air ** 3.35, air ** 1.45, finish)
    // Leave room for the fingers to land on the buoy, then drift back
    // toward the face and the opposite hand for the recovery signals.
    const landing = wide || d.pool ? 0 :
      finish * (1 - smooth((d.surfaceTime + (d.presentation || 0) - .18) / 1.37))
    const center = V(
      anchor.x - (d.pool ? 0 : mix(wide ? .505 : .244, wide ? .14 : .056, finish) + .2 * landing) * follow,
      mix(anchor.y, 0.134 + bob + 0.173 * arrival - 0.106*rest - .18*prone, follow),
      anchor.z - 0.34*rest + .32*prone,
    )
    // Split a narrow portrait between the face and the supporting hand.
    // Follow the opposite gutter on alternate lengths, never a mid-lane stop.
    if (d.pool && !wide) {
      const edge = smooth((abs(anchor.z) - 23.2) / 1.3) * follow * (1 - (d.drift?.away || 0))
      center.x += .125 * edge
      center.z += .122 * Math.sign(anchor.z) * edge
    }
    // Whoever the sign goes to belongs in the picture with the athlete.
    const upright = d.pool && !wide && !d.sta
    const answered = !d.drift && this.answering && (!d.sta || !wide || !official(d)) ?
      finish * follow * (upright ? this.pairRoom(water) : 1) : 0
    const pair = d.sta && !d.drift ? follow : answered
    if (answered) {
      const { x, z } = upright ? laneEscort(d, anchor, 1) : this.answering.root.position
      const share = (d.pool && wide ? .52 : upright ? .55 : !d.pool && !official(d) ? .53 : .40) * answered
      center.x = mix(center.x, x, share)
      center.z = mix(center.z, z, share)
    } else center.x += (wide ? official(d) ? .80 : .40 : .18) * pair
    // Ease out to include the fin pockets on the near side of the buoy.
    // Retain manual orbit and zoom, then settle back for the final breath.
    const kit = !d.drift && !this.state.view ? smooth(this.kitView || 0) * follow : 0
    // The pier at La Jolla Shores puts the lens broadside to the swimmer.
    // Pull farther back there instead of turning away from the shoreline.
    const shore = d.site.id === 31
    const casino = d.site.id === 39
    // At water level the roof and lantern fit above the swimmer even
    // on a wide screen. Keep the normal lift for the recovery shot.
    const harborView = casino ? follow * (1-rest) * (1-prone) * (1-finish) * (1-arrival) : 0
    // Leave the top of the cupola clear of the heart/breath strip in
    // portrait, including the larger near-shore view at the 5 m line.
    if (harborView) {
      const near = clamp((10 - d.target) / 5)
      center.y += (wide ? .105 : .177 + near*.04) * harborView
    }
    const sideOn = shore ? 1 - rest : 0
    center.x -= kit * (wide ? .18 : .2 + .13 * rest + .09 * sideOn)
    center.z += kit * (rest * (wide ? .1 : .3) + sideOn * (wide ? .34 : .49))
    const pullback = wide ? .31 + Math.max(0, 1.48 / cam.aspect - 1) : .42 + .44 * rest + .36 * sideOn
    const chase = this.state.view === 1
    // Keep a larger portrait while waiting. Pull back with the first
    // forward reach so the hands and blade still fit through the entry.
    const portraitWidth = d.pool ? .88 :
      mix(d.site.id === 1 ? .82 : .72, .88, Math.max(kit, prone, rest, smooth(water.depart / .24) * (1 - finish)))
    const dist =
      mix(chase ? 2.72 : 2.07 + .98 * arrival, wide ? 1.78 : 2.05, finish) *
      (wide ? 1 : Math.max(1.2, portraitWidth / cam.aspect)) *
      (d.drift ? 1 : clamp(this.distance, 0.75, 1.86)) * (1 + kit * pullback) * (1 + (answered ? (wide ? (d.pool ? .62 : .45) : d.sta ? official(d) ? .95 : .6 : upright ? .7 : .5) : wide ? .84 : .34) * pair)
    // Keep the curved seawall and the tower in the same portrait shot.
    const dahab = d.site.id === 1
    const coastAngle = dahab ? .08 : shore ? shoresAngle(d.target, wide, cam.aspect) :
      casino ? (wide ? .127 : .018) : d.site.id === 70 && !wide ? 0.026 : 0.236
    const orbit =
      (d.pool ? deckAngle : mix(chase ? -.68 : coastAngle, dahab ? .14 : .19, finish)) +
      (d.drift ? 0 : this.yaw) + 0.74*rest + .8*prone -
      (dahab ? .12 : .346) * arrival - kit * (shore ? 0 : wide ? .13 : .4) * (1 - rest) +
      (d.pool ? 0 : finish * this.beside(water))
    // Start at water level. Rise with the recovering swimmer so the
    // lane number and the rail clear the fingers before the OK signal.
    const judgeView = d.pool && !d.sprint && !d.sta ?
      smooth((d.surfaceTime + (d.presentation || 0) - .16) / 1.9) * finish * follow : 0
    const above = V(
      center.x + sin(orbit) * dist,
      clamp(mix(chase ? .78 : .355, .355, finish) + 0.52*rest + .78*prone + 0.196 * arrival + .24 * kit + bob * 2 + (d.drift ? 0 : this.pitch * 0.61), 0.12, 1.27),
      center.z + cos(orbit) * dist,
    )
    if (harborView) above.y = Math.max(.12, above.y - (wide ? .156 : .17) * harborView)
    if (judgeView) {
      above.y += judgeView * (wide ? .427 : .666)
      above.lerp(center, judgeView * (wide ? .047 : .088))
      center.y += .025 * judgeView
    }
    if (!d.pool && (!d.drift || d.drift.away < 1) && follow > .55) {
      const mouth = this.player.root.localToWorld(this.player.suit.bones.Head.point(V(0, .648, .11)))
      const initial = above.y
      const [radius, section] = tubeRadii(d.gear)
      const tubeTop = this.buoy.position.y + (compactFloat(d.gear) ? .193 : .253)
      clearSurface(above, mouth, this.lineGroup.position.x, this.lineGroup.position.z, tubeTop, radius + section)
      for (const diver of [this.safety, this.deepSafety?.diver]) {
        if (!diver?.root.visible) continue
        const guard = diver.root.position
        clearSurface(above, mouth, guard.x + .08, guard.z + .05, guard.y + .984, .22)
      }
      const clear = smooth((follow - .55) / .45) * (1 - smooth((water.depart - .035) / .28) * (1 - finish))
      above.y = mix(initial, above.y, clear)
    }
    const aim = target.lerp(center, shot)
    const arc = 4 * shot * (1 - shot)
    cam.position.lerp(above, shot)
    if (d.pool) cam.position.z = clamp(cam.position.z, -24.83, 24.83)
    if (finish && d.pool && !d.sta) {
      // Stay with the face as the swimmer pivots upright. Surfacing the
      // lens too soon leaves only a patch of water in the frame.
      const dip = .43 * finish * smooth((air - .14) / .25) * (1 - smooth((air - .78) / .22))
      cam.position.y -= dip
      aim.y -= .7 * dip
    }
    if (finish && !d.pool && shot < 1) {
      // Lift the lens with the hood. Following only the centre of mass
      // leaves the camera below the surface after the face has emerged.
      const crown = hoodHeight(this.player, d.site, t)
      const crossing = this.horizon.lensLevel(d.site, anchor, cam.position, t) + 1.12 * (crown - .057)
      const track = smooth(shot / .69) * (1 - smooth((shot - .83) / .17))
      cam.position.y = mix(cam.position.y, crossing, track * finish)
    }
    // Follow the hands below the surface just ahead of the hips. Looking
    // almost horizontally through the interface briefly hides the whole body.
    const entry = d.pool || d.sled ? 0 : 1 - finish
    const monoEntry = entry && d.e.style === 'mono' && this.state.view === 0
    if (entry) {
      const fold = smooth((d.t - 0.21) / 0.52) * (1 - smooth((d.t - 0.91) / 0.74)) * entry
      // Step back from the swimmer at every angle of the orbit.
      const c = cos(this.yaw), s = sin(this.yaw)
      cam.position.x += (0.83 * c + 0.52 * s) * fold
      cam.position.z += (0.52 * c - 0.83 * s) * fold
      cam.position.y -= (monoEntry ? .33 : .23) * fold
      aim.y -= 0.245 * fold
    }
    cam.up.set(0, 1, 0)
    // Widen through the pike to keep the tucked head and folded legs
    // within the frame, then ease into the tighter surface portrait.
    cam.fov = mix(cam.fov, wide ? 36 : 39 + 5 * landing, shot) + 10 * arc
    // Make space for the fingertips before the pike. The hands extend
    // furthest at 0.42 s, well before the blade breaks the water.
    if (!wide && entry) {
      const reach = smooth(d.t / .49) * (1 - smooth((d.t - .5) / .79)) * entry
      const pull = d.site.id === 31 ? .33 : .20
      cam.position.x += (cam.position.x - aim.x) * pull * reach
      cam.position.z += (cam.position.z - aim.z) * pull * reach
      cam.fov += 6 * reach
      // Leave space above the portrait replay controls as the hands
      // follow the head down. Keep both the lens and the horizon steady.
      if (chase) {
        const extend = smooth((d.t - .94) / .48) * (1 - smooth((d.t - 1.76) / .59))
        cam.fov += 5 * extend * entry
      }
    }
    if (monoEntry && d.t > .64 && d.t < 2.35) {
      // Look past the bridle while the legs clear the water.
      const angle = .405 * smooth((d.t - .64) / .81) * (1 - smooth((d.t - 1.49) / .86)) * entry
      const x = cam.position.x - aim.x, z = cam.position.z - aim.z
      cam.position.x = aim.x + x * cos(angle) + z * sin(angle)
      cam.position.z = aim.z + z * cos(angle) - x * sin(angle)
    }
    // Lead into the duck dive at the speed of the swimmer's shoulders.
    // Measure the crossing at the lens, including the swell after zoom
    // and orbit. Otherwise the viewer can duck before the athlete, or
    // skip nearly the entire split-level shot in one phone frame.
    if (entry && d.t > .16 && d.t < (chase ? 2.35 : 1.08)) {
      // The chase boom follows the hips back up during the pike. If we
      // hand off here, the lens resurfaces and loses the entire diver.
      // Ease below the swell at the same speed as the initial crossing.
      // Return to the boom as it sinks behind the submerged shoulders.
      const release = chase ? smooth((d.t - 1.76) / .59) : smooth((d.t - .645) / .435)
      const follow = smooth((d.t - .16) / .28) * (1 - release)
      const crest = pacificSwell(d.site, cam.position.x, cam.position.z, t)
      const elapsed = chase && d.t > .645 ? .645 + .13 * (1 - Math.exp((.645 - d.t) / .13)) : d.t
      const crossing = crest + (.552 - elapsed) * (monoEntry ? .78 : 1.02)
      cam.position.y = mix(cam.position.y, crossing, entry * follow)
    }
    if (entry && this.safety?.root.visible && d.t > 0) {
      // On the reverse angle the orbit travels behind the tube, then
      // through the escort's legs. Leave room outside the float and
      // pass below the kicking fins after the lens meets the water.
      const guard = this.safety.root.position
      const x = cam.position.x - aim.x, z = cam.position.z - aim.z
      const boom = Math.max(.01, Math.hypot(x, z))
      const alignment = point => {
        const dx = point.x - aim.x, dz = point.z - aim.z
        return (dx * x + dz * z) / (boom * Math.max(.01, Math.hypot(dx, dz)))
      }
      const behind = smooth((alignment(guard) - .52) / .28) * entry
      const ring = smooth((alignment(this.lineGroup.position) - .57) / .3) * entry
      if (behind > 0 || ring > 0) {
        const slide = smooth(d.t / .47) * (1 - smooth((d.t - 1.15) / .95))
        const extra = Math.max(0, (4.17 - boom) * behind, (2.28 - boom) * ring)
        const scale = 1 + slide * extra / boom
        cam.position.x = aim.x + scale * x
        cam.position.z = aim.z + scale * z
        const dip = smooth((d.t - .48) / .5) * (1 - smooth((d.t - 1.36) / .99))
        cam.position.y -= behind * 2.1 * dip
      }
    }
    cam.updateProjectionMatrix()
    cam.lookAt(aim)
  }
  refit(next) {
    const replacement = new DiveScene(this.host, next, this.state, this)
    this.dispose(true)
    return replacement
  }
  dispose(keepCanvas = false) {
    this.sea.portraitReady = null
    if (this.opening) this.host.classList.remove('awaitScenery')
    this.strata?.dispose()
    // The lens overlay lives in the horizon pass, outside this.scene.
    // Release its private buffers even when a refit reuses the canvas.
    if (this.paneDrops) releaseTree(this.paneDrops)
    this.horizon.dispose()
    if (!keepCanvas) this.budget.dispose()
    releaseTree(this.scene)
    this.renderer.renderLists.dispose()
    if (keepCanvas) return
    const c = this.renderer.domElement
    c.onpointerdown =
      c.onpointerup =
      c.onpointermove =
      c.onpointercancel =
      c.onlostpointercapture =
      c.ondblclick =
      c.onwheel =
        null
    c.remove()
  }
}
// The first second of a dive reaches code that has never run: the stroke,
// the roll off the buoy, the entry camera. Compiling it made the second
// frame of the first dive take four times as long. Let a stand-in swim it
// behind the loading screen. Every pose follows from the clock of the dive
// alone, so the opening frame looks exactly the same afterwards. Draw that
// one first: it warms up the scenery before the first culling hides some.
const rehearsed = new Set<string>()
function rehearse(world: DiveScene) {
  const { dive, opening, budget, renderer } = world
  if (rehearsed.has(dive.code)) return
  rehearsed.add(dive.code)
  const standIn = new Dive(dive.opts)
  standIn.race = dive.race
  standIn.start()
  standIn.count = 0
  // Leave the curtain and the frame rate to the real dive.
  // The driver has no part in this. It has the whole dive to build already.
  const { measuring } = budget, { render } = renderer
  world.opening = budget.measuring = false
  world.rehearsing = true
  world.dive = standIn
  renderer.render = () => {}
  try {
    for (let frame = 0; frame < 10; frame++) {
      for (let i = 0; i < 9; i++) standIn.tick(1 / 90, true)
      world.render(0)
    }
  } finally {
    renderer.render = render
    world.rehearsing = false
    world.dive = dive
    world.opening = opening
    budget.measuring = measuring
  }
  if (!world.warmUp) world.render(0)
}
// Pitch through vertical in a moving frame. lookAt with a fixed world up
// would roll the picture by half a turn as the eyes sweep over the line.
function aimPitch(cam, yaw, pitch) {
  const x = sin(yaw),
    z = cos(yaw)
  cam.up.set(-x * sin(pitch), cos(pitch), -z * sin(pitch))
  cam.lookAt(V(x * cos(pitch), sin(pitch), z * cos(pitch)).add(cam.position))
}
