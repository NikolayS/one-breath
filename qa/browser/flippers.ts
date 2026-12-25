import * as T from 'three'
import { seaLion } from '../../src/sea-lion.ts'

// The CPU mesh has outstretched flippers. Read back the actual animated
// positions before rasterization so a change to the shader is tested too.
function measure(low: boolean) {
  const scene = new T.Scene()
  const swim = seaLion({ scene, low, sea: { u: {} } })
  const mesh = scene.children[0] as T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  const defines = Object.entries(mesh.material.defines).map(([name, value]) => `#define ${name} ${value}\n`).join('')
  const { position, normal, coat, flipper, skin } = mesh.geometry.attributes
  const gl = document.createElement('canvas').getContext('webgl2')
  if (!gl) throw Error('WebGL 2 required')
  const program = gl.createProgram()
  function attach(type: number, source: string) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, '#version 300 es\nprecision highp float;\n' + source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  attach(gl.VERTEX_SHADER, `
    #define attribute in
    #define varying out
    in vec3 position,normal;
    const mat4 modelMatrix=mat4(1.),viewMatrix=mat4(1.),projectionMatrix=mat4(1.);
    const mat3 normalMatrix=mat3(1.);
    const vec3 cameraPosition=vec3(0.,0.,9.);
    ${defines}
    ${mesh.material.vertexShader}`)
  attach(gl.FRAGMENT_SHADER, 'out vec4 colour;void main(){colour=vec4(1.);}')
  gl.transformFeedbackVaryings(program, ['P'], gl.INTERLEAVED_ATTRIBS)
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  for (const [name, attr] of Object.entries({ position, normal, coat, flipper, skin })) {
    const slot = gl.getAttribLocation(program, name)
    if (slot < 0) continue
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, attr.array, gl.STATIC_DRAW)
    gl.enableVertexAttribArray(slot)
    gl.vertexAttribPointer(slot, attr.itemSize, gl.FLOAT, false, 0, 0)
  }
  const capture = gl.createBuffer(), points = new Float32Array(position.count * 3)
  gl.bindBuffer(gl.TRANSFORM_FEEDBACK_BUFFER, capture)
  gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, points.byteLength, gl.STREAM_READ)
  gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, capture)
  gl.enable(gl.RASTERIZER_DISCARD)
  const time = gl.getUniformLocation(program, 't')
  const spine = gl.getUniformLocation(program, 'spine'), effort = gl.getUniformLocation(program, 'effort')
  const breath = gl.getUniformLocation(program, 'breath')
  if (!spine || !effort || !breath) throw Error('Missing spine, stroke or breath')

  // Ring centres and maximum radii give a conservative approximation
  // of the chest and belly. The neck and hind feet are outside the glide.
  const rings = new Map<number, number[]>()
  const tips: number[][] = [[], []]
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), fin = flipper.getX(i)
    if (!fin && x < .4) {
      if (!rings.has(x)) rings.set(x, [])
      rings.get(x).push(i)
    }
    if (Math.abs(fin) === 1 && flipper.getY(i) === 1) tips[fin > 0 ? 1 : 0].push(i)
  }
  if (rings.size < 10 || tips.some(group => !group.length)) throw Error('Missing rings or flippers')
  const point = new T.Vector3()
  function centre(ids: number[]) {
    const sum = new T.Vector3()
    for (const i of ids) sum.add(point.fromArray(points, i*3))
    return sum.divideScalar(ids.length)
  }
  let samples = 0, closest = Infinity
  for (let frame = 0; frame < 320; frame++) {
    const t = frame / 10, phase = (.392*t+.69-.036) % 1
    if (phase < .605 || phase > .985) continue
    // The spine and stroke come from the same per-frame update as the game.
    swim(t, 6)
    if (!mesh.visible) throw Error('Sea lion out of range')
    gl.uniform1f(time, t)
    gl.uniform4fv(spine, mesh.material.uniforms.spine.value)
    gl.uniform4fv(effort, mesh.material.uniforms.effort.value.toArray())
    // The chest swells with the breath, and skin gathers round the arms.
    gl.uniform3fv(breath, mesh.material.uniforms.breath.value.toArray())
    gl.beginTransformFeedback(gl.POINTS)
    gl.drawArrays(gl.POINTS, 0, position.count)
    gl.endTransformFeedback()
    gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, points)
    const trunk = Array.from(rings.values(), ids => {
      const origin = centre(ids)
      return { origin, radius: Math.max(...ids.map(i => origin.distanceTo(point.fromArray(points, i*3)))) }
    })
    for (const ids of tips) {
      const tip = centre(ids)
      for (let i = 1; i < trunk.length; i++) {
        const a = trunk[i-1], b = trunk[i]
        for (let k = 0; k <= 8; k++) {
          point.lerpVectors(a.origin, b.origin, k/8)
          closest = Math.min(closest, point.distanceTo(tip) - T.MathUtils.lerp(a.radius, b.radius, k/8))
        }
      }
      samples++
    }
  }
  if (gl.getError() !== gl.NO_ERROR || !Number.isFinite(closest) || closest < .02)
    throw Error('Check the gliding tips at ' + Math.round(closest * 1000) + ' mm')
  return (low ? 'Low' : 'High') + ' · ' + samples + ' tip samples · closest gap ' + (closest * 1000).toFixed(1) + ' mm'
}

const output = document.querySelector('p')
try {
  output.textContent = 'PASS · ' + [measure(true), measure(false)].join(' / ')
} catch (err) {
  output.textContent = 'FAIL · ' + err
  throw err
}
