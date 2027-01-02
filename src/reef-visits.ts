import * as T from 'three'
import { randGen, V } from './ocean.ts'

const { cos, sin, PI } = Math
const tau = 2 * PI

// Stone is attached to the far shoulder of the reef. Keep the projecting
// lips out of the path of the line, its track camera and the safeties.
function spur(w, id: number) {
  const granite = id === 29, ledge = id === 46
  const rng = randGen(37*id)
  const stone = w.sea.reefMaterial()
  stone.defines[granite ? 'BED_CHALK' : 'BED_REEF'] = 1
  const rock = new T.SphereGeometry(1, w.low ? 14 : 24, w.low ? 9 : 16)
  const p = rock.attributes.position
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
    const round = (x: number) => Math.sign(x)*Math.abs(x)**(granite ? .74 : .88)
    const seam = sin(6*y+2*z+2.8*x) + .55*cos(13*x+3*y-4*z) + .32*sin(9*z-15*y)
    const r = 1 + (granite ? .036 : .084)*seam
    p.setXYZ(i,round(x)*r,round(y)*r,round(z)*r)
  }
  rock.computeVertexNormals()
  const transforms: T.Matrix4[] = []
  const ob = new T.Object3D()
  function place(x:number,y:number,z:number,a:number,b:number,c:number,tilt=0) {
    ob.position.set(x,y,z)
    ob.rotation.set(tilt,.34*rng()-.19,.19*rng()-.09)
    ob.scale.set(a,b,c)
    ob.updateMatrix()
    transforms.push(ob.matrix.clone())
  }
  if (granite) {
    // Jointed granite. Keep recognisable, asymmetric blocks between
    // individual seams, rather than scattering isolated round pebbles.
    place(-10,-24,3.8,3.8,13,4.7)
    place(-9.4,-13.8,3.7,3,4.7,3.3,.23)
    place(-8.4,-9.7,4.7,2.1,3,2.21,.28)
    place(-8.8,-7.3,4.34,1.91,1.86,2.27,.32)
    place(-10.3,-9.7,1.8,2.29,2.1,1.37,.41)
    place(-9,-13.5,1.38,1.85,2.6,1.1,.23)
    place(-9.36,-16.6,.12,2.1,1.07,1.3,.24)
  } else if (ledge) {
    // Leading edge of the shelf. Leave open water over the lip for
    // barracuda riding the flow, and a recess directly beneath it.
    place(-10.2,-40.4,5.2,4,19.7,4)
    place(-9.1,-21.7,4,3.2,2.68,4.3)
    place(-8.89,-18.93,3.7,3,.81,4.74)
  } else {
    place(-9.6,-19.5,4,3.29,7.42,4.1)
    place(-8.41,-13.68,2.11,2.36,2.61,2.53)
    place(-8.02,-11.54,1.62,1.94,.91,1.76)
  }
  const n = w.low ? 32 : 92
  if (!granite) for (let i=0; i<n; i++) {
    const u = tau*rng(), a = Math.sqrt(rng()), r = .08+.47*rng()**2
    const x = (ledge ? -8.89 : -8.02) + a*cos(u)*(ledge ? 2.7 : 1.64)
    const z = (ledge ? 3.7 : 1.62) + a*sin(u)*(ledge ? 4.52 : 1.51)
    place(x,(ledge ? -18.05 : -10.67) - .52*a*a,z,1.14*r,r+.16,r)
  }
  const rocks = new T.InstancedMesh(rock,stone,transforms.length)
  transforms.forEach((m,i)=>rocks.setMatrixAt(i,m))
  rocks.name = granite ? 'Granite pinnacle' : ledge ? 'Blue Corner shelf' : 'Cleaning station'
  rocks.userData.sceneryMargin=.03
  w.scene.add(rocks)
}

