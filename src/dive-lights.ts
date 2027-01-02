import * as T from 'three'

const { max, min, exp, sqrt, tan, PI, cos, sin, hypot } = Math

// Hand torches of other divers after dark. The two of a pair light whatever
// they point at. Of a light farther off only a glow is drawn.
const lit = 2

// How the light of a torch spreads, by one minus the cosine of the angle:
// a hot spot of five degrees, its corona, and a weak spill to the sides.
const spread = 'exp(-off/.0036)+.20*exp(-off/.021)'

// Part of every material that shares the light of the scene, compiled in
// only on a night with torches. The scene is about five times darker than
// by day, so the colour under a beam is won back from what is left of it.
export const diveLight = `
#ifdef DIVE_LIGHTS
uniform vec4 lampAt[${lit}], lampWay[${lit}];
uniform vec3 lampHue[${lit}], lampLoss[${lit}];
vec3 diveLight(vec3 p,vec3 n){
 vec3 sum=vec3(0.);
 for(int i=0;i<${lit};i++){
  vec3 d=lampAt[i].xyz-p;
  float r2=dot(d,d);
  if(lampAt[i].w<=0.||r2>120.)continue;
  float r=sqrt(r2), off=1.+dot(d,lampWay[i].xyz)/r;
  if(off>.40)continue;
  float ray=${spread}+.030*(1.-smoothstep(.0,.40,off));
  float face=.38+.62*smoothstep(-.35,.80,dot(n,d)/r);
  // Behind the first rock in its way only a little stray light is left.
  float shade=1.-.85*smoothstep(.5,1.6,r-lampWay[i].w);
  sum+=lampHue[i]*exp(-lampLoss[i]*r)*(lampAt[i].w*ray*face*shade/(.16+r2));
 }
 return sum/(1.+.55*max(sum.r,max(sum.g,sum.b)));
}
#endif`
export const diveLightMix = `
 #if defined(DIVE_LIGHTS) && !defined(OWN_DIVE_LIGHT)
 c+=diveLight(p,normalize(cross(dFdx(p),dFdy(p))))*(5.*paint/(1.+8.*lamp(p))+.012);
 #elif defined(DIVE_LIGHTS) && !defined(BUBBLES)
 // The water throws some of its light back at whoever holds the lamp. The
 // beam stays the brightest thing in the picture, also beside a white tank.
 { vec3 back=vec3(0.);
 for(int i=0;i<${lit};i++){ vec3 d=lampAt[i].xyz-p; back+=lampHue[i]*(lampAt[i].w/(.9+dot(d,d))); }
 back*=.18*paint/(1.+8.*lamp(p));
 c+=back/(1.+9.*max(back.r,back.g)); }
 #endif`

// Seen from the air, a torch under water is a slow pale patch that the
// swell pulls apart. It belongs to the light that comes up from below.
export const diveGlow = `
#ifdef DIVE_LIGHTS
uniform vec4 glowAt[${lit}];
uniform vec3 glowHue[${lit}];
vec3 diveGlow(vec2 q,vec2 slope){
 vec3 sum=vec3(0.);
 for(int i=0;i<${lit};i++){
  vec2 d=q+slope*1.9*glowAt[i].z-glowAt[i].xy;
  float k=dot(d,d)/(glowAt[i].z*glowAt[i].z);
  sum+=glowHue[i]*glowAt[i].w*(.62*exp(-2.6*k)+.38*exp(-9.*k));
 }
 return sum;
}
#endif`

const uniforms = `
uniform vec4 beamAt[${lit}], beamWay[${lit}], beamBed[${lit}];
uniform vec3 beamHue[${lit}], beamLoss[${lit}];`
const wide = 15 * PI / 180

