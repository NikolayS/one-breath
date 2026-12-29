import * as T from 'three'

// Model space in metres. +y runs from the heel loop to the trailing edge,
// +z faces the instep. Reference dimensions and views for the regular 4X
// https://www.molchanovs.com/products/pro-monofin-4x-carbon
const { sin, cos, PI } = Math
const mix = (a, b, t) => a + (b - a) * t
function ramp(a, b, t) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return u * u * (3 - 2 * u)
}
const bezier = (a, b, c, d, t) =>
  (1 - t) ** 3 * a + 3 * t * (1 - t) ** 2 * b + 3 * t * t * (1 - t) * c + t ** 3 * d

// The centre of the trailing edge is about 18 mm shorter than the outer
// lobes. The last 15 cm of sidewall is almost parallel to the centreline.
export function planform(u, v) {
  const t = Math.min(1, v / 0.72)
  const x = u * (bezier(0.109, 0.244, 0.35, 0.35, t) - 0.005 * ramp(0.9, 1, v))
  const edge =
    0.7115 +
    0.0185 * ramp(0.005, 0.285, Math.abs(x)) -
    0.015 * Math.max(0, (Math.abs(x) - 0.288) / 0.057) ** 2
  const y = v <= 0.72 ? bezier(0.206, 0.337, 0.424, 0.58, t) : mix(0.58, edge, (v - 0.72) / 0.28)
  return [x, y]
}

// Individual cuts in metres, measured from the back of the open heel.
// The perimeter between the reference dimensions is an artist's fit.
// https://www.leaderfins.com/us/monofins/hyper-carbon-monofin-with-neoprene-socks.html
function hyperCarbon(u, v) {
  const t = Math.min(1, v / .84)
  const w = bezier(.105, .242, .36, .36, t) - .009 * ramp(.9, 1, v)
  const y = bezier(.211, .303, .432, .68, v)
  return [u * w, y - .027 * ramp(.76, 1, Math.abs(u)) * ramp(.83, 1, v)]
}
// https://www.finisswim.com/documents/TechSheets/Competitor_TechSheet.pdf
function competitor(u, v) {
  const w = bezier(.124, .283, .336, .323, v)
  return [u * w, .197 + .496 * v + .018 * u * u * (1 - v) - .013 * ramp(.91, 1, Math.abs(u)) * v]
}

