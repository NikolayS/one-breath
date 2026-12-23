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
  const bank = group(scene, -3.89, -cloud + 0.66, -0.16)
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
    const y = -0.32 * r - 0.4 * r * r - 0.23 * x - 0.06 * z + offset
    // Below the water divide the skirt retreats into darkness. Break
    // up the side profile with undercuts between sediment shelves.
    const flank = Math.sin(3.8 * r + z) * 0.11 + 0.19 * Math.sin(2.9 * z + r * 1.1)
    return V(x - 0.29 * r - 0.196 * r * r + flank, y, z + 0.18 * r + r*r*.154)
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

const fragment =
  `
varying vec2 at;
uniform sampler2D sceneColor,sceneDepth;
uniform vec3 eye;
uniform vec4 layers;
uniform vec2 clipRange;
uniform mat4 rays;
uniform float t,dusk,cameraFollow;
` +
  valueNoise +
  `
float wind(vec2 x){
 return .63*noise(x*.87)+.25*noise(x*2.53)+.12*noise(x*7.6);
}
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
 vec2 p=eye.xz+dir.xz*contact;
 // Sample vertical as well as horizontal structure around the lens.
 // A horizontal texture alone stretches into streaks inside the cloud.
 float levelAtEye=start+delta*contact-mid;
 float inside=1.-smoothstep(-.28,.84,boundary);
 vec2 side=vec2(.74*p.x-.67*p.y,levelAtEye*1.37);
 float swell=mix(wind(p*.57+flow),wind(side*.69-flow),.61*inside);
 float eddy=wind(p*1.82+vec2(.29,-.18)*levelAtEye+vec2(-.047,.022)*t+.58*swell);
 eddy=mix(eddy,noise(vec2(side.x+.4*p.x,levelAtEye)*3.23+.82*swell+flow),.53*inside);
 // Integrate on a finite section of this ray. Weight distant scattering by
 // how far the light must travel through the clear water in front of it.
 float bound=layers.z*.5+.98;
 float midDist=(mid-start)/(abs(delta)>.0001?delta:.0001);
 float halfSpan=bound/max(.0001,abs(delta));
 float nearT=max(0.,midDist-halfSpan);
 float farT=min(min(dist,26.),midDist+halfSpan);
 float travel=0.;
 float reachLimit=mix(16.,24.,smoothstep(-.57,.57,start-mid));
 if (farT>nearT) {
   // Concentrate the same nine samples near the eye. A uniform
   // 26 m march could skip the whole foreground when the ray missed
   // the bank, leaving a bright island-shaped cutout in the fog.
   float previous=nearT;
   for(int i=0;i<9;i++){
     float part=(float(i)+1.)/9.;
     float nextT=mix(nearT,farT,part*part);
     float stepLen=nextT-previous;
     float path=.5*(previous+nextT);
     previous=nextT;
     vec2 uv=eye.xz+dir.xz*path+vec2(.37,-.63)*(start+delta*path-mid);
     float patchiness=.58*noise(uv*.73+flow)+.29*noise(uv*1.89-flow*.66)+.13*noise(uv*5.7+flow);
     float level=start+path*delta;
     float fall=abs(level-mid+.93*(patchiness-.5)+.28*(eddy-.5));
     float amount=1.-smoothstep(.15*layers.z,.66*layers.z,fall);
     float haze=1.-smoothstep(3.,reachLimit,path);
     travel+=stepLen*amount*(.41+1.2*patchiness)*haze*haze;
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
 float ripple=sin(218.*sheet+7.*offset.x+t*.75);
 vec2 warp=offset*vec2(.014,.0045)*transition*nearLayer;
 warp.y+=.0055*fringe*ripple;
 vec2 pixel=clamp(at+warp,.001,.999);
 vec3 c=texture2D(sceneColor,pixel).rgb;
 // The salt side is clearer but loses most of its downwelling light.
 float below=smoothstep(cloud+.14,cloud+layers.z+.96,max(start,endZ));
 float shade=smoothstep(mid-.35,mid+1.56,start);
 float reach=1.-smoothstep(8.,23.,max(0.,abs(start-mid)-1.));
 float dim=1.-.68*shade;
 vec3 fog=mix(vec3(.228,.314,.295),vec3(.79,.84,.75),smoothstep(.12,.86,.54*swell+.46*eddy));
 fog*=dim*(.89+.18*smoothstep(-.64,.75,dir.y))*(1.-.76*dusk);
 fog=mix(fog,vec3(.055,.179,.158)*dim,smoothstep(2.,12.,contact)*.49);
 float depthWeight=smoothstep(.18,1.,dist);
 // Keep a faint nearby silhouette in the tracking camera. The eye camera
 // loses contrast across the entire volume.
 float nearBody=cameraFollow*(1.-smoothstep(5.1,6.8,dist))*.42;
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
 c+=vec3(.021,.047,.043)*fringe*(.55+.45*ripple)*(1.-.8*dusk);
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
    this.buffer?.dispose()
    this.sheet?.geometry.dispose()
    this.sheet?.material.dispose()
  }
}
