// Progress from the old address joins the progress here. Nothing counts
// twice, nothing here is lost, and looking at a file changes nothing.
import assert from 'node:assert/strict'
import { readBackup, writeBackup } from '../src/backup.ts'
import { hasProgress, joinBackup } from '../src/bring.ts'
import { key, readSave, restoreProfile } from '../src/profile.ts'
import { applyRestore, markAfterFailure, planRestore } from '../src/restore.ts'
import { SharedSave } from '../src/tabs.ts'
import { photoKey, readPhoto, savePhoto } from '../src/photos.ts'
import { buy, extendKit, fresh, gear, noteSpent } from '../src/equipment.ts'
import { pots } from '../src/cups.ts'
import type { PlayerState } from '../src/equipment.ts'

const dive = (target: number, when: number, more = {}) => ({
  code: 'CWTB', site: 0, card: 'white', target, result: target, time: 40, points: target, credits: 10, energy: 60,
  when, reason: 'Clean dive', mode: 'Training', system: 'AIDA', trace: [[0, 0, 100], [20, target, 80], [40, 0, 60]], ...more,
})
const player = (saved: object = {}): PlayerState => extendKit(restoreProfile(fresh(), structuredClone(saved)))
const jpeg = (letter: string) => 'data:image/jpeg;base64,' + letter.repeat(400)
const mark = (stars: number, when: number) => ({ stars, when, depth: 2 })
const none = () => ''
const file = (s: PlayerState, photos: Record<string, string> = {}, rings?: number) =>
  readBackup(writeBackup(s, id => photos[id] || '', rings, 1_800_000_000_000))
const whens = (s: PlayerState) => s.logs.map(l => l.when)

// Two separate careers. Each started with the same 1,250 credits.
const old = player({ credits: 1250 + 30, logs: [dive(14, 300), dive(12, 200), dive(10, 100)],
  training: { xp: 60, practice: { CWTB: 30 }, best: { CWTB: 14 } }, surveys: { '0-1': mark(2, 50), '0-2': mark(1, 60) }, podium: { depth: 1 } })
old.credits += 3 * 90 + pots[0]
assert(buy(old, '1-1'))
const price = gear.find(g => g.id === '1-1').price
const here = player({ credits: 1250 + 10 + 3 * 90, logs: [dive(11, 9000)], training: { xp: 20, practice: { CWTB: 10 }, best: { CWTB: 11 } },
  surveys: { '0-1': mark(3, 9100) }, showFPS: true, quality: 'Low', sound: false, soundChosen: true, target: 15 })
const before = structuredClone(here)
const album = { '0-1': jpeg('H') }, theirs = { '0-1': jpeg('O'), '0-2': jpeg('P') }
const both = joinBackup(here, file(old, theirs, 9), id => album[id] || '', 4)
assert.deepEqual(here, before, 'A preview must not change the progress here')
assert.deepEqual(whens(both.profile), [9000, 300, 200, 100])
assert(both.profile.owned.includes('1-1'))
assert.equal(both.profile.equipped[1], '1-1', 'Gear that is new here is put on')
assert.deepEqual([both.profile.training.best.CWTB, both.profile.podium.depth], [14, 1])
assert(both.profile.training.xp >= 60)
assert.deepEqual([both.profile.showFPS, both.profile.quality, both.profile.sound, both.profile.target], [true, 'Low', false, 15])
// The better photo wins, with its own picture. The other subject comes along.
assert.deepEqual([both.profile.surveys['0-1'].stars, both.profile.surveys['0-2'].stars], [3, 1])
assert.deepEqual(both.photos, [['0-1', jpeg('H')], ['0-2', jpeg('P')]])
assert.equal(both.rings, 9)
// One start, four dives, three stars and one, the first cup, less the gear.
assert.equal(both.profile.credits, 1250 + 40 + 4 * 90 + pots[0] - price)
console.log('PASS · Two careers join with one start, every dive, photo and purchase once')

