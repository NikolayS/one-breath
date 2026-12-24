// California rocky reef. All measurements in metres. One indexed draw
// for the entire community, including the contact surface under it.
import * as T from 'three'
import { common, limestone, randGen, V } from './ocean.ts'

type Point = [number, number, number]
const { cos, sin, PI, sqrt, abs } = Math
const tau = PI * 2

export const enum Part {
  Rock, Shell, Under, Leg, Claw, Tip, Orbit, Eye, Feelers,
  OrangeStar, MottledStar, Sieve, Purple, Red
}

export function rockpool(world, stone: T.IUniform, height: (x:number,z:number)=>number) {
  const park = world.dive.site.id === 39, small = world.low
  const rng = randGen(53427)
  const pos:number[]=[], pattern:number[]=[], index:number[]=[]
  const lod = (full:number, low:number) => small ? low : full
  // Work on the actual relief everywhere, including the ray tips and the
  // animal's eight toes. The Catalina shelf inclines toward the sand runnel.
  const bed = (x:number,z:number) => (park ? -.09*x+.14*z : -.035*z)
    +.004*sin(27*x+12*z)+.002*cos(36*z-11*x)-.085*x*x-.09*z*z

  function rings(rows:number, cols:number, kind:Part, point:(f:number,a:number)=>Point, motion=0) {
    const first=pos.length/3
    for(let j=0;j<=rows;j++)for(let k=0;k<cols;k++){
      const f=j/rows, a=k*tau/cols
      const i=first+j*cols+k, next=i+(k+1)%cols-k
      pos.push(...point(f,a))
      pattern.push(kind,f,cos(a),motion)
      // Omit the collapsed triangle in each fan at a closed pole.
      if(j){
        const fan=kind===Part.Shell || kind===Part.Rock || kind===Part.OrangeStar || kind===Part.MottledStar
        if(j!==1 || !fan) index.push(i-cols,next-cols,i)
        index.push(next-cols,next,i)
      }
    }
  }
  function oval(kind:Part, o:Point, r:Point, motion=0, steps=lod(8,5)) {
    rings(Math.max(3,Math.round(.62*steps)),steps,kind,(f,a)=>{
      const v=(f-.5)*PI
      return [o[0]+r[0]*cos(a)*cos(v),o[1]+r[1]*sin(v),o[2]+r[2]*sin(a)*cos(v)]
    },motion)
  }
  // Swept bone. Opposed fingers, segmented legs and the stalks have
  // different ellipticity and curvature, with no per-bone draw calls.
  function joint(kind:Part, from:Point, to:Point, r:number, tip:number,
      arch=0, swell=0, flat=1, motion=0, rows=lod(4,2), cols=lod(7,5)) {
    const p=V(...from), d=V(...to).sub(p)
    const u=V(0,1,0).cross(d).normalize(), v=d.clone().cross(u).normalize()
    rings(rows,cols,kind,(f,a)=>{
      const bowl=sin(PI*f)
      const rad=r+(tip-r)*f+swell*bowl
      const left=rad*cos(a), high=rad*sin(a)*flat
      return [p.x+d.x*f+u.x*left+v.x*high,p.y+d.y*f+v.y*high+arch*bowl,
        p.z+d.z*f+u.z*left+v.z*high]
    },motion)
  }

  // Irregular, gently crowned slab. The last ring is buried in the
  // seabed so the shelf still connects when the floor mesh is coarser.
  rings(lod(13,8),lod(36,22),Part.Rock,(u,a)=>{
    const skirt=Math.max(0,(u-.72)/.28), lip=Math.min(1,u/.72)
    const r=.97*lip*(1+lip**2*(.12*sin(3*a)+.046*cos(9*a)+.038*sin(17*a))-.13*skirt)
    const x=.652*r*cos(a), z=.51*r*sin(a)
    return [x,bed(x,z)-.71*skirt**2-.029*r**8,z]
  })

  // Brown rock crab. Broad toothed shield, red flecks on the pale
  // ventral plates, black dactyls and an unequal pair of heavy chelae.
  // https://wildlife.ca.gov/Fishing/Ocean/Dungeness-Crab
  const back=(f:number,a:number):Point=>{
    const s=sin(a), c=cos(a)
    const teeth=Math.max(0,cos(28*a))**4*Math.min(1,Math.max(0,.71+s*6))
    const edge=1+.049*teeth*f**4
    const x=.081*c*f*edge*(1+.13*s-.24*s*s)
    const z=.056*s*f*edge-.004+.005*sin(4*a)**2*f
    const ridge=.0024*(sin(92*x+.37)*sin(z*107)+.6*cos(230*x))*f
    return [x,.049+.031*sqrt(Math.max(0,1-f*f))+ridge+.0025*s*f,z]
  }
  rings(lod(10,6),lod(72,36),Part.Shell,back)
  rings(3,lod(72,36),Part.Under,(f,a)=>{
    const [x,y,z]=back(1,a), r=1-.14*f-.82*f**3
    return [x*r,y-.029*sin(f*1.8),z*r+.002*sin(f*PI)]
  })
  for(const s of [-1,1]){
    // Each leg has a broad merus, a hinged carpus and a narrow foot
    // hooked into stone. Stagger the two sides of the stance.
    for(let k=0;k<4;k++){
      const sweep=.5-.381*k+.064*s, reach=1-.069*k
      const x=.176*s*cos(sweep)*reach, z=-.015+.166*sin(sweep)
      const base:Point=[.047*s,.034,.025-.018*k]
      const knee:Point=[s*(.112-.006*k),.063-.006*k,z*.56]
      const shin:Point=[x*.91,.043-.004*k,z*.82]
      const heel:Point=[x*1.049,bed(x,z)+.016,z*.94]
      // Tuck the toe into the ledge, allowing for the height error of
      // the coarser triangulation on mobile.
      const toe:Point=[x,bed(x,z)-lod(.00225,.0046),z]
      joint(Part.Leg,base,knee,.008,.006,.001,.003,1.17)
      joint(Part.Leg,knee,shin,.0065,.005,.002,.0015)
      joint(Part.Leg,shin,heel,.0059,.0035,.001,.0005,1.23)
      joint(Part.Leg,heel,toe,.0037,.00019,.001,0,1,0,lod(3,2))
      oval(Part.Leg,knee,[.0069,.0068,.0074],0,lod(7,5))
    }
    const hand:Point=[.094*s,.044+.005*s,.098-.011*s]
    const elbow:Point=[.118*s,.05,.061-.009*s]
    const base:Point=[.057*s,.032,.021]
    const wrist:Point=[.051*s,.044+.005*s,.111-.009*s]
    joint(Part.Leg,base,elbow,.014,.009,.003,.005,1.1)
    joint(Part.Claw,elbow,hand,.011,.014,.004,.005,1.12,s)
    oval(Part.Claw,elbow,[.011,.012,.011],0,lod(8,5))
    joint(Part.Claw,hand,wrist,.014,.011,-.004,.007+.002*s,1.33,s,7,lod(12,7))
    oval(Part.Claw,hand,[.017,.021,.0155],s)
    oval(Part.Claw,[wrist[0]+s*.004,wrist[1],wrist[2]],[.014,.021,.012],s,lod(9,6))
    // Taper both jaws independently. The movable finger closes toward
    // a fixed finger with a pale grinding surface inside the dark horn.
    const low:Point=[wrist[0]+s*.008,wrist[1]-.012,wrist[2]]
    const high:Point=[wrist[0]+s*.004,wrist[1]+.013,wrist[2]-.003]
    joint(Part.Tip,low,[.014*s,low[1]+.007,.116-.01*s],.011,.00055,-.004,.0008,.9,s,6)
    joint(Part.Tip,high,[.018*s,high[1]-.006,.119-.01*s],.0105,.00065,.004,.001,.93,2*s,6)
    for(let k=0;k<3;k++){
      const x=.047-.009*k
      const jaw=low[1]+.004+.0005*k
      joint(Part.Under,[x*s,jaw,low[2]+.002], [x*s,jaw+.004,low[2]+.002],.002,.0002,0,0,1,s,1,4)
    }
    const orbit:Point=[.031*s,.061,.047]
    joint(Part.Orbit,[.029*s,.051,.037],orbit,.0077,.0052)
    oval(Part.Eye,orbit,[.0042,.0048,.0053],0,lod(10,6))
    oval(Part.Under,[.008*s,.042,.054],[.009,.014,.0067],3*s)
    joint(Part.Feelers,[.014*s,.059,.05],[.02*s,.072,.084],.0016,.00018,.003,0,1,3*s,4,4)
    joint(Part.Feelers,[.007*s,.046,.057],[.012*s,.031,.069],.0022,.00031,.003,0,1,3*s,4,4)
  }

  // Bat stars have a wide web between the five rays, with a raised
  // upper ridge and one off-axis madreporite. Curl each tip
  // differently, especially over the lip of the rock.
  // https://www.aquariumofpacific.org/onlinelearningcenter/species/bat_star
  function star(kind:Part,x:number,z:number,r:number,rotation:number){
    rings(lod(10,6),lod(60,30),kind,(f,a)=>{
      const apex=.5+.5*cos(a*5)
      const reach=.528+.475*apex**1.84
      const spread=f*reach*r*(1+.067*cos(3*a)+.046*sin(2*a))
      const u=a+rotation+.16*f*f*sin(a+rotation)
      const X=x+spread*cos(u), Z=z+spread*sin(u)
      const h=r*((.27+.088*apex*f)*(1-f**1.56)+.009-lod(.057,.078)*f**13)
      return [X,bed(X,Z)+h,Z]
    })
    const X=x+.19*r, Z=z+.09*r
    oval(Part.Sieve,[X,bed(X,Z)+.245*r,Z],[r*.037,r*.024,r*.037])
  }
  star(Part.OrangeStar,-.278,-.078,.114,.14)
  star(Part.MottledStar,.239,.141,.093,1.78)

  // Catalina only. Distinct test sizes and spine lengths. Distribute
  // mixed primary and secondary spines over a flattened dome. A few
  // longer tube feet project from between the spines.
  // https://seanet.stanford.edu/Echinoidea
  function urchin(kind:Part,x:number,z:number,r:number) {
    const red=kind===Part.Red
    const y=bed(x,z)+.73*r
    oval(kind,[x,y,z],[r,.83*r,r],5,lod(13,8))
    const n=red?lod(383,128):lod(252,76)
    for(let j=0;j<n;j++){
      const a=j*2.39996+.095*rng(), h=1-1.36*(j+.5)/n, d=sqrt(1-h*h)
      const u=d*sin(a),v=d*cos(a)
      const root:Point=[x+u*r*.916,y+h*r*.77,z+v*r*.916]
      const length=r*(red ? .45+1.22*rng() : .28+.57*rng())
      const foot=j%23===2
      const tip:Point=[root[0]+length*(u+.105*cos(j)),root[1]+length*h,root[2]+length*(v+.094*sin(j))]
      joint(kind,root,tip,foot ? .00051 : r*(red ? .037 : .058),foot ? .00065 : .00024,0,0,1,foot?4:0,1,3)
    }
  }
  if(park){
    urchin(Part.Red,.22,-.154,.045)
    urchin(Part.Purple,.314,-.019,.028)
    urchin(Part.Purple,-.101,-.207,.022)
  }

  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('part',new T.Float32BufferAttribute(pattern,4))
  geo.setIndex(index)
  geo.computeVertexNormals()
  const patch=new T.Mesh(geo,new T.ShaderMaterial({
    side:T.DoubleSide,
    uniforms:{...world.sea.u,stone:stone??{value:null}},
    defines:park?{CATALINA:1}:{},
    vertexShader:motion,
    fragmentShader:common+limestone+paint
  }))
  // Clear of the drop line, lobster den and seeded boulder crowns
  // in both levels of detail. Keep +Z facing the open channel.
  const x=park?1.42:1.78, z=park?-1.95:-.87
  patch.position.set(x,height(x,z)+(park ? .188 : .144),z)
  patch.rotation.y=park?-2.47:-1.24
  patch.name='California rockpool'
  patch.userData.sceneryMargin=.017
  world.scene.add(patch)
}

