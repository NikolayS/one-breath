import * as T from 'three'
import { smooth } from './engine.ts'
import { avalonStation } from './avalon.ts'
import { V, mesh, randGen } from './ocean.ts'

// Illustrative cross-section of Casino Point. The line moves 13 m farther
// offshore per 5 m of depth. Keep the ledges and fixtures in park space.
// https://cadivingnews.com/dive-spots/avalon-underwater-park-at-casino-point/
// https://www.catalinadiverssupply.com/post/there-s-a-new-cousteau-in-town
const { sin, cos, hypot, abs, max } = Math
const baseline = avalonStation(10).stairs
const across = (avalonStation(15).stairs - baseline) / 5
const station = (target: number) => avalonStation(target).stairs - baseline
// The last rocky patch interrupts the sand flat near the lower limit
// of the forest. Its exposed crown is also the deepest kelp holdfast.
function outerRidge(x:number,w:number) {
  const cut=hypot(.91*(x+6.72),.78*(w-29.53))
  return 1-smooth((cut-.52)/3.25)
}

export function casinoSand(target:number,x:number,z:number,depth:number) {
  const edge=x+.45*sin(z*1.24)+.2*cos(x*3)
  const channel=1-smooth((abs(edge)-1.36)/2.06)
  return max(channel,smooth((depth-16.7)/5.2))*(1-outerRidge(x,station(target)+z))
}

export function casinoDepth(target: number, x: number, z: number) {
  const w = station(target) + z
  const profile = 13.12 + w/across + .16*x
  // A sand runnel by the buoy separates the two banks of boulders.
  const bank = smooth((abs(x) - 2.1) / 3)
  const rock = bank * (1 - smooth((profile-17)/7))
  const ridge = smooth((-x-5.8)/2.9) * (1-smooth((abs(profile-13.8)-1.2)/3.6))
  const edge = .36*sin(.61*x+.49*w) + .21*cos(.44*x-.9*w) + .22*sin(1.7*x+.7*w)
  const eroded = .22*Math.tanh(3.6*sin(2.3*x+.49*w)) + .24*sin(w*1.48+.37*x)
  const ripples = .034*cos(3*x+.69*w)+.026*sin(4.57*w+1.7*x)
  const outcrop=outerRidge(x,w)*(3.05+.65*edge+.91*eroded)
  const raw = profile - ridge*(2.75 + .48*sin(x+2.74*w)) - rock*(.28 + edge + eroded) + ripples - outcrop
  return max(3.7 + .4*cos(.59*x+.83*w), raw)
}

export function casinoMarkers(target: number) {
  const offset=station(target)
  return {
    bronze: {x:-4.22,z:.88-offset},
    boat: {x:-4.92,z:18.65-offset},
  }
}

const survey = casinoMarkers(10)
// Use a rounded collision surface for both mesh resolutions. This includes
// the rock crowns, the sloping tablet and the gunwales. A moving lens can
// slide up a bank without following every tiny facet between boulders.
export function casinoSurveyDepth(x:number,z:number) {
  const profile=13.12+z/across+.16*x
  const bank=smooth((abs(x)-.66)/2.12)*(1-smooth((profile-16)/8))
  const cliff=smooth((-x-4.7)/2.98)*(1-smooth((abs(profile-13.8)-1.51)/3.82))
  const ridge=outerRidge(x,z)
  const reef=profile-1.81*bank-3.39*cliff-4.2*ridge-.12
  const plaque=hypot(x-survey.bronze.x,z-survey.bronze.z)
  const hull=hypot((x-survey.boat.x)*.83,(z-survey.boat.z)*.36)
  return max(3,Math.min(reef,profile-2.42+max(0,plaque-1.36)*1.38,
    profile-2.03+max(0,hull-1.7)*1.77))
}

// Leave a blue channel along the line and a gap above the wreck.
// This separate seed keeps the forest fixed as blade detail changes.
export function casinoClumps(target:number,low:boolean) {
  const random=randGen(39531)
  const {boat}=casinoMarkers(target)
  const locations:number[][]=[]
  for(let j=0;j<(low?16:27);j++){
    let x=-5.2-5.3*random(),z=(j*7.014)%19-9.5
    if(j%3===2){
      x=locations[j-1][0]+.16
      z=locations[j-1][1]-.18
    }
    // The sand flat at the outer edge supports fewer giant kelp.
    if(casinoDepth(target,x,z)>22.2)z-=8.3
    if(abs(z-boat.z)<4.7 && abs(x-boat.x)<2.1)x-=3.2
    if(target>=20 && j<5){
      x=-6.74+.68*cos(j*2.41)
      z=29.53-station(target)+.91*sin(j*2.41)
    }
    locations.push([x,z])
  }
  return locations
}

