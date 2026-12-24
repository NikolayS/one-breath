import * as T from 'three'
import { mesh, group, ell, cube, cyl, connect, V, line, common, vertex } from './ocean.ts'

// Recessed window reveals, linear house lights and a reflected waterline.
// One opaque draw per venue avoids sorting each panel against the next.
export function observationGlass(sea) {
  return new T.ShaderMaterial({
    vertexShader: vertex, uniforms: sea.u, side: T.DoubleSide,
    fragmentShader: common + `
      varying vec3 P,N;
      varying vec2 vUv;
      void main(){
        vec3 v=normalize(cameraPosition-P);
        vec3 n=normalize(N);
        float rim=pow(1.-abs(dot(v,n)),3.);
        vec3 ray=reflect(-v,n);
        // Uneven room lights shift relative to the frame as the eye moves.
        vec2 q=vUv+vec2(dot(v.xz,vec2(-n.z,n.x))*.18,v.y*.15);
        float bay=floor(q.x*6.);
        float blind=hash(vec2(bay,floor(-P.y*.093)));
        vec2 panel=abs(vec2(fract(q.x*6.),q.y)-.5);
        float back=(1.-smoothstep(.39,.49,panel.x))*(1.-smoothstep(.21,.4,panel.y));
        float strip=(1.-smoothstep(.013,.029,abs(q.y-.789)))*(1.-smoothstep(.32,.426,panel.x));
        float border=smoothstep(0.,.06,min(.5-abs(vUv.x-.5),.5-abs(vUv.y-.5)));
        vec3 roomColor=vec3(.045,.129,.181)+vec3(.29,.29,.196)*back*(.13+.71*blind);
        roomColor+=vec3(.79,.73,.5)*strip*(.53+.45*blind);
        vec3 reflection=vec3(.14,.37,.41)*(.32+caustic(P))*(.18+rim+.28*smoothstep(-.16,.62,ray.y));
        gl_FragColor=vec4(fogMix((roomColor+reflection)*(.52+.48*border)*(1.-.53*dusk),P),1.);
      }`,
  })
}

