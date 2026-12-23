import * as T from 'three'

// The surface renderer adds the sky and moving water after opaque geometry.
// Blending glass into that first pass would show the clear colour instead
// of the beach. Draw just the two inner panes over the finished view. The
// original depth texture still hides the glass behind fingers and straps.
const vertex = `
uniform mat4 clipFromMask;
uniform vec3 eyeInMask;
varying vec2 inPane;
varying float grazing;
void main(){
  gl_Position=clipFromMask*vec4(position,1.);
  inPane=position.xy;
  // The left and right sweeps have opposite windings.
  float facing=abs(dot(normalize(eyeInMask-position),normal));
  grazing=1.-clamp(facing,0.,1.);
}`
const fragment = `
uniform sampler2D distances;
varying vec2 inPane;
varying float grazing;
void main(){
  if(gl_FragCoord.z>texelFetch(distances,ivec2(gl_FragCoord.xy),0).r)discard;
  // Beads cling to the glass in mask space. Filter out subpixel glints
  // as the swimmer lowers the goggles into the water.
  vec2 p=inPane*142.;
  vec2 cell=floor(p);
  vec3 h=fract(cell.xyx*vec3(.1031,.103,.0973));
  h+=dot(h,h.yzx+33.33);
  vec3 seed=fract((h.xxy+h.yzz)*h.zyx);
  float aa=max(.003,length(fwidth(p))*.44);
  vec2 q=(fract(p)-.18-.64*seed.xy)*vec2(1.,.72+.29*seed.x);
  float radius=.014+.104*pow(seed.z,3.);
  float d=length(q);
  float bead=(1.-smoothstep(radius-aa,radius+aa,d))*(1.-smoothstep(.015,.14,aa));
  float shine=1.-smoothstep(.08,.57,length(q/radius-vec2(-.35,.59)));
  float lip=smoothstep(.43,.98,d/radius);
  float rim=grazing*grazing*grazing;
  vec3 tint=mix(vec3(.018,.18,.22),vec3(.37,.64,.71),rim);
  tint+=vec3(.76,.86,.87)*bead*(shine+.62*lip*max(0.,-q.y/radius));
  gl_FragColor=vec4(tint,min(1.,.23+.47*rim+.39*bead));
}`

type OpticalMesh = T.Mesh<T.BufferGeometry,T.ShaderMaterial>

export function lensFilm(held: T.Group, distances: T.IUniform) {
  let frame: OpticalMesh
  held.traverse(o => {
    if ((o as OpticalMesh).material?.userData.optical) frame = o as OpticalMesh
  })
  if (!frame) return
  // Keep the worn mask and the mirror pass intact. Both subsets reuse the
  // original vertex buffers. Only their small index arrays differ.
  const original = frame.geometry
  const rim = new T.BufferGeometry(), glass = new T.BufferGeometry()
  for (const [key, attr] of Object.entries(original.attributes)) rim.setAttribute(key,attr)
  for (const key of ['position','normal']) glass.setAttribute(key,original.attributes[key])
  const panes: number[] = [], skirt: number[] = []
  for (const i of original.index.array) {
    const indices = original.attributes.surface.getZ(i)>2.5 ? panes : skirt
    indices.push(i)
  }
  rim.setIndex(skirt)
  glass.setIndex(panes)
  const eye = new T.Vector3(), clip = new T.Matrix4()
  const material = new T.ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment,
    uniforms: { distances, eyeInMask: {value:eye}, clipFromMask: {value:clip} },
    side: T.DoubleSide, depthWrite: false, depthTest: false, transparent: true,
  })
  material.forceSinglePass = true
  const film = new T.Mesh(glass,material)
  film.frustumCulled = film.visible = false
  return {
    film,
    prepare(camera: T.Camera) {
      film.visible = false
      if (!held.visible) return
      frame.worldToLocal(eye.copy(camera.position))
      if (eye.z >= .17) return
      clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(frame.matrixWorld)
      film.visible = true
      frame.geometry = rim
    },
    restore() { frame.geometry = original },
    dispose() {
      material.dispose()
      glass.dispose()
      rim.dispose()
    },
  }
}
