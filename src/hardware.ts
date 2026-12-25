import { skyCode } from './horizon.ts'
import { crystal, wristComputer } from './wrist-computer.ts'
import { logAt } from './drift.ts'
import { bandSegments, bandSides, strapMotion, tapeSection } from './strap.ts'
import { FLUID, MEMBRANE } from './eyewear.ts'
import * as T from 'three'
import { common, V, mesh, group, ell, line, cube, cyl } from './ocean.ts'
const { PI, sin, cos } = Math
const TAU = PI * 2
const vertex = `
attribute vec3 pigment;
attribute vec3 surface;
#ifdef COMPUTER
varying vec2 dial;
#endif
varying vec3 P,N,paint,finish;
void main(){
 P=(modelMatrix*vec4(position,1.)).xyz;
 N=mat3(modelMatrix)*normal;
 finish=surface; paint=pigment;
 #ifdef COMPUTER
 dial=vec2(position.y,-position.x)*1000.;
 #endif
 gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`
const fragment =
  common +
  crystal +
  `\n#ifdef GLASS\n` +
  skyCode +
  `\n#endif\n` +
  `
varying vec3 P,N,paint,finish;
uniform float worn;
void main(){
 float opacity=1.;
 vec3 n=normalize(N),v=normalize(cameraPosition-P);
 if(dot(n,v)<0.)n=-n;
 vec3 L=normalize(vec3(-.49,1.,.24)),r=reflect(-v,n);
 float nl=max(0.,dot(n,L));
 float edge=pow(1.-max(0.,dot(v,n)),3.);
 float focus=pow(max(0.,dot(r,L)),43.);
 float atSurface=exp(-depth*.046);
 vec3 light=mix(vec3(.64,.89,1.),tint,.24);
 vec3 result=paint*((.54+.22*n.y+.63*nl)*light+finish.y);
 result+=light*finish.x*(focus*.74+.32*edge+.154*max(0.,r.y));
 result+=light*caustic(P)*(.18+.45*nl)*atSurface*.82;
 if (cameraPosition.y>0.||mirrorPass>.5){
   float rim=pow(1.-max(0.,dot(v,n)),4.);
   float disc=pow(max(0.,dot(r,normalize(vec3(-.55,.78,.53)))),81.);
   result=paint*(vec3(.49,.56,.64)+.74*nl+.17*n.y+finish.y);
   result+=vec3(.69,.87,1.)*(rim*.48+.15*smoothstep(.35,.93,r.y)+.64*disc)*finish.x;
 }
 #ifdef COMPUTER
 float pixel=max(length(dFdx(dial)),length(dFdy(dial)));
 if(finish.z>9.5)result=readout(dial,r,edge,pixel);
 #endif
 #ifdef GLASS
 if(worn>0. && !gl_FrontFacing && finish.z<2.5)result*=1.-.6*worn;
 if(finish.z>2.5){
   // Mirrored diving glass. Reflection changes with the view, even in the
   // fitting room. Low-elevation light reads the bevel against the skirt.
   vec2 uv=r.xz*.87+.3;
   float water=texture2D(lightField,uv*1.45+t*.008).g;
   float glint=exp(-abs(r.y-.33)*18.);
   result*=.63;
   result+=vec3(.21,.86,.94)*(.12+.72*max(0.,r.y)+water*.4)+light*glint*.52;
   result+=vec3(.77,.49,.19)*pow(max(dot(r,normalize(vec3(.4,.53,.93))),0.),16.)*.74;
   if (loaded>.5 && P.y>-.015){
     vec3 land=panorama(forestRay(P,r));
     vec3 sea=mix(vec3(.038,.217,.255),vec3(.68,.906,.93),.15+water*.59+glint*.26);
     vec3 env=mix(sea,land,smoothstep(-.016,.012,r.y));
     vec3 metal=vec3(.43,.83,.92)+vec3(.43,.17,.03)*edge;
     result=env*metal*(.74+.18*edge)+vec3(.018,.07,.09)+.085*glint;
     result+=vec3(.6,.86,1.)*pow(max(0.,dot(r,normalize(vec3(-.46,.71,.51)))),142.);
   }
   // On the face the coating gives way to clear glass. Near the normal
   // the eyes show through, and the reflection closes in at an angle.
   if(worn>0.){
     // Under water the outer face of the lens hardly reflects at all.
     float facing=max(0.,dot(v,n)), aired=step(0.,cameraPosition.y);
     float mirror=mix(mix(.055,.11,aired),1.,pow(1.-facing,mix(5.,3.2,aired)));
     float bright=max(result.r,max(result.g,result.b));
     mirror=clamp(mirror+.34*aired*smoothstep(.72,1.05,bright),0.,1.);
     opacity=mix(1.,mirror,worn);
   }
 }
 #endif
 #if defined(WINDFALL) || defined(SCUTES)
   vec2 uv=P.xy+vec2(.32,.73)*P.z;
   float canopy=noise(uv*5.1+.027*t)+.39*noise(uv*22.6);
   float dapple=.73+.46*smoothstep(.55,.87,canopy);
   #ifdef WINDFALL
     float grain=noise(uv*vec2(11.,158.));
     float moss=noise(uv*73.)+.44*noise(uv*193.);
     result*=dapple*(.41+.68*grain+.47*moss);
     result+=.09*smoothstep(.82,1.39,moss)*vec3(.64,.83,.27)*max(.0,n.y);
     float shadow=1.-smoothstep(.21,.75,length(vec2(P.x-${logAt.x - 0.03},4.2*(P.z-${logAt.z}))));
     result*=1.-shadow*.55;
   #else
     vec2 row=uv*vec2(79.,113.)+.39*vec2(noise(uv*72.),noise(uv.yx*49.));
     row.x+=.5*mod(floor(row.y),2.);
     vec2 cell=fract(row)-.5;
     float seam=smoothstep(.35,.49,length(cell));
     float band=noise(vec2(uv.x*11.+.54*noise(uv*19.),uv.y*3.));
     result*=dapple*(.78-.13*seam+.32*noise(uv*69.)+.33*band);
     result+=.055*vec3(.91,.78,.22)*smoothstep(.48,.73,noise(uv*24.));
   #endif
 #endif
 result*= (1.-.48*fade)*(1.-.44*dusk);
 if(finish.z<-.5)result=mix(result,vec3(.93,.99,1.),torchSource.w);
 gl_FragColor=vec4(fogMix(result,P),opacity);
}`

