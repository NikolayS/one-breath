import * as T from 'three'

// The San Diego shoreline paintings are single pictures. Separate each one
// into four distances so the bluff, the beach, the park and the hillside
// slide and cover one another as the swimmer moves. The outlines below are
// in the pixels of the original artwork. They are rasterized at load, into
// one small texture, and never touch the picture files.
//
// A channel holds everything at that distance or nearer. The last distance
// has no channel: it accepts whatever the nearer ones leave. Alpha moves a
// pixel hidden by a palm sideways, to the scenery beside that palm, so
// uncovering the hill never reveals a second copy of the tree.
type Point = [number, number]
// `lone` marks a tall outline with open hillside on both sides of it.
type Shape = { near: number, area: Point[], lone?: true } | { near: number, palm: Point[], foot: Point }
const step = 3

const cove: Shape[] = [
  // The headland with the caves, up to the promenade rail, and the shelf
  // of Point La Jolla opposite. The stairs come down on either side.
  { near: 0, area: [[20,512],[52,484],[92,402],[126,372],[212,369],[310,379],[600,379],[826,391],[884,398],[934,409],[1018,480],[1008,512]] },
  { near: 0, area: [[1196,512],[1204,480],[1284,408],[1296,402],[1480,401],[1800,403],[1834,413],[1948,447],[2150,487],[2172,512]] },
  // The beach and its lookout stand back in the pocket between them.
  { near: 1, area: [[928,512],[928,402],[953,402],[953,387],[1058,387],[1058,402],[1290,400],[1290,512]] },
  { near: 2, area: [[120,392],[120,330],[470,280],[560,284],[612,306],[612,396]] },
  { near: 2, area: [[958,408],[962,368],[1010,349],[1050,366],[1078,371],[1078,408]] },
  { near: 2, area: [[1196,410],[1196,320],[1232,220],[2020,220],[2020,410]] },
]
const palm = (foot: number, ...crowns: Point[]): Shape => ({ near: 1, palm: crowns, foot: [foot, 529] })
const park: Shape[] = [
  { near: 0, area: [[0,640],[0,531],[238,531],[238,484],[300,484],[300,531],[2172,531],[2172,640]] },
  { near: 1, area: [[0,540],[0,432],[230,427],[350,434],[424,456],[430,498],[915,503],[915,482],[1028,482],[1028,424],[1152,424],[1152,480],[1240,484],
    [1240,503],[1528,500],[1532,430],[1600,411],[1700,407],[1862,400],[1962,411],[2012,402],[2172,404],[2172,540]] },
  { near: 1, lone: true, area: [[1026,484],[1026,422],[1092,422],[1095,338],[1102,338],[1105,422],[1154,422],[1154,484]] },
  palm(327,[332,286]), palm(337,[357,256]), palm(397,[415,256]), palm(430,[447,272],[458,297]), palm(545,[553,267]),
  palm(614,[640,248]), palm(607,[620,290],[615,316]), palm(634,[644,346]), palm(681,[688,361]), palm(739,[752,261]), palm(792,[794,234]),
  palm(877,[884,301]), palm(936,[932,270]), palm(1230,[1229,294],[1234,343]), palm(1289,[1301,306]),
  palm(1361,[1350,251],[1363,295]), palm(1366,[1374,229]), palm(1449,[1455,281]), palm(1486,[1494,256]), palm(1523,[1535,245],[1529,290]),
  palm(1854,[1866,223]), palm(2006,[2015,241]), palm(2102,[2114,251]),
  // Cypress, coral trees and eucalyptus between the lawn and the hills.
  { near: 2, area: [[0,540],[0,286],[60,276],[150,277],[215,291],[250,306],[262,282],[286,276],[300,300],[306,400],[384,330],[440,320],[470,352],[590,360],
    [602,400],[700,350],[762,392],[800,420],[1000,391],[1100,386],[1250,342],[1400,351],[1530,342],[1624,236],[1690,232],[1742,300],[1862,332],
    [1872,262],[1960,252],[2006,300],[2012,362],[2100,351],[2172,350],[2172,540]] },
]
// Rows are measured from the top of the third strip in the older atlas.
const casa: Shape[] = [
  { near: 0, area: [[850,192],[856,155],[1043,138],[1252,112],[1461,79],[1668,79],[1700,274],[1290,274],[1000,196]] },
  { near: 1, area: [[0,274],[0,200],[150,152],[330,129],[660,127],[1000,150],[1340,200],[1340,274]] },
  { near: 2, area: [[318,136],[340,88],[540,8],[640,8],[780,0],[896,0],[930,90],[1010,118],[1010,160]] },
]
export const coastPlates = {
  30: { shapes: cove, width: 2172, height: 724 },
  31: { shapes: park, width: 2172, height: 724 },
  70: { shapes: casa, width: 1774, height: 274 },
}

