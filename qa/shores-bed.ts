// Registered sediment and moving plate shadows at the Shores.
import assert from 'node:assert/strict'
import * as T from 'three'
import { shoreBed } from '../src/habitat.ts'
import { releaseTree } from '../src/scene.ts'

let contacts = 0
for (const low of [true,false]) for (const target of [0,10,15,30,65]) {
  const scene = new T.Scene()
  const plate = new T.Group()
  const lineGroup = new T.Group()
  const player = {root: new T.Group()}
  scene.add(lineGroup,player.root)
  lineGroup.add(plate)
  const fixture = {scene, low, dive: {site:{id:31}, target}, sea:{u:{}}, lineGroup, plate, player}
  const w = fixture as typeof fixture & {
    bed: T.Mesh<T.BufferGeometry,T.ShaderMaterial>
    shadows: T.Vector3[]
  }
  shoreBed(w, target)
  const u = w.bed.material.uniforms
  const {data,width:n} = u.colonyShade.value.image
  assert(data.length===n*n && n<=(low ? 256 : 512))
  assert(u.colonyShade.value.generateMipmaps)
  const at = new T.Vector3(), matrix = new T.Matrix4()
  const ray = new T.Raycaster()
  const centres: T.Vector3[] = []
  for (const name of ['Sand dollar bed','Tube anemones','Canyon sea fans']) {
    const colony = scene.getObjectByName(name) as T.InstancedMesh
    if (!colony) continue
    for (let j=0; j<colony.count; j++) {
      colony.getMatrixAt(j,matrix)
      at.setFromMatrixPosition(matrix)
      const x = Math.floor(n*(.5+at.x/u.colonySpan.value))
      const z = Math.floor(n*(.5+at.z/u.colonySpan.value))
      assert(data[z*n+x]<255, name+' missing its contact shadow')
      if (name==='Sand dollar bed') {
        ray.set(at.clone().setY(at.y+.2),new T.Vector3(0,-1,0))
        const hit = ray.intersectObject(w.bed,false)[0]
        const radius = matrix.getMaxScaleOnAxis()
        assert(hit && Math.abs(hit.point.y-at.y)<radius*.3, 'floating shell')
        for (const p of centres)
          assert(Math.hypot(p.x-at.x,p.z-at.z) >= radius+p.y-.00001, 'overlapping shells')
        centres.push(new T.Vector3(at.x,radius,at.z))
      }
      contacts++
    }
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
