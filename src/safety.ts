import * as T from 'three'
import { Athlete } from './diver.ts'
import { mix, smooth, type Dive } from './engine.ts'
import { batch } from './hardware.ts'
import { group, cyl, ell, cube, line, mesh } from './ocean.ts'
import { displacement } from './swell.ts'

// Staging for the game camera, independent of any federation's staffing rules.
export const scooterTeam = (d: Dive) => !d.pool && !d.site.indoor && d.target >= 40

const axle = new T.Vector3(1,0,0)

// Origin midway between the two grips. +Y runs from the duct to the bow.
function propulsionUnit(parent, sea) {
  const handle = group(parent)
  handle.name = 'Safety DPV'
  const shell = sea.mat(0x19232a, .45), grip = sea.mat(0x10151a, .25)
  const paint = sea.mat(0xffc632, .45, .12), steel = sea.mat(0xa1a9b4, .74)
  const housing = group(handle, 0, .18, .02)
  cyl(housing, paint, 0, .109, 0, .084, .335, .095, 36)
  ell(housing, shell, 0, .273, 0, .084, .082, .084)
  for (const [y, r] of [[.256,.087],[.196,.09],[-.04,.097]]) {
    cyl(housing, grip, 0,y,0,r,.017)
    cyl(housing, steel, 0,y-.009,0,r,.003)
  }
  cyl(housing, shell, 0,-.112,0,.094,.11,.045)
  cyl(housing, steel, 0,-.191,0,.026,.085)
  const duct = new T.CylinderGeometry(.141,.135,.109,40,1,true)
  mesh(housing, duct, shell, 0,-.183,0)
  for (const sign of [-1,1]) {
    mesh(housing, new T.TorusGeometry(.138 + .003*sign,.006,8,40), paint, 0,-.183 + .054*sign,0).rotation.x = Math.PI/2
    line(handle, shell, .011, [[sign*.076,.184,.02],[sign*.232,.138,.01],[sign*.237,0,0]])
    cyl(handle, grip, sign*.18,0,0,.018,.119).rotation.z = Math.PI/2
    for (const end of [.122,.238]) {
      cyl(handle, steel, sign*end,0,0,.021,.009).rotation.z = Math.PI/2
    }
    cube(handle, paint, sign*.132,.015,.009,.018,.021,.022)
  }
  for (let i=0;i<4;i++) {
    const rail = group(housing)
    rail.rotation.y = i*Math.PI/2
    cube(rail, shell, .075,-.14,0,.125,.016,.01)
  }
  batch(handle, sea)
  const prop = group(handle,0,-.021,.02)
  for (let i=0;i<3;i++) {
    const fin = group(prop)
    fin.rotation.y = i*Math.PI*2/3
    ell(fin, steel, .071,0,0,.061,.007,.032,12).rotation.x = -.54
  }
  batch(prop, sea)
  return { handle, prop }
}

export class DeepSafety {
  diver: Athlete
  unit: ReturnType<typeof propulsionUnit>
  private readonly bar = new T.Vector3()
  constructor(scene, sea) {
    this.diver = new Athlete(scene, sea, { suit: 0xff6926, snorkelColor: 0xfbae31 }, true)
    this.unit = propulsionUnit(this.diver.root, sea)
  }
  update(d: Dive, t: number, depth: number, up: boolean, elapsed: number) {
    const { root } = this.diver
    // All poses are functions of the recorded run. At an early turn the
    // pilot comes back from the depth already reached, never the plan.
    const progress = up ? d.best : depth
    const departure = smooth((progress - 5) / 12)
    const station = Math.min(35, .8 * progress) * smooth((progress - 8) / 26)
    const returnTime = up ? elapsed + (d.surfaceTime || 0) + (d.presentation || 0) : 0
    const rise = smooth(returnTime / 3.2)
    // The scooter runs a little above the athlete's face. Leave the
    // extra space at the sides for a broad no-fins recovery.
    const lead = d.finnedDepth ? .32 : .16
    const y = mix(station, Math.min(station, Math.max(0, depth - lead)), rise)
    root.visible = Math.abs(depth - y) < 13
    if (!root.visible) return
    const swimming = smooth(y / 2.6)
    const returning = rise * smooth((station + 5 - depth) / 7)
    const alongside = departure * swimming
    const track = departure * smooth(y / 5.1)
    const escort = track * returning
    // Slide clear of the near swimmer as the no-fins diver banks in.
    const watchX = -1.54 + (d.code === 'CNF' ? 1.04 * smooth(d.t / 2.4) * (1 - rise) : 0)
    const x = mix(watchX, 1.65, track) + .056*Math.sin(t*.8) - (d.finnedDepth ? .27 : .36) * escort
    const z = -2.94 + track * 1.24 - .49 * Math.sin(Math.PI * track) + .078*Math.cos(t*.61) + .32 * escort
    const water = displacement(d.site,x,z,t)
    this.diver.suit.uniforms.waterY.value = water
    const bob = water + .016*Math.sin(1.46*t)
    // Follow the start through the mask while the snorkel still breaks the surface.
    const watch = smooth((progress - .27) / 1.12) * (1 - swimming) * (1 - rise)
    root.position.set(x, -y + mix(-.49 + bob, 0, swimming) - .21 * watch, z)
    const descending = 1 - smooth((progress - 34) / 12)
    const angle = departure * (1 - rise) * descending
    const hold = 1 - returning
    const tow = smooth((y - .5) / 2.2) * (descending * hold + returning)
    // Trim toward the line, letting the fins and hips trail the tow bar.
    const bank=returning*swimming*(.069+.054*Math.sin(.86*t))
    root.rotation.set(.045 + .54 * watch + angle * 2.62 + .36 * swimming * hold + .07 * returning * swimming + bank,
      .48 - 1.54 * alongside + .45 * escort + .077 * Math.sin(.83*t), -.068 * Math.cos(t)+.57*bank, 'YXZ')
    this.diver.animate({
      scooter: true, tow, time: t + 3.2, cycle: t*.55 + .09*Math.sin(t*1.2),
      power: .17 - .09 * tow, balance: 1 - swimming, up: true,
      pose: 1 - swimming, glance: -.2 * alongside - .36 * escort + .12*Math.sin(.82*t),
      tuckHead: .43 * watch + (.28 * hold + .14 * returning) * swimming, breath: .22 * (1 - swimming) * Math.sin(t*1.5),
    })
    const {handle, prop} = this.unit
    const left = this.diver.arms[0].fingers[2][1].pos
    const right = this.diver.arms[1].fingers[2][1].pos
    handle.position.lerpVectors(left, right, .5)
    handle.quaternion.setFromUnitVectors(axle, this.bar.subVectors(right, left).normalize())
    handle.rotateX(.03 + 1.45 * (1 - tow) + .025 * Math.sin(t*.8))
    // Integrate travel only on the powered sections. Phase is continuous
    // through the wait at depth, the turnaround and reverse replay seeks.
    const down = Math.max(0, Math.min(station, 26) - 2.7)
    const climb = Math.max(0, station - lead - Math.max(2.7, y))
    prop.rotation.y = (down + climb) * 23
  }
}