function fill(mask: Float32Array, w: number, h: number, area: Point[]) {
  const rows = 3
  const ys = area.map(p => p[1] / step)
  const first = Math.max(0, Math.floor(Math.min(...ys))), last = Math.min(h - 1, Math.ceil(Math.max(...ys)))
  const line = new Float32Array(w)
  for (let y = first; y <= last; y++) {
    line.fill(0)
    for (let r = 0; r < rows; r++) {
      const at = y + (r + .5) / rows
      const cuts: number[] = []
      for (let i = 0; i < area.length; i++) {
        const [ax, ay] = area[i], [bx, by] = area[(i + 1) % area.length]
        const a = ay / step, b = by / step
        if (a <= at !== b <= at) cuts.push((ax + (bx - ax) * (at - a) / (b - a)) / step)
      }
      cuts.sort((a, b) => a - b)
      for (let i = 0; i + 1 < cuts.length; i += 2)
        for (let x = Math.max(0, Math.floor(cuts[i])); x < Math.min(w, cuts[i + 1]); x++)
          line[x] += Math.max(0, Math.min(x + 1, cuts[i + 1]) - Math.max(x, cuts[i])) / rows
    }
    for (let x = 0; x < w; x++) mask[y * w + x] = Math.max(mask[y * w + x], Math.min(1, line[x]))
  }
}
function crown(mask: Float32Array, w: number, h: number, [cx, cy]: Point, size: number) {
  const x0 = cx / step, y0 = cy / step, rx = size / step, ry = size / step
  for (let y = Math.max(0, Math.floor(y0 - ry)); y <= Math.min(h - 1, y0 + ry); y++)
    for (let x = Math.max(0, Math.floor(x0 - rx)); x <= Math.min(w - 1, x0 + rx); x++) {
      const r = Math.hypot((x + .5 - x0) / rx, (y + .5 - y0) / ry)
      mask[y * w + x] = Math.max(mask[y * w + x], Math.min(1, (1 - r) * 5))
    }
}

export function coastMatte(id: number) {
  const { shapes, width, height } = coastPlates[id]
  const w = Math.ceil(width / step), h = Math.ceil(height / step)
  const near = [0, 1, 2].map(() => new Float32Array(w * h))
  const trees = new Float32Array(w * h)
  for (const shape of shapes) {
    const mask = near[shape.near]
    if ('area' in shape) {
      fill(mask, w, h, shape.area)
      if (shape.lone) fill(trees, w, h, shape.area)
    } else for (const top of shape.palm) {
      const [x, y] = shape.foot
      // Clear a little more of the hill than the tree covers. A loose tip
      // of a frond would otherwise stay behind on the slope.
      for (const [m, size, half] of [[mask, 32, 5], [trees, 41, 9]] as const) {
        crown(m, w, h, top, size)
        fill(m, w, h, [[top[0] - half, top[1]], [top[0] + half, top[1]], [x + half, y], [x - half, y]])
      }
    }
  }
  const data = new Uint8Array(4 * w * h)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x
      let cover = 0
      for (let k = 0; k < 3; k++) {
        cover = Math.max(cover, near[k][i])
        data[4 * i + k] = Math.round(255 * cover)
      }
      data[4 * i + 3] = 128
    }
    // Mirror each hidden run about the edge with more open scenery.
    let previous = 0
    for (let x = 0; x < w; x++) {
      if (trees[y * w + x] < .06) continue
      let end = x
      while (end < w && trees[y * w + end] >= .06) end++
      let after = end
      while (after < w && trees[y * w + after] < .06) after++
      // Bounce inside that gap, or the copy would reach the next palm.
      const left = x - previous > after - end
      const open = Math.max(1, (left ? x - previous : after - end) - 1)
      for (let j = x; j < end; j++) {
        const deep = left ? j - x : end - 1 - j
        const fold = deep % (2 * open)
        const inside = fold < open ? fold : 2 * open - 1 - fold
        const move = left ? x - 1 - inside - j : end + inside - j
        data[4 * (y * w + j) + 3] = Math.max(1, Math.min(255, 128 + move))
      }
      previous = end
      x = end - 1
    }
  }
  const map = new T.DataTexture(data, w, h)
  map.minFilter = map.magFilter = T.LinearFilter
  map.needsUpdate = true
  return map
}
export const matteStep = step
