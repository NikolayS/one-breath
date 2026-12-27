import * as T from 'three'
import { settle } from './ocean.ts'
import type { DiveScene } from './scene.ts'

// The driver links a program once and builds it again for every kind of
// target it draws to, at the first draw. Links run several at a time, builds
// one by one on the thread that shows the page. A build that is left for the
// dive holds the picture still, so everything the dive can meet is drawn once
// behind the curtain. Draw each thing as soon as its own shader is linked.
// The builds then overlap with the links and don't come after the last one.
type Drawn = T.Mesh<T.BufferGeometry, T.ShaderMaterial>
type Job = { object: Drawn, material: T.ShaderMaterial, target: T.WebGLRenderTarget | null }

const names = new Map<string, number>()
const name = (text: string) => {
  if (!names.has(text)) names.set(text, names.size)
  return names.get(text)
}
// Two objects with the same recipe share everything the driver builds.
function recipe({ geometry: g, isInstancedMesh }: Drawn & { isInstancedMesh?: boolean }, m: T.ShaderMaterial) {
  const shape = Object.entries(g.attributes).map(([key, a]) => {
    const { data } = a as T.InterleavedBufferAttribute
    return [key, a.itemSize, a.array.constructor.name, a.normalized, data?.stride ?? 0].join(' ')
  }).sort().join()
  return [name(m.vertexShader ?? m.type), name(m.fragmentShader ?? m.type), JSON.stringify(m.defines), m.side, m.transparent, m.blending,
    m.alphaToCoverage, m.premultipliedAlpha, m.colorWrite, !!isInstancedMesh, name(shape)].join('|')
}
const canShareInstances = (m?: T.ShaderMaterial) => m?.vertexShader?.includes('p=instanceMatrix*p') && !m.uniforms.base

// Three.js links a shader twice when it draws single objects and instances.
// As the only copy of itself, at its own origin, a single one takes the
// program of the others.
export function shareInstanced(scene: T.Scene) {
  const single: Drawn[] = [], copied = new Set<string>()
  const shader = (m: T.ShaderMaterial) => [name(m.vertexShader), name(m.fragmentShader), JSON.stringify(m.defines), m.side, m.transparent, m.alphaToCoverage].join('|')
  scene.traverse((object: any) => {
    // Plain parts in one colour are also built during the dive. They keep both.
    if (!object.isMesh || !canShareInstances(object.material)) return
    if (object.isInstancedMesh) copied.add(shader(object.material))
    else single.push(object)
  })
  for (const object of single) if (copied.has(shader(object.material))) Object.assign(object, {
    isInstancedMesh: true, count: 1, instanceMatrix: new T.InstancedBufferAttribute(new Float32Array(new T.Matrix4().elements), 16),
    instanceColor: null, morphTexture: null, dispose: () => object.dispatchEvent({ type: 'dispose' } as never),
  })
}
// A shader can ask for an attribute that a mesh does not have. It then reads
// zeros, but to a driver that is a vertex of another shape, and one more build
// for every target. Where another mesh with the same program does bring the
// attribute, write the zeros out. Only small parts lack one. A large mesh keeps
// its memory and its own build.
const few = 4000
export function shareLayout(scene: T.Scene) {
  const programs = new Map<string, Drawn[]>()
  scene.traverse((object: any) => {
    const { material: m, geometry: g } = object
    if (!object.isMesh || !m?.vertexShader || !g?.attributes.position) return
    const key = [name(m.vertexShader), name(m.fragmentShader), JSON.stringify(m.defines), m.side, m.transparent, m.alphaToCoverage, !!object.isInstancedMesh].join('|')
    programs.set(key, [...programs.get(key) ?? [], object])
  })
  for (const users of programs.values()) {
    const brought = new Map<string, T.BufferAttribute>()
    for (const { geometry } of users) for (const [key, a] of Object.entries(geometry.attributes))
      if (a instanceof T.BufferAttribute && !(a instanceof T.InstancedBufferAttribute) && !brought.has(key)) brought.set(key, a)
    const { vertexShader } = users[0].material
    for (const [key, { array, itemSize, normalized }] of brought) {
      // The fourth component of a missing attribute is one.
      if (itemSize > 3 || !new RegExp(`\\b${key}\\b`).test(vertexShader)) continue
      for (const { geometry: g, material } of users) {
        const { count } = g.attributes.position
        if (g.attributes[key] || count > few || material.defaultAttributeValues?.[key]?.some(Boolean)) continue
        g.setAttribute(key, new T.BufferAttribute(new (array.constructor as Float32ArrayConstructor)(count * itemSize), itemSize, normalized))
      }
    }
  }
}
// Draw one object on its own, wherever it is and however little of it the
// view has left to draw.
function alone({ object, material }: Job, draw: () => void) {
  const { visible, frustumCulled, children, geometry: g, material: own } = object, { start, count } = g.drawRange
  const mesh = object as unknown as T.InstancedMesh, batch = g as T.InstancedBufferGeometry
  const copies = mesh.count, instances = batch.instanceCount
  object.visible = true
  object.frustumCulled = false
  object.children = []
  object.material = material
  if (!count) g.setDrawRange(0, 3)
  if (mesh.isInstancedMesh && !copies) mesh.count = 1
  if (batch.isInstancedBufferGeometry && !instances) batch.instanceCount = 1
  try {
    draw()
  } finally {
    Object.assign(object, { visible, frustumCulled, children, material: own })
    g.setDrawRange(start, count)
    if (mesh.isInstancedMesh) mesh.count = copies
    if (batch.isInstancedBufferGeometry) batch.instanceCount = instances
  }
}

