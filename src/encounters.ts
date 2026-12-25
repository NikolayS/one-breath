// Game thresholds only. The animal paths and response to movement are
// fictional. Each field note links to an independent species account.
const noaa = 'https://www.fisheries.noaa.gov/species/'
const florida = 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/'
const monterey = 'https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/'
const notes = {
  'Giant sea bass': ['bass', 'Look for dark spots on a gray or brown flank. A giant sea bass can briefly change how strongly its spots stand out.', 'https://spottinggiantseabass.msi.ucsb.edu/aboutBass.jsp'],
  'California sheephead': ['wrasse', 'The male has a white chin, a bulging forehead and an orange band between its black head and tail. Females are mostly pink.', monterey + 'california-sheephead'],
  'Green turtle': ['turtle', 'Adult green turtles feed mainly on seagrasses and algae. Their name comes from the green tint of their fat.', noaa + 'green-turtle'],
  'Hawksbill turtle': ['turtle', 'A narrow, hooked beak lets a hawksbill reach into gaps between corals to feed.', noaa + 'hawksbill-turtle'],
  'Spotted eagle ray': ['ray', 'Light dots and rings stand out against a dark, diamond-shaped back. The tail extends far beyond the disc.', florida + 'spotted-eagle-ray/'],
  'Blue-spotted ray': ['ray', 'Look for the electric blue spots of the bluespotted fantail ray. Its disc has a rounded outline.', 'https://australian.museum/learn/animals/fishes/bluespotted-fantail-ray-taeniura-lymma-forsskal-1775/'],
  'Reef manta': ['manta', 'Researchers use photographs of the spot patterns on the belly to identify individual mantas.', 'https://www.mantatrust.org/mantabase'],
  'Whale shark': ['shark', 'The patterns of spots and stripes differ between individuals. Photos can help researchers recognize a returning shark.', 'https://www.georgiaaquarium.org/resource-center/deep-dive/whale-sharks/'],
  'Leopard shark': ['shark', 'Dark saddles cross the back, with smaller spots scattered along the sides. Watch for the pattern against the sand.', monterey + 'leopard-shark'],
  'Bat ray': ['ray', 'Bat rays have broad plates of fused teeth. They can crush a clam and separate the shell from the soft tissue.', monterey + 'bat-ray'],
  'California halibut': ['flatfish', 'Adult California halibut favor soft sand and mud. Their mottled color helps hide the outline of the body.', 'https://www.aquariumofpacific.org/onlinelearningcenter/species/california_halibut'],
}
export function fieldNote(zone, name) {
  if (name !== 'Reef shark') return notes[name]
  // The same stylized shark mesh represents different regional species.
  return zone === 0
    ? ['shark', 'The Caribbean reef shark has a short, rounded snout. The game uses a simplified reef shark model.', florida + 'caribbean-reef-shark/']
    : ['shark', 'A blacktip reef shark has dark fin tips edged with pale markings. The game uses a simplified reef shark model.', florida + 'blacktip-reef-shark/']
}

// Small original chart silhouettes for subjects the player has yet to see.
const outlines = {
  bass: 'M4 18L21 26L25 25Q28 12 42 13L48 16L57 7L61 9L64 6L71 11Q82 12 92 27L97 26Q98 37 86 41Q60 52 43 42Q33 44 26 37L20 34L4 43Z',
  wrasse: 'M6 19Q12 20 22 26L28 25L26 18L40 14L48 13L52 11L56 13Q69 9 81 15Q86 17 88 26L96 32L92 38Q73 50 48 42L30 40L28 36L22 34Q13 41 6 41Q2 31 6 19Z',
  turtle: 'M71 27Q88 22 91 30Q88 38 71 33L65 38Q78 43 73 57Q59 52 53 42Q38 46 28 38Q15 46 12 41L22 33L16 30L22 27L12 19Q15 14 28 22Q38 14 53 18Q59 8 73 3Q78 17 65 22Z',
  shark: 'M4 10L17 27Q36 21 44 22L36 18L46 19Q59 18 52 5Q65 8 69 21Q89 23 97 30Q95 37 71 37Q54 51 43 51L56 38L33 36L28 40L30 35L16 32L5 44L10 30Z',
  manta: 'M49 37Q43 31 33 28Q15 23 3 10Q17 17 39 15L43 12Q41 7 43 4L47 10H53L57 4Q59 7 57 12L61 15Q83 17 97 10Q85 23 67 28Q57 31 51 37L50 58Z',
  ray: 'M49 39Q38 33 27 29Q17 26 10 16Q23 19 41 10Q50 3 59 10Q77 19 90 16Q83 26 73 29Q62 33 51 39L50 59Z',
  flatfish: 'M5 19L23 25Q56 0 93 28L87 30L93 32Q56 60 23 35L5 41L9 30Z',
}
export function silhouette(kind) {
  return '<svg class="animalPrint" viewBox="0 0 100 60" aria-hidden="true"><path fill="currentColor" d="' +
    outlines[kind] + '"/></svg>'
}

// Seven is coprime to fifteen. Visit a different site each UTC day and
// cover all fifteen site and subject pairs before the cycle repeats.
export function dailySubject(now = Date.now()) {
  const day = Math.floor(now / 86400000)
  const slot = (day * 7) % 15
  const zone = slot % 5, subject = Math.floor(slot / 5)
  return { day, zone, subject, key: zone + '-' + subject }
}
export const dailyBonus = 80
export const sightingBonus = 40
export function recordSighting(state, key, shot, depth, now = Date.now()) {
  const today = dailySubject(now)
  state.sightings ??= {}
  const first = !state.sightings[key]
  const daily = today.key === key && !(state.surveyDay >= today.day)
  if (daily) state.surveyDay = today.day
  if (first) state.sightings[key] = {
    when: now, depth: +depth.toFixed(1), distance: +shot.distance.toFixed(1), stars: shot.stars,
  }
  const gain = (daily ? dailyBonus : 0) + (first ? sightingBonus : 0)
  state.credits += gain
  return { daily, first, gain }
}

export class Observation {
  declare progress: number
  declare subject: number
  declare alert: boolean
  declare close: boolean
  declare quiet: boolean
  declare visible: boolean

  constructor() {
    this.progress = 0
    this.subject = -1
  }
  tick(dt, shot, swimmer, paddling, chase) {
    if (this.subject !== shot.i) this.progress = 0
    this.subject = shot.i
    const animal = swimmer.subjects[shot.i]
    const framed = !chase && !swimmer.surface && !swimmer.ascending && !swimmer.recovering &&
      shot.clear && !shot.blocked && !shot.cropped && shot.stars > 0 && shot.detail >= .14
    this.alert = animal.alarm > .22
    this.close = shot.distance < animal.clearance + .4
    this.quiet = !paddling && !swimmer.push && swimmer.power < .22 && !this.close && !this.alert
    this.visible = framed
    if (!framed || !this.quiet) this.progress = 0
    else this.progress = Math.min(1, this.progress + dt / 1.6)
    return this.progress >= 1
  }
  // Nothing to log just now.
  rest() {
    this.progress = 0
    this.visible = false
  }
  get hint() {
    if (this.close) return 'Back up to give it room'
    if (this.alert) return 'Startled · let it settle'
    if (!this.quiet) return 'Release Swim for a quiet shot'
    return this.progress >= 1 ? 'Take a photo for your journal' : 'Coast and keep it in frame'
  }
}
