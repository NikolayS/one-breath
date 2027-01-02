import * as T from 'three'

// Metres the refracted sun crosses for each metre of depth. The beams meet
// at the bright spot that the diver sees through the surface.
export const slant = [.607, .607] as const
// Optical thickness stored by a full byte in the shade map.
const densest = 3.2

// Shared by the light volume, every lit surface and the drifting specks.
// The including shader declares `t` and `lightField`.
export const forestShade = `
uniform highp sampler2D canopyShade;
uniform vec4 canopyFrame;
uniform vec4 visit;
const vec3 forestSun=vec3(-.5108,.6915,-.5108);
// Follow a sunbeam from this point back up to the surface.
vec2 sunEntry(vec3 p){return p.xz+p.y*vec2(${slant});}
// Each channel holds the leaves in a quarter of the water column, so one
// lookup finds the shade above any depth. The canopy swings with the surge
// of the plants that were measured for it. The swing depends on where a
// beam crossed the leaves, not on where it lands, so that it stays straight.
vec2 canopyAt(vec2 entry){
 vec2 sway=vec2(.44*sin(.73*t+entry.y*.22-.9)+.21*sin(.49*t+.15*entry.x+.8),
   .24*sin(.55*t+.31*entry.x-1.1));
 return (entry-sway-canopyFrame.xy)*canopyFrame.z+.5;
}
float canopyLight(vec4 leaves,float y){
 return exp(-${densest.toFixed(1)}*dot(leaves,clamp(-y*canopyFrame.w-vec4(0.,1.,2.,3.),0.,1.)));
}
float canopyLight(vec3 p,float blur){
 return canopyLight(textureLod(canopyShade,canopyAt(sunEntry(p)),blur),p.y);
}
// Waves gather the sun into bright sheets and shorter ripples cut them
// into separate beams. They widen and merge on the way down.
const float sheetScale=.061, rippleScale=.104;
vec2 sheetAt(vec2 entry){return entry*sheetScale+vec2(.0083,-.0115)*(visit.x+visit.y);}
vec2 rippleAt(vec2 entry){
 return vec2(.8*entry.x-.6*entry.y,.6*entry.x+.8*entry.y)*rippleScale+vec2(-.0142,.0075)*(visit.x+visit.y);
}
float forestSunlight(vec3 p){
 float down=max(0.,-p.y);
 vec2 entry=sunEntry(p);
 float focus=.24+2.9*textureLod(lightField,sheetAt(entry),2.+.09*down).r
   +2.9*textureLod(lightField,rippleAt(entry),2.+.09*down).g;
 return canopyLight(p,.6+.09*down)*clamp(.6*focus,0.,1.)*(.53+.55*visit.z);
}`

// Diffuse light in the water. It arrives from every side, but more of it
// from above, and dims without ever reaching a horizon where it ends.
export const forestWater = `
vec3 forestWater(vec3 rd){
 float gain=1./(1.-.6*rd.y);
 float level=(gain-.625)*.533;
 vec3 low=abyss*1.05+tint*.042, high=tint*vec3(.80,.97,1.)+abyss*.3;
 vec3 water=mix(low,high,level)*(1.-.60*fade);
 float evening=clamp(dusk*1.8,0.,1.);
 // The last light comes in low and warm above, and leaves the depths blue.
 water=mix(water,water*vec3(.88,.62,.68)*(.72+.42*level)+vec3(.115,.046,.034)*level*level,evening);
 return mix(water,water*vec3(.05,.21,.35)+vec3(.0015,.009,.025),smoothstep(.55,1.,dusk));
}`

