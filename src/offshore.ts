import * as T from 'three'
import { mesh, randGen } from './ocean.ts'
import { shoal, shoalWall } from './vedra-reef.ts'

// Regional terrain studies, in metres relative to the game's buoy.
// Each spur has a centre, crest depth, half-spans and a cross-section.
// Keep the near field open and let the toe recede into the blue below.
type Form = 'crag' | 'wall' | 'bench' | 'spur' | 'column' | 'needle'
type Spur = [x:number, z:number, depth:number, width:number, reach:number, form:Form]
const ridges: Record<number,Spur[]> = {
  // Soufrière. Two steep crags joined by a submerged volcanic saddle.
  6: [[-14,11,12,7,9,'spur'],[-12,11,3.6,3,3.6,'crag'],[-15,6,7.2,3.5,2.4,'crag'],[-11,16,6,3.4,4.5,'crag']],
  // Panglao. A broad, undercut coral lip, with a detached spur.
  8: [[-14,16,5.1,12,7,'wall'],[-16,8,8.6,5.5,4,'wall'],[-11,10,11,3.2,3.6,'spur']],
  // Tulang Diot. A sloping limestone platform breaks into a steep wall.
  10: [[-16,-5,3.8,6,6,'spur'],[-17,1,7,5.5,5,'bench'],[-16,5,10.8,4,4,'wall']],
  // San Andrés. Offset reef terraces visible across a blue channel.
  13: [[-13,17,2.8,11,7,'bench'],[-13,12,7.9,8,6,'bench'],[-10,10,11.7,6,3,'bench']],
  // Cebu. Two stepped buttresses with a narrow gully between.
  14: [[-9,11,6.5,6,3,'wall'],[-16,5,8,3.8,3.9,'wall'],[-21,10,11,7,9,'spur']],
  // Coron. Exposed limestone flutes stand across the basin.
  21: [[-12,.1,8,3,4.6,'spur'],[-12,-2,1.8,1.7,1.6,'needle'],[-11,.4,3.4,1.5,1.1,'needle'],[-12,2,2,1.1,1.4,'needle']],
  // Tenerife. Columnar basalt joints inspired by La Rapadura.
  26: [[-16,14,9,9,5.7,'spur']],
}

