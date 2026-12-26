// The California nights: four places after dark, what is special at each,
// and one bonus for every first white card there.
import { casinoNight } from './casino-night.ts'
import { huntingGround, lobsterSeason, nightSites } from './night-plan.ts'
import { sites } from './world.ts'

// The saved name of the setting is older than its label.
export const night = 'Low light'
export const nightBonus = 60, lastNightBonus = 200
type Log = { site?: number, card?: string, lighting?: string }
export const nightStamps = (logs: Log[]) =>
  new Set(logs.filter(l => l.card === 'white' && l.lighting === night && nightSites.includes(l.site)).map(l => l.site))
export function nightAward(logs: Log[], site: { id?: number }, white: boolean, lighting: string) {
  if (!white || lighting !== night || !nightSites.includes(site.id)) return 0
  const done = nightStamps(logs)
  if (done.has(site.id)) return 0
  return nightBonus + (done.size === nightSites.length - 1 ? lastNightBonus : 0)
}
const special = (id: number) => ({
  30: 'Kelp in the beam, and a lobster at home under the rocks',
  31: 'Dark water over the lip of the canyon',
  39: 'Torches between the kelp of the dive park',
  [huntingGround]: lobsterSeason() ? 'Outside the reserves. Lobster divers work here in season' : 'Slabs and ledges outside the reserves',
}[id])

export function nightCard(logs: Log[], button: (go: string, text: string, style?: string) => string, icon: (name: string, size?: number) => string, photo: string) {
  const done = nightStamps(logs)
  return '<section class="panel nightCard">' + casinoNight(photo) + '<div class="stack"><div class="spread">' +
    '<div class="label">California, USA</div><span class="gold">' + done.size + ' / ' + nightSites.length + ' nights</span></div>' +
    '<h3>California by night</h3><p>Dive the line by head torch. On your first night at each place, two divers search the reef with torches.</p>' +
    '<small>' + (done.size === nightSites.length ? 'All four nights done. Dive them again whenever you like.' :
      'A white card at each place pays once. The fourth pays ' + lastNightBonus + ' credits more.') + '</small></div>' +
    '<div class="nightPlaces">' + nightSites.map(id => button('night.' + id,
      '<span><b>' + sites[id].name.split(' · ')[0] + '</b><small>' + special(id) + '</small></span>' +
      (done.has(id) ? icon('check', 18) : '<b class="gold">+' + nightBonus + '</b>'), 'secondary')).join('') + '</div></section>'
}