// The same file again, and one that already includes this progress.
const again = joinBackup(both.profile, file(old, theirs, 9), id => new Map(both.photos).get(id), both.rings)
assert.deepEqual([again.profile.credits, whens(again.profile), again.photos], [both.profile.credits, whens(both.profile), both.photos])
const own = joinBackup(here, file(here, album), id => album[id] || '')
assert.deepEqual([own.profile.credits, own.profile.logs.length, own.profile.training.xp], [here.credits, 1, here.training.xp])
// Kit worn here stays when both own it.
const dressed = player({ ...structuredClone(old), equipped: player().equipped, logs: [dive(9, 9500)] })
assert.equal(joinBackup(dressed, file(old), none).profile.equipped[1], '1-0')
// A save that was itself restored still takes the file in, and keeps its
// mark, so that other open tabs join too.
const marked = joinBackup(player({ ...structuredClone(here), restored: 7000 }), file(old), none).profile
assert.deepEqual([marked.restored, marked.logs.length], [7000, 4])
// Both spent the start. It pays only once, so nobody ends up in debt or with
// gear for free. What is here stays, and gear of the file goes back.
const first = player(), second = player()
assert(buy(first, '1-1') && buy(second, '3-1'))
const cost = (s: PlayerState) => s.owned.reduce((sum, id) => sum + (gear.find(g => g.id === id)?.price || 0), 0)
for (const [mine, other, stays, back] of [[first, second, '1-1', '3-1'], [second, first, '3-1', '1-1']] as const)
  // Also if only the file knows when its gear was bought.
  for (const bought of [mine.bought, undefined]) {
    const spent = joinBackup({ ...mine, bought }, file(other), none)
    assert.deepEqual([spent.returned, spent.profile.credits + cost(spent.profile)], [[back], 1250])
    assert(spent.profile.credits >= 0 && spent.profile.owned.includes(stays) && !spent.profile.owned.includes(back))
    assert.deepEqual(spent.profile.equipped, mine.equipped)
    const twice = joinBackup(spent.profile, file(other), none).profile
    assert.deepEqual([twice.credits, twice.owned], [spent.profile.credits, spent.profile.owned])
  }
// With credits for both, both stay and both are paid.
const rich = joinBackup(player({ ...structuredClone(first), credits: first.credits + 5000, logs: [dive(9, 1, { credits: 5000 })] }), file(second), none)
assert.deepEqual([rich.returned, rich.profile.credits + cost(rich.profile)], [[], 6250])
assert(rich.profile.owned.includes('1-1') && rich.profile.owned.includes('3-1'))
// A debt that two tabs ran up is settled, not carried along or forgiven.
const debt = { ...player(first), credits: 100 - price }
const cleared = joinBackup(debt, file(debt), none)
assert.deepEqual([cleared.profile.credits, cleared.returned], [100, ['1-1']])
assert.deepEqual([player(), old, player({ surveys: { '0-1': mark(1, 1) } }), first].map(hasProgress), [false, true, true, true])
console.log('PASS · The same file can come twice, with no debt and no free gear')

// A photo from the first versions paid 90 for its one star, and its mark says
// nothing about that. The file comes twice, after a reload, and after a restore
// of what was joined. The photo is there once and paid once.
const pioneerFile = () => readBackup(JSON.stringify({ app: 'one-breath', version: 1, savedAt: 1, photos: { '0-0': jpeg('L') },
  profile: { credits: 1250 + 10 + 90, logs: [dive(12, 200)], surveys: { '0-0': mark(1, 1) } } }))
