// Plate corals of the photo swims. Ruffled shelves run along the open side of
// a boulder and overlap like shingles, as sheet corals do on the walls off
// Roatán and leaf corals on the slopes of Sinai. A shelf is cast onto the
// stone along its whole length and its root lies inside, so none can come
// loose from it. All the colonies of a site are one draw.
// https://www.coralsoftheworld.org/species_factsheets/species_factsheet_summary/agaricia-lamarcki/
// https://www.coralsoftheworld.org/species_factsheets/species_factsheet_summary/turbinaria-mesenterina/
import * as T from 'three'
import { common, mesh, randGen, V, vec } from './ocean.ts'
import { reefSkin } from './reef-skin.ts'

const { sin, cos, PI, abs, min, max, floor, round, atan2, acos } = Math
const { lerp: mix, clamp } = T.MathUtils
const ease = (x: number, from: number, to: number) => T.MathUtils.smoothstep(x,from,to)

// A boulder that carries a colony: its place in the batch, its size in metres
// and the number that shapes the colony.
export type Colony = { rock: number, size: number, seed: number }
// One station along a shelf: where the shelf leaves the stone, the level way
// out from there, how far it reaches and how high its edge stands.
export type Station = { at: T.Vector3, out: T.Vector3, reach: number, lift: number, along: number }
export type Shelf = { rock: number, row: number, tone: number, shade: number, broad: number, stations: Station[] }
export type Bank = {
  stone: T.BufferGeometry, rocks: T.Matrix4[], colonies: Colony[]
  // Height of the bank, and the level direction of open water.
  ground: (x: number, z: number) => number, open: (x: number, z: number) => T.Vector3
  // Water that belongs to others. No shelf reaches into it.
  taken: T.Sphere[]
}

// The boulders all share one mesh. `exit` tells where a ray from inside a
// boulder comes out into the water, on the faces as they are drawn. `above`
// is the height of a point over the stone, from a table of the same faces.
function boulder(stone: T.BufferGeometry) {
  const p = stone.attributes.position.array, o = V(), d = V()
  const leave = (from: T.Vector3, { x, y, z }: T.Vector3) => {
    let far = 0
    for (let i = 0; i < p.length; i += 9) {
      const ax = p[i], ay = p[i+1], az = p[i+2], ux = p[i+3]-ax, uy = p[i+4]-ay, uz = p[i+5]-az, vx = p[i+6]-ax, vy = p[i+7]-ay, vz = p[i+8]-az
      const px = y*vz-z*vy, py = z*vx-x*vz, pz = x*vy-y*vx, det = ux*px+uy*py+uz*pz
      if (abs(det) < 1e-12) continue
      const sx = from.x-ax, sy = from.y-ay, sz = from.z-az, s = (sx*px+sy*py+sz*pz)/det
      if (s < -1e-6 || s > 1.000001) continue
      const qx = sy*uz-sz*uy, qy = sz*ux-sx*uz, qz = sx*uy-sy*ux, r = (x*qx+y*qy+z*qz)/det
      if (r < -1e-6 || s+r > 1.000001) continue
      far = max(far,(vx*qx+vy*qy+vz*qz)/det)
    }
    return far
  }
  const wide = 36, tall = 18, table = new Float32Array((wide+1)*(tall+1))
  for (let j = 0; j <= tall; j++) for (let i = 0; i <= wide; i++) {
    const b = PI*j/tall, a = 2*PI*i/wide
    table[j*(wide+1)+i] = leave(o,d.set(sin(b)*cos(a),cos(b),sin(b)*sin(a)))
  }
  return {
    exit(inverse: T.Matrix4, from: T.Vector3, go: T.Vector3) {
      o.copy(from).applyMatrix4(inverse)
      return leave(o,d.copy(from).add(go).applyMatrix4(inverse).sub(o))
    },
    above(middle: T.Vector3, inverse: T.Matrix4, at: T.Vector3) {
      o.copy(at).applyMatrix4(inverse)
      const l = o.length() || 1e-6, u = (atan2(o.z,o.x)/(2*PI)+1)%1*wide, v = acos(clamp(o.y/l,-1,1))/PI*tall
      const i = min(wide-1,floor(u)), j = min(tall-1,floor(v)), k = j*(wide+1)+i
      return at.distanceTo(middle)*(1-mix(mix(table[k],table[k+1],u-i),mix(table[k+wide+1],table[k+wide+2],u-i),v-j)/l)
    },
  }
}