// Each model has its own outline. The catalog lists published dimensions
// where available. The other measurements and all curves are artistic fits.
// The club blade has a short, scalloped trailing edge and slim rails.
const wings = {
  0: { pocket: 0x192331, wing: 0x364451, rail: 0x152434, width: .036, reach: .79, toe: .147,
    cut(u, v) {
      const w = bezier(.114, .338, .347, .316, v)
      return [u * w, .20 + .491 * v + .032 * v ** 3 * (1 - (1 - u * u) ** 3) -
        .018 * ramp(.86, 1, Math.abs(u)) * v]
    } },
  // GoldFin Freediving Hyper. Broad neoprene wings and a fiberglass web.
  2: { pocket: 0x145b99, wing: 0x1b2631, rail: 0x1266a7, width: .096, reach: .91,
    toe: .164, crown: .014, cuff: 1.13,
    cut(u, v) {
      const t = Math.min(1, v / .78)
      const w = bezier(.112, .283, .355, .355, t) - .007 * ramp(.93, 1, v)
      return [u * w, .204 + .51 * v - .021 * ramp(.64, 1, Math.abs(u)) * v ** 3]
    } },
  3: { pocket: 0xb93538, wing: 0xbc3636, rail: 0x9c282e, width: .049, reach: .65,
    cut(u, v) {
      const t = Math.min(1, v / .69)
      return [u * bezier(.115, .194, .362, .365, t),
        .193 + .537 * v - .012 * ramp(.86, 1, Math.abs(u)) * v]
    } },
  4: { pocket: 0xb63229, wing: 0xffe4a2, rail: 0xa72c2b, width: .083, reach: .84,
    cut(u, v) {
      const t = Math.min(1, v / .74)
      return [u * bezier(.104, .19, .357, .36, t),
        .202 + .52 * v - .01 * ramp(.62, 1, Math.abs(u)) * v]
    } },
  // TARAS, white rail option. Broad shoulders taper to near-parallel
  // sidewalls, and the rubber runners continue to the heel of the wing.
  6: { pocket: 0xe5e6e2, wing: 0xdddeda, rail: 0xf3f1ed, width: .063, reach: .975,
    toe: .139, crown: .009, cuff: 1.05,
    cut(u, v) {
      const t = Math.min(1, v / .85)
      const w = bezier(.118, .288, .35, .35, t) - .016 * ramp(.89, 1, v)
      return [u * w, .196 + .504 * v - .024 * ramp(.87, 1, Math.abs(u)) * v ** 3]
    } },
  // Bondarev, cast pockets. Two raised ribs flank the centre of the web.
  8: { pocket: 0xb82a2a, wing: 0x161b22, rail: 0xb82a2a, width: .086, reach: .82,
    toe: .192, angle: 24, crown: .015, cuff: 1.15,
    cut(u, v) {
      const w = bezier(.116, .24, .379, .346, v)
      return [u * w, .198 + .525 * v - .023 * ramp(.82, 1, Math.abs(u)) * v]
    } },
  // Powerfins custom carbon, red perimeter and a wide square trailing edge.
  9: { pocket: 0xbe201c, wing: 0xca2723, rail: 0xb3211d, width: .042, reach: .99,
    toe: .121, crown: .0075,
    cut(u, v) {
      const t = Math.min(1, v / .64)
      return [u * bezier(.106, .218, .356, .356, t),
        .21 + .48 * v - .009 * ramp(.9, 1, Math.abs(u)) * v]
    } },
  // SpecialFins, open heel and a separate pale protective strip.
  10: { pocket: 0x222731, wing: 0x37444f, rail: 0x11171f, width: .05, reach: .6,
    toe: .18, crown: .01, cuff: .89,
    cut(u, v) {
      const w = bezier(.105, .332, .348, .327, v)
      return [u * w, .202 + .485 * v - .044 * ramp(.66, 1, Math.abs(u)) * v ** 2]
    } },
  11: { pocket: 0x95213e, wing: 0x972642, rail: 0x832038, width: .081, reach: .9,
    cut(u, v) {
      const w = bezier(.117, .299, .352, .35, v)
      return [u * w, .201 + .527 * v - .036 * ramp(.78, 1, Math.abs(u)) * v]
    } },
  // CORE silicone. Rounded shoulders on a short web with four stiffening ribs.
  12: { pocket: 0x15323d, wing: 0x166574, rail: 0x1a6b78, width: .027, reach: .96,
    toe: .112, crown: .005,
    cut(u, v) {
      const w = bezier(.115, .205, .25, .25, Math.min(v / .9, 1)) - .01 * ramp(.92, 1, v)
      return [u * w, .193 + .347 * v - .014 * ramp(.82, 1, Math.abs(u)) * v ** 3]
    } },
  // SPORT modular, medium. The web flares from two detachable 28° pockets.
  13: { pocket: 0x191d22, wing: 0x171e27, rail: 0x242b32, width: .028, reach: .96,
    toe: .155, angle: 28, crown: .005,
    cut(u, v) {
      const w = bezier(.114, .212, .35, .35, Math.min(v / .85, 1))
      return [u * w, .208 + .417 * v - (.01 * ramp(.78, 1, Math.abs(u)) + .009 * (1 - ramp(0, .6, Math.abs(u)))) * v ** 6]
    } },
  // Small 4X fiberglass keeps the regular pocket spacing and the family tip.
  14: { pocket: 0x16181e, wing: 0x2c323e, rail: 0x242832, width: .063, reach: .665,
    cut(u, v) {
      const [x, y] = planform(u, v)
      return [x * (1 - ramp(.21, .55, y) / 35), y - .02 * ramp(.24, .7, y)]
    } },
}

