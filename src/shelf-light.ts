import * as T from 'three'

// Evening in the green water of the Shores. The sea takes the red out of the
// light first, so what the whole sky still sends down stays green. A low sun
// adds gold near the surface, which turns green as well on the way down.
// Further down than 4 m this gives way, and from 8 m the water is as dim and as
// blue green as it was.
// Takes the water by day, the dark evening of the depths, the depth of the
// lens and how far the view turns to the sun.
export const shelfEvening = `
float lateSun(float height){
  return (1.-smoothstep(0.,12.,height))*(1.-smoothstep(.53,.57,dusk));
}
vec3 shelfEvening(vec3 water,vec3 dark,float height,float sun){
  const vec3 bright=vec3(.2126,.7152,.0722);
  vec3 gold=vec3(1.,.68,.38)*exp(-height*vec3(.19,.04,.10));
  vec3 lit=water*vec3(.68,.66,.65)+vec3(.054,.052,.050)+gold*(.04+.55*water.g)*sun;
  vec3 late=mix(water*dot(dark,bright)/dot(water,bright),lit,lateSun(height));
  return mix(late,dark,max(smoothstep(4.,8.,height),smoothstep(.53,.57,dusk)));
}`

// In the turbid water at the Shores, the broad light in the water
// column has far less detail than the moving sand, wildlife or swimmer.
// Integrate it once per cone of rays and reuse it at every silhouette.
// Nothing from the scene is downsampled into this buffer.
const fragment = `
uniform sampler2D lightField;
uniform float fog, siltDepth, t, dusk, fade, north;
uniform vec4 visit;
uniform vec3 tint, abyss, eye;
uniform vec2 forecast;
varying vec3 direction;
${shelfEvening}
void main(){
  vec3 ray=normalize(direction);
  float height=max(0.,-eye.y);
  // The evening sun stands over the open sea. However low it is, the surface
  // bends its light down to 42 degrees. The beams turn that way around the
  // lens, or they would sweep past a diver who sinks out of the last light.
  vec2 seaward=vec2(-sin(north),cos(north));
  // Diffusion removes the key gradually. Keep the pivot on the
  // daytime ray through the lens as the evening path narrows.
  vec2 turn=smoothstep(0.,.2,dusk)*(1.-smoothstep(0.,30.,height))*(1.11*seaward-vec2(-.607,-.607));
  vec3 key=normalize(vec3(-.607+turn.x,1.,-.607+turn.y));
  float forward=max(0.,dot(ray,key));
  float vertical=smoothstep(-.55,.68,ray.y);
  float reach=clamp(2.1/max(.06,fog),4.5,13.);
  float sky=(1.-.78*forecast.x)*(.72+.32*visit.z);
  float drift=visit.x+visit.y;
  float centre=siltDepth+.68*sin(drift*.16+eye.x*.22);
  // Any pattern sampled at a few distances from the lens turns into rings
  // around it. The murk is even, and only the silt varies with the depth.
  float weight=.0, mist=.0;
  for(int i=0;i<7;i++){
    float u=(float(i)+.48)/7.;
    float range=reach*u*(.64+.36*u);
    float w=exp(-range*fog*.71)*(.65+.72*u);
    weight+=w;
    // Slumped sheets of suspended sand collect around the game's layer.
    float layer=1.-smoothstep(.34,3.04,abs(min(eye.y,0.)+range*ray.y+centre));
    mist+=w*(.14+.86*layer)*(.49+.34*visit.w);
  }
  mist/=weight;
  // Beams stay straight and meet in the sun, as in the open sea. Haze this
  // dense leaves a trace of them, and only on the way up to the light.
  vec2 across=ray.xz+ray.y*(vec2(.607,.607)-turn);
  vec2 lens=eye.xz+min(eye.y,0.)*vec2(.607,.607);
  float rate=length(across);
  // Look up the footprint on the surface, filtered over the length
  // of the visible column. Sky light spreads quickly in this water.
  vec2 patchAt=lens+.63*reach*across;
  vec2 sea=vec2(.92*patchAt.x+.39*patchAt.y,patchAt.y-.3*patchAt.x);
  float broad=textureLod(lightField,sea*vec2(.058,.036)+vec2(.0047,-.0073)*t,2.+rate).a;
  float light=.27+1.27*(broad-.5)*smoothstep(.34,.94,ray.y)*exp(-.058*height);
  float sunlit=(1.-smoothstep(3.,43.,height))*sky;
  float top=exp(-height*.083);
  float nearSun=forward*forward;
  // Fine particles fill in the sunbeams. Let the diffuse light near
  // the sand survive below the strongest silt layer.
  float shafts=(light-.39)*(.41+.75*forward)*sunlit*(1.-.51*mist);
  // The top metre picks up a brighter, slightly cooler band from the
  // diffuse sky. Keep green ambient light even in the shadows above sand.
  vec3 base=abyss*(.64+.43*vertical)+tint*(.034+.24*vertical*vertical);
  base+=vec3(.019,.04,.032)*(1.-vertical)*sunlit;
  base=mix(base,vec3(.33,.48,.365),mist*.56);
  // Diffuse green backscatter over sand on less transparent days.
  base=mix(base,vec3(.157,.335,.218),visit.w*(.10+.13*mist)*top);
  float bottomBounce=(1.-smoothstep(-.69,.16,ray.y))*(1.-smoothstep(11.,25.,height));
  base+=vec3(.036,.056,.048)*bottomBounce*(.76+.61*light);
  base+=mix(tint,vec3(.82,.96,.72),.43)*shafts*(.38+.23*vertical);
  // The far side of the cone faces the sun through two to three
  // attenuation lengths of water. Light returning from below has
  // also travelled to the sand and back and loses most of its red.
  float diffusion=exp(-.072*height)*(1.-.48*mist);
  float noon=1.-smoothstep(.16,.52,dusk);
  base*=mix(vec3(1.),mix(vec3(.68,.72,.86),vec3(1.03,1.,1.07),vertical),noon);
  base+=vec3(.54,.81,.72)*nearSun*sunlit*(.12+(.18+.21*noon)*nearSun);
  base+=vec3(.085,.157,.152)*diffusion*vertical*vertical*sky*noon;
  base+=vec3(.081,.116,.078)*top*smoothstep(-.45,.6,ray.y);
  // Cool the deeper light. Keep green dominant under the silt.
  base*=mix(vec3(.92,.94,1.05),vec3(.65,.95,1.06),smoothstep(4.,30.,height));
  base*=1.-.32*forecast.x;
  base*=1.-.79*fade;
  // Green water takes the red out of a low sun within a few metres. Below
  // that the evening is a dim blue green, with nothing brown left in it.
  float low=exp(-.62*height)*vertical;
  vec3 evening=base*mix(vec3(.25,.43,.57),vec3(.62,.55,.57),low)+vec3(.105,.034,.022)*low*vertical;
  float toSun=.5+.5*dot(ray,key);
  float glow=toSun*toSun*toSun*toSun+.35*smoothstep(-.4,.3,ray.y);
  // The beams that turned towards the sun gather overhead. Take that back.
  evening=shelfEvening(base,evening*(1.-.08*(1.-smoothstep(.53,.57,dusk))*smoothstep(4.,8.,height)*sky),height,glow*sky);
  vec3 twilight=mix(base,evening,smoothstep(.0,.55,dusk));
  vec3 water=mix(twilight,base*vec3(.04,.23,.38)+vec3(.001,.011,.041),smoothstep(.55,1.,dusk));
  // Without a pattern in it the even haze would show the steps of 8 bits.
  water+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  gl_FragColor=vec4(water,1.);
}`
export { fragment as shelfWater }