// Reuse the forest floor shader, including filtered shafts and the same
// attenuation as nearby kelp. UV.y identifies sand, rock and cast metal.
export function casinoMaterial(mat:T.ShaderMaterial,swimming=false) {
  if(swimming) mat.fragmentShader=mat.fragmentShader.replace(
    'max(length(P-cameraPosition),max(abs(P.x),abs(P.z)))','length(P-cameraPosition)')
  mat.fragmentShader=mat.fragmentShader
    .replace('edge>=15.4','edge>=18.6')
    .replace('1.6,15.4,edge','1.6,18.6,edge')
    .replace('7.5+noise(.53*P.xz)','10.2+noise(.53*P.xz)')
    .replace('col*=vUv.x*(.87+.6*sunPatch(P));',`
    if (vUv.y>=0. && vUv.y<=1.) {
      float wave=sin(P.x*30.+2.3*sin(P.z*1.35+P.x*.7)+5.*algal);
      float coarse=noise(P.xz*36.);
      vec3 grit=vec3(.37,.51,.395)*(.65+.27*coarse+.062*wave+.48*dapples+.24*albedo.g);
      float rim=smoothstep(.72,.95,n.y+.15*algal-.08);
      col=mix(col,grit,vUv.y*rim);
    } else if(vUv.y>1.){
      vec3 oxide=mix(vec3(.21,.34,.21),vec3(.58,.316,.153),algal);
      vec3 alloy=vUv.y<2.5 ? oxide : (vUv.y<3.5 ? vec3(.094,.24,.178) : vec3(.86,.73,.36));
      col=alloy*(.49+.81*albedo.g+.37*dapples)*(.74+.26*n.y+.21*n.x);
      if(vUv.y<2.5)col*=.63+.79*noise(P.xz*14.+P.y*12.);
    }
    col*=vUv.x*(.88+.61*sunPatch(P));
  `)
}