const beamVertex = `
${uniforms}
varying vec3 P;
flat varying int lamp_;
void main(){
  int i=gl_InstanceID;
  lamp_=i;
  vec3 a=beamWay[i].xyz, u=normalize(cross(abs(a.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.),a)), w=cross(a,u);
  float s=position.z*beamWay[i].w;
  P=beamAt[i].xyz+a*(s-.03)+(u*position.x+w*position.y)*(s*${tan(wide).toFixed(4)}+.012)*1.03;
  gl_Position=beamAt[i].w>0.?projectionMatrix*viewMatrix*vec4(P,1.):vec4(2.,2.,2.,1.);
}`
// Light scattered to the lens along each ray through the cone. The samples
// are spaced by equal angles as seen from the lamp, which cancels the
// inverse square and keeps the first metre smooth.
const beamFragment = `
${uniforms}
uniform sampler2D lightField;
uniform float t, murk, mirrorPass;
varying vec3 P;
flat varying int lamp_;
void main(){
  if(mirrorPass>.5||cameraPosition.y>.02)discard;
  vec4 at=vec4(0.), way=vec4(0.), bed=vec4(0.); vec3 hue=vec3(0.), loss=vec3(0.);
  for(int i=0;i<${lit};i++)if(i==lamp_){ at=beamAt[i]; way=beamWay[i]; bed=beamBed[i]; hue=beamHue[i]; loss=beamLoss[i]; }
  vec3 a=way.xyz, e=cameraPosition-at.xyz, ray=normalize(P-cameraPosition);
  const float k=${(cos(wide) ** 2).toFixed(6)};
  float m=dot(ray,a), n=dot(e,a);
  float A=m*m-k, B=m*n-k*dot(ray,e), C=n*n-k*dot(e,e), q=B*B-A*C;
  bool within=C>0.&&n>0.;
  // Front faces open the cone. From inside it only the back is in view.
  if(gl_FrontFacing==within)discard;
  float lo=0., hi=60.;
  if(q>0.){
    q=sqrt(q);
    float r0=(-B-q)/A, r1=(-B+q)/A, near=min(r0,r1), far=max(r0,r1);
    if(A<0.){ lo=near; hi=far; if(n+m*.5*(near+far)<0.)discard; }
    else if(m>0.)lo=far; else hi=near;
  }else if(A<0.)discard;
  lo=max(lo,0.);
  if(m>0.)hi=min(hi,(way.w-n)/m); else if(m<0.)hi=min(hi,-n/m);
  // The rock it falls on ends the shaft.
  float dip=dot(ray,bed.xyz);
  if(dip<-.001)hi=min(hi,-(dot(cameraPosition,bed.xyz)+bed.w)/dip);
  if(hi<=lo)discard;
  float mid=-dot(e,ray), D=max(.012,length(e+ray*mid));
  float ta=atan(lo-mid,D), tb=atan(hi-mid,D);
  // The eye settles on a white lamp, so the water tints its beam only a little.
  vec3 fade=hue.g>.5?mix(loss,vec3(.5*(loss.g+loss.b)),.85):loss;
  vec3 sum=vec3(0.);
  for(int i=0;i<STEPS;i++){
    float s=D*tan(mix(ta,tb,(float(i)+.5)/float(STEPS))), d=mid+s, r=sqrt(D*D+s*s);
    float axial=dot(e+ray*d,a), off=1.-axial/r;
    // Without a bed in its way it dies out in the open water.
    float ends=smoothstep(.0,.05,axial)*(bed.w>900.?1.-smoothstep(.45*way.w,way.w,axial):1.);
    // A lens throws no edge. The light thins out all the way to the side,
    // and a metre from the lamp the water has already scattered it wider.
    float rim=max(0.,1.-off/.034), wider=min(1.,axial*.45);
    float shape=mix(exp(-off/.0030),.80*exp(-off/.0040),wider)+.27*exp(-off/.02);
    sum+=shape*rim*rim*ends*exp(-fade*(r+.80*d))*(r/(r+.28));
  }
  // Fine matter throws most of the light forward, so a torch turned
  // towards the lens shows a brighter shaft than one that leaves it.
  float phase=pow(1.17/(1.17+.80*m),1.5);
  vec2 drift=(at.xz+a.xz*2.+ray.xz*mid)*.11+at.y*.07;
  float cloud=.66+.75*texture2D(lightField,drift+vec2(.011,-.017)*t).a;
  // Drifting matter breaks the shaft up. Follow it where the ray passes
  // closest to the axis, in the metres of the water.
  vec3 pass=e+ray*clamp(mid,lo,hi);
  vec2 motes=vec2(dot(pass,a),dot(pass,normalize(cross(a,vec3(.37,.11,.92)))));
  float grain=texture2D(lightField,motes*vec2(.11,.55)+vec2(.013,.007)*t).a+.7*texture2D(lightField,motes.yx*vec2(1.3,.27)-vec2(.009,.016)*t).a;
  cloud*=.95+.75*grain;
  // A lens inside the shaft adapts to it, and sees no edge around it.
  float inside=within?smoothstep(${cos(wide).toFixed(4)},${cos(wide * .7).toFixed(4)},n/length(e)):0.;
  sum*=at.w*murk*phase*cloud*(tb-ta)/(D*float(STEPS))*mix(1.,.06,inside);
  vec3 c=hue*(1.-exp(-sum));
  // The brightest water close to the lamp burns out towards white.
  float peak=max(c.r,max(c.g,c.b));
  c=mix(c,vec3(peak),.34*peak*peak)*(1.-.62*inside);
  if(hue.g>.5)c*=vec3(.97,.94,1.08);
  gl_FragColor=vec4(c,1.);
}`

