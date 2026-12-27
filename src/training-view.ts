import { events, pretty, raceClock, range, saveReserve } from './engine.ts'
import { paceLibrary } from './competition-times.ts'
import { fitness, goalFor, cardXP, maxXP, spareReserve, trainingRules } from './training.ts'
import { depthEvents, sameSetup } from './pace.ts'
import { sites } from './world.ts'
import { lungSizes, litres } from './breath.ts'

export const trainingGoal = (profile, code, site) => goalFor(profile, code, range(code, site.limit))

const meter = amount => '<span class="xpTrack" aria-hidden="true"><i style="width:' +
  amount + '%"></i></span>'
const percent = value => Math.round(100 * value) + '%'
const mark = (code, best) => best ? 'PB ' + (events[code].speedEvent ? raceClock(best) : pretty(code, best)) : 'No PB yet'

export function trainingLink(profile, code) {
  const f = fitness(profile, code)
  return '<span>Endurance <b>Lv. ' + f.level + '</b></span>' + meter(100 * f.technique) +
    '<span>' + code + ' <b>' + percent(f.technique) + '</b></span>'
}

// Where a range comes from, and what makes it longer.
export function rangeReason(code: string, f: { familiar: number, best: number, xp?: number, confirmed?: number,
  carried?: ReturnType<typeof fitness>['carried'] }) {
  if (f.confirmed != null) return 'Match your ' + pretty(code, f.best) + ' best for the full ' + code + ' training gain.'
  const { carried } = f
  const source = carried ? (carried.other ? 'Breath-hold from your ' : 'About ' + (/^[CD]NF$/.test(code) ? 'a third' : 'half') + ' of your ') +
      pretty(carried.from, carried.best) + ' ' + carried.from + ' best' + (carried.other ? ' helps here, but not in full.' : '.') :
    f.best && f.familiar > f.best ? 'One step past your ' + pretty(code, f.best) + ' best.' :
    f.xp ? 'From your general fitness.' : 'Every new diver starts here.'
  return source + ' White cards in ' + code + ' extend it.'
}

// The distance past the range determines the extra reserve cost. Gear,
// pacing and the starting reserve can still change the outcome.
export function beyondRange(profile, code: string, target: number) {
  const f = fitness(profile, code)
  if (events[code].speedEvent || target <= f.familiar) return
  const far = target > f.familiar + 2 * trainingRules[code].step
  return {
    title: (far ? 'Far beyond' : 'Beyond') + ' your ' + pretty(code, f.familiar) + ' range in ' + code,
    note: !far ? 'This can end in a blackout.' :
      f.level <= 3 ? 'Risk of an early stop or blackout.' : 'Higher risk of a blackout.',
  }
}

// Shared by the setup sheet and the editor at the buoy or pool wall.
export function targetNote(node, profile, code, target, site, choose) {
  const f = fitness(profile, code)
  const goal = trainingGoal(profile, code, site)
  const fixed = !!events[code].speedEvent
  const gain = Math.min(cardXP(profile, code, target, range(code, site.limit)), f.left)
  const risk = beyondRange(profile, code, target)
  node.className = 'targetNote' + (target > goal ? ' overGoal' : '') + (risk ? ' danger' : '')
  node.innerHTML = '<span><b>' + (risk ? risk.title : fixed ? code + ' · ' + mark(code, f.best) :
    code + ' range ' + pretty(code, f.familiar)) + '</b><small>' +
    (fixed ? 'Recover at each pool wall.' : risk ? risk.note :
      target > goal ? 'Above your ' + pretty(code, goal) + ' goal, still inside your range.' : rangeReason(code, f)) + '</small></span>' +
    (target !== goal ? '<button type="button">Use ' + pretty(code, goal) + '</button>' :
      '<small>' + (gain ? 'White card +' + gain + ' XP' :
        f.endurance ? code + ' endurance ' + f.endurance + '%' : f.technique === 1 ? 'Full technique' : 'Endurance Lv. ' + f.level) + '</small>')
  const button = node.querySelector('button')
  if (button) button.onclick = () => choose(goal)
}

// The reserve this distance has to leave before a longer dive is worth trying,
// if the last white card left less. The same dive again, only longer, would end
// in a blackout or close to it, however well an earlier one went.
export function tooLittle(log) {
  const { card, code, target, energy, training: r } = log
  if (card !== 'white' || !r || events[code].speedEvent) return
  const left = target < r.best ? spareReserve : r.opens?.left
  return energy < left ? left : undefined
}
// After a white card the next goal is the way forward, outside the tour.
export const onward = (log, free = true) => free && log.card === 'white' && log.training?.next > log.target && !tooLittle(log)
// A failed dive is repeated. Whoever ran out short of a target past the goal
// goes back to the goal. No failure leads to a longer dive.
const back = (log, free = true) => free && log.card !== 'white' && log.training?.next < log.target &&
  (log.blackout || log.result < log.target)
