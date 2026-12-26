// Runs the game's own GLSL on the CPU, so a check without a GPU can still
// measure the colour that ends up in a pixel. Covers the subset the water
// uses. Anything else throws instead of guessing.
import { Color, DataTexture, Matrix3, Matrix4, Vector2, Vector3, Vector4 } from 'three'

type Value = number | number[] | boolean
type Given = Value | number[][] | ((...args: any[]) => number[])
type Sampler = (uv: number[], lod?: number) => number[]

// Bilinear lookup with box-filtered mip levels, repeated or held at the edge.
const levels = new WeakMap<DataTexture, { data: Float32Array, w: number, h: number }[]>()
function sampler(map: DataTexture): Sampler {
  let mips = levels.get(map)
  if (!mips) {
    const { data, width, height } = map.image as { data: Uint8Array, width: number, height: number }
    mips = [{ data: Float32Array.from(data, v => v / 255), w: width, h: height }]
    while (mips.at(-1).w > 1 && mips.at(-1).h > 1) {
      const last = mips.at(-1), w = last.w >> 1, h = last.h >> 1, next = new Float32Array(4 * w * h)
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++) for (let k = 0; k < 4; k++)
        next[4 * (y * w + x) + c] += last.data[4 * ((2 * y + (k >> 1)) * last.w + 2 * x + (k & 1)) + c] / 4
      mips.push({ data: next, w, h })
    }
    levels.set(map, mips)
  }
  const repeat = map.wrapS === 1000
  const at = ({ data, w, h }: { data: Float32Array, w: number, h: number }, [u, v]: number[]) => {
    const x = u * w - .5, y = v * h - .5, i = Math.floor(x), j = Math.floor(y), out = [0, 0, 0, 0]
    const wrap = (n: number, size: number) => repeat ? ((n % size) + size) % size : Math.max(0, Math.min(size - 1, n))
    for (let k = 0; k < 4; k++) {
      const share = (k & 1 ? x - i : 1 - x + i) * (k >> 1 ? y - j : 1 - y + j)
      const from = 4 * (wrap(j + (k >> 1), h) * w + wrap(i + (k & 1), w))
      for (let c = 0; c < 4; c++) out[c] += share * data[from + c]
    }
    return out
  }
  return (uv, lod = 0) => {
    lod = Math.max(0, Math.min(mips.length - 1, lod))
    const low = Math.floor(lod), rest = lod - low, a = at(mips[low], uv)
    if (!rest) return a
    const b = at(mips[low + 1], uv)
    return a.map((v, i) => v + rest * (b[i] - v))
  }
}

