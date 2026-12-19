import * as T from './assets/three.module.min.js'
import { common, vertex, vec, mesh, cyl, group, line, ell, V, connect } from './ocean.js'
import { batch } from './hardware.js'
import { smooth } from './engine.js'

// Printed detail is shared around the four panels of the cover. The weave
// is filtered independently so it does not shimmer in the chase camera.
function printing() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.font = '900 italic 58px Arial, sans-serif'
  ctx.fillText('ONE BREATH', 533, 480)
  ctx.lineWidth = 7
  ctx.strokeStyle = '#fff'
  ctx.beginPath()
  ctx.arc(278, 458, 23, 0.17 * Math.PI, 1.83 * Math.PI)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(255, 459)
  ctx.bezierCurveTo(271, 441, 286, 476, 303, 455)
  ctx.stroke()
  ctx.fillRect(0, 411, 1024, 4)
  ctx.fillRect(0, 422, 1024, 1.6)
  for (let j = 0; j < 1024; j += 16) ctx.fillRect(j, 416, 10, 1.2)
  // Carrying webbing and double stitching where the grab line attaches.
  for (const x of [0, 1024]) {
    ctx.fillRect(x - 30, 0, 60, 512)
    for (const s of [-1, 1]) {
      ctx.fillRect(x + 35 * s, 0, 2, 512)
      for (let j = 0; j < 512; j += 8) ctx.fillRect(x + 43 * s, j, 1.6, 5)
    }
  }
  const print = new T.CanvasTexture(canvas)
  print.wrapS = T.RepeatWrapping
  print.anisotropy = 4
  return print
}

const nylon =
  common +
  `
varying vec3 P,N;
varying vec2 vUv;
uniform vec3 colour,palm,watch;
uniform sampler2D printTex;
void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-P),l=normalize(vec3(-.42,.83,.43));
 vec2 p=vec2(vUv.x*4.,vUv.y);
 // Shift the lettering on the grip panel clear of the rubber patch.
 // Keep webbing, stitching and the other three panels registered.
 float u=fract(-p.x);
 if(p.x>3. && p.y>.84 && u>.066 && u<.94)u=max(.065,u-.204);
 float ink=texture2D(printTex,vec2(u,1.-p.y)).r;
 vec2 fil=vUv*vec2(1792.,448.);
 float close=1.-smoothstep(.21,.73,length(fwidth(fil)));
 float weave=sin(6.28318*fil.x)*sin(6.28318*fil.y);
 float crumple=noise(p*vec2(62.,32.))*.034+.015*weave*close;
 float join=abs(fract(vUv.x*4.+.5)-.5);
 float crease=exp(-max(join-.033,0.)*28.)*.21;
 vec3 coat=mix(colour,vec3(.021,.058,.091),ink);
 float softLight=.51+.37*max(0.,dot(n,l))+.103*n.y;
 float glint=pow(max(0.,dot(n,normalize(v+l))),21.);
 float edge=pow(1.-abs(dot(v,n)),3.);
 vec3 result=coat*(.31+softLight+crumple-crease);
 result+=vec3(.83,.91,.99)*(.19*glint+.115*edge+crumple);
 // Contact shadow from the palm and forearm on the woven cover.
 vec3 arm=watch-palm;
 vec3 delta=P-palm;
 float alongArm=clamp(dot(delta,arm)/max(.0001,dot(arm,arm)),0.,1.);
 vec3 offset=delta-alongArm*arm;
 offset.y*=.69;
 float shadow=exp(-dot(offset,offset)*226.);
 float seam=1.-smoothstep(.015,.072,P.y);
 result*=1.-.61*shadow-.17*seam;
 result=mix(result,result*vec3(.58,.82,.90)+.28*caustic(P)*vec3(.63,.92,1.),smoothstep(.0,.115,-P.y));
 gl_FragColor=vec4(fogMix(result*(1.-.47*dusk),P),1.);
}`

