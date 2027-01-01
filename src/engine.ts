// One Breath · deterministic game simulation. Metres, seconds and relative game resources.
// The reserve, equalization windows and fatigue are intentionally fictional.
import { stock, submergedKg, laneBalance, laneDepth } from './balance.ts'
import { thermalBand, waterColumn } from './layers.ts'
import { trainingRules, fitness } from './training.ts'
import { referenceBreath } from './breath.ts'
import { updateVitals, updateExposure } from './vitals.ts'
import { bottomRig, slideClip } from './tether.ts'
import { legacySwimKit } from './eyewear.ts'
import { scoreDive, type Score } from './scoring.ts'
import { cnfPull, frogKick, cnfRecovery, kickEnd, openAt, turnKick, opposingLoad, glideRate } from './cnf.ts'
import { drawUp, legDrive, reachSpeed } from './plate-turn.ts'
import { approachRate, lastCatch, lineDraw, standingCatch } from './immersion.ts'
import { pullEffort, pullForce } from './pull-timing.ts'
import { noteWarning, type Warned } from './warnings.ts'
import { block, blockRun, RaceEffort, raceLimit } from './speed-apnea.ts'
// Stable indices shared by saved films and profile samples.
export const phases = ['down', 'plate', 'up', 'swim', 'wall', 'static', 'protocol', 'done']
const bottomTimeout = 6
// Allow time to lift the face and let go of the mouthpiece before inhaling.
// Replay uses the same lead-in, including dives started mid-roll.
export const snorkelRelease = 1.94
export const snorkelLead = (amount = 0) => 2.68 + snorkelRelease * amount
export const replayLead = (log: { mode?: string, snorkel?: number }) =>
  log.mode && log.mode !== 'Training' ? 5 : Math.max(3, snorkelLead(log.snorkel))
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (t: number) => {
  t = clamp(t)
  return t * t * (3 - 2 * t)
}
// How far below the diver the stone sits as the hands give way to
// the feet. The depth gauge and the rendered slab use the same stop.
export const stoneOffset = (age: number) =>
  .46 + .64 * smooth((age - .14) / 1.26) - .116 * smooth((age - 1.77) / .63)
export const stoneStop = .54
// FIM cycle = two alternating hands. Use the same catch window for
// propulsion, visible load, and reserve cost.
export const firstDrawAt = 1.36
export function linePull(cycle: number) {
  const f = cycle % .5
  return smooth((f - .045) / .08) * (1 - smooth((f - .175) / .075))
}
// Keep the grip through a shallow reversal. In FIM, stay under the last
// catch longer before moving sideways to clear the bridle.
export function floatApproach(depth: number, sinceTurn: number, pulling = false) {
  const path = smooth(pulling ? (3.14 - depth) / 2.65 : 1 - depth / 4.6)
  return path * smooth(sinceTurn / 1.45)
}
// During the last reach, the marker can sit between the hand and the
// pivot. Record the approach so the hand can clear it on the way back.
export const fimRelease = { distance: 4, duration: .76 } as const
// Seconds into a turn on the line, on the clock of the pose and the push.
// Nobody hurries underwater, so a turn takes longer than these seconds. The
// limbs and the hips slow down together and meet at the same places. Films from
// before keep the pace they were swum at. Once the turn is over, seconds are
// seconds again.
export function turnAge(d: Pick<Dive, 't' | 'turnAt'> & { turnPace?: number }) {
  const age = d.t - d.turnAt, pace = d.turnPace ?? 1
  return age < 2.2 * pace ? age / pace : age - 2.2 * (pace - 1)
}
// The line unloads before the fingers open. Waiting until the hand
// reaches the float allows a pull with the palm far outside the rope.
export const pullContact = (d: Dive) => d.up
  ? 1 - smooth((floatApproach(d.d, turnAge(d), true) - .07) / .095) : 1
export const clock = (s: number) =>
  Math.floor(Math.max(0, s) / 60)
    .toString()
    .padStart(2, '0') +
  ':' +
  Math.floor(Math.max(0, s) % 60)
    .toString()
    .padStart(2, '0')
export function raceClock(t: number) {
  const ticks = Math.max(0, Math.round(t * 100))
  return clock(Math.floor(ticks / 100)) + '.' + String(ticks % 100).padStart(2, '0')
}
export interface Discipline {
  name: string
  action: string
  desc: string
  style: 'bi' | 'mono' | 'pull' | 'bare' | 'stone' | 'sled' | 'static'
  lanyard?: 'wrist' | 'ankle' | 'waist'
  speed: number
  cost: number
  period: number
  pool?: boolean
  speedEvent?: number
  show?: boolean
  finReturn?: boolean
}

function sprint(lengths: number): Discipline {
  const event = lengths === 2 ? 'Speed' : 'Endurance'
  return {
    name: event + ' apnea · ' + lengths + '×50',
    speedEvent: lengths, pool: true, style: 'mono', speed: 2.35, cost: 1.6, period: .98,
    action: 'Sprint',
    desc: (lengths === 16 ? 'Historical format. ' : '') + 'Race the clock over ' + lengths +
      ' lengths. The timer runs through surface recoveries at each wall. Pick the moment to push off.',
  }
}

export const events: Record<string, Discipline> = {
  CWTB: {
    lanyard: 'wrist',
    name: 'Constant weight bifins',
    style: 'bi',
    speed: 1.23,
    cost: 1,
    period: 1.48,
    action: 'Kick',
    desc: 'Use two separate blades and an alternating flutter kick. No pulling on the line to gain depth.',
  },
  CWT: {
    lanyard: 'wrist',
    name: 'Constant weight',
    style: 'mono',
    speed: 1.38,
    cost: 0.98,
    period: 1.72,
    action: 'Kick',
    desc: 'Swim with fixed ballast. This event uses a single blade and a wave that travels from the torso to the fin.',
  },
  FIM: {
    lanyard: 'ankle',
    name: 'Free immersion',
    style: 'pull',
    speed: 1.15,
    cost: 0.88,
    period: 3.64,
    action: 'Pull',
    desc: 'No fins. Tap Pull for one long draw and glide. Hold to alternate hands with a coast between pulls.',
  },
  CNF: {
    lanyard: 'waist',
    name: 'Constant weight no fins',
    style: 'bare',
    speed: 1.07,
    cost: 1.15,
    period: 2.31,
    action: 'Stroke',
    desc: 'Tap Stroke for a pull and frog kick. In freefall with hands at your sides, a tap gives a short kick. Hold to repeat full strokes. No pulling on the line.',
  },
  VWT: {
    lanyard: 'wrist',
    name: 'Variable weight',
    style: 'bi',
    speed: 1.26,
    cost: 1,
    period: 1.6,
    action: 'Kick',
    desc: 'Ride the weighted sled down. Leave it at the plate and kick back up with your chosen fins.',
    finReturn: true,
    show: true,
  },
  NLT: {
    lanyard: 'wrist',
    name: 'No limits',
    style: 'sled',
    speed: 1.8,
    cost: 0.89,
    period: 1.7,
    action: 'Lift',
    desc: 'A historical exhibition. Ride a sled and use a lift bag on return. The game adds a manual release at the plate.',
    show: true,
  },
  SKA: {
    lanyard: 'wrist',
    name: 'Skandalopetra',
    style: 'stone',
    speed: 1.48,
    cost: 0.9,
    period: 2,
    action: 'Haul',
    desc: 'Traditional Greek team event. A stone carries the diver down. On return, you control the teammate hauling the line.',
    show: true,
  },
  DYNB: {
    name: 'Dynamic bifins',
    pool: true,
    style: 'bi',
    speed: 1.215,
    cost: 0.93,
    period: 1.57,
    action: 'Kick',
    desc: 'Alternating fin strokes down a marked lane. Turn at each wall to cover the target distance.',
  },
  DYN: {
    name: 'Dynamic with fins',
    pool: true,
    style: 'mono',
    speed: 1.32,
    cost: 0.96,
    period: 1.7,
    action: 'Kick',
    desc: 'Maximize horizontal distance with a monofin. A clean push-off buys a long glide.',
  },
  DNF: {
    name: 'Dynamic no fins',
    pool: true,
    style: 'bare',
    speed: .91,
    cost: 1.06,
    period: 2.5,
    action: 'Stroke',
    desc: 'An underwater breaststroke event. Coast out of turns before starting another pull.',
  },
  STA: {
    name: 'Static apnea',
    pool: true,
    style: 'static',
    speed: 0,
    cost: 1,
    period: 4,
    action: 'Focus',
    desc: 'A surface event for time. Keep the focus indicator centered with short presses and respond to the judge. Breathe normally while playing.',
  },
  '2×50': sprint(2),
  '4×50': sprint(4),
  '8×50': sprint(8),
  '16×50': sprint(16),
}
// One sled and one VWT career. The blade controls the return stroke, not
// the ballast or descent. Use the same differences in propulsion and work
// as the two constant-weight events. The kick never drives the sled.
const monoReturn: Discipline = {
  ...events.VWT,
  style: 'mono',
  period: events.CWT.period,
  speed: events.VWT.speed * (events.CWT.speed / events.CWTB.speed),
  cost: events.VWT.cost * (events.CWT.cost / events.CWTB.cost),
}
export function fittedEvent(event: Discipline, kit?: Pick<Kit, 'vwtMono'>) {
  if (!event.finReturn) return event
  return kit?.vwtMono === 1 ? monoReturn : events.VWT
}
export function range(code: string, max = 160): [min: number, max: number, step: number, goal: number] {
  const e = events[code]
  if (e.speedEvent) return [50 * e.speedEvent, 50 * e.speedEvent, 50, 50 * e.speedEvent]
  if (code === 'STA') return [30, trainingRules.STA.limit, 15, 120]
  if (e.pool) return [25, trainingRules[code].limit, 25, 75]
  return [
    max < 10 ? 5 : 10,
    Math.floor(Math.min(max, trainingRules[code].limit) / 5) * 5,
    5,
    Math.min(30, Math.floor(max / 5) * 5),
  ]
}
// The gauge doubles as the signal to turn. A depth just short of
// the plate can round up for several frames, even through braking.
// Reserve the target reading for contact. Never change the physics.
export function distanceText(d: Pick<Dive, 'pool' | 'sled' | 'd' | 'target' | 'phase' | 'tag'>) {
  if (!d.pool && !d.sled && !d.tag && d.phase !== 'plate' &&
      d.d <= d.target && d.d > d.target - .1) return (d.target - .1).toFixed(1)
  return d.d.toFixed(1)
}
export const pretty = (code: string, goal: number) => (code === 'STA' ? clock(goal) : goal + ' m')
// These profiles change the surface sequence. Discipline availability and
// scoring remain game rules, including for exhibition and tour events.
const aida = { name: 'AIDA', seconds: 15, handOnly: false }
const cmas = { name: 'CMAS', seconds: 20, handOnly: true }
export const rulesFor = (system?: string) => (system === 'CMAS' ? cmas : aida)
const acceleration = (old: number, v: number, dt: number, tau: number) => mix(old, v, 1 - Math.exp(-dt / tau))
// Input scoring and hand animation use different clocks. A quick repeat
// extends a pinch from the position already reached rather than resetting it.
export function pinchAmount(d: Pick<Dive, 'code' | 't' | 'lastEq' | 'pinchFrom' | 'up' | 'braking' | 'turnAt'> & { turnPace?: number }) {
  const t = d.t - d.lastEq
  if (t < 0 || t >= 1.5) return 0
  const start = d.pinchFrom || 0
  // In FIM the hand needs to clear the mask before its next catch.
  const release = d.code === 'FIM' ? .48 : .71
  const activation = mix(start, 1, smooth(t / .71)) * (1 - smooth((t - .79) / release))
  return activation * (d.up || d.braking ? 1 - smooth(turnAge(d) / 0.52) : 1)
}
// Game resources for one fictional diver. Pressure and EQ costs are
// tuned to the game's longest lines, not a depth limit for real divers.
const compressionDebit = 0.485
// A charge taken before the button lights up is a small one. Down to 50 m
// any charge will do. Below that, and below four times its own pressure,
// the water takes the rest faster, by up to so much more. A charge taken
// in time is never that small.
const smallCharge = 4, enough = 6, earlyDebit = 1.1
export const mouthfillTarget = 35
// What a held stroke spends on the way up from an early turn: points per
// metre at the surface, and how much each metre grows with depth.
const climb: Record<string, [metre: number, deeper: number, hurry?: number]> = {
  CWTB: [.335, .0032], CWT: [.297, .0027], FIM: [.30, .0025, .00012], CNF: [.35, .0038, .00019],
  VWT: [.322, .0029], NLT: [.17, 0], SKA: [.27, 0],
}
// Points in hand at the surface when the last warning is given.
const spareReturn = 6
// Bent knees and wide arms hold more water. At depth a career diver without
// any technique has this much more drag than one in a full streamline.
const looseDrag = .2
// Against negative lift, the opening strokes are stronger than the
// rhythm that follows. The line setting never determines the effort.
const cruisingKick = 0.44
const kickThrust = 0.30
const unfoldKick = (elapsed: number) => smooth((elapsed - 0.89) / 0.58)
export interface Kit {
  speed?: number
  eff?: number
  eq?: number
  glide?: number
  pace?: number
  suitMm?: number
  beltKg?: number
  neckKg?: number
  neoprene?: number
  trim?: number
  flex?: number
  suit?: number
  suitModel?: number
  fin?: number
  finModel?: number
  // Absent from old films and from other disciplines.
  vwtMono?: number
  finVariant?: number
  bifinVariant?: number
  livery?: number
  strap?: number
  collar?: number
  belt?: number
  watch?: number
  mask?: number
  maskModel?: number
  antifog?: number
  optic?: number
  clip?: number
  clipModel?: number
  buoy?: number
  buoyModel?: number
  snorkelColor?: number
  snorkelModel?: number
  stowed?: { id: string, mono: boolean } & Kit
}

