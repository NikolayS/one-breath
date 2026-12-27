// Compare the playable and photographic Triakis meshes in metres.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import * as T from 'three'
import { leopardShark } from '../src/leopard-shark.ts'
import { drawCoat, chart } from '../src/leopard-coat.ts'
import { bottom, shoreDepth } from '../src/habitat.ts'
import { Sea } from '../src/ocean.ts'
import { animalSize, shoreAnimals, wildlife } from '../src/wildlife.ts'

const { sin, cos, exp, max, abs, sign } = Math
const step = T.MathUtils.smoothstep
// The deformation in the vertex program, for one rest vertex in body space.
// This hand copy matched the GPU within .001 mm at the pectorals and
// .01 mm overall in spot checks. `program` catches changes to the shader.
const program = '3232548cb61a'
export function pose(g: T.BufferGeometry, u: Record<string,{value:number}>, i: number, out: T.Vector3) {
  const { position, part, section, girth } = g.attributes
  const [beat,power,trim,turn,forage,breath] = ['beat','power','trim','turn','forage','breath'].map(k=>u[k].value)
  const x=position.getX(i), y=position.getY(i), z=position.getZ(i), kind=part.getX(i), level=section.getX(i)
  let py=y, pz=z
  if (kind===1) {
    const reach=level< -3 ? .62*(-4-level) : 2.7*level
    pz+=(level< -3 ? .052 : .046)*power*cos(beat+3.84*x-.35)*reach*abs(reach)
  }
  if (kind===2) {
    const span=step(abs(z),.10,.47), a=trim*step(abs(z),.117,.46)*(x>=-.1?1:0), chord=girth.getX(i)*(1-level**3)
    const load=power*span*span*(.70+.30*(1-chord))*(x>=-.1 ? 1-abs(u.dihedral.value) : 1)
    py+=z*a+load*(.034*sin(beat*.52+5*x+1.1*chord)+.012*sin(beat+2*chord))+.020*span**3
    if (x>=-.1) {
      const angle=u.dihedral.value*step(abs(z),.105,.22)*(1-.5*chord*(1-level))
      const width=(abs(pz)-.12)*.535, height=(py+.135)*.471
      pz=sign(z)*(.12+(width*cos(angle)-height*sin(angle))/.535)
      py=-.135+(width*sin(angle)+height*cos(angle))/.471
    }
  }
  if (kind===0) pz+=.0032*breath*sign(pz)*exp(-(((x-.45)/.080)**2)-((level+.35)/.45)**2)
  const angle=(at: number) => {
    const q=Math.min(1,max(0,(.39-at)/1.98))
    return power*(.066+q*(.80+.46*q))*sin(beat+3.84*Math.min(at,.39))+turn*q
  }
  const dx=(x-.39)/5
  let sx=.39, sz=0
  for (let k=0;k<5;k++) { const a=angle(.39+(k+.5)*dx); sx+=dx*cos(a); sz+=dx*sin(a) }
  const a=angle(x), nose=max(0,x-.30)
  return out.set(sx-sin(a)*pz, py-forage*(.080*(x-.08)+.070*nose*nose), sz+cos(a)*pz)
}
if (import.meta.main) {

for (const low of [true, false]) {
  const root = new T.Group()
  const cast = new T.Vector4()
  const swim = leopardShark({low, sea:{u:{}}, sharkCast:[cast]},root)
  const skin = root.children[0]
  assert(root.children.length===1 && skin instanceof T.Mesh)
  const g = skin.geometry
  const {position,part,section,normal}=g.attributes
  const bounds = new T.Box3().setFromObject(root).getSize(new T.Vector3())
  assert(Math.abs(bounds.x-animalSize('Leopard shark').length)<.02)
  assert(bounds.z>.48 && bounds.z<.51)
  assert.equal(position.count,section.count)
  assert.equal(position.count,part.count)
  assert(g.index.count/3 <= (low?2300:7000))
  // Only outward faces are drawn, so every shell has to be wound outwards.
  // A mirrored fin wound the other way would vanish.
  assert.equal(skin.material.side, T.FrontSide)
  const volume=new Map<string,number>(), corner=[new T.Vector3(),new T.Vector3(),new T.Vector3()]
  for (let i=0;i<g.index.count;i+=3) {
    const ids=[0,1,2].map(k=>g.index.getX(i+k))
    corner.forEach((v,k)=>v.fromBufferAttribute(position,ids[k]))
    const key=part.getX(ids[0])+(corner[0].z<0?'left':'right')
    volume.set(key,(volume.get(key)??0)+corner[0].dot(corner[1].clone().cross(corner[2])))
  }
  for (const [key,v] of volume) assert(v>0,'inside-out '+key)
  for (const v of [position,section,part,normal]) assert(v.array.every(Number.isFinite))
  const digest=createHash('sha1').update(skin.material.vertexShader.replace(/\/\/.*|\s+/g,'')).digest('hex').slice(0,12)
  assert.equal(digest, program, 'the vertex program changed: update pose() to match')

  // Paired pectorals, two dorsals and the taller upper caudal lobe.
  let left=0,right=0,first=0,second=0,upper=0,lower=0
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i), y=position.getY(i), z=position.getZ(i)
    if (part.getX(i)===2 && x>-.3) {
      left=Math.min(left,z)
      right=Math.max(right,z)
    }
    if (part.getX(i)!==1) continue
    if (x< -1) {
      upper=Math.max(upper,y)
      lower=Math.min(lower,y)
    } else if (x<-.5) second=Math.max(second,y)
    else first=Math.max(first,y)
  }
  assert(left<-.44 && Math.abs(left+right)<1e-4)
  assert(first>second && second>.21 && upper>1.1*-lower && lower<-.15)

  // Landmarks as a fraction of total length, measured from the two reference
  // photographs in profile. Snout tip at 0, tail tip at 1.
  const near=(value: number,target: number,margin: number,label: string) =>
    assert(Math.abs(value-target)<margin, `${label} ${value.toFixed(3)}, expected ${target}`)
  let snout=-9, end=9, eye=0, eyes=0
  for (let i=0;i<position.count;i++) {
    const x=position.getX(i)
    snout=Math.max(snout,x)
    end=Math.min(end,x)
    if (part.getX(i)===3) { eye+=x; eyes++ }
  }
  const along=(x: number) => (snout-x)/(snout-end)
  const pick=(test: (x: number,y: number,z: number,level: number,kind: number)=>boolean) => {
    const found: T.Vector3[]=[]
    for (let i=0;i<position.count;i++) {
      const p=new T.Vector3().fromBufferAttribute(position,i)
      if (test(p.x,p.y,p.z,section.getX(i),part.getX(i))) found.push(p)
    }
    assert(found.length>1)
    return found
  }
  near(along(eye/eyes),.055,.012,'eye')
  const front=pick((x,_y,_z,level,kind)=>kind===1 && x>-.4 && level>0 && level<.05)
  near(along(Math.max(...front.map(p=>p.x))),.305,.03,'first dorsal origin')
  const apex=pick((x,y,_z,_l,kind)=>kind===1 && x>-.4 && y>first-.01)
  near(along(apex[0].x),.40,.03,'first dorsal apex')
  const lobe=pick((x,y,_z,level,kind)=>kind===1 && x< -1 && level< -3 && y<lower+.01)
  near(along(lobe[0].x),.835,.025,'ventral caudal lobe')
  // The head is a level wedge as deep as it is long ahead of the eye, and
  // the snout ends on a line with the eye instead of drooping below it.
  const eyeball=pick((_x,_y,z,_l,kind)=>kind===3 && z>0)
  const reach=(p: T.Vector3[],k: 'x'|'y') => Math.max(...p.map(v=>v[k]))-Math.min(...p.map(v=>v[k]))
  const sight=eyeball.reduce((sum,p)=>sum+p.y,0)/eyeball.length
  const nose=pick((x,_y,_z,_l,kind)=>kind===0 && x>snout-.002)[0]
  near(nose.y,sight,.02,'snout against the eye line')
  const profile=(x: number,side: number) => {
    const line=pick((_x,_y,z,level,kind)=>kind===0 && Math.abs(z)<1e-4 && level*side>.9).sort((a,b)=>a.x-b.x)
    const k=line.findIndex(p=>p.x>x), a=line[k-1], b=line[k]
    return a.y+(b.y-a.y)*(x-a.x)/(b.x-a.x)
  }
  const deep=profile(eye/eyes,1)-profile(eye/eyes,-1)
  near(deep*.471/((snout-eye/eyes)*.64),1.02,.10,'head depth at the eye')
  // Seen from the side the eye is a rounded oval, not a slot.
  const almond=reach(eyeball,'x')*.64/(reach(eyeball,'y')*.471)
  assert(almond>1.05 && almond<1.6, 'eye shape '+almond)
  // The rear edge of a pectoral runs nearly square to the trunk.
  const rear=(from: number,to: number) => Math.min(...pick((x,_y,z,_l,kind)=>
    kind===2 && x>-.1 && z>from && z<to).map(p=>p.x))
  assert(Math.abs(rear(.2,.28)-rear(.38,.44))<.07, 'sickle-shaped pectoral')
  // Broad at half span, unlike the narrow fins of an open-water shark.
  const chord=pick((x,_y,z,_l,kind)=>kind===2 && x>-.1 && z>.26 && z<.34)
  const spread=Math.max(...chord.map(p=>p.x))-Math.min(...chord.map(p=>p.x))
  assert(spread>.15 && spread<.27, 'pectoral chord '+spread)
  // Its outline, seen through the camera fitted to the landmarks of the
  // profile photograph, against the points traced there. In photo pixels.
  const lens=new T.Vector3(0.2411,0.0304,0.7242), aim=new T.Vector3(-0.1366,-0.1584,0.0054), focal=371.2
  const facing=new T.Quaternion().setFromAxisAngle(aim.clone().normalize(),aim.length())
  const edge=(c: number) => {
    const line: {level: number, at: T.Vector2}[]=[]
    for (let i=0;i<position.count;i++) {
      if (part.getX(i)!==2 || position.getX(i)<-.1 || position.getZ(i)<0 || Math.abs(g.attributes.girth.getX(i)-c)>1e-5) continue
      const p=new T.Vector3().fromBufferAttribute(position,i).multiply(new T.Vector3(.64,.471,.535)).sub(lens).applyQuaternion(facing)
      line.push({level:section.getX(i),at:new T.Vector2(412.5-focal*p.x/p.z,275+focal*p.y/p.z)})
    }
    return line.sort((p,q)=>p.level-q.level).map(p=>p.at)
  }
  const off=(line: T.Vector2[],traced: number[][]) => traced.map(([x,y]) => {
    let best=1e9
    for (let i=1;i<line.length;i++) {
      const p=new T.Vector2(x,y).sub(line[i-1]), d=line[i].clone().sub(line[i-1])
      best=Math.min(best,p.distanceTo(d.multiplyScalar(Math.max(0,Math.min(1,p.dot(d)/Math.max(1e-9,d.lengthSq()))))))
    }
    return best
  })
  const errors=[...off(edge(1),[[480,394],[460,406],[440,422],[420,437],[400,449],[380,457]]),
    ...off(edge(-1),[[388,378],[386,398],[380,420],[366,444],[355,460]])]
  const mean=errors.reduce((sum,e)=>sum+e,0)/errors.length
  assert(mean<4, `pectoral outline ${mean.toFixed(1)} px from the photograph`)
  // The web narrows to a notch ahead of a deeper terminal lobe.
  const web=(from: number,to: number) => {
    const strip=pick((x,_y,_z,level,kind)=>kind===1 && level< -3 && x<from && x>to)
    return Math.max(...strip.map(p=>p.y))-Math.min(...strip.map(p=>p.y))
  }
  assert(web(-1.50,-1.57)>web(-1.42,-1.47), 'missing terminal lobe')

  // The leading and trailing edges meet at the tip of a pectoral. They have
  // to move together there, or the tip flares into a fishtail.
  const tip: number[]=[]
  for (let i=0;i<position.count;i++)
    if (part.getX(i)===2 && position.getX(i)>-.1 && position.getZ(i)>(low?.43:.444) && position.getZ(i)<.462) tip.push(i)
  assert(tip.length>4)
  let flare=0
  const v=new T.Vector3(), motion=skin.material.uniforms as Record<string,{value:number}>
  for (const pitch of [-.15,0,.15]) for (let t=0;t<9;t+=.11) {
    root.rotation.z=pitch
    swim(t,.1*sin(t))
    const heights=tip.map(i=>pose(g,motion,i,v).y*.471)
    flare=Math.max(flare,Math.max(...heights)-Math.min(...heights))
  }
  assert(flare<.012, `pectoral tip flares ${(flare*100).toFixed(1)} cm`)

  // Both tips pitch down on a rise and flatten on a dive. The paired
  // fins hinge at the shoulder, keeping the same reach. Hold the rest
  // of the stroke fixed to distinguish this from a simple bank.
  const stroke=(pitch: number) => {
    root.rotation.z=pitch
    swim(5,0)
    const result: T.Vector3[]=[]
    for (let i=0;i<position.count;i++)
      if (part.getX(i)===2 && position.getX(i)>-.1 && section.getX(i)===1)
        result.push(pose(g,motion,i,new T.Vector3()).multiply(root.scale))
    return result
  }
  const rise=stroke(.15), sink=stroke(-.15), level=stroke(0)
  assert(level.some(p=>p.z<0) && level.some(p=>p.z>0))
  for (const [i,p] of level.entries()) {
    assert(rise[i].y<p.y-.03 && sink[i].y>p.y+.03)
    assert(abs(rise[i].z)<abs(p.z) && abs(sink[i].z)>abs(p.z))
  }

  const values = () => ['beat','power','turn','trim'].map(key=>skin.material.uniforms[key].value)
  swim(5,.18)
  const saved = values(), shadow = cast.clone()
  assert.equal(cast.w,1)
  assert(cast.toArray().every(Number.isFinite))
  swim(5,.18,.9)
  assert(values()[1]>saved[1])
  swim(18,-.17)
  assert(values()[2]*saved[2]<0)
  assert(Math.abs(cast.z-shadow.z)>.002)
  swim(5,.18)
  assert.deepEqual(values(),saved)
  assert.deepEqual(cast,shadow)
  console.log('Leopard shark',low?'low':'high',bounds.toArray(),g.index.count/3,'triangles')
}

