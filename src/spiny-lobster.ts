// Panulirus interruptus. Scale in metres, carapace facing local +Z.
// https://www.aquariumofpacific.org/reportcard/info/california_spiny_lobster
import * as T from 'three'
import { common, limestone, V, randGen } from './ocean.ts'

const {sin,cos,PI}=Math
type Pt=[number,number,number]

// One indexed mesh for the whole den, including the shadow inside it.
// The two flagella flex independently, without animating a group per ring.
export function lobsterDen(world, stone:T.IUniform, x:number,y:number,z:number,bearing:number) {
  const small=world.low, rng=randGen(3185)
  const pos:number[]=[], pattern:number[]=[], ix:number[]=[]
  function rings(N:number,K:number,kind:number,point:(f:number,a:number)=>number[], motion=0) {
    const first=pos.length/3
    for(let j=0;j<=N;j++)for(let k=0;k<K;k++){
      const f=j/N,a=k*2*PI/K,i=first+j*K+k,next=i+(k+1)%K-k
      pos.push(...point(f,a))
      pattern.push(kind,f,motion,cos(a))
      if(j)ix.push(i-K,next-K,i,next-K,next,i)
    }
  }
  function oval(kind:number,center:Pt,radius:Pt,angle=0){
    const [X,Y,Z]=center,[w,h,l]=radius,rock=kind===0
    rings(rock?(small?7:13):small?4:6,rock?(small?12:21):small?7:10,kind,(u,a)=>{
      const v=(u-.5)*PI,m=rock?1+(.096*sin(4*a+1.6*v+Y*25)+.034*sin(v*9+a*5)+.026*sin(11*a-12*v))*cos(v):1
      const dx=m*w*cos(a)*cos(v), dz=m*l*sin(a)*cos(v)
      return [X+dx*cos(angle)+dz*sin(angle),Y+h*sin(v)*m,Z+dz*cos(angle)-dx*sin(angle)]
    })
  }
  function rod(kind:number,from:Pt,to:Pt,r:number,end:number,motion=0,bow=0){
    const p=V(...from),d=V(...to).sub(p)
    const u=V(0,1,0).cross(d).normalize(),v=u.clone().cross(d).normalize()
    rings(motion?(small?12:29):1,small?5:9,kind,(f,a)=>{
      const s=r+(end-r)*f, c=s*cos(a),b=s*sin(a)
      return [p.x+d.x*f+u.x*c+v.x*b,p.y+d.y*f+v.y*b+bow*f*(1-f),p.z+d.z*f+u.z*c+v.z*b]
    },motion)
  }
  // Low shelf with a lip behind the fan. All the appendages sit in
  // the foreground so the shape is readable from a passing swim.
  oval(0,[0,-.114,0],[.53,.123,.59])
  oval(0,[-.236,.052,-.336],[.15,.21,.166],.24)
  oval(0,[.255,.084,-.349],[.193,.189,.124],-.32)
  oval(0,[.01,.057,-.365],[.29,.14,.103])
  oval(0,[.013,.243,-.374],[.489,.106,.158],-.093)
  // The plates are shingled crosswise instead of a row of beads.
  for(let i=-2;i<=2;i++)oval(9,[i*.014,.022,-.173+Math.abs(i)*.007],[.014,.008,.038],-.25*i)
  for(let i=0;i<6;i++){
    const width=.038-.0023*i,z=-.006-.024*i
    rings(small?4:7,small?10:18,2,(f,a)=>{
      const bulge=1-.099*f+.098*sin(PI*f)
      const pleura=Math.max(0,-cos(a)*sin(a)**2)*sin(PI*f)**.5
      return [width*(bulge+.43*pleura)*sin(a),.05-i*.003-.003*f+.82*width*cos(a)*bulge-.035*pleura,z-.0245*f+.005*sin(a)**2-.007*pleura]
    })
  }
  // Domed carapace, flared side plates and a sheltered ventral groove.
  rings(small?10:19,small?13:24,1,(f,a)=>{
    const r=.039+.004*sin(PI*f)-.016*f**5
    return [r*sin(a),.051+r*cos(a)-.004*f,.128*f-.009]
  })
  oval(1,[0,.052,.107],[.03,.027,.019])
  for(const side of [-1,1]){
    // Gold lines run lengthwise along dark legs. Knees point out and
    // each slender foot bends back toward the animal as it settles.
    for(let i=0;i<5;i++){
      const from:Pt=[.027*side,.036,.085-i*.021]
      const angle=.063-.0265*i+.003*side
      const knee:Pt=[side*(.065+.011*sin(i)),.046-.003*i,from[2]+angle*.6]
      const ankle:Pt=[side*(.104+.011*sin(i)),.014,from[2]+angle*1.21]
      const foot:Pt=[ankle[0]-side*.012,.002,from[2]+angle*1.35-.023]
      rod(3,from,knee,.0072,.0058)
      oval(3,knee,[.005,.005,.005])
      rod(3,knee,ankle,.0059,.0036)
      rod(3,ankle,foot,.0038,.0008)
    }
    for(let k=0;k<3;k++)for(let i=0;i<6;i++){
      if(small && i%2)continue
      const a=.27+k*.478+.07*rng(), z=.009+i*.014
      const p:Pt=[side*.041*sin(a),.049+.041*cos(a),z]
      rod(5,p,[p[0]+.002*side,p[1]+.003+.002*rng(),p[2]+.006],.0031,.00016)
    }
    rod(1,[.019*side,.078,.077],[.025*side,.091,.124],.0104,.0005)
    oval(7,[side*.025,.069,.105],[.0095,.0084,.012])
    oval(4,[side*.027,.074,.11],[.0045,.0047,.0059])
    // Large spotted antennal bases, short spines, then a tapered whip.
    rod(8,[.013*side,.052,.106],[.033*side,.057,.147],.014,.0112)
    rod(8,[.033*side,.057,.147],[.052*side,.068,.177],.0114,.0069)
    for(let k=0;k<4;k++){
      const stem:Pt=[side*(.029+.0049*k),.064+.003*k,.132+.011*k]
      rod(5,stem,[stem[0]+side*.006,stem[1]+.005,stem[2]+.007],.0027,.00017)
    }
    rod(6,[.052*side,.068,.177],[side*(side>0?.18:.275),.126+.046*side,.51],.0052,.00048,side,.084)
    rod(7,[.008*side,.054,.11],[.009*side,.057,.165],.0028,.0012)
    for(const twig of [0,1])rod(7,[.009*side,.057,.165],[side*(.027+.024*twig),.036+.037*twig,.255],.0014,.00017,side*2,.03)
    for(let i=0;i<3;i++)rod(1,[side*(.006+.004*i),.045,.101],[side*.004,.023,.136+.006*i],.0033,.0008)
  }

  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('part',new T.Float32BufferAttribute(pattern,4))
  g.setIndex(ix)
  g.computeVertexNormals()
  const den=new T.Mesh(g,new T.ShaderMaterial({
    uniforms:{...world.sea.u,stone:stone ?? { value: null }},side:T.DoubleSide,
    vertexShader:`
      uniform float t;
      attribute vec4 part;
      varying vec3 P,N,q,kind; varying float flute;
      void main(){
        q=position;kind=part.xyz;flute=part.w;
        vec3 p=position;
        if(part.x>.5){
          float head=smoothstep(-.06,.115,q.z);
          p.y+=head*.0017*sin(t*2.65+q.z*13.);
          p.x+=head*.0018*sin(t*1.7);
        }
        if(abs(part.z)>.1){
          float s=sign(part.z), f=part.y, b=step(1.5,abs(part.z));
          float phase=t*(1.34+.29*s+2.8*b)-.51*f+s*2.3;
          p.x+=s*f*(.049-.035*b)*(sin(phase)+.36*sin(phase*2.13));
          p.y+=f*f*(.021-.014*b)*cos(.86*phase+s);
          p.z-=.016*f*f*sin(phase);
        }
        P=(modelMatrix*vec4(p,1.)).xyz;
        N=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
      }`,
    fragmentShader:common+limestone+`
      varying vec3 P,N,q,kind; varying float flute;
      void main(){
        vec3 eye=normalize(cameraPosition-P),n=normalize(N);
        if(dot(eye,n)<0.) n=-n;
        vec2 uv=vec2(q.x+q.y*.39,q.z+q.y*.83);
        float fleck=noise(uv*375.);
        float broad=noise(uv*31.+.32*fleck);
        vec3 l=normalize(vec3(.38,.74,.55));
        float gloss=pow(max(0.,dot(n,normalize(l+eye))),37.);
        vec3 c;
        if(kind.x<.5){
          vec3 rock=stoneAlbedo(q*3.81,n);
          float d=noise(uv*94.+.73*broad);
          c=mix(vec3(.133,.116,.13),vec3(.383,.393,.322),broad);
          c=mix(c,vec3(.34,.201,.204),smoothstep(.56,.73,d*.49+broad*.51));
          c=c*(.45+.38*fleck+.29*d)*(.61+2.53*rock.g);
          c*=mix(vec3(.98,.96,.87),vec3(.41,.68,.49),smoothstep(.24,.84,rock.g+.36*d));
          c*=.78+.22*n.y;
          c*=.39+.61*smoothstep(.085,.17,length(q.xz*vec2(1.61,.91))+.56*q.y);
          vec2 groupUV=uv*48.+.34*vec2(broad,d);
          vec2 id=floor(groupUV);
          vec2 cell=fract(groupUV)-.5+.55*(vec2(hash(id+21.),hash(id+14.))-.5);
          float colony=smoothstep(.49,.72,d*.43+.57*broad);
          float dotSize=.245*colony*hash(id);
          c=mix(c,vec3(.94,.382,.046)*(.64+.55*fleck),.85*(1.-smoothstep(dotSize*.62,dotSize+.015,length(cell))));
          // A thin contact shadow follows each bent leg, including
          // the last joint where it disappears into the ledge.
          vec2 ground=vec2(abs(q.x),q.z);
          if(ground.x<.16 && abs(ground.y-.041)<.178 && q.y<.042){
            float shade=0.;
            for(int i=0;i<5;i++){
              float k=float(i), a=.063-.0265*k+.003*sign(q.x);
              float root=.085-k*.021;
              vec2 ankle=vec2(.104+.011*sin(k),root+a*1.21);
              vec2 tip=ankle+vec2(-.012,.14*a-.023);
              vec2 delta=tip-ankle;
              float u=clamp(dot(ground-ankle,delta)/dot(delta,delta),0.,1.);
              float foot=length(ground-ankle-delta*u);
              float leg=length(ground-mix(vec2(.034,root),ankle,clamp((ground.x-.034)/(ankle.x-.034),0.,1.)));
              shade=max(shade,max(.57*(1.-smoothstep(.002,.013,foot)),.365*(1.-smoothstep(.0,.021,leg))));
            }
            c*=1.-shade;
          }
          gloss*=.08;
        }else{
          vec2 altUV=vec2(q.y-.43*q.x,q.z-.7*q.y);
          float weight=smoothstep(.24,.83,abs(n.x));
          float grain=mix(noise(uv*1120.+.2*fleck),noise(altUV*1175.),weight);
          fleck=mix(fleck,noise(altUV*370.),weight);
          float algal=smoothstep(.36,.69,broad*.44+fleck*.33+grain*.23);
          vec3 ochre=vec3(.944,.577,.136),wine=vec3(.49,.108,.067);
          c=mix(wine,vec3(.375,.317,.165),algal);
          if(kind.x<1.5){
            float forehead=smoothstep(.069,.093,q.z);
            c=mix(c,vec3(.76,.16,.064),forehead*.81);
            float raised=noise(altUV*163.+.24*fleck);
            c=mix(c,vec3(.19,.062,.034),smoothstep(.57,.73,raised)*.9);
            c+=.18*smoothstep(.71,.78,raised);
            c+=.21*smoothstep(.66,.93,grain);
          }else if(kind.x<2.5){
            float f=kind.y;
            c=mix(wine,vec3(.261,.08,.045),algal*.49);
            c+=.105*smoothstep(.7,.97,grain);
            c=mix(c,vec3(.094,.034,.044),1.-smoothstep(.037,.22,f));
            c=mix(c,ochre,smoothstep(.78,.94,f));
            float sides=1.-smoothstep(.028,.044,q.y);
            c=mix(c,vec3(.102,.056,.074),sides*(1.-smoothstep(.87,.97,f)));
            c=mix(c,ochre,sides*(1.-smoothstep(.085,.173,abs(f-.39)))*smoothstep(.018,.033,q.y));
          }else if(kind.x<3.5){
            float stripe=abs(flute);
            c=mix(vec3(.084,.047,.028),ochre,smoothstep(.55,.79,stripe));
            c+=vec3(.29,.175,.037)*(1.-smoothstep(.02,.14,kind.y));
          }else if(kind.x<4.5){c=vec3(.031,.027,.033);gloss*=2.1;}
          else if(kind.x<5.5)c=mix(vec3(.34,.077,.024),vec3(.225,.065,.034),kind.y);
          else if(kind.x<6.5){
            c=mix(vec3(.752,.339,.173),ochre,.3*kind.y);
            c*=.81+.19*smoothstep(.0,.25,fract(kind.y*71.));
          }else if(kind.x<7.5)c=ochre;
          else if(kind.x<8.5){
            float speck=noise(altUV*183.+.11*fleck);
            c=mix(vec3(.81,.395,.271),vec3(.115,.038,.018),smoothstep(.61,.74,speck));
          }
          else c=vec3(.241,.046,.024)+vec3(.42,.22,.047)*smoothstep(.159,.207,-q.z);
          if(abs(kind.x-4.)>.5){
            c*=.563+.315*fleck+.48*grain;
            gloss*=.49*grain+.047;
          }

        }
        float occlusion=.72+.28*smoothstep(-.232,.099,q.z+q.y*.47);
        float light=.64+.55*max(0.,dot(n,l))+.32*caustic(P);
        float fill=1.-smoothstep(.48,2.7,length(cameraPosition-P));
        vec3 water=mix(vec3(.53,.829,.89),vec3(.93,.98,1.),max(fill,lamp(P)));
        c=(c*light*water+.31*gloss)*occlusion*(1.-dusk*.74);
        gl_FragColor=vec4(fogMix(c,P),1.);
      }`
  }))
  den.name='California spiny lobster'
  den.position.set(x,y,z)
  den.rotation.y=bearing
  den.userData.sceneryMargin=.12
  world.scene.add(den)
}