const glowVertex = `
attribute vec4 spot, halo;
varying vec2 q;
varying vec3 dye;
varying float fine;
uniform float pixels;
void main(){
  vec4 v=viewMatrix*vec4(spot.xyz,1.);
  float range=max(.05,-v.z);
  // A point of light never falls below two pixels on its way out of sight.
  float r=max(halo.w,2.2*range/pixels*6.);
  v.xy+=position.xy*r;
  // In front of the hand that holds it.
  v.z+=.06;
  q=position.xy; dye=halo.rgb; fine=spot.w/r;
  gl_Position=v.z>-.15?vec4(2.,2.,2.,1.):projectionMatrix*v;
}`
const glowFragment = `
varying vec2 q;
varying vec3 dye;
varying float fine;
uniform float mirrorPass;
void main(){
  float r=length(q);
  if(mirrorPass>.5||r>=1.||cameraPosition.y>.02)discard;
  float edge=1.-r*r;
  // The bulb itself burns out to white. Around it the water glows. Far
  // off that glow is all there is.
  float core=fine>0.?1.-smoothstep(.6*fine,1.5*fine+.02,r):0.;
  float haze=.30*exp(-r*7.)+.055*edge*exp(-r*2.6);
  vec3 c=dye*haze*edge*edge+mix(dye,vec3(max(dye.r,max(dye.g,dye.b))),.55)*core;
  gl_FragColor=vec4(1.-exp(-c),1.);
}`

export interface Lamp { at: T.Vector3, way: T.Vector3, power: number, hue: T.Color, red: boolean }

// Light lost per metre in red, green and blue. The kelp coast runs green,
// Catalina blue. A red torch is chosen for the light that carries least.
const waters: Record<number, [number, number, number]> = { 30: [.27, .098, .118], 31: [.28, .108, .138], 39: [.24, .070, .064], 70: [.30, .110, .142] }

const v = new T.Vector3(), w = new T.Vector3()
const spots = 7

export class DiveLights {
  readonly shared: Record<string, T.IUniform>
  readonly beams: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
  readonly glows: T.Mesh<T.InstancedBufferGeometry, T.ShaderMaterial>
  readonly loss: T.Vector3
  private at = Array.from({ length: lit }, () => new T.Vector4())
  private way = Array.from({ length: lit }, () => new T.Vector4(0, -1, 0, 1))
  private bed = Array.from({ length: lit }, () => new T.Vector4(0, 1, 0, 1e3))
  private hue = Array.from({ length: lit }, () => new T.Vector3())
  private fade = Array.from({ length: lit }, () => new T.Vector3())
  private patch = Array.from({ length: lit }, () => new T.Vector4(0, 0, 1, 0))
  private patchHue = Array.from({ length: lit }, () => new T.Vector3())
  private spot: T.InstancedBufferAttribute
  private halo: T.InstancedBufferAttribute
  private water: T.IUniform<number>
  private count = 0
  private sheet?: T.ShaderMaterial

