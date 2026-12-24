import * as T from 'three'

// In the turbid water at the Shores, the broad light in the water
// column has far less detail than the moving sand, wildlife or swimmer.
// Integrate it once per cone of rays and reuse it at every silhouette.
// Nothing from the scene is downsampled into this buffer.
const fragment = `
uniform sampler2D lightField;
uniform float fog, siltDepth, t, dusk, fade;
uniform vec3 tint, abyss, eye;
uniform vec2 forecast;
varying vec3 direction;
void main(){
  vec3 ray=normalize(direction);
  vec3 key=normalize(vec3(-.47,1.,-.26));
  float forward=max(0.,dot(ray,key));
  float vertical=smoothstep(-.55,.68,ray.y);
  float height=max(0.,-eye.y);
  float reach=clamp(2.1/max(.06,fog),4.5,13.);
  float sky=1.-.78*forecast.x;
  vec2 drift=vec2(.018,-.011)*t;
  vec3 origin=vec3(eye.x,min(eye.y,0.),eye.z);
  float light=.0, weight=.0, mist=.0;
  for(int i=0;i<7;i++){
    // More samples near the observer. Suspended streaks are advected in
    // metres and projected back toward the same light as the rippled sand.
    float u=(float(i)+.48)/7.;
    float range=reach*u*(.64+.36*u);
    vec3 p=origin+range*ray;
    vec2 surface=p.xz+p.y*vec2(.47,.26);
    vec2 beam=vec2(.92*surface.x+.39*surface.y,surface.y-.3*surface.x);
    vec4 broad=texture2D(lightField,beam*vec2(.058,.036)+drift*.24);
    vec4 strand=texture2D(lightField,beam*vec2(.117,.064)-drift*.31+broad.ag*.054);
    float thin=smoothstep(.32,.93,strand.a);
    vec2 ripple=beam*vec2(.21,.096)+drift*.41+strand.gb*.032;
    float fine=texture2D(lightField,ripple).a;
    float pattern=smoothstep(.32,.9,broad.a)*(.22+.67*thin+.53*fine)
                 +.13*strand.r+.26*smoothstep(.42,.93,fine);
    float w=exp(-range*fog*.71)*(.65+.72*u);
    light+=w*pattern;
    weight+=w;
    // Slumped sheets of suspended sand collect around the game's layer.
    vec2 parcel=p.xz*vec2(.019,.027)+p.y*vec2(-.014,.106)+drift*.09;
    float roll=texture2D(lightField,parcel).a;
    float layer=1.-smoothstep(.34,3.04,abs(p.y+siltDepth+(roll-.5)*1.58));
    mist+=w*(.14+.86*layer)*(.28+.81*roll);
  }
  light/=weight;
  mist/=weight;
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
  float bottomBounce=(1.-smoothstep(-.69,.16,ray.y))*(1.-smoothstep(11.,25.,height));
  base+=vec3(.036,.056,.048)*bottomBounce*(.76+.61*light);
  base+=mix(tint,vec3(.82,.96,.72),.43)*shafts*(.38+.23*vertical);
  base+=vec3(.59,.8,.69)*nearSun*sunlit*(.12+.21*nearSun);
  base+=vec3(.081,.116,.078)*top*smoothstep(-.1,.24,ray.y);
  // Cool the deeper light. Keep green dominant under the silt.
  base*=mix(vec3(.92,.94,1.05),vec3(.65,.95,1.06),smoothstep(4.,30.,height));
  base*=1.-.32*forecast.x;
  base*=1.-.79*fade;
  vec3 twilight=mix(base,base*vec3(.8,.57,.57)+vec3(.11,.048,.028)*top*vertical,
                     smoothstep(.0,.55,dusk));
  vec3 water=mix(twilight,base*vec3(.04,.23,.38)+vec3(.001,.011,.041),smoothstep(.55,1.,dusk));
  gl_FragColor=vec4(water,1.);
}`

export class ShelfLight {
  declare field: T.WebGLRenderTarget<T.Texture>
  declare scale: T.Vector2
  declare axes: T.Matrix4
  declare view: T.OrthographicCamera
  declare quad: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  declare water: T.IUniform<number>

  constructor(world, forecast) {
    const { sea, camera } = world
    this.field = new T.WebGLRenderTarget(1, 1, { depthBuffer: false })
    this.scale = new T.Vector2()
    this.axes = new T.Matrix4()
    this.view = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({
      uniforms: { ...sea.u, forecast, eye: {value: camera.position}, axes: {value: this.axes} },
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
