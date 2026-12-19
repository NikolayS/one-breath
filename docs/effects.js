import * as T from './assets/three.module.min.js'
import { randGen } from './ocean.js'
// A short plume of air entrained by the entry, wall kick or break at the surface.
// Fixed seeds allow the particles to be reconstructed when scrubbing a replay.
export function entryCloud(world) {
  const n = world.low ? 65 : 173,
    points = new Float32Array(n * 3),
    rng = randGen(251)
  for (let i = 0; i < n; i++) {
    points[3 * i] = rng() * 2 - 1
    points[3 * i + 1] = rng()
    points[3 * i + 2] = rng() * 2 - 1
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(points, 3))
  const uniforms = {
    age: { value: 0 },
    kind: { value: 0 },
    sun: { value: 1 - world.sea.u.dusk.value * 0.68 },
    size: { value: 720 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
   uniform float age,kind,size;
   varying float amp;
   void main(){
     vec3 r=position;
     float rad=fract(r.y*61.42);
     float dt=age-r.y*.72;
     float age01=clamp(dt/2.6,0.,1.);
     vec3 p=vec3(r.x*(.18+age01*.43),-.13-.84*r.y,r.z*(.22+age01*.39));
     if(kind>0.5)p.z-=r.y*1.1;
     p.y+=dt*(.19+rad*.37);
     p.x+=.052*sin(6.*dt+r.z*19.);
     p.z+=.062*sin(dt*5.+r.x*11.);
     vec4 eye=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp((.007+.023*rad*rad)*size/max(.22,-eye.z),1.,24.);
     amp=smoothstep(.0,.09,dt)*(1.-smoothstep(.78,1.,age01))*(1.-smoothstep(-.16,.02,p.y))*(.46+.38*rad);
   }`,
    fragmentShader: `
   uniform float sun;varying float amp;
   void main(){
     vec2 uv=gl_PointCoord*2.-1.;
     float r=length(uv);
     float rim=smoothstep(.58,.92,r)*(1.-smoothstep(.91,1.,r));
     float glint=1.-smoothstep(.025,.37,length(uv-vec2(-.27,-.49)));
     float alpha=amp*(.82*rim+.95*glint+.044*(1.-smoothstep(.2,.91,r)));
     gl_FragColor=vec4(vec3(.62,.91,1.)*sun+glint*.36,alpha);
   }`,
  })
  const plume = new T.Points(geo, mat)
  plume.frustumCulled = false
  world.scene.add(plume)
  return (d) => {
    const atSurface = d.phase === 'protocol'
    const atWall = d.pool && d.laps > 0
    const time = atSurface ? 15 - d.deadline : atWall ? d.t - d.turnAt : d.t
    plume.visible = world.state.motion && !d.sta && time > 0 && time < 3.32
    if (!plume.visible) return
    uniforms.age.value = time
    uniforms.kind.value = +d.pool
    uniforms.size.value = world.renderer.domElement.height
    const root = world.player.root
    plume.position.set(
      atSurface ? root.position.x : d.pool ? 0 : 0.44,
      0,
      atSurface ? root.position.z : d.pool ? (d.laps % 2 ? 23.42 : -23.42) : -0.63,
    )
    plume.rotation.y = d.pool && d.laps % 2 === 0 ? Math.PI : 0
  }
}
