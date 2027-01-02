// A scenic reconstruction for the game. The approximate saddle, roof depth and
// span use published figures. The cross sections, relief and currents are art.
import * as T from 'three'
import { sceneImage } from './scene-image.ts'
import { V, group, mesh, common, surfaceLight, randGen, limestone as stoneShader } from './ocean.ts'
import { clamp, smooth, mix } from './engine.ts'
import { archRimDepth, dahabCover, dahabFade, splitRim } from './reef-light.ts'
import { cliffLight, ledgeShadows, rockLight } from './seascape.ts'
export { archRimDepth }
const { PI, sin, cos, pow } = Math
const near = 14,
  far = 40
export const archSpan = { near, far }
const tau = PI * 2
// The reef has two distinct connections. The shallow saddle is a notch
// in its crest, well above the deep arch. Only the nominal depth is sourced.
export function saddleDepth(x, along) {
  const trough = x - 1.6 * sin(.22 * along) - .64 * sin(.49 * along)
  const shoulder = smooth((Math.abs(trough) - 1.5) / 6.8)
  const lumps = .25*fault(x*.81,along*.61)+.09*fault(x*2.2,along*2.7)
  // Both the saddle and the two cliff faces sample this same cap. Small
  // fractures follow the larger channels instead of a level shelf.
  const broad = fault(x*.38 + .12*along, along*.34)
  const broken = fault(.87*x - .16*along, broad + .82*along)
  const spur = smooth((Math.abs(x) - 10)/4)
  const gullies = smooth((broad + .46*broken + .25)/.91)
  const bench = .72 + .38*gullies + .18*broken + .12*spur +
    (.56*spur + .1)*smooth((.82*broad + .25*broken + .22)/.85)
  return mix(6.1 + .13*cos(along*.47), bench, shoulder) + lumps
}
// A common centreline for the rock and the swimmer. The local forward
// direction is -Z. The competition view rotates the entire reef toward the sea.
export function section(s) {
  const a = clamp((s - near) / (far - near))
  return {
    x: 1.12 * sin(a * 5.1) - 0.43 * sin(a * 9.2),
    y: -68.6 + 2.5 * smooth(a) + 0.48 * cos(a * 5),
    w: 10.9 - 0.74 * sin(PI * a) + 0.67 * cos(3 * PI * a),
    h: 13.1 - 0.48 * sin(tau * a) + 0.32 * cos(PI * a),
  }
}
// Sample fractures in the cliff's own plane. Radial bands would show
// through the reef wherever the annular grid opens into the cliff face.
export function fault(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y)
  const lattice = (u, v) => {
    const a = sin(127.1 * u + 311.7 * v) * 43758.5453
    return 2 * (a - Math.floor(a)) - 1
  }
  const dx = smooth(x - i)
  return mix(
    mix(lattice(i, j), lattice(i + 1, j), dx),
    mix(lattice(i, j + 1), lattice(i + 1, j + 1), dx),
    smooth(y - j),
  )
}

// Fractured cap rock, two differently undercut shoulders and a floor that
// falls away below the player. The moving envelope fits inside this shell.
function formation(s, a, skirt, lip, outside, jitter) {
  const { x, y, w, h } = section(s)
  const side = sin(a),
    up = cos(a)
  const along = (s - near) / (far - near)
  const end = smooth((along - 0.48) / 0.42)
  const angle = a + 0.09 * sin(s * 0.39)
  const seam = (centre, width) => Math.exp(-((1 - cos(angle - centre)) / (width * width)))
  // The broken cap is nearly flat in places. It steps down at the left
  // abutment and is notched by an overhanging buttress on the seaward side.
  const ledge =
    (0.47 + 0.98 * end) * seam(-0.78, 0.14) + (0.5 + 1.19 * end) * seam(1.11, 0.18) + 0.68 * seam(-1.66, 0.11)
  // A bed can break through the roof, undercut a wall and disappear
  // below an adjacent ledge. Sample the same strata on either side of
  // the ring seam. Angular waves produced regularly spaced flutes.
  const east = x + side * w
  const level = y + up * h * (1 + .423 * side * side)
  const bed = level + .132 * east + .083 * s
  const fold = fault(.211 * east + .138 * s, .34 * bed - .121 * s)
  const fracture = fault(.51 * east - .39 * s, 1.12 * bed + .49 * fold)
  const edge = fault(1.12 * east + .67 * s, 1.36 * level - .92 * s + fracture * .43)
  const shelf = smooth((fracture + .32 * fold + .16) / .35)
  const relief = .37 * sin(4 * a + s * .46) + .18 * cos(7 * a - s * .63) +
    .67 * fold + .24 * (shelf - .5) + .17 * edge + .12 * jitter - ledge
  const flare = Math.max(0, -up)
  const X =
    x +
    side * (w * (1 - 0.095 * up + 0.135 * up * up) + 4 * flare + relief + skirt * 42) +
    up * (0.76 * sin(0.34 * s) + 0.84 * end)
  const Y =
    y +
    up *
      (h * (1 + 0.423 * side * side) +
        relief +
        skirt * 64 +
        12.3 * flare * flare +
        0.56 * sin(0.51 * s + 2 * a)) +
    0.52 * sin(3 * a + 0.21 * s) +
    side * end * 1.1
  // Keep the outer shoulder near the mouth. Extending the parabola
  // across the full skirt folded the remote wall into the blue exit.
  const offshore = .023 * X * X
  const curve = outside < 0 ? -Math.min(19, 1.35 + X * X * .03) :
    1.32 + (offshore < 6 ? offshore : 6 + 12 * Math.tanh((offshore - 6) / 12))
  let Z = s + .19 * sin(7 * a + Y * .44) + .065 * jitter
  if (lip > 0) {
    // Outside the mouth, bedding runs across the cliff. Fade out
    // the angular displacement of the tunnel before it forms spokes.
    const exposed = smooth((skirt - .008) / .126)
    Z = mix(Z, s, exposed)
    const face = fault(.19 * X + end * 9, .28 * Y + .07 * X)
    const split = fault(.32 * X - .17 * Y, .93 * Y + .12 * X + .45 * face)
    const pit = fault(.93 * X + .3 * split, 1.42 * Y - .23 * X)
    const terrace = fault(.104 * X + .024 * Y, .47 * Y + .052 * X + .23 * face)
    Z += lip * (curve + 1.34 * face + .68 * split + .42 * pit + .33 * jitter +
      exposed * (.82 * terrace - .18 * jitter))
  }
  if (Y < -18) return V(X, Y, -Z)
  // What the hole-side wall has to spare above its crest bends back into a
  // shelf. Flattened in place it stood up beside the saddle as a bare blade.
  const under = .72 + .17 * fold
  if (outside < 0) {
    const spare = Math.max(0, Y + saddleDepth(X, Z) + under)
    Z += 15 * Math.tanh(.74 * spare / 15)
  }
  // Roll the two walls under the saddle. Clamping them to its exact
  // height left overlapping triangles facing in opposite directions.
  const crest = -saddleDepth(X, Z) - under
  const height = crest - 1.15 * Math.log1p(Math.exp((crest - Y) / 1.15))
  return V(X, height, -Z)
}