// Props are placed outside the swimmer's corridor. Bake stationary objects into
// one indexed mesh per material so that arches and railings share draw calls.
function bake(root) {
  root.updateMatrixWorld(true)
  const packs = new Map()
  root.traverse((o) => {
    if (!o.isMesh) return
    const p = packs.get(o.material) || { pos: [], nor: [], uv: [], idx: [] }
    packs.set(o.material, p)
    const g = o.geometry.applyMatrix4(o.matrixWorld)
    const off = p.pos.length / 3,
      a = g.attributes
    for (const [buffer, attr] of [
      [p.pos, a.position],
      [p.nor, a.normal],
      [p.uv, a.uv],
    ])
      for (const x of attr.array) buffer.push(x)
    for (let i = 0; i < (g.index?.count ?? a.position.count); i++)
      p.idx.push(off + (g.index ? g.index.getX(i) : i))
    g.dispose()
  })
  root.clear()
  for (const [material, p] of packs) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p.pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(p.nor, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(p.uv, 2))
    g.setIndex(p.idx)
    mesh(root, g, material, 0, 0, 0)
  }
}
export function poolProps({ scene, sea, dive, low }, root: T.Group, { pale, steel, window: glass, neon, trim, wall }) {
  const { style, upper, radius: r } = dive.site.design
  const pearl = sea.mat(0xe4f6f4, 0.86, 0.3),
    gold = sea.mat(0xffbb38, 0.92, 0.6),
    stone = sea.mat(0x658878, 0.22, 0.16),
    wood = sea.mat(0x935633, 0.19, 0.22),
    paint = sea.mat(0x174353, 0.7, 0.21)
  function rod(g, m, from, to, rad = 0.04) {
    connect(cyl(g, m, 0, 0, 0, rad, 1, rad, low ? 6 : 10), V(...from), V(...to))
  }
  function hoop(g, m, x, y, z, R, b = 0.05, arc = Math.PI * 2) {
    return mesh(g, new T.TorusGeometry(R, b, 8, low ? 30 : 52, arc), m, x, y, z)
  }
  // Face inward. The tracking camera starts on the opposite side of the line.
  function stage(angle, distance, y) {
    const g = group(root, -distance * Math.cos(angle), y, -distance * Math.sin(angle))
    g.rotation.y = Math.PI / 2 - angle
    return g
  }
  function rail(g, x, y, z, len, ht = 1) {
    for (let j = 0; j <= 6; j++) cyl(g, steel, x + len * (j / 6 - 0.5), y + ht / 2, z, 0.036, ht)
    for (const up of [0.44, 1])
      rod(g, steel, [x - len / 2, y + ht * up, z], [x + len / 2, y + ht * up, z], 0.042)
  }
  function gallery(g, width, height) {
    cube(g, paint, 0, 0, 0, width + 0.24, height + 0.24, 0.23)
    cube(g, glass, 0, 0, 0.14, width, height, 0.16)
    for (const y of [-1, 1]) cube(g, neon, 0, y * (height * 0.5 + 0.03), 0.2, width + 0.12, 0.045, 0.06)
    for (let i = -3; i <= 3; i++) cube(g, steel, (i * width) / 6, 0, 0.24, 0.06, height, 0.057)
    for (let i = 0; i < 6; i++)
      cube(g, pale, ((i - 2.5) * width) / 6, height * 0.34, 0.235, width * 0.09, 0.05, 0.014)
  }
  function boat(g) {
    const l = 3.3
    for (let side of [-1, 1]) {
      for (let b = 0; b < 7; b++) {
        const w = 0.27 + 0.078 * b
        line(
          g,
          b === 6 ? steel : wood,
          0.092,
          [
            [-l, b * 0.153 + 0.83, 0],
            [-l * 0.66, b * 0.153 + 0.22, w * side],
            [0, b * 0.153 + 0.17, side * w],
            [l * 0.65, b * 0.153 + 0.32, side * w * 0.92],
            [l, b * 0.153 + 1, 0],
          ],
          14,
          6,
        )
      }
      for (let i = -2; i <= 2; i++) rod(g, wood, [i, 0.12, side * 0.28], [i, 1.25, side * 0.78], 0.075)
    }
    for (let j = -1; j <= 1; j++) cube(g, wood, j * 1.6, 0.82, 0, 0.46, 0.13, 1.2)
    cyl(g, wood, 0, 2.4, 0, 0.074, 4.54, 0.121)
    rod(g, wood, [-1.95, 3.98, 0], [2.17, 3.98, 0], 0.086)
    for (let s of [-1, 1]) rod(g, trim, [3 * s, 1.61, 0], [0, 4.56, 0], 0.018)
  }
  function arch(g) {
    for (const i of [-1, 1]) {
      cube(g, stone, 1.21 * i, 1.45, 0, 0.65, 2.9, 0.94)
      for (let j = 0; j < 4; j++) cube(g, trim, 1.21 * i, 0.15 + 0.88 * j, 0, 0.71, 0.13, 1)
    }
    for (let i = 0; i <= 14; i++) {
      const a = (Math.PI * (i + 0.5)) / 15
      cube(
        g,
        i % 3 ? stone : trim,
        1.21 * Math.cos(a),
        2.9 + 1.21 * Math.sin(a),
        0,
        0.69,
        0.28,
        0.98,
      ).rotation.z = a
    }
  }
  const base = stage(-.84, 6.95, -upper)
  if (style === 'city') {
    // Three tiers with four viewing windows apiece overlook the street.
    // Leave the swept volume of the chase camera clear of the railings.
    const iron = sea.mat(0x514d43, .58, .13)
    const brick = sea.mat(0x94594b, .24, .23)
    for (let bay=0; bay<8; bay++) {
      const g = stage(-.86 + bay*Math.PI/4, 8.14, 0)
      for (let level=0; level<3; level++) {
        const floor = -6.4-5.75*level
        const row = group(g, 0, floor, 0)
        cube(row, stone, 0,-.16,.6,5.25,.32,2.62)
        cube(row, iron, 0,-.16,1.94,5.28,.072,.083)
        for (const side of [-1,1]) {
          cube(row, stone, side*2.47,2.7,0,.36,5.42,.7)
          cube(row, trim, side*2.47,5.18,0,.54,.21,.93)
          for (let j=0;j<5;j++) cube(row, iron,side*(.63+j*.45),.49,1.79,.033,.98,.033)
          cube(row,steel,side*1.55,1,1.79,1.96,.058,.061)
        }
        if (bay%2) {
          gallery(group(row,0,2.63,0),4.26,2.6)
          cube(row, stone,0,1.19,.14,4.64,.22,.74)
        } else {
          for(const x of [-1.6,0,1.6]){
            const arch = group(row,x,0,.11)
            cube(arch,glass,0,1.46,0,1.18,2.92,.22)
            cube(arch,trim,0,2.91,.13,1.42,.16,.33)
            cube(arch,iron,0,2.41,.13,1.17,.075,.11)
          }
        }
        for (const x of [-1.72,1.72]) {
          cube(row,iron,x,4.53,.3,.094,.084,.69)
          cube(row,trim,x,4.42,.56,.52,.19,.4)
          cube(row,neon,x,4.30,.56,.4,.07,.31)
        }
        if (bay===0) {
          // Slatted park bench with wrought-iron end supports.
          for (let j=0;j<4;j++) {
            cube(row,wood,.45,.5,.88+j*.135,2.32,.065,.11)
            cube(row,wood,.45,.62+j*.126,.79-j*.027,2.32,.095,.066)
          }
          for(const x of [-.53,1.43]) {
            for(const z of [.79,1.31]) cube(row,iron,x,.26,z,.075,.52,.072)
            cube(row,iron,x,.77,.73,.072,.61,.055)
            cube(row,iron,x,.46,1.044,.072,.073,.63)
          }
        }
        if (bay===1 && level===1) {
          const booth=group(row,.73,0,.87)
          booth.rotation.y=-.3
          cube(booth,glass,0,1.16,0,.92,2.31,.92)
          for (let side of [-1,1]) for(let i=-1;i<=1;i++){
            cube(booth,brick,.48*side,1.16,.48*i,.056,2.32,.066)
            cube(booth,brick,.48*i,1.16,.48*side,.066,2.32,.056)
          }
          for(let i=0;i<7;i++) cube(booth,brick,0,.08+.34*i,0,1.01,.068,1.01)
          cube(booth,brick,0,2.31,0,1.11,.22,1.11)
          cube(booth,pearl,0,2.31,.56,.84,.144,.028)
        }
      }
      if (bay%2===0) {
        for (const x of [-2.09,-1.48]) cube(g,iron,x,-11,.95,.051,19.2,.051)
        for (let j=0;j<58;j++) cube(g,iron,-1.78,-1.5-j*.33,.95,.64,.035,.032)
      }
    }
  }
  if (style === 'brussels') {
    // The Pearl dining pod, a historical detail from the 2017 exhibit.
    const pod = stage(-.81,6.88,-5)
    ell(pod,pearl,0,0,0,1,1,1,low?18:30)
    for (const a of [-1.17,0,1.17]) {
      const port = group(pod)
      port.rotation.y = a
      hoop(port,steel,0,.04,.874,.477,.047)
      ell(port,glass,0,.04,.895,.46,.46,.12)
      cube(port,pale,0,.24,1.01,.41,.026,.019)
    }
    cyl(pod,steel,0,-.94,0,.48,.28,.42)
    for (const x of [-1,1]) rod(pod,steel,[.51*x,-.75,0],[x,-5,0],.031)
    gallery(stage(-1.99,8.28,-2.3),5.61,2.9)
  }
  if (style === 'thermal') {
    for (const h of [1.3,5,6,8]){
      const g=stage(-1.13,7.1,-h)
      cube(g,wall,0,-.19,0,3.6,.38,3.3)
      cube(g,trim,0,-.086,1.654,3.61,.079,.025)
      cube(g,pale,0,-.34,-1.63,3.6,.68,.55)
    }
    for (const side of [-1,1]) {
      const pier=stage(-1.13,7.14,-10)
      cube(pier,pale,side*1.36,4.17,-.65,.24,8.34,1.57)
    }
    for (const a of [-1.31,-.99]) {
      const cave=stage(a,8.65,-10)
      cube(cave,paint,0,.91,0,2.34,1.82,.25)
      for (const side of [-1,1]) cube(cave,pale,side*1.06,.91,.15,.19,1.82,.33)
    }
  }
  if (style === 'capsule') {
    // Pressure shell, viewing port, hatches, copper landing struts and bolted flange.
    const g = group(base, 0, 1.99, 0)
    ell(g, pearl, 0, 0, 0, 1.58, 1.53, 1.57, 36)
    for (let side of [-1, 1]) {
      cyl(g, steel, 0, side * 1.31, 0, 0.86, 0.16)
      hoop(g, paint, 0, side * 0.94, 0, 1.19, 0.055).rotation.x = Math.PI / 2
    }
    cyl(g, pale, 0, 1.53, 0, 0.68, 0.28)
    cyl(g, neon, 0, 1.69, 0, 0.43, 0.06)
    for (let a of [0, 1.7, -1.7]) {
      const h = group(g, 0, 0, 0)
      h.rotation.y = a
      hoop(h, steel, 0, 0, 1.38, 0.73, 0.14)
      hoop(h, neon, 0, 0, 1.5, 0.67, 0.031)
      ell(h, glass, 0, 0, 1.49, 0.65, 0.65, 0.19, 24)
      for (let i = 0; i < 12; i++)
        ell(h, trim, 0.78 * Math.sin(i * 0.524), 0.78 * Math.cos(i * 0.524), 1.51, 0.045, 0.045, 0.035, 8)
    }
    for (let x of [-1, 1])
      for (let z of [-1, 1]) {
        rod(g, steel, [x * 0.84, -0.84, z * 0.84], [x * 1.39, -1.94, z * 1.39], 0.096)
        cyl(g, trim, x * 1.39, -1.94, z * 1.39, 0.26, 0.108)
      }
    for (let x of [-1, 1]) rod(g, steel, [x * 0.57, 1.34, 0], [x * 0.57, 2.27, 0], 0.044)
    rod(g, steel, [-0.57, 2.27, 0], [0.57, 2.27, 0], 0.045)
  }
  if (style === 'temple') {
    for (let i = -2; i <= 2; i++) {
      const g = stage(0.5 + i * 0.48, 7.2, -upper)
      for (let j = 0; j < 3; j++) cube(g, pearl, 0, j * 0.22 + 0.11, 0, 2.8 - j * 0.34, 0.22, 2.82 - j * 0.32)
      cyl(g, pale, 0, 4.15, 0, 0.5, 7, 0.64, 18)
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6
        cyl(g, pearl, 0.54 * Math.cos(a), 4.15, 0.54 * Math.sin(a), 0.066, 7.1, 0.105, 6)
      }
      for (let j = 0; j < 3; j++)
        cube(g, j === 1 ? gold : pearl, 0, 7.68 + j * 0.22, 0, 1.53 + j * 0.31, 0.23, 1.53 + j * 0.31)
      cube(g, pale, 0, 8.58, 0, 3.67, 0.64, 2.33)
    }
    const t = stage(-1.01, 6.14, -upper)
    cyl(t, gold, 0, 3, 0, 0.09, 6)
    for (const x of [-1, 0, 1]) {
      rod(t, gold, [0, 4.25, 0], [0.68 * x, 4.7, 0], 0.086)
      cyl(t, gold, 0.68 * x, 5.24, 0, 0.068, 1.17)
      cyl(t, gold, 0.68 * x, 5.99 + (x ? 0 : 0.28), 0, 0.012, 0.6, 0.22)
    }
  }
  if (['arches', 'aquarium', 'grotto'].includes(style))
    for (let i = -2; i <= 2; i++) arch(stage(-.17+i*.49, style==='aquarium'?8.4:7.25,style==='aquarium'?-10:-upper))
  if (['wreckage','grotto','gallery'].includes(style)) {
    const wreck = stage(style==='grotto'?-1.68:-.86, 7.15, -upper)
    wreck.rotation.z = style==='gallery'?-.094:.018
    boat(wreck)
  }
  if (style==='wreckage') {
    for(let i=0;i<6;i++) gallery(stage(.11+i*.89,8.65,-2.14),3.24,2.18)
  }
  if (style==='aquarium') {
    for(let i=0;i<18;i++){
      const g=stage(i*.349,11.4,-10)
      for(let j=0;j<5;j++){
        const rock=mesh(g,new T.DodecahedronGeometry(1,0),j%2?stone:trim,2.2*Math.sin(8*i+j),.51+j*.55,.77*Math.cos(j))
        rock.rotation.set(i,j,i-j)
        rock.scale.set(1.42,1.16,.9)
      }
    }
  }
  if (['stage', 'gallery', 'thermal', 'twins'].includes(style)) {
    for (let i = 0; i < 3; i++)
      gallery(
        stage(i * 1.81 + 0.51, 7.8, style === 'stage' ? -2.75 : -3.1),
        6.74,
        style === 'stage' ? 3.3 : 2.3,
      )
  }
  if (style === 'thermal') {
    // Y-40 Studios gives the clear tunnel as 13 x 1.6 m, suspended
    // between 2.5 and 5 m. Its orientation in the room is approximate.
    const tunnel = stage(.17, 5.36, -5)
    cube(tunnel, pale, 0, .045, 0, 13, .09, 1.6)
    for (const side of [-1, 1]) {
      const z = side * .77
      for (const y of [.13, 2.46]) cube(tunnel, steel, 0, y, z, 13, .068, .052)
      cube(tunnel, neon, 0, .19, z, 12.97, .026, .054)
      for (let i = -3; i <= 3; i++)
        cube(tunnel, steel, 2.15*i, 1.25, z, .033, 2.5, .046)
    }
    const acrylic = new T.ShaderMaterial({
      uniforms: sea.u, vertexShader: vertex, transparent: true, depthWrite: false,
      fragmentShader: common + `
        varying vec3 P,N;
        void main(){
          vec3 v=normalize(cameraPosition-P);
          float angle=clamp(dot(normalize(N),v),0.,1.);
          float rim=pow(1.-angle,3.);
          float stripe=smoothstep(.955,1.,sin((P.y+.41*v.y)*14.3+P.z*.07));
          vec3 c=vec3(.44,.77,.78)*(.73+.48*caustic(P)+.28*stripe);
          gl_FragColor=vec4(fogMix(c,P),.14+.6*rim+.13*stripe);
        }`,
    })
    // A separate transparent draw keeps glass out of the opaque batch.
    const pane = cube(scene, acrylic, tunnel.position.x, -3.75, tunnel.position.z, 13, 2.5, 1.6)
    pane.rotation.copy(tunnel.rotation)
    pane.name = 'Y-40 tunnel'
  }
  if (style === 'gallery') {
    const tunnel = stage(-0.29, 6.68, -6)
    cube(tunnel,trim,0,.075,0,9,.15,2.04)
    for (const x of [-4.28,4.28]) cube(tunnel,pale,x,-5.5,0,.35,11,1.67)
    for (const z of [-1, 1]) for (const y of [0, 2.15]) cube(tunnel, pale, 0, y, z, 9, 0.18, 0.16)
    for (let i = -4; i <= 4; i++) for (let z of [-1, 1]) cube(tunnel, steel, i, 1, z, 0.064, 2.2, 0.065)
  }

  if (['steps', 'mill', 'terrace', 'stripes', 'hub', 'cobalt', 'brussels', 'portholes'].includes(style)) {
    const levels = {
      steps: [1.2, 2, 3, 6, 12],
      terrace: [1.3, 5, 10, 20],
      mill: [1.4, 3, 5, 7, 9, 11],
      hub: [1.3, 2.5, 5, 10],
      stripes: [1.3, 2.5, 5, 10],
    }[style] || [1.3, 2.5, 4, upper]
    for (const [i, h] of levels.entries()) {
      const a = .36 + .56 * (i - 1.4)
      const g = stage(a, 6.96, -h)
      if (h===upper) continue // The landing itself is already tiled at this depth.
      cube(g, pale, 0, -0.17, 0, 3.66, 0.34, 3.23)
      cube(g, neon, 0, -0.09, 1.63, 3.65, 0.061, 0.04)
      if (upper - h > 0.3)
        for (let x of [-1.55, 1.55]) cyl(g, steel, x, (h - upper) / 2, -0.36, 0.094, upper - h)
      if (['mill', 'terrace'].includes(style)) rail(g, 0, 0, -1.35, 3.43, 0.8)
    }
  }
  if (['rails', 'rings', 'ladder', 'mill', 'twins', 'portholes'].includes(style)) {
    const g = stage(-.84, Math.max(r+.73,6.03), -upper)
    if (style === 'rails' || style === 'rings') rail(g, 0, 0, 0, 6.1)
    for (let i of [-1, 1]) cyl(g, steel, 0.53 * i, upper * 0.5, 0, 0.065, upper)
    for (let h = 0.18; h < upper; h += 0.35) rod(g, steel, [-0.53, h, 0], [0.53, h, 0], 0.046)
  }
  if (['twins', 'rails', 'portholes', 'stripes', 'terrace'].includes(style)) {
    const d = dive.site.max - 1.64
    for (let a of [-1.41, 1.33]) {
      const g = stage(a, r - 1.05, -d)
      cyl(g, neon, 0, d / 2, 0, 0.018, d)
      cyl(g, pale, 0, 0, 0, 0.28, 0.068)
      for (let j = 1; j < d; j++) cyl(g, paint, 0, d - j, 0, 0.021, 0.18)
    }
  }
  for (let h = upper + 2; h < dive.site.max - 1; h += 5) {
    if (['ladder', 'portholes', 'stage', 'capsule', 'cobalt', 'gallery'].includes(style)) {
      const g = stage(0.28, r - 0.11, -h)
      hoop(g, steel, 0, 0, 0, 0.659, 0.09)
      ell(g, glass, 0, 0, 0, 0.64, 0.64, 0.05)
      hoop(g, neon, 0, 0, 0.055, 0.61, 0.03)
      cube(g, pale, 0, 0.31, 0.071, 0.82, 0.059, 0.039)
    }
  }
  if (style === 'mill' || style === 'stage') {
    for (let i = 0; i < 12; i++) {
      const g = stage(i * 0.5236, 8, -1)
      cyl(g, trim, 0, 0, 0, 0.29, 0.6)
      cyl(g, neon, 0, -0.32, 0, 0.24, 0.038)
    }
  }
  if (style === 'skyline') {
    for (let pane = 0; pane < 3; pane++) {
      const g = stage(-0.3 + pane * 0.89, 7.87, -4.66)
      const sky = sea.mat(0x6cc4ec, 0.41, 0.87)
      cube(g, sky, 0, 0, 0, 7.47, 4.86, 0.15)
      for (let j = 0; j < 17; j++) {
        const x = -3.5 + j * 0.435,
          height = 1.58 + 0.93 * Math.sin(47 * j + pane * 4) + 0.34 * Math.cos(j)
        const h = j === 5 && pane === 1 ? 4.31 : height
        cube(g, j % 3 ? trim : steel, x, h / 2 - 2.4, 0.112, 0.397, h, 0.05)
        if (h > 3) cyl(g, steel, x, h - 2.32, 0.112, 0.013, 0.53, 0.126)
        for (let f = 0.16; f < h - 0.09; f += low ? 0.31 : 0.19)
          cube(g, j % 2 ? sky : pale, x, f - 2.39, 0.142, 0.331, 0.057, 0.018)
      }
      for (let i = -3; i <= 3; i++) cube(g, paint, i * 1.24, 0, 0.21, 0.088, 4.86, 0.123)
      for (let s of [-1, 1]) cube(g, steel, 0, s * 2.42, 0.18, 7.51, 0.142, 0.13)
    }
  }
  if (style === 'chess') {
    const g = stage(-.89, 6.65, -6.5)
    cube(g, trim, 0, -0.16, 0, 6, 0.24, 3.62)
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++)
        cube(g, (i + j) % 2 ? pearl : paint, (i - 3.5) * 0.73, 0, (j - 3.5) * 0.45, 0.73, 0.1, 0.45)
    for (let j of [-1, 1]) for (let side of [-1, 1]) cyl(g, steel, j * 2.79, -1.85, side * 1.54, 0.15, 3.6)
    for (let j = 0; j < 8; j++) {
      const m = j === 2 || j === 5 ? glass : pearl,
        x = (j - 3.5) * 0.73,
        z = [1.1, -0.22, 0.68, -1.11, 0.68, -0.68, 1.1, -1.11][j]
      cyl(g, m, x, 0.132, z, 0.26, 0.17, 0.304)
      cyl(g, m, x, 0.52, z, 0.106, 0.63, 0.223)
      cyl(g, m, x, 0.82, z, 0.217, 0.11, 0.17)
      if (m !== glass) ell(g, m, x, 1.04, z, 0.213, 0.218, 0.213)
      else {
        cyl(g, m, x, 0.99, z, 0.222, 0.3)
        for (let i = 0; i < 6; i++)
          cube(
            g,
            m,
            x + 0.177 * Math.cos(i * 1.047),
            1.207,
            z + 0.177 * Math.sin(i * 1.047),
            0.104,
            0.142,
            0.107,
          )
      }
    }
    for (let i = 0; i < 4; i++) arch(stage(1.59 + 0.49 * i, 7.43, -upper))
  }
  if (style === 'glacier') {
    // A continuous, faceted ice wall with an opening onto the mall.
    const frost=sea.mat(0xa7daef,.88,.23)
    gallery(stage(-.70,8.17,-2.4),5.37,3.36)
    for (let j = 0; j < 40; j++) {
      const angle=j*2*Math.PI/40
      const opening=Math.abs(Math.atan2(Math.sin(angle+.7),Math.cos(angle+.7)))<.36
      const h=opening ? .7+.27*Math.cos(j*2) : 3.84+1.13*Math.sin(j*4.31)
      const g=stage(angle,7.79+.27*Math.sin(j),-upper)
      const ice=mesh(g,new T.IcosahedronGeometry(1,low?0:1),j%3?frost:pearl,0,.38*h,0)
      ice.rotation.set(.08*Math.sin(j),j,.13*Math.cos(j*3))
      ice.scale.set(1.25,.81*h,1.27)
    }
  }
  if (style === 'silo') {
    for (let j = 0; j < 9; j++) {
      const g = stage(0.42 + j * 0.69813, 5.86, -upper)
      for (let k = -2; k <= 2; k++) cyl(g, neon, 0.845 * k, 0.48, 0, 0.026, 0.96)
      for (let h of [0.49, 0.96]) rod(g, neon, [-2.13, h, 0], [2.13, h, 0], 0.034)
    }
  }
  bake(root)
}
