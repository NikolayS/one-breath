import { events, pretty, range } from './engine.ts'
import { fitness, goalFor, cardXP } from './training.ts'
import { sites } from './world.ts'
import { lungSizes, litres } from './breath.ts'

export const trainingGoal = (profile, code, site) => goalFor(profile, code, range(code, site.limit))

const meter = amount => '<span class="xpTrack" aria-hidden="true"><i style="width:' +
  amount + '%"></i></span>'
const remaining = f => f.max ? 'Max level' : f.progress + ' / 100 XP'

export function trainingLink(profile, code) {
  const f = fitness(profile, code)
  return '<span>Endurance <b>Lv. ' + f.level + '</b></span>' + meter(f.progress) +
    '<span>' + remaining(f) + '</span>'
}

// Shared by the setup sheet and the editor at the buoy or pool wall.
export function targetNote(node, profile, code, target, site, choose) {
  const f = fitness(profile, code)
  const goal = trainingGoal(profile, code, site)
  const fixed = !!events[code].speedEvent
  const gain = Math.min(cardXP(profile, code, target, range(code, site.limit)), f.left)
  node.className = 'targetNote' + (target > goal ? ' overGoal' : '')
  node.innerHTML = '<span><b>Endurance ' + f.level + ' · ' + f.title + '</b><small>' +
    (fixed ? 'Recover at each pool wall.' : target > goal ? 'Above your training goal' :
      'Training goal · ' + pretty(code, goal)) + '</small></span>' +
    (target !== goal ? '<button type="button">Use ' + pretty(code, goal) + '</button>' :
      '<small>' + (gain ? 'White card +' + gain + ' XP' : 'Max level') + '</small>')
  const button = node.querySelector('button')
  if (button) button.onclick = () => choose(goal)
}

export function trainingResult(log, current, button) {
  const r = log.training
  if (!r) return ''
  const f = fitness({ xp: r.xp }, log.code)
  const changed = r.level > r.from
  const nextLevel = f.max ? f.title : 100 - f.progress + ' XP to Lv. ' + (f.level + 1)
  const gain = r.gain ? '+' + r.gain + ' XP' : f.max ? 'Max level' : 'No XP'
  return '<div class="trainingResult"><div class="spread"><b>' +
    (changed ? 'Level up · Endurance ' + r.level : 'Endurance · Level ' + r.level) +
    '</b><b class="aqua">' + gain + '</b></div>' + meter(f.progress) +
    '<div class="spread"><small>' + log.code + ' technique · ' + r.practice + '%</small>' +
    '<small>' + nextLevel + '</small></div>' +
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
    '<div class="trainingCopy"><p>White cards build endurance across all events. ' +
    'Practice improves technique in each discipline, reducing the cost of strokes or static focus.</p>' +
    '<small>' + (f.max ? 'Maximum endurance. ' : (100 - f.progress) + ' XP to level ' + (f.level + 1) +
      '. Earn up to 50 XP per white card, or 50–75 in fixed races. Shorter dives can earn less. ') +
    'There’s no bonus for overshooting a goal or finishing low on reserve.' +
    (state.logs.some(l => !l.training) ? ' Earlier dives stay in your logbook but earn no XP.' : '') +
    '</small></div></section>' +
    lungPanel(f, button) +
    '<p class="sub trainingIntro">Choose a training goal for your simulated diver. These targets are for gameplay only.</p>' +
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
      const { technique } = fitness(profile, id)
      const goal = pretty(id, trainingGoal(profile, id, home))
      const percent = Math.round(100 * technique)
      html += button('practice.' + id, '<span><b>' + id + '</b><small>Technique · ' + percent +
        '%</small></span>' + meter(percent) + '<b class="aqua">' + goal + ' ›</b>', 'skillRow',
        'aria-label="Train ' + id + ' at ' + goal + ' · ' + percent + '% technique"')
    }
    html += '</section>'
  }
  return html + '</div>'
}