// The low resolution buffer keeps the light scattered in three stretches
// of the sight line. A blade in front of a shaft hides only what lies
// behind it, and every edge in the picture stays at full resolution.
export const forestVeil = `
uniform sampler2D forestLight;
uniform vec2 forestScale;
uniform vec3 forestReach;
vec3 forestHaze(vec3 water,vec3 rd,float range,float atten){
 vec3 haze=water*atten;
 if(forestScale.x>0.){
   vec4 light=texture2D(forestLight,gl_FragCoord.xy*forestScale);
   vec3 from=vec3(0.,forestReach.xy);
   vec3 crossed=clamp((range-from)/(forestReach-from),0.,1.);
   haze*=mix(1.,light.a,smoothstep(0.,forestReach.y,range));
   // The beams are almost white below the surface and take on the colour of
   // the water on the way down.
   haze+=mix(tint,vec3(.60,.95,.93),.42*exp(.07*min(0.,cameraPosition.y)))*dot(light.rgb,crossed);
 }
 if(dusk>.42)haze+=vec3(.036,.098,.112)*beam(rd)*(1.-exp(-range*min(.5,fog+.069)));
 return haze;
}`

const fragment = `
uniform highp sampler2D lightField;
uniform float fog,t,dusk;
uniform vec3 eye,forestReach;
varying vec3 direction;
${forestShade}
void main(){
 vec3 ray=normalize(direction);
 vec3 origin=vec3(eye.x,min(eye.y,0.),eye.z);
 // Suspended matter throws most of the light forward. The beams stand out
 // against the sun and almost disappear with the sun behind the lens.
 float angle=dot(ray,forestSun), away=max(0.,-angle);
 float towards=max(0.,angle);
 float lobe=towards*towards;
 float phase=.17-.09*away+.30*lobe+.72*lobe*lobe*lobe;
 float surface=ray.y>.0001?-origin.y/ray.y:1000.;
 float extinction=.62*fog;
 // Along a sightline the point where the sun entered slides across the
 // surface. Stretch every lookup over that slide. The sampler then adds up
 // the beams between two steps instead of stacking a few sharp slices.
 vec2 slide=ray.xz+ray.y*vec2(${slant});
 float pace=length(slide);
 vec2 along=pace>.001?slide/pace:vec2(1.,0.), across=vec2(-along.y,along.x);
 mat2 turned=mat2(.8,.6,-.6,.8);
 vec3 light=vec3(0.);
 float open=0.,total=0.;
 for(int band=0;band<3;band++){
   vec2 span=band==0?vec2(0.,forestReach.x):band==1?forestReach.xy:forestReach.yz;
   float stride=(span.y-span.x)/float(STEPS);
   float coarse=max(0.,log2(max(.0001,pace*stride*canopyFrame.z*MAP))-1.3);
   float gathered=0.,even=0.,before=total;
   for(int i=0;i<STEPS;i++){
     float s=span.x+stride*(float(i)+.5);
     float w=exp(-s*extinction)*extinction*stride*clamp((surface-s)/stride+.5,0.,1.);
     if(w<=0.)continue;
     vec3 p=origin+ray*s;
     float down=max(0.,-p.y);
     vec2 entry=sunEntry(p);
     vec2 longer=along*max(pace*stride,.09), wide=across*(.09+.011*down+.004*s);
     vec4 leaves=textureLod(canopyShade,canopyAt(entry),coarse+.05*down);
     float sheet=textureGrad(lightField,sheetAt(entry),longer*sheetScale,wide*sheetScale).r;
     float ripple=textureGrad(lightField,rippleAt(entry),turned*longer*rippleScale,turned*wide*rippleScale).g;
     float sun=w*canopyLight(leaves,p.y)*exp(-.052*down);
     even+=sun;
     gathered+=sun*(.24+2.9*(sheet+ripple));
     total+=w;
   }
   // Skylight comes from a wide cone. It dims gradually under the plants.
   if(total>before)open+=(total-before)*mix(1.,canopyLight(origin+ray*mix(span.x,min(span.y,surface),.42),4.6),.5);
   // Across the sun the average of many beams loses contrast that the eye
   // still finds. Looking along them there is little to recover, and from
   // above they fade into the dark water below them.
   float beams=even>0.?gathered/even:0.;
   light+=vec3(band==0,band==1,band==2)*even*pow(beams,mix(1.,2.7,smoothstep(.12,.95,pace)*smoothstep(-.95,-.25,ray.y)));
 }
 light*=phase*(1.-smoothstep(.08,.68,dusk))*(.54+.67*visit.z)*(1.-.31*visit.w);
 // Roll off the glare around the sun like an exposed sensor.
 light/=1.+.75*(light.x+light.y+light.z);
 gl_FragColor=vec4(light,total>0.?open/total:1.);
}`

