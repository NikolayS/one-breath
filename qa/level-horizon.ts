// bun qa/level-horizon.ts
// The horizon stays level whichever way the diver looks: beside the buoy,
// after the dive, in a hall and through the free lens of a paused picture.
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Dive } from '../src/engine.ts'
import { demo, timeline } from '../src/film.ts'
import { sites } from '../src/world.ts'
import { cameraScene } from './camera-scene.ts'

// Degrees between the lower edge of the picture and the horizon.
const lean = ({ camera }: any) => {
  const right = new Vector3().setFromMatrixColumn((camera.updateMatrixWorld(), camera.matrixWorld), 0)
  return Math.abs(Math.asin(Math.max(-1, Math.min(1, right.y)))) * 180 / Math.PI
}
const worst: Record<string, number> = {}
const note = (place: string, angle: number) => { worst[place] = Math.max(worst[place] ?? 0, angle) }
const headings = Array.from({ length: 12 }, (_, i) => i * Math.PI / 6 - Math.PI), pitches = [-.8, -.3, 0, .3, .8]

for (const [place, id, code] of [['at the buoy', 1, 'CWT'], ['in the swell', 31, 'CWT'], ['in the hall', 4, 'DYN']] as const) {
  const w: any = cameraScene(2)
  w.dive = new Dive({ site: sites[id], code, target: code === 'DYN' ? 50 : 20 })
  for (const time of [0, 1.7, 3.1]) for (const yaw of headings) for (const pitch of pitches) {
    Object.assign(w, { time, yaw, pitch })
    w.render(0)
    note(place, lean(w))
  }
  if (!w.dive.pool) for (const pose of ['rest', 'snorkel']) {
    w.dive[pose] = 1
    for (const yaw of headings) { Object.assign(w, { yaw, pitch: 0 }); w.render(0); note(place + (pose === 'rest' ? ', lying back' : ', face down'), lean(w)) }
    w.dive[pose] = 0
  }
  Object.assign(w, { yaw: 0, pitch: 0 })
  for (const yaw of headings) for (const pitch of pitches) {
    w.framing = { free: true, yaw, pitch, zoom: 1, orbit: 0 }
    w.render(0)
    note(place + ', paused', lean(w))
  }
}
{
  const w: any = cameraScene(2), movie: any = timeline(demo('CWT', 20, 60, {}))
  const d: any = w.dive = new Dive({ site: sites[1], code: 'CWT', target: 20 })
  for (const after of [3, 6, 9]) for (const yaw of [-1, -.5, 0, .5, 1]) for (const pitch of [-.4, 0, .4]) {
    movie.sample(d, movie.finish + after)
    Object.assign(w, { yaw, pitch, time: movie.finish + after })
    w.render(0)
    note('after the dive', lean(w))
  }
}
const report = Object.entries(worst).map(([place, angle]) => `${place} ${angle.toFixed(1)}°`).join(' · ')
assert(Object.values(worst).every(angle => angle < 1), 'The horizon leans · ' + report)
console.log('PASS · Level horizon · ' + report)
