// A small flock and a passing tandem on the San Diego coast. These are
// 3D meshes so they keep their parallax and can appear in reflections.
import * as T from 'three'
import { V, vec } from './ocean.ts'
import { pacificSwell } from './horizon.ts'
const { sin, cos, PI } = Math
const tau = 2 * PI

// Batch small details into a single buffer for the boat and one for the flock.
function model() {
  const positions = [],
    colors = [],
    weights = [],
    faces = []
  const ring = (steps, sides, dye, point, row = 0, arm = 0, hand = arm) => {
    const paint = vec(dye)
    for (let i = 0; i <= steps; i++) {
      const start = positions.length / 3
      const u = i / steps
      for (let k = 0; k < sides; k++) {
        positions.push(...point(u, (tau * k) / sides))
        colors.push(paint.r, paint.g, paint.b)
        weights.push(row, arm + (hand - arm) * u)
        if (i) {
          const a = start + k,
            b = start + ((k + 1) % sides)
          faces.push(a - sides, b - sides, a, a, b - sides, b)
        }
      }
    }
  }
  const oval = (x, y, z, sx, sy, sz, dye, row?, arm?) => {
    ring(
      6,
      8,
      dye,
      (u, a) => [x - sx * cos(u * PI), y + sy * sin(u * PI) * cos(a), z + sz * sin(u * PI) * sin(a)],
      row,
      arm,
    )
  }
  const link = (start, end, ra, rb, dye, row?, arm?, hand?) => {
    const from = V(...start),
      step = V(...end).sub(from)
    const axis = step.clone().normalize()
    const normal = V(Math.abs(axis.y) < 0.9 ? 0 : 1, Math.abs(axis.y) < 0.9 ? 1 : 0, 0)
    const side = V().crossVectors(normal, axis).normalize()
    const other = V().crossVectors(axis, side)
    ring(
      1,
      7,
      dye,
      (u, a) => {
        const r = ra + (rb - ra) * u
        return from
          .clone()
          .addScaledVector(step, u)
          .addScaledVector(side, r * cos(a))
          .addScaledVector(other, r * sin(a))
          .toArray()
      },
      row,
      arm,
      hand,
    )
  }
  function build() {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    geo.setAttribute('paint', new T.Float32BufferAttribute(colors, 3))
    geo.setAttribute('joint', new T.Float32BufferAttribute(weights, 2))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    return geo
  }
  return { ring, oval, link, build }
}

function tandem() {
  const { ring, oval, link, build } = model()
  const hull = 0xf34a16,
    rail = 0xff9422,
    strap = 0x17212c
  ring(24, 12, hull, (u, a) => {
    const end = (2 * u - 1) ** 2
    const y = 0.034 + 0.139 * end * end + 0.149 * cos(a) * (1 - 0.55 * end)
    return [4.35 * (u - 0.5), y, 0.402 * sin(a) * (1.001 - end) ** 0.63]
  })
  oval(0, 0.136, 0, 1.96, 0.051, 0.372, rail)
  oval(0, 0.189, 0, 0.24, 0.025, 0.24, strap)
  for (const row of [-1, 1]) {
    const seat = row * 0.704
    const skin = row < 0 ? 0x975b3e : 0xd69165
    oval(seat - 0.093, 0.318, 0, 0.098, 0.204, 0.215, strap)
    oval(seat + 0.154, 0.233, 0, 0.29, 0.104, 0.179, strap)
    oval(seat, 0.492, 0, 0.151, 0.326, 0.206, strap, row)
    oval(seat, 0.489, 0, 0.165, 0.235, 0.207, row < 0 ? 0xff9828 : 0x138dad, row)
    oval(seat, 0.44, 0, 0.173, 0.036, 0.214, strap, row)
    oval(seat + 0.035, 0.844, 0, 0.092, 0.129, 0.083, skin, row)
    oval(seat + 0.019, 0.912, 0, 0.113, 0.08, 0.105, 0xf3c142, row)
    for (const side of [-1, 1]) {
      const shoulder = [seat, 0.652, 0.177 * side],
        elbow = [seat + 0.15, 0.496, 0.277 * side],
        hand: [number, number, number] = [seat + 0.361, 0.596, 0.367 * side]
      link(shoulder, elbow, 0.068, 0.047, strap, row, 0, 0.33)
      link(elbow, hand, 0.051, 0.03, skin, row, 0.33, 1)
      oval(...hand, 0.044, 0.042, 0.043, skin, row, 1)
      oval(seat + 0.361, 0.596, side * 0.918, 0.077, 0.029, 0.229, 0x232f38, row, 1)
    }
    link([seat + 0.361, 0.596, -0.98], [seat + 0.361, 0.596, 0.98], 0.019, 0.019, strap, row, 1, 1)
  }
  return build()
}

