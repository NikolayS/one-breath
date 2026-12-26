// The fogged border of the lens, as the athlete sees it. One small mesh over
// the finished view that has no triangles in the middle. It keeps clear of the
// line, the wrist computer and everything that is written on the screen.
import * as T from 'three'
import { mist } from './mist.ts'
import type { DiveScene } from './scene.ts'

const vertex = `
attribute float near, open;
uniform float aspect;
varying vec2 at;
varying float rim, clear;
void main(){
  at=position.xy*vec2(aspect,1.);
  rim=near; clear=open;
  gl_Position=vec4(position.xy,0.,1.);
}`
const fragment = `
uniform float amount, dusk, aired, fade;
uniform vec3 tint, abyss, wrist;
uniform vec4 line;
varying vec2 at;
varying float rim, clear;
vec2 seed(vec2 p){
  vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.xx+q.yz)*q.zy);
}
float cloud(vec2 p){
  vec2 i=floor(p), f=p-i;
  f*=f*(3.-2.*f);
  return mix(mix(seed(i).x,seed(i+vec2(1.,0.)).x,f.x),mix(seed(i+vec2(0.,1.)).x,seed(i+1.).x,f.x),f.y);
}
// A soft bead: how much of the pixel it covers and which side is lit.
vec2 bead(vec2 p,float share){
  p+=vec2(.37,-.29)*p.yx+.5*sin(p.yx*.83);
  vec2 i=floor(p), h=seed(i), more=seed(i+91.);
  float size=.06+.24*more.x*more.x;
  vec2 q=p-i-size-(1.-2.*size)*h;
  float d=length(q)/size;
  return step(more.y,share)*vec2(1.-smoothstep(.3,1.,d),clamp(.5-q.y/size*.5,0.,1.));
}
void main(){
  vec2 along=line.zw-line.xy, from=at-line.xy;
  float apart=length(from-along*clamp(dot(from,along)/max(dot(along,along),1e-6),0.,1.));
  float keep=clear*smoothstep(.05,.18,apart)*smoothstep(wrist.z,1.5*wrist.z,distance(at,wrist.xy))*smoothstep(0.,.3,rim);
  if(keep<.01)discard;
  float front=rim+.13*at.y+.34*(cloud(at*4.5)-.5)+.14*(cloud(at*13.)-.5);
  float veil=keep*smoothstep(.90-.84*amount,1.58-.76*amount,front);
  if(veil<.004)discard;
  vec2 drop=bead(at*31.,.75*veil), fine=bead(at*67.+3.,1.3*veil);
  vec3 pale=mix(mix(abyss,tint,.58)*1.12+.05,vec3(.80,.86,.89),aired)*(1.-.48*fade)*(1.-.44*dusk);
  // Haze is thinner where it has run together into a bead.
  float haze=veil*mix(.46,.58,aired)*(1.-.5*drop.x);
  pale*=1.+.5*drop.x*(drop.y-.4)+.3*fine.x*(fine.y-.45);
  gl_FragColor=vec4(pale,min(.62,haze+veil*(.24*drop.x*drop.y+.12*fine.x)));
}`

interface Box { left: number, top: number, right: number, bottom: number }
const ramp = (x: number) => x * x * (3 - 2 * x)
// Nothing over a box or right beside it, everything well away from it.
export function clearance(x: number, y: number, boxes: Box[]) {
  let open = 1
  for (const b of boxes) {
    const gap = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom))
    open = Math.min(open, ramp(Math.max(0, Math.min(1, (gap - 14) / 90))))
  }
  return open
}
const written = '#hud .diveHead > *, #hud > :not(.diveHead), .film .diveHead > *, .film > :not(.diveHead), .viewfinder > *'