type DiveSite = Partial<typeof import('./world.ts').sites[number]> & {
  weather?: Partial<ReturnType<typeof import('./conditions.ts').snapshot>>
}
export interface DiveOptions {
  code: string
  target: number
  site?: DiveSite
  perks?: Kit
  mode?: string
  system?: string
  assist?: boolean
  training?: Partial<ReturnType<typeof import('./training.ts').trainingProfile>>
  breath?: ReturnType<typeof import('./breath.ts').breathProfile>
}

// What to do with the swim button to come home with more. The glide down saves
// the most, the rests on the way up about half as much. Static has no strokes
// to glide after, a race recovers at the walls, and a lift bag or the haul team
// only gets slower with a rest.
export function saveReserve(code: string) {
  const { action, style, pool, speedEvent } = events[code]
  if (style === 'static') return 'Keep focus in the middle with short presses.'
  if (speedEvent) return 'Recover longer at the walls.'
  if (code === 'NLT' || code === 'SKA') return 'Hold ' + action + ' all the way up. Rests cost reserve here.'
  if (pool) return 'Let go of ' + action + ' for 1 s in every 3 s to glide.'
  return code === 'VWT' ? 'On the way up, let go of ' + action + ' for 1 s in every 3 s.' :
    'Once you sink by yourself, let go of ' + action + '. On the way up, let go for 1 s in every 3 s.'
}
export class Dive {
  declare rules: ReturnType<typeof rulesFor>
  declare opts: DiveOptions
  declare fitness: ReturnType<typeof fitness>
  declare breath: ReturnType<typeof import('./breath.ts').breathProfile>
  declare urge: number
  declare peakUrge: number
  declare eqLimit: number
  declare reserveScale: number
  declare technique: number
  form = 1
  declare depthCost: number
  rangeCost = 0
  timeCost = 0
  sustainedCost = 0
  wallCredit = 0
  declare e: Discipline
  declare code: string
  declare target: number
  declare pool: boolean
  declare rig: ReturnType<typeof bottomRig>
  clipDrop = 0
  declare heldAtBottom: number
  declare atPlateTime: number
  // When the hand took the plate. A replay recovers it from the film.
  declare plateAt: number | undefined
  declare plateDelay: number
  declare deepDelay: number
  declare braceCost: number
  // 0 clear, 1 turn soon, 2 turn now. Never steps back during a descent.
  returnCue = 0
  // When the last warning came, whether the player chose to go on past it,
  // and when the urge to breathe took over.
  cueAt?: number
  pushedOn = false
  resisting?: number
  gaveInAt?: number
  // Each warning the player saw. The recorder fills it in, once a frame. A
  // rehearsal has none.
  warned?: Warned[] = []
  // What ended the attempt short of the target, and how far along. In depth
  // also the reserve then, and what the way back was going to take.
  turned?: { by: 'eq' | 'urge' | 'warning' | 'drift' | 'choice', at: number, reserve?: number, cost?: number }
  private spending = 0
  private cruise = 0
  declare deepStrain: number
  declare deepCost: number
  declare haze: number
  declare peakDepth: number
  declare sta: boolean
  declare sprint: number
  declare raceEffort?: RaceEffort
  readonly raceLimit: number
  blockStart: boolean
  declare sled: boolean
  declare gear: Kit
  declare site: DiveSite
  declare crossflowSquared: number
  declare thermal: ReturnType<typeof thermalBand>
  declare suitVolume: number
  declare startLitres: number
  declare fixedVolume: number
  declare ballast: number
  declare lane: ReturnType<typeof laneBalance>
  declare assist: boolean
  declare phase: 'ready' | 'count' | 'down' | 'plate' | 'up' | 'wall' | 'swim' | 'static' | 'protocol' | 'done'
  declare changing?: boolean
  declare pendingPlan?: import('./at-buoy.ts').SurfacePlan
  declare company?: import('./team-plan.ts').Company
  declare lens?: import('./mist.ts').Lens
  declare pacer?: false | ReturnType<typeof import('./pace.ts').previousDive>
  declare intervalSaved?: boolean
  declare playRate?: number
  declare rescueAt?: number
  declare fatigue?: number
  declare v: number
  declare d: number
  declare best: number
  declare t: number
  declare elapsed: number
  declare turnAt: number
  // Pose at an interrupted final pull. The braking phase changes both
  // the arm drive and the choice of support hand before the legs swing.
  declare interruptedPull?: Pick<Dive, 'd' | 'v' | 'cycle' | 'armDrive' | 'drive' | 'plantDepth'>
  // How fast the diver came up through the surface, in m/s.
  declare risen?: number
  /** Which timing the turns follow. Films saved without it keep the first. */
  turnForm = 2
  declare turnDepth: number
  private brake?: { start: number, speed: number, duration: number }
  declare entryReserve: number
  declare energy: number
  declare restOwed: number
  declare drive: number
  entryLoad = 0
  workSeconds = 0
  rideSeconds = 0
  assistedSeconds = 0
  declare load: number
  declare stress: number
  declare tension: number
  declare exertion: number
  declare surfaceWork: number
  declare breathOffset: number
  declare blockedTime: number
  declare strainCost: number
  declare strokeCost: number
  declare burn: number
  declare bpm: number
  declare equalized: number
  declare lastEq: number
  declare wastedAt: number
  declare pinchFrom: number
  declare ears: number
  declare eqCount: number
  declare eqProgress: number
  declare fillTime: number
  declare fillDepth: number
  declare fillPeak: number
  declare fillStop: string
  declare mouthfill: number
  declare blackout: boolean
  declare intervention: boolean
  declare stalled: number
  declare faults: number
  declare cycle: number
  declare settled: boolean
  trimKick = false
  private kickReleased = false
  declare freefall: number
  declare tag: boolean
  declare glide: number
  declare trace: number[][]
  declare count: number
  declare protocol: number
  declare deadline: number
  declare focus: number
  declare laps: number
  declare wallTime: number
  declare wallTouch?: number
  declare touchSpeed?: number
  declare splits: number[]
  declare events: string[]
  declare checkAt: number
  declare check: number
  declare quality: number
  declare recovery: number
  declare lastPower: number
  declare tagQueued: boolean
  declare pinchSide: number
  declare turnPending: boolean
  declare turnCycle: number
  declare catchCycle: number
  declare finalDrive: number
  declare clipAt: number
  declare maskAt: number
  declare signalAt: number
  declare card: string
  declare reason: string
  declare points: number
  declare score: Score
  declare coins: number
  declare trimAt: number
  declare trimHold: number
  declare foldSpeed: number
  declare afterFall: number
  declare armMomentum: number
  declare armDrive: number
  declare plantDepth: number
  // The glide before one pull of a live free immersion, 0..1.
  declare pullTiming?: { pull: number, share: number }
  declare failurePhase: string
  private homeward?: { energy: number, cost: number, cue: number, plan?: number, paced?: number }
  declare drifted: boolean
  declare lastAdvance: number
  declare drift?: import('./drift.ts').SurfaceSwim
  declare rest?: number
  declare reclining?: boolean
  declare snorkel?: number
  declare snorkeling?: boolean
  declare strokes?: ReturnType<typeof import('./glide.ts').strokeControl>
  declare heartBeat?: number
  declare heartPhase?: number
  declare exitBlend?: number
  declare emerging?: number
  declare presentation?: number
  declare filmPhase?: number
  declare recordedLock?: boolean
  declare race?: import('./race.ts').Race

