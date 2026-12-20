// Avatar presets and game coefficients. No biometric inputs or oxygen estimates.
export const lungSizes = [5.4, 6.2, 7.0]
export const standardLungs = lungSizes[1]
const initialControl = 0.92
export const referenceBreath = standardLungs * initialControl
export const lungSize = value => lungSizes.includes(value) ? value : standardLungs

export function breathProfile(litres, progress) {
  const capacity = lungSize(litres)
  // Practice improves the simulated final breath, never anatomical size.
  const control = initialControl + (1 - initialControl) * progress
  const start = capacity * control
  return {
    capacity, control, start,
    // Gas is only part of the energy budget. A fuller breath also adds
    // displacement. Neither re-expansion nor an EQ restores reserve.
    budget: 1 + 0.25 * (start / referenceBreath - 1),
    eqLimit: 4.2 + (start - 6) * 0.14,
    eqCost: 0.05 * (6 / start),
  }
}

// A separate sensation, driven by simulated time and work, including wall
// recovery in races. Deliberately no measured gas concentration or threshold
// for a blackout. This signal affects the pulse, never spends reserve twice.
export function updateUrge(d, dt, effort, recovering) {
  if (!d.fitness) return
  if (recovering) {
    d.urge *= Math.exp(-dt / 4.8)
    return
  }
  const stress = d.sta ? 0.85 * Math.abs(d.focus - 0.5) : 0.4 * d.tension + .85 * d.deepStrain
  const work = 1 + stress + 0.62 * effort * d.e.cost
  const interval = d.fitness.capacity * (d.sta ? 6.6 : d.sprint ? 0.82 : 2.35)
  d.urge = Math.min(1, d.urge + dt * work / interval)
  d.peakUrge = Math.max(d.peakUrge, d.urge)
}

export const urgeLabel = urge => urge < 0.38 ? 'Low' : urge < 0.72 ? 'Rising' : 'Strong'
export const litres = value => value.toFixed(2) + ' L'
