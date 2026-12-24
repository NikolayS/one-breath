import * as T from 'three'
import { V, randGen } from './ocean.ts'

// Aktun Ha. Two stands at the sunlit edge and a deeper one seen
// through the underside of the pond. World units are metres.
function padGeometry(low: boolean) {
  const n=low ? 18 : 32
  const pos=[0,0,0], uv=[0,0], triangles:number[]=[]
  for (let i=0;i<=n;i++) {
    const a=.134+(Math.PI*2-.268)*i/n
    const r=(.97+.04*Math.cos(7*a)+.052*Math.sin(3*a))*(1-.25*Math.cos(a))
    const x=r*Math.cos(a), z=.88*r*Math.sin(a)
    pos.push(x,.039+.033*Math.cos(4*a)+.019*Math.sin(5*a),z)
    uv.push(x,z)
    if (i) triangles.push(0,i+1,i)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geometry.setIndex(triangles)
  geometry.computeVertexNormals()
  return geometry
}

export function lilyPond({ scene, sea, low }, rng: () => number) {
  const pad=sea.mat(0x638138,.29,.10)
  pad.fragmentShader=pad.fragmentShader.replace('vec3 paint=base;',`
    float direction=atan(vUv.y,vUv.x);
    float veins=abs(sin(8.*direction+length(vUv)*.67));
    float raised=1.-smoothstep(.06,.12+min(1.,fwidth(veins)),veins);
    float mottled=noise(P.xz*52.)*.22+noise(P.xz*5.)*.44;
    vec3 paint=mix(base,vec3(.58,.63,.13),mottled)
        *(.84+.22*raised+.14*cos(3.*direction));
    if(cameraPosition.y<-.04)paint*=vec3(.66,.96,.76);`)
  const count=low ? 64 : 94
  function bed(name:string,geometry:T.BufferGeometry,material:T.ShaderMaterial,n:number) {
    const mesh=new T.InstancedMesh(geometry,material,n)
    mesh.name=name
    mesh.userData.sceneryMargin=.02
    mesh.layers.enable(1)
    scene.add(mesh)
    return mesh
  }
  const leaves=bed('Water lilies',padGeometry(low),pad,count)
  const stalk=new T.CatmullRomCurve3([
    V(),V(.23,-1.5,.16),V(-.34,-3,.08),V(-.19,-5,.31),V(0,-9,0),
  ])
  const stems=bed('Lily stems',new T.TubeGeometry(stalk,low?8:13,.009,4,false),
    sea.mat(0x667b47,.15,.09),count)
  const petals=bed('Lily flowers',new T.SphereGeometry(1,6,4),sea.mat(0xfff6d9,.28,.10),12*8)
  const pollen=bed('Lily stamens',new T.SphereGeometry(1,7,4),sea.mat(0xeab32a,.29,.13),12)
  const sprig=new T.Object3D()
  const garden=randGen(3374)
  let bloom=0
  for(let i=0;i<count;i++){
    // Keep the scene's seeded stream stable for nearby fish.
    const extra=i>=46, next=extra?garden:rng
    let x=-5.24-2.12*next(), z=-4+1.8*Math.cos(i)+next()*3
    if(extra){
      const side=i%3===0 ? -1 : 1
      const a=side*(.12+.72*garden()), rim=6.6+1.64*garden()
      x=rim*Math.sin(a)
      z=-rim*Math.cos(a)
    } else {
      // Pull the outermost leaves in from the dry side of the bank.
      const scale=Math.min(1,8.61/Math.hypot(x,z))
      x*=scale
      z*=scale
    }
    const r=.079+next()*.129
    const sunk=next()
    const y=extra || i%3!==0 ? .008+.009*sunk : -.13-.31*sunk
    const tilt=next(), roll=next(), turn=next()*Math.PI*2
    sprig.position.set(x,y,z)
    sprig.rotation.set((tilt-.5)*.062,turn,(roll-.5)*.072,'YXZ')
    sprig.scale.setScalar(r)
    sprig.updateMatrix()
    leaves.setMatrixAt(i,sprig.matrix)
    sprig.rotation.set(0,turn,0)
    sprig.scale.set(1,1.44,1)
    sprig.updateMatrix()
    stems.setMatrixAt(i,sprig.matrix)
    if (y<0 || r<.14 || bloom>=12 || garden()>.43) continue
    const bx=x+.42*r*Math.cos(turn), bz=z-.42*r*Math.sin(turn)
    for(let j=0;j<8;j++){
      const a=j*Math.PI/4+turn
      sprig.rotation.set(-.59-.06*(j%2),a,0,'YXZ')
      sprig.position.set(bx+.025*Math.sin(a), y+.027, bz+.025*Math.cos(a))
      sprig.scale.set(.014,.006,.035)
      sprig.updateMatrix()
      petals.setMatrixAt(bloom*8+j,sprig.matrix)
    }
    sprig.position.set(bx,y+.026,bz)
    sprig.rotation.set(0,0,0)
    sprig.scale.set(.016,.022,.016)
    sprig.updateMatrix()
    pollen.setMatrixAt(bloom++,sprig.matrix)
  }
  petals.count=bloom*8
  pollen.count=bloom
}
