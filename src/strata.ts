// A depth-aware volume. Absorption is integrated only to the first visible
// fragment, so branches can emerge from the layer and the line can disappear
// into it. The upper and lower faces share one displacement field.
import * as T from 'three'
import { V, group, mesh, randGen, valueNoise } from './ocean.ts'
import { fallenTrees } from './deadwood.ts'

// A sloping bank of leaves, soil and broken wood. The changing centre of
// each contour keeps the line in open water even below the cloud.
function island({ scene, sea, low }, cloud) {
  const rnd = randGen(20107)
  const bank = group(scene, -4.47, -cloud + 1.87, .06)
  const edges = low ? 48 : 86,
    rings = low ? 36 : 74
  const shape = new T.PlaneGeometry(1, 1, edges, rings)
  const pos = shape.attributes.position
  function slope(r, angle) {
    const radius = r * (1 + 0.09 * Math.sin(3 * angle + r) + 0.047 * Math.sin(11 * angle - 0.17 * r))
    const x = radius * Math.sin(angle),
      z = radius * Math.cos(angle)
    const offset =
      0.12 * Math.sin(4.08 * x + 0.32 * z) * Math.sin(6.4 * z + 0.57 * x) +
      0.054 * Math.cos(z * 12.3 + x * 3.6) +
      0.061 * Math.sin(11.72 * x + 8.13 * z)
    const y = -0.24 * r - 0.27 * r * r - 0.23 * x - 0.06 * z + 1.51 * offset
    // Below the water divide the skirt retreats into darkness. Break
    // up the side profile with undercuts between sediment shelves.
    const flank = Math.sin(3.8 * r + z) * 0.11 + 0.19 * Math.sin(2.9 * z + r * 1.1)
    const ledge = .23 * Math.cos(5 * angle + .48 * r) + .21 * Math.sin(8 * angle - 1.1 * r)
    return V(x - .15 * r - .11 * r * r + flank + ledge * Math.min(1, r), y,
      z + .18 * r + r*r*.154 + .21 * Math.sin(2.7 * x + y))
  }
  for (let i = 0; i < pos.count; i++) {
    const p = slope(
      0.018 + Math.pow(Math.floor(i / (edges + 1)) / rings, 1.19) * 7.4,
      ((i % (edges + 1)) * 2 * Math.PI) / edges,
    )
    pos.setXYZ(i, p.x, p.y, p.z)
  }
  shape.computeVertexNormals()
  const mat = sea.reefMaterial()
  // This mound lies under 28 m of water. It cannot blend with the
  // shoreline, even at its highest point.
  mat.defines.SUBMERGED_REEF = 1
  sea.rimMaterials?.delete(mat)
  mat.fragmentShader = mat.fragmentShader
    .replace(
      'vec3 paint=mix(vec3(.49,.89,.91),tint,.25);',
      'vec3 paint=mix(vec3(.258,.215,.138),vec3(.56,.51,.296),noise(P.xz*6.8));',
    )
    .replace(
      'vec3 rock=fogMix(col*(1.-.86*fade),P);',
      `vec3 delta=cameraPosition-P;
     float beam=(1.-smoothstep(3.,10.5,length(delta)))*(.12+.83*max(0.,dot(n,normalize(delta))));
     vec3 rock=fogMix(col*(1.-.76*fade)+albedo*paint*beam*vec3(.86,1.12,.97),P);`,
    )
  mesh(bank, shape, mat)
  // Single draw for loose leaf litter, including the lip of the island.
  const chip = new T.IcosahedronGeometry(1)
  const bits = new T.InstancedMesh(chip, sea.mat(0x4a3c1e, 0.23, 0.012), low ? 145 : 480)
  const pivot = new T.Object3D()
  for (let i = 0; i < bits.count; i++) {
    const radius = 3.4 * rnd() ** 0.81
    pivot.position.copy(slope(radius, 2 * Math.PI * rnd()))
    pivot.position.y += 0.015
    pivot.rotation.set(rnd() * 1.35, Math.PI * rnd(), 0.33 + rnd() * 0.5)
    const len = 0.042 + 0.122 * rnd()
    pivot.scale.set(len, 0.18 * len, len * 0.39)
    pivot.updateMatrix()
    bits.setMatrixAt(i, pivot.matrix)
  }
  bank.add(bits)
  fallenTrees(bank, sea, low, rnd)
  return bank
}