  constructor(options: DiveOptions) {
    const { code, target, site = {}, perks = {}, mode = 'Training', assist = false } = options
    this.rules = rulesFor(options.system)
    this.opts = { code, target, site, mode, perks, assist, system: this.rules.name }
    // Live attempts carry the local career through buoy edits and restarts.
    // Broadcast demos, opponents and the fixed gear benchmark use a reference swimmer.
    this.opts.training = options.training
    this.fitness = options.training ? fitness(options.training, code) : null
    this.breath = this.fitness?.breath ?? options.breath
    this.urge = this.peakUrge = 0
    this.eqLimit = this.breath?.eqLimit ?? 4.2
    this.reserveScale = this.fitness?.cost ?? 1
    this.technique = this.fitness?.technique ?? 0
    this.form = this.fitness?.technique ?? 1
    this.depthCost = 0
    this.e = fittedEvent(events[code], perks)
    this.code = code
    this.target = target
    this.pool = !!this.e.pool
    this.rig = this.pool ? null : bottomRig(this.e, site, target)
    this.heldAtBottom = 0
    this.atPlateTime = this.plateDelay = this.deepDelay = this.braceCost = 0
    this.plateAt = undefined
    this.deepStrain = this.deepCost = this.haze = 0
    this.peakDepth = 0
    this.sta = code === 'STA'
    this.sprint = this.e.speedEvent || 0
    this.raceLimit = raceLimit(this.sprint, mode, this.rules.name)
    this.blockStart = !!this.raceLimit
    if (this.sprint) this.raceEffort = new RaceEffort(this.form)
    this.sled = ['SKA', 'VWT', 'NLT'].includes(code)
    // Pool ghosts and recordings made before goggles were separate items.
    this.gear = this.pool && !perks.optic ? legacySwimKit(perks) : perks
    this.site = site
    // The site stores a game penalty, not a measured vertical flow.
    // Match its old full-stroke resistance at 1 m/s. With a horizontal
    // current u, projected quadratic drag scales as v * sqrt(v² + u²).
    const penalty = this.pool ? 0 : Math.max(0, site.current || 0) * .37
    this.crossflowSquared = penalty * (2 + penalty)
    this.thermal = this.pool ? null : thermalBand(site)
    // Each stock rig retains its reference point. Absolute mass and
    // thickness then vary independently of the water column below it.
    const fresh = this.pool || site.fresh
    const reference = (this.pool ? laneDepth : 15) * (fresh ? 0.097 : 0.1)
    const baseSuit = this.pool ? stock.poolMm : stock.suitMm
    const baseKg = this.pool ? stock.neckKg : fresh ? stock.freshKg : stock.saltKg
    this.suitVolume = 0.1 + 0.9 * (perks.suitMm ?? (baseSuit + (perks.neoprene || 0)))
    // One fixed body per ruleset. Recalibrating the torso for each new
    // lung size would cancel its buoyancy change. Preserve legacy films.
    const referenceGas = this.breath ? referenceBreath : 7.8
    this.startLitres = this.breath?.start ?? referenceGas
    this.fixedVolume = 77 / (fresh ? 0.997 : 1.023) - referenceGas / (1 + reference) -
      (0.1 + 0.9 * baseSuit) / (1 + 0.6 * reference)
    // Older films only recorded the three-position trim switch.
    this.ballast = perks.beltKg == null ? 0.55 * (perks.trim || 0)
      : submergedKg * (perks.beltKg + (perks.neckKg || 0) - baseKg)
    this.lane = this.pool && !this.sta && perks.neckKg != null
      ? laneBalance(perks, this.e.style, this.buoyancyAt(laneDepth)) : null
    this.assist = assist
    this.phase = 'ready'
    this.v = 0
    this.d = 0
    this.best = 0
    this.t = 0
    this.elapsed = 0
    this.turnAt = -100
    this.turnDepth = null
    this.entryReserve = this.energy = 100
    this.restOwed = 0
    this.drive = 0
    this.load = 0
    this.stress = 0
    this.tension = this.exertion = this.surfaceWork = this.breathOffset = 0
    this.blockedTime = this.strainCost = this.strokeCost = this.burn = 0
    this.bpm = 74
    this.equalized = 0
    this.lastEq = this.wastedAt = -8
    this.pinchFrom = 0
    this.ears = 0
    this.eqCount = 0
    this.eqProgress = 0
    this.fillTime = null
    this.fillDepth = null
    this.fillPeak = 0
    this.fillStop = null
    this.mouthfill = 0
    this.blackout = this.intervention = false
    this.stalled = 0
    this.faults = 0
    this.cycle = 0
    this.settled = true
    this.freefall = 0
    this.tag = false
    this.glide = 0
    this.trace = [[0, 0, 100, this.bpm]]
    this.count = mode === 'Training' ? 3 : 5
    this.protocol = 0
    this.deadline = this.rules.seconds
    this.focus = 0.49
    this.laps = 0
    this.wallTime = 0
    this.splits = []
    this.events = []
    this.checkAt = 25
    this.check = 0
    this.quality = 0
    this.recovery = 0
    this.lastPower = 0
  }
  get depth() {
    if (this.blockStart && this.t < block.kick)
      return laneDepth * smooth((this.t - block.entry - .05) / (block.kick - block.entry - .05))
    return this.pool ? (this.sta ? 0 : laneDepth) : this.d
  }
  get saltLine() {
    return waterColumn(this.site.id)?.salt ?? Infinity
  }
  get pressure() {
    return this.pressureAt(this.depth)
  }
  pressureAt(depth: number) {
    if (!this.pool && !this.site.fresh) return 1 + depth * 0.1
    const layer = waterColumn(this.site.id)
    if (!layer) return 1 + depth * 0.097
    // Integrate the same smooth salinity transition used by buoyancy.
    const half = layer.half ?? 0.94
    const x = clamp((depth - layer.salt + half) / (2 * half))
    const salt = Math.max(0, depth - layer.salt - half) + half * x ** 3 * (2 - x)
    return 1 + depth * 0.097 + salt * 0.003
  }
  get temperature() {
    const temp = this.site.temp ?? 27
    if (!this.thermal) return temp
    const { top, bottom, change, cooling, deep } = this.thermal
    return (
      temp - cooling * smooth(this.depth / top) +
      change * smooth((this.depth - top) / (bottom - top)) -
      Math.min(4, Math.max(0, this.depth - 55) * deep)
    )
  }
  get inThermocline() {
    return !!this.thermal && this.depth >= this.thermal.top && this.depth <= this.thermal.bottom
  }
  get lungVolume() {
    if (this.phase === 'count') return mix(this.startLitres * 0.48, this.startLitres, smooth(1 - this.count / 2.56))
    if (this.phase === 'ready' || this.phase === 'protocol' || this.recover) return this.startLitres
    return this.startLitres / this.pressure
  }
  get buoyancy() {
    return this.buoyancyAt(this.depth)
  }
  buoyancyAt(depth: number) {
    // Net hydrostatic force in N, positive up. Water density acts on all
    // displaced volume. Gas and suit foam compress at different rates.
    if (this.sta || (this.pool && this.gear.neckKg == null)) return 0
    const layer = waterColumn(this.site.id)
    const half = layer?.half ?? 0.94
    const salt = !this.pool && !this.site.fresh ? 1 : layer ? smooth((depth - layer.salt + half) / (2 * half)) : 0
    const density = 0.997 + (this.site.id === 2 ? 0.022 : 0.026) * salt
    const pressure = this.pressureAt(depth)
    const gas = this.startLitres / pressure
    const suit = this.suitVolume / (1 + 0.6 * (pressure - 1))
    return 9.81 * (density * (this.fixedVolume + gas + suit) - 77 - this.ballast)
  }
  get b() {
    // The motor uses down-positive forces relative to drag at 1 m/s.
    return this.pool ? 0 : -this.buoyancy / 54
  }
  finResistance(lift: number) {
    if (this.pool || (this.e.style !== 'mono' && this.e.style !== 'bi')) return 0
    return smooth((-lift - 1.5) / 26)
  }
  get kickLoad() {
    if (!this.up) return 0
    // A delayed first input still gets a loaded kick. Ease off as
    // the plate falls away, regardless of time spent waiting beside it.
    const risen = this.best - this.d
    if (this.code === 'CNF') {
      const load = smooth((-this.buoyancy - 1) / 23)
      return (.28 + .72 * load) * (1 - smooth((risen - 2.7) / 5.3))
    }
    return this.finResistance(this.buoyancy) * mix(1, cruisingKick, smooth((risen - 3.5) / 8.5))
  }
  // In a flutter, the next blade enters water already moving aft. As
  // the diver picks up speed there is less purchase and less work per
  // sweep. A correction after a glide gets fresh water again. Keep the
  // loaded push out of the turn independent of this descent effect.
  private get flutterLoad() {
    if (this.code !== 'CWTB' || this.phase !== 'down') return 1
    const advance = smooth((this.v - .58) / .63)
    return 1 - .40 * advance * (1 - smooth(this.freefall))
  }
  // Signed load supported by the spare arm at the tag. On a light rig
  // the arm resists rising. A sled or stone has its own support.
  get braceLoad() {
    return this.sled || this.pool ? 0 : clamp(-this.buoyancy / 32, -1, 1)
  }
  get kickAccent() {
    return this.kickLoad * (this.code === 'CNF' ? smooth((turnAge(this) - .63) / .5)
      : unfoldKick(turnAge(this)))
  }
  get finalGlide() {
    return this.up && this.liftsAt(this.depth)
  }
  liftsAt(depth: number) {
    // Lift in the denser lower layer can reverse in fresh water above it.
    const layer = waterColumn(this.site.id)
    return (!layer || depth <= layer.salt - (layer.half ?? 0.94)) && this.buoyancyAt(depth) >= 0
  }
  // A lift bag or a teammate does the work. Easing off only costs time.
  get hauled() {
    return this.code === 'NLT' || this.code === 'SKA'
  }
  // The water already carries the diver up fast enough to save the stroke.
  get liftedHome() {
    return this.finalGlide && this.v < -.45 && !this.hauled
  }
  get automatic() {
    return this.sled && this.phase === 'down'
  }
  get up() {
    return this.phase === 'up'
  }
  // The face is still above the water while the body tips over.
  get entering() {
    return this.phase === 'down' && this.d < .65
  }
  get finnedDepth() {
    return this.code === 'CWT' || this.code === 'CWTB'
  }
  get earlyTurn() {
    return !this.pool && !this.tag && this.turnAt >= 0 &&
      (this.up || this.phase === 'down') && turnAge(this) < 2.1
  }
  get braking() {
    return this.earlyTurn && this.phase === 'down'
  }
  get nearingPlate() {
    return this.phase === 'down' && (this.code === 'FIM' || this.code === 'CNF') &&
      !this.braking && this.target - this.d <= .85 && this.v > 0 && !this.drifted
  }
  get canQueueTag() {
    return this.finnedDepth && this.phase === 'down' && !this.braking && this.target - this.d <= .85 &&
      // Smooth braking can fall below 8 cm/s in the final millimetres.
      // Keep the queued input until contact, a reversal, or an EQ stop.
      this.v > 0 && this.ears < 1 && !this.eqLocked
  }
  requestTurn() {
    if (this.canQueueTag) this.tagQueued = true
    else this.turn()
  }
  get lineReleased() {
    return this.code === 'FIM' && !pullContact(this)
  }
  get lineGlide() {
    const coasting = this.code === 'FIM' ? this.cycle % .5 >= .25 || this.lineReleased :
      this.code === 'CNF' && this.cycle % 1 >= kickEnd
    return coasting && (this.phase === 'down' || this.up) && this.t > 2.8 &&
      !this.openingStroke && (this.up ? -this.v : this.v) > .29
  }
  get canTrimKick() {
    return this.code === 'CNF' && this.phase === 'down' && !this.braking &&
      (this.settled || (this.kickReleased && this.cycle % 1 >= kickEnd)) &&
      this.freefall >= .94 && this.b > 0 && this.v > .28 &&
      this.target - this.d > 2.6 && this.ears < 1 && !this.eqLocked
  }
  get openingStroke() {
    return this.up && this.turnCycle != null && turnAge(this) < (this.code !== 'FIM' ? openAt : !this.calm ? firstDrawAt : this.earlyTurn ? 1.05 : 1.5)
  }
  get sinking() {
    return this.up && this.v > .05
  }
  get bottomDepth() {
    return this.code === 'SKA'
      ? this.target - Math.max(0, stoneOffset(this.t - this.turnAt) - stoneStop)
      : this.rig.bottom
  }
  get atBottomStop() {
    // Briefly coming to rest as the feet plant is part of the turn.
    if (this.code === 'SKA' && this.t - this.turnAt < 2.4) return false
    // Replays store depth in centimetres.
    return this.up && this.tag && !this.pool && this.d >= this.bottomDepth - .005 && Math.abs(this.v) < .01
  }
  get stopRemaining() {
    return bottomTimeout - this.heldAtBottom
  }
  get plateRemaining() {
    // Game-only response timer. Slow accumulation at lower pressures.
    return 12 - this.plateDelay
  }
  get stopLabel() {
    return this.rig.onFloor ? 'At the ' + this.rig.stop : 'Lanyard at the stopper'
  }
  get finished() {
    return this.phase === 'done'
  }
  get progress() {
    return this.sta ? this.t : this.pool ? this.d : this.best
  }
  get stat() {
    return this.progress
  }
  get recover() {
    return this.sprint && this.phase === 'wall'
  }
  // Nobody races an apnea turn. A sled and a speed event keep their own time.
  get calm() {
    return this.turnForm > 1 && !this.sled && !this.sprint
  }
  get turnPace() {
    return this.calm && !this.pool ? 1.45 : 1
  }
  // A calm turn takes longer without being harder work. It spends the breath of
  // the quicker turn it replaced, so nobody's range or record gets shorter.
  private get turnEase() {
    if (!this.calm) return 1
    if (this.pool) return !this.laps || this.pushTime >= 0 ? 1 : this.e.style === 'bare' ? .84 / 1.5 : 1.03 / 1.75
    return this.turnAt >= 0 && (this.up || this.braking) && turnAge(this) < 2.1 ? 1 / this.turnPace : 1
  }
  // Zero is the start of leg extension, after the roll and tuck.
  // Keep this clock independent of render rate, camera and stroke input.
  get pushTime() {
    if (this.blockStart && !this.laps) return this.t - block.react
    const turn = this.laps && !this.sprint
    const setup = turn ? (this.e.style === 'bare' ? this.calm ? 1.5 : .84 : this.calm ? 1.75 : 1.03) : .86
    return this.t - (this.laps ? this.turnAt : 0) - setup
  }
  get lanePower() {
    if (this.blockStart && !this.laps) return smooth((this.t - block.kick) / (block.level - block.kick))
    return smooth((this.pushTime - .57) / .29)
  }
  get maxSpeed() {
    return this.speedAtLoad(this.load)
  }
  speedAtLoad(load: number) {
    // Retain the initial no-fins pull and push-off. Sustained full-body
    // work reduces the speed available later in a long return.
    const fade = this.code === 'CNF' ? .055 * smooth((load - .45) / .55) : 0
    return this.e.speed * (1 + (this.gear.speed || 0) - 0.022 * (this.gear.neoprene || 0)) *
      (1 - .092 * load - fade) * (this.raceEffort?.pace ?? 1)
  }
  // At a stall the vertical component of drag vanishes, even in a
  // cross-current. The gear screen compares thrust against static lift.
  get sustainedForce() {
    return 54 * this.speedAtLoad(1) ** 2
  }
  ascentForce(lift: number) {
    return this.sustainedForce + 54 * this.speedAtLoad(1) ** 2 * kickThrust * cruisingKick * this.finResistance(lift)
  }
  get eqWindow() {
    return 0.38 * (1 + (this.gear.eq || 0)) * (this.sled ? 1.18 : 1)
  }
  private get eqAllowance() {
    return this.eqWindow * (1 + .95 * smooth(this.mouthfill / .33))
  }
  pressureLoad(logPressure: number) {
    if (this.eqLocked) return 1
    return Math.max(0, (logPressure - this.equalized) / this.eqAllowance)
  }
  get segments() {
    return this.pool && this.sprint ? this.target / 50 : 0
  }
  start(rest?: {energy: number, remaining: number, load?: number}) {
    if (this.phase !== 'ready') return
    if (rest) {
      this.restOwed = rest.remaining
      this.entryLoad = this.load = clamp(rest.load || 0, 0, .7)
      this.entryReserve = this.energy = rest.energy
      this.trace[0][2] = this.entryReserve
      this.urge = this.peakUrge = .54 * (1 - this.energy / 100)
    }
    this.count = Math.max(this.count, snorkelLead(this.snorkel))
    this.phase = 'count'
  }
  cue(sound: string) {
    this.events.push(sound)
  }
  get deepEvent() {
    return !this.pool && this.target >= mouthfillTarget
  }
  get canFill(): boolean {
    // Fictional game unlock. Two scored EQ inputs earn one charge, with no
    // real-world depth prescription. Stalling or repeated taps never farm it.
    return this.deepEvent && this.phase === 'down' && !this.braking && this.fillTime == null &&
      this.eqProgress >= 2 && !this.eqLocked && this.ears < 1
  }
  get fillCue() {
    if (!this.canFill) return null
    if (this.pressure < this.fillPressure) return 'early'
    return this.pressure >= this.eqLimit - .5 ? 'closing' : 'ready'
  }
  // Where the button lights up on this line.
  get fillFrom() {
    return this.deepEvent ? Math.round(this.depthAt(this.fillPressure)) : undefined
  }
  private get fillPressure() {
    const goal = this.pressureAt(this.target)
    // Unlocking after two EQs and prompting the player are separate. On
    // short lines leave time to save the charge. On long lines budget
    // for compression and further EQs, including on the fastest sled.
    const preferred = Math.max(1 + (this.eqLimit - 1) * .37, goal / 3.8)
    const margin = clamp(this.eqLimit - goal / 5.45, .31, .5)
    return Math.min(this.eqLimit - margin, preferred)
  }
  get fillDue() {
    const cue = this.fillCue
    return cue === 'ready' || cue === 'closing'
  }
  get fillLockDepth() {
    return this.depthAt(this.eqLimit)
  }
  private depthAt(pressure: number) {
    // Invert the same water column as eqLocked. In fresh water or a
    // halocline each correction leaves at most 3% of the previous error.
    let depth = (pressure - 1) * 10
    if (this.site.fresh) {
      for (let i = 0; i < 3; i++) depth += (pressure - this.pressureAt(depth)) * 10
    }
    return depth
  }
  // Reserve it takes to carry on for this many seconds, turn and swim home
  // with the stroke held all the way. A copy of this dive makes the actual
  // return, so the discipline, kit, buoyancy, water and effort so far count.
  private swimHome(seconds: number, paceReturn = false) {
    const copy: Dive = Object.assign(new Dive(this.opts), this,
      { trace: [[0, 0, 0, 0]], events: [], energy: 1e3, assist: true, warned: undefined })
    const kicking = this.drive > .5
    while (copy.phase === 'down' && copy.t < this.t + seconds) copy.tick(.1, kicking || copy.v < .5)
    // With the plate in reach, the same input takes the tag first.
    copy.requestTurn()
    while (copy.phase !== 'protocol' && !copy.finished) {
      if (copy.phase === 'plate') copy.turn()
      // Finer steps where the lift changes fastest. Good to within a point.
      // A second forecast on a practiced line can test the actual
      // two-on, one-off rhythm from the debrief. Always drive out of
      // the turn first. Neither forecast changes the real swimmer.
      const age = copy.t - copy.turnAt
      copy.tick(copy.d > 25 ? .15 : .1, !paceReturn || !copy.up || age < 3 || age % 3 < 2)
    }
    // A rig that can't lift the diver has its own warnings.
    return copy.phase === 'protocol' ? 1e3 - copy.energy : 0
  }
  get returnCost() {
    if (!this.fitness || this.phase !== 'down') return 0
    // Nothing can change the answer while plenty is left. Look again after
    // spending a quarter of the spare, about a dozen times in a descent, and
    // when a warning comes up.
    const last = this.homeward, cue = this.target > this.fitness.familiar ? this.returnCue : 0
    if (!last || last.cue !== cue || last.energy - this.energy > Math.max(1, (last.energy - last.cost) / 4))
      // Reading takes real time, even when the game runs faster. Past the
      // practiced range each new metre can spend several points.
      this.homeward = { energy: this.energy, cue, cost: this.swimHome(1.6 * (this.playRate || 1)) }
    return this.homeward.cost
  }
  // Time to turn. Past the practiced range the running estimate can say so
  // first. Everywhere else a rehearsal of the way up decides.
  get lowDescentReserve() {
    if (this.phase !== 'down' || this.d <= .8 || this.braking || this.canQueueTag) return false
    if (this.energy < 16) return true
    if (!this.fitness) return false
    if (this.returnCue === 2 && this.target > this.fitness.familiar) return true
    const inHand = 5
    const enough = this.energy >= this.returnCost + inHand
    // A late response can cross from Turn early into Tag & turn. Price
    // that branch before it is the only one left. An affordable early
    // turn doesn't imply enough reserve to finish the extra metres.
    const closing = this.finnedDepth &&
      this.target - this.d <= .85 + 2.1 * (this.playRate || 1) * Math.max(.9, this.v)
    if (enough && !closing) return false
    // Stay quiet while the announced depth and the way back are both within
    // reach. A depth inside the practiced range needs hardly any margin. A
    // practiced diver who coasted down can also pace the return for a little
    // less than holding the stroke, and may plan to spend it all.
    const paced = this.hauled ? 0 : this.technique * (1 - this.load)
    const known = this.target <= this.fitness.familiar
    if (!enough && !paced && !known) return true
    const now = this.homeward
    const reach = (this.target - this.d) * 2
    now.plan ??= this.swimHome(reach) || Infinity
    let cost = now.plan * (1 - .05 * paced)
    if (known && paced && this.code === 'CWTB' && Number.isFinite(now.plan)) {
      // A fixed percentage misses how much of this return is against
      // negative buoyancy. Count at most half of the saving. A tired
      // or inexperienced swimmer is less likely to keep that rhythm.
      now.paced ??= this.swimHome(reach, true) || Infinity
      cost = mix(now.plan, Math.min(now.plan, now.paced), .5 * paced)
    }
    return now.energy < cost + (known ? 1 : inHand) * (1 - paced)
  }
  // The same for any depth ahead, as a formula. Many of these are asked for
  // in every step, where a rehearsal of the way up would cost too much.
  // Loose form takes longer over the same metres, and a hurried return tires.
  private climbCost(depth = this.d) {
    const [metre, deeper, hurry = 0] = climb[this.code]
    // Efficient gear saves on strokes, about half of the bill.
    return this.reserveScale * (1 + (this.site.current || 0) * .25) * (1 - .45 * (this.gear.eff || 0)) *
      (.3 + depth * (metre + deeper * depth + hurry * this.fitness.sustained * depth ** 2) *
        (1 + .18 * (1 - this.technique) + .6 * this.looseness))
  }
  // The pool keeps its own drag, set by the lane, and a hauled diver doesn't
  // swim. Reference swimmers have no career, and their form is complete.
  private get looseness() {
    return this.fitness && !this.pool && !this.hauled ? looseDrag * (1 - this.technique) : 0
  }
  // Holding on through the urge to breathe takes practice.
  get beginner() {
    return !!this.fitness && this.fitness.level <= 3
  }
  // A beginner gives in to it soon after the last warning, unless the
  // player decides to go on. Past their range, anyone turns once the way up
  // is out of reach, so a reserve that runs out does so on the way up.
  private urgeToTurn(held: boolean) {
    if (this.gaveInAt != null) {
      // In the pool the live view lifts the head first.
      if (!this.pool || this.t - this.gaveInAt <= .2) return
      this.turn()
      return true
    }
    if (this.returnCue < 2 || this.braking || this.tagQueued) return
    const swimming = this.phase === 'swim' || this.phase === 'static'
    if (!swimming && (this.phase !== 'down' || this.d <= .8)) return
    if (held && !this.sta) this.pushedOn = true
    const yields = this.beginner && !this.pushedOn && this.resisting == null && !this.automatic && this.t - this.cueAt > 1.4 * this.haste
    const lost = !swimming && this.best > this.fitness.familiar &&
      this.energy - this.climbCost() < (this.beginner ? -15 : -42)
    if (!yields && !lost) return
    this.gaveInAt = this.t
    if (!swimming) this.turn()
  }
  // Give a player at double speed the same time to read.
  private get haste() {
    return clamp(this.playRate || 1, 1, 3)
  }
  // A fixed reserve cannot say whether there is time to turn. Ten metres
  // take a beginner half the gauge and a trained diver a tenth of it. Look
  // a few seconds ahead instead, at what would be left at the surface.
  private watchReserve(dt: number, burn: number) {
    if (!this.fitness || this.sprint || this.braking) return
    const swimming = this.phase === 'swim' || this.phase === 'static'
    if (!swimming && this.phase !== 'down') {
      if (!this.pool) this.returnCue = 0
      return
    }
    this.spending = this.t < 1 ? burn : acceleration(this.spending, burn, dt, 1.5)
    this.cruise = acceleration(this.cruise, this.sta ? 1 : Math.max(0, this.v), dt, 1.5)
    if (this.returnCue && this.target > this.fitness.familiar) {
      // The feeling follows the missing reserve. It costs nothing itself.
      this.urge = Math.max(this.urge, acceleration(this.urge, this.returnCue === 2 ? .97 : .8, dt, 1.1))
      this.peakUrge = Math.max(this.peakUrge, this.urge)
    }
    if (this.returnCue === 2) {
      this.cueAt ??= this.t
      return
    }
    if (this.t < 3) return
    if (swimming) {
      const left = this.energy / Math.max(.01, this.spending)
      const need = (this.target - this.progress) / Math.max(.2, this.cruise)
      // Seconds matter to a sprinting beginner, points to a slow, long swim.
      const short = (seconds: number) => left < seconds * this.haste || this.energy < seconds
      if (left < need + 1 && short(8)) this.returnCue = short(5) ? 2 : 1
      return
    }
    const spare = (seconds: number) => {
      const to = Math.min(this.target, this.d + Math.max(0, this.v) * seconds)
      const time = this.v > .05 ? (to - this.d) / this.v : seconds
      return this.energy - this.spending * time - this.climbCost(to) -
        this.reserveScale * this.rangeToll(this.best, Math.max(this.best, to))
    }
    // On a practised target the diver knows the way. Speak up only when
    // the return itself is in doubt.
    const least = this.target > this.fitness.familiar ? spareReturn : 1
    if (spare(1.7 * this.haste) < least) this.returnCue = 2
    else if (spare(4 * this.haste) < least) this.returnCue = 1
  }
  get fillPercent() {
    // Only an exhausted charge reads 0%, including in rounded replay frames.
    return this.mouthfill > 0 ? Math.max(1, Math.ceil(100 * this.mouthfill - 1e-9)) : 0
  }
  get fillEmpty() {
    return this.fillTime != null && this.mouthfill <= 0
  }
  get eqLocked(): boolean {
    // Crossing the pressure limit without a charge closes both controls.
    // Include the current step before best is updated and keep the lock
    // if the diver drifts shallower during the same descent.
    return this.phase === 'down' && this.deepEvent &&
      (this.fillTime == null ? this.pressureAt(Math.max(this.best, this.d)) >= this.eqLimit : this.fillEmpty)
  }
  spendFill(pressure: number, debit = 0) {
    // Only new pressure consumes volume. Bobbing up and down cannot
    // regenerate the charge, and each accepted input draws from it.
    const extra = Math.max(0, pressure - this.fillPeak)
    this.fillPeak = Math.max(this.fillPeak, pressure)
    const thin = this.thinDebit ? Math.max(0, this.fillPeak - Math.max(this.fillPeak - extra, this.thinFrom)) : 0
    this.mouthfill = Math.max(0, this.mouthfill - extra * compressionDebit - thin * this.thinDebit - debit)
    if (this.fillEmpty) {
      this.tagQueued = false
      this.v = 0
      this.ears = 1
    }
  }
  // How much faster an early charge runs out, and from which log pressure on.
  private get thinDebit() {
    return this.fillDepth == null ? 0 : this.thinAt(this.pressureAt(this.fillDepth))
  }
  private get thinFrom() {
    return Math.log(Math.max(enough, smallCharge * this.pressureAt(this.fillDepth)))
  }
  private thinAt(pressure: number) {
    return earlyDebit * smooth(2.4 * (1 - pressure / this.fillPressure))
  }
  // What the water alone takes from a charge on the way to the target.
  private fillUse(from: number) {
    const goal = this.pressureAt(this.target)
    return compressionDebit * Math.log(goal / from) +
      this.thinAt(from) * Math.max(0, Math.log(goal / Math.max(enough, smallCharge * from)))
  }
  // Points of the charge that taking it early costs at the target, compared
  // with a charge from where the button lights up. Equalizing comes on top.
  get fillShort() {
    if (this.fillTime == null) return 0
    const from = this.pressureAt(this.fillDepth), due = this.fillPressure
    return from < due ? Math.round(100 * (this.fillUse(from) - this.fillUse(due))) : 0
  }
  // An early charge that arrives with less than two equalizations in hand.
  get fillTight() {
    return this.fillShort > 1 && this.fillUse(this.pressureAt(this.fillDepth)) > .75
  }
  // About how deep an early charge lasts, when that is short of the target.
  // Equalizing on the way takes roughly a quarter of it.
  get fillLasts() {
    if (this.fillTime == null || !this.thinDebit) return undefined
    const from = Math.log(this.pressureAt(this.fillDepth)), left = .85 - (this.thinFrom - from) * compressionDebit
    const depth = Math.round(this.depthAt(Math.exp(left > 0 ? this.thinFrom + left / (compressionDebit + this.thinDebit) : from + .85 / compressionDebit)))
    return depth < this.target ? depth : undefined
  }
  chargeFill() {
    if (!this.canFill) return false
    this.fillTime = this.t
    this.fillDepth = this.d
    this.fillPeak = Math.log(this.pressure)
    this.mouthfill = 1
    this.equalized = this.fillPeak
    this.ears = this.stress = 0
    this.recordPoint()
    this.cue('fill')
    return true
  }
  equalize() {
    if (this.phase === 'static' && this.check > 0) {
      // The E action in STA is a judge response. Keep its timestamp
      // in the same track as a depth diver's E action for replays.
      this.lastEq = this.t
      this.check = 0
      this.cue('good')
      return true
    }
    if (this.phase !== 'down' || this.braking || this.eqLocked || this.t - this.lastEq < 0.45) return false
    const pressure = Math.log(this.pressure)
    // With the gauge still nearly clear there is nothing to equalize. The
    // hand goes up all the same, and the attempt costs a little reserve.
    const wasted = this.fillTime == null && this.pressureLoad(pressure) < .2
    if (wasted) {
      this.wastedAt = this.t
      // It never ends a dive by itself.
      if (this.energy > 1.3) this.energy -= .3
    } else {
      if (this.fillTime != null) {
        this.spendFill(pressure, this.breath?.eqCost ?? 0.05)
        if (this.fillEmpty) return false
      } else if (this.ears >= 0.39) this.eqProgress++
      this.equalized = pressure
      this.ears = 0
    }
    this.pinchFrom = pinchAmount(this)
    if (this.e.style === 'pull' && this.pinchFrom === 0) {
      // Leave the hand loading the line free to complete its pull. Keep
      // the same signalling hand if an EQ gesture is extended mid-reach.
      const atPinch = (this.cycle + (0.75 * this.drive) / this.e.period) % 1
      this.pinchSide = this.target - this.d > 4 && atPinch >= 0.406 && atPinch < 0.906 ? -1 : 1
    }
    this.lastEq = this.t
    if (!wasted) this.eqCount++
    this.stress = 0
    this.cue('eq')
    return true
  }
  turn() {
    if (this.brake) return
    if (this.phase === 'down' && !this.sled && this.t < 2.34) {
      // Honour the input as soon as the legs clear the buoy. Interrupting
      // the hip pivot itself swings the broad edge of the blade through it.
      this.turnPending = true
      return
    }
    if (this.phase === 'plate' || (this.phase === 'down' && this.d > 0.8)) {
      if (this.eqLocked) this.fillStop = this.fillEmpty ? 'empty' : 'missed'
      this.turnPending = false
      this.tagQueued = false
      this.tag = this.phase === 'plate'
      if (!this.tag) this.noteStop()
      if (!this.tag && this.code === 'FIM' && this.target - this.d < fimRelease.distance) {
        const { d, v, cycle, armDrive, drive, plantDepth } = this
        this.interruptedPull = { d, v, cycle, armDrive, drive, plantDepth }
      }
      this.turnAt = this.t
      this.stalled = 0
      this.cue(this.tag ? 'tag' : 'turn')
      if (this.earlyTurn && this.v > 0 && this.ears < 1 && !this.eqLocked) {
        // Finish braking inside the remaining pressure and line limits.
        // A compressed window shortens the catch, never awards a tag.
        let limit = Math.exp(this.equalized + this.eqAllowance)
        if (this.deepEvent && this.fillTime == null) limit = Math.min(limit, this.eqLimit)
        if (this.fillTime != null) limit = Math.min(limit, Math.exp(this.fillPeak + this.mouthfill / (compressionDebit + this.thinDebit)))
        const room = Math.min(this.target - this.d, (limit - this.pressure) * 10) - .002
        const duration = Math.min(this.sled ? .24 : .34, 2 * room / this.v)
        if (duration > .01) {
          this.brake = { start: this.d, speed: this.v, duration }
          return
        }
      }
      this.beginAscent()
    } else if (this.phase === 'wall') {
      this.splits.push(Math.round(this.t * 100) / 100)
      this.raceEffort?.leave(this.t, this.energy)
      this.laps++
      this.phase = 'swim'
      this.turnAt = this.t
      this.v = 0
      this.wallTime = 0
      this.cue('turn')
    } else if (this.phase === 'swim' || this.phase === 'static') {
      if (this.progress < this.target) this.noteStop()
      this.surface()
    }
  }
  private noteStop() {
    if (this.warned) noteWarning(this)
    this.turned = { at: this.progress, by: this.stress > 4.5 ? 'eq' : this.gaveInAt != null ? 'urge' :
      this.drifted ? 'drift' : this.returnCue || this.warned?.length ? 'warning' : 'choice' }
    if (!this.warned || !this.fitness) return
    const tenths = (points: number) => Math.round(points * 10) / 10
    this.turned.reserve = tenths(this.energy)
    // A rig that can't lift the diver has no answer.
    if (this.returnCost) this.turned.cost = tenths(this.returnCost)
  }
  private beginAscent() {
    this.brake = undefined
    this.phase = 'up'
    this.turnDepth = this.d
    if (this.code === 'CNF' || this.code === 'FIM') {
      this.turnCycle = this.cycle
      const hands = this.code === 'FIM' ? 2 : 1
      this.catchCycle = Math.ceil(this.cycle * hands) / hands
      // The right hand still holds the rope, so the left takes the next hold.
      if (hands === 2 && this.earlyTurn && this.calm) this.catchCycle = Math.ceil(this.cycle - .5) + .5
    }
    this.v = this.earlyTurn ? Math.min(0, this.v) : this.tag && !this.sled ? 0 : -.62
    this.ears = this.stress = 0
  }
  surface() {
    if (this.phase === 'protocol' || this.finished) return
    this.phase = 'protocol'
    this.finalDrive = this.armDrive ?? this.drive
    this.risen = Math.abs(this.v)
    this.v = 0
    this.drive = 0
    this.haze = this.deepStrain = 0
    this.cue('surface')
    this.recordPoint()
    if (this.raceLimit && this.progress < this.target)
      this.finish('red', 'Surfaced before the finish pad.')
  }
  get surfaceTime() {
    return this.rules.seconds - this.deadline
  }
  get surfaceAccepted() {
    return this.protocol === (this.rules.handOnly ? 2 : 3)
  }
  signal(i: number) {
    if (this.phase !== 'protocol') return
    // Only the first button exists in the hand-only profile. Ignore keys
    // bound to absent controls. Protocol numbers describe the visual pose.
    if (this.rules.handOnly && i !== 0) return
    if (i !== this.protocol) {
      this.finish('red', this.gear.clip && this.clipAt != null && this.protocol === 0
        ? 'The goggles were still on. After Nose clip, press Goggles before Show OK.'
        : 'The surface signals were out of order.')
      return
    }
    this.cue('good')
    if (this.rules.handOnly) this.protocol = 1
    // Keep the face-equipment key active for both independent objects.
    if (this.protocol === 0 && this.gear.clip && this.clipAt == null) {
      this.clipAt = this.deadline
      return
    }
    if (this.protocol === 0) this.maskAt = this.deadline
    if (this.protocol === 1) this.signalAt = this.deadline
    this.protocol++
    if (this.surfaceAccepted) {
      if (this.progress + 0.001 < this.target || (!this.pool && !this.tag))
        this.finish('yellow', this.gaveInAt != null ? this.breathReason :
          this.pool ? 'Surfaced before the target.' :
          this.fillStop === 'empty' ? 'Early turn · Mouthfill depleted. Equalization was unavailable.' :
          this.fillStop === 'missed' ? 'Early turn · No mouthfill charge at the pressure stop.' :
          this.turned?.by === 'eq' ? 'You missed the equalization at ' + this.reached + ', so the diver turned.' :
          'Early turn • no tag returned.')
      else if (this.faults > 0)
        this.finish(
          'yellow',
          this.sta ? 'Missed a judge check.' : 'Pressure limit exceeded in the simulation.',
        )
      else
        this.finish(
          'white',
          this.pool
            ? 'Target complete. All surface signals accepted.'
            : 'Tag returned. All surface signals accepted.',
        )
    }
  }
  finish(card: string, reason: string) {
    if (this.finished) return
    // Keep the last actual speed on an interrupted attempt. The protocol
    // has its own clock and must not overwrite the surfacing pulse.
    if (this.phase !== 'protocol' || this.blackout) this.recordPoint()
    this.phase = 'done'
    this.card = card
    // Everything else on this card follows from the start.
    const lost = this.turned?.by === 'drift' && !this.blackout && !this.intervention &&
      'You did not hold ' + this.e.action + ', so your diver floated back from ' + this.reached + '.'
    this.reason = lost ? lost + (card === 'red' ? ' ' + reason : '') : reason
    this.v = 0
    const { points, score } = scoreDive({ ...this, reached: this.progress, card, tag: !!this.tag })
    this.points = points
    this.score = score
    this.coins =
      card === 'white'
        ? Math.round((120 + this.points * 3 + this.energy) * (this.opts.mode === 'Training' ? 1 : 1.4))
        : card === 'yellow'
          ? Math.min(95, Math.floor(this.points * 2))
          : 0
    this.cue(card)
  }
  // Rounded down, as the logbook does.
  private get reached() {
    return pretty(this.code, this.sta ? Math.floor(this.t) : Math.floor(this.progress * 10) / 10)
  }
  private get breathReason() {
    const missing = 100 - this.entryReserve
    return 'Your diver had to breathe and ' + (this.sta ? 'stopped at ' : this.pool ? 'surfaced at ' : 'turned at ') +
      this.reached + '. ' + (this.target > this.fitness.familiar
        ? pretty(this.code, this.target) + ' is beyond your ' + pretty(this.code, this.fitness.familiar) +
          ' range in ' + this.code + '.'
        : missing >= 10 ? 'The dive started with ' + this.entryReserve + '% reserve.' : saveReserve(this.code))
  }
  // Name what the player can change, if one thing clearly emptied the gauge.
  private get emptyReason() {
    const missing = 100 - this.entryReserve
    if (missing >= 10 && missing >= this.rangeCost) return 'The dive started with ' + this.entryReserve + '% reserve.'
    if (this.rangeCost >= 2)
      return 'The reserve ran out beyond your ' + pretty(this.code, this.fitness.familiar) + ' range in ' + this.code + '.'
    return 'The safety team stopped the dive when the reserve ran out.'
  }
  private recordPoint() {
    // Preserve the original time, position, reserve, pulse and exposure
    // columns. Later fields are optional when reading older logbooks.
    const row = [
      this.t, Math.round(this.d * 100) / 100, Math.round(this.energy * 10) / 10, Math.round(this.bpm),
      Math.round(this.haze * 1000), Math.round(this.deepStrain * 1000),
      Math.round(this.load * 100), Math.round(this.v * 100), phases.indexOf(this.phase),
      Math.round(this.buoyancy * 10), Math.round(this.temperature * 10),
    ]
    if (this.fillTime != null) row.push(this.fillPercent)
    const last = this.trace.at(-1)
    if (Math.abs(last[0] - this.t) < .0001) this.trace[this.trace.length - 1] = row
    else this.trace.push(row)
  }
  // Charge only new metres (or seconds in static). The gradual ramp
  // leaves room to set a new best. Fixed races use their own recovery.
  private rangeToll(from: number, to: number) {
    const f = this.fitness
    if (!f || this.sprint || to <= from || to <= f.familiar) return 0
    const ramp = this.sta ? 30 : this.pool ? 25 : 10
    const rate = this.sta ? .21 : this.pool ? .64 : 1.5
    return (to - from) * rate * smooth(((from + to) / 2 - f.familiar) / ramp)
  }
  private rangeEffort(from: number, to: number) {
    const cost = this.rangeToll(from, to)
    this.rangeCost += cost * this.reserveScale
    return cost
  }
  tick(dt: number, held: boolean, sustained = held) {
    if (this.finished || this.phase === 'ready') return
    this.elapsed += dt
    if (this.phase === 'count') {
      const last = Math.ceil(this.count)
      this.count -= dt
      if (this.count <= 1e-9) {
        this.count = 0
        this.phase = this.sta ? 'static' : this.pool ? 'swim' : 'down'
        this.raceEffort?.leave(0, this.energy)
        this.v = this.pool ? 0 : 1.15
        this.recordPoint()
        this.cue(this.blockStart ? 'horn' : 'top')
      } else if (Math.ceil(this.count) !== last) this.cue('tick')
      return
    }
    if (this.phase === 'protocol') {
      updateVitals(this, dt, 0)
      this.deadline -= dt
      if (this.deadline <= 1e-9) {
        this.deadline = 0
        this.finish('red', 'The ' + this.rules.seconds + '-second surface window expired.')
      }
      return
    }
    if (this.raceLimit) dt = Math.min(dt, this.raceLimit - this.t)
    this.t += dt
    if (this.turnPending && this.t >= 2.34) this.turn()
    if (this.returnCue && this.urgeToTurn(held)) return
    if (this.tagQueued && this.phase === 'plate' && this.atPlateTime >= .11) this.turn()
    const elapsed = turnAge(this)
    const cnf = this.code === 'CNF'
    const noFins = cnf || this.code === 'DNF'
    const opening = this.openingStroke
    const ropeTurn = opening && this.code === 'FIM'
    // With hands resting at the hips, the next movement can be the
    // heel recovery itself. A held input resumes the pull after the snap.
    if (held && this.canTrimKick) {
      this.cycle = Math.round(this.cycle) + .39
      this.trimKick = true
    }
    this.kickReleased = !held
    const fraction = this.cycle % 1
    if (this.trimKick && (fraction >= kickEnd || this.phase !== 'down' || this.braking)) this.trimKick = false
    // A real kick closes the feet after the pull, even if the button
    // has just been released. Don't leave a leg bent through a glide.
    const finishKick = noFins && !opening && !this.settled && fraction > 0 && fraction < kickEnd
    const grip = this.code === 'FIM' ? pullContact(this) : 1
    const request = (held || finishKick) && grip > 0 && !this.automatic && !['plate', 'wall'].includes(this.phase)
    const dropping = !this.pool && !this.sled && !this.braking && this.phase === 'down' && this.b > 0 && this.v > 0.28
    // A fin correction can start immediately with the hands at the thighs.
    // In bifins allow two taps, or a full left-right beat on a held button,
    // before reaching forward. A tap stays powered after the finger lifts.
    const trimming = this.finnedDepth && dropping && this.freefall > 0
    const bifins = this.code === 'CWTB'
    const holdForReach = bifins ? this.e.period : .96
    if (!trimming || (!request && this.drive < .25)) {
      this.trimAt = undefined
      this.trimHold = 0
    } else {
      if (request) this.trimAt ??= this.cycle
      // Only powered strokes can start a reach. The fins can coast past
      // two cycles after the second correction without lifting the hands.
      const repeated = this.trimAt != null && this.cycle - this.trimAt >= (bifins ? 2 : 1)
      if (repeated && (request || !bifins)) this.trimHold = holdForReach
      else if (request && sustained) this.trimHold = (this.trimHold || 0) + dt
      else if (bifins && this.trimHold < holdForReach) this.trimHold = 0
    }
    const lowArms = trimming && (this.trimHold || 0) < holdForReach ||
      this.trimKick || (cnf && dropping && !request && this.freefall >= .94)
    // A change of mind while the arms are folding must first arrest
    // their momentum. The fully streamlined and parked poses already
    // have zero hand velocity at the ends of the eased path.
    const rateOfFold = lowArms || (dropping && !request && this.drive < .25)
      ? 1 / 1.53 : trimming ? -1 / 1.47 : -1 / .89
    this.foldSpeed = this.freefall === 0 || this.freefall === 1
      ? rateOfFold
      : acceleration(this.foldSpeed ?? 0, rateOfFold, dt, 0.084)
    this.freefall = clamp(this.freefall + this.foldSpeed * dt)
    const reloading = this.e.style === 'pull' && this.afterFall > 0
    const active = request && !this.braking && !ropeTurn &&
      (trimming || this.trimKick || this.freefall < (reloading ? .147 : .27))
    const restart = this.settled && active
    if (active) this.settled = false
    // Unroll during the pivot and load the first sweep as the legs
    // extend. Keep the phase continuous even for a mid-stroke early turn.
    const resistance = this.kickLoad
    const release = unfoldKick(elapsed)
    const kick = cnf ? this.kickAccent : resistance * release
    const tempo = this.raceEffort?.cadence ?? (1 + kick * (cnf ? .19 : this.e.style === 'mono' ? 0.64 : 0.78))
    const pivot = cnf ? 1 : 1 - resistance * (1 - release) * smooth(elapsed / 0.42)
    // The coast lasts the same fraction of a cycle for a quick tap.
    this.drive = acceleration(this.drive, active ? 1 : 0, dt, active ? 0.23 / Math.sqrt(tempo) : 0.45 / tempo)
    // The shoulders cannot reverse direction at the instant a player
    // re-presses during recovery. Keep the plant and speed in simulation
    // time, but carry the motion of the hands through that change in load.
    if (this.e.style === 'pull' || this.e.style === 'bare') {
      // Both hands are parked by the thighs during freefall. Let the
      // first catch after it load in time to meet the planted station.
      if (this.freefall > 0.26) this.afterFall = 0.58
      this.afterFall = Math.max(0, (this.afterFall || 0) - dt)
      // Unfold the next pulling arm on the approach to the rope. By
      // the time the kick clock restarts, the palm is already moving.
      const reaching = reloading && request && (this.settled || active)
        ? 0.41 * smooth((0.86 - this.freefall) / 0.59)
        : 0
      this.armMomentum = acceleration(
        this.armMomentum ?? 0,
        Math.max(reaching, this.drive),
        dt,
        0.212 - (reloading ? 0.145 * smooth(this.afterFall / 0.19) : 0),
      )
      const contact = this.e.style === 'bare' ? smooth((this.armMomentum - 0.055) / 0.115) : 1
      this.armDrive = this.armMomentum * contact
    }
    const power = this.drive
    // The first FIM draw must wait for the hand to close around the
    // line. Fin strokes can already start as the legs clear the float.
    const catchAt = this.code === 'FIM' ? 2.13 : 1.75
    const entryRate = this.pool && !this.sta ? this.lanePower
      : !this.sled && this.phase === 'down' ? smooth((this.t - catchAt) / 0.48) : 1
    // The tuck carries momentum from the hand turn. Full fin thrust
    // arrives with the first visible sweep, after the knees open.
    const openingPower = !this.earlyTurn ? 1 : this.sled
      ? smooth((elapsed - .29) / .37) : smooth((elapsed - .83) / .49)
    // Let the arm finish its recovery, but take both thrust and stroke
    // cost off the hand as it leaves the line. Lift and drag still act.
    const motor = ropeTurn ? 0 : grip * openingPower * power * entryRate * (0.45 + 0.55 * pivot)
    let effortPower = motor * (1 + 0.36 * kick)
    // Thrust is quadratic. Moving the legs still costs effort even
    // when the blade is only lightly loaded.
    if (bifins && this.phase === 'down') effortPower *= Math.sqrt(this.flutterLoad)
    if (this.code === 'FIM') {
      // The recovering arm still costs a little effort during the coast.
      effortPower *= (.42 + 1.55 * lineDraw(this)) * pullEffort(this)
    }
    if (cnf) {
      const exertion = opening ? .47 + .94 * turnKick(elapsed)
        : .56 + .91 * cnfPull(fraction) + 1.24 * frogKick(fraction) + .36 * cnfRecovery(fraction)
      effortPower *= exertion
    } else if (this.code === 'DNF') {
      // The hands and feet share the work. The streamline carries
      // no propulsive force and costs less effort than a loaded kick.
      effortPower *= .415 + 1.14 * cnfPull(fraction) + 1.31 * frogKick(fraction) + .32 * cnfRecovery(fraction)
    }
    // Coasting sheds a fraction of accumulated effort. A flat recovery
    // rate used to erase an entire kick on every short release.
    const fatigue = effortPower * (.026 + .006 * (this.gear.flex || 0)) * (1 - .18 * this.technique)
    const recovery = this.fitness && !this.sprint ? this.load * .09 : .058
    this.load = clamp(
      this.load + dt * (fatigue - (1 - motor) * recovery),
      0,
      1,
    )
    // Queue a held/tapped first stroke through entry. The stroke clock
    // starts only when the blade is back in the water.
    const previousCycle = this.cycle
    const pull = this.e.style === 'pull'
    const park = !this.pool || this.e.style === 'bare'
    const carry = this.earlyTurn && this.finnedDepth ? 1 - smooth(elapsed / .42) + openingPower : 1
    const rate = park ? power * carry : Math.min(power * 2, 0.16 + 0.84 * power)
    if (opening) {
      // Re-index while folded. Never spend the opening arm pull while
      // the diver is still inverted or reaching for the tag.
      // With the left hand next, the arm may have most of a cycle to make.
      const unhurried = pull && this.earlyTurn && this.calm
      this.cycle = mix(this.turnCycle, this.catchCycle, unhurried ? smooth((elapsed - .2) / .82) : smooth((elapsed - .60) / .32))
    } else if (pull && !this.settled) {
      // As the body runs past the grip the elbow must follow the water
      // speed. Leave time to glide, shortening the pause against load.
      const f = this.cycle % .5
      const speed = this.up ? -this.v : this.v
      const overrun = clamp(speed - .87, 0, .86)
      const coast = smooth((f - .24) / .065) * (1 - smooth((f - .40) / .08))
      const opposed = opposingLoad(this.up ? this.b : -this.b)
      const runout = .29 * smooth((speed - .42) / .42) * (1 - opposed)
      const pace = 1 + .93 * overrun * (1 - coast) + (.82 * opposed - runout) * coast
      // Let the recovering arm finish reaching through a released stroke.
      // The motor and line load still decay with input. Stop at the next
      // catch without taking a second pull or reassigning the leading hand.
      // Preserve the reaching hand's cadence if Pull is pressed again
      // while it is still returning. Ease out before the next grip.
      const returning = active ? smooth((f - .225) / .061) * (1 - smooth((f - .418) / .082)) : 1
      const recovery = Math.max(rate, returning * smooth((1 - rate) / .65))
      const next = this.cycle + dt * recovery * entryRate * pace * approachRate(this, f) / this.e.period
      this.cycle = active ? next : Math.min(next, Math.ceil(this.cycle * 2) / 2)
    } else if (!this.settled && noFins) {
      const glide = smooth((fraction - kickEnd) / .052)
      const opposed = opposingLoad(this.up ? this.b : -this.b)
      const pace = cnf ? (1 + .105 * opposed) * mix(1, glideRate(kick, opposed), glide) : 1
      const next = this.cycle + dt * rate * entryRate * tempo * pace / this.e.period
      this.cycle = active ? next : Math.min(next, Math.ceil(this.cycle))
    } else if (!this.settled) this.cycle += (dt * rate * entryRate * pivot * tempo) / this.e.period
    if (!active && !this.settled && power < 0.025 && (!pull || this.cycle % .5 === 0)) {
      // At rest, park a breaststroke in extension or the next FIM hand at
      // the catch. A restart must not depend on how long the glide lasted.
      this.settled = true
      if (park && !opening) {
        const hands = pull ? 2 : 1
        this.cycle = Math.ceil(this.cycle * hands) / hands
      }
    }
    if (
      pull &&
      !this.settled && !ropeTurn &&
      // Reaching the next half-cycle with an open hand can leave the
      // swimmer gliding past the old station while drive is still fading.
      // Take a fresh grip as the hand starts moving again.
      (restart || previousCycle === 0 || (this.up && previousCycle === this.catchCycle) ||
        (active && previousCycle % .5 === 0 && this.cycle > previousCycle) ||
        Math.floor(2 * this.cycle) > Math.floor(2 * previousCycle))
    ) {
      // A new hand loads the line at each half-cycle. Keep its catch in
      // metres, independent of changing body speed or pressure stops.
      // After a turn the body keeps rising as the fingers close. Allow for
      // that glide, or the first pull only starts once the hand is at the chest.
      const first = this.up && previousCycle === this.catchCycle
      const glide = !first ? 0 : this.earlyTurn ? clamp(-this.v * .44 - .107, 0, .28) : clamp(-this.v * .8 - .35, 0, .17)
      const nearer = restart || (previousCycle && previousCycle !== this.catchCycle) ? standingCatch(this) : 0
      this.plantDepth = this.up ? this.d - glide + nearer : lastCatch(this, this.d - nearer)
    }
    if (this.sta) {
      this.focus = clamp(this.focus + dt * ((held ? 0.17 : -0.093) + 0.046 * Math.sin(this.t * 0.33)))
      const good = Math.abs(this.focus - 0.5) < 0.19
      if (good) this.quality += dt
      if (this.t >= this.checkAt) {
        this.checkAt += 25
        this.check = 9
        this.cue('eq')
      }
      if (this.check > 0) {
        this.check -= dt
        if (this.check <= 0) {
          this.faults++
          this.timeCost += 6
          this.energy -= 6
          this.cue('warning')
        }
      }
      // In static only the focus component can benefit from equipment.
      const focus = (good ? .125 : .36) * (1 - (this.fitness ? .25 : 1) * (this.gear.eff || 0)) * (1 - .08 * this.technique)
      this.timeCost += dt * focus * this.reserveScale
      const extra = this.rangeEffort(this.t - dt, Math.min(this.t, this.target))
      this.burn = (focus + (dt > 0 ? extra / dt : 0)) * this.reserveScale
      this.energy -= dt * this.burn
      this.watchReserve(dt, this.burn)
      updateVitals(this, dt, 0)
      if (this.t >= this.target) {
        this.t = this.target
        this.surface()
      }
    } else {
      const previous = this.pool ? this.d : this.peakDepth
      const atWall = this.recover
      const riding = this.automatic
      const hauled = this.hauled && this.up
      this.motion(dt, motor, kick)
      if (this.finished) return
      if (this.phase === 'down' && !this.pool && !this.sled && !this.braking)
        this.clipDrop = slideClip(this.clipDrop, this.v, dt)
      this.raceEffort?.step(dt, this.d - previous, motor, atWall, !request)
      if (!this.pool) this.peakDepth = Math.max(this.peakDepth, this.d)
      const lift = this.code === 'NLT' || this.code === 'SKA'
      // The wall impulse costs effort even with the stroke button up.
      const pushing = this.phase === 'swim' && this.pushTime >= 0 && this.pushTime < .4
      const effort = pushing ? .91 : lift ? effortPower * 0.15 : effortPower
      updateExposure(this, dt)
      // A static grip can cost effort without generating any thrust.
      // Fade in as the last stroke dies away, independently of the
      // simulated pressure strain of being late on a deep turn.
      const brace = this.phase === 'plate'
        ? Math.abs(this.braceLoad) * smooth(this.atPlateTime / .8) : 0
      const activity = atWall || this.automatic ? 0 : effort + .32 * brace
      updateVitals(this, dt, activity)
      // Integrated active work survives a final glide, unlike instantaneous
      // load. Neither the freefall nor a tournament credit adds any work.
      this.workSeconds += dt * activity * this.e.cost * (1 + .24 * this.load)
      if (atWall) {
        this.burn = 0
        this.wallTime += dt
        // A race wall restores what was spent in this race. It cannot
        // refill reserve still owed from an earlier attempt.
        const recovered = Math.min(this.entryReserve - this.energy, dt * this.raceEffort.recovery(this.wallTime - dt / 2))
        this.wallCredit += recovered
        this.energy += recovered
      } else {
        const base = this.sprint ? 1.25 : 0.228
        const work = this.automatic
          ? 0.04
          : (0.245 * effort * this.e.cost * (1 + this.load * 0.55) + 0.044 * effort ** 2)
        // A loaded fin costs more to keep driving. This follows the
        // existing effort gauge and decays while the avatar coasts.
        // Moving the arms and legs out of streamline at speed exposes
        // more area to the flow. Charge the extra loaded work above
        // cruising speed. A fast passive descent adds no stroke cost.
        const dragWork = cnf && this.fitness && this.load > .55
          ? .20 * smooth((this.load - .55) / .45) * Math.max(0, this.v ** 2 - 1) : 0
        const overwork = ((this.fitness?.sustained ?? 0) + dragWork) * effort * this.load ** 2
        const stroke = work * (1 - this.technique * 0.2) + overwork +
          (this.raceEffort ? this.raceEffort.surge * effort ** 2 : 0)
        const cold = clamp((23 - this.temperature) / 8)
        const thermal = (this.gear.neoprene || 0) * (0.015 - 0.1 * cold)
        const conditions = 1 + (this.site.current || 0) * .25
        const scale = (1 - (this.gear.eff || 0) + thermal) * conditions
        // Efficiency saves active work. It cannot discount the
        // time spent underwater, even during an unpowered freefall.
        const timeScale = this.fitness ? conditions * (1 + Math.max(0, thermal)) : scale
        // EQ stops and stalled deep turns are accounted for separately.
        // A normal glide and the perception effect itself cost nothing extra.
        const strain = 0.12 * this.tension
        const delay = .78 * this.deepStrain
        const grip = .089 * brace
        // The new depth cost follows the metres actually gained. It applies
        // to freefall, sleds and slipping past a tag. Revisiting the same
        // depth never incurs another charge or increases the scored result.
        const extra = this.rangeEffort(previous, this.progress)
        const metres = this.fitness && !this.pool ? this.peakDepth - previous : 0
        // A carried diver spends more time in the water but does less
        // work per metre. Keep the full elapsed cost, including delays.
        // VWT saves .034 per metre in work, roughly the extra time
        // charge at cruising speed compared with the launch.
        const perMetre = !this.sled ? .30 : this.code === 'VWT' ? .266 : this.code === 'NLT' ? .23 : .14
        const descent = metres > 0 ? metres * (perMetre + this.fitness.deep * smooth((previous + metres / 2 - 42) / 64)) : 0
        this.depthCost += descent * this.reserveScale
        const ease = this.turnEase, spent = dt * ease
        this.strainCost += spent * strain * this.reserveScale
        this.deepCost += spent * delay * this.reserveScale
        this.braceCost += spent * grip * this.reserveScale
        const time = base * timeScale + (this.automatic ? stroke * scale : 0)
        const movement = (this.automatic ? 0 : stroke * scale) + .22 * (this.lane?.penalty || 0)
        this.timeCost += spent * time * this.reserveScale
        this.strokeCost += spent * movement * this.reserveScale
        this.sustainedCost += spent * overwork * scale * this.reserveScale
        this.burn = ((time + movement + strain + delay + grip) * ease +
          (dt > 0 ? (descent + extra) / dt : 0)) * this.reserveScale
        this.energy -= dt * this.burn
        if (this.recover) this.raceEffort.touch(this.t, this.energy)
        this.watchReserve(dt, this.burn - (dt > 0 ? extra / dt * this.reserveScale : 0))
        if (riding) this.rideSeconds += dt
        else if (hauled) this.assistedSeconds += dt
        else if (!pushing && (this.lineGlide || (power < 0.18 && Math.abs(this.v) > 0.46))) this.glide += dt
      }
    }
    if (this.energy <= 0) {
      this.energy = 0
      this.blackout = true
      this.failurePhase = this.phase
      this.finish('red', 'Simulated blackout. ' + this.emptyReason)
    } else if (!grip && this.up && !opening && this.v >= 0 && this.buoyancy <= 0) {
      // No hand is on the line and the diver has run out of upward
      // momentum. Repeating Pull mustn't load an unreachable catch.
      this.intervention = true
      this.failurePhase = this.phase
      this.finish('red', 'Safety team intervention. The diver lost lift after releasing the line. Review Suit & weights before retrying.')
    } else if (this.phase === 'plate' && this.plateRemaining <= 0) {
      this.intervention = true
      this.failurePhase = 'plate'
      this.finish('red', 'Safety team intervention. The diver stayed at the deep plate without turning.')
    }
    // Capture phase changes even if a tag or wall lasts just one tick.
    // The surfacing point also needs the last tick's reserve deduction.
    const last = this.trace.at(-1)
    if (!this.finished && (this.t - last[0] >= 1 - 1e-9 ||
        phases[last[8]] !== this.phase || last[0] === this.t)) this.recordPoint()
    // Settle the last stroke before awarding a finish. Contact on the
    // deadline counts. A swimmer still waiting at a wall also times out.
    if (this.raceLimit && !this.finished) {
      if (this.d >= this.target) this.finish('white', 'Final wall touched. The clock stopped at the pad.')
      else if (this.t >= this.raceLimit - 1e-9)
        this.finish('red', 'Late Finish · ' + clock(this.raceLimit) + ' time limit reached.')
    }
  }
  motion(dt: number, power: number, kick = 0) {
    if (this.phase === 'plate' || this.phase === 'wall') return
    if (this.brake) {
      const { start, speed, duration } = this.brake
      const u = clamp((this.t - this.turnAt) / duration)
      // Integral of 1 - smoothstep. Accept input on any frame without
      // instantly reversing velocity or drifting through a pressure stop.
      this.d = start + speed * duration * u * (1 - u * u * (1 - .5 * u))
      this.v = speed * (1 - smooth(u))
      this.best = Math.max(this.best, this.d)
      if (this.fillTime != null) this.spendFill(Math.log(this.pressure))
      if (u === 1 || this.eqLocked || this.pressureLoad(Math.log(this.pressure)) >= 1) this.beginAscent()
      return
    }
    if (this.blockStart && !this.laps && this.t - dt < block.kick) {
      const start = blockRun(this.t)
      this.d = start.d
      this.v = start.v
      if (this.t <= block.kick) return
      dt = this.t - block.kick
    } else if (this.phase === 'swim' && this.pushTime - dt < .4) {
      // No distance on the clock during the pivot. Integrate the actual
      // extension curve so a short tap can't fire the swimmer off the wall.
      const u = clamp(this.pushTime / .4)
      const peak = this.sprint ? 2.68 : this.laps ? 2.55 : 2.28
      this.v = peak * smooth(u)
      this.d = 50 * this.laps + .4 * peak * u ** 3 * (1 - .5 * u)
      if (this.pushTime <= .4) return
      dt = Math.min(dt, this.pushTime - .4)
    }
    const thrust = this.maxSpeed,
      dir = this.up ? -1 : 1
    let force, resistance
    if (this.code === 'CNF' && power) {
      const f = this.cycle % 1
      const pivot = this.up && turnAge(this) < 1.65
      const catchForce = pivot ? 0 : cnfPull(f)
      const legForce = pivot ? turnKick(turnAge(this)) / this.turnPace : frogKick(f) * (this.trimKick ? .82 : 1)
      // Two distinct accelerations, with no thrust at the hips or in
      // streamline. The opening kick drives out of the tuck. Recovery
      // presents a larger cross-section than either gliding posture.
      // Shortening the glide must not multiply the average force that
      // a diver can sustain against heavy ballast. Account for the time
      // removed from each cycle. The launch is an independent impulse.
      const rate = glideRate(kick, opposingLoad(this.up ? this.b : -this.b))
      const duration = pivot ? 1 : .83 + .17 / rate
      force = power * thrust ** 2 * duration * (2.43 * catchForce * (1 + .21 * kick) +
        (pivot ? 3.52 : 4.03) * legForce * (1 + .42 * kick))
      resistance = .48 + power * (pivot ? .53 :
        .56 * catchForce + .51 * legForce + 1.09 * cnfRecovery(f))
    } else if (this.code === 'DNF') {
      // Acceleration and frontal area follow the limbs. A held input
      // adds neither drag nor thrust once the feet have closed.
      const f = this.cycle % 1
      const press = cnfPull(f), snap = frogKick(f)
      force = power * thrust ** 2 * (2.24 * press + 3.23 * snap)
      resistance = (.29 + power * (.83 * (press + snap) + 1.31 * cnfRecovery(f))) *
        (1 + (this.lane?.penalty || 0))
    } else if (this.code === 'FIM') {
      // Only the arm drawing past a fixed grip supplies thrust. Through
      // the release, reach and glide the swimmer has just drag and lift.
      const draw = lineDraw(this)
      force = power * thrust ** 2 * 3.82 * draw * pullForce(this)
      resistance = .50 + power * (.28 + .76 * draw)
    } else {
      const phi = this.cycle * 2 * Math.PI
      const rhythm = Math.sin(phi * (this.e.style === 'bi' ? 2 : 1))
      // Sharpen the catch as the blade loads. Keep the mean thrust
      // separate from the extra work charged to fatigue and reserve.
      const sweep = kick ? -Math.cos(2 * phi) : 0
      const pulse = 0.24 * rhythm + kick * (this.e.style === 'mono'
        ? 0.22 * sweep : 0.34 * sweep - 0.17 * rhythm)
      force = power * thrust * thrust * (1 + kickThrust * kick) * (1 + pulse)
      // Less frontal area in a glide. Quadratic drag still opposes motion,
      // so the last stroke coasts through neutral and lift builds naturally.
      resistance = this.pool ? 0.92 * (1 + (this.lane?.penalty || 0)) : mix(0.48, 1, power)
      if (this.code === 'CWTB' && this.phase === 'down') {
        force *= this.flutterLoad
        // Draw in the arms and trail both fins to coast. Increasing flow
        // across the two blades eats into the drag saving at higher speeds.
        // No forward impulse here, and no assistance against buoyancy.
        const aligned = smooth(this.freefall) * (1 - power) * (1 - smooth((this.v - .65) / .45))
        resistance -= .14 * aligned
      }
    }
    // Use the actual velocity, including during a backslide. Merely
    // turning around cannot change the direction of the water's force.
    const relative = Math.sqrt(this.v * this.v + this.crossflowSquared)
    const drag = this.v * relative * (1 - (this.gear.glide || 0)) * resistance * (1 + this.looseness)
    let dv = (dir * force + this.b - drag) * 0.74
    // Carry entry momentum through the pike, including a tap-only start.
    if (this.phase === 'down' && !this.automatic && this.t < 1.8) {
      const impulse = 1 - smooth((this.t - 1.05) / 0.75)
      dv = mix(dv, (1.31 - this.v) * 2.9, impulse)
    }
    if (this.automatic) {
      // Once the hands take the rig, balance its submerged weight and
      // the rider's changing lift against drag through the current. VWT
      // trails the fins without driving them on the way down.
      const sink = this.code === 'SKA' ? 1.30 : 1.51
      const fall = sink ** 2 + .38 * this.b - this.v * relative * (1 + this.looseness)
      dv = mix((1.93 - this.v) * 2.7, fall, smooth((this.d - 2.8) / 2))
    }
    if (this.up && this.hauled) {
      // The rider bends the knees on the same cycle as the team haul.
      // For the sled, ramp lift as the bag unfolds and fills in sled.ts.
      const stone = this.code === 'SKA'
      const lift = stone
        ? (1.10 - .16 * this.load) ** 2 * (1 - .4 * Math.sin(2 * Math.PI * this.cycle))
        : 1.56 ** 2 * smooth((turnAge(this) - .7) / 1.1)
      const pull = .38 * this.b - lift - this.v * relative
      // If the launch was aborted at the float the crew still has
      // the short line. Hand over to the rig as on the way down.
      const rig = this.tag ? 1 : smooth((this.turnDepth - 3.5) / 2)
      const recover = (-(stone ? 1.53 : 1.94) - this.v) * 2
      const passive = .74 * (this.b - drag)
      dv = mix(mix(dv, recover, power), mix(passive, pull, power), rig)
    }
    if (this.pool && this.code !== 'DNF') dv += drag * .37 * (1 - power)
    if (this.up && this.earlyTurn && dt > 0 && this.turnDepth - this.d < .85 && turnAge(this) < 1.06 + dt) {
      // The planted hand holds the load until the hips are clear. Then
      // release into lift/drag, leaving the next stroke to the player.
      const age = turnAge(this), step = dt / this.turnPace
      const waits = this.code === 'FIM' && this.calm
      const catchAt = this.sled ? .24 : waits ? .52 : .34
      const duration = this.sled ? .49 : waits ? .54 : .72
      const push = (s: number) => smooth((s - catchAt) / duration)
      const transfer = (push(age) - push(age - step)) / this.turnPace
      dv = dv * smooth((age - catchAt - .1) / (duration - .15)) - (waits ? .44 : .74) * transfer / dt
    }
    if (this.up && this.tag && (this.code === 'FIM' || this.code === 'CNF') && dt > 0) {
      // The planted hand holds the line while the hips swing under it.
      // Transfer that load to upward motion as the shoulders unwind.
      const pivot = turnAge(this), step = dt / this.turnPace
      if (pivot < 1.36 + dt) {
        // In CNF transfer to the opening kick before the feet close.
        const impulse = (t: number) => this.code === 'CNF' ? smooth((t - .58) / .55) : smooth((t - .72) / .5)
        dv = dv * impulse(pivot) - (this.code === 'CNF' ? this.calm ? .7 : .62 : .67) * (impulse(pivot) - impulse(pivot - step)) / dt / this.turnPace
      }
    }
    if (this.up && this.tag && this.finnedDepth) {
      const pivot = turnAge(this), step = dt / this.turnPace
      if (pivot < 1.58 + dt && dt > 0) {
        // The planted hand carries the load while the hips swing below
        // it, then draws the body up. A swimmer who asks for the first kick
        // hauls harder and opens the legs into it. Anyone else gets just the
        // lift and sinks back. Integrate both analytically so a brief frame
        // stall cannot change the push off the rope.
        const given = (f: (t: number) => number) => (f(pivot) - f(pivot - step)) / dt / this.turnPace
        dv = dv * drawUp(pivot) - .595 * given(drawUp) - this.drive * (.10 * given(drawUp) + .32 * given(legDrive))
      }
    }
    const incoming = this.v
    this.v = clamp(incoming + dt * dv, -2.6, this.sprint ? 4 : 2.9)
    if (this.phase === 'down') {
      // Assist handles ordinary EQ taps only. Charging the single
      // mouthfill is an explicit player action, even on a sled.
      const pressure = Math.log(this.pressure)
      if (this.fillTime != null) this.spendFill(pressure)
      this.ears = this.pressureLoad(pressure)
      if (this.ears >= 0.76 && this.assist && !this.eqLocked) this.equalize()
      if (this.ears >= 1) {
        this.tagQueued = false
        this.v = 0
        this.stress += dt
        if (this.stress > 4.5) {
          this.faults++
          this.cue('warning')
          this.turn()
        }
        return
      }
      // A cleared final-step stop is already at the tag. Keep contact
      // for this step even if the avatar would otherwise float back up.
      if (this.d >= this.target) this.v = 0
      if (!this.sled && this.v > 0) {
        // Brake against the support arm as the plate comes into reach.
        // v² = 2as sets a stopping envelope, without imposing a minimum
        // speed on a passive glide or moving through a pressure stop.
        const gap = this.target - this.d
        // Use momentum *before* this frame's propulsion. A strong kick
        // mustn't bypass the brake unless contact is already inevitable.
        if (gap > (incoming - 1.25 * dt) * dt)
          this.v = Math.min(this.v, reachSpeed(gap))
      }
      // A missed start used to pin the athlete upside down at one metre.
      // Give a new stroke time to catch, then carry the drift into a turn.
      if (
        this.v < 0 &&
        this.t > 2.25 &&
        (this.d < 1.66 || (this.v < -0.24 && this.d < 2.55 && this.drive < 0.1))
      ) {
        this.drifted = true
        this.turn()
        return
      }
    }
    this.d += dt * this.v
    const past = this.v > 0 ? Math.max(0, this.d - this.target) / this.v : 0
    // A turn ends the descent. Negative lift can still carry the diver
    // back down, but crossing the early-turn point would bypass every
    // pressure check and give credit for depth gained without EQ.
    if (this.up && !this.tag && this.turnDepth != null && this.d > this.turnDepth) {
      this.d = this.turnDepth
      this.intervention = true
      this.failurePhase = this.phase
      this.finish('red', 'Safety team intervention. The diver sank back to the early turn depth.')
      return
    }
    if (this.phase === 'down' && this.deepEvent) {
      // Resolve the pressure at the new position before accepting input.
      // At an ordinary stop E must clear the gauge before Q can charge.
      // A missed or depleted charge locks both controls.
      this.d = Math.min(this.target, this.d)
      const pressure = Math.log(this.pressure)
      if (this.fillTime != null) this.spendFill(pressure)
      if (this.pressureLoad(pressure) >= 1) {
        this.tagQueued = false
        this.v = 0
        this.ears = 1
        this.best = Math.max(this.best, this.d)
        return
      }
    }
    if (this.phase === 'swim') {
      this.d = clamp(this.d, 0, this.target)
      if (this.d >= this.target) {
        this.surface()
      } else if (this.d >= (this.laps + 1) * 50) {
        this.d = (this.laps + 1) * 50
        this.phase = 'wall'
        this.wallTouch = this.t
        this.touchSpeed = this.v
        if (this.code === 'DNF') {
          this.cycle = Math.ceil(this.cycle)
          this.settled = true
        }
        this.v = 0
        this.cue('tag')
      }
    } else {
      // After tagging, the plate is beside the diver. A failed push-off
      // sinks until the line stop takes the load or the fins meet the floor.
      // The unilateral constraint can arrest a fall but never propel a kick.
      const bottom = this.up && this.tag ? this.bottomDepth : this.target
      this.d = clamp(this.d, 0, bottom)
      if (this.up && this.d >= bottom && this.v > 0) this.v = 0
      if (this.atBottomStop) {
        this.heldAtBottom += dt
        if (this.stopRemaining <= 0) {
          this.intervention = true
          this.failurePhase = this.phase
          this.finish('red', 'Safety team intervention. The diver could not leave the ' + this.rig.stop + '.')
          return
        }
      } else this.heldAtBottom = 0
      if (this.phase === 'down' && this.d >= this.target) {
        this.v = 0
        // The final fraction of a metre can cross an EQ threshold even
        // with charge remaining. Resolve it at contact before awarding
        // the plate. Otherwise an early turn could collect the tag.
        this.ears = this.pressureLoad(Math.log(this.pressure))
        if (this.ears < 1) {
          this.phase = 'plate'
          // Contact came part way through this step.
          this.plateAt = this.t - past
          if (this.finnedDepth) {
            // Both legs are already trailing straight behind the grip.
            // Park here so a powered arrival never spends half a cycle
            // of the first ascent kick during the tag.
            this.cycle = Math.ceil(this.cycle)
            this.settled = true
          }
          this.cue('plate')
        } else this.tagQueued = false
      } else if (this.phase === 'down' && !this.canQueueTag) {
        this.tagQueued = false
      } else if (this.up && this.d <= 0) this.surface()
    }
    if (!this.up) this.best = Math.max(this.best, this.d)
    // A badly mismatched rig can pin a swimmer at a force equilibrium.
    // Detect lack of net progress over multiple full strokes, never a
    // pause, a pressure stop, a turn, or an intentional glide.
    // A heavy rig can also stall against the fading grip near the
    // float. Measure the attempted pull before the hand unloads.
    const requestedPower = this.up && this.code === 'FIM' ? this.drive : power
    if (this.pool || this.sled || requestedPower < 0.85 || this.t - this.turnAt < 1.2 ||
        this.ears >= 1 || (this.phase !== 'down' && !this.up)) {
      this.stalled = 0
    } else {
      const progress = dir * this.d
      if (!this.stalled || progress >= this.lastAdvance + 0.35) {
        this.lastAdvance = progress
        this.stalled = 0
      }
      this.stalled += dt
      if (this.stalled >= 6) {
        this.intervention = true
        this.failurePhase = this.phase
        this.finish('red', 'Safety team intervention. The diver stopped advancing under full effort on the ' +
          (this.up ? 'ascent' : 'descent') + '. Review Suit & weights before retrying.')
      }
    }
  }
}