export function patch(root, material, rows, cols, at) {
  const geometry = new T.BufferGeometry()
  const p = [],
    uv = [],
    idx = []
  for (let i = 0; i <= rows; i++) {
    for (let j = 0; j <= cols; j++) {
      const [x, y, z] = at(i / rows, j / cols)
      p.push(x, y, z)
      uv.push(x, y)
      if (!i || !j) continue
      const n = i * (cols + 1) + j
      idx.push(n - cols - 2, n - cols - 1, n, n - cols - 2, n, n - 1)
    }
  }
  geometry.setIndex(idx)
  geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.computeVertexNormals()
  const m = new T.Mesh(geometry, material)
  root.add(m)
  return m
}

// All patches share the same local frame. Weld draw lists by finish,
// keeping the original duplicated seam vertices, their normals and UVs.
// Keep moving parts separate from the rigid pockets so a kick never
// has to upload the heels. The two skins stay addressable for contact.
function combine(root, moving, front, back) {
  const rigid = new Map<T.Material, T.Mesh[]>(), flex = new Map<T.Material, T.Mesh[]>()
  for (const piece of root.children) {
    if (piece === front || piece === back) continue
    const parts = moving.has(piece) ? flex : rigid
    if (!parts.has(piece.material)) parts.set(piece.material, [])
    parts.get(piece.material).push(piece)
  }
  for (const groups of [rigid, flex]) for (const parts of groups.values()) {
    if (parts.length === 1) continue
    const count = parts.reduce((n, p) => n + p.geometry.attributes.position.count, 0)
    const geometry = new T.BufferGeometry()
    for (const [key, attr] of Object.entries(parts[0].geometry.attributes)) {
      const size = attr.itemSize
      geometry.setAttribute(key, new T.BufferAttribute(new Float32Array(count * size), size))
    }
    const length = parts.reduce((n, p) => n + p.geometry.index.count, 0)
    const index = count > 65535 ? new Uint32Array(length) : new Uint16Array(length)
    let start = 0, cursor = 0
    for (const piece of parts) {
      const src = piece.geometry
      for (const [key, attr] of Object.entries(src.attributes))
        geometry.attributes[key].array.set(attr.array, start * attr.itemSize)
      for (const i of src.index.array) index[cursor++] = start + i
      start += src.attributes.position.count
      if (piece !== parts[0]) root.remove(piece)
      src.dispose()
    }
    geometry.setIndex(new T.BufferAttribute(index, 1))
    parts[0].geometry = geometry
  }
}

// A moulded open heel and hollow upper. The pocket and both tapered
// buttresses stay rigid while the exposed blade beyond them bends.
export const ankleY = 0.045,
  ankleZ = -0.061
