// The shallow top of the walls off Sharm and Ras Mohammed: a crest within
// reach of a snorkeller and a reef flat behind it. A swimmer who leaves the
// buoy crosses the drop onto it. On the line the wall still melts into the
// light, so nothing here is drawn during a dive.
import * as T from 'three'
import { group, randGen, V } from './ocean.ts'
import { corals, type Colony, type Growth } from './coral-home.ts'
import { reefSites } from './drift.ts'

const { sin, cos, min, max, hypot, exp } = Math

// The upper two metres of the wall, squeezed to end below a swimmer.
export const crestDepth = (y: number) => y < -2.6 ? y : -2.6+(y+2.6)*.62

export function reefTop(w, wall: T.Mesh<T.BufferGeometry>) {
  const { id } = w.dive.site
  if (!reefSites.includes(id)) return
  const { position } = wall.geometry.attributes, rng = randGen(733+id), across = w.low ? 41 : 91
  const rows = w.low ? [0,.5,1.2,2,3,4.1,5.4,7,9] : [0,.3,.7,1.15,1.65,2.2,2.8,3.4,4,4.7,5.4,6.2,7.1,8.2,9.6]
  // Heads of old coral stand on it, with sand grooves in between.
  const heads = Array.from({ length: 13 },(_,i) => ({ x: -13+2.1*i+1.2*rng(), back: 1.1+5.6*rng(), r: .55+.55*rng(), tall: .22+.42*rng() }))
  const height = (x: number, back: number) => {
    const groove = max(0,sin(1.25*x+.7*sin(.6*back)+id))**6*max(0,1-back/5)
    let y = -.42+.16*sin(.83*x+id)*cos(.71*back+.4*x)+.09*sin(2.1*x-1.3*back+id)-.42*groove
    for (const h of heads) y += h.tall*exp(-1.7*((x-h.x)**2+(back-h.back)**2)/h.r**2)
    return min(1,back/.8)*y
  }
  // Continue the upper edge of the wall, column by column, so there is no
  // gap between the two.
  const xyz: number[] = [], light: number[] = [], index: number[] = []
  for (const [j,back] of rows.entries()) for (let i = 0; i < across; i++) {
    const x = position.getX(i), y = height(x,back)
    xyz.push(x,position.getY(i)+y+(back ? .05*(rng()-.5) : 0),position.getZ(i)+back)
    light.push(.68+.36*(y+.42))
    const k = j*across+i
    if (i && j) index.push(k-across-1,k-1,k-across, k-across,k-1,k)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('lightAccess',new T.Float32BufferAttribute(light,1))
  g.setIndex(index)
  g.computeVertexNormals()
  const top = group(w.scene), lip = wall.children[0] as T.Mesh | undefined
  top.name = 'Reef top'
  const flat = new T.Mesh(g,lip?.material ?? wall.material)
  flat.name = 'Reef flat'
  flat.renderOrder = wall.renderOrder
  top.add(flat)
  // Corals crowd together in patches near the drop, where the water is always
  // moving, with bare pavement and sand grooves between them.
  const list: Colony[] = [], normal = g.attributes.normal, corner = (k: number) => V(xyz[3*k],xyz[3*k+1],xyz[3*k+2])
  const patches = w.low ? 5 : 9, crowd: [Growth, number][] = [['table',.42],['fan',.37],['bush',.25],['bush',.20],['fan',.30],['bush',.23]]
  for (let n = 0; n < patches; n++) {
    const middle = (n-(patches-1)/2)*(w.low ? 3.1 : 2.05)+.9*(rng()-.5), depth = .9+3.3*rng()**1.4
    for (const [m,[kind,wide]] of crowd.slice(n%3 === 1 ? 1 : 0,w.low ? 4 : 6).entries()) for (let k = 0; k < 9; k++) {
      const turn = 2.4*m+6.28*rng(), far = m ? .34+.16*m+.07*k : 0, x = middle+far*cos(turn), back = max(.5,depth+.8*far*sin(turn)), size = wide*(.82+.36*rng())
      let i = 1, j = 1
      while (i < across-1 && position.getX(i) < x) i++
      while (j < rows.length-1 && rows[j] < back) j++
      // The point on whichever triangle of this cell lies below it.
      const at = j*across+i, u = min(1,max(0,(x-position.getX(i-1))/(position.getX(i)-position.getX(i-1)))), v = min(1,max(0,(back-rows[j-1])/(rows[j]-rows[j-1])))
      const left = corner(at-1), near = corner(at-across), root = u+v < 1 ? corner(at-across-1).multiplyScalar(1-u-v).addScaledVector(near,u).addScaledVector(left,v) :
        corner(at).multiplyScalar(u+v-1).addScaledVector(left,1-u).addScaledVector(near,1-v)
      const up = V(normal.getX(at),normal.getY(at),normal.getZ(at))
      if (root.y+(kind === 'table' ? .62 : 1)*size > -.95 || up.y < .5 || list.some(o => hypot(o.at.x-root.x,o.at.z-root.z) < .80*(o.size+size))) continue
      list.push({ kind, at: root.addScaledVector(up.lerp(V(0,1,0),.6).normalize(),-.02), up, out: V(sin(turn),0,cos(turn)), size, tone: rng(), seed: 40+7*n+m, fine: !w.low && kind === 'bush' && m < 4 })
      break
    }
  }
  const garden = corals(w,list)
  garden.name = 'Reef flat corals'
  top.add(garden)
  return { top, flat, colonies: list }
}
