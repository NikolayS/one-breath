// What covers the wall at Es Vedrà: brown algae where the light falls, orange
// and dark sponges under the ledges, and a cloud of damselfish off the lip.
// Yellow anemones and crusts are painted in seascape.ts. Species follow the
// descriptions of the canyons and gorgonian walls next to the islet:
// https://www.padi.com/dive-site/spain/canones-de-vedranell/
// https://usa.oceana.org/blog/es-vedra-and-sa-bota/
import * as T from 'three'
import { randGen, V, vec } from './ocean.ts'
import { fishSchool } from './fish-school.ts'
import { coral } from './molokini-reef.ts'
import { finish, growth, paint, plant } from './vedra-reef.ts'

const { sin, cos, floor, PI } = Math

// A tuft of short, broad fronds that spread and curl, paler at the rim.
function tuft(low: boolean) {
  const rng = randGen(2207), out = paint(), foot = vec(0x93733a), rim = vec(0xf0cf86), fronds = low ? 7 : 10
  for (let i = 0; i < fronds; i++) {
    const a = 2*PI*(i+.7*rng())/fronds, tall = .50+.60*rng(), lean = .12+.56*rng(), wide = .13+.08*rng()
    for (let j = 0; j <= 2; j++) {
      const v = j/2, r = .05+lean*v*v, k = out.flex.length, w = wide*(.22+1.1*v-.25*v*v), c = foot.clone().lerp(rim,v*(.55+.45*rng()))
      for (const side of [-1,1]) {
        out.xyz.push(r*cos(a)-side*w*sin(a),tall*v*(1-.18*v)-.05,r*sin(a)+side*w*cos(a))
        out.rgb.push(c.r,c.g,c.b); out.flex.push(.22*v*v)
      }
      if (j) out.index.push(k-2,k-1,k,k,k-1,k+1)
    }
  }
  return finish(out)
}

export function shoalGrowth(world) {
  const { scene, sea, low } = world, rng = randGen(60113), wall = scene.getObjectByName('Offshore relief') as T.Mesh<T.BufferGeometry>
  const { position, normal, lightAccess } = wall.geometry.attributes, { columns, shelfRows } = wall.geometry.userData
  const p = V(), n = V(), up = V(0,1,0), ob = new T.Object3D()
  const settle = (want: number, size: number, lie: number, first: number, last: number, suits: (open: number) => boolean) => {
    const list: T.Matrix4[] = [], rows = position.count/columns
    for (let k = 0; k < want*60 && list.length < want; k++) {
      const row = floor(first+(last-first)*rng()*rows), i = row*columns+floor(columns*(.12+.76*rng()))
      p.fromBufferAttribute(position,i); n.fromBufferAttribute(normal,i)
      // Every normal looks out of the rock.
      if (row < shelfRows ? n.y < 0 : n.x < 0) n.negate()
      if (Math.hypot(p.x,p.z) > 30 || !suits(lightAccess.getX(i))) continue
      const s = size*(.55+.9*rng()**2)
      if (p.x+1.3*s > -7) continue
      ob.position.copy(p).addScaledVector(n,-.06*s); ob.quaternion.setFromUnitVectors(up,n.clone().addScaledVector(up,.5).normalize()); ob.rotateY(2*PI*rng())
      ob.scale.set(s*(.8+.5*rng()),s*lie*(.75+.5*rng()),s*(.8+.5*rng())); ob.updateMatrix()
      list.push(ob.matrix.clone())
    }
    return list
  }
  const patch = (a: number, b: number) => sin(a*p.z+.5*p.y)+.8*cos(b*p.y-.35*p.z)
  plant(scene,'Brown algae',tuft(low),growth(sea,'ALGAE'),settle(low ? 170 : 400,.27,.95,.06,.60,open => p.y < -7 && p.y > -28 && n.y > -.05 && open > .7 && patch(.55,.71) > -.45),.3)
  const shade = (open: number) => p.y < -10 && p.y > -46 && n.y < .55 && open < 1.02 && patch(.83,.52) > -.2
  plant(scene,'Sponges',coral(low,53,.16,0xa8401c,0xff9a4a),growth(sea,'CORAL'),settle(low ? 60 : 133,.27,.8,.16,.80,shade),.02)
  // A second cast of chromis, close to the lip where the plankton drifts by.
  const before = world.school
  fishSchool(world,false,{ stock: ['chromis','chromis',low ? 100 : 116,7,10,13,17], small: true, glow: .34, route: (t: number, m, at: T.Vector3) => {
    const a = .17*t+6.3*m.a
    at.set(-7.1+3.6*m.c+.40*sin(1.3*a+5*m.e),-4.2-9*m.e**1.3-.35*sin(.8*a+7*m.f),5.5*(2*m.b-1)*(.5+.5*m.f)+1.6*sin(a+4*m.c)-1)
  } })
  const cloud = world.school
  world.school = (t: number, d: number) => { before(t,d); cloud(t,d) }
}
