// The drowned shoal beside the game line at Es Vedrà. The terrain, distances
// and line are composed for the game and cannot be used to plan a dive. It
// borrows from La Bota, a mile north-west of the islet, where the bottom lies
// near 70 m and the first platform is at about 30 m:
// https://www.santjosep.net/en/active-tourism/diving/la-bota-ibiza/
// Red gorgonians stay in the shade below 35 m around here:
// https://usa.oceana.org/blog/es-vedra-and-sa-bota/
import * as T from 'three'
import { common, randGen, V, vec } from './ocean.ts'
import { fishSchool } from './fish-school.ts'
import { solidNoise, speckle } from './seascape.ts'

const { sin, cos, min, max, abs, tanh, exp, floor, PI } = Math
const smooth = (x: number) => { const u = min(1,max(0,x)); return u*u*(3-2*u) }
// Depth where the seagrass ends and the wall begins, and where fans start.
export const shoalLip = 8.4, gorgonianDepth = 35.5
// The floor of the hollow that the groupers keep to.
export const hollow = { depth: 24.5, z: -1.6 } as const

const lipAt = (z: number) => shoalLip+.55*sin(.31*z+1)+.35*sin(.83*z)
// Broken limestone. Blocks of uneven size stand out or have fallen away, each
// with a flat top and an undercut foot. Gullies cut down through them.
const chance = (row: number, column: number) => { const h = sin(row*127.1+column*311.7)*43758.55; return h-floor(h) }
function block(row: number, f: number, z: number) {
  const c = z/(2.6+1.9*chance(row,5))+7*chance(row,9), column = floor(c), g = smooth((c-column-.80)/.20)
  const out = (k: number) => 2.5*chance(row,k)**1.3-1.05
  return mixTo(out(column),out(column+1),g)+1.05*(1-f)
}
function face(z: number, depth: number) {
  const tilted = (depth+.75*sin(.17*z+1)+.40*sin(.53*z+.2*depth)+.07*z)/2.7, bed = tilted+.30*sin(2.3*tilted+.23*z)
  const row = floor(bed), f = bed-row, cave = exp(-(((depth-hollow.depth)/2.2)**2)-(((z-hollow.z)/4.6)**2))
  let out = mixTo(block(row,f,z),block(row+1,0,z),smooth((f-.76)/.24))*(1-.7*cave)
  out += .70*sin(.21*z+.8)*sin(.13*depth+1)+.45*sin(.44*z+.10*depth)
  out -= 1.5*max(0,sin(.33*z+2.2+.3*sin(.12*depth))-.66)/.34
  out += 1.9*exp(-(((depth-31.5-.6*sin(.4*z))/1.9)**2))
  out -= 2.0*cave
  // Keep the swimmer’s circle free of the boldest corners.
  return 2.5-Math.log(1+exp(3*(2.5-out)))/3
}
export function shoalWall(low: boolean) {
  const sides = low ? 56 : 104, shelf = low ? 8 : 13, drop = low ? 35 : 57
  const pos: number[] = [], light: number[] = [], index: number[] = []
  const rng = randGen(71071)
  for (let j = 0; j <= shelf+drop; j++) for (let i = 0; i <= sides; i++) {
    // Close together beside the line. The far ends are lost in the haze.
    const u = 2*i/sides-1, z = 20*u+36*u**5, wide = z*z/480, lip = lipAt(z)
    let x: number, y: number, open: number
    if (j < shelf) {
      // Level ground behind the lip, with humps of rock through the grass.
      const back = 19*(1-j/shelf)**1.25, hump = .62*max(0,sin(.62*z+.31*back))*sin(.47*back+.8)+.16*(rng()-.5)
      x = -10.4-wide+face(z,lip)*.45-back
      y = -lip+.40*smooth(back/5)+hump*smooth(back/1.5)-.035*back
      open = .94+.14*hump
    } else {
      const down = (j-shelf)/drop, depth = lip+76*(.42*down+.58*down**2.2), rise = smooth((depth-lip)/2.4), out = face(z,depth)
      x = -10.4-wide+mixTo(face(z,lip)*.45,out,rise)-.012*(depth-lip)+.16*(rng()-.5)
      y = -depth+(j > shelf ? .16*(rng()-.5) : 0)
      // Undercuts see little of the surface.
      open = .84+.26*tanh(1.4*(out-face(z,depth-1.3)))
    }
    pos.push(x,y,z); light.push(min(1.12,max(.34,open)))
    if (i && j) { const k = pos.length/3-1, above = k-sides-1; index.push(above-1,above,k-1, k-1,above,k) }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('lightAccess',new T.Float32BufferAttribute(light,1))
  g.setIndex(index)
  g.computeVertexNormals()
  g.userData.columns = sides+1
  g.userData.shelfRows = shelf
  return g
}
const mixTo = (a: number, b: number, k: number) => a+(b-a)*k

// Everything that grows here shares one material. Ribbons bend with the
// surge, fans hardly move. The lamp brings back the red that the sea takes.
export function growth(sea, name: string) {
  const material = new T.ShaderMaterial({
    uniforms: name === 'CORAL' ? { ...sea.u, speckle: { value: speckle() } } : sea.u, side: T.DoubleSide, defines: { [name]: 1 },
    vertexShader: `
    uniform float t;
    attribute vec3 pigment;
    attribute float flex;
    varying vec3 P,N,albedo;
    void main(){
      vec4 p=instanceMatrix*vec4(position,1.);
      float phase=t*1.05+.38*p.z+.52*p.x+instanceMatrix[3].z;
      p.xz+=flex*vec2(.30*sin(phase)+.12,.22*cos(phase*.83)+.05*sin(phase*2.7));
      P=p.xyz;N=mat3(instanceMatrix)*normal;albedo=pigment;
      #ifdef CORAL
      // No two heads share a shade.
      vec3 own=fract(sin(instanceMatrix[3].xyz*vec3(12.99,78.23,37.72))*437.58);
      albedo*=(.72+.52*own.x)*mix(vec3(1.),vec3(.92,1.06,.98),own.y);
      #endif
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader: common+(name === 'CORAL' ? solidNoise : '')+`
    varying vec3 P,N,albedo;
    void main(){
      vec3 n=normalize(N);
      #ifdef CORAL
      // Knobs and polyps, finer than the mesh. They fade before they shimmer.
      float near=1.-smoothstep(9.,22.,distance(P,cameraPosition));
      float knob=near>0.?solid(turned*P*24.):.5, pit=mix(.55,knob,near);
      vec3 px=dFdx(P), py=dFdy(P), ax=cross(py,n), ay=cross(n,px);
      float area=dot(px,ax);
      n=normalize(abs(area)*n-.040*near*sign(area)*(dFdx(knob)*ax+dFdy(knob)*ay)+.0000001);
      #endif
      float daylight=.30+.70*exp(.045*P.y);
      float lit=.50+.62*abs(dot(n,vec3(-.36,.9,.26)))+.62*caustic(P)*exp(.1*min(P.y,0.));
      #ifdef SEAGRASS
      vec3 c=2.3*albedo*vec3(.80,1.,.95)*lit*daylight*(1.-.79*dusk);
      #else
      // Without a lamp the red turns to a dull violet at this depth.
      vec3 c=1.9*albedo*vec3(.86,.92,1.15)*lit*daylight*(1.-.79*dusk);
      #endif
      #ifdef CORAL
      c*=vec3(1.62,1.22,.86)*(.45+.55*smoothstep(-.6,.7,n.y))*(.62+.66*smoothstep(.10,.85,pit));
      #endif
      c+=albedo*vec3(1.35,1.05,.92)*(1.3*lamp(P)+.9*torchIrradiance(P));
      gl_FragColor=vec4(fogMix(c,P),1.);
    }`,
  })
  return material
}
export type Paint = { xyz: number[], rgb: number[], flex: number[], index: number[] }
export const paint = (): Paint => ({ xyz: [], rgb: [], flex: [], index: [] })
export function finish({ xyz, rgb, flex, index }: Paint) {
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('pigment',new T.Float32BufferAttribute(rgb,3))
  g.setAttribute('flex',new T.Float32BufferAttribute(flex,1))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
// A shoot of Posidonia: long, flat, blunt leaves, browner towards the tips.
function shoots(low: boolean) {
  const rng = randGen(4711), out = paint(), green = vec(0x4d7a2a), pale = vec(0x7f9a45), old = vec(0x7d6a3c), leaves = low ? 7 : 13, rows = 2
  for (let i = 0; i < leaves; i++) {
    const a = 2*PI*rng(), r = .30*Math.sqrt(rng()), tall = .42+.42*rng(), lean = .10+.26*rng(), way = 2*PI*rng(), wide = .015+.007*rng()
    const x = r*cos(a), z = r*sin(a), shade = green.clone().lerp(pale,.7*rng())
    for (let j = 0; j <= rows; j++) {
      const v = j/rows, bow = lean*v*v, k = out.flex.length, c = shade.clone().lerp(old,.55*max(0,v-.6)/.4), light = .20+.95*v
      for (const side of [-1,1]) {
        out.xyz.push(x+bow*cos(way)+side*wide*sin(way),tall*(v-.13*v*v),z+bow*sin(way)-side*wide*cos(way))
        out.rgb.push(c.r*light,c.g*light,c.b*light); out.flex.push(v*v*tall)
      }
      if (j) out.index.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  return finish(out)
}
// A flat fan of branches that fork and never join.
export function branches(low: boolean, seed: number, root: number, end: number, stems: readonly number[], thick: number, forks: number) {
  const rng = randGen(seed), out = paint(), stem = vec(root), tip = vec(end)
  function branch(x: number, y: number, heading: number, span: number, r: number, left: number) {
    const ex = x+span*sin(heading), ey = y+span*cos(heading), k = out.flex.length
    for (const [px,py,w] of [[x,y,r],[ex,ey,r*.80]]) {
      const c = stem.clone().lerp(tip,min(1,Math.hypot(px,py)*1.15)), bow = .10*sin(3.1*px+1)*py
      for (const side of [-1,1]) {
        out.xyz.push(px+side*w*cos(heading),py-side*w*sin(heading),bow+side*w*.5)
        out.rgb.push(c.r,c.g,c.b); out.flex.push(.05*py*py)
      }
    }
    out.index.push(k,k+1,k+2, k+2,k+1,k+3)
    if (!left) return
    for (const side of [-1,1]) branch(ex,ey,heading*.90+side*(.20+.30*rng()),span*(.74+.20*rng()),r*.80,left-1)
  }
  for (const a of stems) branch(0,-.04,a,.20+.05*rng(),thick,forks)
  return finish(out)
}
export function plant(scene: T.Scene, name: string, g: T.BufferGeometry, material: T.Material, list: T.Matrix4[], margin: number) {
  const m = new T.InstancedMesh(g,material,list.length)
  list.forEach((at,i) => m.setMatrixAt(i,at))
  m.name = name; m.userData.sceneryMargin = margin
  scene.add(m)
  return m
}

export function shoal(world, terrain: T.Mesh<T.BufferGeometry>) {
  const { scene, sea, low } = world, rng = randGen(7131)
  const { position, normal } = terrain.geometry.attributes, { columns, shelfRows } = terrain.geometry.userData
  const p = V(), n = V(), up = V(0,1,0), ob = new T.Object3D()
  // Seagrass covers the shelf in patches with bare rock between them. It
  // needs light and a little sediment, so none of it grows on the wall.
  const beds: T.Matrix4[] = []
  for (let k = 0, want = low ? 170 : 310; k < want*5 && beds.length < want; k++) {
    const row = floor(rng()*(shelfRows-1)), column = floor(columns*(.14+.72*rng())), i = row*columns+column
    p.fromBufferAttribute(position,i); n.fromBufferAttribute(normal,i)
    if (n.y < 0) n.negate()
    // Somewhere within the cell, on the plane of the ground.
    const q = V().fromBufferAttribute(position,i+columns+1), u = rng(), v = rng()
    p.lerp(q,u); p.z += (v-.5)*.7
    if (n.y < .72 || sin(.52*p.z+.4)+.8*cos(.61*p.x-.2*p.z) < -.35) continue
    p.y = p.y-.05
    ob.position.copy(p); ob.rotation.set(0,2*PI*rng(),0); ob.scale.setScalar(.80+.55*rng()); ob.updateMatrix()
    beds.push(ob.matrix.clone())
  }
  plant(scene,'Posidonia',shoots(low),growth(sea,'SEAGRASS'),beds,.35)
  // Fans lean out from steep, shaded rock and reach up into the current.
  const fans: T.Matrix4[] = [], roots: T.Vector3[] = []
  const deepest = -(world.dive.target+17)
  if (deepest < -gorgonianDepth) for (let k = 0, want = low ? 25 : 64; k < want*60 && fans.length < want; k++) {
    const i = shelfRows*columns+floor(rng()*(position.count-shelfRows*columns))
    p.fromBufferAttribute(position,i)
    if (p.y > -gorgonianDepth || p.y < deepest || abs(p.z+2) > 13 || sin(.46*p.z)+.8*sin(.38*p.y) < -.5) continue
    n.fromBufferAttribute(normal,i)
    if (n.x < 0) n.negate()
    if (n.x < .45 || n.y > .55 || roots.some(o => o.distanceToSquared(p) < .16)) continue
    const out = V(.62*n.x,.80,.5*n.z+.5*(rng()-.5)).normalize(), across = V().crossVectors(out,up).normalize().applyAxisAngle(out,1.1*(rng()-.5))
    const scale = .80+.75*rng()
    ob.matrix.makeBasis(across,out,V().crossVectors(across,out)).scale(V(scale,scale,scale)).setPosition(p.addScaledVector(out,-.03))
    fans.push(ob.matrix.clone()); roots.push(p.clone())
  }
  if (fans.length) plant(scene,'Red gorgonians',branches(low,812,0x8a1f3c,0xe24a66,[-.62,0,.55],low ? .030 : .023,low ? 3 : 5),growth(sea,'GORGONIAN'),fans,.2)
  return { beds, fans }
}

// Damselfish over the lip, a loose line of barracuda in the blue, and three
// dusky groupers that never go far from their hollow in the wall.
export function shoalFish(world) {
  const first = world.school
  fishSchool(world,false,{ stock: ['chromis','barracuda',world.low ? 44 : 28,5,7,12,14] })
  const second = world.school
  fishSchool(world,false,{ stock: ['grouper','grouper',world.low ? 7 : 3,24,25,26,27], route: (t, m, p) => {
    const a = .085*t+2.1*m.index+.5*sin(.11*t+m.index)
    p.set(-8.55+.42*sin(1.7*a),-hollow.depth-1.05+.75*m.index*.6+.10*sin(.6*t+m.index),hollow.z-1.9+1.9*m.index+1.15*cos(a))
  } })
  const third = world.school
  world.school = (t: number, d: number) => { first(t,d); second(t,d); third(t,d) }
}
