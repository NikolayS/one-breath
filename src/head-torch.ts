import * as T from 'three'
import { smooth, type Dive } from './engine.ts'
import { dimDepth, roofed, waterColumn } from './layers.ts'
import { batch } from './hardware.ts'
import { V, group, cyl, mesh, type Sea } from './ocean.ts'

export function ambientDusk(site: Dive['site'], lighting: string) {
  if (site.pool || site.indoor) return 0
  return lighting === 'Low light' ? 1 : lighting === 'Dusk' ? .53 : site.weather?.day === 0 ? .91 : 0
}

// A lighting cue for the game. Use the same cloud as the water renderer.
export function torchPlan(site: Dive['site'], target: number, dusk: number) {
  if (site.indoor || site.pool) return null
  if (dusk > 0) return { start: .16, ramp: 1.2, power: dusk < .7 ? .74 : 1 }
  // A green lake and a cave under a roof are dark long before a clear sea is.
  // The lamp starts where half of the light is left and is up at a third. At
  // Dahab the same two shares fall at the 32 m and 48 m used below.
  if (site.water === 'lake' || roofed(site)) {
    const start = dimDepth(site, .5), full = dimDepth(site, 1 / 3)
    if (full < Infinity && target > start + 3) return { start, ramp: full - start, power: 1 }
  }
  const cloud = waterColumn(site.id)?.cloud
  if (cloud && target >= cloud - 2) return { start: cloud - 7, ramp: 5, power: 1 }
  // Dean's has clear water but a narrow opening. Vertical Blue competitors
  // commonly wear a light below 60 m. The gradual fade is a gameplay cue.
  // https://us.molchanovs.com/blogs/latest/vertical-blue-2025-cmas-wrap-up
  if (site.id === 0) return target > 60 ? { start: 44, ramp: 16, power: 1 } : null
  if (target >= 50) return { start: 32, ramp: 16, power: 1 }
  return null
}

// Only shade pixels covered by the short shaft. Integrate the bright core
// and softer spill about the closest point of the sight ray to the optical
// axis. The luminous aperture has its own, much shorter, scattering halo.
const shaft = `
uniform vec4 torchSource, torchAxis;
uniform float fog, mirrorPass;
varying vec3 P;
void main(){
  if(mirrorPass>.5 || torchSource.w<=0.) discard;
  vec3 e=cameraPosition-torchSource.xyz;
  vec3 r=normalize(P-cameraPosition), a=torchAxis.xyz;
  float aim=dot(r,a), closest=-dot(e,r);
  float s=clamp((dot(e,a)+aim*closest)/max(.012,1.-aim*aim),0.,torchAxis.w);
  float path=closest+aim*s;
  float radial=length(e+r*path-a*s);
  float spread=.014+.115*s;
  float core=1.-smoothstep(.0,1.13,radial/spread);
  float fringe=1.-smoothstep(.0,2.65,radial/spread);
  float haze=(.34*core+.14*fringe)*exp(-(.65+fog)*s)*smoothstep(.0,.08,s);
  haze*=1.-smoothstep(.67*torchAxis.w,torchAxis.w,s);
  float radius=length(e+closest*r);
  float glow=(.35*exp(-radius*53.)+1.05*exp(-radius*115.))*smoothstep(-.62,.38,-aim);
  float vis=exp(-fog*max(.0,path-1.))*smoothstep(.0,.22,path)*torchSource.w;
  gl_FragColor=vec4((haze*vec3(.48,.82,1.)+glow*vec3(.91,.99,1.))*vis,1.);
}`

// The haze of a ray is drawn whole or not at all, by the depth of the far wall of
// the cone. A hand that reached through that wall wore the beam on one side and
// not on the other, with a hard edge between them. Beyond the lamp itself the wall
// stands past the reach of an arm. The cone keeps its outline on the screen.
const past = 1.3
const shaftVertex = `
varying vec3 P;
void main(){
  P=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  float push=${past}*smoothstep(0.,.06,position.y);
  gl_Position.z-=projectionMatrix[3].z*push/(max(gl_Position.w,0.)+push+1e-4);
}`
// About the axis of the lamp, from the back of the barrel to the end of the beam.
// The wall steps back between the two rings close to the lens.
function shaftCone() {
  const near = -.1, far = 6.02, rings = [far, .06, 0, near], sides = 12
  const cone = new T.CylinderGeometry(1.95, .08, far - near, sides, rings.length - 1)
  const { position } = cone.attributes
  // The two caps come after the side, and lie on its ends.
  for (let i = 0; i < position.count; i++) {
    const row = Math.floor(i / (sides + 1)), side = row < rings.length
    const y = side ? rings[row] : position.getY(i) > 0 ? far : near
    const grow = side ? (.08 + 1.87 * (y - near) / (far - near)) / Math.hypot(position.getX(i), position.getZ(i)) : 1
    position.setXYZ(i, position.getX(i) * grow, y, position.getZ(i) * grow)
  }
  return cone
}