const each = (f: (...v: number[]) => number) => (...args: Value[]): Value => {
  const wide = args.find(Array.isArray) as number[] | undefined
  return wide ? wide.map((_, i) => f(...args.map(a => Array.isArray(a) ? a[i] : a as number))) : f(...args as number[])
}
const sum = (v: Value) => (v as number[]).reduce((a, b) => a + b, 0)
const mul = each((a, b) => a * b), dot = (a: Value, b: Value) => Array.isArray(a) ? sum(mul(a, b)) : (a as number) * (b as number)
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const length = (v: Value) => Math.sqrt(dot(v, v))
// Matrices are arrays of columns.
const times = (a: any, b: any): any => {
  if (Array.isArray(a?.[0])) return Array.isArray(b[0]) ? b.map((col: number[]) => times(a, col))
    : a[0].map((_: number, row: number) => a.reduce((t: number, col: number[], i: number) => t + col[row] * b[i], 0))
  return Array.isArray(b?.[0]) ? b.map((col: number[]) => dot(a, col)) : mul(a, b)
}
const build = (size: number) => (...parts: Value[]) => {
  const flat = parts.flat() as number[]
  if (flat.length === 1) return Array(size).fill(flat[0])
  if (flat.length < size) throw Error('Too few parts for a vec' + size)
  return flat.slice(0, size)
}
const matrix = (size: number) => (...parts: any[]) => {
  if (Array.isArray(parts[0]?.[0])) return parts[0].slice(0, size).map((col: number[]) => col.slice(0, size))
  const flat = parts.flat()
  return Array.from({ length: size }, (_, i) => flat.slice(i * size, i * size + size))
}
const places = 'xyzwrgbastpq'
const slot = (c: string) => places.indexOf(c) % 4
const library: Record<string, any> = {
  vec2: build(2), vec3: build(3), vec4: build(4), mat2: matrix(2), mat3: matrix(3), mat4: matrix(4),
  ivec4: (...parts: Value[]) => build(4)(...parts).map(Math.trunc), equal: each((a, b) => +(a === b)), inversesqrt: each(v => 1 / Math.sqrt(v)),
  float: (v: Value) => Array.isArray(v) ? v[0] : +v, int: (v: Value) => Math.trunc(Array.isArray(v) ? v[0] : +v),
  degrees: each(v => 180 * v / Math.PI), sin: each(Math.sin), cos: each(Math.cos), tan: each(Math.tan), asin: each(Math.asin), acos: each(Math.acos),
  atan: each((a, b) => b === undefined ? Math.atan(a) : Math.atan2(a, b)),
  exp: each(Math.exp), log: each(Math.log), log2: each(Math.log2), sqrt: each(Math.sqrt), abs: each(Math.abs),
  sign: each(Math.sign), floor: each(Math.floor), fract: each(v => v - Math.floor(v)), mod: each((a, b) => a - b * Math.floor(a / b)),
  pow: each((a, b) => Math.pow(a, b)), min: each((a, b) => Math.min(a, b)), max: each((a, b) => Math.max(a, b)),
  clamp: each(clamp), mix: each((a, b, t) => a + t * (b - a)), step: each((edge, v) => v < edge ? 0 : 1),
  smoothstep: each((a, b, v) => { const u = clamp((v - a) / (b - a), 0, 1); return u * u * (3 - 2 * u) }),
  dot, length, distance: (a: Value, b: Value) => length(library.$sub(a, b)),
  normalize: (v: Value) => { const l = length(v); return (v as number[]).map(x => x / l) },
  cross: ([a, b, c]: number[], [x, y, z]: number[]) => [b * z - c * y, c * x - a * z, a * y - b * x],
  reflect: (v: number[], n: number[]) => { const d = 2 * dot(v, n); return v.map((x, i) => x - d * n[i]) },
  texture2D: (map: Sampler, uv: number[], bias = 0) => map(uv, bias), textureLod: (map: Sampler, uv: number[], lod: number) => map(uv, lod),
  // One pixel cannot see its neighbours. Take it for a close one.
  dFdx: (v: Value) => mul(v, 0), dFdy: (v: Value) => mul(v, 0), fwidth: (v: Value) => mul(v, 0),
  $add: each((a, b) => a + b), $sub: each((a, b) => a - b), $div: each((a, b) => a / b), $mul: times, $neg: each(a => -a),
  $get: (v: number[], name: string) => name.length === 1 ? v[slot(name)] : [...name].map(c => v[slot(c)]),
  $set: (v: number[], name: string, to: Value) => { const next = v.slice(); [...name].forEach((c, i) => { next[slot(c)] = Array.isArray(to) ? to[i] : to as number }); return next },
}

