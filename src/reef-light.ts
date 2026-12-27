import * as T from 'three'
import { smooth } from './engine.ts'

// The shore bearing is measured from -Z toward +X. The passage faces
// the open Gulf, with its mesh rotated around +Y from local -Z.
export const dahabShore = .30 * Math.PI
export const dahabAxis = Math.PI - dahabShore
// Use the same sight line in a public replay and on the buoy line.
// Start to give the plate camera control well before a turn.
export function archView(site: number, depth: number, target: number, turnAge: number) {
  if (site !== 1) return 0
  // On ascent the blade sweeps across the opening. Give the athlete
  // back the side view during the pivot, including an unplanned turn.
  return smooth((depth - 34) / 14) * (1 - smooth((depth - 72) / 13)) *
    smooth((target - depth - 6) / 10) * (1 - smooth(turnAge / 1.15))
}
// Both sides of the Blue Hole use the same transition against the
// surface. An earlier cutoff on one side leaves a visible mesh edge.
export const archRimDepth = 3.5
export const dahabFade = `smoothstep(1.+.95*noise(P.xz*.85),${archRimDepth},-P.y)`
// A swimmer who has left the buoy sees the stone that is right below, as on
// the walls. `close` is 0 in every view from the line.
export const dahabCover = `mix(${dahabFade},smoothstep(.0,.25,-P.y),close)`

// Only the lip blends into the refracted sky. A per-pixel branch still
// incurred the cost of the water shader across much of the shallow wall.
// Put the affected triangles of both meshes in one draw. Copy the exact
// normals and ambient occlusion at the shared edges to keep the seam lit.
export function splitRim(parts: T.BufferGeometry[], rimDepth: number) {
  const xyz: number[] = [], normals: number[] = [], light: number[] = [], rim: number[] = []
  for (const geometry of parts) {
    const { position, normal, lightAccess } = geometry.attributes
    const indices = geometry.index.array
    const lookup = new Int32Array(position.count).fill(-1)
    let kept = 0
    for (let i = 0; i < indices.length; i += 3) {
      const a = indices[i], b = indices[i + 1], c = indices[i + 2]
      if (Math.max(position.getY(a), position.getY(b), position.getY(c)) <= -rimDepth) {
        indices[kept++] = a
        indices[kept++] = b
        indices[kept++] = c
        continue
      }
      for (let k = i; k < i + 3; k++) {
        const j = indices[k]
        if (lookup[j] < 0) {
          lookup[j] = xyz.length / 3
          xyz.push(position.getX(j), position.getY(j), position.getZ(j))
          normals.push(normal.getX(j), normal.getY(j), normal.getZ(j))
          if (lightAccess) light.push(lightAccess.getX(j))
        }
        rim.push(lookup[j])
      }
    }
    geometry.setIndex(new T.BufferAttribute(indices.subarray(0, kept), 1))
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3))
  if (light.length) g.setAttribute('lightAccess', new T.Float32BufferAttribute(light, 1))
  g.setIndex(rim)
  return g
}

// The regular cliff material blends into daylight over the upper 5.2 m.
// Give the rest of the wall and any fully submerged boulders the same
// stone, light field and fog without compiling a sky lookup into them.
export const cliffRimDepth = 5.2
// How much of the stone shows at the lip. A swimmer who has left the buoy
// sees what is right below. The view from the line is kept.
export const lipCover = `
#ifdef REEF_CREST
uniform float reefTop;
#endif
float lipCover(vec3 P){
  float margin=.62+noise(P.xz*.72)*1.61;
  float cover=smoothstep(margin-.36,margin+2.7,-P.y);
  #ifdef REEF_CREST
  float close=reefTop*step(cameraPosition.y,0.)*(1.-smoothstep(3.4,7.,distance(cameraPosition,P)));
  cover=mix(cover,smoothstep(.0,.25,-P.y),close);
  #endif
  return cover;
}`