export function nextDive(log, free = true): [go: string, label: string] {
  const goal = pretty(log.code, log.training?.next)
  return onward(log, free) ? ['trainNext', 'Train at ' + goal] : back(log, free) ? ['trainNext', 'Step back to ' + goal] :
    ['restart', events[log.code].speedEvent ? 'Swim it again' : 'Repeat ' + pretty(log.code, log.target)]
}

// Three consecutive cards with the same displayed reserve, on the same
// setup. History is newest first. Never look ahead of the card being read.
function plateau(log, history) {
  const at = history.indexOf(log)
  if (at < 0 || at + 3 > history.length) return false
  return history.slice(at, at + 3).every(l =>
    l.card === 'white' && l.code === log.code && l.target === log.target && l.site === log.site &&
    l.system === log.system && l.assist === log.assist && l.breath?.start === log.breath?.start && sameSetup(l, log) &&
    l.entryReserve === 100 && !l.entryLoad && l.energy === log.energy &&
    l.training?.xp === maxXP && l.training.practice === 100 && l.training.best === log.target &&
    l.training.next === log.target && l.training.confirmed == null)
}

// The trace records signed lift in tenths of a newton, including the tag.
// A shallow target can have upward lift throughout. Go by this dive, since
// both the site and the avatar's kit can move the start of freefall.
function liftedThroughout(log) {
  const trace: number[][] = log.trace
  return trace?.some(r => r[1] === log.target) && trace.every(r => r[9] > 0)
}

function liftTip(log) {
  const action = events[log.code].action
  const stop = log.mode === 'Training' ? 'at “Release to glide” on ascent' : 'as your diver starts rising'
  return log.code === 'FIM' ? 'At 1×, tap Pull every 2 s. Stop ' + stop + '.' :
    'Hold ' + action + ' through the turn. Let go ' + stop + '.'
}

// The first thing a player wants to know: what now, and how much it takes.
export function nextLine(log, free = true, history = []) {
  const { code, target, training: r } = log
  if (!r || events[code].speedEvent) return ''
  const here = pretty(code, target), { opens } = r
  if (log.card !== 'white') return 'Next: ' + (free ? nextDive(log)[1].toLowerCase() : 'repeat the stage at ' + here) + '.'
  if (!free) return ''
  const left = tooLittle(log)
  if (left) {
    // Even a nearly full gauge can be short by the deciding few points.
    const rest = log.entryReserve < 90 || 100 - log.entryReserve + log.energy >= left
    if (!rest && depthEvents.includes(code)) {
      if (plateau(log, history)) return 'Next: repeat ' + here + '. Three dives ended at ' + log.energy +
        '%. Aim for ' + left + '% left with a free adjustment in Gear shop → Tune kit.'
      if (liftedThroughout(log)) return 'Next: repeat ' + here + '. Work toward ' + left + '% left. ' + liftTip(log)
    }
    return 'Next: repeat ' + here + ' with ' + left + '% left. ' + (rest ? 'Rest longer first.' : saveReserve(code))
  }
  if (r.next > target) return 'Next: ' + pretty(code, r.next) + (target < r.best ? ', your ' + code + ' goal.' :
    ', or repeat ' + here + ' with more left.')
  return opens ? 'Next: repeat ' + here + ' like this once more, or try ' + pretty(code, opens.target) + '.' : ''
}

export function trainingResult(log, current, button, free = true) {
  const r = log.training
  if (!r) return ''
  const f = fitness({ xp: r.xp }, log.code)
  const changed = r.level > r.from
  const nextLevel = f.max ? f.title : 100 - f.progress + ' XP to Lv. ' + (f.level + 1)
  const change = r.initial == null || Math.round(100 * r.initial) === r.practice ? '' : percent(r.initial) + ' → '
  const gain = r.gain ? '+' + r.gain + ' XP' : f.max ? 'Max level' : 'No XP'
  return '<div class="trainingResult"><div class="spread"><b>' +
    (changed ? 'Level up · Endurance ' + r.level : 'Endurance · Level ' + r.level) +
    '</b><b class="aqua">' + gain + '</b></div>' + meter(f.progress) +
    '<div class="spread"><strong>' + log.code + ' technique</strong><b class="aqua">' + change + r.practice + '%</b></div>' +
    meter(r.practice) +
    (r.endurance != null ? '<div class="spread"><strong>' + log.code + ' endurance</strong><b class="aqua">' +
      (r.endurance > r.enduranceBefore ? r.enduranceBefore + '% → ' : '') + r.endurance + '%</b></div>' : '') +
    (r.range ? '<div class="spread"><strong>' + log.code + ' range</strong><b class="aqua">' +
      (r.range > r.rangeBefore ? pretty(log.code, r.rangeBefore) + ' → ' : '') + pretty(log.code, r.range) + '</b></div><small>' +
      rangeReason(log.code, { familiar: r.range, best: r.best, xp: r.xp, confirmed: r.confirmed, carried: r.carried }) +
      (r.helps?.length ? ' It also gives you ' + r.helps.slice(0, 3).map(([code, range]) => pretty(code, range) + ' in ' + code).join(', ') +
        (r.helps.length > 3 ? ' and more elsewhere.' : '.') : '') +
      '</small>' : '') +
    '<div class="spread"><small>' + (r.best ? mark(log.code, r.best) : '') +
    '</small><small>' + nextLevel + '</small></div>' +
    (current && log.card !== 'white' && !f.max ? '<small>Earn a white card to build endurance.</small>' : '') +
    (!current || r.next === log.target || tooLittle(log) ? '' : nextDive(log, free)[0] === 'trainNext' ?
      button('restart', 'Repeat ' + pretty(log.code, log.target), 'secondary full') :
      log.card === 'white' || r.next < log.target ?
        button('trainNext', 'Train at ' + pretty(log.code, r.next), 'secondary full') : '') + '</div>'
}

