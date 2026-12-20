// Forward scatter is strongest close to a bright/dark boundary. Use a
// single mipmapped colour target instead of separate full-size blur passes.
// Keep the HUD out of the lens and leave the same image in photo captures.
import * as T from 'three'

export class ArchLens {
  declare target: T.WebGLRenderTarget<T.Texture>
  declare scene: T.Scene
  declare camera: T.OrthographicCamera
  declare u: Record<string, T.IUniform>
  declare quad: T.Mesh<T.BufferGeometry, T.ShaderMaterial>

  constructor(low) {
    this.target = new T.WebGLRenderTarget(1, 1, {
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      stencilBuffer: false,
    })
    this.scene = new T.Scene()
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    this.u = {
      frameImage: { value: this.target.texture },
      size: { value: new T.Vector2(1, 1) },
      time: { value: 0 },
    }
    const material = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: this.u,
      defines: low ? { LIGHT_LENS: 1 } : {},
      vertexShader: `
        varying vec2 at;
        void main(){at=uv; gl_Position=vec4(position.xy,0.,1.);}
      `,
      fragmentShader: `
        varying vec2 at;
        uniform sampler2D frameImage;
        uniform vec2 size;
        uniform float time;
        float grain(vec2 v){
          vec3 p=fract(v.xyx*vec3(.1031,.103,.0973));
          p+=dot(p,p.yzx+33.33);
          return fract((p.x+p.y)*p.z);
        }
        void main(){
          vec2 f=at-.5;
          float radial=dot(f,f);
          float level=log2(max(384.,min(size.x,size.y))/720.);
          // The lens target is the exact backing-store size. Read its
          // centre texel without filtering, then gather the softer halo.
          vec3 raw=texelFetch(frameImage,ivec2(gl_FragCoord.xy),0).rgb;
          vec3 local=textureLod(frameImage,at,max(1.,1.+level*.52)).rgb;
          vec3 mist=textureLod(frameImage,at,3.42+level).rgb;
          vec3 field=textureLod(frameImage,at,round(5.97+level)).rgb;
          vec3 color=mix(raw,local,.19+.31*radial);
          color=mix(color,mist,.074);
          // A narrow penumbra and a much fainter long tail. Scatter in
          // water favours blue. A bright opening still veils a dark edge.
          color+=max(vec3(.0),mist-raw)*vec3(.17,.21,.25);
          color+=max(vec3(.0),field-raw)*vec3(.11,.135,.184);
          #ifndef LIGHT_LENS
            vec3 farGlow=textureLod(frameImage,at,7.1+level).rgb;
            color+=max(vec3(.0),farGlow-raw)*vec3(.052,.061,.085);
          #endif
          color+=vec3(.008,.012,.019)*field.b;
          // Allow a little shadow detail to emerge in a wall-facing
          // shot. Keep a dark outline against the sunlit opening.
          color+=color*vec3(.27,.32,.19)*(1.-smoothstep(.07,.38,field.b));
          color*=1.-.28*radial;
          // Fine luminance grain prevents visible colour steps in clear
          // blue water. Hold the grain still for reduced motion and pause.
          vec2 p=gl_FragCoord.xy;
          float g=grain(p+mod(floor(time*23.),127.)*vec2(13.,7.))-.5;
          color+=g*(.005+.009*smoothstep(.015,.4,color.b));
          gl_FragColor=vec4(max(vec3(.0),color),1.);
        }
      `,
    })
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), material)
    this.scene.add(this.quad)
  }

  render(renderer, scene, camera, time) {
    const { width, height } = renderer.domElement
    this.target.setSize(width, height)
    this.u.size.value.set(width, height)
    this.u.time.value = time
    const previous = renderer.getRenderTarget()
    renderer.setRenderTarget(this.target)
    try {
      renderer.render(scene, camera)
    } finally {
      renderer.setRenderTarget(previous)
    }
    renderer.render(this.scene, this.camera)
  }

  dispose() {
    this.target.dispose()
    this.quad.geometry.dispose()
    this.quad.material.dispose()
  }
}