// Molokini's back wall. A continuous outer face drops below the
// shelf. Hide the ends and lower edge beyond the water's visibility.
function craterWall(low: boolean) {
  const sides=low ? 38 : 78, rows=low ? 42 : 86
  const pos:number[]=[], indices:number[]=[], light:number[]=[]
  const random=randGen(43820)
  for(let j=0;j<=rows;j++){
    for(let i=0;i<=sides;i++){
      const u=2*i/sides-1, z=24*u+22*u**5
      const d=1.3+j/rows*82+.21*Math.sin(1.23*z)+.15*random()
      const lip=d-14.8+.71*Math.sin(.67*z)
      const joint=Math.sin(z*.95+.12*d)+.52*Math.sin(z*2.5-.19*d)
      const rift=.68*joint+.33*Math.cos(.89*z-.62*d)+.45*(random()-.5)
      const offset=1.28*Math.exp(-.36*lip*lip)-.96*Math.exp(-.20*(lip-3.7)**2)
      const x=-10.8-13*u**4-.044*d+rift+offset
      pos.push(x,-d,z)
      light.push(.87+.14*joint-.36*Math.exp(-.29*(lip-2.36)**2))
      if(j && i){
        const k=pos.length/3-1, b=k-sides-1
        indices.push(b-1,b,k-1, k-1,b,k)
      }
    }
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('lightAccess',new T.Float32BufferAttribute(light,1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

function craterLedges(scene, material, geometry:T.BufferGeometry, low:boolean) {
  const formation=new T.InstancedMesh(new T.IcosahedronGeometry(1,low?0:1),material,216)
  const random=randGen(24520), point=new T.Object3D()
  const surface=geometry.getAttribute('position')
  const sockets:number[]=[]
  for(let i=0;i<surface.count;i++){
    const y=surface.getY(i)
    if(y<=-2.6 && y>=-64 && Math.abs(surface.getZ(i))<=22) sockets.push(i)
  }
  for(let i=0;i<formation.count;i++){
    // A random XYZ position could leave blocks floating in blue water.
    // Place every centre on a vertex of the actual displacement field.
    const k=Math.floor(random()*sockets.length)
    point.position.fromBufferAttribute(surface,sockets[k])
    sockets[k]=sockets[sockets.length-1]
    sockets.pop()
    const r=.18+random()**2*1.15
    point.scale.set(r,r*(.27+.72*random()),r*(.86+.62*random()))
    point.rotation.set(.41*(random()-.5),.8*(random()-.5),.82*(random()-.5))
    point.updateMatrix()
    formation.setMatrixAt(i,point.matrix)
  }
  formation.name='Crater ledges'
  formation.userData.sceneryMargin=.02
  scene.add(formation)
}

export function offshoreRelief(id: number, low: boolean) {
  if (id===40) return craterWall(low)
  if (id===71) return shoalWall(low)
  if (!ridges[id]) return
  const pos:number[] = [], indices:number[] = [], light:number[] = []
  const {cos,sin,PI} = Math
  const random = randGen(7519 + id*79)
  const detail = randGen(1931 + id*37)
  // Use the actual surface vertices as sockets. Shorter stone lips
  // overhang tropical shelves. Crags fracture into taller facets.
  const shapeRandom = randGen(7919 + id*7)
  function outcrop(index:number, reef:boolean) {
    const x=pos[3*index], y=pos[3*index+1], z=pos[3*index+2]
    if (y> -2 || y< -19 || Math.hypot(x,z)>19 || (x< -17 && z>5)) return
    // Fewer large projections. Align the smaller lips with the same
    // bedding plane, leaving gaps and broad, uninterrupted faces.
    const size=detail(), aspect=detail(), dip=detail(), turn=detail()
    const karst=id===21
    const r=.082+.77*size**2.3
    if (r < .119) return
    const rise=karst?.84+aspect*.91:reef?.14+aspect*.24:.29+aspect*.57
    const height=Math.min(r*rise,-y-1.13)
    const angle=karst?.37+.38*turn:turn*PI
    const slope=(dip-.5)*.22+.14*sin(x*.8+z*.34)
    const thickness=karst?.34+shapeRandom()*.53:.51+.38*shapeRandom()
    const ring=(!low && size>.61)?8:5
    const begin=pos.length/3
    const twist=.18*shapeRandom(), lean=.51*(shapeRandom()-.5)
    for(let i=0;i<ring;i++){
      const a=2*PI*i/ring
      const edge=.76+.32*shapeRandom()
      for(const sign of [1,-1]){
        const b=a+sign*twist
        const u=cos(b)*edge+sign*lean, v=sin(b)*edge*thickness
        const dx=r*(cos(angle)*u-sin(angle)*v)
        const dz=r*(sin(angle)*u+cos(angle)*v)
        const lift=height*sign*(.37+.4*shapeRandom())
        pos.push(x+dx,y+lift+dx*slope,z+dz)
        light.push((sign>0?1:.57)*(.94+.20*cos(b+angle)))
      }
    }
    // Low, off-centre caps soften the top and tuck the underside into
    // the wall. Reusing ring normals keeps small fractures inexpensive.
    const top=begin+ring*2
    pos.push(x+r*lean,y+height,z,x-r*lean,y-height,z)
    light.push(1.14,.32)
    for(let i=0;i<ring;i++) {
      const a=begin+2*i,b=begin+2*((i+1)%ring)
      indices.push(top,b,a, a,b,a+1, a+1,b,b+1, top+1,a+1,b+1)
    }
    light[index]*=.68
  }
  function spur([x,z,depth,width,reach,shape]:Spur) {
    const column = shape==='column', reef = shape==='wall' || shape==='bench'
    const sides = column ? 6 : low ? 19 : 37
    const steps = column ? 4 : low ? 13 : 25
    const phase = random()*6, dip = random()*.2-.1
    const start = pos.length/3
    for (let row=0;row<=steps;row++) {
      // Concentrate vertices on the rim. The wide, deep skirt slopes
      // away from the athlete until both its edges are lost in the haze.
      const u = row/steps, drop = column ? [0,.06,.42,9,38][row] : u*u*33
      const flare = shape==='crag' || shape==='needle' ? .23+.87*Math.sqrt(u)
        : shape==='spur' ? .18+1.04*Math.min(1,u*2.9)
        : shape==='bench' ? .6+.36*Math.min(1,u*4)+.074*sin(1.84*drop)
        : column ? .91+.12*u : .65+.33*Math.min(1,u*12)+.11*cos(drop*1.9)
      for (let i=0;i<sides;i++) {
        const a = 2*PI*i/sides + (column ? .12 : phase)
        const fissure = sin(5*a+.03*drop+phase)+.63*cos(8*a-phase+.12*drop)
        const relief = .07*sin(3*a+phase)+.065*fissure+.091*(detail()-.5)
        const notch = reef ? .08*sin(drop*3+2*a) : .04*cos(6*a+u*19)
        const radius = row===0 ? .008 : flare*(1+(column ? .021*fissure : relief+notch))
        const skirt = column ? (row===steps ? 1 : 0) : Math.max(0,(u-.54)/.46)**2
        const shelf = reef ? .41*sin(a*3+phase)+.16*cos(a*7) : .39*sin(a*4+phase)
        const corner = column ? .049*sin(a+phase) : shelf+dip*width*cos(a)+.49*(detail()-.5)
        const dx = radius*width*cos(a), dz = radius*reach*sin(a)
        pos.push(x+dx-47*skirt, -depth-drop+radius*corner, z+dz+.058*drop)
        light.push(column ? .84+.31*sin(phase) : .86+.18*fissure+.26*notch)
        if (row) {
          const k = start+row*sides+i, j = start+row*sides+(i+1)%sides
          indices.push(k-sides,j-sides,k, k,j-sides,j)
        }
      }
    }
    const cap=pos.length/3
    pos.push(x,-depth,z)
    light.push(1.)
    for(let i=0;i<sides;i++)indices.push(cap,start+(i+1)%sides,start+i)
    if (!column) for(let i=0;i<(low?39:124);i++) {
      const j=start+sides+Math.floor(detail()*.49*steps*sides)
      outcrop(j,reef)
    }
  }
  for (const item of ridges[id]) spur(item)
  if (id===26) for (let k=0;k<13;k++) {
    const height=5.6+.35*k+1.32*sin(.85*k)+.9*random()
    const x=-6.9-.82*k, z=10.4-.62*k
    for (let row=0;row<4;row++) {
      spur([x-.61*row,z+.68*row,height-.64*row+.95*random(),.69,.69,'column'])
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('lightAccess',new T.Float32BufferAttribute(light,1))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function offshore(world) {
  const {dive:{site},low,scene,sea}=world
  const geometry=offshoreRelief(site.id,low)
  if (!geometry) return
  const material=sea.reefMaterial()
  const bed = site.id===21 ? 'KARST' : site.id===71 ? 'CHALK' : [6,26,40].includes(site.id) ? 'LAVA' : 'REEF'
  material.defines={ ...material.defines, ['BED_'+bed]:1, SUBMERGED_REEF:1, CLIFF_LIGHT:1, ...(site.id===71 && { BED_PALE: 1 }) }
  const terrain=mesh(scene,geometry,material)
  terrain.name='Offshore relief'
  if (site.id===40) craterLedges(scene,material,geometry,low)
  if (site.id===71) shoal(world,terrain)
  // Keep wide, manually orbited tracking shots inside the wall. Preserve
  // the athlete's framing by widening the lens as the camera comes in.
  world.clearReef=(camera:T.Vector3,target:T.Vector3)=>{
    const distance=camera.distanceTo(target)
    if(distance<=5.6)return
    const towards=Math.max(T.MathUtils.smoothstep(-camera.x,0,4),T.MathUtils.smoothstep(camera.z,0,6))
    if(!towards)return
    const scale=T.MathUtils.lerp(1,(5.6+.45*Math.tanh((distance-5.6)/.45))/distance,towards)
    camera.lerp(target,1-scale)
    const lens=world.camera
    lens.fov=T.MathUtils.radToDeg(2*Math.atan(Math.tan(T.MathUtils.degToRad(lens.fov)/2)/scale))
    lens.updateProjectionMatrix()
  }
}