function lungPanel(f, button) {
  const { start, control, capacity } = f.breath
  return '<section class="panel lungPanel"><div><h3>Avatar lung capacity</h3>' +
    '<div role="group" aria-label="Avatar lung capacity" class="lungChoices">' +
    lungSizes.map(size => button('lungSize.' + Math.round(size * 10), size.toFixed(1) + ' L', '',
      'aria-pressed="' + (size === capacity) + '"')).join('') +
    '</div></div><div class="trainingCopy"><b class="aqua" aria-live="polite">Final breath · ' +
    litres(start) + ' <span>· ' + Math.round(control * 100) + '% of capacity</span></b>' +
    '<small>Training improves how fully your diver inhales. A larger breath adds reserve and lift. ' +
    'It takes more effort to dive down and less to come back up.</small></div></section>'
}

export function trainingBoard(state, button) {
  const { training: profile, code } = state
  const f = fitness(profile, code)
  const place = sites[state.site]
  const cards = state.logs.filter(l => l.training && l.card === 'white').length
  const total = f.xp + f.left
  let html = '<section class="panel trainingOverview"><div class="levelPanel"><div class="label">Endurance · Level ' +
    f.level + '</div><h2>' + f.title + '</h2>' + meter(100 * f.xp / total) +
    '<div class="spread"><small>' + cards + (cards === 1 ? ' white card' : ' white cards') +
    '</small><b class="aqua">' + f.xp + ' / ' + total + ' XP</b></div></div>' +
    '<div class="trainingCopy"><p>Each discipline has its own technique and its own range, the distance your diver knows. ' +
    'A best also gives about half as much in the others, less without fins, and breath-hold helps between depth, pool and static. ' +
    'White cards build the rest there. Going past a range costs extra reserve. Races and sleds teach nothing elsewhere.</p>' +
    '<small>' + (f.max ? 'Maximum XP. ' : (100 - f.progress) + ' XP to level ' + (f.level + 1) +
      '. Earn up to 50 XP per white card, or 50–75 in fixed races. Shorter dives can earn less. ') +
    'There’s no bonus for overshooting a goal or finishing low on reserve.' +
    (state.logs.some(l => !l.training) ? ' Earlier dives stay in your logbook but earn no XP.' : '') +
    '</small></div></section>' +
    lungPanel(f, button) +
    '<h2 class="trainingIntro">Technique by discipline</h2><p class="sub">Tap a goal to train or choose <b>3D</b> to compare your form with beginner and expert strokes. All targets are for gameplay only.</p>' +
    '<div class="grid trainingGrid">'
  for (const [title, codes] of [
    ['Depth', ['CWTB','CWT','FIM','CNF']],
    ['Pool', ['DYNB','DYN','DNF','STA']],
    ['Exhibitions', ['VWT','NLT','SKA']],
    ['Races', ['2×50','4×50','8×50','16×50']],
  ]) {
    const home = events[codes[0]].pool ? sites[4] : place.pool ? sites[0] : place
    html += '<section class="panel"><h3>' + title + '</h3><small>' + home.name + '</small>'
    for (const id of codes) {
      const { technique, best, endurance, familiar } = fitness(profile, id)
      const goal = pretty(id, trainingGoal(profile, id, home))
      html += '<div class="eventPractice">' +
        button('practice.' + id, '<span><b>' + id + '</b> · ' + percent(technique) +
        '<small>' + mark(id, best) + (familiar ? ' · Range ' + pretty(id, familiar) : '') + (endurance ? '<br>Endurance ' + endurance + '%' : '') + '</small></span>' + meter(100 * technique) + '<b class="aqua">' + goal + ' ›</b>', 'skillRow',
        'aria-label="Train ' + id + ' at ' + goal + ' · ' + percent(technique) + ' technique"') +
        button('technique.' + id, '3D', 'formWatch', 'aria-label="Compare ' + id + ' technique in 3D"') + '</div>'
    }
    html += '</section>'
  }
  return html + '</div>' + paceLibrary()
}
