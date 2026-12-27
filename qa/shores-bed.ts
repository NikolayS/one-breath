// Registered sediment and moving plate shadows at the Shores.
import assert from 'node:assert/strict'
import * as T from 'three'
import { shoreBed } from '../src/habitat.ts'
import { releaseTree } from '../src/scene.ts'

let contacts = 0
const lowBeds = new Map<number,T.Vector3[]>()
for (const low of [true,false]) for (const target of [0,10,15,30,65]) {
  const scene = new T.Scene()
  const plate = new T.Group()
  const lineGroup = new T.Group()
  const player = {root: new T.Group()}
  scene.add(lineGroup,player.root)
  lineGroup.add(plate)
  const fixture = {scene, low, dive: {site:{id:31}, target}, sea:{u:{}}, lineGroup, plate, player}
  const w = fixture as typeof fixture & {
    bed: T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
    shadows: T.Vector3[]
  }
  shoreBed(w, target)
  const u = w.bed.material.uniforms
  const {data,width:n} = u.colonyShade.value.image
  const span = u.colonySpan.value
  assert(data.length===n*n && n<=(low ? 256 : 512))
  assert(u.colonyShade.value.generateMipmaps)
  const at = new T.Vector3(), matrix = new T.Matrix4()
  const vertex = new T.Vector3(), top = new T.Vector3(), bottom = new T.Vector3()
  const ray = new T.Raycaster(), down = new T.Vector3(0,-1,0)
  const {width,widthSegments: cells} = w.bed.geometry.parameters
  const cell = (x: number) => Math.floor(cells*(.5+x/width))
  const sand = (point: T.Vector3) => {
    // A vertical ray can only hit the two triangles in its grid cell.
    w.bed.geometry.setDrawRange(6*(cell(point.z)*cells+cell(point.x)),6)
    ray.set(point.clone().setY(point.y+.2),down)
    const hit = ray.intersectObject(w.bed,false)[0]
    assert(hit, 'missing sand')
    return hit
  }
  const centres: T.Vector3[] = []
  for (const name of ['Sand dollar bed','Tube anemones','Canyon sea fans']) {
    const colony = scene.getObjectByName(name) as T.InstancedMesh
    if (!colony) continue
    if (name==='Sand dollar bed') {
      assert(colony.isInstancedMesh && scene.getObjectsByProperty('name',name).length===1)
      assert.equal(colony.count, target ? (low ? 82 : 128) : (low ? 250 : 590))
      const triangles = colony.count * colony.geometry.index.count / 3
      const budget = target ? (low ? 4920 : 10752) : (low ? 10500 : 64900)
      assert(triangles <= budget, 'shell triangle budget')
    }
    for (let j=0; j<colony.count; j++) {
      colony.getMatrixAt(j,matrix)
      at.setFromMatrixPosition(matrix)
      const hit = sand(at)
      const tile = target ? new T.Vector4(0,0,.5,.5) : u.sandPatches.value[Math.round(hit.uv.x)]
      if (!target) {
        const {a,b,c} = hit.face
        const uv = w.bed.geometry.attributes.uv
        assert(uv.getX(a)===uv.getX(b) && uv.getX(b)===uv.getX(c), 'tile seam through a shell')
        assert(Math.hypot(at.x-tile.x,at.z-tile.y)<1.42, 'shadow outside its tile')
      }
      const x = Math.floor(n*(tile.z+(at.x-tile.x)/span))
      const z = Math.floor(n*(tile.w+(at.z-tile.y)/span))
      assert(data[z*n+x]<255, name+' missing its contact shadow')
      if (name==='Sand dollar bed') {
        const radius = matrix.getMaxScaleOnAxis()
        assert(radius<=.04501 && Math.abs(hit.point.y-at.y)<radius*.3)
        // An almost horizontal disc can pass the centre check while
        // floating just above the slope. Check both ends of the mesh.
        const p = colony.geometry.attributes.position
        top.y = -Infinity
        bottom.y = Infinity
        for (let i=0; i<p.count; i++) {
          vertex.fromBufferAttribute(p,i).applyMatrix4(matrix)
          if (vertex.y > top.y) top.copy(vertex)
          if (vertex.y < bottom.y) bottom.copy(vertex)
        }
        assert(top.y>sand(top).point.y && bottom.y<sand(bottom).point.y, 'disc must cross the sand')
        for (const p of centres)
          assert(Math.hypot(p.x-at.x,p.z-at.z) >= radius+p.y-.00001, 'overlapping shells')
        centres.push(new T.Vector3(at.x,radius,at.z))
      }
      contacts++
    }
  }
  w.bed.geometry.setDrawRange(0,Infinity)
  if (centres.length) {
    if (low) lowBeds.set(target,centres)
    else lowBeds.get(target).forEach((p,i) => assert(p.distanceTo(centres[i])<.00001, 'bed moved on Low'))
    // Preserve both the close neighbours inside a pocket and the
    // scattered animals at its edge, without fixing a particular layout.
    const gaps = centres.map(p => Math.min(...centres.map(q =>
      p===q ? Infinity : Math.hypot(p.x-q.x,p.z-q.z)-p.y-q.y)))
    assert(gaps.filter(d => d<.015).length > centres.length*.4, 'missing dense pockets')
    assert(gaps.some(d => d>.05), 'missing isolated animals')
  }
  if (target) {
    lineGroup.position.set(.1,.2,-.49)
    plate.position.set(0,-target-.96,0)
    player.root.position.set(.3,-target,.2)
    scene.updateMatrixWorld()
    const render = w.bed.onBeforeRender as () => void
    render()
    assert(w.shadows[2].equals(plate.getWorldPosition(at)))
    assert(w.shadows[3].equals(player.root.position))
    lineGroup.visible=false
    render()
    assert(w.shadows[2].y>0)
  }
  releaseTree(scene)
}
assert(contacts>1200)
console.log(contacts, 'registered contacts at both detail levels, including free swim')
