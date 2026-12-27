import assert from 'node:assert/strict'
import { Vector4 } from 'three'
import { coastalView, coveBearing, coveHorizon, coveSpan } from '../src/pacific.ts'
import { luma, pictures, type Picture, type Shot } from './picture.ts'

// From both sides of a swim toward the beach, find the same landing,
// glazing, steps and sand. The near cliffs used to hide the lookout or
// introduce an extra flight of stairs, even on a straight approach.
const pitch = .063, zoom = 2.6
const positions: [number, number][] = [[0, -27], [-15, -22], [15, -22]]
const shots = (['High', 'Low'] as const).flatMap(quality => positions.map((swim): Shot => {
  const eye = offset(swim)
  const yaw = Math.atan2(Math.sin(coveBearing) - eye.x, Math.cos(coveBearing) + eye.y)
  return { site: 30, target: 10, quality, swim, yaw, pitch, zoom }
}))

// The beach stands on the second cylinder. Project its picture coordinates
// independently into the lens. Sample patches to allow for the movement of
// the mask relative to the neck and for the different render resolutions.
function offset([x, z]: [number, number]) {
  return coastalView(new Vector4(), 30, { x, z }).multiplyScalar(.8)
}
function beach(frame: Picture, { swim, yaw }: Shot) {
  const eye = offset(swim), f = zoom / (2 * Math.tan(frame.fov * Math.PI / 360))
  return (x: number, y: number) => {
    const az = coveBearing + (x / 2172 - .5) * coveSpan
    const dx = Math.sin(az) - eye.x, dz = Math.cos(az) + eye.y
    const rise = (724 * coveHorizon - y) * coveSpan / 2172
    const along = dx * Math.sin(yaw) + dz * Math.cos(yaw)
    const scale = f / (along * Math.cos(pitch) + rise * Math.sin(pitch))
    const aspect = frame.w / frame.h, r = 5 * coveSpan / 2172 * scale
    const u = .5 + (dx * Math.cos(yaw) - dz * Math.sin(yaw)) * scale / aspect
    const v = .5 + (rise * Math.cos(pitch) - along * Math.sin(pitch)) * scale
    return luma(frame.mean([u - r / aspect, v - r, u + r / aspect, v + r]))
  }
}

const frames = await pictures(shots, [720, 405])
if (!frames) console.log('Cove · no browser, so nobody checked the lookout during a swim')
else for (const [i, shot] of shots.entries()) {
  const center = i - i % positions.length
  const here = beach(frames[i], shot), ahead = beach(frames[center], shots[center])
  const glass = here(1008, 412), sand = here(1146, 485)
  let error = 0, samples = 0
  for (let y = 411; y < 486; y += 10) for (let x = 890; x <= 1300; x += 10) {
    error += Math.abs(here(x, y) - ahead(x, y))
    samples++
  }
  const report = `Cove ${shot.quality} · swim ${shot.swim} m · glass ${glass.toFixed(0)}, sand ${sand.toFixed(0)}, average change ${(error / samples).toFixed(1)}`
  assert(sand - glass > 70 && error / samples < 18, report)
  console.log(report)
}