  constructor(world, private floor: (x: number, z: number) => number) {
    const { sea, scene, low, dive } = world
    const visibility = sea.visibility ?? dive.site.vis
    this.loss = new T.Vector3(...waters[dive.site.id] ?? waters[39])
    this.water = sea.u.sandyShelf
    this.shared = { lampAt: { value: this.at }, lampWay: { value: this.way },
      lampHue: { value: this.hue }, lampLoss: { value: this.fade } }
    const sides = low ? 9 : 14, cone = new T.InstancedBufferGeometry(), place: number[] = [0, 0, 0, 0, 0, 1], index: number[] = []
    for (let i = 0; i < sides; i++) {
      const a = i / sides * 2 * PI, r = 1 / cos(PI / sides), j = 2 + i, k = 2 + (i + 1) % sides
      place.push(r * cos(a), r * sin(a), 1)
      index.push(0, k, j, 1, j, k)
    }
    cone.setAttribute('position', new T.Float32BufferAttribute(place, 3))
    cone.setIndex(index)
    cone.instanceCount = lit
    const { t, lightField, mirrorPass } = sea.u
    const paint = { transparent: true, depthWrite: false, blending: T.AdditiveBlending }
    this.beams = new T.Mesh(cone, new T.ShaderMaterial({ ...paint, side: T.DoubleSide, defines: { STEPS: low ? 5 : 8 },
      uniforms: { t, lightField, mirrorPass, murk: { value: visibility < 10 ? .24 : visibility < 15 ? .19 : .20 }, beamAt: { value: this.at }, beamWay: { value: this.way },
        beamBed: { value: this.bed }, beamHue: { value: this.hue }, beamLoss: { value: this.fade } },
      vertexShader: beamVertex, fragmentShader: beamFragment }))
    this.beams.name = 'Torch beams'
    const card = new T.InstancedBufferGeometry()
    card.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3))
    card.setIndex([0, 1, 2, 0, 2, 3])
    this.spot = new T.InstancedBufferAttribute(new Float32Array(spots * 4), 4).setUsage(T.DynamicDrawUsage)
    this.halo = new T.InstancedBufferAttribute(new Float32Array(spots * 4), 4).setUsage(T.DynamicDrawUsage)
    card.setAttribute('spot', this.spot); card.setAttribute('halo', this.halo)
    card.instanceCount = 0
    this.glows = new T.Mesh(card, new T.ShaderMaterial({ ...paint, uniforms: { mirrorPass, pixels: { value: 900 } }, vertexShader: glowVertex, fragmentShader: glowFragment }))
    this.glows.name = 'Diving lights'
    for (const part of [this.beams, this.glows]) { part.frustumCulled = false; part.renderOrder = 7; scene.add(part) }
    // Everything already in the water, and whatever is made later.
    sea.diveLights = this
    scene.traverse(({ material }) => { for (const one of [material].flat()) this.attach(one) })
  }
  attach(material) {
    if (!material?.isShaderMaterial || material.uniforms.sandyShelf !== this.water || material.defines.DIVE_LIGHTS) return
    material.defines.DIVE_LIGHTS = 1
    material.uniforms = { ...material.uniforms, ...this.shared }
    material.needsUpdate = true
  }
  // The sheet of water is made after the teams and knows them by a patch.
  surface(world) {
    const sheet = world.horizon?.sheet?.material as T.ShaderMaterial | undefined
    if (!sheet || sheet === this.sheet) return
    this.sheet = sheet
    sheet.defines.DIVE_LIGHTS = 1
    Object.assign(sheet.uniforms, { glowAt: { value: this.patch }, glowHue: { value: this.patchHue } })
    sheet.needsUpdate = true
  }

  begin() { this.count = 0; for (const a of this.at) a.w = 0; for (const p of this.patch) p.w = 0 }
  // How far along its axis a beam meets the bed.
  reach(at: T.Vector3, way: T.Vector3, most: number) {
    let last = 0
    for (let s = .35; s < most; s += .35) {
      const under = at.y + way.y * s + this.floor(at.x + way.x * s, at.z + way.z * s)
      if (under < 0) {
        let lo = last, hi = s
        for (let i = 0; i < 5; i++) { const k = (lo + hi) / 2; if (at.y + way.y * k + this.floor(at.x + way.x * k, at.z + way.z * k) < 0) hi = k; else lo = k }
        return hi
      }
      last = s
    }
    return most
  }
  // One torch. `lens` is where the camera stands.
  shine(i: number, { at, way, power, hue, red }: Lamp, lens: T.Vector3, swell: number) {
    // An eye used to the water sees a white torch as nearly white. The deep
    // red filter gives up brightness, not all of its range.
    const loss = this.fade[i].copy(this.loss)
    if (red) loss.set(this.loss.x * .60, 1, 1); else loss.x *= .72
    const most = red ? 6 : 10, far = this.reach(at, way, most)
    this.at[i].set(at.x, at.y, at.z, power)
    this.way[i].set(way.x, way.y, way.z, min(most, far + .5))
    this.hue[i].set(hue.r, hue.g, hue.b)
    if (far < most) {
      const x = at.x + way.x * far, z = at.z + way.z * far, h = .22, { floor } = this
      v.set(floor(x + h, z) - floor(x - h, z), 2 * h, floor(x, z + h) - floor(x, z - h)).normalize()
      this.bed[i].set(v.x, v.y, v.z, -(v.x * x - v.y * floor(x, z) + v.z * z) + .05)
    } else this.bed[i].set(0, 1, 0, 1e3)
    // The bulb dazzles whoever it points at. From behind only its rim
    // and the lit water give it away.
    v.copy(lens).sub(at)
    const away = v.length() || 1, off = 1 - v.dot(way) / away
    const bright = 3.2 * exp(-off / .012) + .9 * exp(-off / .09) + .30 * exp(-off / .5) + .05
    this.glow(at, hue, loss, bright * sqrt(power / 20), .024, .30 + .75 * exp(-off / .06) + .02 * away, away)
    // What reaches the surface: a little of the shaft, more when the
    // torch swings up, and the pool of light on the rock.
    const deep = max(.5, swell - at.y), up = max(0, way.y), carry = 2 * exp(-.055 * deep) * sqrt(power / 20)
    const side = min(6, deep * .5)
    this.patch[i].set(at.x + way.x * min(side, far * .5), at.z + way.z * min(side, far * .5), 1.1 + .23 * deep, carry * (.42 + 2.2 * up * up) * (red ? .34 : 1))
    this.patchHue[i].set(hue.r * exp(-this.loss.x * deep * (red ? .12 : .3)), hue.g * exp(-this.loss.y * deep * .3), hue.b * exp(-this.loss.z * deep * .3))
  }
  // A lamp seen on its own, such as the marker on a tank.
  glow(at: T.Vector3, hue: T.Color, loss: T.Vector3, bright: number, bulb: number, size: number, away: number) {
    if (this.count >= spots) return
    // A point source stays visible long after anything it lights is gone.
    const k = .62 * away, i = this.count++
    this.spot.setXYZW(i, at.x, at.y, at.z, bulb)
    this.halo.setXYZW(i, hue.r * bright * exp(-loss.x * k), hue.g * bright * exp(-loss.y * k), hue.b * bright * exp(-loss.z * k), size)
  }
  end(pixels: number) {
    this.glows.geometry.instanceCount = this.count
    this.glows.visible = this.count > 0
    this.beams.visible = this.at.some(a => a.w > 0)
    this.glows.material.uniforms.pixels.value = pixels
    this.spot.needsUpdate = this.halo.needsUpdate = true
  }
}