// El Pit. Bleached, broken branches reach up through the attenuating
// volume. Each fork starts on the trunk so it also works looking down.
function timber(w) {
  const rng = randGen(829)
  const pos:number[]=[], uv:number[]=[], index:number[]=[]
  const sides=w.low ? 6 : 9
  // A continuous tapered tube around a bent centreline. Forks share a
  // control point with the parent, even on the coarse geometry.
  function limb(points:T.Vector3[], radius:number) {
    const spline = new T.CatmullRomCurve3(points)
    const n=(points.length-1)*(w.low ? 2 : 4)
    const {normals,binormals}=spline.computeFrenetFrames(n,false)
    const vertex=V()
    for (let i=0; i<=n; i++) {
      const u=i/n, p=spline.getPointAt(u), r=radius*(1-.76*u)
      const start=pos.length/3
      for (let j=0;j<sides;j++) {
        const angle=tau*j/sides+.11*sin(3*u)
        const bark=r*(1+.097*cos(3*angle+2*u)+.087*sin(7*angle-9*u))
        vertex.copy(p).addScaledVector(normals[i],bark*cos(angle)).addScaledVector(binormals[i],bark*sin(angle))
        pos.push(vertex.x,vertex.y,vertex.z)
        uv.push(j/sides,u)
        const a=start+j, b=start+(j+1)%sides
        if (i) index.push(a-sides,b-sides,a,b-sides,b,a)
      }
    }
    for(let j=1,k=pos.length/3-sides; j<sides-1; j++) index.push(k,k+j,k+j+1)
  }
  function branch(root:T.Vector3, axis:T.Vector3, r:number, forks:number) {
    const dir = axis.clone().normalize()
    const n = forks === 0 ? 2 : 5
    const points = [root]
    let a = root
    const step = axis.length()/n
    const width = r
    for (let i=0; i<n; i++) {
      dir.add(V(rng()-.5,.24*rng(),rng()-.5).multiplyScalar(.51)).normalize()
      const b = a.clone().addScaledVector(dir,step)
      points.push(b)
      if (forks && i>0 && (i===2 || rng()>.32)) {
        const angle = rng()*tau
        const fork = V(cos(angle),.16+.66*rng(),sin(angle)).addScaledVector(dir,.38)
        branch(b,fork.multiplyScalar(step*(.51+.87*rng())),r*.51,forks-1)
      }
      r *= .81
      a = b
    }
    limb(points,width)
  }
  branch(V(-5.9,-34,2.3),V(1.3,10.6,-1.13),.25,3)
  branch(V(-6.1,-34,1.9),V(-.43,9,-1.92),.201,2)
  branch(V(-6,-33.6,1.81),V(-2.91,7.7,1.2),.22,2)
  const wood = w.sea.mat(0x997f5c,.19,.22).clone()
  Object.assign(wood.uniforms,w.sea.u)
  wood.fragmentShader = wood.fragmentShader.replace('vec3 paint=base;',`
    float bark=noise(vec2(39.*vUv.x,6.*vUv.y));
    vec2 across=P.xz+vec2(4.81,-.11);
    float sun=exp(-.81*dot(across,across))*(1.-dusk);
    vec3 paint=base*(.49+.72*bark+.43*noise(P.xz*2.1+P.y))*(1.+2.1*sun);`)
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  const tree = new T.Mesh(g,wood)
  tree.name='El Pit branches'
  tree.userData.sceneryMargin=.02
  w.scene.add(tree)
}

export function localReef(w) {
  const id = w.dive.site.id
  if (id === 29 || id === 43 || id === 46) spur(w,id)
  if (id === 35) timber(w)
  if (id === 28) volcanicShelf(w)
}

// Keep local changes to shader source and bind live water uniforms after
// cloning. The small motions use the saved visit phase, not the frame index.
function finish(w, colour:number, pattern:string, sway = '') {
  const m = w.sea.mat(colour,.23,.13).clone()
  Object.assign(m.uniforms,w.sea.u)
  m.fragmentShader=m.fragmentShader.replace('vec3 paint=base;',pattern)
  if (sway) m.vertexShader = 'uniform vec4 visit;\n' + m.vertexShader.replace(
    'p=instanceMatrix*p;', 'p=instanceMatrix*p;\n'+sway)
  return m
}

