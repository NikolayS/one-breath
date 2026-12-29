import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cleanLog, readBackup, writeBackup } from '../src/backup.ts'
import { damagedKey, keepCopy, key, readSave, restoreProfile, saveProfile, trimLogs } from '../src/profile.ts'
import { SharedSave, keptKey } from '../src/tabs.ts'
import { applyRestore, markAfterFailure, planRestore } from '../src/restore.ts'
import { photoKey, readPhoto, savePhoto } from '../src/photos.ts'
import { buy, extendKit, fresh, gear, keepsGain, loadout } from '../src/equipment.ts'
import { Dive, events, range } from '../src/engine.ts'
import { strokeControl } from '../src/glide.ts'
import { Film } from '../src/film.ts'
import { legTimes } from '../src/pace.ts'
import { settleTraining, trainingProfile } from '../src/training.ts'
import { rangeReason } from '../src/training-view.ts'
import { afterDive } from '../src/recovery.ts'
import { sites } from '../src/world.ts'
import { bonusPhotos } from '../src/survey.ts'
import { reserves } from '../src/wildlife.ts'

const json = v => JSON.parse(JSON.stringify(v))
// Swim every discipline and store the same fields as the scorecard, so a
// field that the backup forgets shows up as a difference.
const player = fresh()
player.credits = 50000
for (const id of ['0-1', '1-1', '6-1', '3-2']) assert(buy(player, id))
for (const code of Object.keys(events)) {
  const site = sites[events[code].pool ? 4 : 0], limits = range(code, site.limit)
  const d = new Dive({ code, target: limits[0], site, training: player.training, assist: true,
    perks: loadout(player, events[code], site).perks })
  d.strokes = strokeControl(d)
  const film = new Film()
  d.start()
  for (let i = 0; i < 90 * 900 && !d.finished; i++) {
    if (d.check) d.equalize()
    if (d.phase === 'plate' || (d.phase === 'wall' && (!d.sprint || d.energy > 90))) d.turn()
    if (d.phase === 'protocol') d.signal(d.protocol)
    const held = d.sta ? d.focus < .5 : true
    if (d.strokes) d.strokes.tick(d, 1 / 90, held)
    else d.tick(1 / 90, held)
    film.take(d, d.cycle)
  }
  assert(d.finished, code)
  const log: Record<string, unknown> & { code: string } = {
    race: events[code].pool ? { name: 'Club pace', time: 50, diff: -2, bonus: 0 } : undefined,
    firstPool: 0, lighting: 'Dusk', film: film.frames, weather: { manual: true, water: 27, vis: 30 },
    surface: { clip: d.clipAt, mask: d.maskAt, hand: d.signalAt, voice: null, end: d.deadline },
    kit: d.gear, breath: { ...d.breath, peakUrge: d.peakUrge, minimum: 1 }, peakDepth: d.peakDepth,
    code, system: d.rules.name, target: d.target, site: site.id, card: d.card, points: d.points, score: d.score, credits: 10,
    result: d.progress, when: 1_800_000_000_000, entryReserve: 100, entryLoad: 0, time: d.t, energy: Math.round(d.energy),
    glide: 0, coast: d.strokes?.result(d) ?? undefined, eq: d.eqCount, blackout: d.blackout, intervention: d.intervention,
    mouthfill: d.fillTime ?? undefined, fillFrom: d.fillFrom, fillDepth: d.fillDepth ?? undefined, trace: d.trace,
    cost: { time: d.timeCost, work: d.strokeCost }, splits: d.splits, reason: d.reason, mode: 'Training',
    touches: d.raceEffort?.touches,
    pb: true, bonus: 0, assist: true, headTorch: false, medal: 'Gold · Depth Cup · +400', stamp: true, warned: d.warned,
  }
  log.legs = legTimes(log) || undefined
  log.training = settleTraining(player.training, log, limits)
  log.company = { visit: 2, lead: 1.25, night: 0, season: true, wide: false }
  log.lens = { waited: 4.5, luck: .25 }
  Object.assign(log, { afterDark: 150, share: .5, turnForm: 2, abandoned: false })
  log.turned = { by: 'warning', at: 12.5, reserve: 38.4, cost: 31.2 }
  assert.deepEqual(cleanLog(json(log)), JSON.parse(JSON.stringify(log), (k, v) =>
    k === 'training' && v ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined)) : v), code)
  player.logs.unshift(log)
  player.recovery = afterDive(d)
}
// What an earlier version paid for the first photo stays with it, and so do
// the bonus of gear bought back then and the step that was tried and missed.
player.surveys = { '0-1': { stars: 2, when: 5, depth: 3.1, paid: 180 }, '1-0': { stars: 1, when: 6, depth: 2 } }
player.owned.push('0-24')
player.earlier = keepsGain(player.owned)
assert(player.earlier.includes('0-24') && player.training.steps && player.logs.every(l => l.score))
player.training.steps.CWT = { easy: 1, failed: player.training.best.CWT + 5 }
player.sightings = { '0-1': { when: 5, depth: 3.1, distance: 2 } }
player.podium = { depth: 2 }
player.archVisited = true
player.completed = [0, 1]
const picture = 'data:image/jpeg;base64,AAAA'
const file = writeBackup(player, id => id === '0-1' ? picture : '', 7, 1_800_000_000_000)
const back = readBackup(file)
for (const k of ['credits', 'owned', 'earlier', 'equipped', 'training', 'surveys', 'sightings', 'podium', 'recovery', 'archVisited', 'completed'])
  assert.deepEqual(back.profile[k], json(player[k]), k)