// Add up the leaves that each beam of sunlight has to cross. The map lies
// flat on the surface with every plant projected along the beams.
// Clusters stand for pictured plants, each with a centre, a leaf area and
// the radius over which its leaves are spread.
export function canopyShade(geometry: T.BufferGeometry, floor: number, low = false, clusters: number[][] = []) {
  const n = low ? 128 : 256
  const { position: p, blade } = geometry.attributes
  const index = geometry.index.array
  const [kx, kz] = slant
  const entry = (i: number) => [p.getX(i) + p.getY(i) * kx, p.getZ(i) + p.getY(i) * kz]
  let west = Infinity, east = -Infinity, north = Infinity, south = -Infinity
  for (let i = 0; i < p.count; i++) {
    const hue = blade.getY(i)
    if (hue < 0 && hue > -1.5) continue
    const [x, z] = entry(i)
    west = Math.min(west, x); east = Math.max(east, x)
    north = Math.min(north, z); south = Math.max(south, z)
  }
  // Leave an empty border for the clamped edge and the swing of the plants.
  const width = Math.max(east - west, south - north) + 3
  const cx = (west + east) / 2, cz = (north + south) / 2
  const cell = width / n
  const layers = new Float32Array(n * n * 4)
  function shade(x: number, y: number, z: number, area: number) {
    const layer = Math.max(0, Math.min(3, Math.floor(-4 * y / floor)))
    const u = (x + y * kx - cx) / cell + n / 2 - .5, v = (z + y * kz - cz) / cell + n / 2 - .5
    const col = Math.floor(u), row = Math.floor(v)
    if (col < 1 || row < 1 || col > n - 3 || row > n - 3) return
    for (let j = 0; j < 4; j++) {
      const du = j & 1, dv = j >> 1
      const share = (du ? u - col : 1 - u + col) * (dv ? v - row : 1 - v + row)
      layers[4 * ((row + dv) * n + col + du) + layer] += share * area / (cell * cell)
    }
  }
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3()
  for (let i = 0; i < index.length; i += 3) {
    if (blade.getY(index[i]) < 0) continue
    a.fromBufferAttribute(p, index[i])
    b.fromBufferAttribute(p, index[i + 1]).sub(a)
    c.fromBufferAttribute(p, index[i + 2]).sub(a)
    // The area of the leaf as seen along the beam.
    const nx = b.y * c.z - b.z * c.y, ny = b.z * c.x - b.x * c.z, nz = b.x * c.y - b.y * c.x
    const area = Math.abs(-nx * kx + ny - nz * kz) / 2
    if (area > 1e-7) shade(a.x + (b.x + c.x) / 3, a.y + (b.y + c.y) / 3, a.z + (b.z + c.z) / 3, area)
  }
  for (const [x, y, z, area, radius] of clusters) for (let i = 0; i < 24; i++) {
    const r = radius * Math.sqrt((i + .5) / 24), turn = i * 2.4 + 5 * x
    shade(x + r * Math.cos(turn), y, z + r * Math.sin(turn), area / 24)
  }
  const map = new T.DataTexture(new Uint8Array(layers.length), n, n)
  // A game plant carries a fraction of the leaves of a living one.
  for (let i = 0; i < layers.length; i++)
    map.image.data[i] = Math.round(255 * Math.min(1, 1.55 * layers[i] / densest))
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return { map, frame: new T.Vector4(cx, cz, 1 / width, 4 / floor) }
}

