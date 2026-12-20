import * as T from './assets/three.module.min.js'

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

// The long wing on the Glide, the narrower Delfit yoke, and the
// chamfered tips on the Hyper Dive come from the linked catalog views.
// These three sets of control points are scaled photo studies.
const wings = {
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
  11: { pocket: 0x95213e, wing: 0x972642, rail: 0x832038, width: .081, reach: .9,
    cut(u, v) {
      const w = bezier(.117, .299, .352, .35, v)
      return [u * w, .201 + .527 * v - .036 * ramp(.78, 1, Math.abs(u)) * v]
    } },
}

function patch(root, material, rows, cols, at) {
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
  const rigid = new Map(), flex = new Map()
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
function pocket(root, side, mat, worn, variant) {
  const cx = side * 0.067
  const rubber = mat(wings[variant]?.pocket ?? (variant === 1 ? 0xe56425 : 0x15181d), 0.71, 0.045),
    lining = mat(0x090b10, 0.18, 0.01)
  const bond = mat(0x2c3038, 0.37, 0.035)
  // Rotate about the same ankle centre. The rig uses that point to
  // keep both feet seated through the oscillation and the bottom turn.
  const slope = Math.tan((variant === 5 ? 22 : 30) * PI / 180)
  const rise = (y) => -0.092 + ankleY * Math.tan(PI / 6) + (y - ankleY) * slope
  function upper(t, u, inside = 0) {
    const a = 2 * PI * u
    const y = 0.063 + 0.201 * t + (0.003 * cos(a) - 0.009 * sin(a) ** 2) * (1 - t) ** 4
    const width = 0.044 + 0.016 * ramp(0.06, 0.56, t)
    const h = 0.04 + 0.012 * ramp(0, 0.35, t) - 0.01 * t
    const tip = Math.sqrt(Math.max(0.0001, 1 - ramp(0.64, 1, t)))
    const z = mix(rise(y), 0.009, ramp(0.46, 1, t))
    return [cx + sin(a) * (width - inside) * tip, y, z + cos(a) * (h - inside) * tip]
  }
  patch(root, rubber, 26, 32, upper)
  patch(root, lining, 12, 32, (t, u) => upper(t, u, 0.005))
  patch(root, bond, 1, 32, (t, u) => upper(0, u, 0.005 * t))
  // Rounded rectangular strap section around the rear, open through the sole.
  patch(root, variant === 1 || wings[variant] ? rubber : bond, 40, 12, (t, u) => {
    const a = PI * (t - 0.5),
      b = 2 * PI * u
    const flat = (n) => Math.sign(n) * Math.abs(n) ** 0.42
    const w = 0.031 + 0.009 * sin(a) ** 2 + (0.011 - 0.0065 * sin(a) ** 2) * flat(cos(b))
    const y = 0.042 - w * cos(a) + 0.034 * Math.abs(sin(a)) ** 6
    const dz = (0.021 + 0.009 * sin(a) ** 2) * flat(sin(b))
    return [cx + w * sin(a), y + 0.007 * (1 - t * 2) ** 2 * flat(sin(b)), rise(y) + dz]
  })
  // Solid taper from the toe box to the upper and lower blade skins.
  patch(root, variant === 1 || variant === 5 || wings[variant] ? rubber : bond, 29, 32, (t, u) => {
    const y = 0.158 + (variant === 5 ? .181 : variant === 1 ? .135 : .221) * t,
      a = PI * 2 * u
    const w = (variant === 5 ? .058 - .022 * t : .043 + .005 * sin(t * PI)) * (1 - .9999 * t ** 2) ** .65
    const h = (0.029 + 0.002 * sin(t * PI)) * (1 - t ** 1.25)
    return [cx + sin(a) * w, y, cos(a) * h + 0.001]
  })
  if (worn) {
    patch(root, lining, 15, 22, (t, u) => {
      const angle = 2 * PI * u,
        r = 0.037 * Math.sqrt(1 - (2 * t - 1) ** 2)
      const y = 0.005 + 0.099 * t
      return [cx + r * sin(angle), y, rise(y) + r * cos(angle)]
    })
  }
}

// Width and length variations for other gear are illustrative. The last
// four alternate brands share performance tiers with earlier inventory.
const shades = [
  0x243545, 0x181c26, 0x2e303b, 0x39383d, 0x151519, 0x26292e, 0x203345, 0x313135, 0x1a2024, 0x383f47,
  0x182029, 0xc59552,
]
const sizes = [
  [0.96, 0.98],
  [1, 1], // Competitor
  [1, 0.98],
  [0.9, 0.94],
  [0.99, 1.02],
  [1, 1], // Hyper Carbon XL
  [0.97, 1],
  [1, 1],
  [0.98, 1.01],
  [0.94, 1.01],
  [1.02, 0.98],
  [0.98, 0.967],
]
export class Monofin {
  constructor(parent, materials, kit, worn = true) {
    const model = kit.finModel || 0
    const variant = kit.finVariant ?? model
    const [width, length] = sizes[variant] || sizes[0]
    this.model = model
    this.stiffness = kit.flex || 0
    const root = (this.root = new T.Group())
    parent.add(root)
    const mat = (...args) => materials.mat(...args)
    const ink = shades[variant] ?? shades[model]
    const accent = kit.livery || (variant === 7 ? 0xf6bd54 : variant === 0 ? kit.fin || 0x70dbdb : ink)
    const wing = wings[variant]
    const blade = variant === 1 || variant === 11
      ? mat(ink, .57, .024)
      : materials.laminate?.(ink, accent, variant === 7) || mat(ink, 0.72, 0.07, 1)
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
    for (const side of [1, -1]) {
      const sheet = lamina(blade, 50, 36, (t, u) => skin(2 * u - 1, t, side))
      if (side === 1) this.object = sheet
      else {
        this.reverse = sheet
        for (let i = 0; i < sheet.geometry.attributes.uv.count; i++)
          sheet.geometry.attributes.uv.setY(i, -sheet.geometry.attributes.uv.getY(i))
      }
      lamina(rim, 50, 1, (t, u) => skin(side, t, 2 * u - 1))
      lamina(rim, 1, 36, (t, u) => skin(2 * u - 1, side === 1 ? 1 : 0, 2 * t - 1))
      // Swept shoulder reinforcement and the rounded lip at its leading edge.
      if (variant !== 1) for (const face of [1, -1]) {
        lamina(wrap, 32, 6, (t, u) => {
          const [x, y, z] = skin(side, (wing?.reach ?? (variant === 5 ? .81 : .665)) * t, face)
          const w = (1 - ramp(0.6, 1, t)) * (wing?.width ?? (variant === 5 ? .084 : .066)) * u
          const inset = variant === 5 || wing ? 1.04 - .78 * t : .72 - .45 * t
          return [x - side * w, y + w * inset, z + face * (0.001 + 0.005 * (1 - u) * (1 - t))]
        })
      }
      lamina(rim, 40, 14, (t, u) => {
        const [x, y] = skin(side, (wing?.reach ?? (variant === 1 ? 1 : .724)) * t)
        const a = u * 2 * PI,
          r = variant === 1 ? .0045 : .011 * (1 - ramp(0.37, 1, t)) + .002
        return [x - side * (r + 0.0002) * (1 - cos(a)), y, 1.07 * r * sin(a)]
      })
      if (variant === 11) {
        // The outer rails and centre rib must flex with the fiberglass.
        for (const station of side === 1 ? [0, .187] : [-.187]) {
          lamina(mat(0xe2bb82, .51), 24, 6, (t, u) => {
            const r = .0036 * (1 - ramp(.8, 1, t))
            return [station + r * cos(2 * PI * u), .359 + .272 * t, .002 + r * sin(2 * PI * u)]
          })
        }
      }
      pocket(root, side, mat, worn, variant)
    }
    if (variant !== 1 && variant !== 5) patch(root, wing ? wrap : rim, 9, 20, (t, u) => [
      (t - 0.5) * 0.138,
      0.25 + 0.043 * cos(u * 2 * PI),
      0.012 * sin(u * 2 * PI),
    ])
    combine(root, moving, this.object, this.reverse)
    this.flexible = root.children.filter(m => moving.has(m)).map(({ geometry }) => {
      const {position, normal} = geometry.attributes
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
  flex(phase, force, turn = 0) {
    if (this.phase === phase && this.force === force && this.turn === turn) return
    if (this.force === 0 && this.turn === 0 && force === 0 && turn === 0) return
    this.phase = phase
    this.force = force
    this.turn = turn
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

// Metre-space UVs are constant during deformation, so neither the weave nor
// the livery slides. Filter the twill out when the blade is only a few pixels.
export const layup = `
uniform vec3 stripe;
uniform float race;
vec3 laminatePaint(vec2 xy,vec3 carbon) {
  vec2 tow = xy*322.;
  float filterWidth = max(fwidth(tow.x),fwidth(tow.y));
  vec2 thread = sin(3.14159*tow);
  float weave = thread.x*thread.y*(1.-smoothstep(.34,1.35,filterWidth));
  float x=abs(xy.x),y=xy.y;
  float sweep = max(0.,(.549-y)/.14);
  float line = x - (.156+.057*sweep*sweep+.008*(.72-y));
  float aa = clamp(.56*fwidth(line),.0004,.012);
  float band = 1.-smoothstep(.013-aa,.013+aa,abs(line));
  float pin = 1.-smoothstep(.006-aa,.006+aa,abs(line-.031));
  float clipY = .411+.83*(x-.207);
  float print = smoothstep(clipY-aa,clipY+aa,y)*max(band,pin*race)*step(.002,length(carbon-stripe));
  return mix(carbon*(.99+.52*weave),stripe,print);
}
`
