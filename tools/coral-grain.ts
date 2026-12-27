// Offline tile for the small tufts of the Red Sea. Run from the repo root
// with bun tools/coral-grain.ts and cwebp installed. No input photographs.
import { spawnSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'

const { PI, sin, cos, sqrt, min, max, floor, ceil } = Math
const tile = 512, samples = 2, side = tile*samples, cells = side*side
const height = new Float32Array(cells), tint = new Float32Array(cells), tips = new Float32Array(cells)
const offset = (i: number, j: number) => (j & (side-1))*side+(i & (side-1))
let state = 13653
function sample() {
  state = (Math.imul(state,1664525)+1013904223) >>> 0
  return state/4294967296
}

function bud(x: number,y: number,z: number,radius: number,tone: number,tip: number) {
  const left=floor(x-radius), right=ceil(x+radius), bottom=ceil(y+radius)
  for (let j=floor(y-radius);j<=bottom;j++) for(let i=left;i<=right;i++) {
    const round=radius*radius-(i-x)**2-(j-y)**2
    if(round<=0) continue
    const top=z+sqrt(round), at=offset(i,j)
    if(top<height[at]) continue
    height[at]=top
    tint[at]=tone
    tips[at]=tip
  }
}

// First a film of encrusting coral, then overlapping fans with round tips.
// All taps wrap around the tile, including those used for shading.
for(let k=0;k<2100;k++){
  const radius=5+sample()**2*24
  bud(side*sample(),side*sample(),4+.11*radius,radius,.27+.29*sample(),.02)
}
for(let clump=0;clump<208;clump++) {
  const x=sample()*side, y=sample()*side, r=17+54*sample()**1.6
  const hue=.14+.76*sample(), high=.7*r+9, a0=sample()*2*PI
  bud(x,y,4,.70*r,hue,.14)
  const width=4.1+4.4*sample(), count=ceil(1.36*r*r/(width*width))
  for(let n=0;n<count;n++) {
    const spread=sqrt((n+sample())/count), a=a0+n*2.399963+.27*sample()
    const reach=r*spread, rise=high*(.95-.42*spread**2)+sample()*width*1.8
    const dx=reach*cos(a), dy=reach*sin(a), size=width*(.5+.56*sample())
    const lift=rise*.72, len=.28*reach
    const steps=ceil(max(len,lift)/size*1.5)
    for(let j=0;j<=steps;j++){
      const f=j/steps
      bud(x+dx*(.68+.32*f),y+dy*(.68+.32*f),rise-lift*(1-f),size*(1.22-.55*f),hue,.18+.78*f**4)
    }
    for(let k=0;k<3;k++){
      const turn=a+2.1*k+.4*sample(), l=size*(.78+.72*sample())
      bud(x+dx+.84*l*cos(turn),y+dy+.84*l*sin(turn),rise-.66*size-l*.6,.54*size,hue,.65)
    }
  }
}

const raw=Buffer.alloc(tile*tile*3)
const channel=(f: number)=>Math.round(255*min(1,max(0,f)))
for(let y=0;y<tile;y++)for(let x=0;x<tile;x++) {
  let red=0, green=0, blue=0
  for(let i=x*samples;i<(x+1)*samples;i++)for(let j=y*samples;j<(y+1)*samples;j++) {
    const k=offset(i,j), z=height[k]
    const dx=(height[offset(i+1,j)]-height[offset(i-1,j)])*.5
    const dy=(height[offset(i,j+1)]-height[offset(i,j-1)])*.5
    const light=max(0,(.46*dx+.55*dy+.71)/sqrt(1+dx*dx+dy*dy))
    let cover=0
    for(let d=0;d<8;d++) {
      const a=PI*.25*d
      let slope=0
      for(let step=2;step<48;step*=2){
        const q=offset(i+Math.round(cos(a)*step),j+Math.round(sin(a)*step))
        slope=max(slope,(height[q]-z)/step)
      }
      cover+=slope/sqrt(1+slope*slope)
    }
    const open=1-cover*.125, value=(.24+.34*light+.42*tips[k])*(.27+.73*open)
    red+=value*(.82+.25*tint[k])
    green+=value*(.87+.10*tips[k])
    blue+=value*(.58+.26*tips[k]+.14*(1-tint[k]))
  }
  const p=3*(y*tile+x)
  raw[p]=channel(red/(samples*samples))
  raw[p+1]=channel(green/(samples*samples))
  raw[p+2]=channel(blue/(samples*samples))
}
const ppm=Buffer.concat([Buffer.from(`P6\n${tile} ${tile}\n255\n`),raw])
const packed=spawnSync('cwebp',['-q','63','-m','6','-quiet','-o','-','--','-'],{input:ppm})
if(packed.status !== 0) throw packed.error ?? Error(packed.stderr.toString())
writeFileSync('docs/assets/coral-grain.webp',packed.stdout)
