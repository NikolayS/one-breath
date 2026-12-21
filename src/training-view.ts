import { events, pretty, raceClock, range } from './engine.ts'
import { paceLibrary } from './competition-times.ts'
import { fitness, goalFor, cardXP } from './training.ts'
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

// Shared by the setup sheet and the editor at the buoy or pool wall.
export function targetNote(node, profile, code, target, site, choose) {
  const f = fitness(profile, code)
  const goal = trainingGoal(profile, code, site)
  const fixed = !!events[code].speedEvent
  const gain = Math.min(cardXP(profile, code, target, range(code, site.limit)), f.left)
  node.className = 'targetNote' + (target > goal ? ' overGoal' : '')
  const over = !fixed && target > f.familiar
  node.innerHTML = '<span><b>' + code + ' technique ' + percent(f.technique) + ' · ' + mark(code, f.best) + '</b><small>' +
    (fixed ? 'Recover at each pool wall.' : over ? 'Extra reserve cost past ' + pretty(code, f.familiar) :
      target > goal ? 'Above your ' + code + ' goal' : 'Training goal · ' + pretty(code, goal)) + '</small></span>' +
    (target !== goal ? '<button type="button">Use ' + pretty(code, goal) + '</button>' :
      '<small>' + (gain ? 'White card +' + gain + ' XP' :
        f.endurance ? code + ' endurance ' + f.endurance + '%' : f.technique === 1 ? 'Full technique' : 'Endurance Lv. ' + f.level) + '</small>')
  const button = node.querySelector('button')
  if (button) button.onclick = () => choose(goal)
}

export function trainingResult(log, current, button) {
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
    '<div class="spread"><small>' + (r.best ? mark(log.code, r.best) : '') +
    '</small><small>' + nextLevel + '</small></div>' +
    (current && log.card !== 'white' && !f.max ? '<small>Earn a white card to build endurance.</small>' : '') +
    (current && r.next !== log.target ? button('trainNext', 'Train at ' + pretty(log.code, r.next),
      'secondary full') : '') + '</div>'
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
    '<div class="trainingCopy"><p>General fitness carries across events. Each discipline tracks its own technique and personal best. ' +
    'White cards improve technique. New personal bests can still build event endurance after technique reaches 100%. ' +
    'Going more than one step beyond your best costs extra reserve. Fixed races use wall recovery.</p>' +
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
      const { technique, best, endurance } = fitness(profile, id)
      const goal = pretty(id, trainingGoal(profile, id, home))
      html += '<div class="eventPractice">' +
        button('practice.' + id, '<span><b>' + id + '</b> · ' + percent(technique) +
        '<small>' + mark(id, best) + (endurance ? '<br>Endurance ' + endurance + '%' : '') + '</small></span>' + meter(100 * technique) + '<b class="aqua">' + goal + ' ›</b>', 'skillRow',
        'aria-label="Train ' + id + ' at ' + goal + ' · ' + percent(technique) + ' technique"') +
        button('technique.' + id, '3D', 'formWatch', 'aria-label="Compare ' + id + ' technique in 3D"') + '</div>'
    }
    html += '</section>'
  }
  return html + '</div>' + paceLibrary()
}
