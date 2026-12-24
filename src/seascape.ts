import * as T from 'three'
import { common, mesh, randGen, V, vec } from './ocean.ts'
import { dahabAxis } from './reef-light.ts'

// Water hues are viewing estimates, not vis measurements or sampled pixels.
// Use the site's calibrated attenuation, layers and weather on top of them.
export const optics: Record<number, [number, number]> = {
  0: [0x44d8d5,0x052857], 1: [0x32c7ef,0x002455], 2: [0x5cbba1,0x042b2c],
  3: [0x50d4dd,0x003452], 5: [0x349bde,0x022450], 6: [0x199dd6,0x042750],
  7: [0x39b7e7,0x01285e], 8: [0x32b7e1,0x032b54], 9: [0x53cddc,0x063a54],
  10: [0x31add9,0x02254f], 11: [0x41b5eb,0x012c65], 12: [0x70b898,0x113c36],
  13: [0x4aceec,0x013263], 14: [0x45bbd5,0x013552], 19: [0x57aec3,0x073642],
  20: [0x58c7c5,0x02354a], 21: [0x54baa9,0x073738], 22: [0x3bb6e4,0x083464],
  23: [0x37aff2,0x00245a], 24: [0x24bbe8,0x00265c], 25: [0x46d6e3,0x033664],
  26: [0x279bcb,0x0b2c50], 27: [0x38b7dc,0x022454], 28: [0x53bdc7,0x093844],
  29: [0x61cabe,0x07384a], 32: [0x56cfff,0x023053], 33: [0x5bbedb,0x042741],
  34: [0x42b3d3,0x023159], 35: [0x47c8de,0x042d42], 36: [0x81c898,0x123833],
  37: [0x5ebfae,0x062932], 38: [0x49b8c6,0x042f41], 39: [0x4ebead,0x083749],
  40: [0x3cbde2,0x012c5d], 41: [0x51cdd6,0x023658], 42: [0x40c4c9,0x052450],
  43: [0x57c2be,0x073348], 44: [0x43b5ce,0x00345b], 45: [0x37c2eb,0x00225d],
  46: [0x27bce4,0x012c59], 47: [0x68bcac,0x08384b],
}