export const pocketSlope = (variant: number) => Math.tan((wings[variant]?.angle ?? (variant === 5 ? 22 : 30)) * PI / 180)
export function pocket(root, side, mat, worn, variant, cx = side * .067) {
  const rubber = mat(wings[variant]?.pocket ?? (variant === 1 ? 0xe56425 : 0x15181d), 0.71, 0.045),
    lining = mat(0x090b10, 0.18, 0.01)
  const bond = mat(0x2c3038, 0.37, 0.035)
  // Rotate about the same ankle centre. The rig uses that point to
  // keep both feet seated through the oscillation and the bottom turn.
  const wing = wings[variant]
  const slope = pocketSlope(variant)
  const rise = (y) => -0.092 + ankleY * Math.tan(PI / 6) + (y - ankleY) * slope
  function upper(t, u, inside = 0) {
    const a = 2 * PI * u
    const y = 0.063 + 0.201 * t + (0.003 * cos(a) - 0.009 * sin(a) ** 2) * (1 - t) ** 4
    const width = .044 + .015 * ramp(.06, .56, t)
    const h = .04 + .012 * ramp(0, .35, t) - .01 * t
    const tip = Math.sqrt(Math.max(.0001, 1 - ramp(.70, 1, t)))
    const z = mix(rise(y), .009, ramp(.46, 1, t))
    // Slightly fuller across the ball of the foot. The rounded toe follows
    // the inside of each foot and runs into the tongue on the blade.
    const arch = sin(a) * .006 * ramp(.4, .65, t) * (1 - ramp(.8, 1, t))
    const x = cx + sin(a) * (width - inside) * tip - side * .009 * ramp(.49, .96, t)
    return [x, y, z + cos(a) * (h - inside) * tip + side * arch]
  }
  // Omit hidden lining below the diver's ankle. The stationary shop model
  // retains the entire hollow mould at close-up resolution.
  const around = worn ? 22 : 32
  patch(root, rubber, worn ? 18 : 26, around, upper)
  patch(root, lining, worn ? 4 : 12, around, (t, u) => upper(worn ? .41 * t : t, u, .005))
  patch(root, bond, 1, around, (t, u) => upper(0, u, .005 * t))
  // Rounded rectangular strap section around the rear, open through the sole.
  patch(root, variant === 1 || wing ? rubber : bond, worn ? 24 : 40, worn ? 10 : 12, (t, u) => {
    const a = PI * (t - 0.5),
      b = 2 * PI * u
    const flat = (n) => Math.sign(n) * Math.abs(n) ** 0.42
    const w = 0.031 + 0.009 * sin(a) ** 2 + (0.011 - 0.0065 * sin(a) ** 2) * flat(cos(b))
    const y = 0.042 - w * cos(a) + 0.034 * Math.abs(sin(a)) ** 6
    const dz = (0.021 + 0.009 * sin(a) ** 2) * (wing?.cuff ?? 1) * flat(sin(b))
    return [cx + w * sin(a), y + 0.007 * (1 - t * 2) ** 2 * flat(sin(b)), rise(y) + dz]
  })
  // Solid taper from the toe box to the upper and lower blade skins.
  patch(root, variant === 1 || variant === 5 || wing ? rubber : bond, worn ? 15 : 29, worn ? 20 : 32, (t, u) => {
    const y = 0.158 + (wing?.toe ?? (variant === 5 ? .181 : variant === 1 ? .135 : .221)) * t,
      a = PI * 2 * u
    const w = (variant === 5 ? .058 - .022 * t : .043 + .005 * sin(t * PI)) * (1 - .9999 * t ** 2) ** .65
    const h = (0.029 + 0.002 * sin(t * PI)) * (1 - t ** 1.25)
    return [cx - side * .009 * ramp(0, .63, t) + sin(a) * w, y, cos(a) * h + .001]
  })
  if (worn) {
    patch(root, lining, 10, 14, (t, u) => {
      const angle = 2 * PI * u,
        r = 0.037 * Math.sqrt(1 - (2 * t - 1) ** 2)
      const y = 0.005 + 0.099 * t
      return [cx + r * sin(angle), y, rise(y) + r * cos(angle)]
    })
  }
}

// Product indices are permanent save IDs, independent of performance tiers.
const shades = [
  0x243545, 0x181c26, 0xb99355, 0x39383d, 0x151519, 0x26292e, 0x171c22, 0x313135, 0x1a2024, 0x242328,
  0x182029, 0xc59552, 0x34a8ae, 0x15191f, 0x687686,
]
const sizes = { 3: [.9, .94], 4: [.99, 1.02], 11: [.98, .967] }
export class Monofin {
  declare model: number
  declare stiffness: number
  declare root: T.Group
  declare object: T.Mesh
  declare reverse: T.Mesh
  declare flexible: {
    geometry: T.BufferGeometry, rest: T.TypedArray, normals: T.TypedArray,
    indices?: Uint16Array, weights?: Float32Array
  }[]
  declare step: number
  declare spine: Float32Array
  declare phase: number
  declare force: number
  declare turn: number
  declare swum: boolean

