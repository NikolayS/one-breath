import * as T from 'three'
import { common, V, vec } from './ocean.ts'
const { PI, sin, cos } = Math
const tau = 2 * PI

// Local +X points to the nose, +Y is dorsal. The rings, whisker follicles,
// ear flaps, eyes and flexible webbing share a single draw and skinning pass.
function build(low: boolean, seal: boolean, bull: boolean) {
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
          const muzzle = x < 0.615 ? x : 0.615 + 0.72 * (x - 0.615)
          const face = 1 + 0.227 * Math.exp(-((x - 0.658) ** 2) / 0.022)
          points.push(0.95 * muzzle, 1.07 * y * face, 1.07 * z * face)
        } else if (bull && !fin) {
          // The trunk narrows sharply behind the shoulders. Bulk up the
          // neck and jowls without inflating the head, flippers or hips.
          // Apply the same section to the muzzle, ears and whisker roots.
          const neck = Math.exp(-((x-.437)**2)/.031)
          const chest = Math.exp(-((x-.139)**2)/.112)
          const cheek = Math.exp(-((x-.694)**2)/.014)
          const breadth = 1+.16*chest+.378*neck+.096*cheek
          const throat = Math.max(0, -y)*.21*neck
          const crest = .036*Math.exp(-((x-.614)**2)/.0037-z*z/.004)*T.MathUtils.smoothstep(y,.062,.123)
          points.push(x, y*breadth+crest-throat, z*breadth)
        } else points.push(x, y, z)
        skin.push(c.r, c.g, c.b)
        rig.push(fin, j / rows)
        const a = start + k,
          b = start + ((k + 1) % sides)
        if (j) triangles.push(a - sides, b - sides, a, a, b - sides, b)
      }
    }
  }
  const tawny = vec(seal ? 0x777973 : bull ? 0x493628 : 0x73543e),
    chest = vec(seal ? 0xb0aa96 : bull ? 0x927355 : 0xa58b6b),
    belly = vec(seal ? 0xbbb6a4 : bull ? 0x705340 : 0x907961),
    blonde = vec(0xb3956c),
    dark = vec(0x211d19)
  const wing = vec(seal ? 0x564f45 : 0x39312c),
    iris = vec(0x100e0d),
    sparkle = vec(0x879894)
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
    [0.733, 0.011, 0.066, 0.054],
    [0.749, 0.007, 0.058, 0.045],
    [0.779, 0.006, 0.049, 0.041],
    [0.809, 0.009, 0.039, 0.034],
    [0.821, 0.011, 0.026, 0.022],
    [0.825, 0.012, 0.006, 0.007],
  ]
  // Blend from the shoulder to the nape and brow without hard collar edges.
  // Keep the extra profile sections around the forehead and muzzle.
  // The long, gently curved trunk shares its control rings at both LODs.
  const section = outline.flatMap((_,i)=>!low && i>=14 && i<20 ? [i,i+.5] : [i])
  rings(section.length - 1, low ? 14 : 24, (_, a, j) => {
    const k = Math.floor(section[j]), f = section[j] - k
    const [x, y, w, h] = outline[k].map((p, i) => {
      const q = outline[Math.min(k+1, outline.length-1)][i]
      const m = .5 * (q - outline[Math.max(0,k-1)][i])
      const n = .5 * (outline[Math.min(k+2,outline.length-1)][i] - p)
      return p + f * (m + f * (3*(q-p)-2*m-n + f*(2*(p-q)+m+n)))
    })
    const pale = belly.clone().lerp(chest, T.MathUtils.smoothstep(x,.63,.78))
    const c = tawny.clone().lerp(pale, Math.max(0, 0.18 - 0.59 * cos(a)))
    if (bull) {
      // Tan guard hairs on the crown of an older male.
      c.lerp(blonde,.72*Math.exp(-((x-.621)**2)/.0054)*Math.max(0,cos(a))**3)
    }
    const neck = seal ? 1 + 0.218 * Math.exp(-((x - 0.385) ** 2) / 0.035) :
      bull ? 1 : 1 - .092 * Math.exp(-((x - .457) ** 2) / .014)
    const shoulder = seal ? 0 : .017 * Math.exp(-((x-.18)**2/.012+(cos(a)+.22)**2/.185))
    return [x, y + h * cos(a) * neck, (w*neck+shoulder)*sin(a), c]
  })
  function detail(x, y, z, a, b, c, dye, n = 4, slope = 0) {
    rings(n, 2 * n, (u, t) => {
      const dome = sin(u * PI)
      return [x - a * cos(u * PI), y + b * dome * cos(t),
        z + dome * (c * sin(t)+slope*cos(t)), dye]
    })
  }
  // Recessed eyes with dark lids, paired nares and swept whiskers. The
  // short seal snout is reshaped with the rest of the skull by rings().
  detail(.816, .024, 0, .018, .014, .031, wing)
  for (const side of [-1, 1]) {
    detail(.829,.024,side*.012,.006,.009,.004,dark,4,side*(seal?.007:.003))
    detail(.704,.039,side*.067,.025,.019,.013,wing)
    detail(.710,.04,side*.070,seal?.02:.017,seal?.0165:.015,.012,iris)
    detail(.716,.046,side*.080,.0024,.0022,.0024,sparkle,3)
    detail(.792,-.002,side*.023,.034,.023,.029,chest.clone().lerp(tawny,.28))
    if (!seal) {
      detail(.599,.031,side*.089,.023,.010,.010,tawny)
      detail(.602,.033,side*.096,.014,.004,.0035,wing)
    } else detail(.604,.032,side*.088,.004,.007,.003,wing,4)
    // The lip line curves underneath the whisker pads towards the chin.
    rings(low?5:8,4,(u,a) => [
      .744+.078*u, -.017-.007*sin(PI*u)+.0019*cos(a),
      side*(.051-.022*u-.006*u*u+.002*sin(a)), dark,
    ])
    const count = low ? 6 : 12
    for (let i = 0; i < count; i++) {
      const tilt = i/(count-1)-.5
      const len = (.064 + .024 * cos(3*tilt) + .017 * sin(7.72*i))*(seal?1.23:1)
      const root = .797 + .013*sin(i*17.2)
      rings(low ? 3 : 4,3,(u,t) => {
        const thickness = .00108 * (1-.92*u)
        return [
          root-len*u*(.42+.84*u) + thickness*cos(t),
          -.005 + tilt*(.024+.095*u) + .009*sin(i*9.1)*u - .019*u*u + thickness*sin(t),
          side*(.04 + len*u*(1.16-.27*u)+.007*sin(9.7*i)*u),
          i%3 ? blonde : tawny,
        ]
      })
    }
    // Sea lion foreflippers start spread. The seal has much shorter
    // foreflippers tucked against the sides, used mainly for steering.
    rings(
      low ? 10 : 15,
      low ? 6 : 8,
      (u, t) => {
        const chord = 0.126 * (.86 + .17 * sin(u * PI)) * (1 - .36*u) * Math.sqrt(1.0001 - u*u)
        if (seal) {
          const tip = T.MathUtils.smoothstep(u,.58,1)
          const finger = .005*tip*cos(4*PI*cos(t))
          const width = .58*chord+.021*tip
          return [
            .288 - .154*u - .09*u*u + width*cos(t) - finger,
            -.042 - .111*u - .11*u*u - .68*width*cos(t) + .023*(1.-.94*u)*sin(t),
            side*(.093+.162*u+.03*(1-.94*u)*sin(t)+finger),
            wing.clone().lerp(belly, Math.max(0, .72-.67*u)),
          ]
        }
        // Soft, furred shoulder becoming a broad bare blade. Keep width
        // through the wrist, well before the tip begins tapering away.
        const x = 0.192 + .032*sin(PI*u) - .132*u*u + chord*(1+.12*u)*(bull?1.13:1)*cos(t)
        const y = -0.034 + (.03+.041*Math.exp(-11*u*u))*(1-.9*u)*sin(t)
        const z = side * (.085 + (bull?.594:.555) * u)
        const c = tawny.clone().lerp(belly,.18-.18*sin(t))
          .lerp(wing,T.MathUtils.smoothstep(u,.15,.57))
        return [x, y, z, c]
      },
      side,
    )
    // Trailing feet taper from the pelvis into a shallow, lobed edge.
    rings(
      low ? 7 : 9,
      low ? 8 : 12,
      (u, t) => {
        const edge = Math.max(0, 1 - (1 - u) * 9)
        const toe = -.013 * edge * cos(4 * PI * sin(t))
        const width = (0.037 + 0.033 * sin(PI * u * 0.73)) * (1 - 0.18 * edge)
        if (seal)
          return [
            -0.549 - 0.346 * u + toe - 0.032 * edge * Math.abs(sin(t)),
            (0.046 - 0.043 * u) * cos(t) + 0.102 * u * sin(t),
            side * (0.039 + 0.047 * u) + width * 0.65 * sin(t),
            wing.clone().lerp(tawny,Math.max(0,1-2.1*u)),
          ]
        return [
          -0.553 - 0.385 * u + toe,
          -0.008 + (0.046 - 0.045 * u) * cos(t) + 0.025 * u * u,
          side * (0.037 + 0.081 * u) + width * sin(t),
          wing.clone().lerp(tawny, Math.max(0, 1 - 1.97 * u)),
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
  uniform float bull;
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
      float kick=.07+.93*smoothstep(-.89,.2,sin(.83*t+.37));
      float tail=smoothstep(-.02,.88,-p.x);
      float cycle=t*5.74+.26*sin(.97*t);
      float wave=sin(cycle+3.28*p.x);
      mat2 sweep=turn(kick*.47*wave*tail);
      vec2 pivot=vec2(-.32,0.);
      p.xz=pivot+sweep*(p.xz-pivot);
      n.xz=sweep*n.xz;
      p.y+=smoothstep(.28,.64,p.x)*(.051+.047*cos(t*1.23));
      float glance=smoothstep(.28,.71,p.x);
      p.z+=.078*glance*cos(.72*t);
      if(axis>1.5) {
        // Hind feet open into a fan on alternating strokes and fold
        // together as the seal coasts. The hips lead the webbing.
        float fan=.5+.5*side*sin(cycle-2.91);
        p.z+=side*span*(.012+.051*kick*fan);
        p.y+=.052*side*span*wave*kick;
        p.y*=1.+span*(.51*fan*kick-.36);
      } else if(axis>.5){
        float steer=.5+.5*sin(.81*t+side*.82);
        p.z+=side*span*(.088*steer-.026);
        p.y+=span*(.086-.058*steer+.018*cos(1.35*t+side*.41));
        p.x-=span*(.053-.041*steer);
      }
    #else
    float clock=t*(1.-.22*bull)+bull*(.91+.078*sin(.79*t));
    if(axis>.5&&axis<1.5){
      float phase=fract(clock*.392+.69-.055*span+.012*side+.018*sin(clock*1.69));
      float recovery=smoothstep(.02,.274,phase);
      float drive=smoothstep(.292,.482,phase);
      float spread=recovery-drive;
      float dip=smoothstep(.26,.413,phase)-smoothstep(.437,.585,phase);
      // Ease the long blades alongside the belly during the glide.
      // The old sweep buried both tips inside the rib cage. As the
      // animal banks, the inside blade stays a little farther out.
      float banked=side*sin(.81*clock+.4);
      float flex=.68+.32*smoothstep(.04,.38,span);
      mat2 sweep=turn(side*flex*(.938-.043*bull-1.24*spread+.045*banked+.08*span));
      mat2 roll=turn(side*flex*(-.02+.95*dip-.38*spread+.11*banked-.19*span));
      mat2 pitch=turn(flex*(-.52+.7*spread-.81*dip+.24*span*sin(phase*6.283185)));
      vec3 root=vec3(.192,-.034,side*.085);
      p-=root;
      p.xy=pitch*p.xy;n.xy=pitch*n.xy;
      p.xz=sweep*p.xz;n.xz=sweep*n.xz;
      p.yz=roll*p.yz;n.yz=roll*n.yz;
      p+=root;
      p.y-=span*(.083+.055*(1.-spread)*sin(phase*3.14159));
      p.z+=side*.037*sin(span*3.14159);
      // Match the rib cage normal at the intersection. Both mirrored
      // blades need the outward-facing normal for this interpolation.
      vec3 shoulder=normalize(vec3(.36*p.x,p.y,p.z));
      n=normalize(mix(shoulder,n*side,smoothstep(.115,.31,span)));
    }
    float hind=smoothstep(.16,.81,-p.x),neck=smoothstep(.264,.611,p.x);
    float arc=sin(1.16*clock+2.21*p.x);
    float curve=(.18-.069*bull)*neck*sin(clock*.92)+.162*hind*arc;
    mat2 bank=turn(curve);
    vec2 hinge=vec2(neck>.0?.32:-.18,0.);
    p.xz=hinge+bank*(p.xz-hinge);
    n.xz=bank*n.xz;
    p.y+=neck*.038*cos(clock*1.67)+hind*.044*sin(clock*1.44+p.x*1.48);
    if(axis>1.5){
      p.y+=side*.063*sin(clock*1.63-.8)*span+.28*side*span*(p.z-side*.115);
      p.z+=side*.043*span*sin(clock*1.21+span);
    }
    #endif
    // Follow the swimmer with the eyes and muzzle, leaving the forebody
    // on its swimming track. Weights soften the bend down the neck.
    float attention=smoothstep(.27,.7,position.x)*(1.-step(.5,axis));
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
    float rim=pow(1.-clamp(dot(n,v),0.,1.),3.);
    float sky=pow(max(0.,reflect(-v,n).y),10.);
    // Flow along the guard hairs, fading fine detail below pixel size.
    float hair=noise(vec2(local.x*103.,(local.y-.73*local.z)*465.))-.5;
    hair*=1.-smoothstep(.26,1.4,fwidth((local.y-.73*local.z)*465.));
    float nap=noise(vec2(local.x*18.,local.y*66.+local.z*34.))-.5;
    float back=smoothstep(-.15,.062,local.y);
    vec3 coatColor=dye;
    #ifdef HARBOR_SEAL
      // Irregular slate freckles in a broken silver-grey ground. Project
      // across both flanks, shoulders and crown without stretched stripes.
      vec2 uv=vec2(local.x+.22*local.z,local.y-.86*abs(local.z));
      vec2 grain=vec2(local.x-.27*local.z,local.y+.82*abs(local.z));
      float cloudy=.62*noise(uv*14.)+.38*noise(grain*21.);
      float seed=.57*noise(uv*56.+.42*cloudy)+.43*noise(grain*69.);
      float spots=smoothstep(.58,.79,seed+.15*(cloudy-.5)+.046*hair);
      float mantle=(.41+.59*back)*(1.-.76*smoothstep(.40,.66,local.x));
      float mask=smoothstep(.52,.63,local.x)*(1.-smoothstep(.635,.703,local.x));
      float cheeks=1.-smoothstep(.015,.069,abs(local.y-.05));
      coatColor*=.927+.34*(cloudy-.5)-.58*spots*mantle-.15*mask*cheeks;
      // Silver guard hairs at the throat, less pigment under the jaw.
      coatColor+=vec3(.066,.067,.063)*(1.-back)*smoothstep(.16,.5,local.x);
    #else
      coatColor*=.93+.18*noise(vec2(local.x*9.,local.y*24.+local.z*7.));
    #endif
    float face=smoothstep(.48,.71,local.x);
    float pigment=smoothstep(.1,.32,dye.r);
    vec3 key=normalize(vec3(-.32,1.,-.27));
    float top=max(.0,dot(n,key));
    float fleck=caustic(P)*(.12+.88*top);
    vec3 c=coatColor*(1.+.165*hair+.132*nap)*(.70+.29*top+.09*n.y);
    c*=vec3(.85,.97,1.)*(.94+.25*fleck);
    // Skylight grazes the wet upper coat and eyes. No bright outline
    // under the animal, nor a hard ring around its muzzle.
    c+=vec3(.46,.76,.79)*(.15*rim*(.25+.75*top)+(.095+.12*(1.-pigment))*sky+.043*fleck);
    c*=1.-.091*face*back;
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
// A mature male crosses the outer side of the line higher in the water.
// Same period as the smaller swimmer so the two paths never intersect,
// different stroke and banking rhythms. +X is the open-water side.
const outerPass = new T.CatmullRomCurve3(
  [
    [9.2,-3.7,2.4], [8.68,-3.3,4.6], [7.2,-2.65,5.35], [5.2,-2.8,4.52],
    [3.56,-3.6,2.12], [2.76,-4.47,-.73], [1.34,-4.74,-3.45], [-.91,-4.05,-5.2],
    [-.06,-3.13,-7.91], [2.31,-2.62,-9.4], [5.1,-2.02,-10.2], [7.85,-1.8,-9.57],
    [9.4,-2.39,-7.89], [9.16,-3.21,-5.5], [8.62,-4.1,-2.89], [8.84,-4.05,-.21],
  ].map(([x,y,z])=>V(x,y,z)), true,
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
export const seaLion = (w) => {
  const small = swim(w,false)
  const male = swim(w,false,true)
  return (t:number, depth:number) => {
    small(t,depth)
    male(t,depth)
  }
}
export const harborSeal = (w) => swim(w, true)

function swim(w, seal:boolean, bull=false) {
  const look = V(), gaze = new T.Vector2(), inverse = new T.Quaternion()
  const animal = new T.Mesh(
    build(w.low, seal, bull),
    new T.ShaderMaterial({
      uniforms: { ...w.sea.u, gaze: { value: gaze }, bull:{ value: Number(bull) } },
      defines: seal ? { HARBOR_SEAL: 1 } : {},
      vertexShader: stroke,
      fragmentShader: wetCoat,
      side: T.DoubleSide,
    }),
  )
  animal.name = seal ? 'Pacific harbor seal' : bull ? 'California sea lion bull' : 'California sea lion'
  // 2.37 m from whisker pad to hind flippers, within the adult male range.
  // https://www.aquariumofpacific.org/onlinelearningcenter/species/california_sea_lion
  if (bull) animal.scale.setScalar(1.33)
  w.scene.add(animal)
  const forward = V()
  const step = (t, p) => {
    const clock = bull ? t*.78+.91+.078*sin(.79*t) : t
    const u = seal ? (t - .15*cos(.83*t+.37))/36 : (t - .083*sin((clock*.392 + .69)*tau))/32
    const course = seal ? reefPass : bull ? outerPass : track
    course.getPoint(u - Math.floor(u), p)
    // A second pass crosses a slightly different patch of kelp or reef.
    const spread = (.16 + .16*sin(.257*t+(bull?2.2:0))) / Math.hypot(p.x, p.z + .49)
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
      bull ? .21*cos(.67*t)-.23*sin(.39*t) :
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
    gaze.set(look.z * .62, look.y * .41).multiplyScalar(attention*(bull?.55:1))
  }
}
