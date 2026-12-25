// Molokini from outside the rim, with Haleakalā on Maui behind it. Original
// artwork like Es Vedrà. The islet is 161 feet high and drops off steeply
// on its southern side:
// https://dlnr.hawaii.gov/dar/marine-managed-areas/hawaii-marine-life-conservation-districts/maui-molokini-shoal/
// Mountains stand at their true bearings and angular heights from the islet.
// The distance from the line to the rim is composed for the game.
import { clamp, noise, reach, ridge, skyline, step, type Islet, type Outline } from './islet-paint.ts'

export const rimRange = 1850
const middle = -.236
// Metres along the rim and above the sea: two unequal humps, a saddle and
// ends that fall into the water.
export const rim: Outline = [
  [-282,0],[-279,13],[-272,23],[-261,30],[-245,35],[-222,39],[-198,43],[-172,47],[-146,49],[-118,48],[-92,43],[-66,37],[-40,32],[-14,29],
  [8,28],[30,29],[54,32],[80,36],[106,39],[134,40],[160,38],[184,33],[206,27],[228,21],[246,16],[260,10],[272,5],[282,0],
]
// Tangents of elevation by bearing. The summit is 3055 m high and 27 km off,
// the West Maui mountains to its left reach 1764 m at 30 km.
export const haleakala: Outline = [
  [-1.25,0],[-1.12,.002],[-.98,.006],[-.84,.013],[-.70,.024],[-.56,.039],[-.43,.057],[-.32,.076],[-.23,.094],[-.17,.105],[-.12,.111],[-.07,.114],
  [-.02,.1135],[.03,.109],[.10,.099],[.18,.085],[.27,.069],[.36,.053],[.45,.038],[.54,.024],[.62,.013],[.70,.005],[.78,0],
]
const westMaui: Outline = [
  [-2.0,0],[-1.95,.006],[-1.87,.018],[-1.80,.034],[-1.73,.048],[-1.67,.055],[-1.61,.056],[-1.55,.050],[-1.48,.040],[-1.40,.026],[-1.32,.012],[-1.22,.003],[-1.15,0],
]
// The dry shore of Makena and the cinder cone of Puʻu ʻŌlaʻi.
const makena: Outline = [
  [-1.0,0],[-.9,.002],[-.6,.004],[-.3,.005],[.0,.006],[.12,.007],[.16,.013],[.20,.020],[.235,.0215],[.27,.018],[.31,.010],[.36,.006],[.55,.004],[.72,.002],[.78,0],
]
export const molokini: Islet = {
  sun: -2.89, moon: [.17,.150],
  front: { from: -.415, to: -.057, lift: .043 }, back: { from: -2.05, to: .85, lift: .134 },
  // The sun sets in the west, behind the diver, and turns the rim red.
  evening: [{ from: [-.42,.10,.90], tint: [1.45,.62,.30] }, { from: [-.45,.10,.88], tint: [.95,.46,.34] }],
  lamps: [-1.02,-.30],
  draw({ paint, mixInto }) {
    const far = 1300, side = (bearing: number) => bearing*far
    const slope = (dry: number) => (x: number, y: number, h: number, out: number[]) => {
      const patch = noise(x/150,y/26+5), high = y/far, fine = noise(x/21,y/8+20)
      out[0] = .37; out[1] = .34; out[2] = .27
      // Dry grass below, forest and ranch land in the middle, cinders on top.
      mixInto(out,.17,.24,.17,.9*step(.008,.030,high+.022*(patch-.5))*(1-step(.066,.096,high+.03*(patch-.5)))*(1-.5*dry))
      mixInto(out,.31,.25,.23,step(.076,.106,high+.012*(fine-.5)))
      mixInto(out,.25,.29,.18,.55*step(.40,.75,fine))
      // Trade-wind clouds rest against the middle of the slope: a level base,
      // rounded tops and gaps between them.
      const mass = step(.40,.68,noise(x/130+3,2)), top = .046+.019*mass*(.45*noise(x/34,9)+.35*noise(x/14,17)+.20*noise(x/6,23))
      const body = step(.036,.043,high+.004*noise(x/25,31))*(1-step(top-.004,top+.0015,high+.003*(noise(x/9,y/4)-.5)))
      const white = .80+.20*step(.040,.056,high)
      mixInto(out,white,white,white,(1-dry)*.84*mass*body)
    }
    // Ravines spread out from the summit.
    const gullies = (deep: number) => (x: number, y: number) => deep*ridge((x+90)/(60+.9*Math.abs(y-150))+.8*noise(x/90,y/40),y/300)+.6*deep*noise(x/33,y/15)+.35*deep*noise(x/12,y/7)-1.3*y
    paint(false,side,far,reach(westMaui,far,.16),(x,y) => 26*ridge(x/33+.5*noise(y/30,x/80),y/200)+12*noise(x/14,y/11)-1.3*y,slope(.55),.56)
    paint(false,side,far,reach(haleakala,far,.018),gullies(15),slope(0),.48)
    paint(false,side,far,reach(makena,far,.12),gullies(9),(x,y,h,out) => {
      out[0] = .40+.10*noise(x/20,y/5); out[1] = .34; out[2] = .24
      mixInto(out,.27,.31,.18,.6*step(.4,.7,noise(x/14,y/4)))
      mixInto(out,.80,.72,.56,.6*(1-step(1.5,4,y))*step(.45,.6,noise(x/70,3)))
    },.38)

    const crest = (x: number) => { const h = skyline(rim,x); return h <= 0 ? 0 : h+Math.min(1,h/12)*((noise(x/7,11)-.5)*2.4+(noise(x/2.4,19)-.5)*1.2) }
    // Beds of ash dip away from the crater. Waves have cut a dark notch.
    const bed = (x: number, y: number) => y+.05*x+5*noise(x/62,8)+1.2*noise(x/9,y/7)
    paint(true,b => Math.tan(b-middle)*rimRange,rimRange,crest,(x,y) => {
      const h = skyline(rim,x), wall = 1-step(.52,.92,y/Math.max(1,h))
      let d = 300*Math.sqrt(Math.max(0,1-(x/292)**2))-(.32+.95*(1-wall))*y
      d += 13*ridge(x/38+.35*noise(y/14,2),y/90)**1.5+6*ridge(x/13+4,y/36)**1.4
      d += wall*(2.6*step(.25,.6,noise(x/33,bed(x,y)/3.1))+1.5*noise(x/12,bed(x,y)/1.5))+3*noise(x/8,y/6)+1.3*noise(x/3,y/2.4)
      return d-5*Math.exp(-(((y-5.5)/2.4)**2))
    },(x,y,h,out) => {
      const layer = noise(x/90+4,bed(x,y)/2.3), fine = noise(x/5,y/3.4), broad = noise(x/48,y/19+30), light = .80+.22*layer+.26*(fine-.5)
      out[0] = .56*light; out[1] = .455*light; out[2] = .365*light
      mixInto(out,.54*light,.36*light,.27*light,.65*step(.45,.72,broad))
      // Dry grass over the top and in the gullies.
      const grass = step(.42,.60,.5*noise(x/11,y/6+50)+.5*noise(x/4,y/3)+.55*(y/Math.max(1,h)-.62))
      mixInto(out,.46+.08*fine,.40+.07*fine,.27+.03*fine,.72*grass)
      // Black where the swell keeps the foot wet, and a line of foam.
      mixInto(out,.17,.15,.14,.88*(1-step(4,8.5,y+4*(noise(x/15,70)-.5))))
      mixInto(out,.85,.89,.91,.8*(1-step(.5,1.5,y))*clamp(1.6*noise(x/9,5)-.3))
    },.07)
  },
}
