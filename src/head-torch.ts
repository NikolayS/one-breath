import * as T from 'three'
import { smooth, type Dive } from './engine.ts'
import { waterColumn } from './layers.ts'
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

// The rounded crown of the hood in the coordinates of the lamp, fitted
// along the centre seam of the bind pose. The brow falls away faster than
// the back. Both the adhesive patch and the barrel saddle use this surface.
function crown(x: number, z: number) {
  const u = z / .05
  return -.0112 - .001 * (u * (.925 + u * (12.415 + u * (.608 - .431 * u))) + .99 * Math.abs(x / .01) ** 1.6)
}

function torchFoot(saddle: boolean, slope: number) {
  const length = saddle ? .064 : .120
  const width = saddle ? .016 : .024
  const pad = new T.BoxGeometry(width, 1, length, 4, 1, saddle ? 12 : 30)
  const pos = pad.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i)
    const taper = smooth((Math.abs(z)-length*.5+.008)/.008)
    const x = pos.getX(i)*(1-.28*taper)
    const tip = saddle ? z*(pos.getY(i)>0 ? .77 : 1) - .003 : z+.006
    const surface = crown(x, tip)
    // Leave a small overlap on the underside. The two black bands
    // around the barrel straddle a moulded seat with narrower ends.
    const top = saddle ? -.007 - tip*slope + Math.abs(x)*.24 : surface + .0025 - .0006*taper
    const base = surface + (saddle ? .0015 : -.0009)
    pos.setXYZ(i, x, pos.getY(i)>0 ? top : base, tip)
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
  mesh(foot, torchFoot(false, slope), rubber)
  mesh(foot, torchFoot(true, slope), sea.mat(0x18212a, .34))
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
    uniforms: sea.u, transparent: true, blending: T.AdditiveBlending,
    depthWrite: false, side: T.BackSide,
    vertexShader: `
      varying vec3 P;
      void main(){
        P=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader: shaft,
  })
  const volume = mesh(lens, new T.CylinderGeometry(1.95, .08, 6.12, 12), material, 0, 2.96, 0)
  const source: T.Vector4 = sea.u.torchSource.value, axis: T.Vector4 = sea.u.torchAxis.value
  const at = V(), direction = V(), centre = V()
  return (plate: T.Object3D, opening: boolean) => {
    lens.getWorldPosition(at)
    direction.set(0, 1, 0).transformDirection(lens.matrixWorld)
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