// Saddles, blotches and packed spots of each animal.
const coats = [0,1].map(i => drawCoat(i,false))
assert(coats[0].data.some((v,i)=>v!==coats[1].data[i]), 'two animals with the same coat')
assert.deepEqual(drawCoat(0,false).data, coats[0].data)
for (const {data,columns,rows} of coats) {
  const at=(x: number,v: number,k: number) => data[4*(Math.floor(v/chart.height*rows)*columns+Math.floor((x*.64-chart.left)/chart.width*columns))+k]>127
  const bars=(v: number) => {
    let n=0
    for (let x=-.98,last=false;x<.62;x+=.004) { const now=at(x,v,0); if (now&&!last) n++; last=now }
    return n
  }
  // The ridge carries the saddles, continued into both dorsal fins.
  assert(bars(chart.ridge)>=9 && bars(chart.ridge)<=11, 'saddles '+bars(chart.ridge))
  assert(at(.02,chart.fin+.03,0) && at(-.64,chart.fin+.02,0), 'no saddle on a dorsal fin')
  // Bars and the spotted gaps between them take nearly equal shares.
  let ridge=0, n=0
  for (let x=-.95;x<.62;x+=.002) { ridge+=Number(at(x,chart.ridge,0)); n++ }
  assert(ridge/n>.36 && ridge/n<.54, 'saddles cover '+ridge/n)
  let spots=0, clipped=0, covered=0, flank=0
  for (let s=.01;s<.125;s+=.002) for (const side of [-1,1]) for (let x=-.35,last=false;x<.35;x+=.002) {
    const spot=at(x,chart.ridge+side*s,1), saddle=at(x,chart.ridge+side*s,0)
    if (spot&&!last) spots++
    if (spot&&saddle) clipped++
    if (spot||saddle) covered++
    last=spot
    flank++
  }
  // Dense, but always parted by the pale net and never cut by a saddle.
  assert(spots>500, 'sparse spots '+spots)
  assert(clipped/flank<.004, 'spots under saddles '+clipped/flank)
  assert(covered/flank>.52 && covered/flank<.80, 'no pale net '+covered/flank)
}

