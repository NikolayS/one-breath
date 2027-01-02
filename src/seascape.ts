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
  34: [0x42b3d3,0x023159], 35: [0x47c8de,0x042d42], 36: [0x79c9b0,0x0e3939],
  37: [0x55c2c6,0x052c3a], 38: [0x49b8c6,0x042f41], 39: [0x43bbbf,0x06344e],
  40: [0x3cbde2,0x012c5d], 41: [0x51cdd6,0x023658], 42: [0x40c4c9,0x052450],
  43: [0x57c2be,0x073348], 44: [0x43b5ce,0x00345b], 45: [0x37c2eb,0x00225d],
  46: [0x27bce4,0x012c59], 47: [0x68bcac,0x08384b],
  71: [0x3fb2ee,0x01235e],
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
  if (type === 'karst') {
    // Irregular grooves down the flooded limestone at Barracuda Lake.
    const flute = x + .027*y + .18*Math.sin(1.76*x+.061*y)
    return .86*Math.sin(1.8*x+.041*y) - .71*Math.abs(Math.cos(3.6*flute))
      - .23*Math.abs(Math.sin(5.8*flute+.7*Math.sin(.13*y)))
  }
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

// Solid noise for the walls, so that nothing smears where a face turns. One
// lookup replaces eight hashes. The second channel holds the next layer.
export const solidNoise = `
uniform sampler2D speckle;
float solid(vec3 p){
 vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);
 vec2 layers=texture2D(speckle,(i.zy+f.zy+i.x*vec2(37.,17.)+.5)/64.).rg;
 return mix(layers.x,layers.y,f.x);
}
// Every octave turns against the last. Rows of the grid never add up, and no
// face of the rock lies along them.
const mat3 turned=mat3(0.,.8,.6,-.8,.36,-.48,-.6,-.48,.64);
`
export function speckle() {
  const rng = randGen(6407), n = 64, one = Array.from({ length: n*n }, () => Math.floor(256*rng())), two = new Uint8Array(2*n*n)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    two[2*(y*n+x)] = one[y*n+x]
    two[2*(y*n+x)+1] = one[(y+17)%n*n+(x+37)%n]
  }
  const texture = new T.DataTexture(two,n,n,T.RGFormat)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.minFilter = texture.magFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

