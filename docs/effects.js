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
     if(kind>0.5){
       // A submerged push stirs only a few flecks. Emit them from the
       // planted feet and let the expanding wake follow the extension.
       p.y=-1.08+r.z*.11-.095*r.y;
       p.z=-.025-.91*r.y*r.y+.075*r.x;
     }
     p.y+=dt*(.19+rad*.37);
     p.x+=.052*sin(6.*dt+r.z*19.);
     p.z+=.062*sin(dt*5.+r.x*11.);
     vec4 eye=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp((.007+.023*rad*rad)*size/max(.22,-eye.z),1.,24.);
     amp=smoothstep(.0,.09,dt)*(1.-smoothstep(.78,1.,age01))*(1.-smoothstep(-.16,.02,p.y))*(.46+.38*rad);
     if(kind>.5){
       float launch=1.-step(1.5,kind);
       gl_PointSize*=.48;
       amp*=step(rad,.085+.19*launch)*(.24+.27*launch)*(1.-smoothstep(.36,1.27,dt));
     }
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
    const push = d.pool && !atSurface
    const time = atSurface ? d.surfaceTime : push ? d.pushTime : d.t
    plume.visible = world.state.motion && !d.sta && time > 0 && time < (push ? 2 : 3.32)
    if (!plume.visible) return
    uniforms.age.value = time
    uniforms.kind.value = push ? d.laps && !d.sprint ? 2 : 1 : 0
    uniforms.size.value = world.renderer.domElement.height
    const root = world.player.root
    plume.position.set(
      atSurface ? root.position.x : d.pool ? 0 : 0.44,
      0,
      atSurface ? root.position.z : d.pool ? (d.laps % 2 ? 24.83 : -24.83) : -0.63,
    )
    plume.rotation.y = d.pool && d.laps % 2 === 0 ? Math.PI : 0
  }
}

// The surface plume has a much shorter lifetime than the entrained air.
// Evaluate each ballistic trajectory from event time for reversible playback.
export function surfaceSpray(world) {
  const n = world.low ? 48 : 132,
    rng = randGen(705)
  const seed = new Float32Array(n * 3)
  for (let i = 0; i < seed.length; i++) seed[i] = rng()
  const geom = new T.BufferGeometry()
  geom.setAttribute('position', new T.BufferAttribute(seed, 3))
  const hit = (world.impact = new T.Vector4(0, 0, 0, 0))
  const uniforms = {
    age: { value: 0 },
    scale: { value: 720 },
    strength: { value: 1 },
    light: { value: 1 - world.sea.u.dusk.value * 0.63 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float age,strength,scale;
      varying float gloss;
      void main(){
        float theta=6.2831853*position.x;
        float dt=age-.245*position.y;
        float speed=position.z;
        float r=.082+.113*position.y+dt*(.28+.69*speed);
        float height=dt*(strength*(.56+1.17*speed)-4.905*dt);
        vec3 p=vec3(r*cos(theta),height,r*sin(theta));
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float s=fract(position.y*173.);
        gloss=.32+.62*s;
        gl_PointSize=clamp(scale*(.0026+.0066*s*s)/max(.33,-view.z),1.,8.);
        if(dt<.0||height<.003||view.z>-.30)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      varying float gloss;
      uniform float light;
      void main(){
        vec2 v=2.*gl_PointCoord-1.;
        float r=dot(v,v);
        if(r>.94)discard;
        float shine=1.-smoothstep(.09,.56,length(v-vec2(-.26,-.33)));
        vec3 c=vec3(.72,.92,1.)*(.22+.64*r+.49*gloss+.12*v.y);
        gl_FragColor=vec4(light*(c+shine*.74),1.);
      }`,
  })
  const drops = new T.Points(geom, material)
  drops.frustumCulled = false
  world.scene.add(drops)
  return (d, depart, surface) => {
    const returning = d.up || surface || d.exitBlend > 0
    const time = surface
      ? d.surfaceTime + (d.presentation || 0) + 0.18
      : returning
        ? 0.18 - d.d
        : depart - (d.pool ? 0.18 : 0.27)
    const on = world.state.motion && world.camera.position.y > -0.15 && time >= 0 && time < 1.34
    drops.visible = on && time < 0.614
    hit.w = 0
    if (!on) return
    // World-space impact at the point of immersion. Do not follow the
    // athlete once underwater or the wave travels with the hips.
    const z = d.pool
      ? returning
        ? world.player.root.position.z
        : (d.laps % 2 ? 1 : -1) * (d.sta ? 24.12 : 24.30)
      : returning
        ? -0.29
        : 0.149
    drops.position.set(d.pool ? 0 : returning ? 0.91 : 0.935, 0, z)
    const energy = d.sta ? 0.46 : returning ? 0.72 : 1
    hit.set(
      drops.position.x,
      z,
      time,
      energy * T.MathUtils.smoothstep(time, 0, 0.125) * (1 - T.MathUtils.smoothstep(time, 0.32, 1.34)),
    )
    uniforms.age.value = time
    uniforms.strength.value = energy
    uniforms.scale.value = world.renderer.domElement.height
  }
}
