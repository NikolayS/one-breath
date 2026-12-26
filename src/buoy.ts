import * as T from 'three'
import { siteName } from './address.ts'
import { common, vertex, vec, mesh, cyl, group, line, ell, V, connect } from './ocean.ts'
import { asset } from './media.ts'
import { batch } from './hardware.ts'
import { smooth } from './engine.ts'
import { floatCover, coreFloat, coreSection, trainingTube } from './float-fit.ts'

// Printed detail is shared around the four panels of the cover. The weave
// is filtered independently so it does not shimmer in the chase camera.
function printing(compact) {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  // Keep the same two curves as the menu. Each texel spans more
  // fabric vertically than horizontally, so pre-stretch the print.
  const print = new T.CanvasTexture(canvas)
  const mark = document.querySelector<HTMLImageElement>('.logo img') || new Image()
  const paint = () => {
    ctx.font = '800 ' + (compact ? 32 : 52) + 'px Manrope, Arial, sans-serif'
    const width = Math.min(compact ? 306 : 387, ctx.measureText('ONE BREATH').width)
    const h = compact ? 32 : 49
    const w = h * (compact ? 2.38 : 1.94)
    const left = 512 - (width + 15 + w) / 2
    ctx.drawImage(mark, left, compact ? 475 : 433, w, h)
    ctx.fillText('ONE BREATH', left + w + 15 + width / 2, compact ? 502 : 477, width)
    // The low cover has no dry room under the name. There it goes beside it.
    ctx.font = '700 ' + (compact ? 25 : 26) + 'px Manrope, Arial, sans-serif'
    ctx.fillText(siteName, compact ? 128 : 512, compact ? 501 : 505)
    print.needsUpdate = true
  }
  if (!mark.src) mark.src = asset('assets/mark.svg')
  if (mark.complete && mark.naturalWidth) paint()
  else mark.addEventListener('load', paint, { once: true })
  if (compact) {
    for (const y of [22, 468]) {
      ctx.fillRect(0, y, 1024, 3)
      for (let x=0;x<1024;x+=14) ctx.fillRect(x,y+5,9,1)
    }
  } else {
    ctx.fillRect(0, 411, 1024, 4)
    ctx.fillRect(0, 422, 1024, 1.6)
    for (let j = 0; j < 1024; j += 16) ctx.fillRect(j, 416, 10, 1.2)
    // Carrying webbing and double stitching where the grab line attaches.
    for (const x of [0, 1024]) {
      ctx.fillRect(x - 30, 0, 60, 512)
      for (const s of [-1, 1]) {
        ctx.fillRect(x + 35 * s, 0, 2, 512)
        for (let j = 0; j < 512; j += 8) ctx.fillRect(x + 43 * s, j, 1.6, 5)
      }
    }
  }
  print.wrapS = T.RepeatWrapping
  print.anisotropy = 4
  return print
}

const nylon =
  common +
  `
varying vec3 P,N;
varying vec2 vUv;
uniform vec3 colour,palm,watch,pads[5];
uniform sampler2D printTex;
void main(){
 vec3 n=normalize(N),v=normalize(cameraPosition-P),l=normalize(vec3(-.42,.83,.43));
 vec2 p=vec2(vUv.x*4.,vUv.y);
 // Shift the lettering on the grip panel clear of the rubber patch.
 // Keep webbing, stitching and the other three panels registered.
 float u=fract(-p.x);
 #ifndef COMPACT
 if(p.x>3. && p.y>.84 && u>.066 && u<.94)u=max(.065,u-.204);
 #endif
 float ink=texture2D(printTex,vec2(u,1.-p.y)).a;
 vec2 fil=vUv*vec2(1792.,448.);
 float close=1.-smoothstep(.21,.73,length(fwidth(fil)));
 float weave=sin(6.28318*fil.x)*sin(6.28318*fil.y);
 float crumple=noise(p*vec2(62.,32.))*.034+.015*weave*close;
 float join=abs(fract(vUv.x*4.+.5)-.5);
 float crease=exp(-max(join-.033,0.)*28.)*.21;
 vec3 coat=mix(colour,vec3(.021,.058,.091),ink);
 float softLight=.51+.37*max(0.,dot(n,l))+.103*n.y;
 float glint=pow(max(0.,dot(n,normalize(v+l))),21.);
 float edge=pow(1.-abs(dot(v,n)),3.);
 vec3 result=coat*(.31+softLight+crumple-crease);
 result+=vec3(.83,.91,.99)*(.19*glint+.115*edge+crumple);
 // Contact shadow from the palm and forearm on the woven cover.
 vec3 arm=watch-palm;
 vec3 delta=P-palm;
 float alongArm=clamp(dot(delta,arm)/max(.0001,dot(arm,arm)),0.,1.);
 vec3 offset=delta-alongArm*arm;
 offset.y*=.69;
 float shadow=.69*exp(-dot(offset,offset)*546.);
 if(dot(delta,delta)<.0225){
   float nearest=1.;
   for(int i=0;i<5;i++){
     // Feather each pad's shadow back toward the palm.
     vec3 d=P-pads[i];
     vec3 along=palm-pads[i];
     d-=along*clamp(dot(d,along)/max(.0001,dot(along,along)),0.,.58);
     nearest=min(nearest,dot(d,d));
   }
   shadow=max(shadow,.94*exp(-nearest*3650.)*(1.-smoothstep(.013,.0225,dot(delta,delta))));
 }
 float seam=1.-smoothstep(.015,.072,P.y);
 result*=1.-.75*shadow-.17*seam;
 result=mix(result,result*vec3(.58,.82,.90)+.28*caustic(P)*vec3(.63,.92,1.),smoothstep(.0,.115,-P.y));
 // The wet contact band catches grazing rays and breaks the seam.
 if(cameraPosition.y<0. && P.y>.0){
   float cap=sin(27.*P.x+21.*P.z-5.*t)+.52*sin(58.*P.x-19.*P.z+7.*t);
   float level=P.y-.046+.011*cap;
   float wet=smoothstep(-.027,.014,level)*smoothstep(.02,.115,-cameraPosition.y);
   result=mix(result,result*vec3(.58,.69,.71)+tint*.13,wet);
 }
 gl_FragColor=vec4(fogMix(result*(1.-.47*dusk),P),1.);
}`