function fogTexture() {
  const n = 32, rnd = randGen(802)
  const pixels = new Uint8Array(n*n*n)
  for (let i = 0; i < pixels.length; i++) pixels[i] = rnd() * 256
  const field = new T.Data3DTexture(pixels, n, n, n)
  field.format = T.RedFormat
  field.magFilter = field.minFilter = T.LinearFilter
  field.wrapS = field.wrapT = field.wrapR = T.RepeatWrapping
  field.needsUpdate = true
  return field
}

const fragment =
  `
varying vec2 at;
uniform sampler2D sceneColor,sceneDepth;
uniform vec3 eye;
uniform highp sampler3D billows;
uniform vec4 layers;
uniform vec2 clipRange;
uniform mat4 rays;
uniform float t,dusk,cameraFollow;
` +
  valueNoise +
  `
// Drift in three dimensions to avoid stretching the billows into
// horizontal lines when looking along the water divide.
float plume(vec3 p) { return textureLod(billows,p*(1./32.),0.).r; }
void main(){
 vec3 ray=(rays*vec4(at*2.-1.,1.,1.)).xyz;
 float z=texture2D(sceneDepth,at).r;
 float dist=min(46.,length(ray)*clipRange.x*clipRange.y/(clipRange.y-z*(clipRange.y-clipRange.x)));
 vec3 dir=normalize(ray);
 float start=-eye.y, delta=-dir.y;
 float salt=layers.x, cloud=layers.y;
 float mid=cloud+.5*layers.z;
 float endZ=start+delta*dist;
 float edge=start<mid?cloud:cloud+layers.z;
 // At grazing angles, crossing distance used to jump from zero to
 // 14 m in one pixel. Sample the local volume on both sides of the
 // horizon, then approach the sheet only for rays that reach it.
 float crossing=(edge-start)*delta/max(delta*delta,.0004);
 float boundary=abs(start-mid)-.5*layers.z;
 float approach=smoothstep(0.,.105,abs(delta))*smoothstep(-.12,.6,boundary);
 float contact=mix(min(dist,2.6),clamp(crossing,0.,min(dist,14.)),
                   approach);
 vec2 flow=vec2(.027,-.013)*t;
 vec3 drift=vec3(flow.x,0.,flow.y);
 float immerse=1.-smoothstep(.1,.93,boundary);
 vec3 focus=eye+dir*mix(contact,2.26,immerse);
 focus.y+=mid;
 float swell=plume(focus*.73+drift);
 float eddy=plume(focus*2.21+vec3(-.047,.01,.022)*t+1.1*swell);
 float thread=plume(focus*6.7+1.91*eddy+drift);
 // Integrate on a finite section of this ray. Weight distant scattering by
 // how far the light must travel through the clear water in front of it.
 float bound=layers.z*.5+.98;
 float midDist=(mid-start)/(abs(delta)>.0001?delta:.0001);
 float halfSpan=bound/max(.0001,abs(delta));
 float nearT=max(0.,midDist-halfSpan);
 // Keep the sample boundaries fixed when a branch or limb occludes
 // the ray, clipping only the length and midpoint of the final step.
 float farT=min(26.,midDist+halfSpan);
 float travel=0., litDepth=0.;
 float reachLimit=mix(16.,24.,smoothstep(-.57,.57,start-mid));
 if(min(farT,dist)>nearT){
   float previous=nearT;
   for(int i=0;i<8;i++){
     float part=(float(i)+1.)/8.;
     float nextT=mix(nearT,farT,part*part);
     float stepLen=max(0.,min(dist,nextT)-previous);
     float path=previous+.5*stepLen;
     previous=nextT;
     vec3 field=eye+dir*path;
     field.y+=mid;
     float large=noise(field.xz*.72+flow+field.y*vec2(.17,.36));
     float fine=noise(field.xz*1.84+.94*large-flow*.66-field.y*vec2(.36,.63));
     float patchiness=.57*large+.43*fine;
     float fall=abs(field.y-1.16*(patchiness-.5)-.21*(eddy-.5));
     float amount=1.-smoothstep(.12*layers.z,.62*layers.z,fall);
     float haze=1.-smoothstep(3.,reachLimit,path);
     float mass=stepLen*amount*(.31+1.38*patchiness)*haze*haze;
     litDepth+=mass*smoothstep(-.34,1.32,field.y+.43*(fine-large));
     travel+=mass;
   }
 }
 float diagonal=min(abs(start-salt),abs(endZ-salt));
 float passes=1.-step(0.,(start-salt)*(endZ-salt));
 float transition=max(passes,1.-smoothstep(.0,.86,diagonal));
 float nearLayer=1.-smoothstep(1.4,4.15,abs(start-salt));
 vec2 twirl=at*vec2(26.,57.);
 vec2 offset=vec2(noise(twirl+vec2(.31,-.43)*t),noise(twirl*vec2(1.51,.53)+.79*t))-.5;
 // Looking along the mixed layer, refraction concentrates into undulating
 // horizontal streaks. Reuse the cloud's flow to keep both effects aligned.
 float sheet=dir.y+(salt-start)*.29+.04*(swell-.5)+.018*(eddy-.5);
 float fringe=(1.-smoothstep(.0,.095,abs(sheet)))*nearLayer*smoothstep(.4,2.,dist);
 float ripple=sin(182.*sheet+13.*offset.x+6.*eddy+t*.75);
 vec2 warp=offset*vec2(.014,.0045)*transition*nearLayer;
 warp.y+=.0038*fringe*ripple;
 vec2 pixel=clamp(at+warp,.001,.999);
 vec3 c=texture2D(sceneColor,pixel).rgb;
 // The salt side is clearer but loses most of its downwelling light.
 float below=smoothstep(cloud+.14,cloud+layers.z+.96,max(start,endZ));
 float shade=smoothstep(mid-.35,mid+1.56,start);
 float reach=1.-smoothstep(8.,23.,max(0.,abs(start-mid)-1.));
 float dim=1.-.68*shade;
 vec3 fog=mix(vec3(.277,.361,.336),vec3(.755,.80,.754),smoothstep(.12,.86,.38*swell+.41*eddy+.21*thread));
 fog*=dim*(.89+.18*smoothstep(-.64,.75,dir.y))*(1.-.76*dusk);
 fog=mix(fog,vec3(.055,.179,.158)*dim,smoothstep(2.,12.,contact)*.49);
 // Light in the fresh water travels farther sideways than it does
 // through the cloud. Backlight the branch silhouettes as we approach.
 float upper=1.-smoothstep(cloud-.75,mid+.24,start);
 float daylight=upper*(1.-smoothstep(6.,15.,abs(start-cloud)))*(1.-dusk);
 float depthWeight=smoothstep(.18,1.,dist);
 float reachSky=(.38+.62*smoothstep(-.71,.68,dir.y))*(1.-exp(-.24*max(0.,dist-1.6)));
 vec2 surface=eye.xz+(dir.xz+vec2(.47,.26)*dir.y)*min(.61*dist,8.);
 float shaft=noise(vec2(.84*surface.x-.54*surface.y,.54*surface.x+.84*surface.y)*vec2(.51,.29)+flow*.22);
 c+=vec3(.025,.111,.130)*daylight*reachSky*(.69+.78*shaft);
 c+=c*(1.-c)*.28*daylight;
 float coat=litDepth/(travel+.015);
 fog*=.86+.38*coat+.22*(thread-.5);
 fog+=vec3(.021,.022,.039)*daylight*(.55+thread);
 // Keep a faint nearby silhouette in the tracking camera. The eye camera
 // loses contrast across the entire volume.
 float nearBody=cameraFollow*(1.-smoothstep(5.1,6.8,dist))*.57;
 float cover=(1.-exp(-max(.0,travel)*layers.w))*(1.-nearBody)*depthWeight;
 // A restrained tracking light separates the hood and tab from the dark
 // wall. The falloff uses camera distance and disappears in the eye view.
 float radius=length((at-.5)*vec2(1.25,1.));
 float cone=1.-smoothstep(.13,.61,radius);
 float fill=cameraFollow*shade*(1.-smoothstep(4.7,9.5,dist))*(.57+.58*cone);
 c*=mix(vec3(1.),vec3(.48,.59,.64),below);
 c+=fill*(vec3(.019,.039,.049)+c*1.17)*(1.-.82*dusk);
 // Very little downwelling daylight reaches below the sulfur layer.
 c+=vec3(.016,.053,.051)*shade*max(.0,dir.y);
 c+=vec3(.011,.044,.041)*cameraFollow*shade*cone*(1.-exp(-dist*.35));
 // Attenuate light from the solid surface before mixing in the
 // foreground cloud. The distance to an occluded branch must not
 // change the brightness of water in front of it.
 c*=1.-.68*shade*smoothstep(7.,22.,dist);
 c=mix(c,fog*(1.-.68*shade*smoothstep(7.,22.,contact)),cover*reach);
 c+=vec3(.014,.029,.027)*fringe*(.55+.45*ripple)*(1.-.8*dusk);
 gl_FragColor=vec4(c,1.);
}`
export class Strata {
  declare layer: ReturnType<typeof import('./layers.ts').waterColumn>
  declare bank?: ReturnType<typeof island>
  declare buffer: T.WebGLRenderTarget<T.Texture>
  declare quad: T.Scene
  declare camera: T.OrthographicCamera
  declare u: Record<string, T.IUniform>
  declare sheet: T.Mesh<T.BufferGeometry, T.ShaderMaterial>

