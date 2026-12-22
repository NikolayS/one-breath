import * as T from 'three'
import { smooth, type Dive } from './engine.ts'
import { waterColumn } from './layers.ts'
import { batch } from './hardware.ts'
import { V, group, cyl, ell, mesh, type Sea } from './ocean.ts'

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

export function fitTorch(head: T.Group, sea: Sea, plan: ReturnType<typeof torchPlan>) {
  if (!plan) return
  // A low-profile lamp on the crown. The hood carries the saddle even when
  // the swimmer takes off the mask. All solid fittings share one draw.
  const lamp = group(head, .002, .236, .046)
  lamp.name = 'Crown torch'
  lamp.rotation.x = .285
  const rubber = sea.mat(0x101921, .21), metal = sea.mat(0x2d3742, .56)
  const ring = sea.mat(0x997849, .46)
  // Taper the mount into the neoprene. Recess the dark lens inside a
  // retaining ring so the unpowered lamp never reads as a white LED.
  ell(lamp, rubber, 0, -.019, 0, .023, .013, .032, 20).rotation.x = -.285
  cyl(lamp, rubber, 0, -.008, 0, .014, .014, .019, 24)
  cyl(lamp, metal, 0, -.001, 0, .013, .006, .015, 24)
  cyl(lamp, ring, 0, .002, 0, .0134, .0016, .0134, 24)
  cyl(lamp, metal, 0, .0035, 0, .012, .002, .013, 24)
  const glass = sea.mat(0x254258, .23, 0, -1)
  cyl(lamp, glass, 0, .0045, 0, .0098, .0006, .0098, 24)
  mesh(lamp, new T.TorusGeometry(.011, .0016, 8, 24), rubber, 0, .005, 0).rotation.x = Math.PI / 2
  batch(lamp, sea)
  const lens = group(lamp, 0, .0048, 0)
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