const motion=`
  uniform float t;
  attribute vec4 part;
  varying vec3 P,N,q;
  varying vec3 feature;
  void main(){
    feature=part.xyz;
    q=position;
    vec3 p=q;
    float m=abs(part.w), s=sign(part.w);
    if(m>4.5){
      feature.y=.1;
    }else if(m>3.5){
      p.x+=.0016*part.y*sin(2.61*t+301.*q.z);
      p.z+=.0018*part.y*cos(3.3*t+203.*q.x);
    }else if(m>2.5){
      float wave=sin(6.8*t+s);
      p.x+=s*.0034*wave*part.y;
      p.y+=.0017*wave*part.y;
    }else if(m>.5){
      float wrist=smoothstep(.06,.093,q.z+.009*s);
      float phase=t*(1.8+.37*s)+1.91*s;
      p.y+=.0053*wrist*sin(phase);
      p.z+=.004*wrist*cos(phase*1.14);
      if(m>1.5) p.y-=.009*part.y*pow(.5+.5*sin(phase*1.47),3.);
    }
    P=(modelMatrix*vec4(p,1.)).xyz;
    N=mat3(modelMatrix)*normal;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }`

const paint=`
  varying vec3 P,N,q;
  varying vec3 feature;
  float shade(vec2 center,vec2 size){
    vec2 d=(q.xz-center)/size;
    return 1.-.63*(1.-smoothstep(.18,1.24,length(d)));
  }
  void main(){
    vec3 eye=normalize(cameraPosition-P),n=normalize(N);
    if(dot(n,eye)<0.)n=-n;
    float k=feature.x, f=feature.y;
    vec2 uv=q.xz+q.y*vec2(.32,-.79);
    vec2 across=q.zy+q.x*vec2(.36,.63);
    float grain=.57*noise(uv*1057.)+.43*noise(across*1306.);
    float speck=.53*noise(uv*251.+.33*grain)+.47*noise(across*316.+.24*grain);
    float broad=.61*noise(uv*39.+.32*speck)+.39*noise(across*51.+.19*speck);
    vec3 c;
    float gloss=.062, power=25.;
    if(k<.5){
      vec3 stoneColor=stoneAlbedo(q*3.36,n);
      float moss=noise(uv*19.+.21*speck);
      c=mix(vec3(.142,.122,.123),vec3(.266,.333,.201),moss);
      c=mix(c,vec3(.343,.196,.215),smoothstep(.52,.69,.54*broad+.34*(1.-moss)+.12*grain));
      c*=.85*(.354+2.1*stoneColor.g)*(.43+.74*speck+.24*grain)*(.73+.39*noise(across*87.));
      c+=vec3(.22,.141,.114)*smoothstep(.65,.82,speck)*smoothstep(.33,.53,broad);
      c*=.78+.22*smoothstep(.128,.191,length(q.xz*vec2(.91,1.29)));
      c*=shade(vec2(0.,.01),vec2(.129,.081))*shade(vec2(-.087,.103),vec2(.078,.057))*shade(vec2(.083,.089),vec2(.076,.049));
      c*=shade(vec2(-.278,-.078),vec2(.099))*shade(vec2(.239,.141),vec2(.087));
      #ifdef CATALINA
      c*=shade(vec2(.22,-.154),vec2(.091))*shade(vec2(.314,-.019),vec2(.053));
      c*=shade(vec2(-.101,-.207),vec2(.046));
      #endif
      c*=1.-.84*smoothstep(.68,.84,f);
      gloss=.021;
    }else if(k<8.5){
      // Granulated shield, brighter incised facets at the front margin,
      // enamel-like dark fingers and the polished eye on a short stalk.
      float pigment=.34*broad+.38*speck+.28*grain;
      vec3 russet=mix(vec3(.31,.11,.051),vec3(.824,.442,.161),pigment);
      vec3 ivory=vec3(.89,.676,.407);
      c=russet;
      if(k<1.5){
        float lobes=cos(186.*abs(q.x)-33.*q.z+sin(q.z*91.)*2.36);
        c*=.78+.16*lobes+.21*grain;
        c=mix(c,ivory,smoothstep(.615,.71,pigment)*.66+.56*smoothstep(.946,.997,f));
        c*=1.-.54*smoothstep(.72,.86,speck);
      }else if(k<2.5){
        float dots=smoothstep(.73,.83,speck);
        c=mix(ivory,vec3(.58,.14,.061),dots);
        c*=.38+.28*grain;
      }else if(k<4.5){
        c=mix(russet,ivory,.7*smoothstep(.73,1.,abs(feature.z))+.23*f);
        c*=.72+.43*grain;
        if(k<3.5) c*=.63+.37*smoothstep(.04,.12,f);
        gloss=.13;
      }else if(k<5.5){
        c=mix(ivory,vec3(.052,.031,.034),smoothstep(.04,.26,f+.073*speck));
        gloss=.24;power=39.;
        c+=vec3(.014,.019,.029)*smoothstep(.38,.79,n.y);
      }else if(k<6.5)c=ivory;
      else if(k<7.5){c=vec3(.019,.015,.016);gloss=.85;power=47.;}
      else c=mix(ivory,russet,.41+.38*sin(29.*f));
      c*=.68+.32*smoothstep(.0,.062,q.y)+.15*grain;
    }else if(k<10.5){
      // Tiled, crescent-like ossicles and scattered pores stand out on
      // the thicker orange disc. The smaller star has a mottled dorsum.
      vec2 p=uv*429.+.49*vec2(speck,broad)+.094*grain;
      p.x+=.5*mod(floor(p.y),2.);
      vec2 cell=fract(p)-.5;
      float lip=length(vec2(cell.x,cell.y+.42*cell.x*cell.x));
      float tiles=1.-smoothstep(.29,.51,lip);
      float ocelli=hash(floor(p));
      float detail=1.-smoothstep(.6,1.31,length(fwidth(p)));
      c=k<9.5 ? mix(vec3(.731,.114,.036),vec3(1.,.517,.083),.48*broad+.52*speck)
                : mix(vec3(.463,.136,.19),vec3(.967,.662,.372),smoothstep(.28,.71,.54*broad+.46*speck));
      c*=.73+.46*grain+detail*(.43*tiles-.32+.17*ocelli);
      c+=.21*smoothstep(.71,.9,speck);
      c*=1.-.48*smoothstep(.87,1.,f);
      gloss=.036;
    }else if(k<11.5)c=vec3(.962,.719,.443)*(.74+.36*grain);
    else{
      float striation=smoothstep(.23,.96,feature.z);
      c=k<12.5 ? mix(vec3(.108,.031,.17),vec3(.545,.303,.83),f)
               : mix(vec3(.152,.014,.068),vec3(.873,.135,.157),f);
      float mottling=.37+.72*speck+.47*grain;
      c*=mix(.26+.72*speck,.62+.39*speck+.19*striation,smoothstep(.08,.4,f))*mottling;
      c+=vec3(.47,.27,.22)*smoothstep(.71,.87,grain)*(1.-smoothstep(.09,.27,f));
      c+=vec3(.167,.108,.091)*smoothstep(.86,.99,f);
      gloss=.087;
    }
    vec3 key=normalize(vec3(-.42,.86,.32));
    float flash=pow(max(0.,dot(n,normalize(key+eye))),power);
    float light=.47+.515*max(0.,dot(n,key))+.345*caustic(P);
    float fill=max(1.-smoothstep(.56,2.19,distance(P,cameraPosition)),lamp(P));
    vec3 color=mix(vec3(.431,.798,.854),vec3(.894,.915,.984),fill);
    float sky=1.-.82*dusk;
    c=(c*light*color+flash*gloss)*max(sky,lamp(P));
    gl_FragColor=vec4(fogMix(c,P),1.);
  }`
