import * as T from 'three'
import { randGen } from './ocean.ts'
const { PI, abs, sin, cos, min, max, sqrt, floor, ceil, exp } = Math

// The coat of one leopard shark, unrolled in metres and drawn once as signed
// distances. Rows run around the girth: the trunk and tail in one strip with
// the ridge of the back along its centre, the dorsal fins in another. Edges
// stay crisp at the lens and settle through the mip levels far away.
export const chart = { left: -1.045, width: 1.634, height: .66, ridge: .24, fin: .5, flank: .234 }
const LARGE = .024, SMALL = .008
const X = .64

// Order, spacing and proportions of the saddles follow two photographs of
// local animals. Bars take up about half the ridge. Position and
// half width are in model units. Depth down the flank and height up the fin
// are metres. Then the strength: faint marks also have soft edges. The bar
// over the gills runs on, forward and down to the slits, wearing to its last
// number on the way.
const saddles = [
  // broken bar behind the eye, nape, over the gills, ahead of the first dorsal
  [.697,.020,.046,0,.88], [.578,.037,.104,0,.94], [.432,.049,.112,0,1,.52], [.238,.048,.132,0,1],
  // two under the first dorsal, two between the fins
  [.046,.041,.138,.054,1], [-.122,.047,.128,.030,1], [-.298,.047,.112,0,1], [-.460,.042,.096,0,1],
  // two under the second dorsal, the tail stalk
  [-.628,.036,.081,.047,1], [-.781,.033,.065,.034,1], [-.914,.028,.049,0,.96],
  // upper lobe of the tail
  [-1.035,.027,.042,0,.94], [-1.142,.024,.034,0,.88], [-1.243,.021,.029,0,.82], [-1.345,.022,.024,0,.72], [-1.452,.018,.017,0,.6],
]
// Blotches sit in the gaps, large at mid flank behind the shoulder and
// smaller and lower towards the tail.
const blotches = [
  [.335,.163,.0262,1], [.142,.160,.0290,1], [-.036,.163,.0275,1], [-.210,.157,.0215,1],
  [-.379,.139,.0190,1], [-.545,.119,.0140,.95], [-.704,.095,.0110,.9], [-.850,.071,.0080,.85],
]

// Front and rear of each dorsal root in model units, and its height in metres.
const dorsals = [[.18,-.24,.150],[-.59,-.96,.098]]