function pelican() {
  const { ring, oval, link, build } = model()
  const mantle = 0x4b4641,
    feather = 0x2d2a28,
    face = 0xeadfc7
  oval(-0.022, 0, 0, 0.362, 0.112, 0.124, mantle)
  oval(-0.319, 0.028, 0, 0.158, 0.038, 0.114, feather)
  oval(0.223, 0.049, 0, 0.119, 0.136, 0.076, 0x736449)
  oval(0.305, 0.149, 0, 0.103, 0.075, 0.076, face)
  link([0.355, 0.138, 0], [0.697, 0.042, 0], 0.048, 0.007, 0xb4946d)
  oval(0.457, 0.069, 0, 0.122, 0.043, 0.047, 0x574b42)
  for (const side of [-1, 1]) {
    ring(14, 6, mantle, (u, a) => {
      const width = 0.171 * (1 - 0.69 * u * u)
      const x = 0.108 * sin(u * PI) - 0.071 + 0.37 * width * sin(u * PI) + width * cos(a)
      const y = 0.043 + 0.118 * sin(PI * u) - 0.109 * u + 0.021 * sin(a)
      return [x, y, side * (0.083 + 0.806 * u)]
    })
    for (let j = 0; j < 5; j++) {
      link(
        [-0.087 + 0.046 * j, -0.013, side * 0.788],
        [-0.211 + 0.038 * j, -0.103 + 0.015 * j, side * (0.921 + 0.028 * j)],
        0.031,
        0.008,
        feather,
      )
    }
  }
  return build()
}

const vertexShader = `
  uniform float t;
  attribute vec3 paint;
  attribute vec2 joint;
  varying vec3 colour, P;
  mat2 turn(float a){float s=sin(a),c=cos(a);return mat2(c,s,-s,c);}
  void main(){
    vec3 p=position;
    vec3 n=normal;
    #ifdef USE_INSTANCING
      // The flock alternates short bursts of wingbeats with longer glides.
      float index=float(gl_InstanceID);
      float delay=.65*index;
      float cycle=t-delay+.18*sin(.54*t+2.1*index);
      float burst=smoothstep(.34,.83,cos(.91*cycle-.7));
      float span=abs(p.z), wrist=smoothstep(.39,1.,span);
      float beat=sin(cycle*14.1-.87*wrist);
      float bend=smoothstep(.115,1.04,span);
      p.y+=bend*(.091+.49*beat*burst+.043*sin(t*2.7+delay));
      p.z*=1.-.153*bend*burst*beat*beat;
      p.x+=.061*wrist*burst*cos(cycle*14.1);
      n=mat3(instanceMatrix)*n;
      p=(instanceMatrix*vec4(p,1.)).xyz;
    #else
      if(joint.x!=0.){
        float seat=joint.x*.704;
        float phase=t*3.48+.17*joint.x+.26*sin(.78*t+joint.x);
        // Each hand remains on the paddle as the torso rotates.
        vec3 axis=vec3(seat+.361,.596,0.);
        vec3 blade=p-axis;
        blade.yz=turn(.66*sin(phase))*blade.yz;
        blade.xz=turn(.49*cos(phase))*blade.xz;
        blade.x+=.066*cos(2.*phase);
        blade.y+=.048*cos(2.*phase);
        vec3 root=vec3(seat,.21,0.);
        p-=root;
        p.xz=turn(.31*cos(phase))*p.xz;
        p.xy=turn(-.087+.064*cos(2.*phase))*p.xy;
        p=mix(p+root,blade+axis,joint.y);
      }
    #endif
    P=(modelMatrix*vec4(p,1.)).xyz;
    vec3 normalWorld=normalize(mat3(modelMatrix)*n);
    float light=.79+.19*normalWorld.y+.13*normalWorld.x;
    colour=paint*light;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`
