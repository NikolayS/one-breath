// Printed on both sides, readable when a replay moves behind the rope.
import * as T from 'three'
import { common, vertex, mesh } from './ocean.ts'

export function printed(sea, canvas) {
  const ink = new T.CanvasTexture(canvas)
  ink.anisotropy = 4
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { ...sea.u, ink: { value: ink } },
    vertexShader: vertex,
    fragmentShader:
      common +
      `
    varying vec3 P,N;
    varying vec2 vUv;
    uniform sampler2D ink;
    void main(){
      vec3 n=normalize(N);
      vec2 uv=vec2(gl_FrontFacing?vUv.x:1.-vUv.x,vUv.y);
      vec3 base=texture2D(ink,uv).rgb;
      vec3 v=normalize(cameraPosition-P);
      if(dot(v,n)<0.)n=-n;
      vec3 l=normalize(vec3(-.49,.86,.37));
      float lambert=.74+.29*max(0.,dot(n,l));
      float edge=pow(1.-abs(dot(n,v)),3.);
      vec3 c=base*lambert+.08*edge+.16*pow(max(0.,dot(normalize(l+v),n)),35.);
      if(P.y<.0) c*=mix(vec3(.81,.95,1.),vec3(.36,.68,.92),fade)*(.82+.48*caustic(P));
      c*=1.-.68*dusk;
      // The dark takes the daylight off a print, not its paint. Under a
      // cloud only the diver's own torch is left to find the plate with.
      if(shroud.w>0.)ownLight=.3*dusk*torchIrradiance(P)*base*vec3(1.,.97,.92);
      gl_FragColor=vec4(fogMix(c,P),1.);
    }`,
  })
}
export function markerStrip() {
  // Pivot around the binding so even an oblique marker stays attached.
  return new T.PlaneGeometry(.21, .082).translate(.108, 0, 0)
}
export function drawLabel(root, sea, text, x, y, z) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 100
  const g = canvas.getContext('2d')
  g.fillStyle = '#eefbff'
  g.fillRect(0, 0, 256, 100)
  g.fillStyle = '#09253c'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = 'bold 68px Arial'
  g.fillText(text, 128, 53)
  return mesh(root, markerStrip(), printed(sea, canvas), x, y, z)
}

export function plateFace(parent, sea) {
  // Matte polymer rather than a light source. Use the same wet ink
  // shader and mipmaps as the tags so small details fade with distance.
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#87999e'
  ctx.fillRect(0, 0, 256, 256)
  function disk(x, y, radius, color) {
    ctx.beginPath()
    ctx.arc(x, y, radius, 0, 2 * Math.PI)
    ctx.fillStyle = color
    ctx.fill()
  }
  disk(128, 128, 126, '#e4e3d7')
  disk(128, 128, 121, '#84969a')
  disk(128, 128, 119, '#cecfc4')
  // Eight tag seats and the compression fitting at the centre.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4
    const x = 128 + 102 * Math.sin(a), y = 128 + 102 * Math.cos(a)
    disk(x, y, 12, '#a6aaa5')
    disk(x, y, 8, '#606966')
    const boltX = 128 + 79 * Math.sin(a + Math.PI / 8)
    const boltY = 128 + 79 * Math.cos(a + Math.PI / 8)
    disk(boltX, boltY, 4, '#586267')
    disk(boltX, boltY - 1, 2, '#dbe2db')
  }
  disk(128, 128, 38, '#b9bdb4')
  disk(128, 128, 33, '#6f848a')
  disk(128, 128, 29, '#c0cbc6')
  disk(128, 128, 23, '#374442')
  const g = new T.CylinderGeometry(.284, .28, .023, 64)
  const { position, uv } = g.attributes
  for (let i = 0; i < position.count; i++)
    uv.setXY(i, .5 + position.getX(i) / .568, .5 - position.getZ(i) / .568)
  return mesh(parent, g, printed(sea, canvas), 0, 0, 0)
}

export function plateTags(parent, sea, depth) {
  const cut = new T.Shape()
  const x = 0.034,
    y = 0.069,
    r = 0.009
  cut.moveTo(-x + r, -y)
  cut.lineTo(x - r, -y)
  cut.quadraticCurveTo(x, -y, x, -y + r)
  cut.lineTo(x, y - r)
  cut.quadraticCurveTo(x, y, x - r, y)
  cut.lineTo(-x + r, y)
  cut.quadraticCurveTo(-x, y, -x, y - r)
  cut.lineTo(-x, -y + r)
  cut.quadraticCurveTo(-x, -y, -x + r, -y)
  const eye = new T.Path()
  eye.absarc(0, 0.053, 0.0045, 0, Math.PI * 2, true)
  cut.holes.push(eye)
  const g = new T.ExtrudeGeometry(cut, {
    depth: 0.0035,
    steps: 1,
    bevelSegments: 2,
    bevelSize: 0.0009,
    bevelThickness: 0.001,
    curveSegments: 6,
  })
  g.translate(0, 0, -0.00175)
  const { position: p, uv } = g.attributes
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / 0.07
    uv.setXY(i, 0.5 + (p.getZ(i) < 0 ? -u : u), 0.5 + p.getY(i) / 0.14)
    p.setZ(i, p.getZ(i) + u * u * 0.005)
  }
  g.computeVertexNormals()
  function face(fill) {
    const canvas = document.createElement('canvas')
    canvas.width = 192
    canvas.height = 384
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, 192, 384)
    ctx.fillStyle = ctx.strokeStyle = '#102234'
    ctx.textAlign = 'center'
    ctx.lineWidth = 5
    ctx.beginPath()
    ctx.arc(96, 46, 19, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillRect(0, 94, 192, 6)
    ctx.fillRect(0, 262, 192, 5)
    ctx.font = '900 114px Arial'
    ctx.fillText(depth, 96, 224, 163)
    ctx.font = 'bold italic 21px Arial'
    ctx.fillText('ONE BREATH', 96, 314, 164)
    ctx.fillRect(0, 349, 192, 15)
    return printed(sea, canvas)
  }
  // Only the removable tag needs its own visibility state. The remaining
  // seven share a single draw and use the same model as the main tag.
  const main = mesh(parent, g, face('#ff7432'), 0, .064, .227)
  main.rotation.set(.12, 0, 0, 'YXZ')
  const spares = new T.InstancedMesh(g, face('#fbf8df'), 7)
  const holder = new T.Object3D()
  for (let i = 1; i < 8; i++) {
    const a = i * Math.PI / 4
    holder.position.set(Math.sin(a) * .227, .064, Math.cos(a) * .227)
    holder.rotation.set(.12, a, .2 * Math.sin(a), 'YXZ')
    holder.updateMatrix()
    spares.setMatrixAt(i - 1, holder.matrix)
  }
  parent.add(spares)
  return main
}