export class WarmUp {
  private readonly jobs: Job[] = []
  private readonly port = new T.Vector4()

  // Start linking while the CPU places the Red Sea animals and their coral.
  // The horizon still has to write the waterline into the rim and the glass.
  // A single mesh that might become an instance must also wait for its final form.
  static linkReef({ scene, camera, renderer, sea }: DiveScene, torch: boolean) {
    const requested = new Set<T.ShaderMaterial>()
    scene.traverse(part => {
      const { material, isInstancedMesh } = part as T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>
      if (part.children.length || !material?.isShaderMaterial || requested.has(material)) return
      if (material.userData.optical || sea.rimMaterials.has(material)) return
      if (!isInstancedMesh && canShareInstances(material)) return
      requested.add(material)
      settle(material, sea.u, torch)
      renderer.compile(part, camera)
    })
  }

  // Everything in the scene, or only what comes to it later.
  constructor(private readonly world: DiveScene, late?: Drawn[], targets?: Job['target'][]) {
    const { scene, camera, horizon, strata, renderer: r, state } = world
    const { cols, resolve, shelf } = horizon
    const all: Drawn[] = []
    scene.traverse((object: any) => {
      if ((object.isMesh || object.isPoints || object.isLine) && object.material) all.push(object)
    })
    scene.updateMatrixWorld()
    const seen = new Set<string>()
    const add = (object: Drawn, target: Job['target'], material = object.material) => {
      const key = recipe(object, material) + (target ? target.texture.id : '')
      if (seen.has(key)) return
      seen.add(key)
      this.jobs.push({ object, material, target })
    }
    // Ask for every shader before anything waits for one.
    const ask = () => {
      for (const job of this.jobs) alone(job, () => r.compile(job.object, camera))
    }
    if (late) {
      for (const object of late) for (const target of targets ?? [cols, null, ...strata ? [strata.buffer] : []]) add(object, target)
      ask()
      return
    }
    const dry = new Set<object>()
    world.coastline?.traverse(object => dry.add(object))
    const wet = all.filter(object => !dry.has(object))
    for (const object of all) add(object, cols)
    // Under water the picture goes straight to the canvas, or through the
    // resolve pass where the canvas has fewer pixels than the screen.
    if (!resolve || state.quality === 'Auto') for (const object of wet) add(object, null)
    if (resolve) add(resolve as Drawn, null)
    for (const { tube, fine } of horizon.cords) add(tube as Drawn, cols, fine)
    if (shelf) add(shelf.quad as Drawn, shelf.field)
    add(horizon.sheet as Drawn, null)
    add(horizon.skySheet as Drawn, horizon.sky)
    // The film first shows when the athlete lifts the mask after the dive.
    if (horizon.glass) add(horizon.glass.film as Drawn, null)
    if (world.paneDrops && state.view === 2) add(world.paneDrops as unknown as Drawn, null)
    if (strata) {
      strata.prepare(world)
      for (const object of wet) add(object, strata.buffer)
      add(strata.soft.children[0] as Drawn, strata.mist)
      add(strata.sheet as Drawn, null)
    }
    ask()
  }
  get left() {
    return this.jobs.length
  }
  // Draw what the driver has linked since the last call. In a frame that
  // somebody sees, draw only so many. The driver works on by itself while
  // the land on the horizon is painted. What shows that land comes after it.
  step(most = Infinity) {
    const { renderer: r, horizon } = this.world, wet = horizon.paint && !horizon.paint(0)
    const land = ({ material }: Job) => wet && Object.values(material.uniforms ?? {}).some(({ value }) => value === horizon.image || value === horizon.outlook)
    const linked = ({ material }: Job) => {
      const { currentProgram } = r.properties.get(material) as { currentProgram?: { isReady(): boolean } }
      return !currentProgram || currentProgram.isReady()
    }
    const dry = wet ? this.jobs.filter(job => !land(job)) : this.jobs
    const ready = dry.filter(linked).slice(0, most)
    for (const job of ready) this.jobs.splice(this.jobs.indexOf(job), 1)
    this.build(ready)
    // Look after the driver every few milliseconds, until all it still has
    // to do is waiting for the land as well.
    if (wet) horizon.paint!(dry.length > ready.length ? 12 : Infinity)
  }
  // Everything that is left, in one go, for a scene that has to show at once.
  finish() {
    this.build(this.jobs.splice(0))
  }
  private build(jobs: Job[]) {
    const { renderer: r, camera } = this.world
    const { autoClear } = r, before = r.getRenderTarget()
    r.getViewport(this.port)
    r.autoClear = false
    try {
      for (const job of jobs) {
        r.setRenderTarget(job.target)
        if (!job.target) r.setViewport(0, 0, 3, 3)
        alone(job, () => r.render(job.object, camera))
      }
    } finally {
      r.autoClear = autoClear
      r.setRenderTarget(before)
      r.setViewport(this.port)
    }
  }
}
