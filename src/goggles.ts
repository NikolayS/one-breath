// Goggles that leave the nose free for a clip. Each cup seals on the rim of
// the eye socket with its own soft gasket. A pool pair, a pair with small
// lenses set in water-filled cups and a pair with folding walls.
import * as T from 'three'
import { FLUID, MEMBRANE } from './eyewear.ts'
import { Moulding, Pane, along, bar, buckle, curve, lerp, ramp, rolled, unit, type Point } from './facemask.ts'
import { rimward } from './mist.ts'
import { mesh } from './ocean.ts'
const { cos, hypot, max, min, sin } = Math

// The edge of the glass from the front, in mm. Fluid cups are taller and
// reach lower on the cheek.
const edge = [
  [54.6, 740], [52.4, 747.6], [45.5, 752.6], [35, 754], [24.4, 752.2], [17.6, 747],
  [15.7, 739.4], [17, 730.8], [22, 724.9], [31.5, 723.2], [42.5, 724.4], [50.6, 730],
]
const cup = (above: number, below: number) =>
  new Pane(edge.map(([x, y]) => [x, 738 + (y - 738) * (y > 738 ? above : below)]), [35, 738, 177.4], .29, .03, 36)
export const panes = { pool: cup(1.10, 1.10), fluid: cup(1.13, 1.27) }

// Where the gasket meets both faces. The bearing about the middle of the
// glass in degrees, then the point and the way the skin faces there.
export const sockets = [
  [3, 55.5, 739, 142.8, .69, -.04, .72],
  [25, 54, 747, 146.9, .68, .10, .72],
  [54, 48, 756, 156.3, .56, .14, .82],
  [77, 40, 760, 161.7, .40, .12, .91],
  [97, 32, 760.8, 164.8, .24, .06, .97],
  [119, 23.5, 758.6, 165.7, .14, -.05, .98],
  [142, 16, 753, 163.8, .20, -.30, .93],
  [162, 12.5, 745.5, 159.3, .36, -.26, .90],
  [180, 12.4, 738, 157, .54, 0, .84],
  [203, 14.8, 729.5, 159.4, .52, .16, .84],
  [229, 20.5, 721.5, 158.8, .42, .16, .89],
  [254, 29, 717, 156.9, .28, .08, .95],
  [273, 36, 716.6, 155, .27, .04, .96],
  [298, 45, 719.5, 151.7, .40, 0, .91],
  [322, 51, 725.5, 147, .52, 0, .85],
  [343, 54.5, 732, 143.9, .64, 0, .77],
]
const about = [35, 738]
const roll = [[3.4, .2], [1.7, 1.9], [.2, 1.9], [-1.9, .4]]

function gasket(rubber: Moulding, pane: Pane, folds: number, side: number) {
  const steps = folds ? 4 * folds : 4, rows: Point[][] = Array.from({ length: steps + 4 }, () => [])
  pane.bearing.forEach((bearing, i) => {
    const [x, y, z, nx, ny, nz] = curve(sockets, bearing, 360)
    const to: Point = [x, y, z], up = unit([nx, ny, nz])
    const from = pane.point(i, folds ? 1.4 : 1, -3.4), brim = rolled(to, up, roll[0][0], roll[0][1], about)
    const deep = hypot(from[0] - to[0], from[1] - to[1], from[2] - to[2])
    const a = along(from, pane.face, -.42 * deep), b = along(brim, up, .34 * deep)
    for (let j = 0; j <= steps; j++) {
      const t = j / steps, s = 1 - t
      const p = [0, 1, 2].map(k => s * s * s * from[k] + 3 * s * s * t * a[k] + 3 * s * t * t * b[k] + t * t * t * brim[k]) as Point
      // The walls of a folding cup give way as the water presses on them.
      const fold = folds ? [0, 1.25, 0, -.85][j % 4] * min(1, deep / 9) : 0
      rows[j].push(along(p, pane.out[i], fold))
    }
    for (let j = 1; j < 4; j++) rows[steps + j].push(rolled(to, up, roll[j][0], roll[j][1], about))
  })
  const shade = (j: number) => j > steps ? [.8, .4, .2][j - steps - 1] : folds ? [.62, 1, .70, .46][j % 4] : [.45, .82, .95, 1, .96][j]
  rubber.sheet(rows, shade, side, true)
}