const reload = (s: PlayerState) => player(JSON.parse(JSON.stringify(s)))
// Here without the photo, with it at today's pay, and with a better one.
for (const [mine, more] of [[undefined, 90], [{ ...mark(1, 7), paid: 20 }, 70], [{ ...mark(3, 7), paid: 130 }, 0]] as const) {
  const begun = player({ credits: 1250 + (mine?.paid || 0), surveys: mine && { '0-0': mine } })
  let round = joinBackup(begun, pioneerFile(), () => mine ? jpeg('M') : '')
  const total = begun.credits + 10 + more
  for (let i = 0; i < 4; i++) {
    const { profile, photos } = round, how = 'Round ' + i + ', photo here: ' + mine?.stars
    assert.equal(profile.credits, total, how)
    assert.deepEqual([Object.keys(profile.surveys), photos.length, profile.logs.length], [['0-0'], 1, 1], how)
    if (i || mine) assert.equal(profile.surveys['0-0'].paid, Math.max(90, mine?.paid || 0), how)
    // The second round comes after a restore of all of it, the others after a reload.
    const now = i === 1 ? player(file(profile, { '0-0': photos[0][1] }).profile) : reload(profile)
    round = joinBackup(now, pioneerFile(), () => photos[0][1])
  }
}
// What gear cost goes along in a file, also if today's price is another one.
{
  const buyer = player({ credits: 3000 }), item = gear.find(g => g.id === '1-1')
  assert(buy(buyer, '1-1'))
  item.price -= 300
  try {
    const { profile } = file(buyer), empty = joinBackup(player(), file(buyer), none).profile
    assert.deepEqual([profile.spent, empty.spent, empty.credits], [{ '1-1': price }, { '1-1': price }, 3000 - price])
    assert.deepEqual(joinBackup(empty, file(buyer), none).profile.credits, 3000 - price)
    for (const evil of ['1', -5, null, {}, 1e999]) assert.equal(readBackup(JSON.stringify({ app: 'one-breath', version: 1, savedAt: 1, photos: {},
      profile: { ...buyer, spent: { '1-1': evil, x: 1 } } })).profile.spent, undefined, 'Not a price: ' + evil)
  } finally { item.price = price }
}
console.log('PASS · A photo of the first versions and the price of gear count once, however often a file comes')

// The first published version had no training, a silent default and films
// with 11 columns. Every dive counts, and the next goal is within reach.
const film = Array.from({ length: 30 }, (_, i) => [i * 50, 100, 0, 900, 0, 0, i < 15 ? 0 : 2, 0, 0, i * 5, 1])
const { training: _, guided: __, ...early } = fresh()
const pioneer = { ...early, credits: 2400, target: 60, sound: false, rate: 2, tour: 3, mode: 'World tour', completed: [0],
  owned: [...early.equipped, '1-1'], logs: [dive(60, 5, { film, glide: 0, eq: 4, splits: [], pb: true, bonus: 0, assist: false, system: undefined })] }
const raw = JSON.stringify({ app: 'one-breath', version: 1, savedAt: 1, profile: pioneer, photos: {} })
const veteran = extendKit(restoreProfile(fresh(), readBackup(raw).profile)), direct = player(pioneer)
for (const k of ['credits', 'target', 'tour', 'mode', 'rate', 'sound', 'owned', 'completed', 'training'])
  assert.deepEqual(veteran[k], direct[k], 'The first version restores like it opened: ' + k)
assert(veteran.target < 60)
assert.deepEqual(veteran.logs[0].film, film)
assert.deepEqual(whens(joinBackup(here, readBackup(raw), none).profile), [9000, 5])
console.log('PASS · A save of the first published version comes over')