// Open water that a shelf leaves round itself, in metres.
const GAP = .02

// Where the shelves of every colony grow. `step` is the distance between two
// stations at the edge, in metres.
export function shelves({ stone, rocks, colonies, ground, open, taken }: Bank, step: (at: T.Vector3) => number) {
  const { exit, above } = boulder(stone), inverse = rocks.map(m => m.clone().invert()), found: Shelf[] = []
  const middle = rocks.map(m => V().setFromMatrixPosition(m)), size = rocks.map(m => 1.2*m.getMaxScaleOnAxis())
  const p = V(), from = V(), up = V(0,1,0)
  for (const { rock, size: h, seed } of colonies) {
    const rng = randGen(seed), centre = middle[rock], front = open(centre.x,centre.z), tone = rng(), gap = step(centre)
    const nearby = rocks.map((_,i) => i).filter(i => i !== rock && middle[i].distanceTo(centre) < size[i]+size[rock]+.6)
    const others = taken.filter(o => o.distanceToPoint(centre) < size[rock]+.6)
    // Whether a point stands in open water, clear of the bank, of the water
    // of others and of the next stones.
    const free = (at: T.Vector3) => at.y-ground(at.x,at.z) > GAP && others.every(o => o.distanceToPoint(at) > GAP) &&
      nearby.every(i => at.distanceTo(middle[i]) > size[i]+GAP || above(middle[i],inverse[i],at) > GAP)
    const rows = h > .75 ? 4 : h > .42 ? 3 : 2, lean = .5*(rng()-.5)
    for (let row = 0; row < rows; row++) {
      // The lowest shelves are the oldest and reach out furthest.
      const broad = clamp(h*(.30+.08*row)*(.8+.6*rng()),.13,.54), half = (row ? .56 : .46)+.60*rng(), turn = lean+1.05*(rng()-.5)
      const level = h*(.54-.62*(row+.55*rng())/rows), slope = h*.24*(rng()-.5), tilt = .10+.26*rng(), shade = rng()
      const lobe = .16+.36*broad+.09*rng(), a = 6.28*rng()
      const n = clamp(round(2*half*(1.05*h+broad)/gap),6,64), stations: Station[] = []
      let along = 0, before: T.Vector3 | undefined
      for (let i = 0; i <= n; i++) {
        const u = 2*i/n-1, out = front.clone().applyAxisAngle(up,turn+half*u)
        from.copy(centre).setY(centre.y+level+slope*u+.035*h*sin(3*u+a))
        const at = from.clone().addScaledVector(out,exit(inverse[rock],from,out)), edge = p.copy(at).addScaledVector(out,broad)
        along += before ? edge.distanceTo(before) : 0
        before = edge.clone()
        // Scallops that meet in a notch, each grown at its own pace and curled
        // its own way. Here and there one has broken off.
        const cell = along/lobe+a, k = floor(cell), bulge = abs(sin(PI*cell))
        const dice = (k: number, m: number) => abs(sin(127.1*k+311.7*row+m+seed%97)*43758.5)%1
        const age = (k: number) => dice(k,0) < .13 ? .50 : .76+.28*dice(k,0)
        const full = mix((age(k)+age(cell-k < .5 ? k-1 : k+1))/2,age(k),ease(bulge,0,.8))
        const reach = broad*(1-u*u)**.42*(.60+.40*bulge**.7)*full
        const lift = reach*(tilt+.46*(dice(k,3)-.42)*bulge*bulge+.05*sin(2.1*along/lobe+a))
        stations.push({ at, out, reach, lift, along })
      }
      // A shelf stops short of the bank and of the next stone, and draws in on
      // the way there.
      const most = stations.map(({ at, out, reach, lift }) => {
        const r = [0,.35,.7,1].find(r => !free(p.copy(at).addScaledVector(out,r*reach).addScaledVector(up,r*lift-.03)))
        return r === undefined ? Infinity : max(0,(r-.35)*reach)
      })
      for (const way of [1,-1]) for (let i = way > 0 ? 1 : n-1; i >= 0 && i <= n; i += way) {
        most[i] = min(most[i],most[i-way]+.9*max(gap,abs(stations[i].along-stations[i-way].along)))
      }
      stations.forEach((s,i) => {
        const kept = s.reach > most[i] ? most[i]/s.reach : 1
        s.reach *= kept
        s.lift *= kept
      })
      if (stations.reduce((sum,s) => sum+s.reach,0)/stations.length > .28*broad) found.push({ rock, row, tone, shade, broad, stations })
    }
  }
  return found
}