  constructor(world, layer) {
    this.layer = layer
    if (world.dive.site.id === 2) this.bank = island(world, layer.cloud)
  }
  setup() {
    this.buffer = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1) })
    this.quad = new T.Scene()
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    const { salt, cloud, width, density } = this.layer
    this.u = {
      billows: { value: fogTexture() },
      sceneColor: { value: this.buffer.texture },
      sceneDepth: { value: this.buffer.depthTexture },
      layers: { value: new T.Vector4(salt, cloud, width, density) },
      eye: { value: V() },
      rays: { value: new T.Matrix4() },
      clipRange: { value: new T.Vector2() },
      cameraFollow: { value: 1 },
      t: { value: 0 },
      dusk: { value: 0 },
    }
    this.sheet = mesh(
      this.quad,
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: this.u,
        depthTest: false,
        depthWrite: false,
        vertexShader: 'varying vec2 at; void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: fragment,
      }),
    )
  }
  active(depth) {
    if (this.bank) this.bank.visible = depth > 7
    return depth > Math.min(this.layer.salt - 4.22, this.layer.cloud - 18)
  }
  render(world) {
    if (!this.buffer) this.setup()
    const { renderer: r, scene, camera: c, sea } = world
    const { width: w, height: h } = r.domElement
    if (this.buffer.width !== w || this.buffer.height !== h) this.buffer.setSize(w, h)
    const target = r.getRenderTarget()
    r.setRenderTarget(this.buffer)
    r.render(scene, c)
    r.setRenderTarget(target)
    const u = this.u
    u.eye.value.copy(c.position)
    u.rays.value.copy(c.matrixWorld).setPosition(0, 0, 0).multiply(c.projectionMatrixInverse)
    u.clipRange.value.set(c.near, c.far)
    u.t.value = world.time
    u.dusk.value = sea.u.dusk.value
    u.cameraFollow.value = world.state.view === 2 ? 0 : 1
    r.render(this.quad, this.camera)
  }
  dispose() {
    this.u?.billows.value.dispose()
    this.buffer?.dispose()
    this.sheet?.geometry.dispose()
    this.sheet?.material.dispose()
  }
}
