// Tools for islets that the program paints itself: outlines measured in
// metres, relief with its own shade and stone over that. The picture keeps
// colour and form apart, so that one drawing serves every hour.
export type Outline = readonly (readonly [across: number, height: number])[]
export function skyline(outline: Outline, x: number) {
  if (x <= outline[0][0] || x >= outline[outline.length-1][0]) return 0
  let low = 0, high = outline.length-1
  while (high-low > 1) { const middle = (low+high) >> 1; if (outline[middle][0] <= x) low = middle; else high = middle }
  const [a,u] = outline[low], [b,v] = outline[high]
  return u+(v-u)*(x-a)/(b-a)
}
const { sin, cos, min, max, abs, sqrt, exp, floor } = Math
export const clamp = (x: number) => min(1,max(0,x))
export const step = (a: number, b: number, x: number) => { const u = clamp((x-a)/(b-a)); return u*u*(3-2*u) }
// Every islet is one picture. The lower rows hold a window of bearings with
// the islet in front, the upper rows a wider one with the land beyond. Each
// has the elevation it reaches, in radians.
export const foot = .004, split = .6
export type Window = { from: number, to: number, lift: number }
type Light = { from: readonly [number, number, number], tint: readonly [number, number, number] }
export type Islet = {
  sun: number, moon: [number, number], front: Window, back: Window,
  // Metres to a shore so close that it moves as the diver swims.
  range?: number,
  // Direction and colour of the low sun on either picture, then the bearings
  // between which lamps come on along the far shore.
  evening: [Light, Light], lamps: [number, number], draw: (brush: Brush, low: boolean) => void,
}
const cells = 256
let lattice: Float32Array
export function noise(x: number, y: number) {
  const i = floor(x), j = floor(y), u = x-i, v = y-j, a = u*u*(3-2*u), b = v*v*(3-2*v), top = (j&255)*cells, next = (j+1&255)*cells, l = i&255, r = i+1&255
  const p = lattice[top+l], q = lattice[next+l]
  return p+a*(lattice[top+r]-p)+b*(q-p+a*(lattice[next+r]-q-lattice[top+r]+p))
}
export const ridge = (x: number, y: number) => 1-abs(2*noise(x,y)-1)