assert.equal(back.profile.logs.length, Object.keys(events).length)
assert.deepEqual(back.photos, [['0-1', picture]])
// The recorded blade and the spare on the buoy can differ from today's kit.
{
  const old = player.logs.find(log => log.code === 'VWT')
  const ascent = { ...player, tune: { vwtMono: 1 } }
  const kit = loadout(ascent, events.VWT).perks
  const copy = readBackup(writeBackup({ ...ascent, logs: [old, { ...old, kit }] }, () => '')).profile
  const [pair, mono] = copy.logs
  assert.equal(copy.tune.vwtMono, 1)
  assert.equal(new Dive({ code: 'VWT', target: 10, perks: pair.kit }).e.style, 'bi')
  assert.equal(new Dive({ code: 'VWT', target: 10, perks: mono.kit }).e.style, 'mono')
  assert.equal(mono.kit.finVariant, kit.finVariant)
  const [legacy, same] = trimLogs([{ ...pair, legs: undefined }, mono], 0, 0)
  assert(!legacy.film && !same.film)
  assert(legacy.legs && same.legs)
  assert.deepEqual(legacy.legs, pair.legs)
  assert.deepEqual(same.legs, mono.legs)
  assert.equal(trimLogs([{ ...pair, legs: undefined, film: [null] }], 0, 0)[0].legs, undefined)
  const upFirst = [pair.film.find(row => row[6] === 2), ...pair.film]
  assert.equal(trimLogs([{ ...pair, legs: undefined, film: upFirst }], 0, 0)[0].legs, undefined)
  for (const g of gear.filter(g => g.s < 2)) {
    const parked = cleanLog({ ...old, kit: { ...old.kit, stowed: {
      id: g.id, finVariant: 7, bifinVariant: 25, finModel: 7, livery: 0xf6da56,
    } } })
    const variant = Number(g.id.split('-')[1])
    assert.deepEqual((parked.kit as any).stowed, { id: g.id, mono: g.s === 1,
      finVariant: g.s ? variant : null, bifinVariant: g.s ? null : variant,
      finModel: g.model, fin: 0xf6da56, livery: 0xf6da56 })
  }
}
assert.deepEqual([back.savedAt, back.skipped, back.rings], [1_800_000_000_000, 0, 7])
const settled = extendKit(restoreProfile(fresh(), back.profile))
assert.equal(settled.credits, player.credits)
assert.deepEqual(settled.training, json(player.training))
assert.deepEqual(settled.earlier, player.earlier)
// A backup from before that has no such list. Its gear is all from back then.
const older = json({ ...player, earlier: undefined })
assert.deepEqual(extendKit(restoreProfile(fresh(), readBackup(writeBackup(older, () => '')).profile)).earlier, player.earlier)
assert(!('score' in cleanLog({ ...json(player.logs[0]), score: { full: 10, faults: 0 } })), 'Points without a word on the tag')
// Every subject in the photo album, including the bonus ones.
const subjects = [...bonusPhotos.map(b => b.key), ...reserves.flatMap((r, z) => r.species.map((_, i) => z + '-' + i))]
const collector = { ...player, logs: [], surveys: Object.fromEntries(subjects.map(id => [id, { stars: 0, when: 5, depth: 3 }])) }
const collected = readBackup(writeBackup(collector, () => picture))
assert.deepEqual([Object.keys(collected.profile.surveys), collected.photos.map(([id]) => id)], [subjects, subjects])
console.log('PASS · Backup round trip for ' + player.logs.length + ' disciplines, gear, training and photos')

