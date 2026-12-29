// A backup file can come from anyone. Log text is placed in the page and
// frames drive the replay, so rebuild every field from a known shape and
// drop whatever doesn't fit. Replay code walks through recorded distances
// one metre at a time, so limit those too. Nothing here touches storage or the DOM.
import { events, clamp } from './engine.ts'
import { sites, tour } from './world.ts'
import { bladeKit, gear, noted, slots } from './equipment.ts'
import { trainingProfile } from './training.ts'
import { isPhoto } from './photos.ts'
import { cleanWarnings } from './warnings.ts'
import type { PlayerState } from './equipment.ts'

const app = 'one-breath', version = 1
export const maxBackup = 64 * 1024 * 1024
type Loose = Record<string, unknown>
const record = (v: unknown): Loose => v && typeof v === 'object' && !Array.isArray(v) ? v as Loose : null
const list = (v: unknown): unknown[] => Array.isArray(v) ? v : []
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const count = (v: unknown, max = 1e9) => finite(v) ? Math.min(max, Math.max(0, Math.floor(v))) : 0
const text = (v: unknown) => typeof v === 'string' ? v.replace(/[<>&"'`]/g, '').slice(0, 200) : ''
const oneOf = (v: unknown, choices: readonly string[]) => choices.includes(v as string) ? v as string : undefined

// Keep numbers only, except in the few fields that also hold true, false or
// null. Without all of its required numbers a panel can't be drawn, so omit
// it entirely.
function numbers(v: unknown, required: string[] = [], switches: string[] = []) {
  const source = record(v)
  if (!source || !required.every(k => finite(source[k]))) return undefined
  return Object.fromEntries(Object.entries(source).filter(([k, x]) =>
    /^\w+$/.test(k) && k !== '__proto__' && (finite(x) || (switches.includes(k) && (x === null || typeof x === 'boolean')))))
}
const numeric = (v: unknown, size = 0) =>
  Array.isArray(v) && v.length >= size && v.every(finite) ? v as number[] : undefined
function rows(v: unknown, size: number, gaps = false) {
  const table = list(v)
  const ok = table.every(r => Array.isArray(r) && r.length >= size &&
    r.every((x, i) => (finite(x) && Math.abs(x) <= 1e7) || (gaps && i >= size && x === null)))
  return ok ? table as number[][] : []
}

// What a dive did for training, including the depth it opened up elsewhere.
const event = (v: unknown) => typeof v === 'string' && Object.hasOwn(events, v)
function progress(v: unknown) {
  const kept: Loose = numbers(v, ['from', 'level', 'gain', 'xp', 'practice'])
  if (!kept) return undefined
  const { helps, carried, opens } = record(v)
  if (Array.isArray(helps)) kept.helps = helps.filter(h => Array.isArray(h) && h.length === 2 && event(h[0]) && finite(h[1]))
  // Early scorecards recorded only the depth carried from another event.
  const source = record(carried)
  if (source && event(source.from) && finite(source.best)) {
    const { from, best, range, other, depth } = source
    if (finite(range)) kept.carried = { from, best, range, other: other === true }
    else if (finite(depth)) kept.carried = { from, best, depth }
  }
  const step = numbers(opens, ['target', 'left', 'easy', 'failed'])
  if (step) kept.opens = step
  return kept
}

const flags = ['pb', 'headTorch', 'stamp', 'assist', 'blackout', 'intervention', 'abandoned']
const amounts = ['points', 'credits', 'when', 'energy', 'entryReserve', 'entryLoad', 'glide', 'eq', 'bonus',
  'firstPool', 'peakDepth', 'fillDepth', 'fillFrom', 'fillLeft', 'fillShort', 'mouthfill', 'rest', 'snorkel', 'afterDark', 'share', 'turnForm',
  'rideSeconds', 'assistedSeconds']
export function cleanLog(v: unknown) {
  const l = record(v)
  if (!l || typeof l.code !== 'string' || !Object.hasOwn(events, l.code) || !sites[l.site as number] || !finite(l.site) ||
    !oneOf(l.card, ['white', 'yellow', 'red']) || ![l.target, l.result, l.time].every(x => finite(x) && x >= 0 && x <= 1e4)) return null
  const log: Loose = {
    code: l.code, site: l.site, card: l.card, target: l.target, result: l.result, time: l.time,
    points: 0, credits: 0, energy: 0, when: 0, reason: text(l.reason),
    mode: oneOf(l.mode, ['Training', 'Competition', 'World tour']) ?? 'Training',
    system: oneOf(l.system, ['AIDA', 'CMAS']) ?? 'AIDA', trace: rows(l.trace, 3),
  }
  for (const k of flags) if (typeof l[k] === 'boolean') log[k] = l[k]
  for (const k of amounts) if (finite(l[k])) log[k] = l[k]
  // Portions of a posture. The snorkel's also sets the length of a replay.
  for (const k of ['rest', 'snorkel']) if (k in log) log[k] = clamp(log[k] as number)
  const optional: Loose = {
    lighting: oneOf(l.lighting, ['Daylight', 'Dusk', 'Low light']),
    fillStop: oneOf(l.fillStop, ['empty', 'missed']),
    medal: text(l.medal) || undefined,
    breath: numbers(l.breath, ['start', 'capacity', 'minimum', 'peakUrge']),
    cost: numbers(l.cost),
    // Null marks a skipped gesture.
    surface: numbers(l.surface, [], ['clip', 'mask', 'hand', 'voice', 'end']),
    kit: numbers(l.kit, [], ['finVariant', 'bifinVariant', 'collar', 'clip', 'clipModel']),
    weather: numbers(l.weather, [], ['manual', 'observed', 'model']),
    training: progress(l.training),
    // Which divers were out, so a replay meets the same ones.
    lens: numbers(l.lens, ['waited', 'luck']),
    company: numbers(l.company, ['visit'], ['season', 'wide']),
    splits: numeric(l.splits),
    touches: numeric(l.touches),
  }
  // The first films had 11 columns, and replays still accept them.
  const film = rows(l.film, 11, true)
  if (film.length) optional.film = film
  // Where the points came from. Older dives only have the total.
  const score = numbers(l.score, ['full', 'faults'], ['tag'])
  if (typeof score?.tag === 'boolean') optional.score = score
  // An empty list says that no warning came, so a damaged one is left out.
  optional.warned = cleanWarnings(l)
  const turned = record(l.turned), by = oneOf(turned?.by, ['eq', 'urge', 'warning', 'drift', 'choice'])
  const measured = (v: unknown): v is number => finite(v) && v >= 0 && v <= 1e4
  if (by && measured(turned.at)) {
    // The reserve then and the cost of the way back. Older dives have neither.
    const known = ['reserve', 'cost'].filter(k => measured(turned[k])).map(k => [k, turned[k]])
    optional.turned = { by, at: turned.at, ...Object.fromEntries(known) }
  }
  const coast = numbers(l.coast, ['metres', 'start', 'end', 'level', 'bonus'])
  const marks = numeric(record(l.coast)?.marks, 3)
  if (coast && marks) optional.coast = { ...coast, marks }
  const race = numbers(l.race, ['time', 'diff', 'bonus'])
  if (race) optional.race = { ...race, name: text(record(l.race).name) }
  // A pool dive has a split for each length, and null where the wait at a
  // wall is unknown. Any other dive has three: down, at the plate and up.
  const legs = record(l.legs), pool = !!events[l.code].pool
  const parts = pool ? Math.ceil(l.target as number / 50) : 3
  const ms = numeric(legs?.ms), spent = numeric(legs?.spent), wait = list(legs?.wait)
  if (ms?.length === parts && spent?.length === parts &&
    (!pool || (wait.length === parts && wait.every(x => x === null || finite(x)))))
    optional.legs = pool ? { ms, spent, wait } : { ms, spent }
  const stowed = record(record(l.kit)?.stowed)
  // Derive the blade from the stored slot. Earlier exports dropped the
  // boolean and rendered a parked monofin as two separate fins.
  const parked = stowed && gear.find(g => g.id === stowed.id && g.s < 2)
  if (optional.kit && parked) {
    const blade = bladeKit(parked)
    // Earlier exports may omit the variant. The actual item ID wins over
    // a missing or contradictory model, even when both used the same tier.
    const accent = finite(stowed.livery) ? stowed.livery : undefined
    ;(optional.kit as Loose).stowed = { ...numbers(stowed), ...blade,
      fin: accent || blade.fin, id: parked.id, mono: parked.s === 1 }
  }
  // The scorecard shows these three together. Older dives have none of them.
  const kit = optional.kit as Loose
  if (kit && !['suitMm', 'beltKg', 'neckKg'].every(k => finite(kit[k]))) delete kit.suitMm
  for (const [k, value] of Object.entries(optional)) if (value !== undefined) log[k] = value
  return log
}

// One entry per survey subject, such as "2-1", or bonus photo, "3-munk".
function subjects(v: unknown, required: string[]) {
  const kept: Loose = {}
  for (const [id, entry] of Object.entries(record(v) || {})) {
    const row = /^\d{1,2}-[a-z\d]{1,16}$/.test(id) && numbers(entry, required)
    if (row) kept[id] = row
  }
  return kept
}

function cleanProfile(v: Loose) {
  const known = (id: unknown): id is string => gear.some(g => g.id === id)
  const logs = list(v.logs).map(cleanLog).filter(Boolean)
  const profile: Loose = {
    // Below zero after two tabs spent the same credits.
    credits: Math.sign(v.credits as number) * count(Math.abs(v.credits as number)) || 0,
    owned: [...new Set(list(v.owned).filter(known))],
    equipped: slots.map((_, i) => known(list(v.equipped)[i]) ? list(v.equipped)[i] : i + '-0'),
    completed: [...new Set(list(v.completed).filter(id => tour.some(stage => stage.id === id)))],
    logs,
    surveys: Object.fromEntries(Object.entries(subjects(v.surveys, ['stars', 'when', 'depth']))
      .map(([id, mark]) => [id, { ...(mark as Loose), stars: count((mark as Loose).stars, 3) }])),
    sightings: subjects(v.sightings, ['when', 'depth', 'distance']),
    podium: numbers(v.podium) ?? {},
    audioMix: Object.fromEntries(Object.entries(record(v.audioMix) || {})
      .filter(([k, x]) => /^[a-z]+$/i.test(k) && typeof x === 'boolean')),
    mode: 'Training', tour: -1,
  }
  // Leave these out when missing so the game's defaults apply. Without a list
  // of earlier gear the game works out which of it keeps its old bonus.
  const optional: Loose = {
    // The first versions had no training. The game gives such a save a
    // playable goal, but only if it can still tell.
    training: record(v.training) || logs.some(l => l.training)
      ? trainingProfile(record(v.training) || {}, logs as Parameters<typeof trainingProfile>[1]) : undefined,
    earlier: Array.isArray(v.earlier) ? [...new Set(v.earlier.filter(known))] : undefined,
    tune: numbers(v.tune), recovery: numbers(v.recovery, ['since', 'seconds', 'deficit']),
    system: oneOf(v.system, ['AIDA', 'CMAS']), quality: oneOf(v.quality, ['Auto', 'High', 'Balanced', 'Low']),
    lighting: oneOf(v.lighting, ['Daylight', 'Dusk', 'Low light']),
    race: oneOf(v.race, ['Solo', 'Club pace', 'Pro pace', 'My fastest replay']),
    view: [0, 1, 2, 3].includes(v.view as number) ? v.view : undefined,
  }
  // What each item cost. Older files don't have it.
  const spent = record(v.spent) as Record<string, number>, priced = (profile.owned as string[]).filter(id => noted({ spent }, id) !== undefined)
  if (priced.length) optional.spent = Object.fromEntries(priced.map(id => [id, count(spent[id])]))
  for (const k of ['rate', 'alarm', 'surveyDay']) if (finite(v[k])) optional[k] = v[k]
  for (const k of ['sound', 'headTorch', 'soundChosen', 'rateChosen', 'showFPS', 'paceMarker', 'assist', 'motion', 'contrast', 'archVisited', 'guided'])
    if (typeof v[k] === 'boolean') optional[k] = v[k]
  const site = finite(v.site) && sites[v.site], event = typeof v.code === 'string' && Object.hasOwn(events, v.code) && events[v.code]
  if (site && event && !!site.pool === !!event.pool && finite(v.target) && v.target > 0)
    Object.assign(optional, { site: v.site, code: v.code, target: v.target })
  for (const [k, value] of Object.entries(optional)) if (value !== undefined) profile[k] = value
  return profile as PlayerState
}

export function writeBackup(state: PlayerState, photo: (id: string) => string, rings?: number, now = Date.now()) {
  const photos: Record<string, string> = {}
  for (const id of Object.keys(state.surveys || {})) {
    const picture = photo(id)
    if (picture) photos[id] = picture
  }
  return JSON.stringify({ app, version, savedAt: now, profile: state, photos, rings })
}

export function readBackup(json: string) {
  let file: Loose
  try {
    file = record(JSON.parse(json))
  } catch {}
  const profile = record(file?.profile)
  if (file?.app !== app || !profile || !Array.isArray(profile.logs) || !finite(profile.credits))
    throw Error('This isn’t a One Breath backup, or the file is incomplete.')
  if (!finite(file.version) || file.version > version)
    throw Error('This backup comes from a newer version of the game. Reload the page and try again.')
  const clean = cleanProfile(profile)
  const photos = Object.entries(record(file.photos) || {}).filter((entry): entry is [string, string] =>
    Object.hasOwn(clean.surveys, entry[0]) && isPhoto(entry[1]))
  // The best run of bubble rings, which older files don't have.
  const rings = finite(file.rings) ? count(file.rings, 1000) : undefined
  return { profile: clean, photos, rings, savedAt: count(file.savedAt, 8e15), skipped: profile.logs.length - clean.logs.length }
}