export function drawCoat(individual: number, low: boolean): { data: Uint8Array; columns: number; rows: number } {
  const columns = low ? 448 : 768, rows = low ? 181 : 310
  const step = chart.width/columns, tall = chart.height/rows
  const count = columns*rows
  const rand = randGen(7919 + 613*individual)
  // Tileable cloud, for wavering outlines and uneven pigment.
  const N = 128, cloud = new Float32Array(N*N)
  for (const [cells, weight] of [[8,.5],[16,.3],[32,.2]]) {
    const knots = Float32Array.from({length:cells*cells}, rand), scale = cells/N
    // Along the rows of knots first, then from row to row.
    const lines = new Float32Array(cells*N)
    for (let i=0;i<N;i++) {
      const u=i*scale, x=u|0, h=u-x, e=h*h*(3-2*h), x1=(x+1)%cells
      for (let y=0;y<cells;y++) {
        const a=knots[y*cells+x]
        lines[y*N+i]=weight*(a+(knots[y*cells+x1]-a)*e)
      }
    }
    for (let j=0,k=0;j<N;j++) {
      const v=j*scale, y=v|0, f=v-y, g=f*f*(3-2*f), r0=y*N, r1=(y+1)%cells*N
      for (let i=0;i<N;i++,k++) {
        const a=lines[r0+i]
        cloud[k]+=a+(lines[r1+i]-a)*g
      }
    }
  }
  const wave = (x: number,y: number) => cloud[((y+4096|0)&127)*N+((x+4096|0)&127)]-.5

  const large = new Float32Array(count).fill(-1)
  const first = new Float32Array(count).fill(1), second = new Float32Array(count).fill(1)
  const shade = new Float32Array(count).fill(1)
  // Visit the texels of a box given in metres. Chart rows are v.
  function box(x0: number,x1: number,v0: number,v1: number, visit: (i: number,x: number,v: number)=>void) {
    const c0=max(0,floor((x0-chart.left)/step)), c1=min(columns-1,ceil((x1-chart.left)/step))
    const r0=max(0,floor(v0/tall)), r1=min(rows-1,ceil(v1/tall))
    for (let r=r0;r<=r1;r++) for (let c=c0;c<=c1;c++) visit(r*columns+c, chart.left+(c+.5)*step, (r+.5)*tall)
  }
  const stamp = (i: number,d: number,tone: number) => {
    if (d>large[i]) { large[i]=d; if (d>-.004) shade[i]=tone }
  }

  // Saddles are broad at the ridge, pinched on the shoulder and round at
  // the bottom. Both flanks share the ridge and differ further down.
  for (const [at,half,deep,climb,tone,worn] of saddles) {
    const centre=(at+.024*(rand()-.5))*X, w=half*X*(.79+.36*rand())
    const lean=.20*(rand()-.38), phase=40*rand()
    for (const side of [-1,1]) {
      const depth=deep*(.88+.17*rand()), sway=.018*(rand()-.5), pinch=.02+.24*rand()
      const skew=.45*(rand()-.5), bulb=.15*rand()
      const girth=Float32Array.from({length:64},(_,k) =>
        1-pinch*exp(-(((k/42-.46)/.25)**2))+bulb*exp(-(((k/42-.80)/.22)**2)))
      const field = (x: number, s: number) => {
        const q=max(0,s)/depth, mid=centre-lean*s*min(1,q*2)+sway*q*q
        const wide=w*girth[min(63,q*42|0)]
        const nx=x-mid, low=s-(depth-wide)+skew*nx*min(1,q)
        return wide-(low>0 ? sqrt(nx*nx+low*low) : abs(nx))
      }
      const pad=LARGE+.006, run=worn?.052:0, ahead=worn?.026+.012*rand():0
      box(centre-w-pad-.012, centre+w+pad+.012+ahead, side<0?chart.ridge-depth-pad-run:chart.ridge, side<0?chart.ridge:chart.ridge+depth+pad+run,
        (i,x,v) => {
          const s=abs(v-chart.ridge), k=min(1,s/.022)
          let d=field(x,s), t=tone
          if (worn) {
            const p=(x-centre-ahead)/.037, q=(s-depth-.020)/.032, lobe=.032*(1-sqrt(p*p+q*q))
            const h=min(1,max(0,.5+(d-lobe)/.044)), e=min(1,max(0,(s-depth+.022)/.050))
            d=lobe+(d-lobe)*h+.022*h*(1-h)
            t-=(tone-worn)*e*e*(3-2*e)
          }
          if (d<-LARGE-.006 || d>LARGE+.006) return stamp(i,d,t)
          const a=wave(x*760+phase,v*760), b=wave(x*2300,v*2300+phase)
          stamp(i, d+.011*a*(.55+.45*k)+.0030*b, t)
        })
      // Pigment thins as it climbs into the soft web of a dorsal fin.
      if (climb && side>0) box(centre-w-pad, centre+w+pad, chart.fin-.02, chart.fin+climb+pad, (i,x,v) => {
        const h=max(0,v-chart.fin), wide=w*(1-.32*h/climb), nx=x-centre+.17*h, top=h-climb+wide*.8
        const d=top>0 ? wide*.9-sqrt(nx*nx+top*top) : wide-abs(nx)
        stamp(i, d+.009*wave(x*760+phase,v*760+31)*min(1,h/.02), tone*(1-.30*min(1,h/climb)))
      })
    }
  }
  // Rounded triangles, hearts and broken rings between the saddles.
  for (const [at,down,radius,tone] of blotches) for (const side of [-1,1]) {
    const x0=(at+.034*(rand()-.5))*X, s0=down-.010+.012*(rand()-.5), r=radius*(.80+.32*rand())
    const tilt=.7*(rand()-.5), notch=rand()<.4?.13:.0, lobes=.10+.08*rand(), wide=.98+.25*rand(), ct=cos(tilt), st=sin(tilt)
    const pad=r*1.5+LARGE, phase=50*rand()
    const drop=(x: number,s: number,shift: number,size: number) => {
      const p=(x-x0-shift)/wide, q=s-s0, l=sqrt(p*p+q*q)+1e-6
      if (l>r+LARGE+.008) return -1
      const d=(q*ct-p*st)/l
      // Three soft corners, one of them towards the back.
      return size*(1+lobes*(d*(4*d*d-3))-notch*max(0,d)**5)-l
    }
    const twin=rand()<.34 ? (rand()<.5?-1:1)*r*1.12 : 0
    box(x0-pad-abs(twin), x0+pad+abs(twin), chart.ridge+side*s0-pad, chart.ridge+side*s0+pad, (i,x,v) => {
      const s=(v-chart.ridge)*side
      if (s<0) return
      let d=drop(x,s,0,twin?r*.82:r)
      if (twin) d=max(d,drop(x,s,twin,r*.50))
      stamp(i, d+.0075*wave(x*900+phase,v*900)+.0022*wave(x*2300,v*2300), tone)
    })
  }

  // Pack small spots into whatever room the saddles leave, largest first.
  // The least of them would be lost between the texels of the small chart.
  // Each keeps its distance from the others, which draws the pale net.
  type Spot = { x: number; v: number; r: number; tone: number; ax: number; turn: number }
  const spots: Spot[] = [], bin = .03, across = ceil(chart.width/bin)+1
  const bins: Spot[][] = Array.from({length:across*(ceil(chart.height/bin)+1)}, () => [])
  const none: Spot[] = []
  const slot = (x: number,v: number) => floor((x-chart.left)/bin)+across*floor(v/bin)
  const room = (x: number,v: number) => {
    const c=min(columns-1,max(0,floor((x-chart.left)/step))), r=min(rows-1,max(0,floor(v/tall)))
    return -large[r*columns+c]
  }
  function place(x: number,v: number,r: number,gap: number,tone: number) {
    if (room(x,v)<r+gap) return
    const k=slot(x,v)
    for (let j=-1;j<2;j++) for (let i=-1;i<2;i++) for (const o of bins[k+i+j*across]??none) {
      const dx=o.x-x, dv=o.v-v, reach=o.r+r+gap
      if (dx*dx+dv*dv<reach*reach) return
    }
    const s={x,v,r,tone,ax:1+.62*rand(),turn:PI*rand()}
    spots.push(s)
    bins[k]?.push(s)
  }
  for (const [tries,small,big,gap] of [[1800,.0062,.0088,.0040],[6000,.0040,.0062,.0034],[low?3000:8000,.0020,.0040,.0028]]) {
    for (let n=0;n<tries;n++) {
      const x=(-1.55+2.27*rand())*X, signed=2*rand()-1, u=x/X
      // Usable depth of the flank, from the tail lobe to the shoulder.
      const depth=u<-.98 ? .050 : .066+.150*min(1,(u+.98)/.86)
      const s=abs(signed)*depth, low=s/depth
      let r=small+(big-small)*rand()
      r*=1-.42*min(1,max(0,(-.45-u)/.6))
      // A few dark flecks at most below the blotches and on the cheek.
      if (low>.74 && rand()<.72+1.1*(low-.74)) continue
      if (u>.60 && s>.070) continue
      // Only small ones between the gill slits.
      if (u>.34 && u<.56 && s>.118 && (s>.152 || rand()<.80)) continue
      if (u<-1 && rand()<.45) continue
      if (u>.56) r*=.80
      // A dorsal root narrows aft. Let spots fill the gap behind the
      // thick shoulder of each fin without running under its trailing edge.
      if (s<r+.014 && dorsals.some(([front,rear]) =>
        u<front && u>rear && s<r+.006+.008*(u-rear)/(front-rear))) continue
      const fade=u>.64 ? max(.30,1-6*(u-.64)) : 1
      // Packed tight along the ridge, scattered further down.
      place(x, chart.ridge+(signed<0?-s:s), r*(low>.74?.62:1), gap*(.70+.75*min(1,s/.15)), fade*(.80+.20*rand()))
    }
  }
  // Finer spots climb the dorsals and dissolve towards their tips.
  for (const [front,rear,tall] of dorsals) for (let n=0;n<(tall>.12?2200:1100);n++) {
    const x=(rear+(front-rear)*rand())*X, h=rand()*tall, top=h/tall
    const r=(.0026+.0040*rand()*(1.15-.6*top))*(tall>.12?1:.82)
    if (h<1.2*r+.002 || rand()<1.35*top-.35) continue
    place(x, chart.fin+h, r, .0026, (1-.62*top*top)*(.78+.22*rand()))
  }
  // Swell each spot until it meets the net, flattening against its
  // neighbours and the saddle alongside.
  for (const {x,v,r,tone,ax,turn} of spots) {
    const reach=r*1.6+SMALL+.002, swell=r*1.17, narrow=1/sqrt(ax)
    const c=cos(turn), n=sin(turn), far=(swell+SMALL+.003)**2
    box(x-reach,x+reach,v-reach,v+reach,(i,px,pv) => {
      const wx=px-x+.0052*wave(px*2100,pv*2100+17), wv=pv-v+.0052*wave(px*2100+61,pv*2100)
      const p=(wx*c+wv*n)*ax, q=(wv*c-wx*n)*narrow, dd=p*p+q*q
      if (dd>far) return
      const d=sqrt(dd)-swell
      if (d<first[i]) {
        second[i]=first[i]
        first[i]=d
        if (large[i]<-.0012) shade[i]=tone
      } else if (d<second[i]) second[i]=d
    })
  }

  // Texels away from every mark keep the zeros they start with.
  const data = new Uint8Array(count*4), byte = new Uint8ClampedArray(data.buffer)
  // Whole periods of the cloud across the chart, so it can also tile the
  // paired fins, which have no strip of their own.
  const cx=N/columns, cy=N/rows
  const wide=Uint8Array.from({length:columns},(_,c) => c*cx*2&127), tight=Uint8Array.from({length:columns},(_,c) => c*cx*(low?6:7)+9&127)
  for (let r=0,i=0;r<rows;r++) {
    const slow=(r*cy&127)*N, fast=(r*cy*3&127)*N
    for (let c=0;c<columns;c++,i++) {
      const l=large[i], f=first[i], k=4*i
      if (l>-LARGE) byte[k]=127.5+127.5/LARGE*l
      if (f<SMALL) {
        const s=second[i], near=s<-l?s:-l, d=.5*(f-near)+.00135
        byte[k+1]=127.5-127.5/SMALL*(d>f?d:f)
      }
      byte[k+2]=255*shade[i]
      byte[k+3]=204*cloud[slow+wide[c]]+114.75*cloud[fast+tight[c]]-31.875
    }
  }
  return { data, columns, rows }
}

// Keep the drawing between dives. Every scene owns and releases its texture.
const drawn = new Map<string, ReturnType<typeof drawCoat>>()
export function coatMap(individual: number, low: boolean) {
  const key = individual+(low?'low':'high')
  let coat = drawn.get(key)
  if (!coat) drawn.set(key, coat = drawCoat(individual, low))
  const map = new T.DataTexture(coat.data, coat.columns, coat.rows)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.anisotropy = low ? 2 : 4
  map.needsUpdate = true
  return map
}