// Merge static attachments in the coordinate system of their carrier into
// one indexed mesh. Normals are inverse-transpose transformed for oval parts.
export function batch(carrier, sea, select = (_part: T.Object3D) => true) {
  const parts = []
  carrier.updateWorldMatrix(true, true)
  carrier.traverse((o) => {
    if (o.isMesh && o.material.uniforms?.base && select(o)) parts.push(o)
  })
  if (parts.length === 0) return
  const invert = carrier.matrixWorld.clone().invert()
  const count = parts.reduce((v, o) => v + o.geometry.attributes.position.count, 0)
  const dst = new T.BufferGeometry()
  const attributes = ['position', 'normal', 'pigment', 'surface']
  for (const key of attributes) dst.setAttribute(key, new T.BufferAttribute(new Float32Array(3 * count), 3))
  const indices = [], panes = []
  let glass = false
  let computer = false
  let offset = 0
  const v = V()
  for (const part of parts) {
    const { position, normal } = part.geometry.attributes,
      m = new T.Matrix4().multiplyMatrices(invert, part.matrixWorld)
    const nm = new T.Matrix3().getNormalMatrix(m)
    const u = part.material.uniforms,
      c = u.base.value
    glass ||= u.pattern.value > 2.5
    const dial = !!part.userData.dial
    computer ||= dial
    const index = part.geometry.index, tone = part.geometry.attributes.tone
    for (let i = 0; i < position.count; i++) {
      const k = offset + i
      v.fromBufferAttribute(position, i).applyMatrix4(m)
      dst.attributes.position.setXYZ(k, v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyMatrix3(nm).normalize()
      dst.attributes.normal.setXYZ(k, v.x, v.y, v.z)
      const lit = tone ? tone.getX(i) : 1
      dst.attributes.pigment.setXYZ(k, c.r * lit, c.g * lit, c.b * lit)
      dst.attributes.surface.setXYZ(k, u.shine.value * lit, u.glow.value, dial ? 10 : u.pattern.value)
    }
    // Glass goes last, over the face and the frame that are already drawn.
    const into = u.pattern.value > 2.5 ? panes : indices
    if (index) for (let j = 0; j < index.count; j++) into.push(offset + index.getX(j))
    else for (let j = 0; j < position.count; j++) into.push(offset + j)
    offset += position.count
    part.removeFromParent()
    part.geometry.dispose()
  }
  dst.setIndex([...indices, ...panes])
  const m = new T.ShaderMaterial({
    uniforms: { ...sea.u, worn: { value: 0 } },
    defines: glass ? { GLASS: 1 } : computer ? { COMPUTER: 1 } : {},
    side: T.DoubleSide,
    vertexShader: vertex,
    fragmentShader: fragment,
    ...(glass && {
      blending: T.CustomBlending,
      blendSrc: T.SrcAlphaFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      blendSrcAlpha: T.OneFactor,
      blendDstAlpha: T.OneMinusSrcAlphaFactor,
    }),
  })
  m.userData.optical = glass
  // A new line fitting can be assembled after the rest of the kit.
  sea.shelfLight?.attach(m)
  return mesh(carrier, dst, m)
}

// Parts of the buckle are set into the skirt. Their backs lie inside the
// mask, where they should be as dark as the wall that they come through.
function shadeBack(part: T.Mesh, side: number) {
  const { normal } = part.geometry.attributes
  const tones = Array.from({ length: normal.count }, (_, i) =>
    1 - 0.86 * T.MathUtils.smoothstep(-side * normal.getX(i), -0.1, 0.5))
  part.geometry.setAttribute('tone', new T.Float32BufferAttribute(tones, 1))
}
function optical(g, sea, kit, side) {
  const compact = !!kit.optic
  const fluid = kit.optic === FLUID
  const membrane = kit.optic === MEMBRANE
  // Closed, swept frame with a flat brow and generous inward cut around
  // the nose pocket. Lens, silicone skirt and keeper share a common outline.
  const contour = compact ? [
      [.013, .003], [.018, .014], [.035, .018], [.052, .015],
      [.058, .007], [.057, -.006], [.046, -.015], [.030, -.017], [.017, -.011],
    ] : [
      [0.009, 0.009],
      [0.016, 0.022],
      [0.037, 0.025],
      [0.059, 0.022],
      [0.068, 0.012],
      [0.067, -0.007],
      [0.053, -0.02],
      [0.033, -0.026],
      [0.022, -0.024],
      [0.018, -0.013],
    ]
  const outline = new T.CatmullRomCurve3(
    contour.map(([x, y]) => V(side * (membrane ? .035 + (x - .035) * 1.1 : x),
      y * (fluid ? 1.1 : 1), 0)),
    true,
  )
  const center = compact ? V(side * .035, .738, .173) : V(side * .038, .74, .177)
  function lensPoint(t, scale, z) {
    const w = outline.getPoint(t)
    const x = (w.x - center.x) * scale + center.x
    const curve = membrane && z >= .006 ? .004 : x * x * 4.55
    return V(x, center.y + w.y * scale, center.z - curve + z)
  }
  function sweep(material, shape) {
    const pos = [],
      indices = [],
      n = 36
    for (let j = 0; j < shape.length; j++) {
      for (let i = 0; i < n; i++) {
        pos.push(...lensPoint(i / n, shape[j][0], shape[j][1]).toArray())
        if (j === 0) continue
        const k = n * j + i,
          next = n * j + ((i + 1) % n)
        // The outline runs the other way round on the mirrored side.
        if (side > 0) indices.push(k - n, k, next, next, next - n, k - n)
        else indices.push(k - n, next, k, next, k - n, next - n)
      }
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geo.setIndex(indices)
    geo.computeVertexNormals()
    mesh(g, geo, material)
  }
  const skirt = sea.mat(0x0b131a, 0.45),
    plastic = sea.mat(0x202e38, 0.66, 0.035)
  const glass = sea.mat(0x0c4b60, 1, 0.12, 3)
  sweep(skirt, membrane ? [
    [.92, -.032], [1.19, -.029], [1.21, -.023],
    [1.01, -.019], [1.16, -.014], [1.02, -.009], [1.15, -.004],
    [1.11, .003], [1.02, .01], [.94, .01],
  ] : [
    [0.92, -0.032],
    [1.18, -0.027],
    [1.15, -0.018],
    [1.11, 0.003],
    [1.02, 0.01],
    [0.94, 0.01],
  ])
  sweep(plastic, [
    [1.12, 0],
    [1.1, 0.007],
    [1.05, 0.012],
    [0.97, 0.013],
    [0.93, 0.011],
    [0.91, 0.006],
  ])
  sweep(sea.mat(kit.mask || 0x5aebf2, 0.83, 0.37), [
    [1.068, 0.0113],
    [1.05, 0.01245],
    [1.034, 0.01262],
  ])
  sweep(glass, fluid ? [
    [.94, .008], [.81, .013], [.57, .017], [.31, .020], [0, .021],
  ] : membrane ? [[.94, .009], [0, .009]] : [
    [0.94, 0.008],
    [0.79, 0.0097],
    [0.53, 0.011],
    [0.15, 0.0118],
    [0, 0.0119],
  ])
  // A pivot button on a rounded keeper. Both bands terminate inside
  // the same rubber tab, even when their free ends drop past the jaw.
  const x = compact ? .065 : .075, y = compact ? .735 : .736, z = compact ? .151 : .149
  const keeper = ell(g, skirt, side*x, y, z, .0055, compact ? .012 : .014, compact ? .011 : .014, 14)
  keeper.userData.keeper = true
  shadeBack(keeper, side)
  const rim = side*(x+.006)
  ell(g, plastic, rim, y, z, .0032, compact ? .008 : .010, compact ? .010 : .012, 12)
  cyl(g, skirt, side*(x+.009), y, z, .0055, .0016, .0055, 16).rotation.z = PI/2
  cyl(g, sea.mat(0x435863, .62), side*(x+.010), y, z, .0035, .0009, .0035, 16).rotation.z = PI/2
  if (!compact) {
    // The split strap passes through the ribbed release just aft of
    // the pivot. This short tab is rigid and travels with the frame.
    const tab = group(g, side*.076, y-.0017, z-.014)
    tab.rotation.y = -side*.19
    shadeBack(ell(tab, skirt, 0,0,0, .004,.013,.012, 12), side)
    cube(tab, plastic, side*.002,0,0, .004,.019,.012)
    for (const dz of [-.003,0,.003])
      ell(tab, skirt, side*.004,0,dz, .00086,.007,.00084, 8)
  }
}

function maskBands(g, sea, compact: boolean) {
  const skirt = sea.mat(0x1c252b, .34)
  // Half-width in mm from the buckle to the nape. Measured from the
  // hood mesh, leaving a straight run from the pivot to the temple.
  const profile = [73,75,77,79,81,84,86.6,88,86.8,83.4,78.7,72.5,64.6,55.6,46,35,24,12,0]
  // One continuous curve per band. Splitting the strap into left and
  // right halves left a slit and two different tangents at the nape.
  for (const bit of [-1, 1]) {
    const pts = []
    for (let j = -18; j <= 18; j++) {
      const i = 18 - Math.abs(j)
      const a = -.96 + (PI / 2 + .96)*i/18
      const hinge = Math.max(0, 1 - i/3) ** 2
      const z = .06 - .114*sin(a)
      const spread = T.MathUtils.smoothstep(.148-z, 0, .175)
      const temple = T.MathUtils.smoothstep(.105-z,0,.065)*T.MathUtils.smoothstep(z,-.04,.016)
      const x = .001*profile[i] - (bit>0 ? .00164 : -.00021)*temple
      const height = .734 + .012*spread + bit*(.006 + .012*spread) + .004*sin(PI*spread)
      const anchor = compact ? .735 + bit*.0045 : .736 + bit*.0057
      pts.push([
        Math.sign(j)*(x + hinge*((compact ? .067 : .073)-x)),
        height + hinge*(anchor-height),
        z - (bit < 0 ? .0026 : .001)*Math.max(0,sin(a))**3,
      ])
    }
    const strap = line(g, skirt, compact ? .0033 : .0052, pts, bandSegments, bandSides)
    tapeSection(strap, compact ? .0013 : .00175)
  }
}
// A soft, hollow skirt is narrow at the bridge and flares over the
// nostrils. Each ring follows its own width, depth and fore-aft offset.
function pocket(parent, material) {
  const rows = [
    // Height, half width, back and front
    [687, 6, 157, 174],
    [688, 14, 150, 184],
    [690, 20, 148, 190],
    [693, 22, 147, 194],
    [698, 21, 146, 196],
    [703, 19, 146, 197],
    [708, 16, 146, 196],
    [718, 13.9, 148, 193],
    [728, 12.9, 149, 190],
    [736, 12.9, 150, 189],
    [743, 13.5, 153, 188],
    [749, 13.7, 158, 188],
    [752, 12.6, 162, 186],
    [754, 10.6, 164, 183],
    [755, 6, 168, 180],
    [755.5, 0.3, 172, 173],
  ]
  const pts = [],
    tones = [],
    indices = [],
    n = 32
  for (let j = 0; j < rows.length; j++) {
    const [h, w, rear, front] = rows[j]
    const flare = Math.exp(-(((h - 696) / 8.7) ** 2))
    // Soft wells above the nostrils take the fingers during equalisation.
    const well = Math.exp(-(((h - 712) / 8) ** 2))
    for (let i = 0; i < n; i++) {
      const a = (TAU * i) / n,
        s = sin(a),
        c = cos(a)
      // A groove on either side parts the round tip from the nostrils.
      const groove = Math.exp(-(((Math.abs(s) - 0.56) / 0.22) ** 2))
      const trough = Math.max(c, 0) * (flare * (3.2 * s * s + 1.9 * groove) + 1.3 * well * groove)
      pts.push(
        0.001 * w * s * (1 + flare * 0.14 * c - 0.05 * well * s * s),
        0.001 * (h + flare * s * s * 1.8),
        0.001 * ((front + rear) * 0.5 + c * (front - rear) * 0.5 - trough),
      )
      // The wall beside the bridge lies in the shade of the mask.
      const inside = T.MathUtils.smoothstep(h, 716, 730) * (1 - T.MathUtils.smoothstep(c, 0.45, 0.9))
      tones.push(1 - 0.86 * inside)
      if (j > 0) {
        const k = j * n + i,
          l = j * n + ((i + 1) % n)
        indices.push(k - n, l - n, k, k, l - n, l)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pts, 3))
  geo.setAttribute('tone', new T.Float32BufferAttribute(tones, 1))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  mesh(parent, geo, material)
}
// The same geometry is used in the inspector and on the exposed nose.
// The pad surfaces cant inwards to meet the sides of the sculpted nostrils.
export function noseClip(parent, sea, kit) {
  const clip = group(parent)
  clip.name = 'Nose clip'
  const pad = sea.mat(0x172330, .28)
  const frame = sea.mat(kit.clip, .68, .065)
  const metal = sea.mat(0x9baab2, .87)
  const model = kit.clipModel
  for (const s of [-1, 1]) {
    const cushion = ell(clip, pad, s * .0185, .700, .171, .0045, .008, .008, 16)
    cushion.rotation.y = -s * .48
    ell(clip, frame, s * .0217, .700, .174, .0037, .0075, .0085, 14).rotation.y = -s * .48
    if (model) {
      line(clip, frame, .0035, [
        [s * .022, .700, .174], [s * .023, .701, .183],
        [s * .020, .703, .191], [s * .018, .703, .197],
      ], 10, 9)
      cube(clip, frame, s * .018, .703, .197, .009, .011, .009)
      for (const i of [-1, 0, 1])
        cube(clip, pad, s * .018, .703 + i * .0024, .2016, .006, .0007, .0008)
    }
  }
  if (model === 2) {
    for (const y of [.701, .705]) cyl(clip, metal, .003, y, .197, .0014, .061).rotation.z = PI / 2
    ell(clip, frame, .033, .703, .197, .002, .005, .003)
  } else if (model) {
    cube(clip, pad, .004, .703, .197, .060, .005, .004)
    for (let i = 0; i < 7; i++) cube(clip, metal, .024 + i * .0015, .7054, .197, .0006, .001, .004)
  } else {
    line(clip, frame, .0026, [
      [-.022,.700,.174], [-.021,.703,.186], [-.014,.709,.192], [0,.712,.193],
      [.014,.709,.192], [.021,.703,.186], [.022,.700,.174],
    ], 26, 9)
  }
  return clip
}

export function faceShell(shell, sea, kit) {
  optical(shell, sea, kit, -1)
  optical(shell, sea, kit, 1)
  maskBands(shell, sea, !!kit.optic)
  const dark = sea.mat(0x1b252e, 0.86)
  const hard = sea.mat(0x212f3d, 0.63)
  const trim = sea.mat(kit.mask || 0x42dad7, 0.65, 0.27)
  if (kit.optic) {
    line(shell, hard, .0027, [
      [-.016,.742,.181], [-.008,.744,.184], [0,.744,.185],
      [.008,.744,.184], [.016,.742,.181],
    ], 14, 8)
    return
  }
  pocket(shell, dark)
  line(
    shell,
    hard,
    0.0046,
    [
      [-0.017, 0.751, 0.182],
      [-0.008, 0.75, 0.187],
      [0, 0.748, 0.188],
      [0.008, 0.75, 0.187],
      [0.017, 0.751, 0.182],
    ],
    18,
    9,
  )
  line(
    shell,
    trim,
    0.00096,
    [
      [-0.012, 0.75, 0.191],
      [0, 0.748, 0.192],
      [0.012, 0.75, 0.191],
    ],
    12,
    7,
  )
}
// The open end faces aft when upright. Rolling forward takes it above
// the water. Build just once, and only for a diver actually using it.
export function fitSnorkel(body, amount) {
  if (!amount) {
    if (body.tube) body.tube.visible = false
    return
  }
  if (!body.tube) {
    const { sea, kit } = body
    const mount = body.tube = group(body.head)
    const soft = sea.mat(0x14212b, .46)
    const tube = sea.mat(kit.snorkelColor ?? 0x42dfd3, .52, .06)
    const lip = sea.mat(0xff913f, .54, .14)
    const high = kit.snorkelModel === 2 ? .176 : .151
    // A lookout keeps the J-tube on the strap. The mouthpiece hangs
    // beside the jaw so the tube stays fitted throughout the rendezvous.
    const path: [number, number, number][] = body.safety ? [
      [.063,.009,.132], [.067,-.012,.131], [.093,-.022,.118],
      [.113,.007,.092], [.113,.052,.055], [.111,.083,.018],
      [.111,.176,-.069], [.113,.26,-.198],
    ] : [
      [-.003,.027,.126], [-.002,.026,.164], [.024,.002,.173],
      [.079,.013,.138], [.107,.047,.082], [.111,.083,.018],
      [.111,.119,-.081], [.104,high,-.229],
    ]
    ell(mount, soft, ...path[0], .021,.011,.012)
    line(mount, soft, .011, path.slice(0,4), 16, 12)
    line(mount, tube, .013, path.slice(3), 24, 12)
    ell(mount, tube, ...path[3], .013,.013,.013)
    ell(mount, soft, .103,.083,.018, .026,.013,.017)
    const tip = body.snorkelTip = group(mount, ...path.at(-1))
    tip.quaternion.setFromUnitVectors(V(0,1,0), tip.position.clone().sub(V(...path.at(-2))).normalize())
    cyl(tip, lip, 0,-.022,0,.0135,.023)
    cyl(tip, soft, 0,-.006,0,.014,.009)
    mesh(tip, new T.TorusGeometry(.0115, .0023, 6, 20), tube).rotation.x = PI/2
    cyl(tip, sea.mat(0x04090c, .02), 0,-.001,0,.011,.001)
    batch(mount, sea)
  }
  const release = 1 - amount
  body.tube.visible = true
  body.tube.rotation.x = -1.03 * release
  body.tube.position.set(.21 * release, -.34 * release, .18 * release + .038 * sin(PI * release))
}

function headgear(body) {
  const { sea, kit } = body
  const head = body.head,
    origin = body.suit.bones.Head.start
  if (kit.optic && kit.clip) {
    // One clip throughout the dive. Its own pivot follows the nose, then
    // the fingertips and finally the cord, independent of the goggle strap.
    body.clipMount = group(body.root)
    body.noseClip = noseClip(body.clipMount, sea, kit)
    body.noseClip.position.set(0, -.703, -.195)
    batch(body.noseClip, sea)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(9 * 3), 3))
    body.clipCord = new T.Line(geo, new T.LineBasicMaterial({
      color: new T.Color(0x243343).convertLinearToSRGB(), transparent: true, opacity: .76, depthWrite: false,
    }))
    body.clipCord.frustumCulled = false
    body.root.add(body.clipCord)
  }
  body.facegear = group(head)
  const shell = group(body.facegear)
  faceShell(shell, sea, kit)
  if (!body.safety) {
    const elastic = (o) => o.userData.elastic
    const combined = batch(shell, sea, elastic)
    body.moveStrap = strapMotion(combined ? [combined] : shell.children.filter(elastic), origin)
  }
  const frame = batch(shell, sea)
  // The lens clears only while there is a face behind it.
  if (frame) (frame.material as T.ShaderMaterial).uniforms.worn = body.suit.uniforms.masked
  shell.position.copy(origin).negate()
  // Worn and hand-held versions share their material and geometry.
  if (!body.safety) {
    body.heldMask = body.facegear.clone()
    body.heldMask.visible = false
    body.root.add(body.heldMask)
  }
}
// Lower and upper edges of the tensioned strap. Radii in mm every 15°
// from the back to the front, measured over the moving suit. The back
// tapers much more than the sides. Build the fit once, before batching.
function strapProfile(height, lower, upper) {
  const rim = radii => new T.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => {
    const a = i * TAU / 24, r = (radii[i] ?? radii[24 - i]) * .001
    return V(r * sin(a), 0, -r * cos(a))
  }), true, 'catmullrom')
  const bottom = rim(lower), top = rim(upper)
  return (a, y, offset = 0) => {
    const t = T.MathUtils.euclideanModulo(a / TAU, 1)
    const p = bottom.getPoint(t).lerp(top.getPoint(t), .5 + y / height)
    return p.setLength(p.length() + offset).setY(y)
  }
}
const beltFit = strapProfile(.046,
  [125,132,142,148,156,162,165,165,158,141,130,124,121],
  [109,116,125,132,143,153,158,160,158,144,132,125,121])