// The grippy section follows both curvatures of the tube. Thicker beneath
// the palm, it tapers away just before the fingertips curl over the rim.
export function palmRestGeometry() {
  const g = new T.PlaneGeometry(1, 1, 28, 24)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2
    const v = p.getY(i) * 2
    const a = 2.119 - u * 0.126 * (1 - 0.11 * v ** 4)
    const b = 0.808 + v * 0.372 * (1 - 0.14 * u ** 4)
    const edge = Math.max(0, 1 - (u ** 6 + v ** 6))
    // Taper the ridges under the first knuckles and cut the thumb side
    // back so the thumb can rest against the tube alongside the pad.
    const support = smooth((v + 0.805) / 0.96)
    const thumb = smooth((u - 0.38) / 0.39) * (1 - smooth((v + 0.25) / 0.52))
    const ridge = 0.009 - 0.0011 * Math.cos(28 * v)
    const r = 0.153 + ridge * Math.sqrt(edge) * support * (1 - thumb)
    const radius = 0.465 + r * Math.sin(b)
    p.setXYZ(i, radius * Math.sin(a), 0.014 + r * Math.cos(b), radius * Math.cos(a))
  }
  g.computeVertexNormals()
  return g
}
export function coreShell(dimensions = coreFloat) {
  const g = new T.TorusGeometry(.30,.05,48,96)
  const {position:p,normal:n} = g.attributes
  for (let j=0;j<=48;j++){
    const b=j*Math.PI/24
    const [r,h]=coreSection(b, dimensions)
    const [x1,y1]=coreSection(b-.001, dimensions),[x2,y2]=coreSection(b+.001, dimensions)
    const nv=V(y2-y1,x1-x2,0).normalize()
    for(let i=0;i<=96;i++){
      const a=i*Math.PI/48,k=j*97+i
      p.setXYZ(k,r*Math.cos(a),r*Math.sin(a),h)
      n.setXYZ(k,nv.x*Math.cos(a),nv.x*Math.sin(a),nv.y)
    }
  }
  return g
}

