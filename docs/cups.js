// Fictional season standings. The best accredited result for each discipline counts once.
export const cups = [
  {
    id: 'depth',
    name: 'Depth Cup',
    codes: ['CWTB', 'CWT', 'FIM', 'CNF'],
    goals: [80, 170, 320],
    unit: 'm',
  },
  {
    id: 'pool',
    name: 'Pool Cup',
    codes: ['DYNB', 'DYN', 'DNF', 'STA'],
    goals: [100, 240, 430],
    unit: 'pts',
  },
  {
    id: 'sprint',
    name: 'Speed Cup',
    codes: ['2×50', '4×50', '8×50', '16×50'],
    goals: [1080, 870, 750],
    unit: 'time',
  },
]
export const medals = ['Bronze', 'Silver', 'Gold']
export const pots = [400, 750, 1200]
export function standings(cup, logs) {
  const speed = cup.unit === 'time'
  const best = cup.codes.map((code) => {
    let winner = null
    for (const l of logs) {
      if (l.code !== code || l.card !== 'white' || !['Competition', 'World tour'].includes(l.mode)) continue
      if (!winner || (speed ? l.time < winner.time : l.points > winner.points)) winner = l
    }
    return winner
  })
  const completed = best.filter(Boolean).length
  const total = best.reduce((s, l) => s + (l ? Math.round(100 * (speed ? l.time : l.points)) : 0), 0) / 100
  const rank =
    completed === cup.codes.length ? cup.goals.filter((g) => (speed ? total <= g : total >= g)).length : 0
  return { best, total, completed, rank }
}
export function cupReward(state, entry) {
  if (entry.card !== 'white' || entry.mode === 'Training') return
  const cup = cups.find((c) => c.codes.includes(entry.code))
  if (!cup) return
  const { rank } = standings(cup, state.logs)
  state.podium ??= {}
  const previous = state.podium[cup.id] || 0
  if (rank <= previous) return
  const credits = pots.slice(previous, rank).reduce((a, b) => a + b, 0)
  state.podium[cup.id] = rank
  state.credits += credits
  entry.credits += credits
  entry.medal = medals[rank - 1] + ' · ' + cup.name + ' · +' + credits
}
