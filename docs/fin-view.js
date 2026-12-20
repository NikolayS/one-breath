import * as T from './assets/three.module.min.js'
import { Monofin, layup } from './monofin.js'
import { coreShell, coreFittings } from './buoy.js'
import { faceShell, noseClip } from './hardware.js'
import { facePreview } from './eyewear.js'
import { sharedRenderer, releaseTree } from './scene.js'
import { vec, vertex } from './ocean.js'
import { clamp } from './engine.js'

// The shop renders the same mesh as a dive, with dry studio reflections.
const fragment =
  `
varying vec3 P,N;
varying vec2 vUv;
uniform vec3 base;
uniform float polish, blade;
` +
  layup +
  `
void main(){
  vec3 n=normalize(N), v=normalize(cameraPosition-P);
  if(dot(n,v)<0.) n=-n;
  vec3 r=reflect(-v,n);
  vec3 ink=blade>.5 ? laminatePaint(vUv,base) : base;
  float edge=pow(1.-clamp(dot(v,n),0.,1.),3.);
  float key=clamp(dot(n,normalize(vec3(-.58,1.,.82))),0.,1.);
  float silk=exp(-7.*pow(abs(r.y-.59+.21*r.x),2.));
  float strip=exp(-110.*pow(abs(r.x+.58),2.))*.69+exp(-85.*pow(abs(r.x-.86),2.))*.58;
  float window=exp(-40.*pow(abs(r.y-.89),2.))*.57;
  float shine=(.17*silk+.48*strip+window+.35*edge)*polish;
  vec3 lit=ink*(.55+.66*key)+vec3(.88,.94,1.)*shine;
  float contact=1.-.4*exp(-pow(abs((abs(vUv.x)-.067)/.078),2.)-pow(abs((vUv.y-.269)/.108),2.));
  gl_FragColor=vec4(lit*mix(1.,contact,blade),1.);
}`
function showroom(kit) {
  const scene = new T.Scene(),
    pivot = new T.Group()
  scene.add(pivot)
  const camera = new T.OrthographicCamera(-0.44, 0.44, 0.44, -0.44, 0.01, 30)
  camera.position.z = 4
  const materials = new Map()
  function finish(rgb, polish, accent, pro) {
    const key = [rgb, polish, accent, pro].join('-')
    if (!materials.has(key)) {
      materials.set(
        key,
        new T.ShaderMaterial({
          vertexShader: vertex,
          fragmentShader: fragment,
          side: T.DoubleSide,
          uniforms: {
            base: { value: vec(rgb) },
            polish: { value: polish },
            stripe: { value: vec(accent || 0) },
            race: { value: pro ? 1 : 0 },
            blade: { value: accent ? 1 : 0 },
          },
        }),
      )
    }
    return materials.get(key)
  }
  const fin = kit.showFloat || kit.showFace || kit.showClip ? null : new Monofin(
    pivot,
    { mat: (c, p) => finish(c, p), laminate: (c, a, pro) => finish(c, 0.56, a, pro) },
    kit,
    false,
  )
  if (fin) {
    fin.root.rotation.z = Math.PI
    fin.root.position.y = 0.365
  } else if (kit.showFace || kit.showClip) {
    const part = new T.Group()
    const sea = { mat: (hex, polish) => finish(hex, polish) }
    pivot.add(part)
    if (kit.showClip) {
      noseClip(part, sea, kit)
      part.position.set(0, -.703, -.184)
      pivot.scale.setScalar(11)
    } else {
      faceShell(part, sea, kit)
      part.position.set(0, -.723, -.070)
      pivot.scale.setScalar(2.86)
    }
  } else {
    const shell = new T.Mesh(coreShell(),finish(0xff651c,.35))
    shell.rotation.x=Math.PI/2
    shell.position.y=.014
    pivot.add(shell)
    const studioNet = new T.ShaderMaterial({
      vertexShader:vertex, side:T.DoubleSide,
      fragmentShader:`varying vec2 vUv;
        void main(){
          vec2 cell=62.*vUv;
          vec2 q=abs(fract(cell)-.5);
          float thread=smoothstep(.28,.42,max(q.x,q.y))*(1.-smoothstep(.32,.88,length(fwidth(cell))));
          float edge=smoothstep(.455,.47,length(vUv-.5));
          gl_FragColor=vec4((vec3(.061,.094,.119)+thread*.112)*(1.-.43*edge),1.);
        }`
    })
    coreFittings(pivot,pivot,finish(0x101727,.22),finish(0xa5b6cc,.89),{studioNet})
  }
  const back = new T.Mesh(
    new T.PlaneGeometry(8, 8),
    new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: `
      varying vec3 P;
      void main(){
        float falloff=length((P.xy-vec2(-.08,.12))*vec2(.87,1.));
        vec3 tone=mix(vec3(.79,.855,.88),vec3(.275,.369,.425),smoothstep(0.,.86,falloff));
        float shadow=exp(-dot(P.xy+vec2(.0,.25),P.xy+vec2(.0,.25))*11.);
        gl_FragColor=vec4(tone*(1.-.34*shadow),1.);
      }`,
    }),
  )
  back.position.z = -1
  scene.add(back)
  const renderer = sharedRenderer()
  return {
    draw(width, height, yaw, pitch, roll, phase, ratio) {
      const h = 0.438 * Math.max(1, height / width)
      const w = (h * width) / height
      Object.assign(camera, { left: -w, right: w, top: h, bottom: -h })
      camera.updateProjectionMatrix()
      if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
      if (
        renderer.domElement.width !== Math.floor(width * ratio) ||
        renderer.domElement.height !== Math.floor(height * ratio)
      )
        renderer.setSize(width, height, false)
      pivot.rotation.set(pitch, yaw, roll, 'YXZ')
      if (fin && phase !== undefined) fin.flex(phase, phase === null ? 0 : 0.97)
      renderer.render(scene, camera)
    },
    dispose() {
      releaseTree(scene)
      renderer.renderLists.dispose()
    },
  }
}