export type Picture = { width: number, height: number, colour: Uint8Array, form: Uint8Array }
// Colour with coverage, then the slope, the open sky and the haze of every
// texel. One picture serves day, dusk and night.
export type Brush = ReturnType<typeof canvas>
export function canvas(low: boolean, windows: readonly [Window, Window]) {
  if (!lattice) {
    lattice = new Float32Array(cells*cells)
    let seed = 71388
    for (let i = 0; i < lattice.length; i++) { seed = Math.imul(seed^seed>>>15,0x2c1b3c6d)+0x9e3779b9|0; lattice[i] = ((seed^seed>>>13)>>>0)/2**32 }
  }
  const width = low ? 1024 : 2048, height = low ? 320 : 640, front = Math.round(height*split)
  const colour = new Uint8Array(width*height*4), form = new Uint8Array(width*height*4)
  // Paint one slab of land, hiding whatever is already behind it. Far land is
  // a flat sheet at one range. A shore close by gives the range of every
  // bearing, and the sine of the angle by which its face turns aside.
  function paint(ahead: boolean, toMetres: (bearing: number) => number, range: number | ((bearing: number) => number),
    top: (x: number) => number, carve: (x: number, y: number, rise: number) => number, stone: (x: number, y: number, rise: number, out: number[]) => void, air: number,
    turn?: (bearing: number) => number) {
    const { from, to, lift } = windows[ahead ? 0 : 1], row = ahead ? 0 : front, rows = ahead ? front : height-front
    const depth = new Float32Array(width*rows).fill(NaN), rise = new Float32Array(width)
    const near = typeof range === 'number' ? null : range, tangent = (j: number) => (j+.5)/rows*(lift+foot)-foot
    const bearing = (i: number) => from+(to-from)*(i+.5)/width, spot = new Float32Array(width), units = new Float32Array(width)
    let unit = near ? 0 : range as number, pitch = (lift+foot)/rows*unit, first = width, last = -1
    for (let i = 0; i < width; i++) {
      const x = spot[i] = toMetres(bearing(i)), h = rise[i] = top(x)
      if (near) { unit = units[i] = near(bearing(i)); pitch = (lift+foot)/rows*unit }
      if (h <= 0) continue
      first = min(first,i); last = i
      for (let j = 0; j < rows && tangent(j)*unit < h+pitch; j++) depth[j*width+i] = carve(x,min(h,max(0,tangent(j)*unit)),h)
    }
    let across = abs(toMetres(from+(to-from)/width)-toMetres(from))
    const at = (i: number, j: number, own: number) => {
      const d = i < 0 || i >= width || j < 0 || j >= rows ? NaN : depth[j*width+i]
      return d === d ? d : own-1.4*pitch
    }
    const out = [0,0,0]
    for (let j = 0; j < rows; j++) for (let i = first; i <= last; i++) {
      const own = depth[j*width+i]
      if (own !== own) continue
      if (near) {
        unit = units[i]; pitch = (lift+foot)/rows*unit
        across = max(.02,abs(spot[min(last,i+1)]-spot[max(first,i-1)])/2)
      }
      const cover = clamp((rise[i]-tangent(j)*unit)/pitch+.5)
      if (cover <= 0) continue
      const x = spot[i], y = max(0,tangent(j)*unit)
      let nx = -(at(i+1,j,own)-at(i-1,j,own))/(2*across), ny = -(at(i,j+1,own)-at(i,max(0,j-1),own))/(2*pitch)
      // The same row climbs the face as the shore recedes.
      if (near) nx -= ny*tangent(j)*(units[min(last,i+1)]-units[max(first,i-1)])/(2*across)
      const long = 1/sqrt(1+nx*nx+ny*ny)
      let bend = nx*long
      if (turn) { const k = turn(bearing(i)); bend = min(.995,bend*sqrt(1-k*k)+k*long) }
      // How far neighbours at three distances stand in front of this point.
      let shade = 0
      for (const r of low ? [2,5,11] : [3,9,22]) {
        const v = near ? r : max(1,Math.round(r*across/pitch))
        shade += max(0,(at(i-r,j,own)+at(i+r,j,own)+at(i,min(rows-1,j+v),own))/3-own)/(r*across+6)
      }
      stone(x,y,rise[i],out)
      const k = 4*((row+j)*width+i), stay = 1-cover, put = (into: Uint8Array, c: number, v: number) => { into[k+c] = Math.round(into[k+c]*stay+255*clamp(v)*cover) }
      for (let c = 0; c < 3; c++) put(colour,c,out[c])
      put(colour,3,1)
      put(form,0,.5+.5*bend); put(form,1,.5+.5*ny*long); put(form,2,exp(-1.25*shade)); put(form,3,air)
    }
  }
  const mixInto = (out: number[], r: number, g: number, b: number, k: number) => { out[0] += (r-out[0])*k; out[1] += (g-out[1])*k; out[2] += (b-out[2])*k }
  // Grey limestone stained with ochre, scrub on whatever is not too steep and
  // a pale foot that the waves keep clean.
  function limestone(x: number, y: number, scrub: number, dry: number, out: number[]) {
    const broad = noise(x/95+7,y/75), fine = noise(x/13,y/10+40), grain = noise(x/4.1+9,y/3.3), run = noise(x/7.5+31,y/90)
    const light = .70+.26*broad+.24*(fine-.5)+.22*(grain-.5)
    out[0] = .665*light; out[1] = .622*light; out[2] = .565*light
    mixInto(out,.66*light,.50*light,.36*light,.62*step(.52,.80,noise(x/60+80,y/48+11))*(1-dry*.4))
    mixInto(out,.33,.33,.33,.42*step(.60,.86,run)*step(.35,.7,broad))
    const bush = step(.50,.62,.62*noise(x/17+3,y/11+90)+.38*noise(x/6.1,y/4.6+5)+.34*(scrub-.5))
    mixInto(out,.225+.09*fine,.240+.07*fine,.150+.04*fine,.88*bush*step(.04,.30,scrub)*step(9,30,y+9*fine))
    mixInto(out,.74,.70,.62,.62*(1-step(5,17,y+9*(fine-.5))))
    mixInto(out,.16,.15,.14,.75*(1-step(1.2,4,y)))
  }
  return { width, height, colour, form, paint, limestone, mixInto }
}
// Land around the horizon, from an outline of elevations by bearing.
export const reach = (edge: Outline, range: number, rough: number) => (x: number) => {
  const h = skyline(edge,x/range)
  return h <= 0 ? 0 : range*h*(1+rough*(noise(x/70,44)-.5)+.6*rough*(noise(x/19,51)-.5))
}