const harnessFit = strapProfile(.033,
  [113,118,124,132,146,154,159,162,161,146,135,129,126],
  [109,113,119,126,137,147,154,157,155,142,134,129,125])

// The tibia, Achilles and outer ankle have different offsets from the
// leg axis. Use the full circumference here, with more room at the instep.
const ankleFit = strapProfile(.044,
  [49,51,48,43,40,38,37,39,42,47,54,59,58,54,49,46,42,38,37,37,38,39,42,44],
  [54,55,53,48,43,39,37,37,38,41,44,46,47,48,46,45,43,42,41,42,45,47,49,51])

function fittedBand(parent, material, fit, height, n = 72, edge?) {
  const h = height / 2
  // Round the rubber over at both edges and return it into the suit.
  // The waist strap spans the hollow of the lower back on a hard kick.
  const inset = fit === beltFit ? .021 : .012
  const profile = edge ?? [[-h,-inset],[-h,-.002],[.002-h,0],[h-.002,0],[h,-.002],[h,-inset]]
  const vertices = [], indices = []
  for (const [row, [y, offset]] of profile.entries()) {
    for (let i = 0; i < n; i++) {
      const v = fit(i * TAU / n, y, offset)
      vertices.push(v.x, v.y, v.z)
      if (!row) continue
      const a = row * n + i, b = row * n + (i + 1) % n
      indices.push(a-n, a, b, a-n, b, b-n)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return mesh(parent, geo, material)
}

// A rigid weight sits tangent to the rubber, including the slope across
// its width. Use the same contact surface for the quick release and eye.
function seat(parent, fit, a) {
  const mount = group(parent)
  const x = fit(a-.01, 0).sub(fit(a+.01, 0)).normalize()
  const up = fit(a, .01).sub(fit(a, -.01))
  const z = x.clone().cross(up).normalize()
  mount.position.copy(fit(a, 0))
  mount.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, z.clone().cross(x), z))
  return mount
}