export const rockLight = `
  // Large bedding planes and fractured mineral streaks interrupt the
  // tiled grain. Use the refracted surface footprint for broad shadows.
  vec2 outcrop=vec2(P.x+.74*P.z, P.y-.076*P.z);
  float wash=noise(outcrop*.54);
  #ifdef SAND_BANK
    float grain=albedo.r;
  #else
    #ifdef DAHAB_RIM
    float grain=albedo.r;
    #else
    float grain=mix(albedo.r,.42,smoothstep(10.,28.,length(cameraPosition-P)));
    #endif
  #endif
  float bands=outcrop.y+.35*wash+.19*sin(outcrop.x*.94);
  float lace=abs(fract(bands*.73)-.5);
  float groove=1.-smoothstep(.008,.048+fwidth(bands),lace);
  float top=smoothstep(-.45,.82,n.y+.57*(grain-.36));
  // Clear water carries the light on the rock twice as far down.
  float lit=1.-smoothstep(2.,32.+80.*max(0.,-waterStain.x),-P.y);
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
  #elif defined(BED_TUFF) || defined(BED_PALE)
    // Rock under a crowded skin. One sheet of noise smears over every face
    // that it cuts at a slant, so two of them share the broad forms, which
    // need a smooth slope. The rest is solid and has no direction.
    vec3 q=turned*P, r=turned*q;
    float coarse=.5+.74*(noise(q.xy*.92)+noise(q.yz*.92+17.)-1.);
    float mid=solid(r*3.1+3.), fine=solid(turned*r*7.9+.3*mid+11.);
    wash=solid(r*.61+29.);
    mottled=.48*wash+.52*grain+.21*top;
    // Colours follow the shape of the rock itself. The tilt below comes in
    // blocks of four pixels, which would show at their edges.
    float level=smoothstep(-.55,.75,n.y+.4*(grain-.36));
    float relief=.46*coarse+.24*mid+.10*fine+.03*grain;
    vec3 px=dFdx(P), py=dFdy(P), ax=cross(py,n), ay=cross(n,px);
    float area=dot(px,ax), reach=1.-smoothstep(9.,26.,length(cameraPosition-P));
    // On the rim of a fold the footprint of a pixel runs away and draws a line.
    reach*=smoothstep(.03,.30,abs(dot(n,normalize(cameraPosition-P))));
    vec3 tilt=reach*sign(area)*(dFdx(relief)*ax+dFdy(relief)*ay)/max(.0000001,abs(area));
    n=normalize(n-tilt*min(1.,2.4/max(.001,length(tilt))));
    top=smoothstep(-.55,.75,n.y+.4*(grain-.36));
    lit=1.-smoothstep(4.,105.,-P.y);
    float patchy=fract(coarse*2.7+.15*mid), film=.55*(1.-coarse)+.45*mid;
    patchy=1.-abs(2.*patchy-1.);
    #ifdef BED_TUFF
    // Brown ash with pink crusts, olive turf, sheets of yellow lobe coral in
    // the light and orange cup coral in the shade.
    substrate=mix(vec3(.34,.25,.21),vec3(.88,.68,.60),smoothstep(.18,.70,.6*mottled+.4*fine));
    substrate=mix(substrate,vec3(1.02,.55,.68),.70*smoothstep(.46,.66,.55*patchy+.45*mid));
    substrate=mix(substrate,vec3(.52,.45,.31),.55*smoothstep(.50,.70,film+.16*level)*(1.-smoothstep(18.,42.,-P.y)));
    substrate=mix(substrate,vec3(1.06,.76,.50),.70*smoothstep(.58,.66,.62*wash+.38*fine+.10*level)*(1.-smoothstep(20.,38.,-P.y)));
    substrate=mix(substrate,vec3(1.45,.58,.26),.75*smoothstep(.70,.80,fine)*smoothstep(.50,.62,patchy)*(1.-smoothstep(.30,.62,level)));
    #else
    // Pale limestone shows through in places. Brown algae cover what the
    // light reaches, pink crusts and orange sponge what it does not, and
    // yellow anemones crowd together under the ledges.
    float shady=(1.-smoothstep(.34,.66,level))*smoothstep(7.,16.,-P.y);
    substrate=mix(vec3(.46,.42,.35),vec3(1.10,1.02,.86),smoothstep(.20,.66,.6*mottled+.4*fine));
    substrate=mix(substrate,vec3(.84,.50,.58),.62*smoothstep(.44,.66,.55*patchy+.45*mid)*(.45+.55*smoothstep(8.,24.,-P.y)));
    substrate=mix(substrate,mix(vec3(.30,.27,.14),vec3(.62,.54,.30),fine),.80*smoothstep(.42,.64,film+.20*level)*(1.-smoothstep(16.,40.,-P.y)));
    substrate=mix(substrate,vec3(1.20,.44,.22),.80*smoothstep(.60,.70,.55*wash+.45*fine)*(.25+.75*shady));
    substrate=mix(substrate,vec3(1.42,1.02,.24),.85*smoothstep(.64,.76,fine)*smoothstep(.52,.64,mid)*shady);
    #endif
    substrate*=.42+.72*smoothstep(.20,.62,.45*mid+.30*fine+.25*coarse);
  #else
    substrate=mix(vec3(.234,.23,.18),vec3(.84,.78,.61),smoothstep(.18,.73,mottled));
    substrate*=1.-.34*groove;
  #endif
  vec3 filtered=mix(vec3(.36,.72,.84),vec3(.71,.95,.93),lit);
  #if defined(BED_TUFF) || defined(BED_PALE)
  // The brown and pink of the skin survive in clear water.
  filtered=mix(filtered,vec3(.98,.84,.76),.55);
  #ifdef BED_TUFF
  substrate*=.86;
  #else
  substrate*=1.34;
  #endif
  #endif
  #ifdef LIVING_ROCK
    float grown=grownCover(P.y);
    if(grown>0.)substrate=mix(substrate,reefCrust(P,n,grain),.90*grown);
    filtered=mix(filtered,vec3(1.02,.98,.86),.72*grown);
  #endif
  float shade=(.35+.87*top+.16*n.x)*(.77+.53*window);
  vec3 bed=substrate*filtered*shade*(.54+grain)*(.46+.59*lit+1.46*dapples*lit);
  #if defined(BED_TUFF) || defined(BED_PALE)
  // After dark the rock goes with everything that grows on it.
  substrate*=1.-.74*smoothstep(.35,1.,dusk);
  #endif
  #if defined(BED_PALE) || defined(BED_TUFF)
  col=1.62*substrate*filtered*(.46+.62*top+.20*n.x)*mix(1.,.77+.53*window,exp(.05*min(P.y,0.)))*(.34+.70*lit+1.25*dapples*lit);
  #else
  col=mix(col,bed,.71);
  #ifdef LIVING_ROCK
  col=mix(col,1.25*bed,grown);
  #endif
  #endif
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
  const soft = [24,45].includes(site.id) ? [0xb43a4c,0xd05f42,0xb85f82,0xd68f60,0x944a78].map(vec) : []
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
  // Dendronephthya, the soft coral of the current-swept walls off Sinai.
  // Bunches of polyps on a pale trunk that is held up by water alone. It
  // leans out from the rock and sways as one.
  function softCoral(share=1) {
    const color=soft[Math.floor(rng()*soft.length)], trunk=color.clone().lerp(vec(0xe8d6d0),.66), pale=color.clone().lerp(vec(0xf0dcd4),.34)
    const tall=share*(.34+.28*rng()), turn=rng()*Math.PI*2
    const grow=V(axis.x*.8,.72,axis.z*.8).normalize(), left=V().crossVectors(grow,V(0,1,0)).normalize(), front=V().crossVectors(left,grow)
    const at=(from: T.Vector3,a: number,tilt: number,r: number) => from.clone().addScaledVector(grow,r*Math.cos(tilt))
      .addScaledVector(left,r*Math.sin(tilt)*Math.cos(a)).addScaledVector(front,r*Math.sin(tilt)*Math.sin(a))
    // The sign tells the shader that this one is soft.
    const set=(paint: T.Color,light: number) => put(point.x,point.y,point.z,paint,light,-.0001-.9*Math.max(0,point.dot(grow))**2/tall)
    // Rings of a stem or a bunch along the way, and the end that closes it.
    function lathe(from: T.Vector3,to: T.Vector3,rings: number[][],sides: number,paint: T.Color,rough: number,end=0) {
      const go=to.clone().sub(from), u=V().crossVectors(go,Math.abs(go.y)<.8*go.length() ? V(0,1,0) : V(1,0,0)).normalize(), v=V().crossVectors(go,u).normalize()
      for (const [j,[k,r,light]] of rings.entries()) for (let i=0;i<sides;i++) {
        const angle=Math.PI*2*(i+.5*(j%2))/sides, w=r*(1+rough*(rng()-.5)), l=flex.length, next=l-i+(i+1)%sides
        point.copy(from).addScaledVector(go,k+.3*rough*(rng()-.5)).addScaledVector(u,w*Math.cos(angle)).addScaledVector(v,w*Math.sin(angle))
        set(paint,light*(1+.5*rough*(rng()-.5)))
        if (j) tri.push(l-sides,next-sides,l,l,next-sides,next)
      }
      if (!end) return
      const tip=flex.length
      point.copy(to)
      set(pale,end)
      for (let i=0;i<sides;i++) tri.push(tip-sides+i,tip-sides+(i+1)%sides,tip)
    }
    const root=V(), top=at(root,turn,.10,.64*tall)
    lathe(root,top,[[-.15,.095*tall,.32],[.5,.075*tall,.70],[1,.045*tall,.95]],low ? 5 : 6,trunk,.1)
    const arms=low ? 5 : 8
    for (let n=0;n<=arms;n++) {
      const share=n/arms, a=turn+n*2.4, tilt=(1.15+.45*rng())*Math.sqrt(1-share)
      const from=root.clone().lerp(top,.30+.64*share), end=at(from,a,tilt,tall*(.54-.20*share)*(.75+.5*rng()))
      if (!low) lathe(from,end,[[0,.036*tall,.62],[1,.026*tall,.9]],4,trunk,.1)
      for (let k=0;k<(low ? 2 : 3+n%2);k++) {
        const r=tall*(low ? .115 : .064+.054*rng()), heart=k ? at(from.clone().lerp(end,.90-.17*k),a+(k%2 ? 1.4 : -1.4),1.2,(.11+.06*rng())*tall) : end.clone()
        const out=heart.clone().sub(root.clone().lerp(top,.30+.3*share)).normalize()
        lathe(heart.clone().addScaledVector(out,-.9*r),heart.clone().addScaledVector(out,r),[[0,.30*r,.18],[.55,r,.84]],5,color,.8,1.42)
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
    else if (soft.length && rng()<.78) {
      softCoral()
      // Now and then a smaller one beside it, on the same boulder.
      if (rng()<.34) {
        ray.addScaledVector(V(-axis.z,0,axis.x),rng()<.5 ? .55 : -.55).normalize()
        local.copy(ray).add(point).applyMatrix4(pivot.clone().invert())
        anchor.copy(point).addScaledVector(ray,.79 / local.length())
        if (anchor.y < -3.83) softCoral(.62)
      }
    }
    else colony(soft.length > 0 || rng()<([0,3,25].includes(site.id) ? .72 : .22))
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
    defines: site.id === 1 ? { DAHAB_COLONY: 1 } : soft.length ? { SOFT_CORAL: 1 } : {},
    uniforms: sea.u, side: T.DoubleSide,
    vertexShader: `
    uniform float t;
    attribute vec3 pigment;
    attribute float flex;
    varying vec3 P,N,albedo;
    #ifdef SOFT_CORAL
    varying float soft;
    #endif
    void main(){
      P=position;
      #ifdef SOFT_CORAL
      soft=flex<0.?1.:0.;
      #endif
      float phase=t*1.43+.89*P.z+.65*P.x;
      P.xz+=abs(flex)*vec2(.094+.09*sin(phase),.069*cos(phase*.87));
      N=normal;
      albedo=pigment;
      gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
    }`,
    fragmentShader: common+`
    varying vec3 P,N,albedo;
    #ifdef SOFT_CORAL
    varying float soft;
    #endif
    void main(){
      vec3 n=normalize(N);
      float pore=noise(P.xy*69.+P.z*31.);
      #ifdef SOFT_CORAL
      // Polyps a few millimetres across, each with a pale crown.
      if(soft>.5){
        float near=1.-smoothstep(.0015,.006,length(fwidth(P))),polyp=noise(P.xy*vec2(290.,270.)+P.z*vec2(210.,-230.));
        pore=mix(pore,2.7*polyp*polyp-1.1,near);
        n=normalize(n+.8*near*(polyp-.5)*normalize(cameraPosition-P));
      }
      #endif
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
