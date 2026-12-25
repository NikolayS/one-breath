// A graphics context that draws nothing and counts everything. The real
// scenes and the real renderer run on it, so the numbers don't depend on the
// load of the computer, on its driver or on a browser.
import { statSync } from 'node:fs'

export type Work = ReturnType<typeof counted>
const counted = () => ({
  programs: 0, pipelines: 0, draws: 0, triangles: 0, uploads: 0, uploadBytes: 0,
  // Bytes sent again to the same texture, in place of what it held.
  sentAgain: 0,
  // Draws that had to wait for a shader, and extensions asked for so late
  // that the browser first has to finish all the shaders in the works.
  waits: 0, late: [] as string[],
  // Draws since the page last asked for a pixel. They may still be queued.
  queued: 0,
  files: new Set<string>(), built: [] as string[],
})
export const work = counted()
export function restart() {
  Object.assign(work, counted())
}

const constants: Record<string, number> = {}
const pixels = (data: any, w: number, h: number) => data?.byteLength ?? (data?.width ?? w) * (data?.height ?? h) * 4

function context(canvas: object) {
  type Program = { shaders: string[], id: number, linked: boolean }
  type Target = { samples: number, formats: string }
  const pipelines = new Set<string>()
  const enabled = new Set<number>()
  let program: Program | null = null, target: Target | null = null, vertices: object | null = null, made = 0
  let next = 0x10000
  // Each name keeps a number of its own, apart from the few that code
  // compares against a literal.
  const known: Record<string, number> = { TRIANGLES: 4, TRIANGLE_STRIP: 5, POINTS: 0, LINES: 1, NO_ERROR: 0,
    DEPTH_BUFFER_BIT: 256, STENCIL_BUFFER_BIT: 1024, COLOR_BUFFER_BIT: 16384, TEXTURE0: 33984, VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632,
    FLOAT_VEC2: 35664, FLOAT_VEC3: 35665, FLOAT_VEC4: 35666, FLOAT_MAT4: 35676, FLOAT: 5126, SAMPLER_2D: 35678 }
  const layouts = new WeakMap<object, Map<number, string>>(), plain = new Map<number, string>()
  const layout = () => {
    if (!vertices) return plain
    if (!layouts.has(vertices)) layouts.set(vertices, new Map())
    return layouts.get(vertices)!
  }
  // The driver links one program for every few questions about its progress.
  const queue: Program[] = []
  let asked = 0
  const progress = (p: Program) => {
    if (++asked % 8 === 0 && queue.length) queue.shift()!.linked = true
    return p.linked
  }
  const draw = (mode: number, n: number, copies = 1) => {
    work.draws++
    work.queued++
    if (!program!.linked) {
      work.waits++
      for (const p of queue.splice(0, queue.indexOf(program!) + 1)) p.linked = true
    }
    work.triangles += mode === 4 ? n / 3 * copies : mode === 5 ? (n - 2) * copies : 0
    // What a driver has to build before it can draw: both shaders together
    // with the format of the target, blending and the shape of the vertices.
    const key = [program!.id, target ? target.samples + target.formats : 'canvas', enabled.has(gl.BLEND), enabled.has(gl.SAMPLE_ALPHA_TO_COVERAGE),
      [...layout()].sort((a, b) => a[0] - b[0]).join(' ')].join('|')
    if (pipelines.has(key)) return
    pipelines.add(key)
    work.pipelines++
    work.built.push(key)
  }
  // The attributes and textures that three.js asks about, from the source.
  // Plain numbers upload nothing worth counting, so no program admits to any.
  const declared = (p: Program, word: string) => [...new Set((word === 'uniform' ? p.shaders : p.shaders.slice(0, 1)).flatMap(s =>
    [...s.replace(/\/\/.*$/gm, '').matchAll(new RegExp('^\\s*' + word + '\\s+(?:highp |mediump |lowp )?(\\w+)\\s+([^;]+);', 'gm'))]
      .flatMap(([, type, names]) => names.split(',').map(name => type + ' ' + name.trim()))))]
  const active = (p: Program, word: string): string[] => (p as any)[word] ??= declared(p, word).filter(entry =>
    word !== 'uniform' || (entry.startsWith('sampler') && p.shaders.join().split(entry.split(' ')[1]).length > 2))
  const info = (entry: string) => {
    const [type, name] = entry.split(' '), size = Number(name.match(/\[\s*(\d+)/)?.[1] ?? 1)
    const types: Record<string, number> = { float: 5126, vec2: 35664, vec3: 35665, vec4: 35666, mat3: 35675, mat4: 35676,
      sampler2D: 35678, int: 5124, bool: 35670 }
    return { name: name.replace(/\[.*/, size > 1 ? '[0]' : ''), size, type: types[type] ?? 5126 }
  }
  let unit = 0
  const bound = new Map<number, object>(), sources = new WeakMap<object, WeakSet<object>>()
  const upload = (...a: any[]) => {
    const data = a.at(-1)
    if (!data || typeof data !== 'object') return
    work.uploads++
    const texture = bound.get(unit)!
    if (!sources.has(texture)) sources.set(texture, new WeakSet())
    if (sources.get(texture)!.has(data)) work.sentAgain += pixels(data, 0, 0)
    else work.uploadBytes += pixels(data, 0, 0)
    sources.get(texture)!.add(data)
  }
  const asking = new Set<string>()
  const calls: Record<string, (...a: any[]) => any> = {
    getContextAttributes: () => ({ antialias: true, alpha: false }),
    getExtension: name => {
      if (queue.length && !asking.has(name)) work.late.push(name)
      asking.add(name)
      return name === 'WEBGL_multisampled_render_to_texture' ? null : {}
    },
    getSupportedExtensions: () => [],
    getParameter: name => name === gl.VERSION ? 'WebGL 2.0' : name === gl.SHADING_LANGUAGE_VERSION ? 'WebGL GLSL ES 3.00' :
      name === gl.SCISSOR_BOX || name === gl.VIEWPORT ? [0, 0, 1, 1] :
      name === gl.MAX_TEXTURE_IMAGE_UNITS || name === gl.MAX_VERTEX_ATTRIBS ? 16 : 16384,
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    isContextLost: () => false, getError: () => 0,
    getProgramInfoLog: () => '', getShaderInfoLog: () => '', getShaderParameter: () => true,
    createShader: () => ({ source: '' }), shaderSource: (shader, source) => { shader.source = source },
    createProgram: () => ({ shaders: [], id: made++, linked: false }), attachShader: (p, shader) => p.shaders.push(shader.source),
    linkProgram: p => { work.programs++; queue.push(p) }, useProgram: p => { program = p },
    getProgramParameter: (p, name) => name === 0x91B1 ? progress(p) : name === gl.ACTIVE_UNIFORMS ? active(p, 'uniform').length :
      name === gl.ACTIVE_ATTRIBUTES ? active(p, 'attribute').length + active(p, 'in').length : true,
    getActiveUniform: (p, i) => info(active(p, 'uniform')[i]),
    getActiveAttrib: (p, i) => info([...active(p, 'attribute'), ...active(p, 'in')][i]),
    getUniformLocation: (_, name) => ({ name }),
    getAttribLocation: (p, name) => [...active(p, 'attribute'), ...active(p, 'in')].findIndex(entry => info(entry).name === name),
    createVertexArray: () => ({}), bindVertexArray: v => { vertices = v },
    enableVertexAttribArray: i => { layout().set(i, layout().get(i) ?? '') }, disableVertexAttribArray: i => { layout().delete(i) },
    vertexAttribPointer: (i, size, type, normal, stride) => { layout().set(i, [size, type, normal, stride].join()) },
    vertexAttribIPointer: (i, size, type, stride) => { layout().set(i, ['i', size, type, stride].join()) },
    enable: flag => { enabled.add(flag) }, disable: flag => { enabled.delete(flag) },
    createFramebuffer: () => ({ samples: 0, formats: '' }), checkFramebufferStatus: () => gl.FRAMEBUFFER_COMPLETE,
    bindFramebuffer: (_, f) => { target = f },
    renderbufferStorageMultisample: (_, samples) => { if (target) target.samples = samples },
    activeTexture: n => { unit = n }, bindTexture: (_, texture) => { bound.set(unit, texture) },
    texImage2D: upload, texSubImage2D: upload, texImage3D: upload, texSubImage3D: upload,
    drawArrays: (mode, _, n) => draw(mode, n), drawElements: (mode, n) => draw(mode, n),
    drawArraysInstanced: (mode, _, n, copies) => draw(mode, n, copies),
    drawElementsInstanced: (mode, n, _type, _start, copies) => draw(mode, n, copies),
    readPixels: () => { work.queued = 0 },
    fenceSync: () => ({}), clientWaitSync: () => gl.ALREADY_SIGNALED,
  }
  for (const name of ['Texture', 'Buffer', 'Renderbuffer', 'Sampler', 'Query']) calls['create' + name] = () => ({})
  const gl: any = new Proxy({ canvas, drawingBufferColorSpace: 'srgb' }, {
    get: (object: any, name) => {
      if (typeof name !== 'string' || name in object) return object[name]
      if (/^[A-Z][A-Z0-9_]*$/.test(name)) return constants[name] ??= known[name] ?? next++
      return object[name] = calls[name] ?? (() => undefined)
    },
  })
  return gl
}

// Just enough of a page for a scene to open: canvases, and photographs that
// arrive at once. Their size on disk counts as downloaded.
export function openPage(width: number, height: number, ratio: number) {
  const g = globalThis as any
  const element = (tag: string) => {
    const pen: any = new Proxy({}, { get: (_, name) => name === 'measureText' ? () => ({ width: 10 }) :
      name === 'getImageData' || name === 'createImageData' ? (...a: number[]) => {
        const [w, h] = a.slice(-2)
        return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }
      } : name === 'createLinearGradient' || name === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}, set: () => true })
    let gl: any
    const node: any = { tagName: tag, width: 1, height: 1, style: {}, classList: { add() {}, remove() {}, contains: () => false },
      setAttribute() {}, addEventListener() {}, removeEventListener() {}, append() {}, prepend() {}, remove() {},
      getContext: (kind: string) => kind === '2d' ? pen : gl ??= context(node) }
    return node
  }
  g.document = { createElement: element, createElementNS: (_: string, tag: string) => element(tag), querySelector: () => null, hidden: false }
  g.window = g
  g.self = g
  g.innerWidth = width
  g.innerHeight = height
  g.devicePixelRatio = ratio
  const waiting: (() => void)[] = []
  g.requestAnimationFrame = (f: () => void) => waiting.push(f)
  g.cancelAnimationFrame = () => {}
  g.ImageData = class { constructor(public width: number, public height: number) {} get data() { return new Uint8ClampedArray(4) } }
  g.Image = class { addEventListener() {} }
  g.createImageBitmap = async (file: { size: number[] }) => ({ width: file.size[0], height: file.size[1], close() {} })
  g.fetch = async (path: string) => {
    const file = import.meta.dir + '/../docs/' + path
    work.files.add(path)
    const head = new Uint8Array(await Bun.file(file).slice(0, 40).arrayBuffer())
    return { ok: true, blob: async () => ({ size: webpSize(head) }) }
  }
  const host = element('main')
  Object.assign(host, { id: 'game', clientWidth: width, clientHeight: height })
  // Let every photograph arrive and reach the GPU, one a frame.
  const settle = async () => {
    for (let quiet = 0; quiet < 3; quiet++) {
      await new Promise(done => setTimeout(done, 5))
      if (waiting.length) quiet = 0
      for (const f of waiting.splice(0)) f()
    }
  }
  return { host, settle }
}
export const downloaded = () => [...work.files].reduce((sum, path) => sum + statSync(import.meta.dir + '/../docs/' + path).size, 0)

function webpSize(b: Uint8Array): [number, number] {
  const kind = String.fromCharCode(...b.slice(12, 16)), at = (i: number) => b[i] | b[i + 1] << 8
  if (kind === 'VP8 ') return [at(26) & 0x3fff, at(28) & 0x3fff]
  if (kind === 'VP8L') return [1 + (at(21) & 0x3fff), 1 + ((b[22] >> 6 | b[23] << 2 | (b[24] & 15) << 10) & 0x3fff)]
  return [1 + (at(24) | b[26] << 16), 1 + (at(27) | b[29] << 16)]
}
