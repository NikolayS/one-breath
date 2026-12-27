import { trainingGoal, targetNote, beyondRange } from './training-view.ts'
import { fitKeys, kitLabel, stock, tuning } from './balance.ts'
import { fitFields, balanceReport } from './balance-panel.ts'
import { Dive, events, fittedEvent, range, clamp, pretty } from './engine.ts'
import { gear, loadout } from './equipment.ts'
import { lensStyle } from './eyewear.ts'
import { strokeControl } from './glide.ts'

const finSlot = event => ({ bi: 0, mono: 1 }[event.style] ?? -1)
const finName = item => item.brand + ' · ' + item.name
const faceName = item => item.brand === 'One Breath' ? item.name :
  item.id === '6-1' ? 'Equalization Academy clip' :
  item.id === '2-6' ? 'Octopus Fluid Goggles 2.0' : item.brand + ' ' + item.name
const fittings = { wrist: 'Wrist', ankle: 'Ankle', waist: 'Waist harness' }
export function rigLabel(event, previous, icon) {
  if (!event.lanyard) return ''
  const prior = previous?.lanyard
  const change = prior && prior !== event.lanyard
  return '<div class="rigLabel">' + icon('link', 17) + 'Lanyard' +
    (change ? '<span>' + fittings[prior] + ' →</span>' : '') +
    '<b>' + fittings[event.lanyard] + '</b></div>'
}
const tags = ['Bifins', 'Monofin', 'No fins']
export function returnFins(mono = 0) {
  return '<fieldset class="ruleChoice" id="returnFins"><legend>Fins for the ascent</legend>' +
    ['Alternating kicks', 'Dolphin kick'].map((kick, slot) =>
      '<label><input type="radio" name="returnFin" value="' + slot + '"' +
      (slot === mono ? ' checked' : '') + '><span>' + tags[slot] + '</span><small>' + kick + '</small></label>'
    ).join('') + '</fieldset>'
}
const depthStyles = [['CWTB', 'Bifins'], ['CWT', 'Monofin'], ['CNF', 'No fins'], ['FIM', 'Line pull']]
export function depthChoices(selected, direct = false) {
  const group = direct ? 'quickDepth' : 'finChoice depthChoice'
  return '<div class="' + group + '" role="group" aria-label="Depth disciplines">' +
    depthStyles.map(([code, label]) => {
      const action = direct ? 'data-do="buoyDiscipline.' + code + '" ' : ''
      return '<button ' + action + 'data-style="' + code + '" aria-pressed="' + (code === selected) +
        '" aria-label="' + code + ' · ' + events[code].name + '"><b>' + code + '</b><small>' + label + '</small></button>'
    }).join('') + '</div>'
}
const quickDepth = new Map(depthStyles.map(([code]) => [code, depthChoices(code, true)]))
const exhibition = depthChoices(null, true)
export function buoyControls(code, button) {
  return '<div class="buoyOptions">' + (quickDepth.get(code) ?? exhibition) + button + '</div>'
}
// At a full reserve. The same goal as on the scorecard and in Dive setup.
export function goalLine(d: Pick<Dive, 'code' | 'target' | 'fitness'>, goal: number) {
  const { best } = d.fitness, yours = 'Your ' + d.code + ' best is ' + pretty(d.code, best)
  return d.target === best ? goal > best ? yours + '. Your next goal is ' + pretty(d.code, goal) + '.' :
      'Matching your ' + d.code + ' personal best.' :
    d.target === goal ? 'Your next ' + d.code + ' goal. Your best is ' + pretty(d.code, best) + '.' :
      yours + ' · New personal best attempt.'
}
// The same warning at the buoy or wall, with the goal one tap away.
export function riskLine(d: Dive, profile, button: (action: string, label: string, cls?: string) => string) {
  const risk = d.fitness && beyondRange(profile, d.code, d.target)
  if (!risk) return ''
  return '<div class="riskLine"><span><b>' + risk.title + '</b><small>' + risk.note + '</small></span>' +
    button('goalDepth', 'Use ' + pretty(d.code, trainingGoal(profile, d.code, d.site)), 'riskGoal') + '</div>'
}
const barefoot = {
  CNF: 'Breaststroke and glide',
  FIM: 'Hand over hand on the line',
  NLT: 'Sled down, lift bag up',
  SKA: 'Stone descent and team haul',
  DNF: 'Underwater breaststroke',
  STA: 'Stationary at the surface',
}
const units = code => code === 'STA' ? 'Time' : events[code].pool ? 'Distance' : 'Depth'

