// Drive the live scene graph without a GL context. Only GPU draws, the
// background and the second swimmer are omitted from this camera regression.
import { Group, MeshBasicMaterial, PerspectiveCamera } from '../docs/assets/three.module.min.js'
import { V } from '../docs/ocean.js'
import { DiveScene } from '../docs/scene.js'
import { Athlete } from '../docs/diver.js'
import { lanyard } from '../docs/lanyard.js'

export function cameraScene(view, kit = {}) {
  const noop = () => {}
  const dummy = { render: noop, expose: world => world.camera.position.y > -.147 }
  const material = new MeshBasicMaterial()
  const actor = new Athlete(new Group(), { mat: () => material }, kit)
  const scene = Object.assign(Object.create(DiveScene.prototype), {
    camera: new PerspectiveCamera(52, 16 / 9, 0.022, 160),
    w: 1280,
    h: 720,
    host: { clientWidth: 1280, clientHeight: 720 },
    player: actor,
    state: { view, motion: true },
    sea: { update: noop, u: { laneA: { value: V() } } },
    ring: new Group(),
    buoy: new Group(),
    cord: lanyard(new Group(),material),
    lineGroup: new Group(),
    labels: [],
    watch: V(),
    palm: V(),
    tag: {},
    returnTag: new Group(),
    plate: {},
    particles: {},
    safety: { root: new Group(), animate: noop },
    bubbles: noop,
    spray: noop,
    renderer: dummy,
    horizon: dummy,
    budget: { sample: noop },
  })
  scene.lineGroup.position.z = -0.49
  scene.lineGroup.add(scene.buoy)
  scene.reset()
  return scene
}