function volcanicShelf(w) {
  // Amed. A pocket of dark, rippled sand on the slope. Eels rise from the
  // same height field as the grains, including on the cheaper mesh.
  const rng = randGen(3616)
  const surface = (x:number,z:number) => -13.72+.32*z+.17*sin(.85*x+1.3*z)+.063*sin(4*z+.63*x)
  const n = w.low ? 34 : 64
  const slope = new T.PlaneGeometry(12,12,n,n)
  slope.rotateX(-PI/2)
  const pos = slope.attributes.position
  for (let i=0;i<pos.count;i++) {
    const x = pos.getX(i)-8.5, z = pos.getZ(i)+3
    const edge = Math.hypot((x+8.5)/5.6,(z-3)/5.1)
    const drop = Math.max(0,edge-.56+.038*sin(x+2*z))
    const depth = surface(x,z)-drop*drop*43
    const relief = drop*(1.11*sin(3.4*x+z)+.5*cos(4.7*z+depth))
    // Lower parts of the scarp must still clear the orbit camera.
    pos.setXYZ(i,Math.min(-6.1,x+relief-4.3*drop),depth,z-1.36*drop+.31*relief)
  }
  slope.computeVertexNormals()
  const sand=finish(w,0x504943,`
    float curl=noise(P.xz*.83);
    float trough=.5+.5*cos(27.*P.z+2.3*P.x+curl*8.);
    float grit=noise(86.*P.xz);
    vec3 paint=base*(.59+.22*trough+.62*grit+.34*curl);
    paint*=.66+.65*smoothstep(.6,.95,n.y);
    float wall=noise(2.61*P.xy+P.z)+.7*noise(6.7*P.yz+P.x);
    paint=mix(paint,vec3(.16,.14,.11)*wall*wall,.9*(1.-smoothstep(.45,.73,n.y)));`)
  // The additive caustic for shiny gear would turn this sand white.
  // Diffuse volcanic grains instead reflect a fraction of the light.
  sand.fragmentShader=sand.fragmentShader.replace('vec3 result=fogMix(c,P);',`
    vec3 grainLight=shade*paint*(ambient+nl*.72+.36*ripple)*lightColor;
    c=grainLight*(1.-fade*.46)*(1.-dusk*.71)+paint*.14;
    vec3 result=fogMix(c,P);`)
  const shade=new Float32Array(pos.count).fill(1)
  slope.setAttribute('shelter',new T.BufferAttribute(shade,1))
  sand.vertexShader='attribute float shelter; varying float shade;\n'+
    sand.vertexShader.replace('vUv=uv;','vUv=uv;shade=shelter;')
  sand.fragmentShader='varying float shade;\n'+sand.fragmentShader
  const bank = new T.Mesh(slope,sand)
  bank.name='Amed sand'
  bank.userData.sceneryMargin=.03
  w.scene.add(bank)

  const eel = finish(w,0xd0b979,`
    vec2 spots=vUv*vec2(8.,62.);
    float fleck=smoothstep(.04,.34,noise(spots));
    float side=abs(cos(6.283*vUv.x));
    vec3 marks=abs(vUv.y-vec3(.14,.49,.855));
    float patchDist=min(marks.x,min(marks.y,marks.z));
    float blotch=1.-smoothstep(.021,.033,length(vec2(.039*side,patchDist)));
    float iris=length(vec2(.038*side,vUv.y-.96));
    vec3 paint=base*(.13+.84*fleck)*(1.-.94*blotch)*(.38+.81*vUv.y);
    paint=mix(paint,vec3(.92,.55,.16),1.-smoothstep(.01,.014,iris));
    paint*=.05+.95*smoothstep(.006,.009,iris);`,`
    vec3 foot=instanceMatrix[3].xyz;
    float u=uv.y;
    float rhythm=1.6*(visit.x+visit.y)+2.4*foot.x+foot.z;
    float wave=sin(rhythm);
    float nearDiver=1.-smoothstep(3.1,8.62,length(diver-foot));
    float stretch=1.-nearDiver*.97;
    float rise=instanceMatrix[1].y*stretch;
    p.y=foot.y+rise*(u-.085*u*u);
    p.z+=rise*(.13*u+.31*pow(u,3.2)+.14*wave*u*u);
    p.x+=rise*u*(.14*wave+.079*sin(4.2*u+rhythm));
    n.y-=n.z*(.13+.99*pow(u,2.2)+.28*wave*u);`)
  eel.vertexShader='uniform vec3 diver;\n'+eel.vertexShader
  eel.uniforms.diver={value:V(0,2,0)}
  const profile = [0,.09,.18,.27,.36,.45,.54,.63,.72,.81,.88,.92,.95,.97,.985,1]
  const body=new T.LatheGeometry(profile.map(u=>new T.Vector2(
    u===1 ? 0 : u>.98 ? .008 : u>.92 ? .014 : .0145-.003*u,u)),w.low?6:10)
  // LatheGeometry spaces UVs by ring index. Use height so the eyes
  // remain on the head and the spots keep their scale near the snout.
  const tex=body.attributes.uv
  for (let i=0; i<tex.count; i++) tex.setY(i,body.attributes.position.getY(i))
  const animals = new T.InstancedMesh(body,eel,w.low ? 41 : 94)
  animals.name='Garden eels'
  animals.userData.sceneryMargin=.46
  const m = new T.Matrix4()
  for (let i=0;i<animals.count;i++) {
    const angle=tau*rng(), r=Math.sqrt(rng())
    const x=-8.12+2.07*r*cos(angle), z=2.68+1.56*r*sin(angle)
    m.makeScale(1,.25+.35*rng(),1).setPosition(x,surface(x,z)-.035,z)
    animals.setMatrixAt(i,m)
    // Bake the soft contact shadow around each burrow into the bank.
    // Only the adjacent grid cells can receive it.
    const col=Math.round((x+14.5)*n/12), row=Math.round((z+3)*n/12)
    for (let dz=-2; dz<=2; dz++) for (let dx=-2; dx<=2; dx++) {
      const j=(row+dz)*(n+1)+col+dx
      const r2=(x-pos.getX(j))**2+(z-pos.getZ(j))**2
      shade[j]=Math.min(shade[j],1-.77*Math.exp(-r2/.027))
    }
  }
  w.scene.add(animals)
  w.ledgeLife=(_t:number, diver:T.Vector3) => eel.uniforms.diver.value.copy(diver)
}