const fragmentShader = `
  uniform float dusk,mirrorPass;
  varying vec3 colour,P;
  void main(){
    if(P.y<-.013||(cameraPosition.y<-.035&&mirrorPass<.5))discard;
    float air=smoothstep(11.,112.,length(cameraPosition-P));
    vec3 c=mix(colour,vec3(.676,.767,.852),.049+.51*air);
    gl_FragColor=vec4(c*(1.-vec3(.84,.81,.72)*dusk),1.);
  }`

export function coastalTraffic(w, underwater) {
  const site = w.dive.site.id
  const material = new T.ShaderMaterial({
    uniforms: w.sea.u,
    vertexShader,
    fragmentShader,
    side: T.DoubleSide,
  })
  const flock = new T.InstancedMesh(pelican(), material, 3)
  flock.name = 'Brown pelicans'
  flock.frustumCulled = false
  flock.layers.enable(1)
  w.scene.add(flock)
  let kayak
  if (site !== 70) {
    kayak = new T.Mesh(tandem(), material)
    kayak.name = 'Tandem kayak'
    kayak.layers.enable(1)
    w.scene.add(kayak)
  }
  const bird = new T.Object3D()
  return (t, d) => {
    underwater?.(t, d)
    const surface = d < 2
    flock.visible = surface
    if (kayak) kayak.visible = surface
    if (!surface) return
    for (let i = 0; i < flock.count; i++) {
      // Sweep obliquely across the camera and bank into the wind. A
      // centred circular path would always present an edge-on wing.
      const phase = t * .138 - i * .107 + (site === 30 ? -.69 : site === 31 ? .193 : -.313)
      // Trail on either side of the leader. Each bird rolls into the
      // turn a little later, then settles back into a shallow bank.
      const r = 59 + (i === 1 ? -1.9 : i === 2 ? 2.7 : 0)
      const roll = -.22 + .26 * sin(1.33 * t - 1.87 * i) + .09 * sin(2.1 * t - i)
      bird.position.set(
        r * sin(phase) - 33.8,
        4.95 + 0.27 * i + 3.45 * cos(phase * 1.86 - 1.18) + 0.12 * sin(4.1 * t - i),
        -r * cos(phase) - 4.6,
      )
      bird.rotation.set(roll, -phase, -0.1 * sin(phase * 1.86 - 1.18), 'YZX')
      bird.updateMatrix()
      flock.setMatrixAt(i, bird.matrix)
    }
    flock.instanceMatrix.needsUpdate = true
    if (kayak) {
      const speed = site === 30 ? -0.019 : 0.021
      // At the Cove start off the cave mouths, clear of the beach stairs.
      const a = speed * t + (site === 30 ? -0.384 : -0.058)
      const x = 62 * sin(a),
        z = -56 + 17 * cos(a)
      const lift = pacificSwell(w.dive.site, x, z, t)
      kayak.position.set(x, 0.026 + 0.43 * lift, z)
      kayak.rotation.set(
        0.068 * sin(2.3 * t),
        Math.atan2(17 * sin(a) * speed, 62 * cos(a) * speed),
        0.006 * cos(2.34 * t) + 0.021 * lift,
        'YXZ',
      )
    }
  }
}