  constructor(parent, materials, kit, worn = true) {
    const model = kit.finModel || 0
    const variant = kit.finVariant ?? model
    const [width, length] = sizes[variant] || [1, 1]
    this.model = model
    this.stiffness = kit.flex || 0
    const root = (this.root = new T.Group())
    parent.add(root)
    const mat = (...args) => materials.mat(...args)
    const ink = shades[variant] ?? shades[model]
    // A team colour can tint an existing print. It cannot add the 4X
    // artwork to another make (or to a different Molchanovs model).
    // A legacy film may only have the shared performance model. Keep
    // its shape, but never infer a manufacturer's print from that number.
    const fourX = kit.finVariant === 7 || kit.finVariant === 14
    const accent = fourX ? kit.livery || (variant === 7 ? 0xf6bd54 : kit.fin || 0xe5e7e7) : ink
    const wing = wings[variant]
    const blade = variant === 1 || variant === 2 || variant === 11 || variant === 12
      ? mat(ink, .57, .024)
      : materials.laminate?.(ink, accent, fourX, kit.finVariant === 6) || mat(ink, 0.72, 0.07, 1)
    const rim = mat(wing?.rail ?? (variant === 1 ? 0x166ab0 : 0x111821), 0.68, 0.047)
    const wrap = mat(wing?.wing ?? (variant === 5 ? 0x191d22 : 0x30333a), 0.44, 0.025)
    const outline = wing?.cut ?? (variant === 5 ? hyperCarbon : variant === 1 ? competitor : planform)
    const skin = (u, v, side = 1) => {
      const [x, y] = outline(u, v)
      return [
        x * mix(1, width, ramp(0.208, 0.57, y)),
        y + (length - 1) * ramp(0.275, 0.715, y) * 0.52,
        side * mix(0.0035, 0.00085, ramp(0.22, 0.695, y)),
      ]
    }
    const moving = new Set()
    const lamina = (material, rows, cols, sample) => {
      const m = patch(root, material, rows, cols, sample)
      moving.add(m)
      m.frustumCulled = false
      return m
    }
    const rows = worn ? 34 : 50
    for (const side of [1, -1]) {
      const sheet = lamina(blade, rows, 36, (t, u) => skin(2 * u - 1, t, side))
      if (side === 1) this.object = sheet
      else {
        this.reverse = sheet
        for (let i = 0; i < sheet.geometry.attributes.uv.count; i++)
          sheet.geometry.attributes.uv.setY(i, -sheet.geometry.attributes.uv.getY(i))
      }
      lamina(rim, rows, 1, (t, u) => skin(side, t, 2 * u - 1))
      lamina(rim, 1, 36, (t, u) => skin(2 * u - 1, side === 1 ? 1 : 0, 2 * t - 1))
      // Swept shoulder reinforcement and the rounded lip at its leading edge.
      if (variant !== 1) for (const face of [1, -1]) {
        lamina(wrap, worn ? 24 : 32, 6, (t, u) => {
          const [x, y, z] = skin(side, (wing?.reach ?? (variant === 5 ? .81 : .665)) * t, face)
          const w = (1 - ramp(0.6, 1, t)) * (wing?.width ?? (variant === 5 ? .084 : .066)) * u
          const inset = variant === 5 || wing ? 1.04 - .78 * t : .72 - .45 * t
          const crown = (wing?.crown ?? .006) * sin(PI * u) * (1 - t * t)
          const seam = .005 * (1 - u) * (1 - t) + crown
          return [x - side * w, y + w * inset, z + face * (seam - .0003)]
        })
      }
      lamina(rim, worn ? 30 : 40, worn ? 10 : 14, (t, u) => {
        const [x, y] = skin(side, (wing?.reach ?? (variant === 1 ? 1 : .724)) * t)
        const a = u * 2 * PI,
          r = variant === 1 ? .0045 : .011 * (1 - ramp(0.37, 1, t)) + .002
        return [x - side * (r + 0.0002) * (1 - cos(a)), y, 1.07 * r * sin(a)]
      })
      if (variant === 12) {
        for (const u of [.37, .8]) lamina(wrap, 20, 6, (t, a) => {
          const [x, y, z] = skin(side * u, .23 + .73 * t, 1)
          const r = .004 * Math.sin(t * PI) ** .45
          return [x + r * cos(a * PI), y, z + r * sin(a * PI)]
        })
      }
      if (variant === 11) {
        // The outer rails and centre rib must flex with the fiberglass.
        for (const station of side === 1 ? [0, .187] : [-.187]) {
          lamina(mat(0xe2bb82, .51), 24, 6, (t, u) => {
            const r = .0036 * (1 - ramp(.8, 1, t))
            return [station + r * cos(2 * PI * u), .359 + .272 * t, .002 + r * sin(2 * PI * u)]
          })
        }
      }
      if (variant === 8) {
        // Raised carbon ridges. The foot pocket root stays rigid, then
        // the ridge follows the same bent centreline as both skins.
        lamina(mat(0x30393e, .56), 28, 8, (t, u) => {
          const y = .296 + .367 * t
          const r = sin(PI * t) * .009
          return [side * (.115 + .029 * t) + r * cos(PI * u), y,
            mix(.0035, .00085, ramp(.22, .695, y)) + r * sin(PI * u)]
        })
      }
      if (variant === 10) {
        // Show the reinforcing tape immediately below the foot pockets.
        lamina(mat(0xd2c9ab, .46), 3, 24, (t, u) => {
          const [x, y, z] = skin(.91 * (2 * u - 1), .221 + .028 * t, side)
          return [x, y, z + side * .0008]
        })
      }
      pocket(root, side, mat, worn, variant)
    }
    if (variant !== 1 && variant !== 5) patch(root, wing ? wrap : rim, 12, 14, (t, u) => {
      const shoulder = (t * 2 - 1) ** 2
      const bridge = variant === 2 ? .056 : .035
      return [(t - .5) * .138, .239 + (bridge + .021 * shoulder) * cos(u * 2 * PI),
        (.012 + .008 * shoulder) * sin(u * 2 * PI)]
    })
    combine(root, moving, this.object, this.reverse)
    this.flexible = root.children.filter((m): m is T.Mesh => m instanceof T.Mesh && moving.has(m)).map(({ geometry }) => {
      const {position, normal} = geometry.attributes as Record<string, T.BufferAttribute>
      position.setUsage(T.DynamicDrawUsage)
      normal.setUsage(T.DynamicDrawUsage)
      return { geometry, rest: position.array.slice(), normals: normal.array.slice() }
    })
    // Keep a full interpolation interval beyond the tip, including the
    // longer blades. Use the same material units for the wave on all cuts.
    this.object.geometry.computeBoundingBox()
    this.step = (this.object.geometry.boundingBox.max.y - 0.34) / 63
    this.spine = new Float32Array(65 * 4)
    // Lookup from blade stations to the arc. Only the pocket is rigid.
    for (const piece of this.flexible) {
      const { rest } = piece
      const indices = [],
        weights = []
      for (let j = 0; j < rest.length; j += 3) {
        const station = (rest[j + 1] - 0.34) / this.step
        if (station <= 0) continue
        const i = Math.floor(station)
        indices.push(j, 4 * i)
        weights.push(station - i)
      }
      piece.indices = Uint16Array.from(indices)
      piece.weights = Float32Array.from(weights)
    }
  }

