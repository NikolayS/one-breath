import * as T from 'three'
import { V, mesh, randGen, vec, valueNoise } from './ocean.ts'
import { avalonStation, islandLight } from './avalon.ts'
import { domeOptics } from './wave-optics.ts'

// The park sits on the outside of the harbor arm. All distances here
// are stage dimensions in metres. The line moves away from the concrete
// landing with depth, at the same rate as the reef below it.
const enum Finish { Basalt, Concrete, Steel, Float, Lamp, Cloth, Step, Boat }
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
  const granites=[0xb3a68f,0x98897a,0x857767,0xa89a88,0x7d756d,0x9f8d77]
  // Quarried stone: round blanks split along a few flat planes. Shared
  // vertices land on the same plane, so every face stays closed.
  const quarry=Array.from({length:low ? 4 : 9},()=>{
    const g=new T.IcosahedronGeometry(1,low ? 0 : 1),p=g.attributes.position
    const cuts=Array.from({length:7},(_,k)=>{
      const side=k*2*Math.PI/5+.5*rand()
      const n=k<5 ? V(Math.cos(side),.34*rand()-.12,Math.sin(side)) : V(.24*rand()-.12,k===5 ? 1 : -1,.24*rand()-.12)
      return {n:n.normalize(),d:k<5 ? .60+.24*rand() : .50+.17*rand()}
    })
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i).multiplyScalar(1.16)
      for(const {n,d} of cuts){
        const over=v.dot(n)-d
        if(over>0)v.addScaledVector(n,-over)
      }
      p.setXYZ(i,v.x,v.y,v.z)
    }
    return g
  })
  function block(x:number,y:number,d:number,size:number){
    q.setFromEuler(new T.Euler((rand()-.5)*.62,rand()*6.3,(rand()-.5)*.62))
    const form=quarry[Math.floor(rand()*quarry.length)]
    put(!low && size<.80 ? stone : form,Finish.Basalt,granites[Math.floor(rand()*granites.length)],V(x,y,d),
      size*(1.02+.46*rand()),size*(.92+.34*rand()),size*(1+.2*rand()),q,.80+.34*rand())
  }
  for(let side=-1;side<=1;side+=2){
    for(let i=0;i<(side<0?19:31);i+=1.03){
      const x=entry+side*(3.17+i)
      const tail=Math.max(0, i-(side<0?14:20))
      const h=1-.066*tail
      block(x,(.42+.45*rand())*h,z+.54-.4*tail,(.74+.54*rand())*h)
      if(!low||i<20)block(x+.2*side,.16*h,z+1.92-.44*tail,(.61+.43*rand())*h)
      if(!low)block(x+.4*side,.09,z+2.53-.44*tail+.48*rand(),.24+.51*rand())
    }
  }
  const tip=V(-63,0,z+35)
  for(let i=0;i<=52;i++){
    const p=V(-17,0,z).lerp(tip,i/52)
    // Two courses of armor with a flatter crown, smaller rubble at the toe.
    block(p.x+(rand()-.5)*.5,.52+rand()*.30,p.z,.98+rand()*.24)
    block(p.x+.66,.10+rand()*.12,p.z+1.42,.80+rand()*.30)
    if(!low)block(p.x+1.13,.03,p.z+2.15+rand()*.58,.44+rand()*.26)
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
  // Sloops on their moorings behind the harbor arm, all lying to the same
  // breeze. The pivot travels with each vertex so the GPU can roll them.
  const trim=[0x24507d,0x2d5e54,0x7c2f2c,0x24507d]
  const berths=[[-80,12,9.6],[-66,-6,8.4],[-76,1,10.4],[-54,-13,7.8]]
  for(const [k,[bx,bz,length]] of berths.slice(0,low?1:4).entries()){
    const at=V(bx,0,z+bz), first=pos.length/3, turn=new T.Quaternion().setFromAxisAngle(up,.62+.10*k)
    const local=(x:number,y:number,d:number)=>V(x,y,d).multiplyScalar(length/9).applyQuaternion(turn).add(at)
    const stations=[[-4.4,.95,.92],[-2.4,1.42,.86],[.2,1.52,.90],[2.6,1.0,1.06],[4.7,.03,1.28]]
    const hull=pos.length/3
    for(const [along,beam,sheer] of stations)for(const [side,level,color] of [[-1,1,0xf2f1ec],[-1,.16,0xf2f1ec],[-.55,-.35,0x23384f],[.55,-.35,0x23384f],[1,.16,0xf2f1ec],[1,1,0xf2f1ec]]){
      const p=local(along*(level<0?.86:1),level<0?level:sheer*level,side*beam), c=vec(color)
      pos.push(p.x,p.y,p.z);rgb.push(c.r,c.g,c.b);properties.push(Finish.Boat,0,0)
    }
    for(let i=1;i<5;i++)for(let j=0;j<6;j++){
      const n=hull+6*i+j,m=hull+6*i+(j+1)%6
      indices.push(n-6,n,m,n-6,m,m-6)
    }
    for(let j=1;j<5;j++)indices.push(hull,hull+j,hull+j+1)
    put(box,Finish.Boat,0xe9e6dc,local(.2,1.18,0),3.4*length/9,.62*length/9,1.7*length/9,turn)
    put(box,Finish.Boat,0x1d2b36,local(.2,1.24,0),3.0*length/9,.2*length/9,1.74*length/9,turn)
    pipe(local(.9,.9,0),local(.9,12.4,0),.075,0xe6e5df,Finish.Boat)
    pipe(local(.8,2.1,0),local(-3.5,2.2,0),.17,trim[k],Finish.Boat)
    // A furled jib. Bare wire would be a fraction of a pixel out here.
    pipe(local(4.5,1.5,0),local(1.0,11.4,0),.062,0xdfe0dc,Finish.Boat)
    pipe(local(.9,12.4,0),local(.9,12.75,0),.12,0xffffff,Finish.Boat)
    for(let i=first;i<pos.length/3;i++){properties[3*i+1]=at.x;properties[3*i+2]=at.z}
  }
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
        if(F.x>6.5){
          // Roll about the fore-and-aft line, with a slow heave.
          float beat=F.y*.71+F.z*.37;
          float roll=.034*sin(1.13*t+beat)+.013*sin(2.03*t+1.7*beat);
          vec2 keel=vec2(sin(.62),cos(.62));
          P.xz+=keel*roll*P.y;
          P.y+=.05*sin(.83*t+beat)-roll*dot(position.xz-F.yz,keel);
        }
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:valueNoise+`
      uniform float t,dusk,mirrorPass;
      ${domeOptics}
      ${islandLight}
      varying vec3 P,N,C,F;
      void main(){
        if(mirrorPass<.5 && lensPlane.w<.5 && domeLine(normalize(P-cameraPosition))<0.)discard;
        vec3 n=normalize(N),eye=normalize(cameraPosition-P);
        if(dot(n,eye)<0.)n=-n;
        float key=max(0.,dot(n,normalize(vec3(-.74,.79,.39))));
        vec3 c=C;
        float gleam=0.;
        if(F.x<1.5 || abs(F.x-6.)<.5){
          vec2 p=vec2(P.x-P.z*.56,P.y+.2*P.z);
          float near=1.-smoothstep(.10,.34,fwidth(P.x)+fwidth(P.z));
          float grain=noise(p*4.8)+.6*mix(.5,noise(p*21.),near);
          float tide=.26+.083*sin(P.x*4.+P.z*.64)+.12*grain+.05*cos(2.7*t+P.z);
          float dry=smoothstep(tide-.18,tide+.07,P.y);
          float value=.61+.34*key+.12*grain;
          if(F.x<.5){
            // Crystalline faces, bleached on top, dark in the gaps between
            // the stones and rust-brown where the seams run.
            float seam=noise(vec2(p.x*1.7+3.*p.y,p.y*6.1-P.z));
            float open=.5+.5*n.y;
            value=.30+.52*key+.30*open*open+.19*(grain-.8);
            value*=mix(.46,1.,smoothstep(-.1,.95,P.y+.55*n.y+.18*grain));
            c=mix(c,c*vec3(1.08,.90,.74),.55*smoothstep(.48,.80,seam));
            c=mix(c,vec3(.74,.72,.67),.34*smoothstep(.62,.95,n.y)*smoothstep(.5,.95,grain));
            gleam=(1.-dry)*pow(max(0.,dot(reflect(-eye,n),normalize(vec3(-.62,.49,-.62)))),18.);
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
          // Algae below the splash line, over a wet band.
          c*=value*mix(vec3(.24,.30,.20),vec3(1.),dry);
          c+=.10*gleam*(1.-dusk);
        }else if(F.x<2.5){
          c*=.68+.32*key+.24*abs(n.y);
        }else if(F.x>6.5){
          c*=.56+.40*key+.16*max(0.,n.y);
          // The light returned by the water plays along the topsides.
          c+=vec3(.05,.10,.10)*(1.-smoothstep(.2,1.1,P.y))*(.5+.5*sin(P.x*3.1+P.z*2.3+2.7*t))*(1.-dusk);
        }else if(F.x>4.5){
          float slash=1.-smoothstep(.081,.17,abs(F.y-F.z));
          c=mix(c,vec3(1.),slash)*(.90+.10*sin(9.*F.y-.7*F.z-5.3*t));
        }else c*=.62+.49*key;
        c=mix(c,vec3(.69,.77,.85),.17*smoothstep(32.,110.,length(P-cameraPosition)));
        if(dusk>0.){
          vec3 day=c;
          // The bluff takes the last sun off the wall. Only the upper faces and
          // the far end of the arm still catch some of it.
          float shade=F.x<2.5||abs(F.x-6.)<.5?.34+.26*smoothstep(-20.,-60.,P.x):.8;
          c=islandLight(c,shade*smoothstep(-.02,.75,dot(n,lastSun)+.25*n.y));
          float lamps=lamplight();
          // The esplanade lamps catch the crown of the wall. An anchor
          // light burns at each masthead.
          if(F.x<2.5||abs(F.x-6.)<.5)c+=vec3(1.,.70,.39)*day*lamps*(.10+.26*max(0.,n.y))*smoothstep(.5,1.9,P.y)*smoothstep(50.,20.,abs(P.x));
          if(F.x>6.5){
            c+=vec3(1.,.93,.78)*lamps*step(.99,min(C.r,C.b));
            c+=vec3(1.,.66,.34)*lamps*.55*step(C.r,.125)*step(.6,P.y);
          }
        }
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