// The rounded crown of the hood in the coordinates of the lamp, fitted
// along the centre seam of the bind pose. The brow falls away faster than
// the back. Both the adhesive patch and the barrel saddle use this surface.
function crown(x: number, z: number) {
  const u = z / .05
  return -.0112 - .001 * (u * (.925 + u * (12.415 + u * (.608 - .431 * u))) + .99 * Math.abs(x / .01) ** 1.6)
}

// The patch glued along the crown is a strip with round ends and a soft
// edge. Its underside beds a little way into the neoprene.
function torchPatch() {
  const half = .0121, reach = .063, round = .012, middle = .006
  const end = [0, .04, .15, .35, .65].map(d => d * round), run = 2 * (reach - round)
  const stations = [...end.map(d => -reach + d), ...Array.from({ length: 13 }, (_, i) => -reach + round + run * i / 12),
    ...end.reverse().map(d => reach - d)]
  const pos: number[] = [], index: number[] = [], ring = 10
  stations.forEach((at, j) => {
    const past = Math.max(0, 1 - (reach - Math.abs(at)) / round), wide = half * (1 - past ** 2.6) ** (1 / 2.6)
    const soft = Math.max(.7 * wide, wide - .0016), z = middle + at
    for (const [x, up] of [[-wide, -.0009], [0, -.0009], [wide, -.0009], [wide, .0012], [soft, .0023],
      [.5 * wide, .0025], [0, .0025], [-.5 * wide, .0025], [-soft, .0023], [-wide, .0012]])
      pos.push(x, crown(x, z) + up, z)
    for (let i = 0; j && i < ring; i++) {
      const a = ring * j + i, b = ring * j + (i + 1) % ring
      index.push(a - ring, a, b, a - ring, b, b - ring)
    }
  })
  const pad = new T.BufferGeometry()
  pad.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  pad.setIndex(index)
  pad.computeVertexNormals()
  return pad
}

// A moulded seat with narrower ends carries the two bands of the barrel.
function torchSeat(slope: number) {
  const length = .064
  const pad = new T.BoxGeometry(.016, 1, length, 4, 1, 12)
  const pos = pad.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i)
    const taper = smooth((Math.abs(z)-length*.5+.008)/.008)
    const x = pos.getX(i)*(1-.28*taper)
    const tip = z*(pos.getY(i)>0 ? .77 : 1) - .003
    pos.setXYZ(i, x, pos.getY(i)>0 ? -.007 - tip*slope + Math.abs(x)*.24 : crown(x, tip) + .0015, tip)
  }
  pad.computeVertexNormals()
  return pad
}

