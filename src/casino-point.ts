import * as T from 'three'
import { V, mesh, randGen, vec, valueNoise } from './ocean.ts'
import { avalonStation } from './avalon.ts'
import { domeOptics } from './wave-optics.ts'

// The park sits on the outside of the harbor arm. All distances here
// are stage dimensions in metres. The line moves away from the concrete
// landing with depth, at the same rate as the reef below it.
const enum Finish { Basalt, Concrete, Steel, Float, Lamp, Cloth, Step }
export function casinoApron(target: number, low: boolean) {
  const z = -avalonStation(target).stairs
  const rand = randGen(1929)
  const pos: number[] = [], rgb: number[] = [], properties: number[] = [], indices: number[] = []
  const box = new T.BoxGeometry(), stone = new T.IcosahedronGeometry(1)
  const rod = new T.CylinderGeometry(1, 1, 1, low ? 5 : 8)
  const ball = new T.SphereGeometry(1, low ? 6 : 9, 5)
  const v = V(), up = V(0, 1, 0), q = new T.Quaternion()
  const palette = new Map<number, T.Color>()
  function put(part: T.BufferGeometry, kind: Finish, color: number, at: T.Vector3,
               dx: number, dy: number, dz: number, rotation?: T.Quaternion, light = 1) {
    if (!palette.has(color)) palette.set(color, vec(color))
    const c = palette.get(color)!
    const first = pos.length/3, p = part.attributes.position
    for (let i=0; i<p.count; i++) {
      v.set(p.getX(i)*dx,p.getY(i)*dy,p.getZ(i)*dz)
      if (rotation) v.applyQuaternion(rotation)
      v.add(at)
      pos.push(v.x,v.y,v.z)
      rgb.push(c.r*light,c.g*light,c.b*light)
      properties.push(kind,0,0)
    }
    if (part.index) for (const i of part.index.array) indices.push(i+first)
    else for (let i=0;i<p.count;i++) indices.push(first+i)
  }
  function pipe(a:T.Vector3,b:T.Vector3,r=.045,color=0xdce1e1,kind=Finish.Steel) {
    const axis = b.clone().sub(a), len=axis.length()
    put(rod,kind,color,a.clone().lerp(b,.5),r,len,r,q.setFromUnitVectors(up,axis.normalize()))
  }
  const entry = -1.55, rise=.165, run=.35, deck=1.86
  put(box,Finish.Concrete,0xb6ab9a,V(2,deck/2-.3,z-1.92),43,deck+.6,4)
  put(box,Finish.Concrete,0xd5c7ac,V(2,deck,z-1.92),43,.14,4.15)
  // Fourteen individual treads. Two continue below the tide line.
  for(let i=0;i<14;i++){
    const y=deck-rise*i
    put(box,Finish.Step,0xcfc6ae,V(entry,(y-.93)/2,z+run*(i+.5)),3.84,y+.93,run)
  }
  for(const x of [entry-1.78,entry,entry+1.78]){
    const rail=(i:number)=>V(x,deck+.97-i*rise,z+i*run)
    for(const i of [0,4,8,12,14])pipe(rail(i),rail(i).addScaledVector(up,-1.12))
    pipe(rail(0),rail(14))
    pipe(rail(0),rail(0).add(V(0,0,-1.25)))
    pipe(rail(0).add(V(0,0,-1.25)),rail(0).add(V(0,-1,-1.25)))
  }
  // Loose armor on both sides of the entry, then a longer, lower arm
  // running seaward to port. Cross-sections overlap below the water.
  const granites=[0x9b907b,0x746654,0x514c42,0x907c68,0x494345,0x8a7966]
  // Chip a set of outlines once. For duplicated vertices on opposite
  // sides of a hard edge, the same displacement keeps the faces sealed.
  const quarry=Array.from({length:low ? 0 : 7},(_,k)=>{
    const g=new T.IcosahedronGeometry(1,1),p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),u=p.getZ(i)
      const r=.92+.19*Math.sin(6*x+2*y+k)*Math.cos(k*3+5*u)+.13*Math.cos(y*6+k)
      p.setXYZ(i,r*x+u*.13,Math.min(.77,r*y),r*u+.21*y)
    }
    return g
  })
  function block(x:number,y:number,d:number,size:number){
    q.setFromEuler(new T.Euler(rand()*2,rand()*5,rand()*.8))
    const form=low || size<.79 ? stone : quarry[Math.floor(rand()*quarry.length)]
    put(form,Finish.Basalt,granites[Math.floor(rand()*granites.length)],V(x,y,d),
      size*(.89+.56*rand()),size*(.59+.32*rand()),size,q,.74+.46*rand())
  }
  for(let side=-1;side<=1;side+=2){
    for(let i=0;i<(side<0?19:31);i+=1.03){
      const x=entry+side*(3.17+i)
      const tail=Math.max(0, i-(side<0?14:20))
      const h=1-.066*tail
      block(x,(.42+.45*rand())*h,z+.54-.4*tail,(.74+.54*rand())*h)
      block(x+.2*side,.16*h,z+1.92-.44*tail,(.61+.43*rand())*h)
      if(!low)block(x+.4*side,.09,z+2.53-.44*tail+.48*rand(),.24+.51*rand())
    }
  }
  const tip=V(-63,0,z+35)
  for(let i=0;i<=52;i++){
    const p=V(-17,0,z).lerp(tip,i/52)
    block(p.x,.31+rand()*.39,p.z,1.21+rand()*.31)
    block(p.x+.72,.15,p.z+1.53,.81+rand()*.39)
    if(!low)block(p.x+1.13,.03,p.z+2.15+rand()*.58,.44+rand()*.44)
  }
  // Avalon Bay Light 2, a triangular red daymark and a four-second flash.
  const mast=(y:number)=>V(tip.x,y,tip.z)
  put(box,Finish.Concrete,0xbab2a2,mast(1.28),2.6,.84,2.8)
  pipe(mast(1.7),mast(6.38),.167,0xd8d7c7)
  pipe(mast(6.36),mast(6.58),.34,0x323236)
  pipe(mast(6.58),mast(7.03),.21,0xe72a14,Finish.Lamp)
  const mark=new T.CircleGeometry(1,3,Math.PI/2)
  put(mark,Finish.Concrete,0xec321a,mast(5.1).add(V(.24,0,.09)),1.14,1.26,1,q.setFromAxisAngle(up,1.18))
  function flag(x:number,base:number,d:number) {
    pipe(V(x,deck,d),V(x,base+.15,d),.055)
    for(let j=0;j<=10;j++){
      const i=pos.length/3,u=j/10
      for(const f of [0,1]){
        pos.push(x+1.55*u,base-.93*f,d+.16*u)
        rgb.push(.91,.15,.09)
        properties.push(Finish.Cloth,u,f)
      }
      if(j) indices.push(i-2,i-1,i,i,i-1,i+1)
    }
  }
  flag(entry-2.85,5.31,z-.6)
  // Park boundary floats outside the swim area. Their motion is evaluated
  // on the GPU, including in the reflection pass.
  for(const side of [-1,1])for(let i=0;i<10;i++){
    const x=side*(24+.83*i)+.21*Math.sin(i), d=z+12+4.6*i
    const buoy=i%4===0
    put(ball,Finish.Float,buoy?0xeee9db:0xe9ba4d,V(x,.059,d),buoy?.31:.17,buoy?.41:.17,buoy?.31:.17)
    if(buoy)pipe(V(x,.23,d),V(x,.32,d),.285,0xe86b25,Finish.Float)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geometry.setAttribute('coating',new T.Float32BufferAttribute(rgb,3))
  geometry.setAttribute('finish',new T.Float32BufferAttribute(properties,3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function casinoPoint({dive,sea,scene,low}){
  const mat=new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{ t:sea.u.t,dusk:sea.u.dusk,lensPlane:sea.u.lensPlane,mirrorPass:sea.u.mirrorPass },
    vertexShader:`
      uniform float t;
      varying vec3 P,N,C,F;
      attribute vec3 coating,finish;
      void main(){
        P=position;N=normal;C=coating;F=finish;
        if(F.x==${Finish.Float}.)P.y+=.057*sin(t*1.94+.49*P.z+.22*P.x)+.022*sin(t*3.24+.78*P.z);
        if(F.x==${Finish.Cloth}.){
          float ripple=9.*F.y-.7*F.z-5.3*t;
          P.z+=F.y*(.19*sin(ripple)+.037*cos(1.71*ripple));
          P.y+=F.y*(.063*sin(.8*ripple)-.12);
        }
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:valueNoise+`
      uniform float t,dusk,mirrorPass,loaded;
      uniform sampler2D coast;
      ${domeOptics}
      varying vec3 P,N,C,F;
      void main(){
        if(mirrorPass<.5 && lensPlane.w<.5 && domeLine(normalize(P-cameraPosition))<0.)discard;
        vec3 n=normalize(N),eye=normalize(cameraPosition-P);
        if(dot(n,eye)<0.)n=-n;
        float key=max(0.,dot(n,normalize(vec3(-.74,.79,.39))));
        vec3 c=C;
        if(F.x<1.5 || F.x>5.5){
          vec2 p=vec2(P.x-P.z*.56,P.y+.2*P.z);
          float grain=noise(p*4.8)+.6*noise(p*21.);
          float tide=.26+.083*sin(P.x*4.+P.z*.64)+.12*grain+.05*cos(2.7*t+P.z);
          float dry=smoothstep(tide-.18,tide+.07,P.y);
          float value=F.x<.5 ? .45+.62*key+.24*grain : .61+.34*key+.12*grain;
          if(F.x<.5 && loaded>.5){
            // Reuse the waterline stone surface below the ballroom.
            float u=.48+.272*sin(p.x*.16+.16*P.y);
            float h=599.+10.*sin(2.81*p.y+.6*P.x)+2.*grain;
            vec3 crust=texture2D(coast,vec2(u,1.-h/724.),-.35).rgb;
            c=mix(c,crust,.54)*(.75+.29*grain);
          }
          if(F.x>5.5){
            // The upper edge catches light, the nosing shadows the
            // riser. Filter the repeating ridges at long distances.
            float tread=(1.86-P.y)/.165;
            float sharp=1.-smoothstep(.38,.83,fwidth(tread));
            float light=cos(6.28318*(tread-.015));
            value*=.91+sharp*(.27*light-.115*sin(6.28318*tread));
            value*=.77+.23*smoothstep(.01,.17,abs(mod(P.x+1.55+.89+.12*P.y,1.78)-.89));
          }
          c*=value*mix(vec3(.21,.32,.29),vec3(1.),dry);
        }else if(F.x<2.5){
          c*=.68+.32*key+.24*abs(n.y);
        }else if(F.x>4.5){
          float slash=1.-smoothstep(.081,.17,abs(F.y-F.z));
          c=mix(c,vec3(1.),slash)*(.90+.10*sin(9.*F.y-.7*F.z-5.3*t));
        }else c*=.62+.49*key;
        c=mix(c,vec3(.69,.77,.85),.22*smoothstep(32.,110.,length(P-cameraPosition)));
        c*=mix(vec3(1.),vec3(1.08,.72,.57),smoothstep(.0,.56,dusk));
        c*=mix(vec3(1.),vec3(.078,.24,.46),smoothstep(.56,1.,dusk));
        if(abs(F.x-4.)<.5)c+=vec3(1.,.07,.025)*(1.-smoothstep(.36,.56,mod(t,4.)));
        gl_FragColor=vec4(c,1.);
      }`
  })
  const apron=mesh(scene,casinoApron(dive.target,low),mat)
  apron.name='Casino Point · dive park entry and harbor arm'
  apron.userData.wash=new T.Vector4(avalonStation(dive.target).stairs,0,.54,.32)
  apron.userData.phase=39
  apron.layers.enable(1)
  apron.userData.sceneryMargin=.3
  return apron
}
