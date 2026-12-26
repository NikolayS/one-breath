// A photo swim is played. The animal starts out of photo range, turned away.
// Whoever only waits, or only swims at it, gets no third star. Whoever does
// what the line on the screen says gets one, of every animal, on any screen.
import assert from 'node:assert/strict'
import * as T from 'three'
import { reserves, wildlife } from '../src/wildlife.ts'
import * as survey from '../src/survey.ts'
import { Observation, dailyBonus, sightingBonus } from '../src/encounters.ts'
import { sites } from '../src/world.ts'

const { CameraReef, Swim, photoSubject, photoValue } = survey
const framingHint = (survey as any).framingHint as (photo, zoom: number, paddling: boolean) => string
const vec = () => new T.Vector3(), times: number[] = []
const only = process.argv[2] ? Number(process.argv[2]) : -1
let longest = 0, idle3 = 0
for (let zone = 0; zone < reserves.length; zone++) {
  if (only >= 0 && zone !== only) continue
  const view: any = Object.assign(Object.create(CameraReef.prototype), { zone, scene: new T.Scene(), sea: { u: {}, mat: () => new T.MeshBasicMaterial() },
    shadows: [vec(), vec(), vec()], sight: new T.Raycaster(), camera: new T.PerspectiveCamera(74, 1, .035, 160) })
  wildlife(view)
  const { camera } = view
  Object.assign(view, { trail: false, zoom: 1, state: { motion: true }, host: {}, actor: { root: new T.Group() }, dive: { site: sites[reserves[zone].site] }, school() {}, particles: {},
    renderer: { render() { view.scene.updateMatrixWorld(); camera.updateMatrixWorld() } }, horizon: { uniforms: { north: {} }, expose: () => false }, budget: { sample: () => false } })
  view.shadows[3] = vec()
  view.sea.update = () => {}
  view.sea.shelf = zone === 3
  // One swim, frame by frame. `act` answers the picture with the controls.
  function outing(subject: number, aspect: number, seconds: number, act: (shot, s, input, zoom: number) => boolean | void) {
    const s = view.swimmer = new (Swim as any)(zone, {}, subject, aspect)
    s.resize(camera.aspect = aspect)
    view.zoom = 1
    const input = { subject, swim: 0, back: 0, left: 0, right: 0, up: 0, down: 0, lookUp: 0, lookDown: 0, track: true, zoom: 1 }, journal = new Observation()
    while (s.t < seconds) {
      for (let i = 0; i < 4; i++) s.tick(1 / 30, input)
      view.zoom = input.zoom
      view.render(1 / 7.5)
      const shot: any = photoSubject(view, subject, true)
      shot.noted = journal.tick(1 / 7.5, shot, s, input.swim || input.back, false)
      if (act(shot, s, input, input.zoom)) break
    }
    return s
  }
  for (const [subject, animal] of reserves[zone].species.entries()) for (const aspect of [390 / 844, 16 / 9]) {
    const name = `${reserves[zone].name}: ${animal} ${aspect < 1 ? 'on a phone' : 'on a desktop'}`
    let first
    outing(subject, aspect, 12, (shot, s) => {
      first ??= shot.stars
      assert(first <= 1, name + ' opens with ' + first + ' stars')
      assert(shot.stars < 3, name + ' gives three stars for waiting ' + s.t.toFixed(1) + ' s')
      assert(s.t > 3 || !shot.noted, name + ' is ready for the journal at ' + s.t.toFixed(1) + ' s')
      assert(s.t > 3 || shot.centered && shot.clear && !shot.cropped, name + ' is out of sight at ' + s.t.toFixed(1) + ' s')
    })
    outing(subject, aspect, 60, shot => { if (shot.stars === 3) idle3 += 1 / 7.5 })
    // Kicking all the way in scares it.
    outing(subject, aspect, 20, (shot, s, input) => {
      input.swim = 1
      assert(shot.stars < 3, name + ' gives three stars to a swimmer who never coasts')
    })
    // Reads the line once in a while, as people do.
    let hint = '', at = 0, kicked = false
    const said: string[] = []
    const s = outing(subject, aspect, 75, (shot, s, input, zoom) => {
      if (s.t - at > .4) {
        at = s.t
        const now = framingHint(shot, zoom, s.power >= .22)
        if (now !== hint) said.push(s.t.toFixed(1) + ' ' + now)
        hint = now
        input.swim = Number(/^Swim closer|swim to rise/.test(hint))
        input.back = Number(/^Hold Back up/.test(hint))
        if (/^Zoom in/.test(hint)) input.zoom = zoom < 1.5 ? 1.5 : 2.25
        if (/zoom out/.test(hint)) input.zoom = 1
      }
      kicked ||= !!input.swim
      return shot.stars === 3
    })
    assert(s.t < 74, name + ': the hints lead nowhere\n' + said.slice(0, 30).join('\n'))
    assert(kicked && s.t > 4, name + ': three stars after ' + s.t.toFixed(1) + ' s')
    longest = Math.max(longest, s.t)
    if (only >= 0) console.log(name, s.t.toFixed(1), said.join(' | '))
    times.push(s.t)
  }
}
times.sort((a, b) => a - b)
const middle = times[times.length >> 1]
console.log('Three stars after ' + times[0].toFixed(0) + ' to ' + longest.toFixed(0) + ' s, half within ' + middle.toFixed(0) + ' s. Idle for ' + (60 * times.length / 60) + ' minutes: ' + idle3.toFixed(0) + ' s with three stars')
assert(only >= 0 || middle > 6 && middle < 25, 'A usual picture takes ' + middle + ' s')

// The first white card at 10 m pays 180. A first picture is not worth more,
// and the easy star is worth little. Better ones still pay the difference.
const [one, two, three] = [1, 2, 3].map(stars => photoValue(null, stars))
assert(one > 0 && two > 2 * one && three - two > two - one, `${one}, ${two}, ${three} credits`)
assert(three + sightingBonus <= 180 && one + sightingBonus + dailyBonus <= 180)
for (const from of [0, 1, 2, 3]) for (const to of [1, 2, 3])
  assert.equal(photoValue({ stars: from }, to), Math.max(0, photoValue(null, to) - photoValue(null, from)))
console.log('PASS · Photo swims: approach, patience, angle and light')