// A rough-capped spur between the faces. Give the shoreward edge a
// worn, stepped profile so the saddle reads in silhouette from the line.
function reefCrest(low, rock) {
  const nx=low ? 64 : 112, nz=low ? 26 : 49
  const g=new T.PlaneGeometry(1,1,nx,nz)
  // Limestone samples the world position. Keep the same vertex layout as the arch.
  g.deleteAttribute('uv')
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)*32
    // Concentrate the rows on the eroded front and back, where the
    // profile changes quickly. The broad, shallow shelf needs fewer, and
    // most of those within reach of a swimmer who comes over the edge.
    const u=p.getY(i)+.5
    // The cap bends over into the drop within a metre and a half. A
    // straight fall from the first row on left an edge like a cut board.
    // Rows follow that curve, so none of the faces below it grows taller.
    const brow=.15, sag=Math.hypot(1,brow)-brow
    const v = u < .42 ? .11*(1-Math.sqrt(((1-u/.42)*sag+brow)**2-brow*brow)) : u < .86 ? .11 + .76*((u-.42)/.44)**1.5 : .87 + (u-.86)*.13/.14
    // Map the descent almost linearly to the front rows. A cubic here
    // spread the lowest triangles over several metres of bare rock.
    const lip=1-smooth(v/.11)
    const fall=clamp(1-v/.11)
    const channel=.38*x+.63*fault(.33*x,.31+fall*2)
    // A swimmer turns close above the shoulders, so their brow stands back.
    const back=.4*(1-fall)*smooth((Math.abs(x)-6.4)/1.8)
    const edge=9.6+back-.024*x*x+1.08*fault(channel,2+fall*1.76)+.34*fault(x*1.62,3+2.4*fall)
    // Tuck the low edge into the deeper wall. The player can look up
    // beneath the saddle as well as down through the notch.
    const base=smooth((fall-.73)/.27)
    const s=mix(edge,44+x*x*.023,smooth(v))
    const bent=(Math.hypot(fall,brow)-brow)/sag
    const front=bent*(9.95+.54*fault(x*.68,v*29))+.3*lip
    const end=smooth((v-.87)/.13)
    const flank=smooth((Math.abs(x)-12.4+.55*fault(.6*x,.44*s))/3.4)
    const d=saddleDepth(x,s)+front+8*end**3+4.8*flank**2
    // Bedding breaks across the nose of the ridge, interrupting the
    // long, nearly vertical faces where the cap rolls over the lip.
    const seam=d+.16*x+.28*sin(x*.97)+.21*fault(.9*x,.5*d)
    const band=Math.tanh(3.1*fault(.31*x,.87*seam))
    const cap=smooth(fall/.23)*smooth((d-1.3)/2.3)
    const broken=band*(.49+.18*sin(1.35*x))+.31*fault(3.8*x,1.12*d)
    // The cap breaks into ledges either side of the sandy cut. Corrugate
    // the brow itself and hollow out a band just below the projection.
    const ridge=smooth((Math.abs(x)-5.2)/2.1)*(1-smooth((s-10)/3))
    const notch=fault(.84*x+.43*fall,1.24*s-.36*x)+.44*fault(2.31*x,1.69*s)
    const high=ridge*(1-smooth((d-1.8)/2.8))
    const browLine=1.25+.31*sin(1.36*x)+.30*notch
    const undercut=1-smooth(Math.abs(d-browLine-1.13)/.85)
    const ledge=s-.14*lip*sin(x*5+v*53)-broken*cap+
      high*(.58*notch+.57*undercut-.21*(1-smooth(Math.abs(d-browLine)/.61)))
    const wear=high*(.32*notch+.105*fault(2.1*x,s*3.2))
    // Keep the highest fragments just below the snorkel camera's corridor.
    // Blunt a peak where the brow is thin instead of moving the swimmer.
    const rimDepth=d+wear
    const eroded=rimDepth+.23*high*(1-smooth((rimDepth-.82)/.63))
    p.setXYZ(i,x,-eroded,mix(-ledge,-16.4,base))
  }
  cliffLight(g,nx,nz)
  g.computeVertexNormals()
  const top=new T.Mesh(g,rock)
  top.name='Saddle'
  return top
}

// Non-uniform spacing keeps most of the vertex budget in the overhang.
// Both mouths and both cliff faces share the same watertight ring vertices.
function rockSurface(low) {
  const geometry = new T.BufferGeometry(),
    vertices = [],
    indices = []
  const columns = low ? 100 : 168,
    runs = low ? 68 : 116,
    edge = low ? 23 : 40
  const rng = randGen(6941)
  const scatter = randGen(10773)
  const diagonal = new Uint8Array(columns * (runs + edge * 2))
  const span = (a, b) => {
    const i = a * 3, j = b * 3
    return (vertices[i] - vertices[j]) ** 2 + (vertices[i+1] - vertices[j+1]) ** 2 +
      (vertices[i+2] - vertices[j+2]) ** 2
  }
  for (let j = -edge; j <= runs + edge; j++) {
    const s = near + (far - near) * clamp(j / runs)
    const outside = (Math.min(0, j) + Math.max(0, j - runs)) / edge
    const skirt = pow(Math.abs(outside), 1.64)
    const lip = smooth(Math.abs(outside) * 5)
    const irregular = smooth((skirt - .009) / .13)
    const turn = .037 * sin(j * .28) + .019 * sin(j * .72)
    for (let i = 0; i < columns; i++) {
      const u = (i + .53 * (scatter() - .5)) * tau / columns
      const along = j <= 0 || j >= runs ? s : s + .51 * (scatter() - .5) * (far - near) / runs
      const jitter = rng() - .5
      const a = u - .48 * sin(u) + irregular * (turn + .017 * sin(7*u - .48*j))
      const row = skirt * (1 + irregular * .73 * (scatter() - .5) / Math.max(1, Math.abs(outside) * edge))
      const p = formation(along, a, row, lip, outside, jitter)
      vertices.push(p.x, p.y, p.z)
    }
    if (j === -edge) continue
    // Close each cell across its shorter diagonal. Remember that choice
    // so a colony on a folded face grows from its actual triangle.
    const row = (j + edge - 1) * columns
    for (let i = 0; i < columns; i++) {
      const a = row + i, b = a + columns, d = row + (i + 1) % columns, c = d + columns
      if (span(a, c) < span(b, d)) {
        diagonal[a] = 1
        indices.push(a, b, c, c, d, a)
      } else indices.push(a, b, d, d, b, c)
    }
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  // Estimate trapped light per vertex from the two principal curvatures.
  const { position, normal } = geometry.attributes
  const occlusion = new Float32Array(position.count).fill(1)
  const p = V(),
    n = V(),
    v = V()
  for (let i = columns; i < position.count - columns; i++) {
    p.fromBufferAttribute(position, i)
    n.fromBufferAttribute(normal, i)
    const col = i % columns
    let horizon = 0
    for (const offset of [-columns, columns, col ? -1 : columns - 1, col < columns - 1 ? 1 : 1 - columns]) {
      horizon += n.dot(
        v
          .fromBufferAttribute(position, i + offset)
          .sub(p)
          .normalize(),
      )
    }
    occlusion[i] = clamp(0.77 - 0.43 * horizon, 0.14, 1.18)
  }
  geometry.setAttribute('lightAccess', new T.BufferAttribute(occlusion, 1))
  // Attach growth directly to a triangle, including on coarse mobile meshes.
  function anchor(u, f, r, q, shoulder = 0, mount = null) {
    const row = edge + Math.floor(clamp(f) * runs + shoulder * edge)
    const i = ((Math.floor((u * columns) / tau) % columns) + columns) % columns
    const first = row * columns + i,
      next = row * columns + ((i + 1) % columns)
    let at
    if (diagonal[first]) {
      at = V().fromBufferAttribute(position, first).multiplyScalar(1 - Math.max(r, q))
        .addScaledVector(v.fromBufferAttribute(position, r > q ? next : first + columns), Math.abs(r - q))
        .addScaledVector(v.fromBufferAttribute(position, next + columns), Math.min(r, q))
    } else {
      const opposite = r + q > 1
      const a = opposite ? next + columns : first
      const b = opposite ? first + columns : next
      const c = opposite ? next : first + columns
      at = V().fromBufferAttribute(position, a).multiplyScalar(Math.abs(1 - r - q))
        .addScaledVector(v.fromBufferAttribute(position, b), opposite ? 1 - r : r)
        .addScaledVector(v.fromBufferAttribute(position, c), opposite ? 1 - q : q)
    }
    if (mount) {
      const other = diagonal[first] ? r > q : r + q > 1
      const face = 6 * first + (other ? 3 : 0)
      p.fromBufferAttribute(position, indices[face])
      n.fromBufferAttribute(position, indices[face + 1]).sub(p)
      v.fromBufferAttribute(position, indices[face + 2]).sub(p)
      mount.axis.crossVectors(n, v).normalize()
      // Bake the small contact shadows on the host mesh once. Use
      // physical distance so neither ring spacing nor detail affects size.
      const range = .13 + 1.51 * mount.radius
      for (let dy = -2; dy <= 3; dy++) for (let dx = -2; dx <= 3; dx++) {
        const k = (row + dy) * columns + (i + dx + columns) % columns
        const d2 = v.fromBufferAttribute(position, k).distanceToSquared(at)
        if (d2 < range * range) {
          const shadow = (1 - d2 / (range * range)) ** 2
          occlusion[k] = Math.max(.1, occlusion[k] * (1 - .72 * shadow))
        }
      }
    }
    return at
  }
  return { geometry, anchor }
}

// Share the vertices on the lobes. Leaving a separate normal for every
// triangle makes these read as little angular crystals against the light.
function colonyGeometry(detail) {
  const shell = new T.IcosahedronGeometry(1, detail)
  const p = shell.attributes.position
  const points = [], faces = [], known = new Map()
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const key = [x, y, z].join(',')
    if (!known.has(key)) {
      known.set(key, points.length / 3)
      const radius = 1 + .21 * sin(x * 7 + y * 4) + .13 * cos(z * 7 - 2 * x)
      points.push(radius * x, radius * y, radius * z)
    }
    faces.push(known.get(key))
  }
  shell.dispose()
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  const access = Float32Array.from({ length: points.length / 3 },
    (_, i) => .21 + .76 * smooth((points[3*i+1] + .12) / .96))
  geometry.setAttribute('lightAccess', new T.BufferAttribute(access, 1))
  return geometry
}

