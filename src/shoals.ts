import type { Vector3 } from 'three'

const { sin, cos, PI } = Math
type Fish = { a: number, b: number, c: number, e: number, f: number, lane: number }
type Route = (t: number, m: Fish, p: Vector3) => void

// Shared with the wrasse. Slow just above the crown, then circle back
// through open water. This is the centre of the disc in game metres.
export function stationPass(t:number,p:Vector3) {
  const phase = .183*(t-9)
  const arc = phase-.71*sin(phase)
  const cross = sin(arc)
  p.set(-5.05-1.74*cos(arc),-7.69-.43*cos(arc)+.11*sin(.73*t),
    .61+cross*(2.45-.72*cross)+.18*sin(.51*t))
  return cos(phase)
}

// Material coordinates within the shoal. Following a through a turn gives
// the tangent for an individual fish, even after a seek in the logbook.
// The line is at the origin. Leave a clear lane beside the competition rope.
export function shoalRoute(id: number, visit = 0, dark = false): Route | undefined {
  const sign = visit % 2 ? -1 : 1
  const tau = 2 * PI
  switch (id) {
    case 43:
      return (t,{a,b,c,e,lane},p) => {
        if (lane>1) {
          const u=t*.13+a*tau
          p.set(-5.52+1.9*sin(u), -4.72+1.5*c+.43*sin(2*u+.28*t), -1.2+3.63*cos(u))
          return
        }
        const u = tau*a + t*(1.07+.24*b)
        const x = -7.65+1.62*(b-.5)+.26*sin(u)
        const y = -9.59+.38*c+.21*cos(u)
        const z = .83+1.48*(e-.5)+.18*sin(u)
        const arrival = stationPass(t,p)
        const mix = Math.min(1,Math.max(0,(arrival-.08-.17*e)*1.45))
        // Pick around the gill slits, then break away at different times.
        p.x+=.78*(b-.5)+.12*sin(u)
        p.y-=.34+.13*c+.064*cos(u)
        p.z+=.37+.24*e+.13*sin(u)
        const ease=mix*mix*(3-2*mix)
        p.set(x+(p.x-x)*ease, y+(p.y-y)*ease, z+(p.z-z)*ease)
      }
    case 9:
      // Lighthouse. A small group of fusiliers crosses the upper
      // line. Tighter schools hold by the shallow, shoreward shoulder.
      return (t, {a,b,c,e,lane}, p) => {
        const inshore = lane>1
        const u = tau*a+sign*t*(inshore ? .18 : .144)
        p.set((inshore ? -2.8 : -4.46) + (1.21+b)*cos(u),
          (inshore ? -3.45 : -8.2) + 1.52*(c-.5) + .31*sin(u*2+.39*t+e),
          (inshore ? -4.37 : -.57) + (inshore ? 1.17 : 3.61)*sin(u))
      }
    case 44: {
      // Panagsama. Fold two ends of one long curtain back against the wall.
      // A compression wave runs through it, briefly parting two ribbons.
      const spread = dark ? 1.6 : 1
      return (t, {a,b,c,e,f}, p) => {
        const arc = tau*a + sign*t*(.152+.011*f)
        const u = arc + .18*sin(arc*2 - sign*.21*t)
        const z = (3.82 + .36*(b-.5))*sin(u)
        const crest = sin(z*.88 + .74*t + .36*e)
        const gap = Math.max(0, crest-.21)
        // The front bunches into a dense seam while the trailing fish fan out.
        const thickness = 1.74 + .62*sin(.74*z-.39*t)
        const centre = 6.1 + .94*sin(.16*t + .65*z) + .38*cos(2*u-.41*t)
        p.set(-4.43 + 1.36*cos(u) + .61*(b-.5)*spread + .12*crest,
          -centre + spread*(thickness*(c-.5)+.2*(f-.5)) + (c>.5 ? .67 : -.67)*gap*gap,
          z - 1.04 + .24*cos(t*.37))
      }
    }
    case 47:
      // Cabo Pulmo. A helical school, wider at the shoulder. The axis
      // drifts independently of the rotation so the column leans in surge.
      return (t, {a,b,c,e}, p) => {
        const h = c + .036*sin(.26*t + a*tau)
        const arc = tau*a + sign*t*(.37-.12*c+.038*e)
        const radius = 1.18 + 1.09*h + .83*(b-.5) + .12*sin(arc*3+2*h+.38*t)
        p.set(-5.63 + cos(arc)*radius + .73*sin(.19*t+3*h),
          -14.16 + 9.2*h + .24*sin(arc+.32*t),
          -.75 + sin(arc)*radius + .64*cos(.24*t+4*h))
      }
    case 8:
      // A small flash of baitfish at the lip of Panglao's reef. The
      // blue fusiliers travel below them in a looser, slower ribbon.
      return (t, {a,b,c,e,lane}, p) => {
        const bait = lane>1
        const u = tau*a + sign*t*(bait ? .227 : -.133) + .09*e
        p.set(-4.83 + (1.42 + b)*cos(u), (bait ? -4.9 : -9.1) +
          (c-.5)*(bait ? .84 : 2.4) + .83*sin(2*u+.23*t), -1.51+(3.67+.62*e)*sin(u))
      }
    case 45: {
      // Shark Reef. A summer aggregation on some visits, a loose pass
      // on others. Red snapper hang below the fast yellow tails.
      const packed = !dark && visit % 3 !== 2
      return (t,{a,b,c,e,lane},p) => {
        const red = lane>1
        const u = tau*a + t*sign*(red ? .141+.021*b : -.26)
        const radius = red && packed ? 2.24 : 3.67
        p.set(-5.39 + (1.36 + .94*b)*cos(u) + .26*sin(.42*t),
          (red ? -12.1 : -5.9) + (c-.5)*(packed ? 2.22 : 3.4) + .62*sin(u+.24*t),
          -.74 + (radius + 1.2*(e-.5))*sin(u))
      }
    }
    case 29:
    case 46:
      // Two staggered ranks into the current. Palau's blackfin hold
      // station for longer, sweeping back around the outer edge.
      return (t,{a,b,c,e,f,lane},p) => {
        const long = lane>1
        const u = tau*a + sign*t*(long ? .143 : -.213)
        const sweep = u - (id===46 ? .58 : .29)*sin(u)
        const floor = id===46 ? 16.2 : 11.9
        p.set(-4.34 + (1.05+b)*cos(sweep) + .21*sin(.58*t+e),
          -(long ? floor : floor*.51) + 1.84*(c-.5) + .57*sin(sweep+.16*t),
          -1.64 + (3.24 + .79*f)*sin(sweep))
      }
  }
}