// The grippy section follows both curvatures of the tube. Thicker beneath
// the palm, it tapers away just before the fingertips curl over the rim.
export function palmRestGeometry() {
  const g = new T.PlaneGeometry(1, 1, 28, 24)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2
    const v = p.getY(i) * 2
    const a = 2.119 - u * 0.126 * (1 - 0.11 * v ** 4)
    const b = 0.808 + v * 0.372 * (1 - 0.14 * u ** 4)
    const edge = Math.max(0, 1 - (u ** 6 + v ** 6))
    // Taper the ridges under the first knuckles and cut the thumb side
    // back so the thumb can rest against the tube alongside the pad.
    const support = smooth((v + 0.805) / 0.96)
    const thumb = smooth((u - 0.38) / 0.39) * (1 - smooth((v + 0.25) / 0.52))
    const ridge = 0.009 - 0.0011 * Math.cos(28 * v)
    const r = 0.153 + ridge * Math.sqrt(edge) * support * (1 - thumb)
    const radius = 0.465 + r * Math.sin(b)
    p.setXYZ(i, radius * Math.sin(a), 0.014 + r * Math.cos(b), radius * Math.cos(a))
  }
  g.computeVertexNormals()
  return g
}
export function flotation(r, world, black, metal) {
  const { sea, dive: d } = world
  const float = (world.buoy = group(r))
  const palm = (world.palm = V()),
    watch = (world.watch = V())
  const cover = new T.ShaderMaterial({
    uniforms: {
      ...sea.u,
      palm: { value: palm },
      watch: { value: watch },
      colour: { value: vec(d.gear.buoy || 0xff5527) },
      printTex: { value: printing() },
    },
    vertexShader: vertex,
    fragmentShader: nylon,
  })
  const skin = mesh(float, new T.TorusGeometry(0.465, 0.154, 40, 96), cover, 0, 0.014, 0)
  skin.rotation.x = Math.PI / 2
  const fittings = group(float)
  mesh(fittings, palmRestGeometry(), black)
  const lashings = group(r)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5
    const w = group(fittings, Math.cos(a) * 0.465, 0, Math.sin(a) * 0.465)
    w.rotation.y = -a
    const band = cyl(w, black, 0, 0.014, 0, 0.156, 0.043, 0.156, 40)
    band.rotation.x = Math.PI / 2
    // Webbing holds the straight leg of the D-ring. Let the curved section
    // lie down over the outside wall under its own weight.
    const point = (b, z, r = 0.161) => [r * Math.sin(b), 0.014 + r * Math.cos(b), z]
    const ring = [point(0.78, -0.023)]
    for (let j = 0; j <= 12; j++) {
      const phi = (Math.PI * j) / 12
      ring.push(point(0.93 + 0.137 * Math.sin(phi), -0.023 * Math.cos(phi)))
    }
    ring.push(point(0.78, 0.023))
    line(w, metal, 0.0035, ring, 22, 7)
    line(w, black, 0.006, [point(0.78,-0.024), point(0.78,0), point(0.78,0.024)], 5, 7)
    connect(cyl(lashings, black, 0, 0, 0, 0.009, 1), w.position, V(0, -0.52, 0))
  }
  for (const side of [-1, 1]) {
    const grip = []
    for (let j = 0; j < 16; j++) {
      const f = j / 15,
        a = side * (0.48 + 0.54 * f)
      grip.push([0.475 * Math.sin(a), 0.155 + 0.036 * Math.sin(f * Math.PI), 0.475 * Math.cos(a)])
    }
    line(fittings, black, 0.0135, grip, 18, 8)
    for (const p of [grip[0], grip.at(-1)]) {
      ell(fittings, black, ...p, 0.034, 0.019, 0.034, 12)
      ell(fittings, metal, p[0], p[1] + 0.019, p[2], 0.008, 0.003, 0.008, 8)
    }
  }
  // One draw each for the fittings and for the load-bearing lines.
  batch(fittings, sea)
  batch(lashings, sea)
}