function condition(text: string, defines: Record<string, unknown>) {
  const code = text.replace(/defined\s*\(\s*(\w+)\s*\)|defined\s+(\w+)/g, (_, a, b) => String((a ?? b) in defines))
  if (!/^[\s\d.()!&|<>=+-]*(true|false|[\s\d.()!&|<>=+-])*$/.test(code)) throw Error('Unknown condition ' + text)
  return !!new Function('return ' + code)()
}
function preprocess(source: string, defines: Record<string, string | number>) {
  const out: string[] = [], open: { live: boolean, taken: boolean, above: boolean }[] = []
  for (const line of source.replace(/\/\*[^]*?\*\//g, '').replace(/\/\/.*$/gm, '').split('\n')) {
    const [, word, rest = ''] = line.match(/^\s*#(\w+)\s*(.*)$/) ?? [], here = open.at(-1), live = !here || here.live
    if (!word) { if (live) out.push(line); continue }
    const test = () => word === 'ifdef' ? rest.trim() in defines : word === 'ifndef' ? !(rest.trim() in defines) : condition(rest, defines)
    if (/^if/.test(word)) { const yes = live && test(); open.push({ live: yes, taken: yes, above: live }) }
    else if (word === 'elif') { here.live = here.above && !here.taken && test(); here.taken ||= here.live }
    else if (word === 'else') { here.live = here.above && !here.taken; here.taken = true }
    else if (word === 'endif') open.pop()
    else if (live && word === 'define') { const [, name, body] = rest.match(/^(\w+)\s*(.*)$/); defines[name] = body }
  }
  return out.join('\n').replace(/\b[A-Z][A-Z_\d]+\b/g, name => name in defines ? String(defines[name]) : name)
}

const types = /^(void|float|int|bool|i?vec[234]|mat[234]|sampler2D)$/
const powers: Record<string, number> = { '||': 1, '&&': 2, '==': 3, '!=': 3, '<': 4, '>': 4, '<=': 4, '>=': 4, '+': 5, '-': 5, '*': 6, '/': 6 }
const names: Record<string, string> = { '+': '$add', '-': '$sub', '*': '$mul', '/': '$div' }
type Program = (uniforms: Record<string, { value: any }>, given?: Record<string, Given>, own?: Record<string, (...args: any[]) => any>) => Record<string, (...args: any[]) => any>

// Compile once and bind to any set of uniforms. Functions are picked by the
// width of their arguments, as GLSL does.
export function shader(source: string, defines: Record<string, string | number> = {}): Program {
  const tokens = preprocess(source, { ...defines }).match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|\w+|[-+*/]=|[<>=!]=|&&|\|\||\+\+|--|\S/g) ?? []
  let i = 0
  const uniforms: string[] = [], given: string[] = [], functions = new Set<string>()
  // Where a function hands results back through its parameters.
  const outs = new Map<string, number[]>()
  const take = (want?: string) => { const now = tokens[i++]; if (want && now !== want) throw Error(`Expected ${want}, found ${now} after ${tokens.slice(Math.max(0, i - 9), i - 1).join(' ')}`); return now }
  const is = (text: string) => tokens[i] === text && !!++i
  const type = () => { while (/^(const|highp|mediump|lowp|in)$/.test(tokens[i])) i++; const word = take(); if (!types.test(word)) throw Error('Unknown type ' + word); return word }
  const list = (end: string) => { const out: string[] = []; if (is(end)) return out; do out.push(expression()); while (is(',')); take(end); return out }
  function primary(): string {
    let out: string
    const word = take()
    if (word === '(') { out = '(' + expression() + ')'; take(')') }
    else if (word === '-') return `$.$neg(${unary()})`
    else if (word === '+') return unary()
    else if (word === '!') return '!' + unary()
    else if (/^[\d.]/.test(word)) out = String(Number(word))
    else if (word === 'true' || word === 'false') out = word
    else if (/^\w+$/.test(word) && outs.has(word) && is('(')) {
      const args = list(')')
      out = `($r=_${word}(${args.join(',')}),${outs.get(word).map((at, k) => `${args[at]}=$out[${k}]`).join(',')},$r)`
    }
    else if (/^\w+$/.test(word)) out = is('(') ? (word in library ? '$.' + word : '_' + word) + '(' + list(')').join(',') + ')' : '_' + word
    else throw Error('Unexpected ' + word + ' after ' + tokens.slice(Math.max(0, i - 9), i - 1).join(' '))
    for (;;) {
      if (is('.')) out = `$.$get(${out},'${take()}')`
      else if (is('[')) { out = out + '[' + expression() + ']'; take(']') }
      else return out
    }
  }
  const unary = primary
  function binary(floor: number): string {
    let left = unary()
    while (powers[tokens[i]] > floor) {
      const sign = take(), right = binary(powers[sign])
      left = names[sign] ? `$.${names[sign]}(${left},${right})` : `(${left}${sign === '==' ? '===' : sign === '!=' ? '!==' : sign}${right})`
    }
    return left
  }
  function expression(): string {
    const test = binary(0)
    if (!is('?')) return test
    const yes = expression()
    take(':')
    return `(${test}?${yes}:${expression()})`
  }
  // An assignment to a swizzle replaces the vector, so no two names share one.
  function assignment() {
    const start = i, word = take()
    if (/^\w+$/.test(word)) {
      const part = is('.') ? take() : '', sign = take()
      if (/^([-+*/]?=|\+\+|--)$/.test(sign) && (sign !== '=' || tokens[i] !== '=')) {
        const name = '_' + word, now = part ? `$.$get(${name},'${part}')` : name
        const value = sign === '++' ? now + '+1' : sign === '--' ? now + '-1' : sign === '=' ? expression() : `$.${names[sign[0]]}(${now},${expression()})`
        return part ? `${name}=$.$set(${name},'${part}',${value})` : `${name}=${value}`
      }
    }
    i = start
    return expression()
  }
  const declaration = () => {
    type()
    const out: string[] = []
    do { const name = '_' + take(); out.push(name + (is('=') ? '=' + expression() : '')) } while (is(','))
    return 'let ' + out.join(',')
  }
  const declares = () => /^(const|highp|mediump|lowp)$/.test(tokens[i]) || (types.test(tokens[i]) && tokens[i + 1] !== '(')
  const simple = () => declares() ? declaration() : assignment()
  function statement(): string {
    if (is('{')) { let out = '{'; while (!is('}')) out += statement(); return out + '}' }
    if (is(';')) return ';'
    if (is('if')) { take('('); const test = expression(); take(')'); const yes = statement(); return `if(${test})${yes}` + (is('else') ? ' else ' + statement() : '') }
    if (is('for')) { take('('); const from = simple(); take(';'); const test = expression(); take(';'); const step = assignment(); take(')'); return `for(${from};${test};${step})` + statement() }
    if (is('return')) { const out = tokens[i] === ';' ? '' : expression(); take(';'); return `return ${out};` }
    if (is('continue') || is('break')) { const out = tokens[i - 1] + ';'; take(';'); return out }
    if (is('discard')) { take(';'); return 'throw Error("discard");' }
    const out = simple() + ';'
    take(';')
    return out
  }
  let globals = '', bodies = ''
  const overloads = new Map<string, string[]>()
  while (i < tokens.length) {
    if (is('precision')) { while (!is(';')) i++; continue }
    const kind = /^(uniform|varying|attribute)$/.test(tokens[i]) ? take() : ''
    const start = i
    type()
    const name = take()
    if (kind) {
      i--
      do { (kind === 'uniform' ? uniforms : given).push(take()); if (is('[')) { take(); take(']') } } while (is(','))
      take(';')
      continue
    }
    if (!is('(')) { i = start; globals += declaration() + ';\n'; take(';'); continue }
    const params: string[] = [], widths: string[] = []
    if (!is(')')) do {
      if (/^(out|inout)$/.test(tokens[i])) {
        i++
        outs.set(name, [...outs.get(name) ?? [], params.length])
      }
      const word = type()
      if (word === 'void') continue
      widths.push(/^(vec|mat)/.test(word) ? word.at(-1) : '1')
      params.push('_' + take())
    } while (is(','))
    if (tokens[i] === ')') i++
    if (is(';')) continue
    const own = `_${name}$${widths.join('')}`
    functions.add(name)
    overloads.set(name, [...overloads.get(name) ?? [], own])
    const body = statement(), back = outs.get(name)
    bodies += `function ${own}(${params.join(',')})${back ? `{try${body}finally{$out=[${back.map(at => params[at])}]}}` : body}\n`
  }
  for (const [name, all] of overloads) bodies += `function _${name}(...a){${all.length < 2 ? '' :
    `const w=a.map(v=>Array.isArray(v)?v.length:1).join('');${all.slice(1).map(own => `if(w==='${own.split('$')[1]}')return ${own}(...a);`).join('')}`}return ${all[0]}(...a)}\n`
  const unique = (all: string[]) => [...new Set(all)].map(name => `let _${name}=$in(${JSON.stringify(name)});\n`).join('')
  const make = new Function('$', '$in', unique([...uniforms, ...given, 'cameraPosition', 'viewMatrix', 'gl_FragCoord',
    'position', 'normal', 'uv', 'modelMatrix', 'modelViewMatrix', 'normalMatrix', 'projectionMatrix']) + 'let $r,$out=[],_gl_FragColor=[0,0,0,1],_gl_Position=[0,0,0,1];\n' + globals + bodies +
    `return {pixel(){_main();return _gl_FragColor},vertex(){_main();return {gl_Position:_gl_Position,${[...new Set(given)].map(name => `${name}:_${name}`).join(',')}}},${[...functions].map(name => `${name}:_${name}`).join(',')}}`)
  const plain = (value: any): any => {
    if (Array.isArray(value)) return value.map(plain)
    if (value instanceof DataTexture) return sampler(value)
    if (value instanceof Color) return [value.r, value.g, value.b]
    if (value instanceof Vector2 || value instanceof Vector3 || value instanceof Vector4) return value.toArray()
    if (value instanceof Matrix3 || value instanceof Matrix4) return library[value instanceof Matrix3 ? 'mat3' : 'mat4'](...value.elements)
    if (typeof value === 'function' || typeof value === 'number') return value
    // A uniform without a value reads as zero on the GPU. A texture does not.
    return 0
  }
  // A check that knows how large its pixel is brings derivatives of its own.
  return (values, extra = {}, own = {}) => make({ ...library, ...own }, (name: string) => name in extra ? extra[name] : plain(values[name]?.value))
}