// Bands of bedded limestone, volcanic blocks or porous reef framework.
// Geometry and shader share the same classification. Keep the surveyed
// diameters of the blue holes and the existing cenote entrances intact.
export function geology(site) {
  if ([12,20,26,28,40,41,43].includes(site.id)) return 'lava'
  if (site.id === 21) return 'karst'
  if (site.water === 'cenote') return 'cave'
  if (site.water === 'med' || site.id === 19) return 'shelf'
  if (site.water === 'dahab' || site.water === 'reef') return 'reef'
  return 'chalk'
}
export function relief(type: string, x: number, y: number, phase: number) {
  const seam = y + .34*Math.sin(.54*x + phase) - .15*x
  // Changes of bedding and slope along each coast. Positive offsets
  // move the cliff away from the line and keep the orbit rail clear.
  if (phase === 11) return 3.7+.46*Math.tanh(2.8*Math.sin(1.41*seam))+.32*Math.cos(.41*x)
  if (phase === 19) return .42*Math.tanh(2.1*Math.sin(1.8*(seam-.23*x)))+.58*Math.cos(.89*x)
  if (phase === 20) return .43*Math.sin(2.4*x-.19*y)+.48*Math.tanh(2.7*Math.sin(seam*.82))
  if (phase === 22) return .52*Math.tanh(2.6*Math.sin(2.6*seam))+.47*Math.cos(1.21*x+.073*y)
  if (phase === 27) return .57*Math.tanh(3.2*Math.sin(.78*seam))+.34*Math.cos(2.43*x)
  if (type === 'karst') return .76*Math.sin(1.8*x + .041*y) - .58*Math.abs(Math.cos(4*x+.09*y))
  if (type === 'shelf') return .63*Math.tanh(3.6*Math.sin(2.4*seam)) + .27*Math.sin(.63*seam)
  if (type === 'lava') return .68*Math.tanh(2*Math.sin(1.32*x + .22*y)) + .36*Math.sin(seam*.85)
  if (type === 'reef') return .49*Math.sin(.88*x+.65*y) + .27*Math.tanh(4*Math.sin(1.46*seam))
  return 0
}
// Thin limestone overhangs. Each ring is a cross section of the same
// projecting lip. The back half sits in the wall. The undercut narrows
// sharply into the root, while the top shelf is almost level.
function ledgeMesh(low: boolean) {
  const rings = low ? [[-.87,.06],[-.36,.57],[-.09,.97],[.51,1],[.74,.69],[.79,.08]]
    : [[-.95,.04],[-.72,.41],[-.36,.51],[-.19,.86],[.04,1],[.42,.94],[.61,.87],[.74,.49],[.82,.04]]
  const sides = low ? 8 : 11
  const positions: number[] = [], tri: number[] = []
  const start = rings.length*sides
  for (let row=0;row<rings.length;row++) {
    const [y,r] = rings[row]
    for (let k=0;k<sides;k++) {
      const theta = k*Math.PI*2/sides
      const x=Math.cos(theta), z=Math.sin(theta)
      const fold = .13*Math.sin(theta*3-.4)+.082*Math.cos(theta*5+1.2*y)
      const radius = r*(.98+fold+.07*Math.cos(9*theta+3*y))
      positions.push(x*radius+.12*y, y+r*(.093*x+.15*Math.sin(4*theta+y)), z*radius-.14*y)
      const i=row*sides+k, j=row*sides+(k+1)%sides
      if (row) tri.push(i-sides,i,j,j,j-sides,i-sides)
      if (row===0) tri.push(start,i,j)
      if (row===rings.length-1) tri.push(start+1,j,i)
    }
  }
  positions.push(-.12,-1,.13,.09,.86,-.11)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geometry.setIndex(tri)
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

// Reuse welded vertices. Unlike the original flat-shaded icosahedra,
// adjacent rock faces now share light across edges. The stone sampler
// uses world coordinates, so it has no UV seam to preserve.
export function outcropMesh(bed: string, low: boolean) {
  if (bed === 'reef') return ledgeMesh(low)
  const base = new T.IcosahedronGeometry(1, low ? 1 : 2)
  const welded = new Map<string, number>()
  const positions: number[] = [], index: number[] = []
  const p = V(), v = base.attributes.position
  const block = bed === 'lava' || bed === 'shelf'
  for (let i = 0; i < v.count; i++) {
    p.fromBufferAttribute(v, i)
    const key = [p.x,p.y,p.z].map(a => Math.round(a*1e5)).join('/')
    let slot = welded.get(key)
    if (slot === undefined) {
      slot = positions.length / 3
      welded.set(key, slot)
      const {x,y,z} = p
      // Wide bedding planes on shelf rock. Rougher caps and eroded
      // undersides on porous carbonate outcrops.
      const cut = .064*Math.cos(5*x+8*z-3*y) + .051*Math.sin(12*y+7*x+5*z)
      const edge = block ? .75 : bed==='bank' ? .82 : .89
      p.y = Math.max(-edge,Math.min(edge,y+.086*x-.04*z))
      if (block) p.x = Math.min(.86,x+.093*y)
      p.multiplyScalar(.985+cut*(bed==='bank'?1.46:1)+.042*y)
      positions.push(p.x,p.y,p.z)
    }
    index.push(slot)
  }
  const mesh = new T.BufferGeometry()
  mesh.setAttribute('position', new T.Float32BufferAttribute(positions,3))
  mesh.setIndex(index)
  mesh.computeVertexNormals()
  mesh.computeBoundingSphere()
  base.dispose()
  return mesh
}

// Bake exposure at construction. A nearby projecting lip blocks more
// light than the same relief a metre away. Use a local tangent on the
// curved cenote and blue-hole walls, including at the wrap.
export function cliffLight(geometry: T.PlaneGeometry, columns: number, rows: number) {
  const points = geometry.attributes.position, pitch = columns + 1
  const light = new Float32Array(points.count)
  const p = V(), d = V(), front = V()
  for (let i=0; i<light.length; i++) {
    const x=i%pitch, y=Math.floor(i/pitch)
    p.fromBufferAttribute(points,i)
    front.fromBufferAttribute(points,i+(x<columns?1:0))
      .sub(d.fromBufferAttribute(points,i-(x?1:0)))
    front.set(front.z,0,-front.x).normalize()
    if (front.dot(p)>0) front.negate()
    let shade=0
    for(const stride of [1,3,6]){
      for(const side of [-1,0,1]){
        const dx=side*stride
        if (x+dx<0 || x+dx>columns || y<stride) continue
        d.fromBufferAttribute(points,i+dx-stride*pitch).sub(p)
        shade+=Math.max(0,front.dot(d)-.04) / (.1+d.length())
      }
    }
    light[i]=.42+.66*Math.exp(-.54*shade)
  }
  geometry.setAttribute('lightAccess',new T.BufferAttribute(light,1))
}

// Bake the small shadow cast onto a bank by an attached overhang.
// Probe only neighbouring rows around the known contact vertex. Work
// in the ledge's local coordinates so the shadow rotates with the shelf.
// Take the darkest occluder, never multiply shadows from the same patch.
export function ledgeShadows(surface: T.BufferGeometry, columns: number) {
  const light=surface.attributes.lightAccess
  const pos=surface.attributes.position
  const initial=light.array.slice()
  const pitch=columns+1, p=V(), inverse=new T.Matrix4()
  return (vertex: number, mount: T.Matrix4) => {
    const x=vertex%pitch
    inverse.copy(mount).invert()
    for (let row=vertex-5*pitch;row<=vertex+9*pitch;row+=pitch) {
      if (row<0 || row>=pos.count) continue
      const end=row+Math.min(7,columns-x)
      for (let j=row-Math.min(7,x);j<=end;j++) {
        p.fromBufferAttribute(pos,j).applyMatrix4(inverse)
        const y=p.y<0?p.y*.34:p.y*1.31
        const falloff=1-.53*p.x*p.x-.61*p.z*p.z-.56*y*y
        if (falloff>0) light.setX(j,Math.min(light.getX(j),initial[j]*(1-.57*falloff*falloff)))
      }
    }
  }
}

export const rockLight = `
  // Large bedding planes and fractured mineral streaks interrupt the
  // tiled grain. Use the refracted surface footprint for broad shadows.
  vec2 outcrop=vec2(P.x+.74*P.z, P.y-.076*P.z);
  float wash=noise(outcrop*.54);
  #ifdef SAND_BANK
    float grain=albedo.r;
  #else
    float grain=mix(albedo.r,.42,smoothstep(10.,28.,length(cameraPosition-P)));
  #endif
  float bands=outcrop.y+.35*wash+.19*sin(outcrop.x*.94);
  float lace=abs(fract(bands*.73)-.5);
  float groove=1.-smoothstep(.008,.048+fwidth(bands),lace);
  float top=smoothstep(-.45,.82,n.y+.57*(grain-.36));
  float lit=1.-smoothstep(2.,32.,-P.y);
  float mottled=.48*wash+.52*grain+.21*top;
  float window=sunPatch(P);
  vec3 substrate;
  #if defined(BED_LAVA)
    substrate=mix(vec3(.085,.103,.122),vec3(.39,.32,.25),top);
    substrate*=.71+.59*wash+.2*grain;
  #elif defined(BED_CAVE) || defined(BED_KARST)
    substrate=mix(vec3(.20,.142,.083),vec3(.69,.67,.55),smoothstep(.21,.81,mottled));
    substrate*=1.-.43*groove;
  #elif defined(BED_REEF)
    substrate=mix(vec3(.25,.154,.124),vec3(.81,.67,.46),smoothstep(.22,.65,mottled));
    substrate=mix(substrate,vec3(.64,.196,.26),smoothstep(.49,.73,wash)*lit*(1.-top));
  #else
    substrate=mix(vec3(.234,.23,.18),vec3(.84,.78,.61),smoothstep(.18,.73,mottled));
    substrate*=1.-.34*groove;
  #endif
  vec3 filtered=mix(vec3(.36,.72,.84),vec3(.71,.95,.93),lit);
  float shade=(.35+.87*top+.16*n.x)*(.77+.53*window);
  vec3 bed=substrate*filtered*shade*(.54+grain)*(.46+.59*lit+1.46*dapples*lit);
  col=mix(col,bed,.71);
`

// Blade length, half-width and tip deflection in metres. These dimensions
// distinguish sheltered freshwater beds from exposed coastal ribbons.
const blades: Record<number,[number,number,number]> = {
  5:[.71,.007,.28],7:[.46,.006,.35],11:[.36,.006,.19],
  19:[.54,.014,.16],22:[.84,.009,.35],27:[.28,.006,.13],36:[.74,.023,.17],
}

// One indexed draw for all attached growth. Coordinates are world metres.
// The current deforms only free tips. Lighting and occlusion at the roots
// are painted per vertex to avoid extra shadow maps or per-frame CPU work.
export function benthos(world) {
  const { dive: { site }, scene, reefRocks: rock, sea, low } = world
  if (!rock) return
  const marine = site.water === 'reef' || site.water === 'dahab' || site.id === 0
  const garden = blades[site.id]
  if (!marine && !garden) return
  const rng = randGen(site.id*197+83)
  const xyz: number[] = [], rgb: number[] = [], flex: number[] = [], tri: number[] = []
  const axis = V(), point = V(), anchor = V()
  const pivot = new T.Matrix4()
  const palette = (site.water === 'dahab' ? [0xc44b31,0xe88851,0xd4ae71,0xe4b3ad]
    : [0,3,25].includes(site.id) ? [0x9d4662,0xcd5e39,0xc89845,0xab7c63]
    : [0x977b4b,0x9a8945,0x8d6562,0xdcb781]).map(vec)
  const plants = [0x507321,0x6d8c2b,0x8b9846,0x4e722e].map(vec)
  function put(x: number, y: number, z: number, color: T.Color, light: number, bend = 0) {
    xyz.push(anchor.x + x,anchor.y + y,anchor.z + z)
    rgb.push(color.r*light,color.g*light,color.b*light)
    flex.push(bend)
  }
  // Curled, two-sided ribbons with tapered tips and independent lean.
  function meadow() {
    const [length,width,lean]=garden
    const patchPhase=rng()*Math.PI*2
    for (let i=0;i<(low ? 11 : 29);i++) {
      const th = rng()*Math.PI*2, w=width*(.67+.83*rng())
      const h=length*(.49+.75*rng()), fall=lean*(.53+.69*rng())
      const dx=Math.cos(th), dz=Math.sin(th), color=plants[i%4]
      for(let k=0;k<=5;k++) {
        const a=k/5, bow=.065+fall*a*a
        const radius=w*(1-.88*a**6)
        const sweep=lean*a*a*(.46+.27*Math.cos(patchPhase+th))
        const light=(.14+.99*a)*(.78+.39*rng())
        const b=flex.length
        for(const side of [-1,1])
          put(bow*dx+side*radius*dz+sweep,h*a-.16*h*a**3,bow*dz-side*radius*dx,color,light,a*a*h*1.5)
        if(k)tri.push(b-2,b,b+1,b-2,b+1,b-1)
      }
    }
  }
  function colony(sponge: boolean) {
    const dome=!sponge && [29,41,43,47].includes(site.id)
    const color=palette[Math.floor(rng()*4)]
    // Cross section from the rock, around a lip and back into a dark
    // opening. A plate flares to a thin, pale, scalloped growing edge.
    const section = dome
      ? [[0,.68,.29],[.12,.92,.63],[.46,1,.81],[.72,.88,.95],[.87,.66,1.04],[.97,.39,1.13],[1,0,1.17]]
      : sponge
      ? [[.0,.65,.37],[.43,.95,.73],[.89,.86,.89],[1,.92,1.19],[.98,.66,.65],[.52,.47,.11],[.46,0,.05]]
      : [[0,.21,.32],[.35,.29,.53],[.68,.88,.67],[.8,1,1.41],[.9,.86,1.08],[.83,.51,.89],[1,0,1.03]]
    const sides = low ? 9 : 15
    const count = dome ? 3 : sponge ? 2+Math.floor(rng()*6) : 4
    for(let branch=0;branch<count;branch++){
      const radius = sponge ? .044+.075*rng() : .19+.36*rng()
      const height = dome ? radius*(1.03+.7*rng()) : sponge ? .22+.36*rng() : .2+.22*rng()
      const a = branch*2.41, dx=Math.cos(a), dz=Math.sin(a)
      const width = sponge ? .14 : .25
      for(let j=0;j<section.length;j++){
        const [u,r,light]=section[j]
        const origin=flex.length
        for(let k=0;k<sides;k++){
          const v=k*Math.PI*2/sides
          const edge=radius*r*(1+.104*Math.cos(5*v+a)+.04*Math.sin(2*v+a))
          const offset=dome ? .18 : width*(.36+u)
          put(offset*dx+axis.x*u*.29+edge*Math.cos(v),
            u*height+.061*r*Math.sin(v+a)+r*.023*Math.cos(4*v+a),
            offset*dz+axis.z*u*.29+edge*Math.sin(v),color,light*(.9+.2*rng()),sponge ? u*.07 : 0)
          if(j){
            const l=origin+k, m=origin+(k+1)%sides
            tri.push(l-sides,l,m,m,m-sides,l-sides)
          }
        }
      }
    }
  }
  // Forked sea fans rooted on the same shelves as the Caribbean
  // sponges. The entire branching network shares one displacement field
  // so branch junctions never separate with the current.
  function seaFan() {
    const color=palette[Math.floor(rng()*4)]
    const a=(rng()-.5)*1.83, dx=Math.cos(a), dz=Math.sin(a)
    const extent=.55+.6*rng(), drift=(rng()-.5)*.5
    function twig(x:number,y:number,heading:number,span:number,r:number,level:number) {
      const ex=x+span*Math.sin(heading), ey=y+span*Math.cos(heading)
      const base=flex.length
      for (const end of [0,1]) {
        const u=end?ex:x, v=end?ey:y, width=end?r*.69:r
        const ease=Math.max(0,v)**1.6
        const h=u+drift*v, z=.16*Math.sin(u*4+v)*v
        for (const side of [-1,1]) {
          const w=h+side*width*Math.cos(heading)
          put(dx*w-dz*z,v-side*width*Math.sin(heading),dz*w+dx*z,color,.63+1.04*v,ease*.64)
        }
      }
      tri.push(base,base+1,base+2,base+2,base+1,base+3)
      if (level>0) for (const direction of [-1,1]) {
        const turn=heading*.72+direction*(.24+.42*rng())
        twig(ex,ey,turn,span*(.63+.26*rng()),r*.721,level-1)
      }
    }
    for (const h of [-.83,0,.83]) twig(0,-.06,h,extent*.31,.025,low?4:6)
  }
  let n=0
  const sparse = site.id === 0 || site.id === 1
  const max = (low ? 22 : 52)*(sparse ? .5 : 1)
  for(let i=0;i<rock.count && n<max;i++){
    rock.getMatrixAt(i,pivot)
    point.setFromMatrixPosition(pivot)
    if(point.y > -4 || point.y < -(sparse ? 13 : marine ? 26 : 16)) continue
    if(!sparse && (point.z > (site.id===11 ? 10.6 : 6.34) || point.z < 3.73 || point.x < -10 || point.x > 6)) continue
    // Leave the overlap to the saddle colonies. A buried support
    // would leave only the pale edge of the plate emerging from it.
    if (site.id === 1 && point.x*Math.sin(dahabAxis) + point.z*Math.cos(dahabAxis) < 1.5) continue
    axis.set(-point.x,0,-point.z).normalize()
    // Intersect the actual oriented ellipsoid, starting the growth just
    // under the irregular surface so adjacent colonies never float.
    const ray = V(marine ? axis.x*.37 : 0,1,marine ? axis.z*.76 : 0).normalize()
    const local = ray.clone().add(point).applyMatrix4(pivot.clone().invert())
    anchor.copy(point).addScaledVector(ray,.79 / local.length())
    if(anchor.y > -3.83) continue
    if(garden) meadow()
    else if ([0,3,25].includes(site.id) && rng()<.42) seaFan()
    else if ([28,45,46].includes(site.id) && rng()<.29) seaFan()
    else colony(rng()<([0,3,25].includes(site.id) ? .72 : .22))
    n++
  }
  if (!n) return
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('pigment',new T.Float32BufferAttribute(rgb,3))
  geometry.setAttribute('flex',new T.Float32BufferAttribute(flex,1))
  geometry.setIndex(tri)
  geometry.computeVertexNormals()
  const material = new T.ShaderMaterial({
    defines: site.id === 1 ? { DAHAB_COLONY: 1 } : {},
    uniforms: sea.u, side: T.DoubleSide,
    vertexShader: `
    uniform float t;
    attribute vec3 pigment;
    attribute float flex;
    varying vec3 P,N,albedo;
    void main(){
      P=position;
      float phase=t*1.43+.89*P.z+.65*P.x;
      P.xz+=flex*vec2(.094+.09*sin(phase),.069*cos(phase*.87));
      N=normal;
      albedo=pigment;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader: common+`
    varying vec3 P,N,albedo;
    void main(){
      vec3 n=normalize(N);
      float pore=noise(P.xy*69.+P.z*31.);
      float daylight=.28+.72*exp(.052*P.y);
      float lit=.57+.66*abs(dot(n,vec3(-.36,.9,.26)))+.55*caustic(P)*exp(.1*min(P.y,0.));
      vec3 c=albedo*(.94+.31*pore)*vec3(.38+1.03*daylight,.94,1.)*lit*daylight;
      #ifdef DAHAB_COLONY
      // The lower faces sit in the shade of their own shelf.
      c*=mix(.48,.97,smoothstep(-.37,.71,n.y))*(1.-.86*fade);
      #endif
      gl_FragColor=vec4(fogMix(c*(1.-.79*dusk),P),1.);
    }`,
  })
  const patch=mesh(scene, geometry, material)
  patch.name=garden ? 'Ribbon meadow' : 'Sponge and plate colonies'
  patch.userData.sceneryMargin=.23
  return patch
}
