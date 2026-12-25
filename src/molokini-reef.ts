// The outer wall of Molokini. It falls from a bench a few metres down to more
// than 60 m without a break, and divers drift along it:
// https://dlnr.hawaii.gov/dar/marine-managed-areas/hawaii-marine-life-conservation-districts/maui-molokini-shoal/
// The state notes small colonies of black coral on it, left after the trees
// were cut for jewellery. The exact relief is composed for the game.
import * as T from 'three'
import { randGen, V, vec } from './ocean.ts'
import { fishSchool } from './fish-school.ts'
import { branches, finish, growth, paint, plant } from './vedra-reef.ts'

const { sin, cos, min, max, tanh, exp, floor, log, sqrt, abs, PI } = Math
const smooth = (x: number) => { const u = min(1,max(0,x)); return u*u*(3-2*u) }
export const benchLip = 5.2, blackCoralDepth = 30
const lipAt = (z: number) => benchLip+.8*sin(.21*z+.6)+.45*sin(.57*z+2)
// Overhangs in the shade, where the black coral hangs: depth and place along
// the wall, height and width in metres.
const caves = [[33,-5.5,1.7,4.6],[37.5,5,1.5,5.2],[46,-1.5,2.0,6],[21,8.5,1.4,3.4],[13.5,-10,1.1,3.2]] as const
// Beds of ash of unequal hardness, stepped by joints and cut by chutes.
function face(z: number, depth: number) {
  const bed = depth+.075*z+.55*sin(.23*z+1)+.35*sin(.71*z+.4*depth)
  let out = .62*tanh(2.4*sin(1.31*bed+.9*sin(.37*bed)))+.36*tanh(2*sin(2.9*bed+.5*z))+.75*sin(.47*z+.6*sin(.11*depth))+.5*sin(1.13*z+.09*depth+2)
  out += .42*sin(.19*depth+.3*z)
  const chute = sin(.29*z+.8+.25*sin(.13*depth))
  out -= 1.7*max(0,chute-.72)/.28
  for (const [at,along,tall,wide] of caves) out -= 2.1*exp(-(((depth-at)/tall)**2)-(((z-along)/wide)**2))-1.15*exp(-(((depth-at+1.8*tall)/tall)**2)-(((z-along)/(1.2*wide))**2))
  // Keep the swimmer’s circle free of the boldest corners.
  return 2.1-log(1+exp(3*(2.1-out)))/3
}
export function craterWall(low: boolean) {
  const sides = low ? 56 : 100, shelf = low ? 9 : 13, drop = low ? 34 : 56
  const pos: number[] = [], light: number[] = [], index: number[] = [], rng = randGen(43820)
  for (let j = 0; j <= shelf+drop; j++) for (let i = 0; i <= sides; i++) {
    // Close together beside the line. The far ends are lost in the haze.
    const u = 2*i/sides-1, z = 21*u+54*u**5, away = z*z/900, lip = lipAt(z)
    let x: number, y: number, open: number
    if (j < shelf) {
      const back = 44*(1-j/shelf)**1.7, hump = .75*max(0,sin(.47*z+.29*back))*sin(.36*back+.9)+.22*(rng()-.5)
      x = -10.6-away+face(z,lip)*.5-back
      y = min(-1.6,-lip+.30*smooth(back/4)+.045*back+hump*smooth(back/1.6))
      open = 1.02+.12*hump
    } else {
      const down = (j-shelf)/drop, depth = lip+94*(.40*down+.60*down**2.3), rise = smooth((depth-lip)/1.8), out = face(z,depth)
      x = -10.6-away+face(z,lip)*.5*(1-rise)+out*rise-.018*(depth-lip)+.20*(rng()-.5)
      y = -depth+(j > shelf ? .20*(rng()-.5) : 0)
      // What lies under a ledge sees little of the surface.
      open = .90+.30*tanh(1.5*(out-face(z,depth-1.2)))-.10*tanh(face(z,depth-2.6)-out)
    }
    pos.push(x,y,z); light.push(min(1.16,max(.30,open)))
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

// Lobe coral grows as rounded mounds, cauliflower coral as heads of blunt
// branches. Both are domes on a grid; the valleys between the knobs are dark.
export function coral(low: boolean, seed: number, relief: number, deep: number, pale: number) {
  const rng = randGen(seed), out = paint(), rows = 4, sides = 9, valley = vec(deep), knob = vec(pale)
  const put = (r: number, tilt: number, a: number, bump: number, shade: number) => {
    const c = valley.clone().lerp(knob,min(1,max(0,.55+.60*bump)))
    out.xyz.push(r*sin(tilt)*cos(a),.78*r*cos(tilt)-.06,r*sin(tilt)*sin(a)); out.flex.push(0)
    out.rgb.push(c.r*shade,c.g*shade,c.b*shade)
  }
  put(1+.3*relief,0,0,.6,1)
  for (let j = 1; j <= rows; j++) for (let i = 0; i < sides; i++) {
    const tilt = .56*PI*(j+.5*(rng()-.5)*(j < rows ? 1 : 0))/rows, a = 2*PI*(i+.6*(rng()-.5))/sides, bump = ((i+j)%2 ? .55 : -.55)+.9*(rng()-.5)
    put(1+relief*bump-(j === rows ? .10 : 0),tilt,a,bump,j === rows ? .40 : j === rows-1 ? .78 : 1)
    const k = 1+(j-1)*sides+i, next = 1+(j-1)*sides+(i+1)%sides
    if (j === 1) out.index.push(0,next,k)
    else out.index.push(k-sides,next-sides,k, next-sides,next,k)
  }
  return finish(out)
}

export function craterReef(world) {
  const { scene, sea, low } = world, rng = randGen(24519), wall = scene.getObjectByName('Offshore relief') as T.Mesh<T.BufferGeometry>
  const { position, normal, lightAccess } = wall.geometry.attributes, { columns, shelfRows } = wall.geometry.userData
  const p = V(), n = V(), up = V(0,1,0), ob = new T.Object3D()
  const socket = (i: number) => {
    p.fromBufferAttribute(position,i); n.fromBufferAttribute(normal,i)
    // Every normal looks out of the rock, up from the bench and off the wall.
    if (floor(i/columns) < shelfRows ? n.y < 0 : n.x < 0) n.negate()
  }
  const clump = (at: T.Vector3) => sin(.61*at.z+.3*at.y)+.7*cos(.83*at.y-.4*at.z+.12*at.x)
  function heads(want: number, first: number, last: number, size: number, lie: number) {
    const list: T.Matrix4[] = []
    for (let k = 0; k < want*30 && list.length < want; k++) {
      const row = first+floor((last-first)*rng()**1.5), i = row*columns+floor(columns*(.10+.80*rng()))
      socket(i)
      if (p.y < -28 || n.y < -.25 || lightAccess.getX(i) < .55 || clump(p) < -.35 || Math.hypot(p.x,p.z) > 34) continue
      const s = size*(.45+1.1*rng()**2), out = n.clone().addScaledVector(up,.55).normalize()
      if (p.x+1.6*s > -6.6) continue
      ob.position.copy(p).addScaledVector(n,-.10*s); ob.quaternion.setFromUnitVectors(up,out); ob.rotateY(2*PI*rng())
      ob.scale.set(s*(.85+.4*rng()),s*lie*(.8+.5*rng()),s*(.85+.4*rng())); ob.updateMatrix()
      list.push(ob.matrix.clone())
    }
    return list
  }
  const rows = position.count/columns
  plant(scene,'Coral heads',coral(low,311,.07,0x9a7440,0xd9b06c),growth(sea,'CORAL'),heads(low ? 170 : 425,0,floor(rows*.56),.56,.78),.02)
  plant(scene,'Cauliflower coral',coral(low,97,.15,0x8a5650,0xe8a898),growth(sea,'CORAL'),heads(low ? 80 : 160,0,floor(rows*.50),.33,1.1),.02)
  // Black coral is golden brown while it lives. It roots under ledges.
  const trees: T.Matrix4[] = [], roots: T.Vector3[] = [], deepest = -(world.dive.target+20)
  if (deepest < -blackCoralDepth) for (let k = 0, want = low ? 18 : 42; k < want*160 && trees.length < want; k++) {
    socket(shelfRows*columns+floor(rng()*(position.count-shelfRows*columns)))
    if (p.y > -blackCoralDepth-.3 || p.y < deepest || abs(p.z) > 17 || n.x < .35 || n.y > .55 || roots.some(o => o.distanceToSquared(p) < .5)) continue
    if (!caves.some(([at,along,tall,wide]) => abs(-p.y-at) < 2.4*tall && abs(p.z-along) < 1.5*wide) && rng() > .16) continue
    const out = V(.85*n.x,.42,.5*n.z+.6*(rng()-.5)).normalize(), across = V().crossVectors(out,up).normalize().applyAxisAngle(out,2*(rng()-.5)), s = 1.2+1.1*rng()
    if (p.x+1.1*s > -6.4) continue
    ob.matrix.makeBasis(across,out,V().crossVectors(across,out)).scale(V(s,s,s)).setPosition(p.addScaledVector(out,-.04))
    trees.push(ob.matrix.clone()); roots.push(p.clone())
  }
  if (trees.length) plant(scene,'Black coral',branches(low,1907,0x7a4a28,0xf0b45c,[-.9,-.5,-.1,.3,.8],low ? .020 : .017,3),growth(sea,'GORGONIAN'),trees,.2)
}

// Pyramid butterflyfish stand off the lip in a cloud, chocolate-dip chromis
// keep close to the rock and black durgon cruise between them.
export function craterFish(world) {
  const first = world.school, casts = [first]
  const drift = (deep: number, tall: number, wide: number, off: number, pace: number) => (t: number, m, p: T.Vector3) => {
    const a = pace*t+6.3*m.a, z = wide*(2*m.b-1)+1.5*sin(a+4*m.c)
    p.set(-8.05+off*m.c+.42*sin(1.3*a+5*m.e),-deep-tall*m.e-.30*sin(.8*a+7*m.f),z-1.5)
  }
  for (const cast of [
    { stock: ['pyramid','pyramid',world.low ? 72 : 94,5,8,11,14], small: true, glow: .52, route: drift(3.6,10.5,9,3.3,.16) },
    { stock: ['dip','dip',world.low ? 52 : 54,9,12,16,21], small: true, glow: .30, route: drift(7,17,9,1.25,.24) },
  ] as const) {
    fishSchool(world,false,cast as never)
    casts.push(world.school)
  }
  world.school = (t: number, d: number) => { for (const school of casts) school(t,d) }
}
