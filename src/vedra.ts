// Es Vedrà and Es Vedranell from the bay of Cala d'Hort. Original artwork:
// an outline measured in metres, a relief carved into it and stone painted
// over that. No photograph is involved. The bay behind the diver is looser.
//
// The Balearic government gives Es Vedrà 388 m and Es Vedranell 104 m:
// https://www.caib.es/sites/xarxanatura/es/es0000078_es_vedra_-_es_vedranell_lic_zepa/
// The game line and its distance are fictional. Never use them to navigate.
import { clamp, noise, reach, ridge, skyline, step, type Brush, type Islet, type Outline } from './islet-paint.ts'

const { exp, max, sqrt } = Math
export const vedraRange = 2750
// Metres to the right of the middle of Es Vedrà, and above the sea.
export const vedra: Outline = [
  [-416,0],[-408,20],[-400,45],[-392,59],[-384,76],[-376,86],[-364,97],[-352,103],[-340,112],[-328,121],[-314,132],
  [-304,144],[-292,157],[-280,170],[-268,182],[-258,198],[-248,216],[-241,232],[-238,262],[-234,292],[-226,306],[-219,319],
  [-208,337],[-196,344],[-184,348],[-172,351],[-160,358],[-148,366],[-138,374],[-126,378],[-114,378],[-104,376],[-94,380],[-84,385],
  [-72,388],[-60,387],[-48,383],[-36,377],[-26,372],[-17,363],[-10,356],[-6,366],[2,357],[9,346],[16,350],[24,349],[33,336],
  [40,335],[52,337],[60,332],[70,325],[79,319],[87,308],[92,297],[97,312],[103,318],[109,320],[115,292],[121,296],[130,291],[137,279],[141,287],
  [146,282],[152,262],[158,240],[164,220],[170,196],[177,172],[184,160],[192,157],[200,160],[209,162],[217,165],[221,163],[225,142],[231,121],[236,113],
  [241,120],[245,142],[249,155],[256,159],[266,161],[279,162],[287,161],[292,152],[298,128],[306,104],[314,84],[322,66],[331,52],
  [341,47],[351,41],[360,28],[370,23],[382,14],[394,7],[405,3],[418,0],
]
export const vedranell: Outline = [
  [-1331,0],[-1323,24],[-1312,34],[-1298,46],[-1283,57],[-1268,66],[-1256,83],[-1246,99],[-1232,107],[-1216,107],[-1200,106],
  [-1182,103],[-1166,97],[-1154,104],[-1140,112],[-1122,121],[-1108,129],[-1098,120],[-1086,116],[-1074,122],[-1056,122],[-1038,121],[-1028,113],
  [-1014,97],[-1000,101],[-986,107],[-968,104],[-950,101],[-932,105],[-914,107],[-900,102],[-884,97],[-864,93],[-846,97],[-828,100],[-812,113],
  [-801,130],[-788,135],[-770,135],[-762,150],[-748,155],[-738,161],[-727,160],[-716,150],[-702,143],[-690,130],[-676,117],[-660,103],
  [-644,91],[-628,85],[-612,87],[-592,83],[-572,78],[-554,72],[-534,74],[-514,77],[-499,78],[-490,66],[-478,50],[-462,31],[-450,14],[-442,0],
]
// The coast of Ibiza behind the diver, as tangents of elevation by bearing
// from 1.9 to 5.2 radians: low hills, the beach and the cliffs under the
// watchtower of es Savinar.
const nearCoast: Outline = [
  [1.9,0],[1.96,.012],[2.06,.021],[2.2,.034],[2.35,.030],[2.5,.041],[2.68,.036],[2.84,.022],[2.96,.012],[3.2,.010],[3.36,.020],
  [3.52,.036],[3.7,.044],[3.88,.061],[4.05,.071],[4.22,.092],[4.4,.104],[4.58,.118],[4.72,.121],[4.84,.112],[4.94,.088],[5.03,.053],[5.1,.024],[5.16,.007],[5.2,0],
]
const farHills: Outline = [
  [1.9,0],[2.04,.010],[2.2,.021],[2.44,.034],[2.7,.047],[2.92,.066],[3.1,.079],[3.28,.074],[3.5,.063],[3.75,.070],[4.0,.055],[4.3,.03],[4.6,0],[5.2,0],
]
const centre = -.24
const teeth = (edge: Outline, x: number) => { const h = skyline(edge,x); return h > 12 ? (noise(x/5.5,17)-.5)*7+(noise(x/2.3,29)-.5)*4 : 0 }
// The smaller islet stands closer. Its outline is given at the same range.
const spanAt = (edge: Outline) => (x: number) => skyline(edge,x+(noise(x/9+2,.5)-.5)*3)+teeth(edge,x)
function drawVedra({ paint, limestone, mixInto }: Brush) {
  const toFront = (bearing: number) => Math.tan(bearing-centre)*vedraRange
  // Where the cliffs of Es Vedrà end on the scree and scrub below them.
  const scree = (x: number) => 64+128*step(-120,150,x)-88*step(170,330,x)+26*(noise(x/52,3)-.5)
  paint(true,toFront,vedraRange,spanAt(vedra),(x,y) => {
    const foot = scree(x), up = max(0,y-foot), wander = 34*(noise(y/85,x/300+12)-.5), wall = step(-24,46,y-foot)
    // Pillars on the right, a broad smoother wall on the left.
    const pillars = step(-95,30,x)*wall*step(foot,foot+90,y+30)
    let d = -.30*up-.92*max(0,y)*(1-wall)-.92*foot*wall
    d += 190*sqrt(max(0,1-(x/455)**2))
    d += (17+26*pillars)*ridge((x+wander)/61+4,y/430+2)**1.6+(5+15*pillars)*ridge((x+.6*wander)/23+9,y/210)**1.4
    d += 34*noise(x/88+1.7*noise(y/120,6),y/105+30)+15*noise(x/33,y/27+8)+7.5*noise(x/13,y/11+61)+3.2*noise(x/5.2,y/4.4)
    // The gully that parts the twin summit and slants down to the left.
    const gully = (x+97+.34*max(0,374-y))/(9+.05*max(0,374-y))
    d -= 30*exp(-gully*gully)*step(120,230,y)
    // The needle of sa Bestorre and the spur before it stand farther back.
    return d-60*step(214,238,x)*step(60,110,y)
  },(x,y,h,out) => limestone(x,y,(1-step(-16,34,y-scree(x)))*(.40+.60*step(-130,90,x)),1-step(-60,60,x),out),.17)
  paint(true,toFront,vedraRange,spanAt(vedranell),(x,y) => {
    let d = 260-1.02*y+42*ridge(x/118+3,y/170+5)**1.3+19*ridge(x/41+y/160,y/90)**1.4
    d += 24*noise(x/57,y/44+3)+12*noise(x/21,y/17+70)+5.5*noise(x/8,y/7+21)+2.4*noise(x/3.6,y/3.3)
    return d+44*sqrt(max(0,1-((x+886)/450)**2))
  },(x,y,h,out) => limestone(x,y,.50*(1-step(.45,.85,y/h))+.04,.2,out),.10)
  const shore = 1300, side = (bearing: number) => bearing*shore
  const pines = (x: number, y: number, h: number, out: number[], cliff: number) => {
    limestone(x,y,.3,1,out)
    mixInto(out,.62,.45,.31,.55*cliff)
    const canopy = clamp(step(.18,.52,y/h+.42*(noise(x/31,y/16+7)-.5))-.55*cliff*step(.9,.4,y/h)), leaf = noise(x/6,y/5+3)
    mixInto(out,.16+.12*leaf,.215+.12*leaf,.105+.06*leaf,.94*canopy)
  }
  paint(false,side,shore,reach(farHills,shore,.10),(x,y) => 30*noise(x/120,y/60)+12*noise(x/40,y/22+4)-1.1*y,(x,y,h,out) => pines(x,y,h,out,0),.42)
  paint(false,side,shore,reach(nearCoast,shore,.16),(x,y) => 34*ridge(x/90,y/120)+15*noise(x/27,y/19)+6*noise(x/9,y/8)-.7*y,
    (x,y,h,out) => pines(x,y,h,out,step(3.4*shore,4.4*shore,x)),.08)
}
export const esVedra: Islet = {
  sun: .10, moon: [-.60,.145],
  front: { from: -.745, to: -.075, lift: .155 }, back: { from: 1.9, to: 5.2, lift: .155 },
  // The sun goes down behind the islets. The coast across from them catches it.
  evening: [{ from: [.90,.14,-.18], tint: [.95,.44,.22] }, { from: [-.30,.12,.92], tint: [1.10,.60,.34] }],
  lamps: [2.6,3.7], draw: drawVedra,
}
