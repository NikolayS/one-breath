// Hand readings from the public race clock, or a chart of depth against
// time. These bounds describe visible samples, not official split times.
// See qa/field-timing.md for equipment, exclusions and sources.
export type BifinSwim = {
  athlete: string
  m: number
  site: number
  down: [number,number]
  total: number
  outcome: 'plate' | 'short' | 'DQ'
  source: string
  meet: string
  announced?: number
  // Two broadcast depth readings and the times they occurred. Neither
  // number is used to drive the avatar. Both are one-way distances.
  points?: [number,number,number,number]
}
const clip = (id: string, t: number) => 'https://www.youtube.com/watch?v=' + id + '&t=' + t + 's'
function limassol(athlete: string, m: number, sec: number, lower: number, upper: number, total: number,
  points: BifinSwim['points'], outcome: BifinSwim['outcome'] = 'plate', announced?: number): BifinSwim {
  return { athlete, m, site:23, down:[lower, upper], total, outcome, points, announced,
    meet:'Limassol 2026', source:clip('TDruA2Ngoug',sec) }
}
function panglao(athlete: string, m: number, down: number, total: number, sec: number): BifinSwim {
  return { athlete, m, site:8, down:[down-4,down+4], total, outcome:'plate',
    meet:'Panglao 2026', source:clip('PacXvUPZsqc',sec) }
}
export const bifinSwims: BifinSwim[] = [
  // Index the turn by a frame just before or at the change of direction.
  // Widen the interval to include adjacent frames on a turn-in-progress.
  limassol('Megan Lyons',71,12560,74,84,160,[44,41,124,26]),
  limassol('Vera Burkard',82,7960,73,93,204,[43,42,143,40]),
  limassol('Irena Vanova',83,7670,82,102,169,[42,41,122,42]),
  limassol('Fatima Korok',91,3790,97,117,205,[47,47,157,44]),
  limassol('Leena Oijala',92,3490,88,108,212,[48,49,148,46]),
  limassol('Jade Agboton',98,6200,107,117,231,[47,45,177,45]),
  limassol('Zsófia Törőcsik',101,4070,104,114,224,[54,50,174,41],'short',113),
  limassol('Sanda Delija',92,5360,90,110,226,[50,45,170,42],'short',101),
  limassol('Yasmin Elewa',61,2240,62,72,157,[42,40,92,41],'DQ'),
  limassol('Enchante Gallardo',99,4920,95,105,240,[35,40,185,42],'DQ'),
  limassol('Nataliia Zharkova',106,4520,94,114,214,[44,44,164,46],'DQ'),
  panglao('Hailong Luo',51,50,105,19050),
  panglao('Alexander Chapple',72,74,133,15620),
  panglao('Jeffry Nathaniel Salim',80,82,154,15970),
  panglao('Michael Wai Yin Sung',81,89,188,14230),
  panglao('Quest Henkart',90,79,149,11500),
  panglao('Yifan (Ivan) Zhang',92,88,179,9290),
  panglao('Martin Ruman',100,95,219,4070),
  panglao('Hua Yang Huang',112,108,241,6980),
  panglao('Alexey Molchanov',129,122,273,7500),
  { athlete:'Alenka Artnik', m:109, site:0, down:[107,113], total:212,
    outcome:'plate', meet:'Vertical Blue 2023', source:clip('XHiHfdnbwhc',200) },
  { athlete:'Alenka Artnik', m:111, site:0, down:[110,120], total:221,
    outcome:'plate', meet:'Vertical Blue 2023', source:clip('uJlcVT6RN1U',190) },
  { athlete:'Marianna Gillespie', m:95, site:23, down:[94,98], total:173,
    outcome:'plate', meet:'Limassol 2023', source:clip('drn8JeO9J2Q',148) },
]
