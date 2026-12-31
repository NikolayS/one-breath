// How to play in one screen or two. The rest is learned in the water, and the
// handbook has the detail. Say what this device can do and nothing else.
import type { Dive } from './engine.ts'
import { finishSteps, signalList } from './finish-steps.ts'
type Rows = [string, string][]
const steps = (touch: boolean): Rows => touch ? [
  ['Start', 'Tap Take one breath.'],
  ['Kick', 'Hold it to swim. Let go to glide and save reserve.'],
  ['Gauge', 'Tap Equalize each time it turns gold.'],
  ['Turn', 'Tap Tag & turn at the plate, then swim up.'],
  ['Finish', 'Tap each gold button. With a clip, tap Nose clip, then Goggles.'],
  ['Pool', 'Tap Turn at the wall, or Surface to come up.'],
] : [
  ['Space', 'Start, then hold to swim. Let go to glide and save reserve.'],
  ['E', 'Equalize each time the gauge turns gold.'],
  ['T', 'Take the tag and turn at the plate. Then swim up.'],
  ['1 2 3', 'AIDA with mask. Remove mask, show OK, say “I’m OK”.'],
  ['1 1 2 3', 'AIDA with goggles. Remove nose clip, then goggles. Show OK and say “I’m OK”.'],
  ['1', 'CMAS. Show OK. Timed competition races end at the pad.'],
  ['S T', 'In the pool, S surfaces. T only turns at the wall.'],
]
const words: Rows = [
  ['Tag', 'It hangs at the target depth. Bring it up for a white card.'],
  ['Reserve', 'What your diver has left. At zero the dive ends in a blackout.'],
  ['Range', 'How far your diver can go in a discipline. White cards extend it.'],
  ['Goal', 'The next dive to try. It is always inside your range.'],
  ['AIDA', 'Clear face gear, show OK and say “I’m OK” within 15 s.'],
  ['CMAS', 'One OK sign within 20 s. Timed competition races end at the pad.'],
]
const disciplines: Rows = [
  ['CWTB', 'Two fins, down and up along the line.'],
  ['CWT', 'One wide monofin.'],
  ['CNF', 'No fins. Breaststroke down and up.'],
  ['FIM', 'No fins. Pull along the line.'],
  ['DYN', 'Pool distance with a monofin. DYNB has two fins, DNF none.'],
  ['STA', 'Lie still in the pool, for time.'],
]
const more = (touch: boolean): Rows => [
  [touch ? 'Heart' : 'I', (touch ? 'Tap the heart' : 'Press I') + ' to switch between Simple and Expert readings.'],
  ...(touch ? [
    ['Camera', 'Tap the camera to cycle views. Drag to look around. Pinch to zoom in third person.'],
    ['Photo', 'Tap the image to hide or show the tools. Tap × to return to the dive.'],
    ['Swim', 'Leave the buoy, hold Swim and slide left or right to steer.'],
  ] : [
    ['D S R', 'At the buoy: depth and gear, snorkel, recline.'],
    ['C V B', 'Next camera, first person, broadcast.'],
    ['P M', 'Pause, sound.'],
    ['H F', 'Frame a photo and save it.'],
    ['W A D', 'Swim and steer away from the buoy. G keeps swimming.'],
  ]) as Rows,
  ['Mouthfill', 'From 35 m, ' + (touch ? 'tap it' : 'press Q') + ' when it lights up. Without a charge the descent stops.'],
  ['Turn soon', 'The way up will need most of your reserve. Turn now is the last call.'],
  ['Rest', 'A dive tires your diver. The gauge at the buoy shows when it is full.'],
  ['Technique', 'Each discipline has its own. White cards build it and strokes get cheaper.'],
  ['Carry-over', 'A depth best gives about half of that range in the other depth disciplines. Breath-hold also carries over between depth, pool and static.'],
  ['Glide', 'In training, each glide mark pays 15 credits with a white card.'],
  ['CO₂ urge', 'The need to breathe. When it is strong, a new diver turns alone.'],
]
const rows = (list: Rows) => list.map(([name, text]) =>
  '<div class="keyline"><kbd>' + name + '</kbd><p>' + text + '</p></div>').join('')

export function howToPlay(touch: boolean, button: (action: string, label: string, cls?: string) => string, icon = '') {
  return '<div class="stack howTo">' + button('demo', icon + 'Watch demo', 'secondary full') +
    rows(steps(touch)) + '<h3>Words you will meet</h3>' + rows(words) +
    '<h3>Disciplines</h3>' + rows(disciplines) + moreHelp(touch) + '</div>'
}
export const moreHelp = (touch: boolean) =>
  '<details><summary>More controls and gauges</summary>' + rows(more(touch)) + '</details>'
function diveControls(touch:boolean, d:Dive):Rows {
  const pad = d.raceLimit > 0
  const hand = d.rules.handOnly, clip = !!d.gear.clip
  const key = (label:string, binding:string) => touch ? label : binding
  const intro:Rows = [[key('Start','Space'), d.blockStart ?
    'Start the countdown. Your diver leaves the block on the horn.' : 'Take one breath. Only your diver holds it.']]
  if (d.sta) intro.push(
    [key('Focus','Space'), 'Keep the dot near the middle with short presses.'],
    [key('Respond','E'), 'Answer each check.'],
    [key('Surface','S'), 'End the hold.'])
  else if (d.pool) intro.push(
    [key(d.e.action,'Space'), 'Hold to swim. Release to glide.'],
    [key(d.sprint ? 'Push off' : 'Turn','T'), d.sprint ?
      'Rest restores reserve while the clock runs. The white mark shows the last length’s cost. The next can cost more.' :
      'Turn at the wall to keep swimming.'],
    [key('Surface','S'), 'End the swim early.'])
  else {
    intro.push([key(d.e.action,'Space'),
      d.code === 'NLT' ? 'Turn to release the bag. Hold for a faster lift.' :
      d.code === 'SKA' ? 'Ride the stone down. Hold to haul the line from the surface.' :
      d.code === 'VWT' ? 'Ride the sled down. Kick after the turn to swim back.' :
      d.code === 'FIM' ? 'Tap once for a long pull. Let the diver glide before the next catch.' :
      'Hold to swim. Release to glide.'])
    if (!d.assist) intro.push([key('Equalize','E'), 'Equalize when the gauge turns gold.'])
    if (d.deepEvent) intro.push([key('Mouthfill','Q'), 'Charge when it lights up, before the window closes.'])
    intro.push([key('Turn','T'), 'Take the tag at the plate or turn early without it.'])
  }
  intro.push(pad ? ['Finish','Touch the final timing pad. No surface signals.'] :
    [key('Finish',finishSteps(hand,clip).map(x=>x.key).join(' ')), signalList(hand,clip) + ' ' + d.rules.seconds + ' s.'])
  return intro
}

export const quickHelp = (touch: boolean, d:Dive) =>
  '<div class="stack howTo">' + rows(diveControls(touch,d)) + moreHelp(touch) + '</div>'