export class ShelfLight {
  declare field: T.WebGLRenderTarget<T.Texture>
  declare scale: T.Vector2
  declare axes: T.Matrix4
  declare view: T.OrthographicCamera
  declare quad: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  declare water: T.IUniform<number>

  constructor(world, forecast, north: T.IUniform<number>) {
    const { sea, camera } = world
    this.field = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
    this.scale = new T.Vector2()
    this.axes = new T.Matrix4()
    this.view = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: { ...sea.u, forecast, north, eye: {value: camera.position}, axes: {value: this.axes} },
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
    // The seabed, animals, gear and sky must all recede into the same
    // colour at a given pixel, even when the light field is moving.
    this.water = sea.u.sandyShelf
    sea.shelfLight = this
    world.scene.traverse(({material}) => this.attach(material))
  }
  attach(material) {
    if (!material?.isShaderMaterial || material.uniforms.sandyShelf !== this.water ||
        material.defines.SHORES_LIGHT) return
    material.defines.SHORES_LIGHT = 1
    material.uniforms = { ...material.uniforms,
      shelfLight: {value: this.field.texture}, shelfScale: {value: this.scale} }
  }
  render(world, dry, lens?) {
    const { renderer: r, camera } = world
    const { width, height } = r.domElement
    if (dry || !width || !height) {
      this.scale.set(0, 0)
      return
    }
    const step = Math.max(world.low ? 10 : 6, Math.max(width, height) / 264)
    this.field.setSize(Math.min(264, Math.ceil(width / step)), Math.min(264, Math.ceil(height / step)))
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
    this.quad.geometry.dispose()
    this.quad.material.dispose()
  }
}
