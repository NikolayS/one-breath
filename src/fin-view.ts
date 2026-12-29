import * as T from 'three'
import { Monofin, layup, patch, pocket, tarasPrint } from './monofin.ts'
import { Bifin } from './diver.ts'
import { coreShell, coreFittings } from './buoy.ts'
import { floatCover } from './float-fit.ts'
import { faceShell, noseClip } from './hardware.ts'
import { sharedRenderer, releaseTree } from './scene.ts'
import { vec, vertex } from './ocean.ts'
import { clamp } from './engine.ts'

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
  // The feathered edges of the light boxes move across the laminate
  // as the blade bends. Keep the weave fixed in blade space.
  float line = r.x+.25*r.y+.65*P.x-.20*P.y;
  float softbox=1.-smoothstep(.025,.46,abs(line+.38));
  float kick=1.-smoothstep(.014,.14,abs(line-.48));
  float sky=clamp(.32+.55*n.y+.12*v.y,0.,1.);
  float key=clamp(dot(n,normalize(vec3(-.58,1.,.82))),0.,1.);
  float silk=exp(-7.*pow(abs(r.y-.59+.21*r.x),2.));
  float strip=exp(-110.*pow(abs(r.x+.58),2.))*.69+exp(-85.*pow(abs(r.x-.86),2.))*.58;
  float window=exp(-40.*pow(abs(r.y-.89),2.))*.57;
  float shine=(.14*silk+.34*strip+window+.38*edge+.17*softbox+.12*kick)*polish;
  vec3 lit=ink*(.34+.68*key+.23*sky)+vec3(.88,.94,1.)*shine;
  float contact=1.-.62*exp(-pow(abs((abs(vUv.x)-.067)/.066),2.)-pow(abs((abs(vUv.y)-.248)/.096),2.));
  lit*=mix(1.,contact,blade);
  // Roll bright rubber smoothly into the highlights instead of clipping.
  vec3 excess=max(lit-.76,vec3(0.));
  gl_FragColor=vec4(min(lit,vec3(.76))+.24*(1.-exp(-excess/.24)),1.);
}`
// Once tilted, a corner can project the full diagonal of the blade across
// the viewer. Only back away when it would approach the frame. Fit the
// entire stroke so the zoom stays still during the flex demonstration.
export function frameHeight(aspect, yaw, pitch, flex) {
  const x = Math.abs(Math.cos(yaw)), z = Math.abs(Math.sin(yaw))
  const reach = .38 * (x + z * Math.abs(Math.sin(pitch))) +
    (flex ? .235 : .14) * z * Math.abs(Math.cos(pitch))
  return Math.max(.438, Math.max(.438, Math.min(.535, reach)) / aspect)
}
// Neutral full-foot training pocket for paired blades without a bespoke
// mould. Loft from the sole around the toe, over the instep and into a
// hollow collar. The centre of the ankle stays at the worn boot's origin.
function closedHeel(foot, side, mat) {
  const rubber = mat(0x141c24, .51), lining = mat(0x080f17, .18)
  // Back, toe, half width and height above the sloped sole in millimetres.
  const rings = [
    [92, 93, 1, 0], [-42, 253, 50, 1], [-53, 268, 55, 8],
    [-56, 266, 56, 25], [-55, 233, 55, 48], [-54, 146, 51, 75],
    [-53, 90, 48, 95], [-50, 83, 46, 99], [-45, 78, 41, 99],
    [-43, 76, 39, 94], [-44, 87, 40, 62], [-39, 100, 38, 28], [20, 21, 1, 12],
  ]
  function shell(t, u) {
    const a = u * Math.PI * 2, j = Math.min(Math.floor(t), rings.length - 2)
    const [rear, front, radius, h] = rings[j].map((n, i) => n + (rings[j+1][i] - n) * (t - j))
    const y = rear + (front - rear) * (.5 + .5 * Math.cos(a))
    const s = Math.sin(a)
    const x = radius * Math.sign(s) * Math.abs(s) ** .75 - side * Math.max(0, y - 135) * .045
    return [x * .001, y * .001, (h + .274 * y - 32) * .001]
  }
  patch(foot, rubber, 8, 48, (t, u) => shell(t * 8, u))
  patch(foot, lining, 4, 48, (t, u) => shell(8 + t * 4, u))
}
export function showroom(kit, renderer = sharedRenderer(), cutout = false) {
  const scene = new T.Scene(),
    pivot = new T.Group()
  scene.add(pivot)
  const camera = new T.OrthographicCamera(-0.44, 0.44, 0.44, -0.44, 0.01, 30)
  camera.position.z = 4
  const materials = new Map()
  function finish(rgb, polish, accent?, pro?, taras = false) {
    const key = [rgb, polish, accent, pro, taras].join('-')
    if (!materials.has(key)) {
      materials.set(
        key,
        new T.ShaderMaterial({
          defines: taras ? { TARAS: 1 } : {},
          vertexShader: vertex,
          fragmentShader: fragment,
          side: T.DoubleSide,
          uniforms: {
            ...(taras ? tarasPrint() : {}),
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
  const pair = []
  const fin = kit.showFloat || kit.showFace || kit.showClip || kit.showPair ? null : new Monofin(
    pivot,
    { mat: (c, p) => finish(c, p), laminate: (c, a, pro, taras) => finish(c, 0.56, a, pro, taras) },
    kit,
    false,
  )
  if (kit.showPair) {
    const mat = (c, p) => finish(c, p)
    const body = { kit, sea: { mat }, finTrim: mat(kit.fin, .52) }
    for (const side of [-1, 1]) {
      const foot = new T.Group()
      pivot.add(foot)
      const blade = new Bifin(body, foot)
      blade.flex(0, 0, 0)
      pair.push(blade)
      if (blade.fullHeel) closedHeel(foot, side, mat)
      else pocket(foot, side, mat, false, kit.bifinVariant === 25 ? 12 : 13, 0)
      foot.position.set(side * .10, (blade.length + (blade.fullHeel ? .05 : .10)) * .5, 0)
      foot.rotation.z = Math.PI + side * .04
    }
  } else if (fin) {
    fin.root.rotation.z = Math.PI
    fin.root.position.y = fin.object.geometry.boundingBox.max.y * .5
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
    const shell = new T.Mesh(coreShell(floatCover(kit)),finish(kit.buoy ?? 0xff651c,.35))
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
    coreFittings(pivot,pivot,finish(0x101727,.22),finish(0xa5b6cc,.89),{studioNet},floatCover(kit))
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
  back.visible = !cutout
  return {
    draw(width, height, yaw, pitch, roll, phase, ratio) {
      const h = kit.showPair ? (pair[0].fullHeel ? .55 : .51) * Math.max(1, height / width) :
        fin && !cutout ? frameHeight(width / height, yaw, pitch, phase != null) :
        .438 * Math.max(1, height / width)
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
      if (pair.length && phase !== undefined)
        pair.forEach((blade, i) => blade.flex((phase ?? 0) + i * Math.PI, phase === null ? 0 : .85, 0))
      renderer.render(scene, camera)
    },
    dispose() {
      releaseTree(scene)
      renderer.renderLists.dispose()
    },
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
