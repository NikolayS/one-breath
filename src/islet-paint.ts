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

export const size = (low: boolean) => ({ width: low ? 1024 : 2048, height: low ? 320 : 640 })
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
  const { width, height } = size(low), front = Math.round(height*split)
  const colour = new Uint8Array(width*height*4), form = new Uint8Array(width*height*4)
  // The brush finishes one slab before starting another. Its relief grid
  // can serve both windows, even when the driver interrupts a stroke.
  const depth = new Float32Array(width*max(front,height-front))
  // Each paints a little more and says whether its slab is done.
  const strokes: (() => boolean)[] = []
  const spans = low ? [2,5,11] : [3,9,22]
  // Paint one slab of land, hiding whatever is already behind it. Far land is
  // a flat sheet at one range. A shore close by gives the range of every
  // bearing, and the sine of the angle by which its face turns aside.
  function stroke(ahead: boolean, toMetres: (bearing: number) => number, range: number | ((bearing: number) => number),
    top: (x: number) => number, carve: (x: number, y: number, rise: number) => number, stone: (x: number, y: number, rise: number, out: number[]) => void, air: number,
    turn?: (bearing: number) => number) {
    const { from, to, lift } = windows[ahead ? 0 : 1], row = ahead ? 0 : front, rows = ahead ? front : height-front
    const rise = new Float32Array(width)
    const near = typeof range === 'number' ? null : range, tangents = Float64Array.from({ length: rows },(_,j) => (j+.5)/rows*(lift+foot)-foot)
    const bearing = (i: number) => from+(to-from)*(i+.5)/width, spot = new Float32Array(width), units = new Float32Array(width)
    // How far the face turns aside is the same all the way up a column.
    const aside = turn && Float64Array.from({ length: width },(_,i) => turn(bearing(i)))
    const flat = near ? 0 : range as number, sheet = abs(toMetres(from+(to-from)/width)-toMetres(from))
    let first = width, last = -1
    const column = (i: number) => {
      const x = spot[i] = toMetres(bearing(i)), h = rise[i] = top(x), unit = near ? near(bearing(i)) : flat, pitch = (lift+foot)/rows*unit
      units[i] = unit
      if (h <= 0) return
      first = min(first,i); last = i
      for (let j = 0; j < rows && tangents[j]*unit < h+pitch; j++) depth[j*width+i] = carve(x,min(h,max(0,tangents[j]*unit)),h)
    }
    const out = [0,0,0]
    const line = (j: number) => {
      // Past the edge of the slab the ground lies at `drop`.
      const start = j*width, tangent = tangents[j], a = first, b = last
      const beside = (i: number, drop: number) => { const d = i < 0 || i >= width ? NaN : depth[start+i]; return d === d ? d : drop }
      const above = (i: number, k: number, drop: number) => { const d = k >= rows ? NaN : depth[k*width+i]; return d === d ? d : drop }
      for (let i = a; i <= b; i++) {
        const own = depth[start+i]
        if (own !== own) continue
        const unit = near ? units[i] : flat, pitch = (lift+foot)/rows*unit
        const cover = clamp((rise[i]-tangent*unit)/pitch+.5)
        if (cover <= 0) continue
        const across = near ? max(.02,abs(spot[min(b,i+1)]-spot[max(a,i-1)])/2) : sheet
        const x = spot[i], y = max(0,tangent*unit), drop = own-1.4*pitch
        let nx = -(beside(i+1,drop)-beside(i-1,drop))/(2*across), ny = -(above(i,j+1,drop)-above(i,max(0,j-1),drop))/(2*pitch)
        // The same row climbs the face as the shore recedes.
        if (near) nx -= ny*tangent*(units[min(b,i+1)]-units[max(a,i-1)])/(2*across)
        const long = 1/sqrt(1+nx*nx+ny*ny)
        let bend = nx*long
        if (aside) { const k = aside[i]; bend = min(.995,bend*sqrt(1-k*k)+k*long) }
        // How far neighbours at three distances stand in front of this point.
        let shade = 0
        for (let n = 0; n < 3; n++) {
          const r = spans[n], v = near ? r : max(1,Math.round(r*across/pitch))
          shade += max(0,(beside(i-r,drop)+beside(i+r,drop)+above(i,min(rows-1,j+v),drop))/3-own)/(r*across+6)
        }
        stone(x,y,rise[i],out)
        const k = 4*((row+j)*width+i), stay = 1-cover
        colour[k] = Math.round(colour[k]*stay+255*clamp(out[0])*cover)
        colour[k+1] = Math.round(colour[k+1]*stay+255*clamp(out[1])*cover)
        colour[k+2] = Math.round(colour[k+2]*stay+255*clamp(out[2])*cover)
        colour[k+3] = Math.round(colour[k+3]*stay+255*cover)
        form[k] = Math.round(form[k]*stay+255*clamp(.5+.5*bend)*cover)
        form[k+1] = Math.round(form[k+1]*stay+255*clamp(.5+.5*ny*long)*cover)
        form[k+2] = Math.round(form[k+2]*stay+255*clamp(exp(-1.25*shade))*cover)
        form[k+3] = Math.round(form[k+3]*stay+255*clamp(air)*cover)
      }
    }
    // First the relief, column by column, then the light and the stone on it.
    let i = 0, j = 0
    return () => {
      if (!i) depth.fill(NaN,0,width*rows)
      if (i < width) for (const end = min(width,i+64); i < end; i++) column(i)
      else for (const end = min(rows,j+8); j < end; j++) line(j)
      return j >= rows
    }
  }
  // An islet asks for its slabs from the back to the front. They are painted
  // a few columns and rows at a time, in the time that `work` gets.
  const paint = (...slab: Parameters<typeof stroke>) => { strokes.push(stroke(...slab)) }
  function work(ms = Infinity) {
    const end = performance.now()+ms
    while (strokes.length) {
      if (strokes[0]()) strokes.shift()
      if (performance.now() >= end) break
    }
    return !strokes.length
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
    if (scrub > .04) {
      // Bend the grid of the noise, or the bushes stand in square patches.
      const u = x+10*(fine-.5), v = y+9*(run-.5)
      const bush = step(.46,.64,.50*noise(u/17+3,v/12+90)+.32*noise(u/6.1,v/4.9+5)+.18*grain+.34*(scrub-.5))
      mixInto(out,.225+.09*fine,.240+.07*fine,.150+.04*fine,.88*bush*step(.04,.30,scrub)*step(9,30,y+9*fine))
    }
    if (y > 45) return
    // Spray keeps the foot bare, higher on one headland than on the next. The
    // swell wets an uneven hem below it and breaks on it here and there.
    const bare = 5+23*noise(x/64+17,.5)**1.6, open = noise(x/27+5,2.5)
    mixInto(out,.70,.665,.60,(.20+.40*open)*(1-step(.35,1.25,(y+11*(fine-.5)+5*(grain-.5))/bare)))
    mixInto(out,.23,.215,.195,(.34+.44*noise(x/19+2,7.5))*(1-step(.6,1.8+4.6*open,y+2.4*(grain-.5))))
    mixInto(out,.72,.76,.78,.62*step(.56,.82,noise(x/12+31,9.5))*(1-step(.4,3.4,y+2.6*(noise(x/3.6,y/2+12)-.5))))
  }
  return { width, height, colour, form, paint, work, limestone, mixInto }
}
// Land around the horizon, from an outline of elevations by bearing.
export const reach = (edge: Outline, range: number, rough: number) => (x: number) => {
  const h = skyline(edge,x/range)
  return h <= 0 ? 0 : range*h*(1+rough*(noise(x/70,44)-.5)+.6*rough*(noise(x/19,51)-.5))
}