// Batch the old glass-bottom boat and the commemorative plaque with
// their encrustations. No text atlas, transparent layers or extra shader.
export function casinoMarkersMesh(world,mat:T.ShaderMaterial) {
  const {low,dive:{target}}=world
  const {bronze,boat}=casinoMarkers(target)
  const random=randGen(39178)
  const xyz:number[]=[], uv:number[]=[], indices:number[]=[]
  const cube=new T.BoxGeometry(1,1,1)
  const stone=new T.IcosahedronGeometry(1,low ? 0 : 1)
  const point=V()
  function part(geo:T.BufferGeometry,center:T.Vector3,right:T.Vector3,up:T.Vector3,front:T.Vector3,kind:number,light:number) {
    const p=geo.attributes.position, start=xyz.length/3
    for(let i=0;i<p.count;i++){
      point.copy(center).addScaledVector(right,p.getX(i)).addScaledVector(up,p.getY(i)).addScaledVector(front,p.getZ(i))
      xyz.push(point.x,point.y,point.z)
      uv.push(light,kind)
    }
    const ix=geo.index
    for(let i=0;i<(ix?.count ?? p.count);i++)indices.push(start+(ix ? ix.getX(i) : i))
  }

  if(abs(bronze.z)<15){
    const {x,z}=bronze
    const origin=V(x,-casinoDepth(target,x,z),z)
    // The memorial was replaced in bronze in 2020. A tilted bronze
    // tablet names Cousteau, with raised lettering and four fasteners.
    const front=V(.8,.54,-.47).normalize()
    const right=V(front.z,0,-front.x).normalize()
    const up=V().crossVectors(front,right)
    const center=origin.clone().add(V(0,.84,0))
    const block=new T.IcosahedronGeometry(1,low ? 2 : 4)
    const p=block.attributes.position
    for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i),w=p.getZ(i)
      const warp=1+.13*sin(3*u+2*v)*cos(6*w+2*u)+.056*sin(13*v+15*u)
      p.setXYZ(i,u*warp,v*warp,Math.min(.53,w*warp))
    }
    part(block,center,right.clone().multiplyScalar(1.33),up.clone().multiplyScalar(1.13),front.clone().multiplyScalar(1.16),-1,1)
    block.dispose()
    function tablet(u:number,v:number,depth:number,width:number,height:number,thick:number,bright=true) {
      const at=center.clone().addScaledVector(right,u).addScaledVector(up,v).addScaledVector(front,.62+depth)
      part(cube,at,right.clone().multiplyScalar(width),up.clone().multiplyScalar(height),
        front.clone().multiplyScalar(thick),bright ? 4 : 3,bright ? 1.56 : .83)
    }
    tablet(0,0,0,1.09,.72,.083,false)
    for(const s of [-1,1]){
      tablet(.521*s,0,.042,.021,.682,.012)
      tablet(0,.33*s,.042,1.055,.019,.012)
      for(const t of [-1,1]) tablet(.48*s,.29*t,.047,.036,.036,.02)
    }
    const letters:Record<string,string[]> = {
      C:['111','100','100','100','111'],O:['111','101','101','101','111'],
      U:['101','101','101','101','111'],S:['111','100','111','001','111'],
      T:['111','010','010','010','010'],E:['111','100','110','100','111'],
      A:['111','101','111','101','101'],1:['010','110','010','010','111'],
      9:['111','101','111','001','111'],7:['111','001','001','010','010'],
      '-':['000','000','111','000','000'],
    }
    letters['0']=letters.O
    function cast(text:string,top:number,pitch:number) {
      const mid=text.length*2-1
      Array.from(text).forEach((glyph,i)=>letters[glyph].forEach((row,j)=>{
        for(const run of row.matchAll(/1+/g)){
          const n=run[0].length
          tablet((4*i+run.index+(n-1)*.5-mid)*pitch,top-j*pitch,.045,n*pitch,pitch,.009)
        }
      }))
    }
    cast('COUSTEAU',.201,.026)
    cast('1910-1997',-.037,.017)
    tablet(0,-.214,.042,.46,.012,.009)
  }

  if(abs(boat.z)<18 || world.zone===4) {
    // Partial ribs and the paired rows of viewing wells on the sand.
    // Leave gaps where planks have broken away and stagger the gunwales.
    const frame=(u:number,v:number,h:number)=>{
      const x=boat.x+u+.18*v,z=boat.z+v-.18*u
      return V(x,-casinoDepth(target,x,z)+h,z)
    }
    function beam(a:T.Vector3,b:T.Vector3,w:number,h:number) {
      const forward=b.clone().sub(a)
      const right=V(forward.z,0,-forward.x).normalize()
      const up=V().crossVectors(forward,right).normalize()
      part(cube,a.clone().lerp(b,.5),right.multiplyScalar(w),up.multiplyScalar(h),forward,2,1.38+.47*random())
      if(random()<(low ? .23 : .67)){
        const r=.042+.077*random()
        part(stone,a.clone().lerp(b,random()),V(r*1.24,0,0),V(0,r,0),V(0,0,r),-1,1.22)
      }
    }
    for(let i=0;i<10;i++){
      const v=-3.3+i*.72
      const width=(k:number)=>1.41-.81*(Math.abs(k)/4)**3
      beam(frame(-.68,v,.1),frame(.68,v,.1),.115,.24)
      for(const side of [-1,1]){
        const rib=(k:number,h:number)=>frame(side*width(k),k,h)
        const tall=side<0 ? 1.42 : .79
        beam(frame(.58*side,v,.035),rib(v,tall*(.74+.31*random())),.12,.16)
        if(i===9)continue
        beam(frame(.59*side,v,.016),frame(.59*side,v+.72,.016),.15,.32)
        if(i===2 || i===6 && side>0)continue
        beam(rib(v,tall*.72),rib(v+.72,tall*.72),.09,.16)
        if(side<0 && i!==4)beam(rib(v,tall*.91),rib(v+.72,tall*.91),.08,.13)
      }
    }
  }
  stone.dispose()
  cube.dispose()
  if(!indices.length)return
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const fixtures=mesh(world.scene,geometry,mat)
  fixtures.name='Avalon Underwater Park'
  fixtures.userData.sceneryMargin=.02
}

// A wide orbit on the uphill side of the reef can otherwise put the lens
// inside the canopy. Keep a constant projected size as the camera comes in.
export function casinoRail(world,lift:(eye:T.Vector3,aim:T.Vector3)=>void) {
  return (eye:T.Vector3,aim:T.Vector3)=>{
    const d=eye.distanceTo(aim)
    if(d<2.35)return
    const intoBank=max(smooth((-eye.x-1.5)/1.7),smooth((-eye.z-4.35)/1.65))
    const compression=1-intoBank*(1-(2.35+.34*Math.tanh((d-2.35)/.34))/d)
    if(compression<1)eye.lerp(aim,1-compression)
    lift(eye,aim)
    const scale=eye.distanceTo(aim)/d
    if(Math.abs(1-scale)<.0000001)return
    const camera=world.camera
    camera.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov*.5))/scale))
    camera.updateProjectionMatrix()
  }
}
