import { fitKeys, pitchLabel, weights, thickness } from './balance.js'

export function forceLabel(newtons) {
  const lift = Math.round(newtons * 10) / 10
  return (lift > 0 ? '+' : lift < 0 ? '−' : '') + Math.abs(lift).toFixed(1)
}

export function fitFields(event, site, draft, select) {
  return fitKeys(event, site).map((key, index) => {
    const title = ['Suit thickness', 'Belt weight', 'Neck weight'][index]
    const choices = (index ? weights : thickness).map(value =>
      [value, value + (index ? ' kg' : ' mm')])
    return '<label>' + title + select(key, choices, draft[key], title) + '</label>'
  }).join('')
}

// A halocline can produce several zero crossings. Trace the selected
// portion of this particular dive, including any return to positive lift.
export function liftProfile(d) {
  const roots = [], forces = []
  const steps = Math.max(80, Math.ceil(d.target * 5))
  for (let i = 0; i <= steps; i++) {
    const x = i * d.target / steps
    const f = d.buoyancyAt(x)
    const prev = forces.at(-1)
    if (Math.abs(f) < 1e-7) roots.push(x)
    else if (Math.abs(prev) >= 1e-7 && prev * f < 0)
      roots.push(x - (d.target / steps) * f / (f - prev))
    forces.push(f)
  }
  return { roots, forces }
}

function liftCurve(d) {
  const { roots, forces } = liftProfile(d)
  const dx = 300 / (forces.length - 1)
  const scale = 34 / Math.max(12, ...forces.map(Math.abs))
  const path = forces.map((force, i) =>
    (i ? 'L' : 'M') + (i * dx).toFixed(1) + ' ' + (39 - force * scale).toFixed(1)).join('')
  const neutral = roots.length
    ? 'Neutral at ' + roots.map(x => x.toFixed(1) + ' m').join(' · ')
    : (forces[0] > 0 ? 'Upward' : 'Downward') + ' lift throughout'
  const heaviest = Math.min(...forces)
  const difficult = !['NLT', 'SKA'].includes(d.code) && heaviest < -d.ascentForce(heaviest)
    ? 'This rig may stall on ascent.'
    : !d.sled && d.buoyancyAt(2) > d.sustainedForce ? 'This rig may stall on descent.' : ''
  return '<div class="spread"><b>Buoyancy</b><span>' + (d.site.fresh ? 'Fresh' : 'Salt') + ' water at surface</span></div>' +
    '<svg viewBox="-6 0 312 78" aria-hidden="true"><defs><linearGradient id="liftTint" x2="0" y2="78" gradientUnits="userSpaceOnUse">' +
    '<stop offset="50%" stop-color="#67efdc"/><stop offset="50%" stop-color="#ffcb81"/></linearGradient></defs>' +
    '<path d="M0 39H300" stroke="#8199a8" stroke-dasharray="3 4"/>' +
    '<path d="' + path + 'V39H0Z" fill="url(#liftTint)" opacity=".13"/>' +
    '<path d="' + path + '" fill="none" stroke="url(#liftTint)" stroke-width="2.5"/>' +
    roots.map(x => '<circle cx="' + x / d.target * 300 + '" cy="39" r="3.5" fill="white"/>').join('') +
    '</svg><div class="spread"><span>0 m · ' + forceLabel(forces[0]) + ' N</span><span>' +
    d.target + ' m · ' + forceLabel(forces.at(-1)) + ' N</span></div>' +
    '<strong>' + neutral + '</strong>' +
    (difficult ? '<b class="fitWarning">' + difficult + '</b>' : '')
}

function laneDiagram(d) {
  const { pitch, offset, penalty } = d.lane
  const { neckKg, beltKg } = d.gear
  const fins = d.e.style !== 'bare'
  return '<div class="spread"><b>Glide trim</b><span>' + (neckKg + beltKg) + ' kg total</span></div>' +
    '<svg viewBox="0 0 300 98" aria-hidden="true">' +
    '<path stroke="#477186" d="M0 49H300" stroke-dasharray="4 4"/>' +
    '<g transform="translate(150 ' + (49 - offset * 31) + ') rotate(' + pitch * 180 / Math.PI + ')" fill="#94d9e8">' +
    '<path d="M-80 1L-65 -3Q-48 -7 -38 -5L-14 -8Q-5 -11 9 -7L27 -8Q49 -13 64 -6L114 -4L127 -1L114 1L58 1Q48 9 18 6L-10 7Q-24 7 -38 2L-69 2Z"/>' +
    '<ellipse cx="75" cy="4" rx="10" ry="7"/>' +
    (fins ? '<path d="M-70 2Q-91 1 -123 7L-123 3L-72 -2Z" fill="#62efda"/>' : '') +
    (beltKg ? '<rect x="-6" y="-9" width="7" height="16" rx="2" fill="#ffbe60"/>' : '') +
    (neckKg ? '<path d="M62 4V-7H49" fill="none" stroke="#ffbe60" stroke-width="5" stroke-linecap="round"/>' : '') +
    '</g></svg><div class="spread"><span>' + forceLabel(d.buoyancy) + ' N lift</span>' +
    '<span>+' + Math.round(penalty * 100) + '% drag</span></div>' +
    '<strong>' + pitchLabel(pitch) + '</strong>'
}

export function balanceReport(d) {
  if (d.sta) return '<p>Static apnea uses the pool suit without a belt or neck weight. Your distance setup stays saved.</p>'
  return '<div class="balanceGraph">' + (d.pool ? laneDiagram(d) : liftCurve(d)) + '</div>'
}
