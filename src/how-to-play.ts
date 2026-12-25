// How to play in one screen or two. The rest is learned in the water, and the
// handbook has the detail. Say what this device can do and nothing else.
type Rows = [string, string][]
const steps = (touch: boolean): Rows => touch ? [
  ['Start', 'Tap Take one breath.'],
  ['Kick', 'Hold it to swim. Let go to glide and save reserve.'],
  ['Gauge', 'Tap Equalize each time it turns gold.'],
  ['Turn', 'Tap Tag & turn at the plate, then swim up.'],
  ['Finish', 'Tap the gold button until “I’m OK”.'],
  ['Pool', 'Tap Turn at the wall, or Surface to come up.'],
] : [
  ['Space', 'Start, then hold to swim. Let go to glide and save reserve.'],
  ['E', 'Equalize each time the gauge turns gold.'],
  ['T', 'Take the tag and turn at the plate. Then swim up.'],
  ['1 2 3', 'Mask off, OK sign, “I’m OK” at the surface.'],
  ['S T', 'In the pool, S surfaces. T only turns at the wall.'],
]
const words: Rows = [
  ['Tag', 'It hangs at the target depth. Bring it up for a white card.'],
  ['Reserve', 'What your diver has left. At zero the dive ends in a blackout.'],
  ['Range', 'How far your diver can go in a discipline. White cards extend it.'],
  ['Goal', 'The next dive to try. It is always inside your range.'],
  ['AIDA', 'Finish rules: mask, OK sign and “I’m OK” within 15 s.'],
  ['CMAS', 'Finish rules: one OK sign within 20 s.'],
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
  ...(touch ? [
    ['Look', 'Drag to look around. Pinch to zoom.'],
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
// The pause sheet only needs the controls.
export const quickHelp = (touch: boolean) =>
  '<div class="stack howTo">' + rows(steps(touch)) + moreHelp(touch) + '</div>'