// The 40 m offshore training line and the shallow photo swim at Lighthouse
// are separate locations. The seagrass belongs in the sunlit gully.
export function meadow(w, floor:(x:number,z:number)=>number) {
  const rng = randGen(4087)
  const leaf = new T.PlaneGeometry(1,1,1,4)
  leaf.translate(0,.5,0)
  const mat = finish(w,0x799534,`
    vec3 paint=base*(.21+.88*vUv.y)*(.85+.26*noise(P.xz*5.));
    paint+=vec3(.085,.067,.016)*(1.-smoothstep(.02,.11,abs(vUv.x-.5)));`,`
    float bend=.21+.23*sin(1.46*(visit.x+visit.y)+p.x*.9+p.z*.7);
    p.x+=bend*uv.y*uv.y*instanceMatrix[1].y;
    p.z+=.19*uv.y*instanceMatrix[1].y;`)
  const blades = new T.InstancedMesh(leaf,mat,w.low ? 680 : 1750)
  const ob = new T.Object3D()
  blades.name='Lighthouse seagrass'
  blades.userData.sceneryMargin=.23
  const patches = [[-2.4,.73],[1.2,-1.65],[5.6,-2.6],[-6.4,2.46],[9.5,-1.76],[-8.9,.79],[3.2,-.38]]
  let x=0,z=0
  for (let i=0;i<blades.count;i++) {
    if (i%5===0) {
      const [ax,az]=patches[(i/5)%patches.length]
      const angle=tau*rng(), r=Math.sqrt(rng())
      x=ax+1.84*r*cos(angle)
      z=az+.75*r*sin(angle)
    }
    const dx=x+.07*(rng()-.5), dz=z+.07*(rng()-.5)
    ob.position.set(dx,-floor(dx,dz)-.032,dz)
    ob.scale.set(.015+.017*rng(),.14+.25*rng(),1)
    ob.rotation.set(.92*rng()-.46,tau*rng(),.65*rng()-.32)
    ob.updateMatrix()
    blades.setMatrixAt(i,ob.matrix)
  }
  w.scene.add(blades)
}
