import * as T from 'three'
import { sharedRenderer, releaseTree } from './scene.ts'
import { Sea } from './ocean.ts'
import { Athlete } from './diver.ts'
import { Dive, events } from './engine.ts'
import { sites } from './world.ts'
import { loadout } from './equipment.ts'
import { fitness } from './training.ts'

// Run both setups against the same fixed input so gear changes are comparable.
export function trial(state, tune, code, siteId) {
  const event = events[code],
    kit = loadout({ ...state, tune }, event, sites[siteId])
  const d = new Dive({
    code,
    target: 25,
    assist: true,
    site: sites[siteId],
    perks: kit.perks,
    breath: state.training && fitness(state.training, code).breath,
    mode: 'Training',
  })
  d.start()
  for (let i = 0; i < 90 * 180 && !d.finished && d.phase !== 'protocol'; i++) {
    if (d.phase === 'plate') d.turn()
    d.tick(1 / 90, true)
  }
  const lift = [5, 10, 15, 20].map((depth) => ({ depth, force: d.buoyancyAt(depth) }))
  return { dive: d, time: d.t, reserve: d.energy, style: event.style, kit, lift,
    complete: d.phase === 'protocol' && d.progress >= d.target }
}

export function preview(host, motion) {
  const renderer = sharedRenderer(),
    canvas = renderer.domElement
  const scene = new T.Scene(),
    sea = new Sea(scene, { water: 'open', vis: 48 })
  const camera = new T.PerspectiveCamera(45, 1, 0.03, 160)
  camera.position.set(0.12, -5, 4.44)
  camera.lookAt(0, -5, 0)
  let actor,
    style, lane, rope,
    spin = 0.55,
    grab = null,
    width,
    height,
    frame,
    last = 0,
    t = 0
  host.prepend(canvas)
  canvas.onpointerdown = (e) => {
    canvas.setPointerCapture(e.pointerId)
    grab = e.clientX
  }
  canvas.onpointermove = (e) => {
    if (grab === null) return
    spin += (e.clientX - grab) * 0.019
    grab = e.clientX
  }
  canvas.onlostpointercapture =
    canvas.onpointerup =
    canvas.onpointercancel =
      () => {
        grab = null
      }
  function draw(now) {
    frame = requestAnimationFrame(draw)
    if (document.hidden || !actor) return
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    if (motion) {
      t += dt
      if (grab === null && !lane) spin += dt * 0.192
    }
    if (width !== host.clientWidth || height !== host.clientHeight) {
      width = host.clientWidth
      height = host.clientHeight
      camera.aspect = width / height
      camera.updateProjectionMatrix()
      renderer.setPixelRatio(Math.min(2, devicePixelRatio || 1))
      renderer.setSize(width, height, false)
    }
    // Show the passive angle in profile when testing the pool. Keep
    // the blade tips framed even on a tall, narrow preview canvas.
    if (lane) {
      camera.position.z = Math.max(3.35, 4.16 / camera.aspect)
      actor.root.rotation.set(Math.PI / 2 + lane.pitch, Math.PI / 2 + spin + 0.16 * Math.sin(t * 0.64), 0, 'YXZ')
      actor.root.position.set(0, -4.9 + lane.offset, 0)
      // The long blades extend farther from the hips than the hands.
      actor.root.translateY(style === 'bare' ? -0.06 : 0.21)
    } else {
      camera.position.z = 4.44
      actor.root.rotation.set(0, spin, 0, 'YXZ')
      actor.root.position.set(0, -4.75 + 0.027 * Math.sin(t * 1.2), 0)
    }
    camera.lookAt(0, -5, 0)
    const noFins = !lane && style === 'bare'
    const cycle = rope ? t / events.FIM.period : noFins ? t / events.CNF.period : t * .6
    if (rope) rope.offset = .94 - ((cycle * 2) % 1) * 1.72
    actor.animate({ style, cycle, power: lane ? .22 : rope || noFins ? 1 : .66,
      time: t, pool: !!lane, rope, up: !!rope })
    sea.update(t, 5, camera)
    renderer.render(scene, camera)
  }
  frame = requestAnimationFrame(draw)
  return {
    set(result) {
      if (actor) {
        scene.remove(actor.root)
        // Keep the colour library and skin texture for the new rig. Release
        // the old geometry, packed uniforms, joint data and shader programs.
        releaseTree(actor.root, new Set(sea.mats.values()))
      }
      actor = new Athlete(scene, sea, result.kit.perks)
      style = result.style
      rope = null
      if (style === 'pull') {
        const line = new T.Mesh(new T.CylinderGeometry(.009, .009, 6, 8),
          new T.MeshBasicMaterial({ color: new T.Color(0xd6eeef).convertLinearToSRGB() }))
        line.position.z = .391
        actor.root.add(line)
        rope = { point: line.position, axis: new T.Vector3(0, 1, 0), grip: 1 }
      }
      if (!!lane !== !!result.dive.lane) spin = result.dive.lane ? 0 : 0.55
      lane = result.dive.lane
    },
    destroy() {
      cancelAnimationFrame(frame)
      releaseTree(scene)
      for (const mat of sea.mats.values()) mat.dispose()
      renderer.renderLists.dispose()
      canvas.onpointerdown =
        canvas.onpointermove =
        canvas.onlostpointercapture =
        canvas.onpointerup =
        canvas.onpointercancel =
          null
      canvas.remove()
    },
  }
}
