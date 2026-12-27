// Molokini from outside the rim, with Haleakalā on Maui behind it. Original
// artwork like Es Vedrà. The islet is 161 feet high and drops off steeply
// on its southern side:
// https://dlnr.hawaii.gov/dar/marine-managed-areas/hawaii-marine-life-conservation-districts/maui-molokini-shoal/
// Mountains stand at their true bearings and angular heights from the islet.
//
// Boats have no mooring on this side. They drift along the outer wall while
// the divers swim. The game hangs its line there anyway, south-west of the
// rim and about a hundred metres off it:
// https://lahainadivers.com/scuba-charters/dive-backwall
import { clamp, noise, reach, ridge, skyline, step, type Islet, type Outline } from './islet-paint.ts'

// The outer shore is an arc in plan. Bearing and range of its centre from the
// line, and its radius, in radians and metres.
const plan = { bearing: -1.13, range: 379, radius: 285 } as const, reachable = plan.radius*(Math.acos(plan.radius/plan.range))
// Where a line of sight meets that shore: metres along it, the range and how
// far the wall turns away from the diver.
export function shoreAt(bearing: number) {
  const { range, radius } = plan, turn = bearing-plan.bearing, side = range*Math.sin(turn)/radius
  if (Math.abs(turn) > 1.5 || Math.abs(side) >= .9999) return null
  return { x: radius*(Math.asin(side)-turn), range: range*Math.cos(turn)-radius*Math.sqrt(1-side*side), aside: side }
}
// The rim runs down to the sea at both ends of the part that is in view.
// A column of the picture asks for one and the same place hundreds of times.
let lastX = NaN, lastRim = 0
const rimAt = (x: number) => {
  if (x !== lastX) { lastX = x; const u = x/reachable; lastRim = skyline(rim,282*u*(1.42-.42*Math.abs(u))) }
  return lastRim
}
// Overhangs that the sea and falling blocks have opened: middle, foot, half
// the width and the height, in metres.
const hollows = [[-126,1,17,21],[-72,16,15,7],[34,2,24,17],[86,13,13,7],[140,1,13,16]].map(([at,foot,wide,tall]) =>
  ({ at, foot, wide, tall, left: at-1.4*wide, right: at+1.4*wide }))