// Rows across a shelf from the root out along the top, round the edge and
// back along the underside: share of the reach, of the thickness, and 1 below.
const close = [[0,0,0],[.45,0,0],[.84,0,0],[1,.45,.1],[.92,1,1],[0,1,1]]
const distant = [[0,0,0],[.72,0,0],[1,.4,.1],[0,1,1]]
const ROOT = .07

export function plateCorals(w, bank: Bank) {
  // The banks along the channel, where a swimmer comes close.
  const beside = (at: T.Vector3) => abs(at.z+2.2*sin(.24*at.x+w.zone)) < 9 && Math.hypot(at.x,at.z) < 19
  const grown = shelves(bank,at => w.low ? .13 : beside(at) ? .043 : .13)
  if (!grown.length) return
  const position: number[] = [], coral: number[] = [], colour: number[] = [], index: number[] = [], p = V()
  // Sheet corals are brown and gold off Roatán and Panglao, and run from
  // mauve to olive and ochre at Dahab. The first colony that a visitor sees
  // there is mauve, so that the yellow ray stands out in front of it.
  const flesh = (w.zone === 1 ? [0xa0808c,0x7f8a58,0xa8925c] : [0x9c7a52,0xa39058,0x84737a]).map(vec)
  for (const shelf of grown) {
    const { stations, broad, tone, shade } = shelf, fine = !w.low && beside(stations[0].at), rows = fine ? close : distant, first = position.length/3
    const above = grown.filter(o => o.rock === shelf.rock && o.row < shelf.row), hue = flesh[floor(tone*2.999)], pale = .84+.26*shade
    for (const [j,[r,thick,under]] of rows.entries()) for (const [i,{ at, out, reach, lift }] of stations.entries()) {
      // The root fills out into a bracket below the shelf.
      const far = r ? r*reach : -ROOT, deep = r ? .008+.026*broad : .34*broad+.02
      p.copy(at).addScaledVector(out,far)
      p.y += lift*r*r-thick*deep
      // Less light close to the stone and under the next shelf.
      let light = mix(.36,1,ease(far,-.03,.13))
      for (const o of above) {
        let cover = 0
        for (const s of o.stations) {
          const y = s.at.y-p.y
          if (y <= .02 || y >= .55) continue
          const x = p.x-s.at.x, z = p.z-s.at.z, aside = abs(x*s.out.z-z*s.out.x)
          if (aside < .14) cover = max(cover,(1-ease(x*s.out.x+z*s.out.z,.55*s.reach,1.15*s.reach+.02))*(1-ease(y,.12,.55))*(1-aside/.14)**.3)
        }
        light *= 1-.50*cover
      }
      position.push(p.x,p.y,p.z)
      coral.push(r,r*reach,light,under)
      colour.push(min(1,hue.r*pale),min(1,hue.g*pale),min(1,hue.b*pale),shade)
      const id = first+j*stations.length+i
      if (i && j) index.push(id-stations.length-1,id-1,id-stations.length, id-stations.length,id-1,id)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('coral',new T.Float32BufferAttribute(coral,4))
  g.setAttribute('flesh',new T.BufferAttribute(Uint8Array.from(colour,c => round(255*c)),4,true))
  g.setIndex(index)
  g.computeVertexNormals()
  const reef = mesh(w.scene,g,new T.ShaderMaterial({ uniforms: w.sea.u, side: T.DoubleSide, vertexShader: `
attribute vec4 coral,flesh;
varying vec3 P,N;
varying vec4 C,F;
void main(){
  C=coral;F=flesh;N=normal;P=position;
  gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
}`, fragmentShader: common+`
varying vec3 P,N;
varying vec4 C,F;
`+reefSkin+`
void main(){
  vec3 v=normalize(cameraPosition-P),n=normalize(N);
  if(dot(n,v)<0.)n=-n;
  float under=smoothstep(.25,.8,C.w),r=C.x;
  vec2 q=P.xz+P.y*vec2(.31,-.47)+7.*F.a;
  float pixel=max(length(dFdx(q)),length(dFdy(q))),near=1.-smoothstep(.0016,.0075,pixel);
  float broad=noise(q*4.7),lobe=noise(q*13.),cup=near>0.?mix(.5,noise(q*230.),near):.5;
  float grain=mix(.5,noise(q*49.),1.-smoothstep(.007,.024,pixel));
  // Ridges that follow the edge, one for every spell of growth. They break
  // up where the polyps stand too close.
  float ring=C.y*37.+3.1*broad+1.3*lobe,seen=(1.-under)*(1.-smoothstep(.14,.5,fwidth(ring)))*smoothstep(.12,.80,.62*lobe+.38*grain);
  float ridge=mix(.5,.5+.5*cos(6.2831853*ring),seen);
  vec3 flesh=mix(F.rgb,F.brg*vec3(1.15,1.05,1.1),.34*broad)*(.80+.40*lobe);
  vec3 skin=flesh*(.86+.20*ridge)*(.68+.64*cup)*(.80+.40*grain);
  // The oldest part has died back under turf and silt, with a few scars
  // further out. Only the edge is still growing, in places.
  float worn=1.-smoothstep(-.12,.14,r-.30-.95*(broad-.5)-.30*(grain-.5)),scar=smoothstep(.66,.76,.8*noise(q*6.3+17.)+.2*grain);
  worn=(1.-under)*max(.86*worn,.78*scar);
  skin=mix(skin,mix(vec3(.205,.235,.150),vec3(.46,.45,.37),smoothstep(.25,.85,.5*lobe+.5*grain))*(.62+.76*cup),worn);
  float fresh=smoothstep(.80-.10*lobe,1.,r)*(1.-.9*worn);
  skin=mix(skin,vec3(.92,.88,.84),fresh*(.24+.60*broad));
  skin=mix(skin,flesh*vec3(.72,.62,.56)*(.78+.44*cup)*(.84+.32*grain),under);
  // The way out from the root, from two varyings that are linear on a face.
  vec3 dx=dFdx(P),dy=dFdy(P),a=cross(dy,n),b=cross(n,dx);
  float area=dot(dx,a);
  vec3 way=sign(area)*(dFdx(C.y)*a+dFdy(C.y)*b)/max(1e-12,abs(area));
  n=normalize(n+.30*seen*(1.-.6*worn)*sin(6.2831853*ring)*way/max(1.,length(way))+.38*vec3(lobe-.5,0.,grain-.5)+.35*(cup-.5)*near*v);
  vec3 c=daylit(skin,n,.55*smoothstep(.60,1.,r),C.z*(.86+.14*ridge));
  gl_FragColor=vec4(submerged(c),1.);
}` }))
  // The name by which the animals of a reef know what is too thin to live on.
  reef.name = 'Sponge and plate colonies'
  reef.userData.shelves = grown
  return reef
}