// Cache one catalogue view per model. Never borrow the shared canvas while a
// replay, fitting or dive is active.
const photos = new Map()
export function catalogue(host, items) {
  if (!host?.isConnected) return
  const canvas = sharedRenderer().domElement
  for (const g of items) {
    const slot = host.querySelector('[data-fin="' + g.id + '"]')
    if (!slot) continue
    if (!photos.has(g.id) && !canvas.isConnected) {
      const view = showroom({ ...facePreview(g), showFloat:g.s===10, finModel: g.model, finVariant: Number(g.id.split('-')[1]), fin: g.color })
      try {
        view.draw(448, 448, g.s===2 ? -.61 : -.22, g.s===10 ? .72 : g.s===6 ? .60 : 0.18, 0.095, undefined, 1)
        photos.set(g.id, canvas.toDataURL('image/webp', 0.93))
      } finally {
        view.dispose()
      }
    }
    if (photos.has(g.id)) slot.style.backgroundImage = 'url(' + photos.get(g.id) + ')'
  }
}

export function inspectFin(host, kit) {
  const view = showroom(kit),
    canvas = sharedRenderer().domElement
  host.prepend(canvas)
  const pitchFront = kit.showFloat ? .73 : kit.showClip ? .53 : kit.showFace ? .26 : 0
  let yaw = 0,
    pitch = pitchFront,
    grab,
    frame,
    flexing = false,
    start = 0
  function redraw(now) {
    const phase = flexing ? (now - start) * 0.0038 : null
    view.draw(
      host.clientWidth || 1,
      host.clientHeight || 1,
      yaw,
      pitch,
      0,
      phase,
      Math.min(2, devicePixelRatio || 1),
    )
  }
  function animate(now) {
    redraw(now)
    frame = requestAnimationFrame(animate)
  }
  const controls = host.nextElementSibling
  const select = (name) =>
    controls
      .querySelectorAll('button[data-angle]')
      .forEach((b) => b.setAttribute('aria-pressed', String(name === b.dataset.angle)))
  for (const button of controls.querySelectorAll('button[data-angle]')) {
    button.onclick = () => {
      const direction = button.dataset.angle
      yaw = kit.showFloat ? 0 : direction === 'side' ? -Math.PI * 0.48 : direction === 'back' ? Math.PI : 0
      pitch = direction === 'front' ? pitchFront : kit.showFloat && direction === 'back' ? -1.22 : 0
      select(direction)
      redraw(performance.now())
    }
  }
  const flex = controls.querySelector('[data-flex]')
  if (flex) flex.onclick = () => {
    flexing = !flexing
    flex.setAttribute('aria-pressed', String(flexing))
    cancelAnimationFrame(frame)
    if (flexing) {
      start = performance.now()
      if (Math.abs(Math.sin(yaw)) < 0.25) {
        yaw = -0.96
        select('')
      }
      animate(start)
    } else redraw(performance.now())
  }
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    grab = [e.clientX, e.clientY]
  }
  canvas.onpointermove = (e) => {
    if (!grab) return
    yaw += (e.clientX - grab[0]) * 0.014
    pitch = clamp(pitch + (e.clientY - grab[1]) * 0.011, -1.44, 1.44)
    grab = [e.clientX, e.clientY]
    select('')
    redraw(performance.now())
  }
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      () => {
        grab = null
      }
  const resize = new ResizeObserver(() => redraw(performance.now()))
  resize.observe(host)
  redraw(performance.now())
  return {
    destroy() {
      resize.disconnect()
      cancelAnimationFrame(frame)
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onlostpointercapture =
        canvas.onpointercancel =
        canvas.onpointerup =
          null
      canvas.remove()
      view.dispose()
    },
  }
}