// Integrate the sunbeams once per frame in a small buffer, then reuse them
// for the water, reef, plants, animals and divers.
export class ForestLight {
  declare field: T.WebGLRenderTarget<T.Texture>
  declare scale: T.Vector2
  declare axes: T.Matrix4
  declare view: T.OrthographicCamera
  declare quad: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  declare shared: Record<string, T.IUniform>
  declare water: T.IUniform<number>

  constructor(world, shade: ReturnType<typeof canopyShade>) {
    const { sea, camera, low, renderer } = world
    // Dark gradients at dusk need more than eight bits.
    const precise = renderer?.extensions?.has('EXT_color_buffer_float') || renderer?.extensions?.has('EXT_color_buffer_half_float')
    this.field = new T.WebGLRenderTarget(1, 1, { depthBuffer: false, type: precise ? T.HalfFloatType : T.UnsignedByteType })
    this.scale = new T.Vector2()
    this.axes = new T.Matrix4()
    this.view = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const reach = Math.min(22, 2.4 / sea.u.fog.value)
    // The same field with directional filtering, for the long lookups above.
    const beams = sea.u.lightField.value.clone()
    beams.anisotropy = Math.min(low ? 4 : 8, renderer?.capabilities?.getMaxAnisotropy() ?? 1)
    beams.needsUpdate = true
    const marched = {
      canopyShade: { value: shade.map }, canopyFrame: { value: shade.frame },
      forestReach: { value: new T.Vector3(.2 * reach, .48 * reach, reach) },
    }
    this.shared = { ...marched, forestLight: { value: this.field.texture }, forestScale: { value: this.scale } }
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: { ...sea.u, ...marched, lightField: { value: beams }, eye: { value: camera.position }, axes: { value: this.axes } },
      defines: { STEPS: low ? 4 : 5, MAP: shade.map.image.width.toFixed(1) },
      fragmentShader: fragment,
      vertexShader: `
        uniform mat4 axes;
        varying vec3 direction;
        void main(){
          direction=(axes*vec4(position.xy,1.,1.)).xyz;
          gl_Position=vec4(position.xy,0.,1.);
        }`,
      depthTest: false, depthWrite: false,
    }))
    this.quad.frustumCulled = false
    this.water = sea.u.sandyShelf
    sea.shelfLight = this
    world.scene.traverse(({ material }) => this.attach(material))
  }
  attach(material) {
    if (!material?.isShaderMaterial || material.uniforms.sandyShelf !== this.water || material.defines.FOREST_LIGHT) return
    material.defines.FOREST_LIGHT = 1
    material.uniforms = { ...material.uniforms, ...this.shared }
  }
  render(world, dry, lens?) {
    const { renderer: r, camera } = world
    const { width, height } = r.domElement
    if (dry || !width || !height) {
      this.scale.set(0, 0)
      return
    }
    const long = world.low ? 180 : 240
    const step = Math.max(world.low ? 6 : 5, Math.max(width, height) / long)
    this.field.setSize(Math.min(long, Math.ceil(width / step)), Math.min(long, Math.ceil(height / step)))
    this.scale.set(1 / width, 1 / height)
    if (lens) this.axes.copy(lens)
    else {
      camera.updateMatrixWorld()
      this.axes.copy(camera.matrixWorld).setPosition(0, 0, 0).multiply(camera.projectionMatrixInverse)
    }
    const active = r.getRenderTarget()
    r.setRenderTarget(this.field)
    r.render(this.quad, this.view)
    r.setRenderTarget(active)
  }
  dispose() {
    this.field.dispose()
    this.shared.canopyShade.value.dispose()
    this.quad.material.uniforms.lightField.value.dispose()
    this.quad.geometry.dispose()
    this.quad.material.dispose()
  }
}
