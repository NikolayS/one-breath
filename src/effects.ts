import * as T from 'three'
import { randGen } from './ocean.ts'
import { breach, burst, heading, runoff } from './breach.ts'
import { drainCapacity, maskDrainage } from './drainage.ts'
import { block } from './speed-apnea.ts'

// Only shade the small disturbed patch under the contact. Subdividing
// the whole optical surface for the kick makes the expensive sky and
// reflection shader run several times along each triangle boundary.
function entryFilm(world) {
  const {sea, horizon} = world
  if (!horizon || world.dive.pool || world.dive.sled) return null
  const uniforms = {
    t: sea.u.t,
    wind: {value: horizon.windField},
    tint: sea.u.tint,
    dusk: sea.u.dusk,
    immersion: {value: new T.Vector2()},
  }
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: `
      uniform float t;
      varying vec3 spot;
      void main(){
        vec3 p=position;
        float r=length(p.xy);
        p.z=.022*exp(-2.37*r)*sin(28.*r-14.*t);
        spot=vec3(position.xy,p.z);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec3 spot;
      uniform vec2 immersion;
      uniform vec3 tint;
      uniform float t,dusk;
      uniform sampler2D wind;
      void main(){
        vec2 d=spot.xy;
        d.x*=1.-.31*immersion.y;
        float r=length(d);
        vec4 e=texture2D(wind,spot.xy*.74+vec2(.07,.21)*t);
        float crest=cos(31.*r-14.*t+8.*e.a);
        float foam=texture2D(wind,spot.xy*2.17+e.gb*.41-t*.14).a;
        float bank=1.-smoothstep(.05,.56,r+.29*(e.r-.5));
        float fleck=smoothstep(.45,.72,foam+.072*crest);
        vec3 undertone=mix(tint,vec3(.83,.97,1.),.54);
        vec3 light=undertone*(.21+.18*crest+.76*fleck)*(1.-.84*dusk);
        gl_FragColor=vec4(light,immersion.x*bank*(.39+.43*fleck));
      }`,
  })
  const film = new T.Mesh(new T.PlaneGeometry(1.9, 1.46, world.low ? 16 : 30, world.low ? 12 : 24), mat)
  film.rotation.x = Math.PI / 2
  world.scene.add(film)
  return (d) => {
    const t = d.t
    // Submit the film during the fold. Its opacity ramps up only once
    // both the hood and the viewing lens are in the water.
    film.visible = world.state.motion && d.phase === 'down' && t > .18 && t < 2.76
    if (!film.visible) return
    // The hood goes under first. The heels lift through a second
    // patch, then the carbon blade slices back down beside the line.
    const step = T.MathUtils.smoothstep
    const kick = step(t, .69, 1.07)
    const power = step(t,.34,.55) * (1 - step(t,1.98,2.76)) * (1 - .89 * Math.sin(kick * Math.PI))
    const x = 1.18 - .23 * step(t, 1.18, 1.89)
    const z = -.18 - 1.13 * kick + 1.2 * step(t, 1.02, 1.83)
    uniforms.immersion.value.set(power * step(-world.camera.position.y, .01, .033), step(t, 1.51, 1.86))
    film.position.set(x, .012, z)
  }
}
// Both racers enter from the blocks on the same clock. A replay
// recorded at the wall has no jump, even when the player does.
function secondEntry(world, particles: T.Points | T.Mesh) {
  if (!world.rival || !world.dive.blockStart || !world.dive.race.ghost.blockStart) return
  const other = particles.clone()
  other.frustumCulled = false
  other.position.x = -2.5
  other.scale.x = -1
  particles.add(other)
  return other
}
// A short plume of air entrained by the entry, wall kick or break at the surface.
// Fixed seeds allow the particles to be reconstructed when scrubbing a replay.
export function entryCloud(world) {
  const film = entryFilm(world)
  const n = world.low ? 65 : 173,
    count = world.dive?.pool && !world.dive.blockStart ? n : 3 * n,
    points = new Float32Array(count * 3),
    rng = randGen(251)
  for (let i = 0; i < count; i++) {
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
     if(kind>3.5){
       // Air follows the hands into the lane. The shoulders and blade
       // open up wider pockets behind them, each a little closer in.
       dt=age-.39*r.y;
       float sink=max(0.,dt), wake=1.-exp(-4.6*sink);
       float width=.09+.12*smoothstep(.06,.28,r.y)+.12*smoothstep(.69,1.,r.y);
       p.x=(width+.17*sink)*r.x;
       p.y=-.045-wake*(.46+.54*rad);
       p.z=3.34-.31*r.y-.96*smoothstep(.52,1.,r.y)+wake*(.63+.32*rad)+(.16+.19*sink)*r.z;
       age01=sink/1.42;
     }else if(kind>2.5){
       // Air pulled under by the hands, then a separate narrow wake
       // shed by the foot pockets and the two edges of the blade.
       float pass=step(.32,r.y);
       float part=pass>.5?(r.y-.32)/.68:r.y/.32;
       float release=pass>.5?1.12+.78*part:.35+.42*part;
       dt=age-release;
       float sink=max(0.,dt);
       float width=.26+.095*sink;
       float slip=smoothstep(.28,.89,part);
       // Air clings to the hood, then rolls out around the shoulders.
       float shoulder=sign(r.x)*(.126+.075*abs(r.x)+.074*sink);
       p=vec3(1.21+mix(width*r.x,shoulder,.66),-.024,-.28+.33*part+r.z*.16);
       if(pass>.5){
         p.x=1.17-.21*part+(.1+.22*slip+.065*sink)*r.x;
         p.z=-1.19+1.09*smoothstep(.0,.91,part)+r.z*(.085+.082*sink);
       }
       // The surface film is pulled down, then the entrained bubbles
       // lose the blade's speed and separate according to their size.
       float speed=pass>.5?.056+.34*slip:.31+.32*part;
       p.y-=speed*(1.-exp(-6.3*sink))*(.4+.6*fract(r.x*137.));
       p.z+=.12*(1.-exp(-4.*sink));
     }else if(kind>0.5){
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
     if(kind>3.5){
       amp*=1.-smoothstep(.45,1.36,dt);
     }else if(kind>2.5){
       float shoulderWake=1.-step(.32,r.y);
       amp*=mix(.72,1.04,shoulderWake)*(1.-smoothstep(.42,1.13,dt));
       gl_PointSize*=mix(.69,.96,shoulderWake);
     }else if(kind>.5){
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
     float gleam=.21+.79*abs(.62*uv.x+.78*uv.y);
     float alpha=amp*(.82*rim*gleam+1.18*glint+.065*(1.-smoothstep(.2,.91,r)));
     gl_FragColor=vec4(vec3(.62,.91,1.)*sun+glint*.36,alpha);
   }`,
  })
  const plume = new T.Points(geo, mat)
  plume.frustumCulled = false
  const rival = secondEntry(world, plume)
  world.scene.add(plume)
  return (d) => {
    film?.(d)
    const atSurface = d.phase === 'protocol'
    const push = d.pool && !atSurface
    const jump = push && d.blockStart && !d.laps && !d.drift
    if (rival) rival.visible = jump
    const time = atSurface ? d.surfaceTime : jump ? d.t - block.entry : push ? d.pushTime : d.t
    plume.visible = world.state.motion && !d.sta && time > 0 && time < (push ? 2 : 3.32)
    if (!plume.visible) return
    uniforms.age.value = time
    const entry = d.phase === 'down' && !d.sled
    geo.setDrawRange(0, entry || jump ? count : n)
    uniforms.kind.value = jump ? 4 : entry ? 3 : push ? d.laps && !d.sprint ? 2 : 1 : 0
    uniforms.size.value = world.renderer.domElement.height
    const root = world.player.root
    plume.position.set(
      atSurface ? root.position.x : d.pool || entry ? 0 : 0.44,
      0,
      atSurface ? root.position.z : jump ? -25 : d.pool ? (d.laps % 2 ? 24.83 : -24.83) : entry ? 0 : -0.63,
    )
    plume.rotation.y = d.pool && !jump && d.laps % 2 === 0 ? Math.PI : 0
  }
}

// The hood comes up through a film that clings to it and tears at once. What it threw
// aside stands for a moment as ragged fingers, highest and farthest out where the
// movement goes, and falls. The shoulders bring up a second, lower lot.
function tornSheet(light: T.IUniform, way: T.IUniform<T.Vector2>) {
  const around = 144, rows = 9, at: number[] = [], index: number[] = []
  for (let j = 0; j <= rows; j++) for (let i = 0; i <= around; i++) at.push(i / around, j / rows, 0)
  for (let j = 0; j < rows; j++) for (let i = 0; i < around; i++) {
    const a = j * (around + 1) + i, b = a + around + 1
    index.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(at, 3))
  geometry.setIndex(index)
  return new T.Mesh(geometry, new T.ShaderMaterial({
    uniforms: { age: { value: 0 }, lift: { value: 1 }, seed: { value: 0 }, light, way },
    side: T.DoubleSide,
    vertexShader: `
      uniform float age,lift,seed;
      uniform vec2 way;
      varying vec4 sheet;
      varying float tall,late;
      void main(){
        late=step(.30,age);
        float up=1.-position.y, dt=age-.30*late, turn=seed+2.6*late;
        float a=6.2831853*position.x;
        float finger=.46+.23*sin(4.*a+turn)+.19*sin(7.*a-1.7*turn)+.12*sin(13.*a+2.9*turn);
        // The sides of a finger draw together towards its tip.
        a+=.075*up*(.92*cos(4.*a+turn)+1.33*cos(7.*a-1.7*turn)+1.56*cos(13.*a+2.9*turn));
        float along=way.x*cos(a)+way.y*sin(a), power=1.+.85*along;
        float open=late>.5?1.:smoothstep(.015,.075,dt);
        // Over the hood itself, no more than a finger's breadth away from it.
        float over=1.5708*position.y;
        vec2 dome=vec2(.010+.106*sin(over),(.018+.03*lift+.62*lift*dt)*cos(over));
        float rise=max(0.,lift*power*mix(.46+.78*finger,.30+.52*finger,late)*dt-4.4*dt*dt);
        vec2 crown=vec2(mix(.120,.195,late)+dt*lift*(.20+.52*finger)*power+up*up*(.012+.30*dt*finger),rise*up);
        vec2 p=mix(dome,crown,open);
        p.x*=1.+.06*sin(3.*a+2.3*seed);
        sheet=vec4(position.x,position.y,dt,finger+.30*along);
        tall=rise;
        // The tips run on with the swimmer.
        vec2 drift=way*lift*dt*.42*up;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p.x*cos(a)+drift.x,p.y,p.x*sin(a)+drift.y,1.);
      }`,
    fragmentShader: `
      uniform float light,seed;
      varying vec4 sheet;
      varying float tall,late;
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      float noise(vec2 p,float wrap){
        vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);
        vec2 e=vec2(mod(i.x,wrap),i.y+floor(seed*7.)), g=vec2(mod(i.x+1.,wrap),e.y);
        return mix(mix(hash(e),hash(g),f.x),mix(hash(e+vec2(0.,1.)),hash(g+vec2(0.,1.)),f.x),f.y);
      }
      void main(){
        float up=1.-sheet.y, dt=sheet.z;
        // Threads drawn out along the flight, down to the size of a drop.
        float n=.30*noise(vec2(sheet.x*34.,sheet.y*1.7-4.*dt),34.)+.40*noise(vec2(sheet.x*118.,sheet.y*3.4-6.*dt),118.)+.30*noise(vec2(sheet.x*260.,sheet.y*11.-11.*dt),260.);
        // Open from the first moment, most between the fingers and at their tips.
        float torn=.33+smoothstep(.01,.10,dt)*(.09+.17*up)+.24*smoothstep(.10,.36,dt)+.34*(.5-min(.72,sheet.w))*(.35+up);
        // What the shoulders lift is thin. It is gone before a scrap of it can hang there.
        torn+=late*(.06+.34*smoothstep(.10,.22,dt)*(.4+up));
        if(n<torn||tall<.003)discard;
        float edge=1.-smoothstep(0.,.11,n-torn);
        // Clear water shows the sea through it. Only its torn rim is white.
        vec3 c=mix(vec3(.15,.33,.39),vec3(.58,.75,.81),smoothstep(.34,.72,n)*.7+.3*up);
        c=mix(c,vec3(.88,.95,.97),edge*(.34+.5*up));
        gl_FragColor=vec4(light*c,1.);
      }`,
  }))
}
// Drops left on the glass before the eyes. Each shows the view upside down, holds
// on for a moment, then lets go and runs.
function lensDrops(light: T.IUniform) {
  const count = 64, geometry = new T.BufferGeometry(), at = new Float32Array(3 * count)
  for (let i = 0; i < at.length; i++) at[i] = Math.abs(Math.sin((i + 1) * 78.233) * 43758.5453) % 1
  geometry.setAttribute('position', new T.BufferAttribute(at, 3))
  return new T.Points(geometry, new T.ShaderMaterial({
    uniforms: { age: { value: 0 }, seed: { value: 0 }, height: { value: 720 }, light },
    transparent: true, depthTest: false, depthWrite: false,
    vertexShader: `
      uniform float age,seed,height;
      varying vec3 drop;
      void main(){
        vec3 s=fract(position+seed*vec3(.618,.381,.271));
        float big=s.z*s.z*s.z, leave=.10+.9*fract(s.x*17.3)*(1.2-big), run=max(0.,age-leave);
        float life=1.-smoothstep(.5+1.3*fract(s.y*9.7),1.1+1.5*fract(s.y*9.7),age);
        float slide=run*run*(.25+2.4*big)+.04*run*sin(9.*run+20.*s.x);
        // Wiped clean in the middle, where the water runs off first.
        vec2 p=2.*s.xy-1.;
        p.x+=.02*sin(14.*slide+30.*s.x);
        p.y=p.y*1.05+.1-slide;
        gl_Position=vec4(p,0.,1.);
        // What poured down the glass draws together into single drops.
        gl_PointSize=height*(.010+.085*big)*(1.+.25*min(1.,run*3.))*(1.+(.5+1.5*s.z)*exp(-6.*age));
        drop=vec3(life,min(.55,1.3*run*big),30.*s.x);
        if(life<.02||p.y<-1.15)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      uniform float light;
      varying vec3 drop;
      void main(){
        vec2 v=2.*gl_PointCoord-1.;
        v.x*=1.12+drop.y*(1.+.8*(-v.y));
        float a=atan(v.y,v.x), r=length(v)*(1.10+.06*sin(3.*a+drop.z)+.08*sin(2.*a-1.7*drop.z));
        if(r>1.)discard;
        // The sky lies at the bottom of a drop and the sea at its top.
        float below=smoothstep(-.35,.45,v.y+.2*v.x*v.x);
        vec3 c=mix(vec3(.20,.42,.50),vec3(.72,.88,.99),below);
        c*=1.-.45*smoothstep(.62,1.,r)*(1.-.6*below);
        c+=.75*(1.-smoothstep(.05,.17,length(v-vec2(-.30,-.40))));
        float alpha=(.14+.44*smoothstep(.10,.9,r))*smoothstep(0.,.05,drop.x)*(1.-smoothstep(.88,1.,r))*drop.x;
        gl_FragColor=vec4(light*c,alpha);
      }`,
  }))
}
// The surface plume has a much shorter lifetime than the entrained air.
// Evaluate each ballistic trajectory from event time for reversible playback.
export function surfaceSpray(world) {
  const n = world.low ? 48 : 132,
    rng = randGen(705)
  // Reuse the entry spray draw call when the mask leaves the face.
  const seed = new Float32Array((n + drainCapacity) * 3)
  for (let i = 0; i < n * 3; i++) seed[i] = rng()
  const geom = new T.BufferGeometry()
  const locations = new T.BufferAttribute(seed, 3).setUsage(T.DynamicDrawUsage)
  geom.setAttribute('position', locations)
  const sizes = new Float32Array(2*(n+drainCapacity))
  const beads = new T.BufferAttribute(sizes,2).setUsage(T.DynamicDrawUsage)
  geom.setAttribute('bead',beads)
  geom.setDrawRange(0,n)
  const rings = world.horizon.uniforms.drips.value
  const drain = maskDrainage(world.player,rings)
  const hit = (world.impact = new T.Vector4(0, 0, 0, 0))
  const uniforms = {
    age: { value: 0 },
    scale: { value: 720 },
    strength: { value: 1 },
    lift: { value: 0 },
    way: { value: new T.Vector2() },
    light: { value: 1 - world.sea.u.dusk.value * 0.63 },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      uniform float age,strength,scale,lift;
      uniform vec2 way;
      attribute vec2 bead;
      varying float gloss,aspect;
      void main(){
        aspect=1.;
        if(bead.x>0.){
          vec4 view=viewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*view;
          aspect=1.3+min(1.48,.55*bead.y);
          gloss=.19+108.*bead.x;
          gl_PointSize=clamp(scale*bead.x*aspect/max(.34,-view.z),1.65,11.);
          if(view.z>-.062)gl_Position=vec4(2.,2.,2.,1.);
          return;
        }
        float theta=6.2831853*position.x;
        float dt=age-.245*position.y;
        float speed=position.z;
        float r=.082+.113*position.y+dt*(.28+.69*speed);
        float height=dt*(strength*(.56+1.17*speed)-4.905*dt);
        vec2 ahead=vec2(0.);
        if(lift>0.){
          // The hood brings up a collar of water that breaks off its sides. The
          // shoulders follow with a second, wider and lower one.
          // Both tear into fingers, and each finger into drops of its own.
          float late=step(.56,position.y), part=late>.5?(position.y-.56)/.44:position.y/.56;
          float finger=floor(position.x*12.), own=fract(sin(finger*7.13+late*3.1)*437.58);
          theta=(finger+.5+.55*(fract(position.x*120.)-.5))*.5236+late;
          speed=mix(own,speed,.42);
          dt=age-mix(.01+.09*own+.05*part,.30+.16*own+.06*part,late);
          // Most of it goes where the swimmer goes, and goes on that way.
          float power=1.+.62*(way.x*cos(theta)+way.y*sin(theta));
          r=mix(.092,.17+.05*own,late)+dt*lift*(.16+.66*speed*speed)*power;
          height=dt*(lift*mix(.70+1.12*speed*speed,.46+.86*speed,late)*mix(1.,power,.5)-4.905*dt);
          ahead=way*lift*dt*(.12+.40*speed);
        }
        vec3 p=vec3(r*cos(theta)+ahead.x,height,r*sin(theta)+ahead.y);
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float s=fract(position.y*173.);
        gloss=.32+.62*s;
        gl_PointSize=clamp(max(1.,strength)*scale*(.0026+.0066*s*s)/max(.33,-view.z),1.,8.);
        if(lift>0.){
          // Torn water: mostly fine, a few heavy drops, drawn out by their speed.
          aspect=1.15+.5*speed;
          gl_PointSize=clamp(scale*(.0024+.0066*s*s*s*s)*aspect/max(.33,-view.z),1.4,15.);
        }
        if(dt<.0||height<.003||view.z>-.30)gl_Position=vec4(2.,2.,2.,1.);
      }`,
    fragmentShader: `
      varying float gloss,aspect;
      uniform float light,lift;
      void main(){
        vec2 v=2.*gl_PointCoord-1.;
        v.x*=aspect;
        float r=dot(v,v);
        if(r>.94)discard;
        float shine=1.-smoothstep(.09,.56,length(v-vec2(-.26,-.33)));
        vec3 c=vec3(.72,.92,1.)*(.22+.64*r+.49*gloss+.12*v.y);
        // Backlit rim and a small glint around a translucent core.
        float alpha=aspect>1.?(.25+.5*r+.66*shine)*gloss:1.;
        if(lift>0.){
          // Clear, with the sky in its lower half and one hard point of sun.
          c=mix(vec3(.34,.50,.57),vec3(.80,.91,.97),clamp(.40+.62*v.y+.25*r,0.,1.));
          shine=1.-smoothstep(.10,.34,length(v-vec2(-.22,-.36)));
          alpha=clamp(.38+.30*r+.22*v.y+.9*shine,0.,1.);
        }
        gl_FragColor=vec4(light*(c+shine*.74),alpha);
      }`,
  })
  const drops = new T.Points(geom, material)
  drops.frustumCulled = false
  // These vertices are seeds, so the bounding sphere says nothing about
  // the depth of the spray. Draw it after the submerged film and air on
  // both the setup pass and the first splash. Keep opaque depth testing.
  drops.renderOrder = 10
  const rival = secondEntry(world, drops)
  world.scene.add(drops)
  // Low keeps to the foam and the drops.
  const sheet = world.low ? null : tornSheet(uniforms.light, uniforms.way), glass = world.low ? null : lensDrops(uniforms.light)
  const secondSheet = sheet && secondEntry(world, sheet)
  for (const extra of [sheet, glass]) if (extra) {
    extra.frustumCulled = extra.visible = false
    extra.renderOrder = extra === glass ? 900 : 9
  }
  if (sheet) {
    sheet.name = 'crown of water'
    world.scene.add(sheet)
  }
  if (glass) {
    glass.name = 'drops on the glass'
    world.horizon.scene?.add(glass)
    world.paneDrops = glass
  }
  return (d, depart, surface, remove: number) => {
    if (rival) rival.visible = false
    if (secondSheet) secondSheet.visible = false
    if (sheet) sheet.visible = false
    if (glass) glass.visible = false
    const pouring = surface && world.state.motion && world.camera.position.y > -.15 && remove > .5 && remove < 1.53
    if (pouring) {
      hit.w = 0
      const count = drain(remove,world.player.suit.uniforms.waterY.value,seed,sizes,n)
      drops.visible = count > 0
      if (count) {
        geom.setDrawRange(n,count)
        locations.needsUpdate = beads.needsUpdate = true
        uniforms.scale.value = world.renderer.domElement.height
      }
      return
    }
    for (const ring of rings) ring.w = 0
    if (geom.drawRange.start) geom.setDrawRange(0,n)
    // The sea is painted over whatever has left no depth. Drops in front of open
    // water have to leave theirs. The entry is seen against the diver.
    const through = breach(d)
    material.depthWrite = !!through
    // On the way up the splash starts where the hood comes through, as hard as
    // it comes. Then the water runs off and falls from the head in drops.
    if (through) {
      hit.w = 0
      const { age, speed } = through, player = world.player, water = player.suit.uniforms.waterY.value
      drops.visible = false
      // On Low nothing is drawn on top of what floats before the lens under water.
      if (!world.state.motion || world.camera.position.y <= (world.low ? 0 : -.15) || age > 5) return
      player.head.localToWorld(drops.position.set(0, .17, .02)).y = water
      const falling = runoff(player, age, water, rings, seed, sizes, n, drainCapacity)
      drops.visible = age < 1.15 || falling > 0
      geom.setDrawRange(0, n + falling)
      if (falling) locations.needsUpdate = beads.needsUpdate = true
      // Below zero tells the water that somebody came up here, and how fast.
      hit.set(drops.position.x, drops.position.z, age, -Math.min(1.2, .22 + .62 * speed) * (1 - T.MathUtils.smoothstep(age, 1.4, 4.4)))
      uniforms.age.value = age
      heading(d, uniforms.way.value)
      uniforms.lift.value = Math.min(1.35, .30 + .58 * speed)
      uniforms.scale.value = world.renderer.domElement.height
      world.burst = burst(d)
      // From inside it is a wall of white too close to see. The glass has the water then.
      if (sheet && age < .95 && world.state.view !== 2) {
        sheet.visible = true
        sheet.position.copy(drops.position)
        const u = sheet.material.uniforms
        u.age.value = age
        u.lift.value = uniforms.lift.value
        u.seed.value = world.burst
      }
      // The eyes come out of the water a moment after the crown.
      const out = age - .17 / Math.max(.3, speed)
      if (glass && world.state.view === 2 && !world.paneUp?.left && world.camera.position.y > 0 && out > 0 && out < 2.7) {
        glass.visible = true
        const u = glass.material.uniforms
        u.age.value = out
        u.seed.value = world.burst
        u.height.value = world.renderer.domElement.height
      }
      return
    }
    uniforms.lift.value = 0
    const returning = d.up || surface
    const jump = d.blockStart && !d.laps && !d.drift
    const time = returning ? -1 : depart - (jump ? block.entry : d.pool ? .18 : .27)
    const on = world.state.motion && world.camera.position.y > -0.15 && time >= 0 && time < 1.34
    drops.visible = on && time < 0.614
    hit.w = 0
    geom.setDrawRange(0,n)
    if (!on) return
    // World-space impact at the point of immersion. Do not follow the
    // athlete once underwater or the wave travels with the hips.
    const z = jump ? -21.72 : d.pool ? (d.laps % 2 ? 1 : -1) * (d.sta ? 24.12 : 24.30) : 0.149
    drops.position.set(d.pool ? 0 : 0.935, 0, z)
    if (jump) {
      material.depthWrite = true
      if (rival) rival.visible = true
      // A short crown rolls out when the shoulders follow the hands.
      if (sheet && world.state.view !== 2 && time > .045 && time < .345) {
        sheet.visible = true
        if (secondSheet) secondSheet.visible = true
        sheet.position.copy(drops.position)
        const u = sheet.material.uniforms
        u.age.value = time - .045
        u.lift.value = 1.76
        u.way.value.set(0, .42)
        u.seed.value = 1.64
      }
    }
    const energy = jump ? 1.48 : d.sta ? 0.46 : 1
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