// The editor is a draft. The running dive, the profile and the gear on the
// float all stay intact until the new scene can take over.
export class SurfacePlan {
  declare current: Dive
  declare state: ReturnType<typeof import('./equipment.ts').fresh>
  declare code: string
  declare target: number
  declare equipped: string[]
  declare initialTune: ReturnType<typeof tuning>
  declare tune: ReturnType<typeof tuning>
  declare available: typeof gear
  declare faceGear: typeof gear
  declare disciplines: string[]
  declare targets: Map<string, number | undefined>

  constructor(dive, state) {
    this.current = dive
    this.state = state
    this.code = dive.code
    this.target = dive.target
    this.equipped = [...state.equipped]
    this.initialTune = tuning(state.tune)
    this.tune = { ...this.initialTune }
    this.available = gear.filter(g => g.s < 2 && state.owned.includes(g.id))
    this.faceGear = gear.filter(g => (g.s === 2 || g.s === 6) && state.owned.includes(g.id))
    this.disciplines = Object.keys(events).filter(k => !!events[k].pool === dive.pool)
    this.targets = new Map([[this.current.fitness ? this.code : units(this.code), events[this.code].speedEvent ? undefined : this.target]])
  }
  get limits() {
    return range(this.code, this.current.site.limit)
  }
  get slot() {
    return finSlot(fittedEvent(events[this.code], this.tune))
  }
  get fins() {
    return this.available.find(g => g.s === this.slot && g.id === this.equipped[this.slot])
  }
  get retuned() {
    return Object.keys(stock).some(key => (key !== 'vwtMono' || this.code === 'VWT') &&
      this.tune[key] !== this.initialTune[key])
  }
  get perks() {
    return loadout({ ...this.state, equipped: this.equipped, tune: this.tune },
      events[this.code], this.current.site).perks
  }
  preview() {
    return new Dive({ ...this.current.opts, code: this.code, target: this.target, perks: this.perks })
  }
  get changed() {
    const d = this.current
    return this.retuned || d.code !== this.code || d.target !== this.target ||
      [2, 6].some(s => this.equipped[s] !== this.state.equipped[s]) ||
      (this.slot >= 0 && this.equipped[this.slot] !== this.state.equipped[this.slot])
  }
  get leaveTour() {
    return this.current.opts.mode === 'World tour' &&
      (this.code !== this.current.code || this.target !== this.current.target)
  }
  aim(value, remember = true) {
    const [lo, hi, step] = this.limits
    if (!Number.isFinite(value)) return
    this.target = clamp(lo + Math.round((value - lo) / step) * step, lo, hi)
    if (remember && lo !== hi) this.targets.set(this.current.fitness ? this.code : units(this.code), this.target)
  }
  discipline(code) {
    if (!this.disciplines.includes(code) || this.code === code) return
    this.code = code
    const goal = this.current.fitness ? trainingGoal(this.state.training, code, this.current.site) : this.limits[3]
    this.aim(this.targets.get(this.current.fitness ? code : units(code)) ?? goal, false)
  }
  wear(slot) {
    if (this.code === 'VWT') {
      if (slot === 0 || slot === 1) this.tune.vwtMono = slot
      return
    }
    // These shortcuts change dynamic disciplines. A race uses a
    // monofin too, but inspecting that blade must preserve the event.
    if (!this.hasFinShortcuts) return
    if (![-1, 0, 1].includes(slot)) return
    this.discipline((this.current.pool ? ['DYNB', 'DYN', 'DNF'] : ['CWTB', 'CWT', 'CNF'])[slot < 0 ? 2 : slot])
  }
  get hasFinShortcuts() {
    const event = events[this.code]
    return !event.pool || (!event.speedEvent && event.style !== 'static')
  }
  equip(id) {
    if (this.available.some(g => g.s === this.slot && g.id === id)) this.equipped[this.slot] = id
  }
  face(id) {
    const item = this.faceGear.find(g => g.id === id)
    if (item) this.equipped[item.s] = id
  }
  get stowed() {
    const d = this.current
    const oldSlot = finSlot(d.e)
    const old = this.state.equipped[oldSlot]
    if (oldSlot >= 0 && this.fins?.id !== old) {
      const { fin, finModel, finVariant, bifinVariant, livery } = d.gear
      return { id: old, mono: oldSlot === 1, fin, finModel, finVariant, bifinVariant, livery }
    }
    return d.gear.stowed?.id === this.fins?.id ? undefined : d.gear.stowed
  }
  build() {
    const d = this.current
    if (d.phase !== 'ready' || d.drift || !this.changed) return null
    const equipped = [...this.state.equipped]
    if (this.slot >= 0) equipped[this.slot] = this.fins.id
    for (const s of [2, 6]) equipped[s] = this.equipped[s]
    const changes: { code: string, target: number, equipped: string[], tune?: ReturnType<typeof tuning>, tour?: number, mode?: string } = { code: this.code, target: this.target, equipped }
    if (this.leaveTour) Object.assign(changes, { tour: -1, mode: 'Training' })
    if (this.retuned) changes.tune = { ...this.tune,
      vwtMono: this.code === 'VWT' ? this.tune.vwtMono : this.initialTune.vwtMono }
    const perks = this.perks
    const stowed = this.stowed
    if (stowed) perks.stowed = stowed
    const next = new Dive({ ...d.opts, ...changes, perks })
    for (const key of ['rest', 'reclining', 'snorkel', 'snorkeling', 'surfaceWork', 'breathOffset', 'bpm', 'heartBeat', 'heartPhase'])
      next[key] = d[key]
    // The same mask keeps its fog.
    if (equipped[2] === this.state.equipped[2]) next.lens = d.lens
    next.strokes = strokeControl(next)
    return { next, changes }
  }
}