  // Integrate tangent angle along the material, keeping the length of each
  // strip constant. Each skin, stripe and side rail samples the same curve.
  // Loads at the buoy are not part of the dive. A blade that has not swum
  // yet goes back to its own shape afterwards, to the last bit.
  flex(phase, force, turn = 0, loose = false) {
    if (this.phase === phase && this.force === force && this.turn === turn) return
    if (this.force === 0 && this.turn === 0 && force === 0 && turn === 0) return
    if (!loose && (force || turn)) this.swum = true
    this.phase = phase
    this.force = force
    this.turn = turn
    if (!loose && !force && !turn && !this.swum) {
      this.spine.fill(0)
      for (const { geometry, rest, normals } of this.flexible) {
        const { position, normal } = geometry.attributes
        position.array.set(rest)
        normal.array.set(normals)
        position.needsUpdate = normal.needsUpdate = true
      }
      return
    }
    const curve = this.spine,
      ds = this.step
    const amplitude = force * (0.99 - 0.018 * this.model - 0.19 * this.stiffness)
    let y = 0.34,
      z = 0,
      last = 0
    for (let i = 0; i <= 64; i++) {
      const t = i / 64
      const angle = t * (amplitude * sin(phase - 1.82 * t) + 0.42 * turn)
      if (i) {
        y += ds * cos((last + angle) * 0.5)
        z += ds * sin((last + angle) * 0.5)
      }
      last = angle
      const k = i * 4
      curve[k] = y
      curve[k + 1] = z
      curve[k + 2] = -sin(angle)
      curve[k + 3] = cos(angle)
    }
    for (const { geometry, rest, normals, indices, weights } of this.flexible) {
      const { position, normal } = geometry.attributes
      const out = position.array,
        n = normal.array
      // The local frame is a rotation around the spanwise axis. Transporting
      // the original smooth normals with it avoids rebuilding triangles and
      // preserves exactly the same finish at both sides of every seam.
      for (let i = 0; i < weights.length; i++) {
        const j = indices[2 * i],
          k = indices[2 * i + 1],
          f = weights[i],
          h = rest[j + 2]
        const ny = mix(curve[k + 2], curve[k + 6], f)
        const nz = mix(curve[k + 3], curve[k + 7], f)
        out[j + 1] = mix(curve[k], curve[k + 4], f) + h * ny
        out[j + 2] = mix(curve[k + 1], curve[k + 5], f) + h * nz
        n[j + 1] = normals[j + 1] * nz + normals[j + 2] * ny
        n[j + 2] = normals[j + 2] * nz - normals[j + 1] * ny
      }
      position.needsUpdate = normal.needsUpdate = true
    }
  }
}

