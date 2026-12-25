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