export function goggles(shell: T.Object3D, sea, kit) {
  const fluid = kit.optic === FLUID, membrane = kit.optic === MEMBRANE
  const pane = fluid ? panes.fluid : panes.pool
  const silicone = sea.mat(0x11181d, .52, 0, 2.1)
  const plastic = sea.mat(0x1b252d, .78, .02)
  const accent = sea.mat(kit.mask || 0x5aebf2, .74, .05)
  const glass = sea.mat(0x0c4b60, 1, .12, 3)
  const rubber = new Moulding(), frame = new Moulding(), inlay = new Moulding(), lens = new Moulding()
  // The panes sit almost flush in a slim frame.
  const profile = [[-1.2, .3], [-1.05, 1.5], [.2, 1.9], [1.4, 1.6], [2.1, .4], [2.2, -2], [1.2, -4]], flush = 1.1
  const lit = [.55, .9, 1, 1, 1, .85, .5]
  for (const side of [1, -1]) {
    gasket(rubber, pane, membrane ? 2 : 0, side)
    frame.sheet(profile.map(([out, up]) => pane.ring(out, up)), j => lit[j], side, true)
    inlay.sheet([pane.ring(.25, 2.06), pane.ring(1.0, 1.98)], () => 1, side, true)
    const centre = along([34.6, 738.4, pane.plane(34.6, 738.4)], pane.face, flush)
    if (fluid) {
      // A small strong lens stands in front of each pupil.
      const eye = along([32, 738.4, pane.plane(32, 738.4)], pane.face, flush)
      const disc = (radius: number, up: number) => pane.bearing.map(a => {
        const c = radius * cos(a * Math.PI / 180), s = radius * sin(a * Math.PI / 180)
        return along([32 + c, 738.4 + s, pane.plane(32 + c, 738.4 + s)], pane.face, flush + up)
      })
      lens.sheet([pane.at.map(() => along(eye, pane.face, 2.7)), disc(4.6, 2.3), disc(8.2, 1.2), disc(8.9, 0), pane.ring(-.9, flush)], () => 1, side, true)
    } else lens.sheet([pane.at.map(() => centre), pane.ring(-.9, flush)], () => 1, side, true)
    // A post on the outer rim carries the buckle back to the temple.
    const post = bar([[56.6, 738.6, 169.4], [59.6, 737.8, 165], [62.6, 736.4, 159.6], [65, 735.2, 153]],
      t => lerp(6.4, 5.8, t), t => lerp(1.6, 1.3, t), [0, 1, 0], [.95, 0, .3])
    frame.sheet(post, j => [.5, .85, 1, 1, .85, .5][j], side, false)
  }
  // A soft bridge between the cups, clear of the nose. It narrows to the
  // middle, where it bends, and its closed ends are sunk into both rims.
  const wide = membrane ? 3.6 : 3, ends: Point[] = [[-15.4, 742.1, 182.9], [15.4, 742.1, 182.9]]
  const bridge = bar([ends[0], [-7.5, 743.4, 184.8], [0, 743.8, 185.2], [7.5, 743.4, 184.8], ends[1]],
    t => lerp(wide, wide + 2.2, (2 * t - 1) ** 2), () => 1.35, [0, 1, 0], [0, 0, 1], true, 6)
  rubber.sheet(bridge.map(row => [ends[0], ...row, ends[1]]), j => [.45, .4, .4, .45, .85, 1, 1, .85, .45][j], 1, false)
  mesh(shell, rubber.geometry(), silicone)
  mesh(shell, frame.geometry(), plastic)
  mesh(shell, inlay.geometry(), accent)
  mesh(shell, fluid ? lens.geometry() : rimward(lens.geometry(), pane.columns, [0, 1]), glass)
  for (const side of [-1, 1]) buckle(shell, sea, side, plastic, [.0664, .7350, .1494], [.0024, .0082, .0080], .24)
}
