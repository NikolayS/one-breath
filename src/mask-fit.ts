// Where the worn mask touches the head, in metres in the bind space of the
// hood. The rubber is built on these lines, and the skin and the neoprene
// under it use the same ones for their contact shadows.
const { PI, max, min, sin } = Math
const ramp = (x: number, a: number, b: number) => {
  const t = min(1, max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Seen from the front, the seal is a closed curve around the brow, the
// temples, the cheeks and the upper lip. Its radius is a cosine series of
// the angle from straight up, fitted to the stations of the skirt.
// The first series is the flat mask, the second the curved one, which sits
// higher on the brow and lower on the cheeks.
export const seal = { at: .731, series: [
  [.056417, .002922, -.012519, -.005122, .001474, -.000784, -.000516, .000884, 0, 0],
  [.064037, .005784, -.007803, .002554, -.001803, .001158, -.000310, -.001221, .000841, -.000332],
] }
const f = (n: number) => n.toFixed(6)
const { series: [flat, curved] } = seal
// Half the height of the lens tells the shaders which of them is worn.
const model = (k: number) => curved[k] === flat[k] ? f(flat[k]) : `mix(${f(flat[k])},${f(curved[k])},tall)`
export const sealCode = `
// Metres outside the seal of the mask. Negative on the covered face.
float maskSeal(vec2 p){
  vec2 d=p-vec2(0.,${f(seal.at)});
  float tall=step(.0275,frame.w), l=length(d)+1e-6, c=2.*d.y/l, a=${model(flat.length - 1)}, b=0., s;
  ${flat.map((_, k) => k).slice(1, -1).reverse().map(k => `s=${model(k)}+c*a-b;b=a;a=s;`).join('')}
  return l-(${model(0)}+.5*c*a-b);
}`
export function maskSeal(x: number, y: number, model = 0) {
  const series = seal.series[model]
  const l = Math.hypot(x, y - seal.at) + 1e-9, c = (y - seal.at) / l
  let a = 0, b = 0
  for (let k = series.length - 1; k; k--) [a, b] = [series[k] + 2 * c * a - b, a]
  return l - (series[0] + c * a - b)
}

// The strap leaves the buckle as one band and splits behind the ear. Angles
// run round the hood from straight ahead, in degrees.
export const hoodAxis = .054
export const split = [78, 158] as const
export const strapStyle = (compact: boolean) => compact
  ? { low: .7296, gap: .0068, open: .022, half: .0032, thick: .0011 }
  : { low: .7290, gap: .0099, open: .021, half: .0050, thick: .00125 }
export function bandHeight(angle: number, upper: boolean, compact: boolean) {
  const { low, gap, open } = strapStyle(compact)
  return low + .0036 * sin(PI * ramp(angle, 40, 180)) + (upper ? gap + open * ramp(angle, ...split) : 0)
}
// Metres from the centre line of the nearer band, for the shadow under it.
const pick = (key: 'low' | 'gap' | 'open') => `(compact?${f(strapStyle(true)[key])}:${f(strapStyle(false)[key])})`
export const bandCode = `
float strapGap(vec3 p,bool compact){
  float turn=degrees(atan(abs(p.x),p.z-${f(hoodAxis)})), apart=smoothstep(${split.map(n => n.toFixed(1)).join()},turn);
  float low=${pick('low')}+.0036*sin(3.14159*smoothstep(40.,180.,turn));
  float high=low+${pick('gap')}+${pick('open')}*apart;
  return min(abs(p.y-low),abs(p.y-high));
}`

// Hood radius in mm at the height of the lower and of the upper band, every
// ten degrees from the ear to the nape. The two agree within a millimetre.
const girth = [
  [88.7, 86.6, 85.4, 85.4, 86.4, 88.4, 91.4, 95.2, 99.7, 104.3, 107.8, 108.9],
  [88.6, 86.5, 85.2, 85.0, 85.8, 87.5, 90.5, 94.4, 98.8, 103.3, 106.6, 107.8],
]
// Centre line of one band, from the left buckle round the nape to the right.
export function bandPath(upper: boolean, compact: boolean): [number, number, number][] {
  const { gap, thick } = strapStyle(compact)
  const anchor = [compact ? .0660 : .0744, (compact ? .7350 : .7360) + (upper ? .5 : -.5) * gap, .1534]
  const lift = thick + .0003
  const on = (angle: number) => {
    const at = (angle - 70) / 10, i = min(10, Math.floor(at)), row = girth[upper ? 1 : 0]
    const r = .001 * (row[i] + (row[i + 1] - row[i]) * (at - i)) + lift, a = angle * PI / 180
    return [r * sin(a), bandHeight(angle, upper, compact), hoodAxis + r * Math.cos(a)]
  }
  // Under tension it runs straight from the buckle to the side of the head.
  const touch = on(74), half: number[][] = [anchor]
  for (const t of [.12, .32, .55, .78]) {
    const angle = 40 + 34 * t, level = bandHeight(angle, upper, compact), ease = (1 - t) ** 3
    half.push([anchor[0] + (touch[0] - anchor[0]) * t, level + (anchor[1] - level) * ease, anchor[2] + (touch[2] - anchor[2]) * t])
  }
  for (const angle of [74, 82, 90, 100, 110, 120, 130, 140, 150, 160, 170]) half.push(on(angle))
  const nape = on(180)
  return [...half.map(([x, y, z]) => [-x, y, z]), [0, nape[1], nape[2]], ...half.reverse()] as [number, number, number][]
}