export function planEditor(plan, ui, commit) {
  const { show, sheet, select, icon, esc } = ui
  const d = plan.current
  const mount = d.pool ? 'wall' : 'buoy'
  show('surfacePlan', 'Next dive',
    '<div class="atBuoy" id="planBasics">' +
    '<label>Discipline' + select('planDiscipline', plan.disciplines.map(code =>
      [code, code + ' · ' + events[code].name.split(' · ')[0]]), plan.code, 'Discipline') + '</label>' +
    '<div class="planTarget"><div class="spread"><strong id="planUnits"></strong>' +
    '<div class="row"><button id="lessDepth" aria-label="Decrease target">−</button>' +
    '<output for="lineLength" id="planAim"></output><button id="moreDepth" aria-label="Increase target">+</button></div></div>' +
    '<input type="range" id="lineLength" aria-labelledby="planUnits">' +
    '<div class="spread sub" id="planEnds"></div><div id="planGoal" aria-live="polite"></div></div>' +
    (d.pool ? '<div id="laneStyles" role="group" aria-label="Dynamic disciplines" class="finChoice">' +
    tags.map((name, i) => '<button data-slot="' + (i === 2 ? -1 : i) + '">' + name + '</button>').join('') +
    '</div>' : depthChoices(plan.code) + returnFins(plan.tune.vwtMono)) +
    '<div id="planKit"></div><div id="planFace"></div><div class="planDetails" aria-live="polite">' +
    '<div id="planRig"></div><div id="planNote"></div></div>' +
    '<button id="editBalance" aria-controls="planBalance">' + icon('sliders',18) +
    '<span>Suit & weights<small id="planFit"></small></span>' + icon('down',17) + '</button></div>' +
    '<div id="planBalance" hidden><div class="spread"><button id="backToPlan">' +
    icon('down',17) + 'Dive plan</button><button id="resetFit">Reset</button></div>' +
    '<div id="balanceFields" class="fitFields"></div><div id="balancePreview" aria-live="polite"></div>' +
    '<small id="balanceNote"></small></div>' +
    '<button id="setPlan" class="primary full"></button>')
  sheet.classList.add('surfacePlan')
  const q = id => sheet.querySelector('#' + id)
  const slider = q('lineLength')
  const submit = q('setPlan')
  function update() {
    const [lo, hi] = plan.limits
    slider.value = plan.target
    const goal = pretty(plan.code, plan.target)
    slider.setAttribute('aria-valuetext', goal)
    q('planAim').textContent = goal
    targetNote(q('planGoal'), plan.state.training, plan.code, plan.target, d.site, value => aim(value))
    q('moreDepth').disabled = plan.target >= hi
    q('lessDepth').disabled = plan.target <= lo
    const stored = plan.stowed
    const parked = plan.available.find(g => g.id === stored?.id)
    const note = parked
      ? parked.name + (d.pool ? ' · At the pool wall' : ' · Clipped to the buoy')
      : events[plan.code].desc
    q('planNote').textContent = plan.leaveTour ? 'This changes a World tour stage. The new dive will count as training.' : note
    q('planFit').textContent = kitLabel(plan.perks, events[plan.code])
    submit.disabled = !plan.changed
    submit.textContent = d.drift ? 'Return to ' + mount + ' & apply' :
      plan.leaveTour ? 'Switch to training' : 'Apply · ' + plan.code + ' · ' + goal
  }
  function refresh() {
    const [lo, hi, step] = plan.limits
    q('planDiscipline').value = plan.code
    q('planRig').innerHTML = rigLabel(events[plan.code], d.e, icon)
    q('planUnits').textContent = 'Target ' + units(plan.code).toLowerCase()
    Object.assign(slider, { min: lo, max: hi, step })
    slider.hidden = q('planEnds').hidden = lo === hi
    q('planEnds').innerHTML = '<span>' + pretty(plan.code, lo) + '</span><span>' + pretty(plan.code, hi) + '</span>'
    if (d.pool) q('laneStyles').hidden = !plan.hasFinShortcuts
    else {
      q('returnFins').hidden = plan.code !== 'VWT'
      sheet.querySelector('.depthChoice').hidden = plan.code === 'VWT'
    }
    for (const b of sheet.querySelectorAll('[data-slot]'))
      b.setAttribute('aria-pressed', String(+b.dataset.slot === plan.slot))
    for (const b of sheet.querySelectorAll('[data-style]'))
      b.setAttribute('aria-pressed', String(b.dataset.style === plan.code))
    const options = plan.available.filter(g => g.s === plan.slot)
    const item = plan.fins
    q('planKit').innerHTML = !item
      ? '<div>' + icon('water', 19) + '<span>' + barefoot[plan.code] + '</span></div>'
      : options.length === 1
        ? '<div>' + icon('fin', 19) + '<span>' + esc(finName(item)) + '</span></div>'
        : select('planModel', options.map(g => [g.id, finName(g)]), item.id, 'Fin model')
    if (q('planModel')) q('planModel').onchange = e => { plan.equip(e.target.value); update() }
    const depthMask = plan.equipped[2]
    const eyes = plan.faceGear.filter(g => g.s === 2 && (!d.pool || lensStyle(g.id)))
    const clips = plan.faceGear.filter(g => g.s === 6)
    // A conventional mask in the bag corresponds to the default pool goggles.
    const storedMask = plan.state.equipped[2]
    const swim = !lensStyle(storedMask) ? storedMask : '2-0'
    const eyeOptions = eyes.map(g => [g.id, faceName(g)])
    if (d.pool) eyeOptions.unshift([swim, 'Swim goggles'])
    q('planFace').innerHTML = '<label>Face gear' +
      select('planOptics', eyeOptions, depthMask, 'Mask or goggles') + '</label>' +
      (plan.perks.clip ? (clips.length > 1
        ? select('planClip', clips.map(g => [g.id, faceName(g)]), plan.equipped[6], 'Nose clip')
        : '<small>Standard nose clip fitted</small>') +
        (d.pool ? '' : '<small>Hands free · Use Equalize as usual</small>') : '')
    q('planOptics').onchange = e => {
      plan.face(e.target.value)
      refresh()
      q('planOptics').focus({ preventScroll: true })
    }
    if (q('planClip')) q('planClip').onchange = e => { plan.face(e.target.value); update() }
    update()
  }
  function renderBalance() {
    const preview = plan.preview()
    q('balancePreview').innerHTML = balanceReport(preview)
    const info = preview.sta ? '' : preview.pool
      ? 'Total weight changes lift. Moving weight from belt to neck tips the head down.'
      : 'Thicker suits add warmth and lift. The belt changes where your diver can glide.'
    q('balanceNote').textContent = (info ? info + ' ' : '') + 'Game values only.'
    q('resetFit').disabled = fitKeys(preview.e, d.site).every(key => plan.tune[key] === stock[key])
    update()
  }
  function openBalance(open) {
    q('planBasics').hidden = open
    q('planBalance').hidden = !open
    sheet.querySelector('h2').textContent = open ? 'Suit & weights' : 'Next dive'
    if (open) {
      q('balanceFields').innerHTML = fitFields(events[plan.code], d.site, plan.tune, select)
      renderBalance()
    }
    sheet.scrollTop = 0
    q(open ? 'backToPlan' : 'editBalance').focus({ preventScroll: true })
  }
  q('editBalance').onclick = () => openBalance(true)
  q('backToPlan').onclick = () => openBalance(false)
  q('resetFit').onclick = () => {
    for (const key of fitKeys(events[plan.code], d.site)) {
      plan.tune[key] = stock[key]
      q(key).value = stock[key]
    }
    renderBalance()
  }
  q('balanceFields').onchange = e => {
    plan.tune[e.target.id] = +e.target.value
    renderBalance()
  }
  for (const button of sheet.querySelectorAll('[data-slot]'))
    button.onclick = () => { plan.wear(+button.dataset.slot); refresh() }
  for (const radio of sheet.querySelectorAll('input[name=returnFin]'))
    radio.onchange = () => { plan.wear(+radio.value); refresh() }
  for (const button of sheet.querySelectorAll('[data-style]'))
    button.onclick = () => { plan.discipline(button.dataset.style); refresh() }
  q('planDiscipline').onchange = e => { plan.discipline(e.target.value); refresh() }
  const aim = value => { plan.aim(value); update() }
  slider.oninput = () => aim(slider.valueAsNumber)
  q('lessDepth').onclick = () => aim(plan.target - plan.limits[2])
  q('moreDepth').onclick = () => aim(plan.target + plan.limits[2])
  submit.onclick = () => { if (plan.changed) commit(plan) }
  refresh()
}
