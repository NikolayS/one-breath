import { sharedRenderer } from '../../src/scene.ts'
import { Sea, V } from '../../src/ocean.ts'
import * as T from 'three'
import { Athlete } from '../../src/diver.ts'
import { events } from '../../src/engine.ts'
import { loadout, fresh } from '../../src/equipment.ts'
const renderer = sharedRenderer(),
  canvas = renderer.domElement,
  scene = new T.Scene(),
  sea = new Sea(scene, { water: 'open', vis: 42 })
const cam = new T.PerspectiveCamera(31, 1, 0.01, 150)
const select = document.querySelector('select'),
  slider = document.querySelector('input'),
  label = document.querySelector('span')
for (const code in events) select.add(new Option(code, code))
let mode = 'Views',
  view = 'Body',
  phase = 0,
  pass = '',
  spin = 0,
  playing = false,
  last = 0,
  down = false,
  rate = 0.4
const query = new URLSearchParams(location.search)
select.value = query.get('code') || 'CWT'
mode = query.get('mode') || mode
view = query.get('view') || view
phase = +(query.get('phase') || 0)
pass = query.get('action') || ''
const state = fresh()
state.owned.push('1-7')
state.equipped[1] = '1-7'
let actor
document.querySelector('main').append(canvas)
function change() {
  if (actor) scene.remove(actor.root)
  actor = new Athlete(scene, sea, loadout(state, events[select.value]).perks)
  actor.root.position.y = -5
}
select.onchange = change
change()
for (let el of document.querySelectorAll('button'))
  el.onclick = () => {
    let cmd = el.innerText
    if (['Cycle', 'Front', 'Side', 'Back', 'Views'].includes(cmd)) {
      mode = cmd
      spin = 0
    } else if (['EQ', 'OK', 'Turn'].includes(cmd)) pass = cmd === pass ? '' : cmd
    else if (cmd === 'Play') playing = !playing
    else if (cmd === 'Next') phase = (phase + 0.0625) % 1
    else view = cmd
  }
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  down = true
}
canvas.onlostpointercapture = () => (down = false)
canvas.onpointermove = (e) => {
  if (down) spin += e.movementX * 0.014
}
slider.oninput = () => {
  phase = +slider.value / 200
}
let stamp = ''
const fmt = (a) => a.toFixed(2)
function render(now) {
  requestAnimationFrame(render)
  if (document.hidden) return
  if (playing) phase = (phase + Math.min(0.05, (now - last) / 1000) * rate) % 1
  last = now
  const w = innerWidth,
    h = innerHeight
  const id = [phase, view, mode, select.value, spin, pass, playing, w, h].join()
  if (stamp === id) return
  stamp = id
  for (let el of document.querySelectorAll('button'))
    el.classList.toggle('active', [mode, view, pass, playing ? 'Play' : ''].includes(el.innerText))
  label.innerText = fmt(phase) + ' · ' + view
  slider.value = String(Math.round(phase * 200))
  if (canvas.width !== w * 1.5 || canvas.height !== h * 1.5) {
    renderer.setPixelRatio(1.5)
    renderer.setSize(w, h, false)
  }
  const style = events[select.value].style,
    pool = !!events[select.value].pool
  const steps =
    mode === 'Views'
      ? [0, 1.48, 3.14]
      : mode === 'Cycle'
        ? [0.69, 0.69, 0.69, 0.69]
        : [mode === 'Side' ? 1.57 : mode === 'Back' ? 3.14 : 0]
  const width = w / steps.length
  renderer.setScissorTest(true)
  for (let i = 0; i < steps.length; i++) {
    const f = phase + (mode === 'Cycle' ? i * 0.25 : 0)
    actor.animate({
      style,
      cycle: f,
      power: 1,
      time: f * 1.7,
      pool,
      eq: pass === 'EQ' ? 1 : 0,
      signal: pass === 'OK' ? 1 : 0,
      mask: pass !== 'OK',
      pose: pass === 'OK' ? 1 : 0,
      turn: pass === 'Turn' ? 1 : 0,
    })
    const theta = steps[i] + spin
    const a = actor.suit.bones.Head.pos,
      k = actor.legs[0].c
    let [y, z, r] =
      view === 'Face'
        ? [a.y + 0.081, a.z + 0.071, 0.36]
        : view === 'Arms'
          ? [0.792, 0.087, 1.36]
          : view === 'Hips'
            ? [0.034, 0.029, 0.97]
            : view === 'Feet'
              ? [k.y - 0.22, k.z, 0.99]
              : [-0.087, 0, 3.27]
    let d = r / (2 * Math.tan((Math.PI * 31) / 360))
    const center = V(0, -5 + y, z)
    cam.aspect = width / h
    cam.updateProjectionMatrix()
    cam.position.set(d * Math.sin(theta), center.y, d * Math.cos(theta) + z)
    cam.lookAt(center)
    sea.update(4 + f * 1.6, 5, cam)
    renderer.setViewport(i * width, 0, width, h)
    renderer.setScissor(i * width, 0, width, h)
    renderer.render(scene, cam)
  }
  renderer.setScissorTest(false)
}
requestAnimationFrame(render)