// A short first dive in another event still credits the best that opened
// its range. Preserve that explanation for depth, pool and static cards.
for (const [code, target] of [['FIM', 10], ['DYN', 25], ['STA', 30]] as const) {
  const state = fresh()
  state.training = trainingProfile({ xp: 1100, practice: { CWT: 300 }, best: { CWT: 80 } })
  const log = { code, target, result: target, site: events[code].pool ? 4 : 0, card: 'white', energy: 70, time: 30 }
  const training = settleTraining(state.training, log, range(code))
  state.logs = [{ ...log, training }]
  const restored = readBackup(writeBackup(state, () => '')).profile.logs[0].training
  assert.equal(training.carried?.other, code !== 'FIM')
  assert.deepEqual(restored.carried, training.carried, code + ' lost its range source')
  const reason = t => rangeReason(code, { ...t, familiar: t.range })
  assert.match(reason(restored), /80 m CWT best/)
  assert.equal(reason(restored), reason(training))
}
console.log('PASS · Imported scorecards keep the source of their range')

// A setting or dive field added later would vanish from backups unnoticed.
const settings = readBackup(writeBackup({ ...fresh(), race: 'Solo' }, () => '')).profile
for (const k of Object.keys(fresh())) assert(k in settings, 'Backups drop the setting ' + k)
const recorded = readFileSync(new URL('../src/app.ts', import.meta.url), 'utf8').match(/const logData = \{\n([\s\S]*?)\n  \}\n/)[1]
const fields = [...recorded.matchAll(/^    (\w+)[:,]/gm)].map(m => m[1])
const source = readFileSync(new URL('../src/backup.ts', import.meta.url), 'utf8')
assert(fields.length > 30)
for (const k of fields) assert(new RegExp('\\b' + k + '\\b').test(source), 'Backups drop the dive field ' + k)
console.log('PASS · Backups cover every setting and ' + fields.length + ' recorded dive fields')

// Files are shared between people. No markup may reach the page, in any
// field, and a malformed dive must be left out instead of breaking the log.
const evil = '"><img src=x onerror=alert(1)>'
const poison = v => Array.isArray(v) ? v.map(poison) : v && typeof v === 'object'
  ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, poison(x)])) : evil
const base = json(player)
for (const k of Object.keys(base)) {
  const attack = { ...base, [k]: poison(base[k]) }
  let result
  try {
    result = readBackup(JSON.stringify({ app: 'one-breath', version: 1, savedAt: evil, profile: attack, photos: { '0-1': evil } }))
  } catch {
    continue
  }
  assert(!/[<>]/.test(JSON.stringify(result)), k)
  assert.equal(result.photos.length, 0)
}
const good = base.logs.find(l => l.code === 'CWT')
// Older files stored depth only, before pool and static bests could help.
const sourceOf = carried => {
  const log = cleanLog({ ...good, training: { ...good.training, carried } })
  return (log.training as { carried?: unknown }).carried
}
const legacy = { depth: 40, from: 'CWTB', best: 80 }
assert.deepEqual(sourceOf(legacy), legacy)
for (const bad of [{ range: 40, from: evil, best: 80 }, { range: evil, from: 'FIM', best: 80 }, { ...legacy, best: evil }])
  assert.equal(sourceOf(bad), undefined)
