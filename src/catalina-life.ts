// A seasonal visitor on the seaward margin of the Avalon kelp forest.
// https://wildlife.ca.gov/Conservation/Marine/MPAs/Casino-Point
// https://www.aquariumofpacific.org/reportcard/info/giant_sea_bass
// https://spottinggiantseabass.msi.ucsb.edu/aboutBass.jsp
import * as T from 'three'
import { seaBass } from './sea-bass.ts'
import { sheephead } from './sheephead.ts'
import { visit } from './visitors.ts'

export { bassPortrait } from './sea-bass.ts'

const { sin, cos, PI } = Math

export function casinoLife(world) {
  const turning = { value: 0 }, travel = { value: 0 }
  const bass = seaBass(world, world.scene, world.sea.u.t, turning, travel)
  const target = world.dive.target ?? world.dive.site.max
  const patrol = sheephead(world, [6.57,4.32,5.84])
  // A long seaward circuit, with a single near-shore turn every four
  // minutes. The phase differs between line stations. Keep the visitor
  // moving beyond the haze, so even a long orbit never sees it pop in.
  const turn=target===15 ? 35 : target===10 ? 118 : 187
  const heading = (a: number) => Math.atan2(-24.4*sin(a), -.75*3.46*cos(a)/Math.cosh(3.46*sin(a))**2)
  return (time: number, depth: number) => {
    patrol(time, depth)
    const met = visit(world, 'bass'), t = met ? turn+met.now : time
    bass.visible = met !== null
    if (!bass.visible) return
    const a = (t-turn)*PI/120
    // The trunk follows the arc of the turn. Out along the straights the
    // tail beats keep pace with the distance covered.
    const yaw = heading(a-.018) - heading(a+.018)
    turning.value = T.MathUtils.clamp(.87*Math.atan2(sin(yaw),cos(yaw)), -.3, .3)
    const legs = Math.floor(a/PI)
    travel.value = 2.2*24.4*(2*legs + 1 - cos(a-legs*PI))
    const s = sin(a), c = cos(a)
    const side = Math.tanh(3.46*s)
    const x = -2.43-.75*side, z = 19.16-24.4*c
    // A shared demo has the scuba pair out as well. It passes above them.
    const over = met && world.dive.company.tour ? 1.1 : 0
    const d = 2.17-over+.744*target+.11*z+.16*sin(a*2)
    bass.position.set(x,-d,z)
    const dx = -.75*3.46*c*(1-side*side), dz = 24.4*s, dy = -.11*dz-.32*cos(2*a)
    bass.rotation.set(.044*sin(t*1.08)-.15*c**12,Math.atan2(-dz,dx),Math.atan2(dy,Math.hypot(dx,dz)),'YZX')
  }
}
