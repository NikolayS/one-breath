// Progress from the old address joins the progress here. Nothing counts
// twice, nothing here is lost, and looking at a file changes nothing.
import assert from 'node:assert/strict'
import { readBackup, writeBackup } from '../src/backup.ts'
import { hasProgress, joinBackup } from '../src/bring.ts'
import { key, readSave, restoreProfile } from '../src/profile.ts'
import { applyRestore, markAfterFailure, planRestore } from '../src/restore.ts'
import { SharedSave } from '../src/tabs.ts'
import { photoKey, readPhoto, savePhoto } from '../src/photos.ts'
import { buy, extendKit, fresh, gear } from '../src/equipment.ts'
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
// Both spent the start. Nobody ends up in debt for bringing progress.
const first = player(), second = player()
assert(buy(first, '1-1') && buy(second, '3-1'))
const spent = joinBackup(first, file(second), none).profile
assert(spent.credits >= 0 && spent.owned.includes('1-1') && spent.owned.includes('3-1'))
// A debt that two tabs ran up stays what it was.
const debt = { ...player(first), credits: -330 }
assert.equal(joinBackup(debt, file(debt), none).profile.credits, -330)
assert.deepEqual([player(), old, player({ surveys: { '0-1': mark(1, 1) } }), first].map(hasProgress), [false, true, true, true])
console.log('PASS · The same file can come twice, and nobody ends up in debt')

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
