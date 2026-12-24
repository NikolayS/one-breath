import * as T from 'three'
import { common, V, vec } from './ocean.ts'
const { PI, sin, cos } = Math
const tau = 2 * PI

// Local +X points to the nose, +Y is dorsal. The rings, whisker follicles,
// ear flaps, eyes and flexible webbing share a single draw and skinning pass.
function build(low, seal) {
  const points = [],
    skin = [],
    rig = [],
    triangles = []
  function rings(rows, sides, point, fin = 0) {
    for (let j = 0; j <= rows; j++) {
      const start = points.length / 3
      for (let k = 0; k < sides; k++) {
        const [x, y, z, c] = point(j / rows, (tau * k) / sides, j)
        // Harbor seals have a rounded head and a short, broad muzzle.
        if (seal) {
          const muzzle = x < 0.615 ? x : 0.615 + 0.798 * (x - 0.615)
          const face = 1 + 0.31 * Math.exp(-((x - 0.671) ** 2) / 0.017)
          points.push(0.95 * muzzle, 1.07 * y * face, 1.07 * z * face)
        } else points.push(x, y, z)
        skin.push(c.r, c.g, c.b)
        rig.push(fin, j / rows)
        const a = start + k,
          b = start + ((k + 1) % sides)
        if (j) triangles.push(a - sides, b - sides, a, a, b - sides, b)
      }
    }
  }
  const tawny = vec(seal ? 0x8b8880 : 0x7b5639),
    chest = vec(seal ? 0xf2e8cb : 0xc9a474),
    belly = vec(seal ? 0xdcd4bd : 0xa5855f),
    dark = vec(0x211d19)
  const wing = vec(seal ? 0x554f47 : 0x4b392b),
    iris = vec(0x100e0d),
    sparkle = vec(0xc2cdca)
  // Metres along the spine, centre height, lateral and vertical radii.
  const outline = [
    [-0.672, -0.008, 0.004, 0.006],
    [-0.645, -0.008, 0.045, 0.044],
    [-0.569, -0.001, 0.078, 0.078],
    [-0.489, 0.002, 0.103, 0.102],
    [-0.404, 0.006, 0.127, 0.126],
    [-0.284, 0.006, 0.149, 0.15],
    [-0.154, 0.003, 0.171, 0.177],
    [-0.012, 0.001, 0.181, 0.194],
    [0.107, 0.001, 0.179, 0.19],
    [0.196, 0.001, 0.161, 0.178],
    [0.266, 0.002, 0.144, 0.159],
    [0.346, 0.008, 0.119, 0.135],
    [0.443, 0.018, 0.102, 0.112],
    [0.515, 0.023, 0.094, 0.102],
    [0.56, 0.023, 0.09, 0.094],
    [0.6, 0.025, 0.092, 0.096],
    [0.642, 0.026, 0.09, 0.094],
    [0.675, 0.026, 0.086, 0.086],
    [0.704, 0.021, 0.079, 0.071],
    [0.733, 0.011, 0.064, 0.053],
    [0.749, 0.004, 0.055, 0.043],
    [0.779, 0.002, 0.046, 0.039],
    [0.809, 0.004, 0.035, 0.032],
    [0.821, 0.006, 0.022, 0.019],
    [0.825, 0.007, 0.006, 0.007],
  ]
  rings(outline.length - 1, low ? 14 : 24, (_, a, j) => {
    const [x, y, w, h] = outline[j]
    const pale = x > 0.65 ? chest : belly
    const c = tawny.clone().lerp(pale, Math.max(0, 0.18 - 0.59 * cos(a)))
    const neck = seal ? 1 + 0.138 * Math.exp(-((x - 0.381) ** 2) / 0.023) : 1
    return [x, y + h * cos(a) * neck, w * sin(a) * neck, c]
  })
  function detail(x, y, z, a, b, c, dye, n = low ? 5 : 8) {
    rings(n, 2 * n, (u, t) => {
      const dome = sin(u * PI)
      return [x - a * cos(u * PI), y + b * dome * cos(t), z + c * dome * sin(t), dye]
    })
  }
  detail(0.816, 0.019, 0, 0.019, 0.014, 0.034, dark)
  for (const side of [-1, 1]) {
    if (seal) {
      detail(0.702, 0.037, side * 0.068, 0.038, 0.027, 0.012, chest)
      detail(0.706, 0.038, side * 0.074, 0.023, 0.018, 0.012, dark)
      detail(0.604, 0.032, side * 0.087, 0.007, 0.011, 0.004, dark, 3)
    }
    detail(0.708, 0.04, side * 0.071, 0.017, 0.016, 0.011, dark)
    detail(0.712, 0.039, side * 0.076, 0.013, 0.013, 0.009, iris)
    detail(0.716, 0.045, side * 0.083, 0.0027, 0.0027, 0.0027, sparkle, 3)
    detail(0.79, -0.004, side * 0.023, 0.034, 0.022, 0.026, chest)
    if (!seal) {
      detail(0.601, 0.033, side * 0.091, 0.029, 0.014, 0.011, wing)
      detail(0.604, 0.037, side * 0.098, 0.018, 0.008, 0.006, dark)
    }
    detail(0.769, -0.019, side * 0.042, 0.044, 0.0024, 0.0019, dark, 4)
    // Paired tapered vibrissae grow from the sides of the muzzle.
    for (let i = 0; i < (low ? 4 : 10); i++) {
      const tilt = (i - 4.5) * 0.088
      rings(4, 3, (u, t) => {
        const thickness = 0.00134 * (1 - 0.88 * u)
        return [
          0.798 + 0.005 * sin(i * 13) - u * (0.064 + 0.005 * i) + thickness * cos(t),
          0.003 + tilt * (0.032 + 0.118 * u) - 0.018 * u * u + thickness * sin(t),
          side * (0.04 + 0.124 * u - 0.023 * u * u),
          belly,
        ]
      })
    }
    // Sea lion foreflippers start spread. The seal has much shorter
    // foreflippers tucked against the sides, used mainly for steering.
    rings(
      low ? 10 : 18,
      low ? 6 : 10,
      (u, t) => {
        const chord = 0.11 * (0.68 + 0.42 * sin(u * PI)) * (1 - 0.45 * u) * Math.pow(1.001 - u, 0.28)
        if (seal)
          return [
            0.288 - 0.153 * u - 0.056 * u * u + 0.69 * chord * cos(t),
            -0.042 - 0.161 * u + 0.42 * chord * cos(t) + 0.017 * sin(t),
            side * (0.12 + 0.197 * u + 0.029 * (1 - 0.8 * u) * sin(t)),
            wing.clone().lerp(belly, Math.max(0, 0.59 - 0.63 * u)),
          ]
        const x = 0.192 - 0.154 * u * u + chord * cos(t)
        const y = -0.034 + 0.035 * (1 - 0.94 * u) * sin(t)
        const z = side * (0.121 + 0.527 * u)
        const c = wing.clone().lerp(tawny, Math.max(0, 0.84 - 2.39 * u))
        return [x, y, z, c]
      },
      side,
    )
    // Trailing feet taper from the pelvis into a shallow, lobed edge.
    rings(
      12,
      low ? 10 : 22,
      (u, t) => {
        const edge = Math.max(0, 1 - (1 - u) * 9)
        const toe = 0.021 * edge * cos(4 * PI * sin(t))
        const width = (0.042 + 0.038 * sin(PI * u * 0.73)) * (1 - 0.44 * edge)
        if (seal)
          return [
            -0.549 - 0.346 * u + toe - 0.051 * edge * Math.abs(sin(t)),
            (0.046 - 0.043 * u) * cos(t) + 0.122 * u * sin(t),
            side * (0.039 + 0.047 * u) + width * 0.65 * sin(t),
            wing,
          ]
        return [
          -0.553 - 0.385 * u + toe,
          -0.008 + (0.056 - 0.055 * u) * cos(t) + 0.025 * u * u,
          side * (0.037 + 0.081 * u) + width * sin(t),
          wing.clone().lerp(tawny, Math.max(0, 0.82 - 1.65 * u)),
        ]
      },
      side * 2,
    )
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('coat', new T.Float32BufferAttribute(skin, 3))
  geometry.setAttribute('flipper', new T.Float32BufferAttribute(rig, 2))
  geometry.setIndex(triangles)
  geometry.computeVertexNormals()
  geometry.boundingSphere = new T.Sphere(V(), 1.12)
  return geometry
}
const stroke = `
  uniform float t;
  uniform vec2 gaze;
  attribute vec2 flipper;
  attribute vec3 coat;
  varying vec3 P,N,dye,local;
  mat2 turn(float a) {float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
  void main(){
    vec3 p=position,n=normal;
    float side=sign(flipper.x),span=flipper.y;
    float axis=abs(flipper.x);
    #ifdef HARBOR_SEAL
      // Alternating hind-flipper thrust and glides, with the motion
      // travelling rearward through the flexible lower spine.
      float kick=.18+.82*smoothstep(-.89,.2,sin(.83*t+.37));
      float tail=smoothstep(-.02,.88,-p.x);
      float wave=sin(t*5.74+3.28*p.x);
      mat2 sweep=turn(kick*.47*wave*tail);
      vec2 pivot=vec2(-.32,0.);
      p.xz=pivot+sweep*(p.xz-pivot);
      n.xz=sweep*n.xz;
      p.y+=smoothstep(.28,.64,p.x)*(.051+.047*cos(t*1.23));
      float glance=smoothstep(.28,.71,p.x);
      p.z+=.116*glance*cos(.72*t);
      if(axis>1.5) {
        p.z+=side*.046*span*(.69+.31*cos(t*11.48));
        p.y+=.077*side*span*wave;
      } else if(axis>.5){
        p.z+=.059*side*span*sin(.81*t+side*.72);
        p.y-=.092*span*cos(1.35*t+side*.41);
      }
    #else
    if(axis>.5&&axis<1.5){
      float phase=fract(t*.392+.69-.036*span+.008*side);
      float recovery=smoothstep(.02,.274,phase);
      float drive=smoothstep(.292,.482,phase);
      float spread=recovery-drive;
      float dip=smoothstep(.26,.413,phase)-smoothstep(.437,.585,phase);
      // Ease the long blades alongside the belly during the glide.
      // The old sweep buried both tips inside the rib cage. As the
      // animal banks, the inside blade stays a little farther out.
      float banked=side*sin(.81*t+.4);
      mat2 sweep=turn(side*(1.076-1.21*spread+.032*banked));
      mat2 roll=turn(side*(.27+.95*dip-.51*spread+.074*banked));
      mat2 pitch=turn(.34+.17*spread-1.31*dip+.16*span*sin(phase*6.283185));
      vec3 root=vec3(.192,-.034,side*.121);
      p-=root;
      p.xy=pitch*p.xy;n.xy=pitch*n.xy;
      p.xz=sweep*p.xz;n.xz=sweep*n.xz;
      p.yz=roll*p.yz;n.yz=roll*n.yz;
      p+=root;
    }
    float hind=smoothstep(.16,.81,-p.x),neck=smoothstep(.264,.611,p.x);
    float arc=sin(1.16*t+2.21*p.x);
    float curve=.18*neck*sin(t*.92)+.162*hind*arc;
    mat2 bank=turn(curve);
    vec2 hinge=vec2(neck>.0?.32:-.18,0.);
    p.xz=hinge+bank*(p.xz-hinge);
    n.xz=bank*n.xz;
    p.y+=neck*.038*cos(t*1.67)+hind*.044*sin(t*1.44+p.x*1.48);
    if(axis>1.5){
      p.y+=side*.042*sin(t*1.63-.8)*span;
      p.z+=side*.043*span*sin(t*1.21+span);
    }
    #endif
    // Follow the swimmer with the eyes and muzzle, leaving the forebody
    // on its swimming track. Weights soften the bend down the neck.
    float attention=smoothstep(.27,.7,position.x);
    mat2 glanceSide=turn(gaze.x*attention), glanceUp=turn(gaze.y*attention);
    p.x-=.29;
    p.xz=glanceSide*p.xz;n.xz=glanceSide*n.xz;
    p.xy=glanceUp*p.xy;n.xy=glanceUp*n.xy;
    p.x+=.29;
    P=(modelMatrix*vec4(p,1.)).xyz;
    N=normalize((vec4(normalMatrix*n,0.)*viewMatrix).xyz);
    dye=coat;
    local=position;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`
const wetCoat =
  common +
  `
  varying vec3 P,N,dye,local;
  void main(){
    vec3 n=normalize(N),v=normalize(cameraPosition-P);
    if(dot(n,v)<0.)n=-n;
    float rim=pow(max(0.,1.-dot(n,v)),2.8);
    float hair=noise(vec2(local.x*98.,(local.y-local.z)*545.));
    float sky=pow(max(0.,reflect(-v,n).y),5.);
    float fleck=caustic(P);
    vec3 c=dye*(.91+.21*hair)*(.72+.31*n.y);
    #ifdef HARBOR_SEAL
      vec2 pelage=vec2(local.x,local.y+.51*local.z)+.015*noise(local.xy*63.);
      float spots=smoothstep(.61,.805,noise(pelage*41.)+.14*noise(pelage*84.));
      c*=1.17-.86*spots*smoothstep(-.171,.052,local.y)*(1.-smoothstep(.491,.635,local.x));
    #endif
    c*=vec3(.96,1.05,.97)*(.89+.50*fleck);
    c+=vec3(.34,.68,.70)*(.47*rim+.43*sky+.14*fleck);
    #ifndef HARBOR_SEAL
      // A moving stripe of skylight follows the wet coat. The shadow
      // under the flipper and the paler muzzle still show through it.
      float key=max(0.,dot(n,normalize(vec3(-.47,1.,-.26))));
      float wet=pow(max(0.,reflect(-v,n).y),14.);
      float muzzle=smoothstep(.65,.78,local.x);
      c+=dye*vec3(.88,.82,.65)*(.34+.52*key+.62*muzzle);
      c+=vec3(.58,.84,.91)*(.24*wet+.33*rim)*(.57+.57*key);
    #endif
    c*=1.-.69*dusk;
    gl_FragColor=vec4(fogMix(c,P),1.);
  }`

// A broad pass on the edge of the kelp bed, well outside the vertical line.
// Sample from game time so a rewind restores both pose and position.
const track = new T.CatmullRomCurve3(
  [
    [8, -1.8, -8],
    [5.5, -2.6, -8.4],
    [3.2, -3.2, -7.4],
    [1.9, -4.7, -5.4],
    [0.58, -6.0, -3.49],
    [-0.82, -7.08, -2.46],
    [-2.18, -7.31, -0.68],
    [-1.32, -6.92, 2.3],
    [0.66, -7.61, 4.53],
    [3.65, -8.52, 6.8],
    [6.54, -9.22, 6.38],
    [9.1, -8.89, 5.2],
    [10.8, -7.8, 3.36],
    [11.74, -6.4, 0.51],
    [11.6, -4.34, -2.41],
    [10.3, -2.1, -5.56],
  ].map(([x, y, z]) => V(x, y, z)),
  true,
)
const reefPass = new T.CatmullRomCurve3(
  [
    [-10, -1.4, 3.2],
    [-8.7, -2.47, 1.9],
    [-6.25, -3.74, 1.5],
    [-4.39, -4.95, -0.31],
    [-2.92, -6.65, -2.53],
    [-0.1, -7.46, -2.98],
    [2.61, -7.67, -3.55],
    [5.34, -6.01, -5.61],
    [6.59, -4.81, -7.95],
    [5.51, -4.18, -10.49],
    [2.97, -3.95, -11.58],
    [0.14, -3.47, -11.46],
    [-2.59, -2.8, -10.36],
    [-5.54, -2.43, -9.13],
    [-7.96, -2.91, -7.31],
    [-9.87, -3.65, -5.16],
    [-11.46, -2.83, -2.63],
    [-11.62, -1.53, 0.72],
  ].map(([x, y, z]) => V(x, y, z)),
  true,
)
export const seaLion = (w) => swim(w, false)
export const harborSeal = (w) => swim(w, true)

function swim(w, seal) {
  const look = V(), gaze = new T.Vector2(), inverse = new T.Quaternion()
  const animal = new T.Mesh(
    build(w.low, seal),
    new T.ShaderMaterial({
      uniforms: { ...w.sea.u, gaze: { value: gaze } },
      defines: seal ? { HARBOR_SEAL: 1 } : {},
      vertexShader: stroke,
      fragmentShader: wetCoat,
      side: T.DoubleSide,
    }),
  )
  animal.name = seal ? 'Pacific harbor seal' : 'California sea lion'
  w.scene.add(animal)
  const forward = V()
  const step = (t, p) => {
    const u = seal ? (t - .15*sin(.83*t))/36 : (t - .083*sin((t*.392 + .69)*tau))/32
    const course = seal ? reefPass : track
    course.getPoint(u - Math.floor(u), p)
    // A second pass crosses a slightly different patch of kelp or reef.
    const spread = (.16 + .16*sin(.257*t)) / Math.hypot(p.x, p.z + .49)
    p.x += p.x*spread
    p.z += (p.z + .49)*spread
    p.y += .117*cos(.342*t)
    return p
  }
  return (t, d) => {
    const here = step(t, animal.position)
    animal.visible = Math.abs(here.y + d) < 10
    step(t + 0.12, forward)
      .sub(here)
      .normalize()
    animal.rotation.set(
      (seal ? 0.56 : 1) * (0.17 * sin(t * 0.92) + 0.39 * cos(t * 0.41) - 0.46 * sin(t * 0.23)),
      Math.atan2(-forward.z, forward.x),
      Math.asin(forward.y),
      'YZX',
    )
    if (w.player) look.copy(w.player.root.position)
    else look.set(0, -d, -.49)
    look.sub(here).applyQuaternion(inverse.copy(animal.quaternion).invert())
    const distance = look.length()
    look.normalize()
    const attention = T.MathUtils.smoothstep(6.4 - distance, 0, 4.3) * T.MathUtils.smoothstep(look.x, -.84, -.04)
    gaze.set(look.z * .62, look.y * .41).multiplyScalar(attention)
  }
}