let hostile = 0
for (const k of Object.keys(good)) for (const bad of [evil, null, 1e999, -1, {}, [], [[evil]], [[1]], { [evil]: 1 }, { name: evil }]) {
  const log = cleanLog(json({ ...good, [k]: bad }))
  assert(!/[<>]/.test(JSON.stringify(log)), k)
  if (log) assert(sites[log.site as number] && events[log.code as string] && Array.isArray(log.trace))
  hostile++
}
for (const [stars, kept] of [[4, 3], [-1, 0], [1.5, 1], [2, 2]])
  assert.equal(readBackup(JSON.stringify({ app: 'one-breath', version: 1,
    profile: { ...base, surveys: { '0-1': { stars, when: 5, depth: 3 } } } })).profile.surveys['0-1'].stars, kept)
const { cost } = cleanLog(json({ ...good, cost: { ...good.cost, delay: true, atPlate: null } })) as { cost: object }
assert(!('delay' in cost) && !('atPlate' in cost))
assert.equal(cleanLog({ ...good, target: 1e300 }), null)
assert(!('film' in cleanLog({ ...good, film: good.film.map(r => r.map(() => 1e300)) })))
// Splits outlive the film, so they must come back for each pool length.
const swim = base.logs.find(l => l.code === 'DYN')
const splits = { ms: [30000, 32000, 9000], spent: [200, 230, 80], wait: [null, 400, null] }
const lap = legs => cleanLog(json({ ...swim, target: 110, film: undefined, legs }))
assert.deepEqual(legTimes(lap(splits)), splits)
for (const bad of [{ ...splits, wait: undefined }, { ...splits, wait: [null, evil, 1] }, { ...splits, ms: [1, 2] },
  { ...splits, spent: [1, 2, 3, 4] }]) assert(!('legs' in lap(bad)))
assert.deepEqual(cleanLog(json({ ...good, legs: splits })).legs, { ms: splits.ms, spent: splits.spent })
// The first films had 11 columns. See legacyTurn in playback.ts.
const early = { ...good, film: good.film.map(r => r.slice(0, 11)) }
assert.deepEqual(cleanLog(json(early)).film, early.film)
// The warnings in a replay. An empty list says that none came, so a damaged
// one must go completely. Otherwise the card would tell another story.
const heard = [[9.5, 17.2, 1, 55.1], [12.25, 24, 3, 41], [14, 27.9, 4, 28.3]]
const calls = warned => cleanLog(json({ ...good, warned }))
for (const list of [[], heard.slice(0, 1), heard]) assert.deepEqual(calls(list).warned, list)
const instead = (row: number, column: number, value: unknown) =>
  heard.map((w, i) => i === row ? w.map((x, j) => j === column ? value : x) : w)
for (const bad of [undefined, null, {}, evil, [null], [[]], [evil], [...heard, heard[2]], [heard[1], heard[0]], [heard[0], heard[0]],
  heard.map(w => w.slice(0, 3)), heard.map(w => [...w, 1]), { 0: heard[0], length: 1 },
  ...[evil, null, -1, 1e5, [1], '9'].flatMap(x => [0, 1, 2, 3].map(column => instead(1, column, x))),
  instead(1, 2, 0), instead(1, 2, 1.5), instead(1, 2, 99), instead(1, 3, 101), instead(1, 0, 9)])
  assert(!('warned' in calls(bad)), JSON.stringify(bad))
const stopped = turned => cleanLog(json({ ...good, turned })).turned
const overdue = { by: 'warning', at: 27.9, reserve: 12.4, cost: 30.1 }
for (const by of ['eq', 'urge', 'warning', 'drift', 'choice']) assert.deepEqual(stopped({ ...overdue, by }), { ...overdue, by })
assert.deepEqual(stopped({ ...overdue, reserve: 0, cost: undefined, extra: evil, [evil]: 1 }), { by: 'warning', at: 27.9, reserve: 0 })
assert.deepEqual(stopped({ by: 'warning', at: 27.9 }), { by: 'warning', at: 27.9 })
for (const bad of [evil, null, -1, 1e5, {}, [1], '9', true]) {
  assert.deepEqual(stopped({ ...overdue, reserve: bad, cost: bad }), { by: 'warning', at: 27.9 })
  assert.equal(stopped({ ...overdue, at: bad }), undefined)
  assert.equal(stopped({ ...overdue, by: bad }), undefined)
}
assert.deepEqual([1e9, -4, .4].map(snorkel => cleanLog({ ...good, snorkel }).snorkel), [1, 0, .4])
const polluted = readBackup('{"app":"one-breath","version":1,"profile":{"credits":1,"logs":[],"__proto__":{"x":1},"podium":{"__proto__":{"x":1}}}}')
assert.equal((polluted.profile as { x?: number }).x, undefined)
for (const text of ['', '{', 'null', '[]', '{}', '{"credits":5,"logs":[]}', file.slice(0, -9),
  '{"app":"one-breath","version":1}', '{"app":"one-breath","version":1,"profile":{"credits":5}}'])
  assert.throws(() => readBackup(text), /isn’t a One Breath backup/)