// Storage with a fixed size.
class Shelf implements Storage {
  [name: string]: unknown
  data = new Map<string, string>()
  constructor(public quota = 1e8) {}
  get length() { return this.data.size }
  get used() { return [...this.data].reduce((sum, [k, v]) => sum + k.length + v.length, 0) }
  key(i: number) { return [...this.data.keys()][i] ?? null }
  getItem(k: string) { return this.data.get(k) ?? null }
  removeItem(k: string) { this.data.delete(k) }
  clear() { this.data.clear() }
  setItem(k: string, v: string) {
    const was = this.data.has(k) ? k.length + this.data.get(k).length : 0
    if (this.used - was + k.length + v.length > this.quota) throw Object.assign(Error('full'), { name: 'QuotaExceededError' })
    this.data.set(k, v)
  }
}
// Another tab is open on the same save and dives on. It must join as well.
const shelf = globalThis.localStorage = new Shelf()
shelf.setItem(key, JSON.stringify(here))
savePhoto('0-1', album['0-1'])
const open = () => {
  const text = shelf.getItem(key), state = player(readSave(text).saved)
  return { state, save: new SharedSave(state, text, () => shelf) }
}
const a = open(), b = open()
const untouched = [...shelf.data]
const joined = joinBackup(a.save.whole(a.state), file(old, theirs), readPhoto)
const plan = planRestore(shelf, joined.profile, joined.photos)
assert.deepEqual([...shelf.data], untouched, 'Nothing is stored before the player agrees')
b.state.logs.unshift(dive(13, 9900) as unknown as PlayerState['logs'][number])
b.state.credits += 10
assert(applyRestore(shelf, plan))
assert(b.save.write(b.state))
assert.deepEqual(whens(b.state), [9900, 9000, 300, 200, 100])
assert.equal(b.state.credits, joined.profile.credits + 10)
Object.assign(a.state, joined.profile)
a.save.restart(a.state)
a.save.read(a.state)
assert.deepEqual([whens(a.state), a.state.credits], [whens(b.state), b.state.credits])
assert.deepEqual([readPhoto('0-1'), readPhoto('0-2')], [album['0-1'], theirs['0-2']])
console.log('PASS · Another open tab joins, and a dive it saves meanwhile stays')

// The game keeps 15 replays. Of two full logbooks the newest stay, and the
// player hears how many don't.
const filmed = (from: number) => Array.from({ length: 15 }, (_, i) => dive(12, from - i, { film }))
const full = joinBackup(player({ logs: filmed(900) }), file(player({ logs: filmed(500) })), none)
const cut = planRestore(new Shelf(), full.profile, full.photos)
assert.deepEqual([cut.omitted.films, cut.omitted.graphs, cut.logs.length], [15, 0, 30])
assert(cut.logs.every(l => !!l.film?.length === l.when > 800))

// A dive in both keeps the replay and the profile that one side has dropped.
const bare = player({ logs: [dive(12, 900, { trace: [] })] }), taped = player({ logs: [dive(12, 900, { film })] })
for (const [mine, other] of [[bare, taped], [taped, bare]]) {
  const { logs } = joinBackup(mine, file(other), none).profile
  assert.deepEqual([logs.length, logs[0].film, logs[0].trace], [1, film, taped.logs[0].trace])
}
assert(!bare.logs[0].film && !bare.logs[0].trace.length, 'A preview must not change the progress here')

// A tab of an older version is open while both are kept, and writes over the
// save afterwards. All of it comes back, with replays, and nothing pays twice.
shelf.clear()
shelf.setItem(key, JSON.stringify(here))
const stale = shelf.getItem(key), keeper = open()
const kept = joinBackup(keeper.save.whole(keeper.state), file(player({ ...structuredClone(old), logs: old.logs.map(l => ({ ...l, film })) })), readPhoto)
assert(applyRestore(shelf, planRestore(shelf, kept.profile, kept.photos)))
Object.assign(keeper.state, kept.profile)
keeper.save.restart(keeper.state)
assert(keeper.save.write(keeper.state, true))
for (const name of [key, key + '.kept']) shelf.setItem(name, stale)
const reopened = open().state
assert.deepEqual([whens(reopened), reopened.credits, reopened.owned.includes('1-1')], [[9000, 300, 200, 100], kept.profile.credits, true])
assert(reopened.logs.slice(1).every(l => l.film?.length === film.length))
console.log('PASS · Replays of either side stay, also when an older tab writes over the save')