function belt(body) {
  const { waist: g, kit, sea } = body
  if (kit.beltKg === 0) return // the CNF harness still uses the waist joint
  const strap = sea.mat(kit.belt || 0x101820, 0.4, 0.045)
  const steel = sea.mat(0xcbd1cc, 1, 0.27)
  const lead = sea.mat(0x424e58, .64)
  fittedBand(g, strap, beltFit, .046)
  const kg = kit.beltKg ?? 2
  const blocks = Math.min(6, Math.ceil(kg / 0.5))
  const depth = .006 + .022 * kg / blocks
  const outline = new T.Shape()
  outline.moveTo(-.029, -.023)
  outline.lineTo(.029, -.023)
  outline.lineTo(.029, .023)
  outline.lineTo(-.029, .023)
  outline.closePath()
  const weight = new T.ExtrudeGeometry(outline, {
    depth, bevelSegments: 2, bevelSize: .003, bevelThickness: .003,
  })
  for (let i = 0; i < blocks; i++) {
    const a = (i - (blocks - 1) / 2) * Math.min(0.776, 3.55 / blocks)
    const mount = seat(g, beltFit, a)
    mesh(mount, weight, lead, 0, 0, -.003)
    for (const s of [-1, 1]) cube(mount, strap, s * .022, 0, depth, .006, .044, .002)
  }
  const buckle = seat(g, beltFit, PI - .085)
  cube(buckle, steel, 0, 0, .003, .071, .041, .009)
  cube(buckle, strap, 0, 0, .008, .048, .025, .003)
  cube(buckle, steel, -.028, 0, .010, .007, .038, .006)
  for (let i = 0; i < 4; i++) {
    const p = beltFit(PI + .38 + .09 * i, 0)
    ell(g, lead, p.x, 0, p.z, .003, .003, .003, 8)
  }
  batch(g, sea)
}
function instruments(body) {
  const { sea, kit } = body
  const rubber = sea.mat(0x0a1018, 0.51),
    edge = sea.mat(0x516474, 0.93, 0.12)
  for (const arm of body.arms) {
    const carrier = arm.mount
    // Mount the screen on the back of the wrist. The screen has a raised
    // bezel, three buttons and a live, luminous depth readout.
    const cuff = cyl(
      carrier,
      arm.side < 0 ? sea.mat(kit.strap || 0x274153, 0.21, 0.035) : rubber,
      0,
      0,
      0,
      0.038,
      arm.side < 0 ? 0.043 : 0.025,
      0.04,
      24,
    )
    cuff.scale.z = arm.side < 0 ? .87 : .82
    if (arm.side > 0) {
      wristComputer(carrier, sea, kit.watch || 0xffc334)
    } else {
      // Rolled neoprene edges, a doubled webbing keeper and the small
      // stainless eye. These all share the existing hardware draw call.
      for (const s of [-1, 1]) {
        const radius = 0.039 - 0.001 * s
        const lip = cyl(carrier, rubber, 0, s * 0.0204, 0, radius + 0.0009, 0.004, radius + 0.0009)
        lip.scale.z = 0.88
        const welt = cyl(carrier, edge, 0, s * 0.015, 0, radius + 0.00044, 0.0015)
        welt.scale.z = 0.873
      }
      cube(carrier, rubber, -0.038, 0, 0, 0.011, 0.036, 0.018)
      cube(carrier, edge, -0.043, 0, 0, 0.006, 0.012, 0.024)
      const eye = mesh(carrier, new T.TorusGeometry(0.019, 0.003, 6, 14), edge, -0.04, 0, 0)
      eye.rotation.x = PI / 2
    }
    // Keep the opaque wrist fittings ahead of the skinned suit. The
    // cuff frequently leaves the first-person frustum on entry. Letting
    // that split the suit and blade draws causes a large first wet frame
    // on some drivers. The depth test still hides the far side of the band.
    const fitting = batch(carrier, sea)
    if (fitting) fitting.renderOrder = -1
  }
}
// The safety harness sits above the ballast belt. Its release and line
// eye move with the pelvis, independently of the breaststroke arm cycle.
function lineFitting(body, point) {
  const { sea, kit } = body
  const hip = point === 'waist'
  const mount = hip ? group(body.waist, 0, .057, 0) : group(body.root)
  const tape = sea.mat(kit.strap || 0x274153, .28, .04)
  const black = sea.mat(0x0b1520, .44)
  const steel = sea.mat(0xb9c8d2, 1, .19)
  const height = hip ? .033 : .044
  let keeper
  if (hip) {
    fittedBand(mount, tape, harnessFit, height)
    keeper = seat(mount, harnessFit, PI + .54)
  } else {
    fittedBand(mount, tape, ankleFit, height, 36)
    for (const side of [-1,1]) {
      const y = side * height / 2
      fittedBand(mount, black, ankleFit, height, 36, [
        [y-.002,-.007],[y-.001,.0015],[y+.001,.0015],[y+.002,-.007],
      ])
    }
    keeper = seat(mount, ankleFit, PI + .64)
  }
  cube(keeper, black, 0, 0, 0, .043, height + .005, .012)
  cube(keeper, steel, 0, 0, .007, .026, .016, .006)
  cube(keeper, tape, .019, -.008, .009, .011, .028, .003)
  const ring = mesh(keeper, new T.TorusGeometry(.014, .003, 7, 16), steel, 0, 0, .018)
  ring.rotation.x = PI / 2
  const eye = group(keeper, 0, 0, .032)
  batch(mount, sea)
  return { mount, eye }
}