assert.throws(() => readBackup(file.replace('"version":1', '"version":2')), /newer version/)
console.log('PASS · ' + hostile + ' altered dive fields, injected markup and unreadable files')

// Damaged saves keep whatever is still readable.
assert.deepEqual(readSave(null), { saved: {}, damaged: false })
for (const text of ['{"credits":9', 'null', '[]', '5']) assert.deepEqual(readSave(text), { saved: {}, damaged: true })
for (const field of ['owned', 'equipped', 'completed', 'logs', 'training', 'audioMix', 'credits', 'site', 'code', 'target']) {
  for (const bad of [null, 'x', {}, -5]) {
    // Two tabs can overspend, so a debt is a real balance.
    if (field === 'credits' && bad === -5) continue
    if (field === 'training' || field === 'audioMix') if (bad && typeof bad === 'object') continue
    const { saved, damaged } = readSave(JSON.stringify({ ...base, [field]: bad }))
    assert(damaged, field)
    const state = extendKit(restoreProfile(fresh(), saved))
    if (field !== 'credits') assert.equal(state.credits, base.credits)
    if (field !== 'logs') assert.equal(state.logs.length, base.logs.length)
  }
}
const partial = readSave(JSON.stringify({ ...base, logs: [null, ...base.logs, { code: 'ZZ' }] }))
assert(partial.damaged && partial.saved.logs.length === base.logs.length)
const intact = readSave(JSON.stringify(base))
assert(!intact.damaged)
assert.deepEqual(intact.saved, base)
const debt = { ...base, credits: -330 }
assert(!readSave(JSON.stringify(debt)).damaged)
assert.equal(readBackup(writeBackup(debt, () => '')).profile.credits, -330)
console.log('PASS · Damaged saves keep readable progress')

// Open tabs join their progress. A restore replaces it instead, and no tab
// may bring the old progress back.
const shared = new Map<string, string>()
const store = () => ({ getItem: (k: string) => shared.get(k) ?? null, setItem: (k: string, v: string) => void shared.set(k, v) })
const openTab = () => {
  const text = store().getItem(key), state = extendKit(restoreProfile(fresh(), readSave(text).saved))
  return { state, save: new SharedSave(state, text, store) }
}
const dived = (when: number) => ({ ...json(good), when, credits: 10, bonus: 0, firstPool: 0, medal: undefined })
const one = openTab(), two = openTab()
two.state.logs.unshift(dived(1))
two.state.credits += 10
assert(two.save.write(two.state) && one.save.read(one.state))
assert.equal(one.state.logs.length, 1)
two.state.target = 25
two.state.logs.unshift(dived(2))
two.state.credits += 10
assert(two.save.write(two.state))
// The other tab's second dive still waits behind an open sheet here.
one.save.read(one.state, true)
assert.equal(one.save.held.length, 1)
assert.deepEqual(readBackup(writeBackup(one.save.whole(one.state), () => '')).profile.logs.map(l => l.when), [2, 1])
const replacement = extendKit(restoreProfile(fresh(), { credits: 77, logs: [dived(9)], restored: 5000, surveys: undefined, owned: [...fresh().owned, '0-24'], earlier: ['0-24'] }))
for (const k of Object.keys(one.state)) delete one.state[k]
Object.assign(one.state, structuredClone(replacement))
one.save.restart(one.state)
shared.set(key, JSON.stringify(replacement))
const progressOf = (s) => [s.credits, s.logs.map(l => l.when), s.restored]
assert(one.save.write(one.state))
assert.deepEqual(progressOf(one.state), [77, [9], 5000], 'Waiting dives came back after a restore')
two.save.read(two.state, true)
assert.equal(two.state.logs.length, 2, 'An open scorecard keeps its list')
// Saving a setting meanwhile must not bring the old dives back either.
two.state.showFPS = true
assert(two.save.write(two.state, true))
assert.deepEqual([...progressOf(JSON.parse(shared.get(key))), JSON.parse(shared.get(key)).showFPS], [77, [9], 5000, true])
assert.equal(two.state.logs.length, 2)
// A backup made now holds the restored progress, not what it replaced.
const exported = readBackup(writeBackup(two.save.whole(two.state), () => '')).profile
assert.deepEqual([exported.credits, exported.logs.map(l => l.when)], [77, [9]])
assert.deepEqual([two.state.logs.length, two.state.restored], [2, undefined])
two.save.read(two.state)
assert.deepEqual([...progressOf(two.state), two.state.target], [77, [9], 5000, 25])
assert.deepEqual(two.state.surveys, {}, 'A free swim in progress needs its album')
assert.deepEqual(two.state.earlier, ['0-24'], 'Restored gear lost its bonus in another tab')
// A sleeping tab that never heard of it saves next.
const asleep = openTab()
assert(one.save.write(Object.assign(one.state, { restored: 6000, credits: 88, logs: [] })))
asleep.state.showFPS = true
assert(asleep.save.write(asleep.state))
assert.deepEqual(progressOf(JSON.parse(shared.get(key))), [88, [], 6000])
// A tab of the version before writes all it knows, without the mark.
shared.set(key, JSON.stringify({ ...fresh(), credits: 5, logs: [dived(1), dived(2)] }))
assert(one.save.write(one.state))
assert.deepEqual(progressOf(JSON.parse(shared.get(key))), [88, [], 6000])
assert.equal(JSON.parse(shared.get(keptKey)).restored, 6000)
console.log('PASS · Every open tab follows a restore')