export function coreFittings(float, fittings, black, metal, sea, dimensions = coreFloat) {
  const {outer,inner,handles,drains}=dimensions
  const centre = (outer + inner) / 4
  const polar = (a,r,y): [number, number, number] => [r*Math.sin(a), y, r*Math.cos(a)]
  for(let i=0;i<handles;i++){
    // The palm lands on the clear segment between two handle roots.
    const a=2.14+(i+.5)*Math.PI*2/handles
    const grip=Array.from({length:13},(_,j)=>{
      const u=j/12
      return polar(a+(handles === 6 ? .54 : .36)*(u-.5),centre+.004,.111+.033*Math.sin(Math.PI*u)**.66)
    })
    line(fittings,black,.009,grip,14,7)
    for(const end of [grip[0],grip.at(-1)]){
      ell(fittings,black,...end,.021,.007,.017,10)
    }
  }
  for(let i=0;i<drains;i++){
    const a=i*2*Math.PI/drains
    const hole=polar(a,outer/2-.001,-.041)
    const grommet=mesh(fittings,new T.TorusGeometry(.007,.0017,5,10),metal,...hole)
    grommet.rotation.set(.13,a,0,'YXZ')
    ell(fittings,black,...hole,.0065,.0065,.002,8).quaternion.copy(grommet.quaternion)
  }
  // Radius-dependent antialiasing keeps the woven compartment from
  // shimmering when the swimmer moves several metres away.
  const net=sea.studioNet || new T.ShaderMaterial({
    uniforms:sea.u, vertexShader:vertex,side:T.DoubleSide,
    fragmentShader: common + `
      varying vec3 P;
      varying vec2 vUv;
      void main(){
        vec2 cell=(vUv-.5)*106.;
        vec2 grid=abs(fract(cell)-.5);
        float detail=1.-smoothstep(.2,.67,length(fwidth(cell)));
        if(detail>.5 && max(grid.x,grid.y)<.265)discard;
        float thread=detail*smoothstep(.24,.44,max(grid.x,grid.y));
        vec3 c=vec3(.044,.073,.089)*(.76+.4*thread+.55*noise(cell*.12));
        gl_FragColor=vec4(fogMix(c*(1.-.56*dusk),P),1.);
      }`,
  })
  const bag=mesh(float,new T.CircleGeometry(inner/2+.003,64),net,0,.064,0)
  bag.rotation.x=-Math.PI/2
  mesh(fittings,new T.TorusGeometry(inner/2,.007,6,64),black,0,.064,0).rotation.x=Math.PI/2
  line(fittings,black,.005,[[.181,.068,-.163],[.154,.069,-.145],[.149,.069,-.157]]
    .map(([x,y,z])=>[x*inner/.5,y,z*inner/.5]),6,6)
  line(fittings,metal,.004,[[-.023,-.082,0],[-.023,-.117,0],[0,-.128,0],[.023,-.117,0],[.023,-.082,0]],15,7)
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2
    connect(cyl(fittings,black,0,0,0,.012,1,.012,6),V(...polar(a,centre-.012,-.077)),V(0,-.09,0))
  }
}
export function flotation(r, world, black, metal) {
  const { sea, dive: d } = world
  const float = (world.buoy = group(r))
  const palm = (world.palm = V()),
    pads = (world.fingerPads = Array.from({ length: 5 }, () => V())),
    watch = (world.watch = V())
  const compact = floatCover(d.gear)
  const cover = new T.ShaderMaterial({
    defines: compact ? {COMPACT:1} : {},
    uniforms: {
      ...sea.u,
      palm: { value: palm },
      pads: { value: pads },
      watch: { value: watch },
      colour: { value: vec(d.gear.buoy || 0xff5527) },
      printTex: { value: printing(compact) },
    },
    vertexShader: vertex,
    fragmentShader: nylon,
  })
  const skin = mesh(float, compact ? coreShell(compact) : new T.TorusGeometry(...trainingTube, ...world.low ? [20, 56] as const : [40, 96] as const), cover, 0, 0.014, 0)
  skin.rotation.x = Math.PI / 2
  const fittings = group(float)
  if(compact){
    coreFittings(float,fittings,black,metal,sea,compact)
    batch(fittings,sea)
    return
  }
  mesh(fittings, palmRestGeometry(), black)
  const lashings = group(r)
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI * 0.5
    const w = group(fittings, Math.cos(a) * 0.465, 0, Math.sin(a) * 0.465)
    w.rotation.y = -a
    const band = cyl(w, black, 0, 0.014, 0, 0.156, 0.043, 0.156, 40)
    band.rotation.x = Math.PI / 2
    // Webbing holds the straight leg of the D-ring. Let the curved section
    // lie down over the outside wall under its own weight.
    const point = (b, z, r = 0.161) => [r * Math.sin(b), 0.014 + r * Math.cos(b), z]
    const ring = [point(0.78, -0.023)]
    for (let j = 0; j <= 12; j++) {
      const phi = (Math.PI * j) / 12
      ring.push(point(0.93 + 0.137 * Math.sin(phi), -0.023 * Math.cos(phi)))
    }
    ring.push(point(0.78, 0.023))
    line(w, metal, 0.0035, ring, 22, 7)
    line(w, black, 0.006, [point(0.78,-0.024), point(0.78,0), point(0.78,0.024)], 5, 7)
    connect(cyl(lashings, black, 0, 0, 0, 0.009, 1), w.position, V(0, -0.52, 0))
  }
  for (const side of [-1, 1]) {
    const grip: [number, number, number][] = []
    for (let j = 0; j < 16; j++) {
      const f = j / 15,
        a = side * (0.48 + 0.54 * f)
      grip.push([0.475 * Math.sin(a), 0.155 + 0.036 * Math.sin(f * Math.PI), 0.475 * Math.cos(a)])
    }
    line(fittings, black, 0.0135, grip, 18, 8)
    for (const p of [grip[0], grip.at(-1)]) {
      ell(fittings, black, ...p, 0.034, 0.019, 0.034, 12)
      ell(fittings, metal, p[0], p[1] + 0.019, p[2], 0.008, 0.003, 0.008, 8)
    }
  }
  // One draw each for the fittings and for the load-bearing lines.
  batch(fittings, sea)
  batch(lashings, sea)
}