// Two overlapping whorls share a short root. Round the larger rim
// through a third ring, shading the overhang beneath the growing edge.
function coralTable() {
  const points: number[] = [], faces: number[] = [], light: number[] = []
  for (let layer=0; layer<2; layer++) {
    const base=points.length/3
    const sides=layer ? 10 : 16, rings=layer ? 2 : 3
    const top=layer ? .56 : .03
    points.push(.22*layer,top,.04*layer, 0,layer ? -.48 : -.84,0)
    light.push(layer ? .94 : .51,.16)
    for (let i=0; i<sides; i++) {
      const angle=i*tau/sides+.71*layer
      const r=(layer ? .54 : 1)*(.97+.087*sin(3*angle)+.041*cos(5*angle+.8))
      const x=r*cos(angle)+.26*layer, z=r*sin(angle)+.089*layer
      const y=top+.068*sin(4*angle)+.12*x-.07*z+.042
      if (!layer) {
        points.push(.82*x,y+.056,.82*z)
        light.push(.93)
      }
      points.push(x,y,z, .94*x,y-.19,.94*z)
      light.push(.82+.09*sin(4*angle),.29)
      const a=base+2+rings*i, b=base+2+rings*((i+1)%sides)
      faces.push(base,b,a, base+1,a+rings-1,b+rings-1)
      for(let k=0;k<rings-1;k++) {
        faces.push(a+k,b+k,b+k+1, a+k,b+k+1,a+k+1)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setAttribute('lightAccess',new T.Float32BufferAttribute(light,1))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

// Colonies along the inner drop of the shallow saddle. Pick real face
// centres before the optical split so even the smallest shelves stay
// rooted in the same triangle. The deeper arch has its own populations.
function saddleShelves(surface: T.PlaneGeometry, material: T.ShaderMaterial, low: boolean) {
  // The camera sits across the shaft. Reserve the full lip profile
  // for projecting tables and use welded icosahedra on the small heads.
  const g = coralTable()
  const at = surface.attributes.position, index = surface.index!
  const shadow = ledgeShadows(surface,surface.parameters.widthSegments)
  const rng = randGen(1211), ob = new T.Object3D(), v = V()
  const a = V(), b = V(), normal = V(), shade = new T.Matrix4()
  const batch:number[] = [], heads:number[] = []
  const crowns: T.Vector3[] = []
  for (let i=0; i<index.count; i+=3) {
    ob.position.setScalar(0)
    for (let k=0;k<3;k++) ob.position.add(v.fromBufferAttribute(at,index.getX(i+k)))
    ob.position.multiplyScalar(1/3)
    const { x,y,z } = ob.position
    if (z < -12 || z > -4 || y > -archRimDepth-.58 || y < -14.5 || Math.abs(x)>12) continue
    const patch = fault(x*.71+.52*y,.92*y-.21*x)
    const light = smooth((y+12.8)/6.3)
    if (rng() > (.12+.52*patch)*(.34+.82*light)*(low ? .92 : .51)) continue
    const scale = .081+.52*rng()**2.4
    // Only the broadest plates need an open space to grow. Fill in
    // their neighbours with lower mounds instead of identical tiers.
    const table = scale > .44 && crowns.every(p => p.distanceToSquared(ob.position) > 1.45)
    if (table) crowns.push(ob.position.clone())
    ob.rotation.set(.32*rng()-.14,tau*rng(),.42*(rng()-.5)+.096*cos(x),'YXZ')
    const width = (table ? scale : Math.min(.43,scale))*(.72+.54*smooth((patch+.22)*1.26))
    ob.scale.set(width*(.97+.46*rng()),width*(table ? .53+.26*rng() : .57+.31*rng()),width)
    // Seat the root in the actual triangle. The saddle turns through
    // nearly ninety degrees here, so a fixed horizontal offset can
    // lift a colony away from the rock on inclined and undercut faces.
    a.fromBufferAttribute(at,index.getX(i))
    b.fromBufferAttribute(at,index.getX(i+1)).sub(a)
    v.fromBufferAttribute(at,index.getX(i+2)).sub(a)
    normal.crossVectors(b,v).normalize()
    const root = mix(width,ob.scale.y,normal.y*normal.y)
    ob.position.addScaledVector(normal, -.44*root)
    ob.updateMatrix()
    // A shallow dish shades more of the rock than its thin edge.
    shadow(index.getX(i),shade.copy(ob.matrix).scale(v.set(1.2,table ? 1.48 : 1.14,1.19)))
    const group = table ? batch : heads
    ob.matrix.toArray(group,group.length)
  }
  function field(name: string, geo: T.BufferGeometry, data: number[]) {
    const field = new T.InstancedMesh(geo, material, data.length/16)
    field.instanceMatrix.array.set(data)
    field.name=name
    return field
  }
  return [field('Saddle shelves', g, batch), field('Saddle heads', colonyGeometry(0), heads)]
}

// Select detail by physical size once, so panning or zooming never
// changes an outline. Retain every colony on both sides of the arch.
function colonies(low, anchor, material) {
  const seed = randGen(34615)
  const inner = low ? 830 : 1440,
    count = inner + (low ? 124 : 318)
  const small = [], large = []
  const ob = new T.Object3D(), root = {axis: V(), radius: 0}, up = V(0, 1, 0)
  for (let i = 0; i < count; i++) {
    const u = (seed() - 0.5) * (i % 4 ? 3.7 : 4.8)
    let f = seed()
    if (i % 3) f = (i % 2 ? 1 : 0) + (i % 2 ? -1 : 1) * f ** 2 * 0.32
    const face = i >= inner
    const shoulder = face ? (i % 2 ? 1 : -1) * (0.17 + seed() ** 2 * 0.36) : 0
    const r = seed(), q = seed()
    const size = root.radius = (.046 + .359 * seed() ** 3.3) * (face ? 1.76 : 1)
    const origin = anchor(u, face ? Number(shoulder > 0) : f, r, q, shoulder, root)
    // Part of each outcrop lies inside the rock. The broad axis runs
    // along the local wall even on the underside of the arch.
    const inset = .14 + .14 * seed()
    ob.quaternion.setFromUnitVectors(up, root.axis)
    ob.rotateY(seed() * tau)
    const layer = seed() ** 2
    ob.scale.set(size * (1.04 + seed()), size * (.41 + .59 * layer + .26 * seed()), size * (.66 + .71 * seed()))
    ob.position.copy(origin).addScaledVector(root.axis, -ob.scale.y * inset)
    ob.updateMatrix()
    const batch = low || ob.matrix.getMaxScaleOnAxis() > .197 ? large : small
    ob.matrix.toArray(batch, batch.length)
  }
  function field(name, data, detail) {
    const mesh = new T.InstancedMesh(colonyGeometry(detail), material, data.length / 16)
    mesh.instanceMatrix.array.set(data)
    mesh.name = name
    // Only fine growth on the deep Arch gets a distance limit.
    // The upper Saddle, continuous rock and skylit rim stay visible.
    mesh.userData.detailRange = name === 'Small colonies' ? 34 : 52
    return mesh
  }
  const result = [field('Encrusted reef', large, low ? 0 : 1)]
  if (small.length) result.push(field('Small colonies', small, 0))
  return result
}

// Fine hydroid growth on the fractured lip. Each clump is a tuft of
// tapered, forked stems. Using one instanced mesh keeps it visible at scale.
function fringe(low, anchor, material) {
  const seed = randGen(7109),
    positions = [],
    indices = [],
    access = []
  function sprig(p, length, radius, tilt, direction, forks) {
    const dx = sin(direction),
      dz = cos(direction)
    const q = p.clone().addScaledVector(V(dx * sin(tilt), cos(tilt), dz * sin(tilt)), length)
    const base = positions.length / 3
    for (let i = 0; i < 3; i++) {
      const phi = i * tau / 3
      positions.push(p.x + radius * sin(phi), p.y, p.z + radius * cos(phi))
      access.push(.6)
    }
    // The terminal twigs taper to a point instead of an open tube.
    if (!forks) {
      positions.push(q.x, q.y, q.z)
      access.push(1)
      indices.push(base,base+3,base+1, base+1,base+3,base+2, base+2,base+3,base)
      return
    }
    for (let i = 0; i < 3; i++) {
      const phi = i * tau / 3
      positions.push(q.x + .45 * radius * sin(phi), q.y, q.z + .45 * radius * cos(phi))
      access.push(1)
    }
    for (let i = 0; i < 3; i++) {
      const a = base + i,
        b = base + ((i + 1) % 3)
      indices.push(a, a + 3, b, b, a + 3, b + 3)
    }
    sprig(q, length * 0.69, radius * 0.52, tilt * 0.73 + 0.19, direction + 0.62, false)
    sprig(q, length * 0.61, radius * 0.47, tilt * 0.62, direction - 1.09, false)
  }
  for (let j = 0; j < 5; j++) {
    sprig(V(), 0.44 + seed() * 0.39, 0.058 + 0.024 * seed(), seed() * 1.14, j * 2.4, true)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('lightAccess', new T.Float32BufferAttribute(access, 1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const count = low ? 194 : 565
  const result = new T.InstancedMesh(geometry, material, count)
  const ob = new T.Object3D()
  for (let i = 0; i < count; i++) {
    const u = (seed() - 0.5) * 4.38
    const a = u - 0.48 * sin(u)
    const f = seed() ** 2 * 0.17
    const origin = anchor(u, i % 4 ? 1 - f : f, seed(), seed())
    const height = 0.083 + seed() ** 1.9 * 0.25
    ob.position.copy(origin)
    ob.rotation.set(0.17 - seed() * 0.34, 0, PI - a + (seed() - 0.5) * 0.34)
    ob.rotateY(tau * seed())
    ob.scale.setScalar(height)
    ob.updateMatrix()
    result.setMatrixAt(i, ob.matrix)
  }
  result.name = 'Rim hydroids'
  result.userData.detailRange = 26
  return result
}

// Share of a sight line that leaves through the arch, or starts outside it.
// What counts is the height at which it crosses the reef. The roof of the
// arch is at 53 to 55 m. Above it the rock is solid up to the Saddle, and
// the change to the water of the hole happens where nobody can see it.
const seaward = `
  float seaward(vec3 ray){
    float s=dot(cameraPosition,outward), axial=dot(ray,outward);
    float crossing=cameraPosition.y+ray.y*max(0.,27.-s)/max(.08,axial);
    float through=smoothstep(-150.,-98.,crossing)*(1.-smoothstep(-50.,-44.,crossing));
    return mix(smoothstep(-.34,.10,axial)*through,1.,smoothstep(31.,49.,s))*smoothstep(34.,41.,depth);
  }
  // Dark water lies between the lens and the sea beyond the arch. x is the
  // share of the far light that comes straight through it, almost by the law
  // that fades a wall. An outline against bright water carries a bit further.
  // The rest is scattered on the way. y spreads it into a glow, wider the
  // longer the path, over the opening and the rock around it. Seen from the
  // line the outer mouth of the passage frames the view.
  vec2 mouth(vec3 ray){
    float s=dot(cameraPosition,outward), axial=max(.08,dot(ray,outward));
    float span=max(0.,max(0.,27.-s)/axial-1.)*fog;
    vec3 at=cameraPosition+ray*max(0.,${far.toFixed(1)}-s)/axial;
    vec2 off=vec2(dot(at,cross(outward,vec3(0.,1.,0.)))+1.,at.y+72.)/vec2(11.5,18.9);
    float blur=min(.85,.2+.42*span);
    float glow=(1.-smoothstep(1.-blur,1.+blur,length(off)))*smoothstep(.0,.25,dot(ray,outward));
    return vec2(exp(-pow(.8*span,1.48)),glow*smoothstep(34.,41.,depth));
  }
`
// The brightest part of the far water is just under the roof. Vertical
// attenuation and the shadow of the reef give the view its depth. No sky
// photograph or light shafts drawn in screen space.
const blue = `
  uniform vec4 visit;
  // The fine pattern comes with the direct light, and crisp is its share.
  // At 0 only the mean is left, and nothing is looked up for it.
  vec3 archOffshore(vec3 ray,float crisp){
    float flow=visit.x+visit.y;
    float s=dot(cameraPosition,outward);
    float axial=dot(ray,outward);
    float across=dot(ray,cross(outward,vec3(0.,1.,0.)));
    float exitLight=smoothstep(-.52,.89,axial);
    float outdoors=smoothstep(31.,49.,s);
    float openSide=mix(.78,1.,max(exitLight,outdoors));
    float tilt=ray.y+.045*across+.011*sin(15.*across+ray.y*.4);
    // From above, the sight line through the arch points into the dark. It
    // turns toward the light as the diver sinks past the roof.
    float elevation=tilt+.084*exitLight*(1.-outdoors);
    float reach=clamp((43.-s)/40.,.59,1.);
    float top=1.-exp(-exp(min(2.,(elevation*reach-.15)*5.2)));
    float wallShade=1.-.42*smoothstep(.018,.52,abs(across+.03))*(1.-outdoors);
    float scatter=.5, screen=.5, veil=.4, streak=.4;
    if(crisp>0.){
      scatter=mix(scatter,noise(vec2(12.*across+.032*flow,2.2*elevation+.016*flow)),crisp);
      // The cliff screens diffuse skylight from the edges of open water.
      float key=across/(1.4-tilt)+.07*axial;
      screen=mix(screen,noise(vec2(key*11.-.005*flow,elevation*1.9+.01*flow)),crisp);
      // Broad bands survive the long path down from the sunlit surface.
      // Sample a fixed patch offshore, rather than locking the shimmer to
      // the screen. Let the lower water fall away into a uniform blue.
      vec3 crossing=cameraPosition+ray*mix(17.,31.,reach)+vec3(.044,0.,-.066)*visit.y;
      veil=mix(veil,openPatch(.57*crossing.xz+.32*crossing.y*sunSlope),crisp);
      streak=mix(streak,openPatch(crossing.xz*vec2(1.36,.92)+.49*crossing.y*sunSlope+vec2(.013*t,0.)),crisp);
    }
    float sheen=.91+.171*scatter;
    sheen*=mix(1.,mix(.87,1.,screen)*1.078,smoothstep(-.31,.16,elevation));
    float cone=exp(-1.6*across*across);
    float altitude=smoothstep(-.5,.58,elevation);
    float light=.15+.42*altitude+.40*top*sheen;
    // A swimmer who nears the mouth has less dark water in front of it, and
    // the middle of the opening starts to glow.
    light+=.20*smoothstep(.02,.62,elevation)*cone*mix(.55,1.5,smoothstep(3.,33.,s));
    float soft=smoothstep(-.29,.39,elevation)*cone;
    // The arch receives light from the open sea, screened by a reef.
    // With overcast skies and suspended matter it becomes diffuse.
    float shaft=soft*(.16+.47*veil+.37*streak)*(.32+.8*visit.z)*(1.-.45*visit.w);
    light=light*(1.+.084*(shaft-.42*soft))+.09*shaft;
    // Some sixty metres down no ripple of the surface can be made out. The
    // light overhead is a wide soft glow, a little brighter than the view out.
    light+=.04*smoothstep(.34,1.,ray.y);
    // It fades with depth like any open sea with this visibility. The curve
    // below holds up the brightest light, so the rate makes up for that.
    light*=wallShade*openSide*exp(-.645*fog*max(0.,-cameraPosition.y-57.))*(1.-1.1*min(0.,waterStain.x));
    light*=.76+.32*visit.z-.14*visit.w;
    if(light>.58) light=.58+.40*(1.-exp((.58-light)/.40));
    // The longer the way through the water, the less green is left in it.
    // Red is gone at any brightness this far down.
    // Diffuse light from above the outer mouth picks out the upper
    // shoulder of the opening. Keep the long lower sight line dark.
    float crown=soft*(1.-outdoors)*smoothstep(-.34,.18,tilt)*smoothstep(2.,25.,s);
    float near=smoothstep(.1,.95,light);
    vec3 water=light*vec3(mix(.035,.15,near),mix(.36,.61,near),1.);
    water+=light*crown*vec3(.012,.093,.14)*(.87+.25*screen);
    return hour(water,ray);
  }
`
// Where an antialiased edge covers only part of a pixel, its middle lies off
// the face. A face seen edge on then took its place and its light from metres
// away, and single pixels lit up along the dark outline of the arch.
const reefVertex = `
  attribute float lightAccess;
  centroid varying float access;
  centroid varying vec3 incident;
  centroid varying vec2 coral;
  uniform vec3 outward;
  centroid varying vec2 opening;
  centroid varying vec3 P,N;
  void main(){
    vec4 p=vec4(position,1.);
    vec3 n=normal;
    coral=vec2(0.);
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      // Give each colony its own pigment and a lighter growing edge.
      // Derive both from the rock contact so they stay put on a replay.
      // The rock itself is a single copy at the origin.
      if(instanceMatrix[3].xyz!=vec3(0.)){
        coral.x=.01+.99*fract(dot(instanceMatrix[3].xyz,vec3(.72,2.03,1.51)));
        coral.y=smoothstep(.56,1.12,length(position.xz));
      }
      mat3 m=mat3(instanceMatrix);
      n=m*(n/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2])));
    #endif
    P=(modelMatrix*p).xyz;
    N=normalize(mat3(modelMatrix)*n);
    access=lightAccess;
    // The outer water illuminates the arch from above and behind.
    // Interpolate the broad falloff between vertices, leaving the
    // fragment stage to resolve the porous stone and shadow edges.
    float forward=dot(P,outward);
    incident=exp(vec3(-max(.0,forward-13.)*.14,-max(.0,41.-forward)*.12,min(0.,(P.y+55.)*.063)));
    float across=dot(P,cross(outward,vec3(0.,1.,0.)));
    vec2 offset=vec2(across*.084,(P.y+66.)*.076);
    float band=1.-smoothstep(.77,2.28,dot(offset,offset));
    float high=1.-smoothstep(64.,90.,-P.y);
    float span=smoothstep(34.,51.,-P.y);
    opening=vec2(band*span,span*high*(.57+.43*smoothstep(10.,37.,forward)));
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`
const limestone = (rim: boolean) =>
  '#define CLIFF_LIGHT\n#define BED_REEF\n#define ARCH_STONE\n#define LIVING_ROCK\n' + common + stoneShader +
  (rim ? surfaceLight : '') +
  `
  uniform vec3 outward;
  centroid varying vec3 P,N;
  centroid varying float access;
  centroid varying vec3 incident;
  centroid varying vec2 coral;
  centroid varying vec2 opening;
  uniform float fan,grainReady;
  uniform sampler2D livingStone;
  ` + blue + seaward + `
  uniform float reefTop;
  void main(){
    // The mesh, including the saddle, ends below the interface. No
    // fragment discard here so hidden stretches can fail depth early.
    vec3 ray=normalize(P-cameraPosition);
    float range=distance(P,cameraPosition);
    // A swimmer who has left the buoy sees the crest from the side, all along
    // the saddle. With a limit of seven metres it turned white beyond that,
    // and its top faded out. This is 0 in every view from the line.
    float close=reefTop*step(cameraPosition.y,0.)*(1.-smoothstep(12.,26.,range));
    vec3 n=normalize(N);
    // At a folded ledge the smoothed vertex normal can point behind
    // the face. Flipping it per pixel paints a bright seam on the lip.
    if(P.y>-32. ? !gl_FrontFacing : dot(n,ray)>0.)n=-n;
    float along=dot(P,outward);
    float seaSide=smoothstep(23.,34.,along);
    // Clear water by day, seen by an eye that has settled on it.
    float settled=1.-min(0.,waterStain.x), day=(1.-.81*dusk)*settled*mix(1.,mix(1.36*settled,.72,smoothstep(8.,19.,along)),smoothstep(3.,24.,-P.y)*clamp(4.*settled-4.,0.,1.));
    // Light from the two mouths decays independently inside the passage.
    float fromHole=incident.x, fromSea=incident.y;
    float cave=1.-max(fromHole,fromSea);
    float holeKey=max(.0,dot(n,normalize(-outward+vec3(.0,1.45,.0))));
    float seaKey=max(.0,dot(n,normalize(outward+vec3(.0,1.27,.0))));
    float sun=holeKey*fromHole*.72+seaKey*fromSea*1.2;
    float up=clamp(.45+.55*n.y,.0,1.);
    float heightLight=incident.z;
    vec3 albedo;
    vec3 tangent=cross(outward,vec3(0.,1.,0.));
    float across=dot(P,tangent);
    if(fan<.5) {
      // Warp the macro bedding, keeping the porous grain at the same
      // world scale on the saddle, the back wall and both arch mouths.
      float mineral=noise(vec2(P.y*.81+.15*P.x,P.z*.47+P.x*.3));
      // The wall follows the bearing of the saddle. Project its grain
      // across that plane, including on the rotated competition line.
      vec3 samplePoint=vec3(across,P.y,along);
      // Where the wall folds, the smooth normal picks the wrong side and
      // the grain runs down the corner in strands. Use the true face.
      vec3 fold=normalize(cross(dFdx(P),dFdy(P)));
      vec3 face=normalize(mix(n,dot(fold,n)<0.?-fold:fold,.8));
      vec3 localN=vec3(dot(face,tangent),face.y,dot(face,outward));
      vec3 texel=stoneAlbedo(samplePoint*.83+.14*mineral,localN);
      // The pores blur together with distance. Ledges and hollows remain.
      float remote=smoothstep(5.,16.,range);
      if(remote>0.)texel=mix(texel,1.12*stoneAlbedo(samplePoint*.17+5.1,localN),.55*remote);
      albedo=(texel+.026)*(.73+.42*mineral);
    } else albedo=vec3(.27,.18,.14);
    // Rough stone catches grazing light on broken edges. Use the same
    // grain as the colour, so highlights follow the moving perspective.
    vec3 dx=dFdx(P),dy=dFdy(P);
    vec3 a=cross(dy,n),b=cross(n,dx);
    float det=dot(dx,a);
    vec3 slope=dFdx(albedo.g)*a+dFdy(albedo.g)*b;
    float grit=.066*(1.-smoothstep(5.,23.,range));
    vec3 relief=normalize(n-grit*sign(det)*slope/max(.000001,abs(det)));
    vec3 key=mix(vec3(.18,.48,.62),vec3(.15,.49,.87),seaSide);
    float edge=1.-clamp(abs(dot(n,ray)),.0,1.);
    float graze=edge*edge*edge;
    vec3 lit=albedo*key*(.133+.26*up+.94*sun)*access;
    lit+=vec3(.008,.044,.099)*graze*(.25+sun)*access;
    lit*=day*(.42+.58*heightLight);
    // At grazing incidence the wave pattern projects into long bands.
    // Skylight still reaches those faces but direct caustics fade out.
    float exposure=max(.0,dot(n,normalize(vec3(-.607,1.,-.607))));
    float sunlight=smoothstep(.12,.87,exposure);
    float ripple=mix(.09,caustic(P),sunlight);
    // Close up, the net of light is drawn out down a steep brow all the same.
    // Leave only the mean of the pattern there.
    ripple=mix(ripple,.19*sunlight,close*(1.-smoothstep(.50,.88,n.y)));
    // It finds its way everywhere but into a hole. No other stone here is
    // baked darker than a tenth.
    lit+=albedo*vec3(.28,.59,.67)*(1.-smoothstep(4.,48.,-P.y))*(.53+.86*ripple)*day*smoothstep(0.,.10+.56*close,access);
    // A reef viewed into the light reads in silhouette. On a close
    // sideways pass the porous surface and ledges emerge from the shade.
    float backlit=smoothstep(.3,.96,abs(dot(outward,ray)));
    float interior=1.-smoothstep(34.,42.,dot(cameraPosition,outward));
    lit*=(1.19+1.42*(1.-backlit))*(1.-.38*backlit*interior*smoothstep(3.,14.,range));
    vec3 fogColor=mix(vec3(.008,.037,.058),vec3(.006,.036,.105),seaSide);
    fogColor+=vec3(.005,.018,.052)*up*heightLight;
    // The passage keeps its shade, so that the opening stands out.
    fogColor*=(1.-.81*dusk)*(1.-.22*cave)*(1.52-.91*backlit*interior);
    // The hole shades its own back walls, and level views stay dark. Toward
    // the round opening overhead the same path is full of light, so the rim
    // has to recede into that light and not into the shade.
    vec3 open=openWater(ray);
    float inside=1.-seaward(ray), span=max(0.,range-1.)*fog;
    fogColor=mix(fogColor,open,inside*smoothstep(-.08,.5,ray.y)*(1.-exp(-pow(span,1.48))));
    vec3 trans=exp(-max(.0,range-.8)*vec3(.089,.061,.047));
    vec3 color=mix(fogColor,lit,trans);
    vec3 indirect=normalize((seaSide*2.-1.)*outward+vec3(.0,.48,.0));
    float fleck=max(.0,dot(relief,indirect));
    float reveal=opening.y*access*(.13+.41*up+.42*sun+.73*fleck);
    float rim=opening.x*(.08+.79*graze+.32*max(.0,n.y));
    vec3 bounce=(.17+albedo)*vec3(.05,.205,.32)*reveal;
    bounce+=vec3(.011,.094,.17)*rim*access;
    color+=bounce*day*sqrt(trans);
    color+=vec3(.005,.023,.061)*day*opening.x*(1.-trans);
    color+=vec3(.001,.003,.009)*day;
    // Seen against the open Gulf the ceiling is in silhouette. The
    // ragged lip catches a thin cool rim from the far side, while
    // outcrops turned towards the hole stay in the shade of the reef.
    float recess=smoothstep(34.,53.,-P.y)*interior*backlit;
    float distant=smoothstep(2.,8.,range)*(1.-smoothstep(9.,22.,range));
    float cold=max(0.,dot(relief,normalize(outward+vec3(0.,.42,0.))));
    float eaves=1.-smoothstep(-.46,.38,n.y);
    color*=1.-recess*distant*(.28+.23*eaves+.085*cave);
    color+=vec3(.006,.058,.094)*recess*day*access*(.17+.83*cold)*opening.x*(.19+.81*graze);
    color+=lamp(P)*(albedo*.56+vec3(.009,.012,.016));
    // The beam of a lamp lights up the water in front of any rock, as it
    // does in front of open water. Sun shafts only reach the upper reef.
    bool lampOnly=dusk>=.42 || crewLight>0.;
    vec3 haze=lampOnly || P.y>-32. ? scatterLight(ray,min(12.,range)) : vec3(0.);
    // The inner wall is relatively bare. Reserve warm coral colour for
    // shallow ridges and let the sunlit water show through the cut.
    if(P.y>-32.){
      float upper=1.-smoothstep(5.,32.,-P.y);
      float reef=1.-smoothstep(5.7,16.4,-P.y);
      // Take the mottling from inside the stone. Projected from the sides it
      // dragged streaks over the lip and all the way across the channel.
      vec3 planes=vec3(dot(n,tangent),n.y,dot(n,outward));
      float mottle=.5+.86*(inStone(vec3(across,P.y,along)*1.75)-.5)+.43*(albedo.g-.24);
      vec3 ochre=mix(vec3(.34,.45,.38),vec3(.79,.48,.25),smoothstep(.32,.67,mottle));
      ochre=mix(ochre,vec3(.81,.37,.22),smoothstep(.71,.95,mottle));
      float trough=across-1.6*sin(.22*along)-.64*sin(.49*along);
      float sand=(1.-smoothstep(.48,2.82,abs(trough)+1.1*(mottle-.4)))*max(0.,n.y);
      sand*=smoothstep(9.,11.6,along);
      ochre=mix(ochre,vec3(.74,.72,.58),sand);
      if(coral.x>0.){
        vec3 polyp=mix(vec3(.75,.41,.43),vec3(1.,.39,.18),smoothstep(.18,.53,coral.x));
        polyp=mix(polyp,vec3(.87,.58,.32),smoothstep(.62,.86,coral.x));
        ochre=mix(ochre,polyp,.61);
        ochre+=vec3(.19,.13,.072)*smoothstep(.52,.96,coral.y+.32*(mottle-.4));
        sand=0.;
      }
      ochre.r*=.68+.32*exp(-.05*range);
      float sky=.06+.16*up+.11*holeKey;
      float grainKey=max(.0,dot(relief,normalize(vec3(-.607,1.,-.607))));
      // Direct light picks out the tops of the tables. Their undersides
      // receive only diffuse skylight and the cool bounce off the wall.
      float direct=(.69+.71*sunPatch(P)+1.02*ripple*reef)*(.07+.57*sunlight+1.09*grainKey);
      vec3 bed=mix(albedo+.083,vec3(.37+.11*mottle),sand*.88);
      vec3 shelf=bed*ochre*(sky+direct)*access*day;
      // Living cover right across the rock, and only sand in the channel.
      // Lay it on in the frame of the saddle, which stands at an angle to the
      // world. From there a sloping brow is seen askew and drawn out in bands.
      float alive=fan<.5 && coral.x<=0.?grownCover(P.y)*(1.-sand):0.;
      if(alive>0.){
        color*=1.-.55*alive;
        shelf=mix(shelf,mix(.86,.60,close)*reefCrust(vec3(across,P.y,along),planes,albedo.g)*vec3(1.04,1.,.90)*(.40+.45*up+.62*direct)*access*day/max(reef,.25),alive);
      }
      // Heads and hollows half a metre wide. In even light the crest was flat.
      if(fan<.5 && coral.x<=0.){
        float broken=.12+1.23*smoothstep(.28,.77,mottle);
        float port=smoothstep(7.,19.,abs(across));
        vec3 dim=mix(vec3(.72,.83,.91),vec3(.21,.40,.58),port);
        shelf*=mix(vec3(1.),dim*broken,close);
      }
      #ifdef ARCH_STONE
      // Resolve the small overlapping branchlets across the cut faces.
      // Rotate and warp the whole tile before projection so no straight
      // strip runs along the reef. Mip maps take the work at a distance.
      float clumps=grainReady*close*alive*(1.-smoothstep(3.6,10.,range));
      if(clumps>0.){
        vec3 face=n;
        vec3 axes=abs(vec3(dot(face,tangent),face.y,dot(face,outward)));
        axes=axes*axes*axes;
        axes/=max(.001,axes.x+axes.y+axes.z);
        vec3 st=vec3(across,P.y,along)*.212;
        st+=.052*sin(4.*st.yzx+sin(7.*st.zxy));
        vec3 buds=texture2D(livingStone,st.zy).rgb*axes.x
          +texture2D(livingStone,st.xz+.18).rgb*axes.y
          +texture2D(livingStone,st.xy-.27).rgb*axes.z;
        float growth=smoothstep(.05,.45,mottle);
        float cover=clumps*(.75+.25*growth);
        buds*=.17+2.86*buds.g;
        color*=mix(1.,.22+.36*buds.g,cover);
        shelf=mix(shelf,buds*mix(vec3(.23,.36,.39),vec3(.74,.58,.47),smoothstep(.1,.88,mottle))
          *(.24+.30*up+.47*min(1.15,direct))*access*day,cover);
      }
      #endif
      color+=shelf*sqrt(trans)*reef*1.46;
      vec3 water=deep(ray)*day;
      vec3 veil=water*(.83+.17*up)+vec3(.003,.017,.031)*day;
      color=mix(color,veil,upper*(1.-exp(-.043*max(0.,range-1.))));
      if(!lampOnly)haze*=1.-smoothstep(26.,32.,-P.y);
    }
    // The glow of the opening lies in front of the rock around it.
    float glare=mouth(ray).y*(1.-exp(-pow(span,1.48)));
    if(glare>.003) color=mix(color,archOffshore(ray,0.),glare);
    color+=haze;
    // Where the arch wraps into the back wall, both faces share
    // the same reef light and water column, even below the saddle.
    if(along<9.){
      float wing=1.-smoothstep(.0,9.,along);
      float dapples=ripple*exp(min(0.,P.y)*.073)*(.13+.87*smoothstep(-.09,.71,n.y));
      vec3 col=albedo*mix(vec3(.49,.89,.91),tint,.25)*(.66+.39*n.y+.21*n.x)*(.79+1.48*dapples);
      ${rockLight}
      col*=mix(vec3(1.),vec3(.33,.48,.61),close*smoothstep(-10.,-3.,P.y));
      color=mix(color,fogMix(col*access*(1.-.86*fade)*settled,P),wing);
    }
    // Whatever is left of the far rim goes with the clear water before it.
    color=mix(color,open+haze,inside*(1.-exp(-pow(.55*span,4.))));
    // Where the ripples focus on pale stone next to a swimmer, daylight
    // rolls off before white, as it does on the walls. Dusk is left as it
    // was, but for the lip that only a swimmer sees.
    float solid=${rim ? `P.y>-${archRimDepth}?${dahabFade}:1.` : '1.'};
    float peak=max(.46,max(color.r,max(color.g,color.b)));
    color*=mix(1.,(.46+(peak-.46)/(1.+3.8*(peak-.46)))/peak,close*max(1.-dusk,1.-solid))*(1.-.4*close*dusk*(1.-solid));
    ${rim ? `if(P.y>-${archRimDepth}){
      // Where the crest turns edge on it goes into the water behind it. The
      // few long edges of the mesh stood out there like a cut board.
      float turned=smoothstep(3.,10.,range)*(1.-smoothstep(.02,.34,abs(dot(n,ray))));
      color=mix(openRay(ray),color,${dahabCover}*(1.-close*turned));
    }` : ''}
    gl_FragColor=vec4(color,1.);
  }
`
// Sea fans are branches grown in a mostly flat plane facing into the flow.
// Their small branches remain silhouettes against the two openings.
function fans(low, anchor) {
  const rng = randGen(7977)
  const positions = [],
    indices = []
  function branch(point, heading, basis, span, girth, angle, levels) {
    const next = point
      .clone()
      .addScaledVector(heading, cos(angle) * span)
      .addScaledVector(basis, sin(angle) * span)
    const normal = V().crossVectors(basis, heading)
    const width = basis.clone().multiplyScalar(cos(angle)).addScaledVector(heading, -sin(angle))
    const k = positions.length / 3
    for (const [v, r] of [
      [point, girth],
      [next, girth * 0.68],
    ]) {
      for (let j = 0; j < 3; j++)
        positions.push(
          ...v
            .clone()
            .addScaledVector(width, cos((tau * j) / 3) * r)
            .addScaledVector(normal, sin((tau * j) / 3) * r)
            .toArray(),
        )
    }
    for (let j = 0; j < 3; j++) {
      const here = k + j,
        after = k + ((j + 1) % 3)
      indices.push(here, after, after + 3, here, after + 3, here + 3)
    }
    if (levels <= 0) return
    for (const sign of [-1, 1]) {
      const diff = 0.23 + rng() * 0.55
      branch(
        next,
        heading,
        basis,
        span * (0.66 + 0.27 * rng()),
        girth * 0.68,
        angle * 0.76 + sign * diff,
        levels - 1,
      )
    }
  }
  // Thin lace at the openings, denser at the sunlit lip. Keep the large
  // fans sparse, and vary the plane of each colony with the local current.
  for (let i = 0; i < (low ? 26 : 52); i++) {
    const f = i % 5 ? (i % 3 ? 1 - rng() ** 2 * 0.21 : rng() ** 2 * 0.18) : rng()
    const u = (rng() - 0.5) * (i % 4 ? 3.2 : 4.5)
    const a = u - 0.48 * sin(u)
    const direction = V(-sin(a), -cos(a), 0.45 * (rng() - 0.5)).normalize()
    const pt = anchor(u, f, rng(), rng()).addScaledVector(direction, -0.043)
    const size = 0.068 + rng() ** 2 * 0.265
    branch(
      pt,
      direction,
      V(cos(a), -sin(a), 1.38 * (rng() - 0.5)).normalize(),
      size,
      0.009 + size * 0.027,
      0,
      low ? 4 : i % 2 ? 5 : 6,
    )
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  geometry.setAttribute(
    'lightAccess',
    new T.BufferAttribute(new Float32Array(positions.length / 3).fill(0.62), 1),
  )
  return geometry
}

export function archReef(w, angle = 0) {
  const { sea, scene, low } = w
  const reef = group(scene, 0, 0, 0)
  reef.rotation.y = angle
  const forward = V(-sin(angle), 0, -cos(angle))
  const rim = sea.reefMaterial()
  // The three projections already suppress grazing samples. Use normal
  // trilinear filtering on this material instead of filtering all three
  // planes anisotropically, including the two pointing away from view.
  if (rim.uniforms.stone) rim.uniforms.stone.value.anisotropy = 1
  const outward = { value: forward }
  // The detailed crown is only visible after leaving the line. Share one
  // texture between limestone and coral. The basic shader works while the
  // picture is on its way, including if the swimmer leaves the site early.
  const grainReady = { value: 0 }
  const livingStone = { value: null as T.Texture | null }
  reef.userData.growth = { grainReady, livingStone }
  if (rim.uniforms.stone && w.dive?.site?.id === 1) {
    let available = Infinity
    reef.userData.approach = (time: number) => {
      if (livingStone.value) {
        grainReady.value = smooth((time - available) / .7)
        return
      }
      livingStone.value = sceneImage('assets/coral-grain.webp', {
        wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping,
      }, () => {
        available = w.time ?? time
        sea.onLoad?.()
      })
    }
  }
  const uniforms = { ...rim.uniforms, outward, grainReady, livingStone }
  rim.uniforms = { ...uniforms, fan: { value: 0 } }
  rim.vertexShader = reefVertex
  rim.fragmentShader = limestone(true)
  // Where the rim folds away overhead, the back of a face would hang in the
  // open water as a loose bright splinter.
  rim.side = T.FrontSide
  const rock = new T.ShaderMaterial({
    vertexShader: reefVertex, fragmentShader: limestone(false),
    uniforms: { ...uniforms, fan: { value: 0 } }, side: T.DoubleSide,
  })
  const gorgonian = new T.ShaderMaterial({
    vertexShader: reefVertex,
    fragmentShader: rock.fragmentShader,
    uniforms: { ...uniforms, fan: { value: 1 } },
    side: T.DoubleSide,
  })
  const { geometry, anchor } = rockSurface(low)
  const stone = mesh(reef, geometry, rock)
  stone.name = 'Arch limestone'
  stone.renderOrder = 5
  // A rectangle entirely within the solid rock above the tunnel.
  // From the line, it screens the far wall and much of the passage.
  // Keep the shallower Saddle and both lips physically present.
  if (w.dive?.site?.id === 1) stone.userData.rockScreen = {
    z: -17, left: -11, right: 11, bottom: -50, top: -12,
    // Only the upper part of the line. Cameras in the passage or
    // looking around the flank need the complete outer cliff.
    nearZ: -7, halfWidth: 8, minY: -30, maxY: 2,
  }
  const surfaces = [geometry]
  if (w.dive?.site?.id === 1) {
    const saddle = reefCrest(low, rock)
    saddle.renderOrder = 4
    reef.add(saddle, ...saddleShelves(saddle.geometry,rock,low))
    surfaces.push(saddle.geometry)
  }
  // Each colony is a watertight stone, so its far side never shows. To leave
  // that out would take a second copy of the largest shader of the reef.
  reef.add(...colonies(low, anchor, rock))
  reef.add(fringe(low, anchor, gorgonian))
  const lace = mesh(reef, fans(low, anchor), gorgonian)
  lace.name = 'Sea fans'
  lace.userData.detailRange = 34
  const crest = mesh(reef, splitRim(surfaces, archRimDepth), rim)
  crest.name = 'Refracting rim'
  crest.renderOrder = 5
  for (const piece of reef.children) piece.userData.sceneryMargin = .03
  if (sea.back) {
    const sky = sea.back.material
    sky.uniforms = { ...sky.uniforms, outward }
    sky.fragmentShader =
      common +
      `
      uniform vec3 outward;
      varying vec3 P;
      ` +
      blue +
      seaward +
      `
      void main(){
        vec3 ray=normalize(P-cameraPosition);
        // The opening first comes into view a little above the arch roof.
        // Depth is uniform over the draw so texture derivatives stay valid.
        vec3 water=waterBackdrop(ray);
        if(depth>34.){
          vec2 light=mouth(ray);
          water=mix(water,archOffshore(ray,sqrt(light.x)),seaward(ray)*mix(light.y,1.,light.x));
        }
        // A lamp lights up the water in front of the opening as well.
        gl_FragColor=vec4(water+scatterLight(ray,12.),1.);
      }`
  }
  return reef
}