export function fitTorch(head: T.Group, sea: Sea, plan: ReturnType<typeof torchPlan>) {
  if (!plan) return
  // The barrel follows the centre seam, pointing over the forehead.
  // Cylinder +Y is the optical axis. In hood coordinates +Z is forward.
  // The head joint is 2.64 mm to one side of the hood's centre seam.
  const lamp = group(head, -.00264, .2314, .038)
  lamp.name = 'Crown torch'
  // Toe the barrel a fraction of a degree toward the rope. The aperture
  // and the projected cone both inherit this physical adjustment.
  lamp.rotation.set(Math.PI / 2 + .075, .010, 0, 'YXZ')
  const rubber = sea.mat(0x10171f, .13), metal = sea.mat(0x202a34, .46)
  const ring = sea.mat(0x59646b, .55)
  // A flexible foot follows the curved hood beyond both ends of the
  // torch. The rubber keepers and housing batch into the same draw.
  const foot = group(lamp, 0, 0, 0)
  foot.quaternion.copy(lamp.quaternion).invert()
  const slope = Math.tan(lamp.rotation.x - Math.PI / 2)
  mesh(foot, torchPatch(), rubber)
  mesh(foot, torchSeat(slope), sea.mat(0x18212a, .34))
  cyl(lamp, metal, 0, -.0045, 0, .0095, .065, .0093, 24)
  cyl(lamp, rubber, 0, -.037, 0, .01, .006, .008, 24)
  for (const y of [-.024, .014]) {
    cyl(lamp, rubber, 0, y, 0, .0106, .007, .0106, 20)
    for (const offset of [-.0024,.0024])
      cyl(lamp, sea.mat(0x26323b, .23), 0, y+offset, 0, .01084, .0008, .01084, 20)
  }
  cyl(lamp, ring, 0, .022, 0, .0099, .002, .0099, 24)
  // A hollow head with a groove round its waist.
  const turned = (material: T.Material, profile: [number, number][], tones?: number[]) => {
    const lathe = new T.LatheGeometry(profile.map(([r, y]) => new T.Vector2(r, y)), 24)
    if (tones) lathe.setAttribute('tone', new T.Float32BufferAttribute(
      Array.from({ length: lathe.attributes.position.count }, (_, i) => tones[i % profile.length]), 1))
    return mesh(lamp, lathe, material)
  }
  turned(metal, [[.0100, .0235], [.0102, .0262], [.0097, .0268], [.0097, .0276], [.0105, .0282], [.0110, .0405]],
    [.9, 1, .5, .5, 1, 1])
  mesh(lamp, new T.TorusGeometry(.0096, .00145, 6, 22), rubber, 0, .041, 0).rotation.x = Math.PI / 2
  // The mirrored cone lies behind the bezel, with the emitter at its foot.
  turned(sea.mat(0xb4c2c6, .9, 0, -1), [[.0017, .0338], [.0034, .0344], [.0056, .0369], [.0076, .0405], [.0086, .0412]],
    [.34, .88, .50, .92, .16])
  cyl(lamp, sea.mat(0xc8b064, .3, 0, -1), 0, .0338, 0, .0018, .0004, .0018, 8)
  batch(lamp, sea)
  const lens = group(lamp, 0, .0415, 0)
  lens.name = 'Torch aperture'
  const material = new T.ShaderMaterial({
    // Additive light that leaves alpha alone. It covers nothing behind it.
    uniforms: sea.u, transparent: true, blending: T.CustomBlending, blendDst: T.OneFactor,
    blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor,
    depthWrite: false, side: T.BackSide,
    vertexShader: shaftVertex,
    fragmentShader: shaft,
  })
  const volume = mesh(lens, shaftCone(), material)
  const source: T.Vector4 = sea.u.torchSource.value, axis: T.Vector4 = sea.u.torchAxis.value
  const at = V(), direction = V(), centre = V()
  const barrel = V(0, 1, 0), turn = new T.Quaternion()
  return (plate: T.Object3D, opening: boolean, eyes?: T.Camera) => {
    lens.getWorldPosition(at)
    direction.copy(barrel).transformDirection(lamp.matrixWorld)
    lens.quaternion.identity()
    if (eyes) {
      // Through the diver's own eyes the lens turns to the plate or up the
      // line. Nobody looks that far aside without moving the head as well,
      // so the lamp comes along. A little parallax stays.
      direction.lerp(eyes.getWorldDirection(centre), .8).normalize()
      lens.quaternion.setFromUnitVectors(barrel,
        centre.copy(direction).applyQuaternion(lamp.getWorldQuaternion(turn).invert()))
    }
    const power = plan.power * smooth((-at.y - plan.start) / plan.ramp)
    source.set(at.x, at.y, at.z, power)
    // Clip the shaft when its core hits the target disc. Ease the shadow
    // off at the rim as the head pitches into the turn.
    let reach = 6
    if (power && plate.visible && direction.y < -.01) {
      plate.getWorldPosition(centre)
      const hit = (centre.y - at.y) / direction.y
      if (hit > 0 && hit < reach) {
        const miss = centre.sub(at).addScaledVector(direction, -hit).length()
        reach -= (reach - hit) * smooth((.342 - miss) / .06)
      }
    }
    axis.set(direction.x, direction.y, direction.z, reach)
    // Prime with the other underwater materials before the first entry.
    volume.visible = opening || power > 0
  }
}