// White water at the foot. The swell washes up a little everywhere and bursts
// in a few places. It thins out upwards and leaves no holes in itself. How far
// it reaches is the same all the way up a column of the picture.
let washX = NaN, burst = 0, swash = 0
export function wash(x: number, y: number) {
  if (y > 6.6) return 0
  if (x !== washX) { washX = x; burst = step(.60,.88,noise(x/9+.3,91.5)); swash = .30+.85*noise(x/17,70.5)+1.7*burst }
  const reach = swash
  if (y > 2.3*reach) return 0
  const fray = .46*noise(x/2.1,y/1.5+3)+.33*noise(x/.9+7,y/.62+8)+.21*noise(x/.45+5,y/.33+21)
  return (1-step(.10,1.30,y/reach+1.5*(fray-.5)))*(.46+.40*step(.28,.66,fray)+.14*burst)
}
// Metres along the rim and above the sea: two unequal humps, a saddle and
// ends that fall into the water.
export const rim: Outline = [
  [-282,0],[-279,13],[-272,23],[-261,30],[-245,35],[-222,39],[-198,43],[-172,47],[-146,49],[-118,48],[-92,43],[-66,37],[-40,32],[-14,29],
  [8,28],[30,29],[54,32],[80,36],[106,39],[134,40],[160,38],[184,33],[206,27],[228,21],[246,16],[260,10],[272,5],[282,0],
]
// Tangents of elevation by bearing. The summit is 3055 m high and 27 km off.
// The rim hides the West Maui mountains, and nobody sees the land behind it.
export const haleakala: Outline = [
  [-1.25,0],[-1.12,.002],[-.98,.006],[-.84,.013],[-.70,.024],[-.56,.039],[-.43,.057],[-.32,.076],[-.23,.094],[-.17,.105],[-.12,.111],[-.07,.114],
  [-.02,.1135],[.03,.109],[.10,.099],[.18,.085],[.27,.069],[.36,.053],[.45,.038],[.54,.024],[.62,.013],[.70,.005],[.78,0],
]
// The dry shore of Makena and the cinder cone of Puʻu ʻŌlaʻi.
const makena: Outline = [
  [-1.0,0],[-.9,.002],[-.6,.004],[-.3,.005],[.0,.006],[.12,.007],[.16,.013],[.20,.020],[.235,.0215],[.27,.018],[.31,.010],[.36,.006],[.55,.004],[.72,.002],[.78,0],
]
export const molokini: Islet = {
  sun: -2.89, moon: [.17,.150],
  range: 96, front: { from: -2.01, to: -.25, lift: .53 }, back: { from: -2.05, to: .85, lift: .134 },
  // The sun sets in the west, behind the diver, and turns the rim red.
  evening: [{ from: [-.42,.10,.90], tint: [1.45,.62,.30] }, { from: [-.45,.10,.88], tint: [.95,.46,.34] }],
  lamps: [-1.02,-.30],
  draw({ paint, mixInto }) {
    const far = 1300, side = (bearing: number) => bearing*far
    const beyond = (top: (x: number) => number) => (x: number) => x < -.62*far ? 0 : top(x)
    const slope = (x: number, y: number, h: number, out: number[]) => {
      const patch = noise(x/150,y/26+5), high = y/far, fine = noise(x/21,y/8+20)
      out[0] = .37; out[1] = .34; out[2] = .27
      // Dry grass below, forest and ranch land in the middle, cinders on top.
      mixInto(out,.17,.24,.17,.9*step(.008,.030,high+.022*(patch-.5))*(1-step(.066,.096,high+.03*(patch-.5))))
      mixInto(out,.31,.25,.23,step(.076,.106,high+.012*(fine-.5)))
      mixInto(out,.25,.29,.18,.55*step(.40,.75,fine))
      // Trade-wind cumulus rests against the middle of the slope: a level
      // base in shade, and rounded heads of very different heights.
      if (high < .010 || high > .115) return
      const heap = noise(x/95+3,2)+.42*(noise(x/31,37)-.5), drift = .020*(noise(x/140+8,13)-.42)
      const level = high-drift, top = .038+.040*step(.34,.95,heap)*(.30+.52*noise(x/27,9)+.34*noise(x/10,17)+.16*noise(x/4,23))
      const body = step(.031,.043,level+.010*noise(x/22,31)+.004*noise(x/6,y/3+31))*(1-step(top-.0050,top+.001,level+.005*(noise(x/6,y/4)-.5)))*step(.32,.56,heap+.16*(noise(x/12,y/7+44)-.5))
      const white = .70+.30*step(.036,.060,level+.012*(noise(x/9,y/6+12)-.5))
      mixInto(out,.97*white,.98*white,white,.90*body)
    }
    // Ravines spread out from the summit.
    const gullies = (deep: number) => (x: number, y: number) => deep*ridge((x+90)/(60+.9*Math.abs(y-150))+.8*noise(x/90,y/40),y/300)+.6*deep*noise(x/33,y/15)+.35*deep*noise(x/12,y/7)-1.3*y
    paint(false,side,far,beyond(reach(haleakala,far,.018)),gullies(19),slope,.36)
    paint(false,side,far,beyond(reach(makena,far,.12)),gullies(9),(x,y,h,out) => {
      out[0] = .40+.10*noise(x/20,y/5); out[1] = .34; out[2] = .24
      mixInto(out,.27,.31,.18,.6*step(.4,.7,noise(x/14,y/4)))
      mixInto(out,.80,.72,.56,.6*(1-step(1.5,4,y))*step(.45,.6,noise(x/70,3)))
    },.38)

    // The rim, seen from close by. Every bearing meets the curved wall at its
    // own range, so the beds run together as the shore bends away.
    const crest = (x: number) => { const h = rimAt(x); return h <= 0 ? 0 : h+Math.min(1,h/12)*((noise(x/11,11)-.5)*2.6+(noise(x/3.1,19)-.5)*1.3+(noise(x/1.1,23)-.5)*.5) }
    // Beds of ash dip gently along the shore and swell where a gully cuts in.
    const bed = (x: number, y: number) => y-.158*x+6*noise(x/48,8)+1.1*noise(x/6,y/5)+.4*noise(x/1.3,y/1.1)
    // Hollows that the sea and falling blocks have opened under harder beds.
    const hollow = (x: number, y: number) => {
      let deep = 0
      for (const cut of hollows) {
        // Most of the face falls outside this arch, even at the foot.
        if (x < cut.left || x > cut.right) continue
        const { at, foot, wide, tall } = cut
        const u = (x-at)/wide, v = (y-foot)/tall
        if (v > 1.4) continue
        // A broken arch: steep under the roof, fading out over the rubble.
        const edge = u*u+Math.max(0,v)**2.4+.80*(noise(x/8,y/3+at)-.5)+.22*(noise(x/2.4,y/1.1)-.5)
        deep = Math.max(deep,(1-step(.42,1.05,edge))*step(-.9,.45,v))
      }
      return deep
    }
    paint(true,b => shoreAt(b)?.x ?? 1e4,b => shoreAt(b)?.range ?? 1,crest,(x,y,h) => {
      const level = bed(x,y), joint = 1-(2*noise(x/11+.6*noise(y/9,4),y/40)-1)**2
      // Hard beds stand out as ledges, soft ones wear back beneath them.
      const hard = noise(x/17+40+.42*noise(x/9,y/3),level/3.3), thin = noise(x/8,level/1.15)
      // A joint cuts through several beds. The face crumbles beside it.
      const crack = ridge(x/4.8+.26*noise(x/3,y/4)+y*.032,y/14+5)
      const rubble = noise(x/.78,y/.57)
      let d = -.30*y-9*step(.76,1.04,y/Math.max(1,rimAt(x)))
      d += 9*noise(x/27+.5*noise(y/9,2),y/60)+3.2*joint**2*step(.35,.65,noise(x/19,y/14+9))
      d += 1.8*step(.28,.62,hard)+.72*step(.32,.64,thin)+2.4*noise(x/6,y/4.4)+.82*noise(x/2.1,y/1.6)
      d += .47*rubble-.58*step(.72,1,crack)*step(.38,.74,hard+.27*rubble)
      // Broken water fills the notch that the swell has cut.
      return d-6*hollow(x,y)-(y < 9 ? 3*Math.exp(-(((y-3.2)/1.7)**2))-2.4*wash(x,y) : 0)
    },(x,y,h,out) => {
      const level = bed(x,y), layer = noise(x/28+4,level/2.3), fine = noise(x/2.2,y/1.5), broad = noise(x/34,y/15+30)
      const thin = noise(x/12+60,level/.8), light = .60+.34*layer+.20*(thin-.5)+.22*(fine-.5)
      out[0] = .563*light; out[1] = .437*light; out[2] = .313*light
      // Rusty and grey beds between the tan ones, and dark streaks below them.
      mixInto(out,.50*light,.365*light,.265*light,.62*step(.50,.74,broad))
      mixInto(out,.24,.205,.18,.55*step(.55,.80,noise(x/2.9,y/19+70))*step(.35,.7,broad))
      mixInto(out,.16,.13,.105,.62*hollow(x,y))
      // Dry grass and a little shrub on the shoulder.
      const grass = step(.52,.70,.5*noise(x/9,y/5+50)+.5*noise(x/3,y/2)+.60*(y/Math.max(1,h)-.80))
      mixInto(out,.44+.10*fine,.385+.08*fine,.26+.04*fine,.60*grass)
      if (y > 11.5) return
      // Dark where the swell keeps the foot wet. The beds still show through.
      const damp = y+4.2*(noise(x/23,70)-.5)+2.2*(noise(x/5,75)-.5)+1.1*(noise(x/1.7,y/1.2+75)-.5)
      mixInto(out,.112,.113,.117,.92*(1-step(1.6,5.8,damp)))
      mixInto(out,.76,.80,.82,.94*wash(x,y))
    },.035,b => shoreAt(b)?.aside ?? 0)
  },
}