// No room halfway through. The save here and its album come back.
shelf.clear()
shelf.setItem(key, JSON.stringify(here))
shelf.setItem(photoKey('0-1'), album['0-1'])
const safe = open(), late = joinBackup(safe.save.whole(safe.state), file(old, theirs), readPhoto)
const promised = planRestore(shelf, late.profile, late.photos), write = shelf.setItem
shelf.setItem = function (k: string, v: string) {
  if (k === photoKey('0-2')) throw Error('full')
  write.call(this, k, v)
}
assert(!applyRestore(shelf, promised))
shelf.setItem = write
assert.deepEqual(whens(player(readSave(shelf.getItem(key)).saved)), [9000])
assert.equal(readPhoto('0-1'), album['0-1'])
safe.state.restored = markAfterFailure(shelf, late.profile.restored || 0, safe.state.restored)
safe.state.logs.unshift(dive(12, 9950) as unknown as PlayerState['logs'][number])
assert(safe.save.write(safe.state))
assert.deepEqual(whens(open().state), [9950, 9000])
// A picture that never fit in storage survives a look at a better one.
shelf.quota = shelf.used
assert(!savePhoto('0-2', jpeg('S')))
const viewer = player({ ...structuredClone(here), surveys: { '0-2': mark(1, 1) } })
const better = file(player({ surveys: { '0-2': mark(3, 99) } }), { '0-2': jpeg('T') })
assert.deepEqual(joinBackup(viewer, better, readPhoto).photos, [['0-2', jpeg('T')]])
assert.equal(readPhoto('0-2'), jpeg('S'))
console.log('PASS · A failed join and a mere look both leave everything in place')

// Storage of any size, for a restore and for keeping both, with replays and a
// photo on either side. The player agreed to what is left out. The save that
// follows leaves out neither more nor less, and the file has all of it still.
let short = 0
const shop = gear.filter(g => g.price).map(g => g.id), long = Array.from({ length: 200 }, (_, i) => [i * 50, 100, 0, 900, 0, 0, i < 100 ? 0 : 2, 0, 0, i * 5, 1])
const count = (s: PlayerState) => [s.logs.length, s.logs.filter(l => l.film?.length).length, s.logs.filter(l => l.trace?.length).length]
for (const together of [false, true]) for (let quota = 6000; quota < 90000; quota += 1013) {
  const disk = globalThis.localStorage = new Shelf(quota), text = JSON.stringify({ credits: 50, logs: [dive(11, 9000, { film: long })] })
  try { disk.setItem(key, text); disk.setItem(photoKey('0-1'), jpeg('H')) } catch { continue }
  const state = player(readSave(text).saved), save = new SharedSave(state, text, () => disk)
  const incoming = file(player({ credits: 9000, owned: shop, surveys: { '0-2': mark(2, 5) },
    logs: [dive(14, 300, { film: long }), dive(13, 200, { film: long })] }), { '0-2': jpeg('T') })
  const whole = [together ? 3 : 2, together ? 3 : 2, together ? 3 : 2]
  const joined = together ? joinBackup(save.whole(state), incoming, readPhoto) : incoming
  const next = together ? joined.profile : noteSpent({ ...player(incoming.profile), restored: 1e12 })
  assert.deepEqual(count(next), whole)
  const plan = planRestore(disk, next, joined.photos)
  assert.equal(disk.getItem(key), text, 'A plan writes nothing')
  if (!plan) continue
  assert(applyRestore(disk, plan))
  for (const k in state) delete state[k]
  Object.assign(state, next, { logs: plan.logs })
  save.restart(state)
  assert(save.write(state))
  const { films, graphs, photos } = plan.omitted, stored = JSON.parse(disk.getItem(key))
  assert.deepEqual(count(stored), [whole[0], whole[1] - films, whole[2] - graphs], 'Other than promised, ' + quota)
  assert.equal([...disk.data.keys()].filter(k => k.startsWith('abyss.survey')).length, joined.photos.length - photos)
  assert.equal(stored.credits, next.credits)
  if (films) short++
  // The same file again still says what is missing here, and doesn't pretend.
  if (films) {
    const again = joinBackup(save.whole(state), incoming, readPhoto), second = planRestore(disk, again.profile, again.photos)
    assert.deepEqual([again.profile.credits, again.profile.logs.length], [next.credits, whole[0]])
    assert(second.omitted.films > 0, 'A replay that has no room seems to be back, ' + quota)
  }
  assert.deepEqual(count(incoming.profile), [2, 2, 2], 'The file lost a replay')
}
assert(short > 10, 'Storage was hardly ever short: ' + short)
console.log('PASS · With little room, what is left out is what the player was told, ' + short + ' times')