const upShin = V(0, 1, 0)
const shinAxis = V()
export function fitLanyard(body, point) {
  const fittings = body.lineFittings
  if (point !== body.linePoint) {
    if (body.linePoint) fittings[body.linePoint].mount.visible = false
    body.linePoint = point
    if (!point) return
    const fitting = fittings[point] ??= lineFitting(body, point)
    fitting.mount.visible = true
  }
  if (point === 'waist' && body.suit) {
    // The harness lies above the compressed seat of the weight belt.
    // Take up slack as the foam thins, keeping the line eye on the band.
    const scale = 1 + 5 * (body.suit.uniforms.foamOffset.value - .004)
    fittings.waist.mount.scale.set(scale, 1, scale)
  }
  if (point === 'ankle') {
    // Follow the lower leg, not the foot which rotates as the toes point.
    const leg = body.legs[0]
    const mount = fittings.ankle.mount
    shinAxis.subVectors(leg.b, leg.c).normalize()
    mount.quaternion.setFromUnitVectors(upShin, shinAxis)
    mount.position.set(-.009, .068, -.006).applyQuaternion(mount.quaternion).add(leg.c)
    // The neoprene under the cuff thins on descent.
    const foam = body.suit.uniforms.foamOffset.value - .004
    mount.scale.set(1 + 22 * foam, 1, 1 + 17 * foam)
  }
}
function neckWeight({ neck, sea, kit }) {
  const kg = kit.neckKg ?? 2
  if (!kg) return
  const rubber = sea.mat(kit.collar, .47, .11)
  const trim = sea.mat(0x101d27, .35)
  // The ends dip down over the clavicles. Arch each side above the
  // deltoid so the collar stays visible with either arm overhead.
  const radius = .012 + .008 * Math.sqrt(kg / 5)
  const right = [
    [.036,-.037,-.069], [.066,-.022,-.055], [.084,-.008,-.030],
    [.089,-.005,.003], [.087,-.016,.036], [.076,-.040,.069], [.054,-.055,.086],
  ]
  const left = right.map(([x,y,z]) => [-x,y,z]).reverse()
  line(neck, rubber, radius, [...left, [0,-.040,-.069], ...right], 48, 10)
  for (const tip of [left[0], right.at(-1)]) ell(neck, rubber, tip[0], tip[1], tip[2], radius, radius, radius, 12)

  // A continuous padded spine carries the individual weights. Each
  // plate tilts with the local slope from the nape to the shoulder blades.
  const depth = [.074,.086,.096,.103,.108,.112,.113,.113]
  const links = Math.ceil(kg / .75)
  const outline = new T.Shape()
  outline.moveTo(-.033,-.007)
  outline.lineTo(.033,-.007)
  outline.quadraticCurveTo(.044,0,.033,.007)
  outline.lineTo(-.033,.007)
  outline.quadraticCurveTo(-.044,0,-.033,-.007)
  const plate = new T.ExtrudeGeometry(outline, {
    depth: radius * .58, bevelSize: .004, bevelThickness: .004, bevelSegments: 2, curveSegments: 4,
  })
  plate.rotateY(PI)
  for (let i = 0; i < links; i++) {
    const base = group(neck, 0, -.054 - .027*i, -depth[i])
    base.rotation.x = Math.atan((depth[i+1] - (depth[i-1] ?? .061)) / .054)
    base.scale.x = 1 - .065*i
    ell(base, trim, 0, 0, .001, .048, .021, .014, 12)
    mesh(base, plate, rubber, 0, 0, -.008)
  }
  batch(neck, sea)
}
export function accessories(body) {
  const { sea, kit } = body
  body.head = group(body.root)
  headgear(body)
  body.beltAt = V(0, .099, .030)
  body.waist = group(body.root)
  body.neck = group(body.root)
  belt(body)
  instruments(body)
  const mount = body.arms[0].mount
  body.lineFittings = { wrist: { mount, eye: group(mount, -.059, 0, 0) } }
  mount.visible = false
  if (kit.collar) neckWeight(body)
}
export function finBoot(leg, body) {
  const { sea, kit } = body,
    g = (leg.boot = group(leg.end))
  const black = sea.mat(0x101820, 0.63)
  const rib = sea.mat(0x242f36, 0.49)
  const pin = sea.mat(kit.fin || 0x4be7ea, 0.58, 0.18)
  const pocket = ell(g, black, 0, 0.126, 0.036, 0.056, 0.136, 0.039)
  pocket.rotation.x = 0.237
  ell(g, black, 0, 0.004, -0.012, 0.049, 0.068, 0.045)
  line(g, rib, 0.007, [
    [0.044, 0.048, 0.004],
    [0.04, 0.012, -0.023],
    [0, -0.011, -0.022],
    [-0.04, 0.012, -0.023],
    [-0.044, 0.048, 0.004],
  ])
  for (const s of [-1, 1]) {
    line(g, rib, 0.006, [
      [s * 0.039, 0.035, -0.007],
      [s * .052, .128, .019],
      [s * .048, .216, .043],
      [s * .039, .243, .051],
    ])
    line(g, pin, 0.0026, [
      [s * 0.036, 0.023, 0.016],
      [s * 0.051, 0.09, 0.039],
      [s * 0.054, 0.164, 0.049],
      [s * .046, .206, .045],
    ])
  }
  batch(g, sea)
}