// Simplified original lettering for the white-wing option, drawn once per
// blade material. The reference shows a dark web with a central print.
// https://www.cetmacomposites.it/it/home/74-monopinna-taras.html
export function tarasPrint() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'center'
  ctx.save()
  ctx.translate(256, 126)
  ctx.transform(1.34, 0, -.23, 1, 0, 0)
  ctx.font = '900 41px sans-serif'
  ctx.fillText('TARAS', 0, 0)
  ctx.restore()
  ctx.font = 'bold 32px sans-serif'
  ctx.fillText('CETMA', 256, 369)
  ctx.font = '12px sans-serif'
  ctx.fillText('C O M P O S I T E S', 256, 386)
  const print = new T.CanvasTexture(canvas)
  print.flipY = false
  return { tarasPrint: { value: print } }
}

// Metre-space UVs are constant during deformation, so neither the weave nor
// the livery slides. Filter the twill out when the blade is only a few pixels.
export const layup = `
uniform vec3 stripe;
uniform float race;
#ifdef TARAS
uniform sampler2D tarasPrint;
#endif
vec3 laminatePaint(vec2 xy,vec3 carbon) {
  vec2 tow = xy*322.;
  float filterWidth = max(fwidth(tow.x),fwidth(tow.y));
  vec2 thread = sin(3.14159*tow);
  float weave = thread.x*thread.y*(1.-smoothstep(.34,1.35,filterWidth));
  vec3 web = carbon*(.99+.52*weave*(1.-.88*smoothstep(.16,.3,carbon.r)));
  #ifdef TARAS
  vec2 decal = vec2(.5-xy.x/.51,(xy.y-.25)/.51);
  return mix(web,vec3(.89,.91,.92),texture2D(tarasPrint,decal).a);
  #endif
  if (race < .5) return web;
  float x=abs(xy.x),y=xy.y;
  float sweep = max(0.,(.549-y)/.14);
  float line = x - (.156+.057*sweep*sweep+.008*(.72-y));
  float aa = clamp(.56*fwidth(line),.0004,.012);
  float band = 1.-smoothstep(.013-aa,.013+aa,abs(line));
  float pin = 1.-smoothstep(.006-aa,.006+aa,abs(line-.031));
  float clipY = .411+.83*(x-.207);
  float print = smoothstep(clipY-aa,clipY+aa,y)*max(band,pin);
  return mix(web,stripe,print);
}
`
