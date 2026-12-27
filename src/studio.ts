import * as T from 'three'
import { sharedRenderer, releaseTree } from './scene.ts'
import { Sea } from './ocean.ts'
import { Athlete, straightGrip } from './diver.ts'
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
  return { dive: d, time: d.t, reserve: d.energy, style: d.e.style, kit, lift,
    complete: d.phase === 'protocol' && d.progress >= d.target }
}

export function preview(host, motion) {
  const renderer = sharedRenderer(),
    canvas = renderer.domElement
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const scene = new T.Scene(),
    sea = new Sea(scene, { water: 'open', vis: 48 })
  const camera = new T.PerspectiveCamera(45, 1, 0.03, 160)
  camera.position.set(0.12, -5, 4.44)
  camera.lookAt(0, -5, 0)
  let actor,
    style, lane, returnPeriod: number, rope: ReturnType<typeof straightGrip> | null,
    spin = 0.55,
    lastSpin,
    grab = null,
    width,
    height,
    top = 0, bottom = 0,
    frame,
    last = 0,
    t = 0
  host.prepend(canvas)
  const invalidate = () => { width = 0 }
  canvas.addEventListener('webglcontextrestored', invalidate)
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
    const animate = motion && !reduce.matches
    const resized = width !== host.clientWidth || height !== host.clientHeight
    if (!animate && !resized && lastSpin === spin) return
    if (animate) {
      t += dt
      if (grab === null && !lane) spin += dt * 0.192
    }
    lastSpin = spin
    if (resized) {
      width = host.clientWidth
      height = host.clientHeight
      // Frame the moving hands and blade tips between the instruction and
      // the fitted kit. The caption can wrap on a phone.
      const hint = host.querySelector('small'), caption = host.querySelector('strong')
      top = hint ? hint.offsetTop + hint.offsetHeight + 4 : 0
      bottom = caption ? caption.offsetHeight - parseFloat(getComputedStyle(caption).paddingTop) + 5 : 0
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
      const short = style === 'pull' || style === 'bare'
      const span = short ? 2.47 : 3.08
      const visible = Math.max(.45, 1 - (top + bottom) / height)
      const aperture = 2 * Math.tan(camera.fov * Math.PI / 360)
      camera.position.z = .34 + Math.max(span / visible, 1.45 / camera.aspect) / aperture
      const shift = (bottom - top) * camera.position.z * aperture / (2 * height)
      actor.root.rotation.set(0, spin, 0, 'YXZ')
      actor.root.position.set(0, -5 + (short ? -.093 : .21) + shift + .027 * Math.sin(t * 1.2), 0)
    }
    camera.lookAt(0, -5, 0)
    const noFins = !lane && style === 'bare'
    const cycle = rope ? t / events.FIM.period : noFins ? t / events.CNF.period : returnPeriod ? t / returnPeriod : t * .6
    if (rope) rope.offset = .94 - ((cycle * 2) % 1) * 1.72
    actor.animate({ style, cycle, power: lane ? .22 : rope || noFins ? 1 : .66,
      time: t, pool: !!lane, rope, up: !!rope || !!returnPeriod })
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
      width = 0
      style = result.style
      returnPeriod = result.dive.e.finReturn ? result.dive.e.period : 0
      rope = null
      if (style === 'pull') {
        const line = new T.Mesh(new T.CylinderGeometry(.0105, .0105, 6, 10),
          sea.mat(0xeff8e1, .4, .41, 2))
        line.position.z = .391
        actor.root.add(line)
        rope = straightGrip(line.position)
      }
      if (!!lane !== !!result.dive.lane) spin = result.dive.lane ? 0 : 0.55
      lane = result.dive.lane
    },
    destroy() {
      cancelAnimationFrame(frame)
      canvas.removeEventListener('webglcontextrestored', invalidate)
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