// Sweep the posed mesh along both routes. The snout, pectorals and lower
// tail lobe stay off the sand through every beat, bank and search.
for (const target of [0,10,15]) {
  const sea = Object.create(Sea.prototype)
  sea.mats = new Map()
  sea.u = {}
  const world = {
    scene: new T.Scene(), sea, low: true, dive: { target }, zone: 3,
    shadows: Array.from({ length: 4 }, () => new T.Vector3()),
    sandHeading: Array.from({ length: 4 }, () => new T.Vector2()),
    swim: (_t: number, _d?: number) => {},
  }
  if (!target) wildlife(world)
  const update = target ? shoreAnimals(world) : world.swim
  const roots = (target ? world.scene.getObjectsByProperty('name','Leopard shark') :
    world.scene.children.slice(0,1)) as T.Group[]
  assert.equal(roots.length, target ? 2 : 1)
  // The charted slope is faceted. No facet edge may jerk the animal round.
  let snap=0
  const before=roots.map(()=>new T.Quaternion())
  for (let i=0;i<150*60;i++) {
    update(i/60,target)
    roots.forEach((root,k) => {
      if (i) snap=Math.max(snap,root.quaternion.angleTo(before[k])*60*180/Math.PI)
      before[k].copy(root.quaternion)
    })
  }
  assert(snap<45, `route ${target}: turns at ${snap.toFixed(0)} degrees a second`)
  let least=9, mean=0, n=0
  const p=new T.Vector3()
  for (let t=0;t<150;t+=.31) {
    update(t,target)
    roots.forEach(root => {
      root.updateMatrixWorld(true)
      const body=root.children[0] as T.Mesh<T.BufferGeometry,T.ShaderMaterial>, g=body.geometry
      const { position }=g.attributes
      let low=9
      for (let i=0;i<position.count;i++) {
        if (position.getY(i)>-.04) continue
        pose(g,body.material.uniforms as Record<string,{value:number}>,i,p).applyMatrix4(body.matrixWorld)
        low=Math.min(low,p.y+(target ? shoreDepth(p.x,p.z,target) : bottom(p.x,p.z,3)))
      }
      least=Math.min(least,low)
      mean+=low
      n++
    })
  }
  assert(least>.02, `route ${target}: shark ${(least*100).toFixed(1)} cm from the sand`)
  assert(mean/n<.24, 'not hunting close to the sand')
  // Beyond its range the animal is hidden, and its shadow goes with it.
  if (target) {
    const cast=world.shadows.slice(0,2), aloft=() => cast.map((c,k)=>c.y-roots[k].position.y)
    assert(roots.every(r=>r.visible) && aloft().every(y=>y===0))
    update(20,target+30)
    assert(roots.every(r=>!r.visible) && aloft().every(y=>y>50), 'a hidden shark still casts a shadow')
  }
  console.log('Clearance at',target||'the photo swim',(least*100).toFixed(1),'cm least,',(100*mean/n).toFixed(1),'cm typical')
}
}