export function splitCliff(wall: T.Mesh<T.BufferGeometry, T.ShaderMaterial>,
  rocks: T.InstancedMesh<T.BufferGeometry, T.ShaderMaterial>) {
  const rim = wall.material
  const depth = rim.defines.DAHAB_RIM ? archRimDepth : cliffRimDepth
  const deep = new T.ShaderMaterial({
    uniforms: { ...rim.uniforms },
    defines: { ...rim.defines, SUBMERGED_REEF: 1 },
    vertexShader: rim.vertexShader, fragmentShader: rim.fragmentShader, side: rim.side,
  })
  wall.material = rocks.material = deep
  const lip = new T.Mesh(splitRim([wall.geometry], depth), rim)
  lip.renderOrder = wall.renderOrder
  lip.userData.sceneryMargin = wall.userData.sceneryMargin
  wall.add(lip)
  // The driver builds a shader again for every shape of vertex. Give the
  // boulders the one the wall has. They light themselves and ignore this.
  wall.geometry.deleteAttribute('uv')
  rocks.geometry.setAttribute('lightAccess', new T.BufferAttribute(new Float32Array(rocks.geometry.attributes.position.count), 1))

  // Classify by transformed bounds so a rock spanning the blend keeps
  // refraction across its entire silhouette, even after it rotates.
  const bound = new T.Sphere(), m = new T.Matrix4()
  if (!rocks.geometry.boundingSphere) rocks.geometry.computeBoundingSphere()
  const shallow: number[] = []
  let kept = 0
  for (let i = 0; i < rocks.count; i++) {
    rocks.getMatrixAt(i, m)
    bound.copy(rocks.geometry.boundingSphere).applyMatrix4(m)
    if (bound.center.y + bound.radius > -depth) m.toArray(shallow, shallow.length)
    else rocks.setMatrixAt(kept++, m)
  }
  rocks.count = kept
  if (shallow.length) {
    const fringe = new T.InstancedMesh(rocks.geometry, rim, shallow.length / 16)
    fringe.instanceMatrix.array.set(shallow)
    fringe.userData.sceneryMargin = rocks.userData.sceneryMargin
    rocks.add(fringe)
  }
}

// What covers old coral rock in the sun off Sinai: small colonies packed side
// by side, turf and coralline crust. The larger corals stand on it.
export const reefCrust = `
#ifdef ARCH_STONE
// The same patches on every side of a fold. Laid on in flat sheets they were
// drawn out down the lip, and ended in straight seams where two sheets met.
float inStone(vec3 p){
  float k=floor(p.z),f=p.z-k;
  return mix(noise(p.xy+k*vec2(17.3,9.1)),noise(p.xy+(k+1.)*vec2(17.3,9.1)),f*f*(3.-2.*f));
}
#endif
float grownCover(float y){return 1.-smoothstep(9.,23.,-y);}
vec3 crustSkin=vec3(-1.);
vec3 reefCrust(vec3 P,vec3 n,float grain){
  // Where two rocks blend, both ask for the same place.
  if(crustSkin.x<0.){
    // The corners of a coarse crest share a normal that none of its faces has.
    vec3 fold=normalize(cross(dFdx(P),dFdy(P))),a=abs(mix(n,dot(fold,n)<0.?-fold:fold,.8));
    // Look along the axis that the face is turned to most. A slope that was
    // still projected from the side drew every colony out into a stripe.
    vec2 q=a.y>max(a.x,a.z)?P.xz:a.x>a.z?P.zy:P.xy;
    q+=.10*sin(q.yx*2.9+1.3*sin(q*1.7));
    vec2 g=q*3.1;
    float step_=max(length(dFdx(g)),length(dFdy(g))),far=smoothstep(.05,.34,step_),dome=.52,own=.5;
    if(far<1.){
      vec2 low=floor(g-.5),home=low;
      float best=9.;
      for(int i=0;i<4;i++){
        vec2 c=low+vec2(float(i&1),float(i>>1));
        float h=hash(c+3.1);
        vec2 to=g-c-.5-.6*(vec2(h,fract(h*7.31))-.5);
        float d=dot(to,to)/((.50+.55*h)*(.50+.55*h));
        if(d<best){best=d;home=c;}
      }
      own=mix(hash(home+1.3),.5,far);
      dome=mix(1.-smoothstep(.02,1.10,best),.52,far);
    }
    float knob=step_<.28?mix(noise(q*31.),.5,smoothstep(.06,.28,step_)):.5,kind;
    #ifdef ARCH_STONE
    kind=fract(2.3*inStone(P*.62+4.)+.30*own);
    #else
    kind=fract(3.1*texture2D(lightField,q*.021).a+.30*own);
    #endif
    // One kind creeps in between the knobs of the next. A plain line between
    // two flat colours looked like camouflage paint.
    kind=clamp(kind+.30*(knob-.5)+.16*(dome-.5),0.,1.);
    vec3 turf=mix(vec3(.44,.38,.28),vec3(.55,.49,.39),own);
    vec3 s=kind<.40?mix(vec3(.50,.37,.21),vec3(.66,.54,.35),own):kind<.60?mix(vec3(.37,.34,.18),vec3(.47,.45,.27),own):
      kind<.76?mix(vec3(.50,.27,.27),vec3(.60,.40,.38),own):mix(vec3(.38,.33,.34),vec3(.50,.44,.44),own);
    // A thin film of turf ties the kinds together.
    s=mix(s,turf,.42)*(.86+.28*noise(q*7.3+4.));
    s*=mix(vec3(1.22,1.,.86),vec3(1.),smoothstep(4.5,15.,-P.y));
    crustSkin=s*(.36+.82*dome)*(.52+.96*knob);
  }
  return crustSkin*(.70+.72*grain);
}`