// Storage with a fixed size, counted the way browsers do.
class Limited implements Storage {
  [name: string]: unknown
  data = new Map<string, string>()
  constructor(public quota: number) {}
  get length() { return this.data.size }
  get used() { return [...this.data].reduce((sum, [k, v]) => sum + k.length + v.length, 0) }
  key(i: number) { return [...this.data.keys()][i] ?? null }
  getItem(k: string) { return this.data.get(k) ?? null }
  removeItem(k: string) { this.data.delete(k) }
  clear() { this.data.clear() }
  setItem(k: string, v: string) {
    const old = this.data.has(k) ? k.length + this.data.get(k).length : 0
    if (this.used - old + k.length + v.length > this.quota)
      throw Object.assign(Error('full'), { name: 'QuotaExceededError' })
    this.data.set(k, v)
  }
}
// The original must survive when a small new save fits but a copy doesn't.
const broken = '{"credits":9,"logs":[' + ' '.repeat(5000)
const tight = new Limited(9000)
tight.setItem(key, broken)
assert(saveProfile(fresh(), (k, text) => new Limited(9000).setItem(k, text)), 'A small profile would fit')
assert(!keepCopy(tight, broken))
assert.equal(tight.getItem(key), broken)
const roomy = new Limited(20000)
assert(keepCopy(roomy, broken) && keepCopy(roomy, broken))
assert(!keepCopy(roomy, broken + '{'), 'An earlier copy must not be replaced')
assert.equal(roomy.getItem(damagedKey), broken)
console.log('PASS · Damaged originals survive full storage')