const columns = 76, rows = 5, low = -.7
function border() {
  // Up the left side, along the top and down the right side.
  const side = 1 - low, whole = 2 * side + 2, at: number[] = [], near: number[] = [], index: number[] = []
  for (let i = 0; i <= columns; i++) {
    const s = whole * i / columns
    const x = s < side ? -1 : s > side + 2 ? 1 : s - side - 1
    const y = s < side ? low + s : s > side + 2 ? 1 - (s - side - 2) : 1
    // It leaves off towards the bottom, where the lens stays wet and warm air never gathers.
    const foot = ramp(Math.min(1, (y - low) / .8))
    const inner = ((x / .70) ** 4 + (y / .72) ** 4) ** -.25
    for (let j = 0; j <= rows; j++) {
      const k = inner + (1 - inner) * j / rows
      at.push(x * k, y * k, 0)
      near.push(j / rows - .6 * (1 - foot))
      if (i && j) {
        const b = i * (rows + 1) + j, a = b - rows - 1
        index.push(a - 1, b - 1, b, a - 1, b, a)
      }
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(at, 3))
  geometry.setAttribute('near', new T.Float32BufferAttribute(near, 1))
  geometry.setAttribute('open', new T.Float32BufferAttribute(near.map(() => 1), 1))
  geometry.setIndex(index)
  return geometry
}

export class EyeMist {
  readonly geometry = border()
  readonly line = new T.Vector4(9, 9, 9, 9)
  // Under water it belongs to the scene. Across the waterline the finished
  // view is put together from several images, and it lies over that.
  readonly wet: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  readonly dry: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  private readonly uniforms
  private boxes: Box[] = []
  private measured = -1
  private shown = false
  private settled = false

  constructor(scene: T.Scene, view: T.Scene, sea: Record<string, T.IUniform> = {}) {
    this.uniforms = {
      amount: { value: 0 }, aired: { value: 0 }, aspect: { value: 1 }, line: { value: this.line },
      wrist: { value: new T.Vector3(9, 9, .1) }, dusk: sea.dusk ?? { value: 0 }, fade: sea.fade ?? { value: 0 },
      tint: sea.tint ?? { value: new T.Color() }, abyss: sea.abyss ?? { value: new T.Color() },
    }
    const material = new T.ShaderMaterial({ uniforms: this.uniforms, vertexShader: vertex, fragmentShader: fragment,
      transparent: true, depthTest: false, depthWrite: false })
    const [wet, dry] = [scene, view].map(parent => {
      const mesh = new T.Mesh(this.geometry, material)
      mesh.frustumCulled = mesh.visible = false
      mesh.renderOrder = 1000
      parent.add(mesh)
      return mesh
    })
    this.wet = wet
    this.dry = dry
  }

  update(world: DiveScene, dt: number, split: boolean) {
    const { camera, dive, player } = world, u = this.uniforms
    const eyes = dive.drift ? dive.drift.eyes : world.state.view === 2
    const amount = eyes && !world.low ? mist(dive) * player.suit.uniforms.masked.value : 0
    const seen = amount > .01
    this.wet.visible = seen && !split
    this.dry.visible = seen && split
    if (!seen) {
      this.shown = false
      return
    }
    u.amount.value = amount
    u.aspect.value = camera.aspect
    u.aired.value = T.MathUtils.smoothstep(camera.position.y, -.12, .06)
    this.trace(world)
    this.leaveClear(world, dt)
    this.shown = true
  }

  private trace(world: DiveScene) {
    const { camera } = world, view = camera.matrixWorldInverse.copy(camera.matrixWorld).invert()
    const project = (p: T.Vector3) => {
      p.applyMatrix4(camera.projectionMatrix)
      return [p.x * camera.aspect, p.y] as const
    }
    this.line.set(9, 9, 9, 9)
    this.uniforms.wrist.value.set(9, 9, .1)
    // A pool has no line and shows no computer on the wrist.
    if (world.dive.pool) return
    // The rope hangs straight close to the eyes. Cut it off just in front.
    if (world.lineGroup.visible) {
      const eye = -camera.position.y, point = (depth: number) => (world.diveLine
        ? world.diveLine.sample(Math.max(0, depth), new T.Vector3()) : new T.Vector3(0, -depth, 0)).add(world.lineGroup.position)
      const a = point(eye - .8), b = point(eye + .8), way = b.clone().sub(a).normalize()
      if (way.lengthSq() < .5) way.set(0, -1, 0)
      a.addScaledVector(way, -30).applyMatrix4(view)
      b.addScaledVector(way, 60).applyMatrix4(view)
      if (Math.min(a.z, b.z) < -.05) {
        for (const [p, q] of [[a, b], [b, a]]) if (p.z > -.05) p.lerp(q, (p.z + .05) / (p.z - q.z))
        this.line.set(...project(a), ...project(b))
      }
    }
    const { value: wrist } = this.uniforms.wrist, watch = new T.Vector3().copy(world.watch).applyMatrix4(view)
    const away = -watch.z
    if (away > .05) wrist.set(...project(watch), Math.min(.6, .11 / away))
  }

  private leaveClear(world: DiveScene, dt: number) {
    const { host } = world
    if (!host.querySelectorAll) return
    // The instruments change with the phase. Reading the layout twice a
    // second is enough.
    if (!this.shown || Math.abs(world.time - this.measured) > .5) {
      this.measured = world.time
      const base = host.getBoundingClientRect()
      this.boxes = [...host.querySelectorAll(written)].map(o => o.getBoundingClientRect())
        .filter(b => b.width && b.height && b.width * b.height < .5 * base.width * base.height)
        .map(b => ({ left: b.left - base.left, top: b.top - base.top, right: b.right - base.left, bottom: b.bottom - base.top }))
    } else if (this.settled) return
    const { position, open } = this.geometry.attributes
    const k = this.shown && dt > 0 ? 1 - Math.exp(-6 * dt) : 1
    let moved = 0
    for (let i = 0; i < open.count; i++) {
      const goal = clearance((position.getX(i) + 1) / 2 * world.w, (1 - position.getY(i)) / 2 * world.h, this.boxes)
      const next = open.getX(i) + (goal - open.getX(i)) * k
      moved = Math.max(moved, Math.abs(next - goal))
      open.setX(i, next)
    }
    this.settled = moved < .01
    open.needsUpdate = true
  }
}
