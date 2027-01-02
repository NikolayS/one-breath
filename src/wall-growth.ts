import { Float32BufferAttribute } from 'three'
import { randGen } from './ocean.ts'

// A crest and an undercut can occupy the same bearing. Take the closest
// actual rock vertex in each height/azimuth cell, then keep the colonies
// apart in 3D. Everything shares the wall's draw and light attenuation.
export function wallGrowth(id: number, low: boolean, pos: number[], light: number[], indices: number[]) {
  const rng=randGen(1617*id)
  const { cos, sin, hypot, atan2, floor }=Math
  const cells=new Map<number,{x:number,y:number,z:number,d:number}>()
  for (let i=0;i<pos.length;i+=3) {
    const x=pos[i],y=pos[i+1],z=pos[i+2],d=hypot(x,z)
    if (y> -3.8 || y< -23 || d<9.45 || d>18) continue
    const slot=floor(atan2(z,x)*11)+100*floor(y)
    const last=cells.get(slot)
    if (!last || d<last.d) cells.set(slot,{x,y,z,d})
  }
  const points=Array.from(cells.values())
  const used: typeof points=[]
  const uv=Array(pos.length/3*2).fill(0)
  const limit=low ? 5100 : 16900
  // Irregular fans on the Philippines walls, clusters of open tubes
  // below the terraces at San Andrés. Sites can have both.
  const count=low ? 18 : 39
  for (let i=0;i<count*5 && used.length<count && points.length;i++) {
    const slot=floor(rng()*points.length),root=points[slot]
    points[slot]=points[points.length-1]
    points.pop()
    const {x,y,z,d}=root
    if (used.some(p=>hypot(p.x-x,p.y-y,p.z-z)<1.31)) continue
    const fan=rng()<(id===13?.16:id===14?.49:.75)
    const sides=low ? 5 : 7, tubes=1+floor(rng()**1.55*(low ? 4 : 6)), splits=low ? 4 : 5
    if (indices.length/3+(fan ? 2*(2**(splits+1)-1)+2**splits : tubes*sides*7)>limit) continue
    used.push(root)
    const tint=rng(),size=(fan ? .64 : .38)+.67*rng()
    const yaw=atan2(-z,-x)+1.31*(rng()-.5),nx=cos(yaw),nz=sin(yaw)
    function point(u:number,h:number,w:number,shade:number) {
      const at=pos.length/3
      pos.push(x+w*nx-u*nz,y+h,z+nz*w+u*nx)
      light.push(shade)
      uv.push(fan?1:2,tint)
      return at
    }
    if (fan) {
      // Each fork grows from the previous tip. Bend the whole blade
      // out of its starting plane, and turn the outer fingers upward.
      function limb(u:number,h:number,w:number,a:number,r:number,span:number,n:number) {
        const k=point(u-r*cos(a),h+r*sin(a),w,.58)
        point(u+r*cos(a),h-r*sin(a),w,.74)
        u+=span*sin(a)
        h+=span*cos(a)
        w+=span*(n===splits ? 1.31 : .41+.58*(rng()-.5))
        point(u-r*.63*cos(a),h+r*.63*sin(a),w,.97)
        point(u+r*.63*cos(a),h-r*.63*sin(a),w,1.)
        indices.push(k,k+1,k+2,k+2,k+1,k+3)
        if (n===0) {
          // Short lace at the outer margin, tapering to a point.
          const tip=point(u+.82*span*sin(a-.42),h+.82*span*cos(a-.42),w+.02,1.14)
          indices.push(k,k+3,tip)
        } else for (const s of [-1,1]) {
          const branch=n===splits?.66+.23*rng():.16+.44*rng()
          limb(u,h,w,.86*a+s*branch,r*.74,span*(.72+.19*rng()),n-1)
        }
      }
      limb(0,0,0,.62*(rng()-.5),.048*size,.285*size,splits)
    } else {
      for(let i=0;i<tubes;i++) {
        const spread=(i+.7*rng()+.15)/tubes-.5
        const length=size*(.35+.78*rng()),radius=(.045+.085*rng())*Math.min(1.,.52+length)
        const lean=length*(.22+.57*rng()), bend=length*spread*(.46+.58*rng())
        const first=pos.length/3
        for (let row=0;row<4;row++) for(let j=0;j<sides;j++) {
          const a=j*2*Math.PI/sides
          const r=radius*[.86,1.14,1,.72][row]*(.91+.18*rng())
          const f=[0,.56,1,.961][row], arc=[0,.74,1,.975][row]
          point(bend*arc+r*cos(a),length*f-r*(sin(a)*lean+cos(a)*bend)*.66,lean*arc+r*sin(a),[.28,.86,1.14,.42][row])
        }
        const hollow=point(bend*.8,length*.79,lean*.8,.036)
        for(let j=0;j<sides;j++) {
          for(let k=0;k<3;k++){
            const a=first+k*sides+j,b=first+k*sides+(j+1)%sides
            indices.push(a,a+sides,b,b,a+sides,b+sides)
          }
          indices.push(hollow,first+3*sides+j,first+3*sides+(j+1)%sides)
        }
      }
    }
  }
  return new Float32BufferAttribute(uv,2)
}