// Say what a restore leaves out, and change nothing until it is accepted.
const incoming = extendKit(restoreProfile(fresh(), readBackup(file).profile))
const album = (n: number): [string, string][] => Array.from({ length: n }, (_, i) => ['0-' + i, picture + 'A'.repeat(2000)])
const whole = JSON.stringify(incoming).length
const shelf = (quota: number) => {
  const storage = new Limited(quota)
  storage.setItem(key, '{"credits":5}')
  storage.setItem(photoKey('1-1'), picture)
  globalThis.localStorage = storage
  return storage
}
const films = incoming.logs.filter(l => l.film?.length).length
for (const [quota, exact] of [[whole + 20000, true], [whole - 3000, false], [60000, false], [12000, false]] as const) {
  const storage = shelf(quota), untouched = [...storage.data]
  const plan = planRestore(storage, incoming, album(3))
  assert.deepEqual([...storage.data], untouched, 'Planning must not change storage')
  if (!plan) continue
  assert.equal(Object.values(plan.omitted).every(v => !v), exact)
  assert(applyRestore(storage, plan))
  const stored = JSON.parse(storage.getItem(key))
  assert.equal(stored.credits, incoming.credits)
  assert.equal(films - stored.logs.filter(l => l.film?.length).length, plan.omitted.films)
  assert.equal(storage.getItem(photoKey('1-1')), null)
}
assert.equal(planRestore(shelf(900), incoming, []), null)
// Space can disappear between the question and the answer.
const racing = shelf(whole + 20000), kept = [...racing.data]
const late = planRestore(racing, incoming, album(3))
racing.quota = racing.used
const session = picture + 'B'.repeat(800)
assert(!savePhoto('2-1', session))
racing.quota = whole + 3000
assert(!applyRestore(racing, late))
assert.deepEqual([...racing.data].sort(), kept.sort())
assert.deepEqual([readPhoto('1-1'), readPhoto('2-1')], [picture, session], 'Pictures held in memory survive too')
const allowed = racing.setItem
racing.setItem = () => { throw Error('read-only') }
assert(!applyRestore(racing, late))
assert.deepEqual([...racing.data].sort(), kept.sort())
assert.equal(readPhoto('2-1'), session)
racing.setItem = allowed
// A picture that didn't fit in storage lasts until another tab replaces
// that sighting, by a restore or a newer photo.
{
  const full = shelf(1e8), mark = (when: number) => ({ stars: 1, when, depth: 2 })
  full.quota = full.used
  assert(!savePhoto('1-1', session) && !savePhoto('2-1', session))
  full.quota = 1e8
  const viewer = extendKit(restoreProfile(fresh(), { surveys: { '1-1': mark(5), '2-1': mark(5) } })), tab = new SharedSave(viewer, null, () => full)
  const follow = (change: object) => {
    full.setItem(key, JSON.stringify({ ...viewer, ...change }))
    assert(tab.read(viewer))
  }
  follow({ surveys: { '1-1': mark(6), '2-1': mark(5) } })
  assert.deepEqual([readPhoto('1-1'), readPhoto('2-1')], [picture, session])
  follow({ restored: 3, surveys: {} })
  assert.equal(readPhoto('2-1'), '')
}
// Other tabs read the profile the moment it is written. After a failed
// restore they must end up with the original, or never see the backup.
const original = extendKit(restoreProfile(fresh(), { credits: 777, restored: 1000 }))
const backup = { ...incoming, restored: 2000 }
for (const [label, before] of [['smaller', JSON.stringify(original)], ['none', null],
  ['larger', JSON.stringify({ ...original, note: 'x'.repeat(JSON.stringify(backup).length) })]] as const) {
  const storage = shelf(1e8)
  if (before === null) storage.removeItem(key)
  else storage.setItem(key, before)
  const other = structuredClone(original), tab = new SharedSave(other, before, () => storage), seen: number[] = []
  const plan = planRestore(storage, backup as typeof incoming, album(3))
  const write = storage.setItem
  storage.setItem = function (k: string, v: string) {
    if (k === photoKey('0-2')) throw Error('full')
    write.call(this, k, v)
    if (k === key) {
      tab.read(other)
      seen.push(other.credits)
    }
  }
  assert(!applyRestore(storage, plan), label)
  assert.equal(other.credits, 777, label)
  assert.equal(seen.includes(incoming.credits), label === 'larger', label)
  const kept = storage.getItem(key)
  if (before === null) assert.equal(kept, null)
  else assert.deepEqual({ ...JSON.parse(kept), restored: 0 }, { ...JSON.parse(before), restored: 0 })
  assert.equal(readPhoto('1-1'), picture)
  // A dive saved elsewhere after the failure still reaches the first tab.
  const local = { ...structuredClone(original), restored: markAfterFailure(storage, 2000, original.restored) }
  const after = new SharedSave(local, storage.getItem(key), () => storage)
  storage.setItem = write
  other.logs.unshift(dived(7))
  assert(tab.write(other) && after.read(local), label)
  assert.equal(local.logs.length, 1, label)
}
console.log('PASS · Restores announce omissions and leave the old save intact on failure')
