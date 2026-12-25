import { range } from './engine.ts'
// Additional dive venues start at id 30 to keep every v1/v2 replay tied to its original site.
// Depth, water, visibility, current and thermal layers are authored game parameters.
export const destinations: import('./world.ts').SiteRow[] = [
  [
    'La Jolla Cove',
    'San Diego, California, USA',
    'kelp',
    15,
    18,
    13,
    0.06,
    'Giant kelp frames a short Pacific line. Watch the amber blades drift across the sun and look for orange garibaldi between the stalks.',
    'https://www.sddivesites.com/la-jolla-cove.html',
    { feature: 'forest', layer: 9, drop: -4, aliases: 'California kelp forest Children’s Pool childrens pool Casa Beach Seal Rock night dive after dark' },
  ],
  [
    'La Jolla Shores',
    'San Diego, California, USA',
    'open',
    65,
    17,
    6,
    0.11,
    'Green water and low visibility over rippled sand. Look for leopard sharks hugging the bottom on the shallow shelf. A few fish pass by and market squid make an occasional appearance. The deeper line sits off the canyon lip.',
    'https://www.sddivesites.com/la-jolla-shores.html',
    {
      feature: 'canyon',
      layer: 13,
      drop: -6,
      aliases: 'La Jolla canyon California sand leopard sharks market squid night dive after dark',
    },
  ],
  [
    'Blue Grotto',
    'Williston, Florida, USA',
    'cenote',
    10,
    22,
    30,
    0,
    'Limestone shelves surround a clear freshwater spring. The short game line sits beside the submerged platforms in the bright upper basin.',
    'https://livefreediving.com/blog/blue-grotto/',
    { feature: 'platform', drop: 0, aliases: 'Florida springs Ocala' },
  ],
  [
    'Devil’s Den',
    'Williston, Florida, USA',
    'cenote',
    15,
    22,
    22,
    0,
    'Light enters through a round skylight above the water. The simulated descent runs beside the rock pile directly under the opening.',
    'https://devilsden.com/about',
    { feature: 'skylight', drop: 0, aliases: 'Florida prehistoric spring' },
  ],
  [
    'Spiegel Grove',
    'Key Largo, Florida, USA',
    'open',
    35,
    27,
    22,
    0.14,
    'The former landing ship off Key Largo became an artificial reef. Descend beside the bridge and watch the upper deck emerge out of the blue. The line stays outside the hull.',
    'https://floridakeys.com/key-largo/spiegel-grove/',
    { feature: 'wreck', aliases: 'Florida Keys USS shipwreck' },
  ],
  [
    'Cenote El Pit',
    'Tulum, Mexico',
    'cenote',
    30,
    25,
    34,
    0,
    'A small opening in the jungle admits a narrow column of daylight into a much wider shaft. Follow the line through the shifting light above the hazy lower layer.',
    'https://eltercerojotulum.com/el-pit-en/',
    { feature: 'pit', layer: 14, drop: 1, aliases: 'The Pit Dos Ojos Quintana Roo Riviera Maya' },
  ],
  [
    'Cenote Carwash',
    'Tulum, Mexico',
    'cenote',
    10,
    25,
    20,
    0,
    'Also called Aktun Ha, this open pool is known for water lilies and tangled roots. The game puts a short line just beyond the floating leaves.',
    'https://divecenotesmexico.com/cenote-dive-sites/cenote-carwash/',
    {
      feature: 'lilies',
      // The sun warms the pond a little above the 24 °C the groundwater keeps all year.
      layer: 4,
      drop: -1,
      aliases: 'Aktun Ha Car Wash Quintana Roo Riviera Maya',
    },
  ],
  [
    'Cenote Zapote',
    'Puerto Morelos, near Cancún, Mexico',
    'cenote',
    35,
    25,
    30,
    0,
    'On the Ruta de los Cenotes south of Cancún. Look out from the line near the bottom of the dive to spot the flared mineral formations known as Hells Bells.',
    'https://bg.copernicus.org/articles/16/2285/2019/',
    {
      feature: 'bells',
      // The survey found one narrow step at 30 to 32 m, from 24.42 to 24.55 °C.
      layer: 31,
      drop: .13,
      aliases: 'El Zapote Hells Bells Cancún Ruta de los Cenotes Quintana Roo Riviera Maya',
    },
  ],
  [
    'Cenote Kin Ha',
    'Puerto Morelos, near Cancún, Mexico',
    'cenote',
    25,
    25,
    26,
    0,
    'A shaded chamber along the cenote route from Puerto Morelos. Pale mineral bells hang from the limestone in the blue light. Our line stays within the central shaft.',
    'https://rigothecenoteguide.com/cenote-kin-ha',
    {
      feature: 'kinha',
      // The guide above lists no halocline, so nothing here warms the deep water.
      drop: 0,
      aliases: 'Kin-Ha Kinha Cancún Ruta de los Cenotes Quintana Roo Riviera Maya',
    },
  ],
  [
    'Casino Point',
    'Avalon, Catalina Island, USA',
    'kelp',
    20,
    18,
    19,
    0.045,
    'Look for the entry stairs below the Casino. Garibaldi patrol the rock shelves beneath the kelp. The deeper lines take you past the memorial toward the ribs of an old glass-bottom boat.',
    'https://wildlife.ca.gov/Conservation/Marine/MPAs/Casino-Point',
    {
      feature: 'forest',
      layer: 14,
      drop: -4,
      aliases: 'Avalon Underwater Park Casino Dive Park Santa Catalina Island California kelp forest Descanso Bay night dive after dark',
    },
  ],
  [
    'Molokini Crater',
    'Maui, Hawaiʻi, USA',
    'open',
    60,
    25,
    40,
    0.09,
    'The rim of a drowned crater stands 49 m above the sea off Maui, with Haleakalā behind it. Boats moor inside the crater and let divers drift along the outer wall, where there is no buoy. Our game line hangs there anyway, about 100 m off the rim.',
    'https://dlnr.hawaii.gov/dar/marine-managed-areas/hawaii-marine-life-conservation-districts/maui-molokini-shoal/',
    { feature: 'basalt', aliases: 'Hawaii back wall' },
  ],
  [
    'Kealakekua Bay',
    'Kona, Hawaiʻi, USA',
    'reef',
    40,
    26,
    32,
    0.055,
    'Dark volcanic cliffs border the clear bay on Hawaiʻi Island. A coral shelf marks the first part of the dive, followed by scattered schools of fish.',
    'https://dlnr.hawaii.gov/dar/marine-managed-areas/hawaii-marine-life-conservation-districts/hawaii-kealakekua-bay/',
    { feature: 'turtle', aliases: 'Hawaii Big Island Captain Cook' },
  ],
  [
    'Great Blue Hole',
    'Lighthouse Reef, Belize',
    'blue',
    90,
    27,
    28,
    0.045,
    'Far out on Lighthouse Reef Atoll, this ocean sinkhole is ringed by reef. Watch the edge of the overhang around 33 m in the game for giant hanging stalactites. Dean’s Blue Hole is a separate site in the Bahamas.',
    'https://www.travelbelize.org/attraction/blue-hole/',
    { feature: 'belize', aliases: 'Belize Blue Hole atoll' },
  ],
  [
    'Manta Point',
    'Nusa Penida, Bali, Indonesia',
    'reef',
    20,
    24,
    18,
    0.12,
    'The southwest coast of Nusa Penida has a well-known manta cleaning station. Watch for the slow wingbeats of a ray crossing the competition line in our fictional encounter.',
    'https://www.padi.com/dive-site/indonesia/manta-point-3/',
    { feature: 'manta', layer: 12, drop: -3 },
  ],
  [
    'Moalboal',
    'Cebu, Philippines',
    'reef',
    45,
    28,
    23,
    0.095,
    'Panagsama Beach is famous for its sardine run. A dense school turns above the reef wall and flashes silver as it catches the sun.',
    'https://philippines.travel/destinations/moalboal/index',
    { feature: 'sardines', aliases: 'Panagsama Beach sardine run' },
  ],
  [
    'Shark Reef',
    'Ras Mohammed, Egypt',
    'dahab',
    65,
    26,
    36,
    0.15,
    'At the southern tip of Sinai, Shark and Yolanda reefs rise beside a drop-off. The game pairs bright corals and strong drift with a passing reef shark.',
    'https://www.padi.com/dive-site/egypt/shark-yolanda-reef-ras-mohammed/',
    { feature: 'shark', aliases: 'Ras Muhammad Yolanda Red Sea Sinai Sharm' },
  ],
  [
    'Blue Corner',
    'Ngemelis, Palau',
    'reef',
    60,
    29,
    33,
    0.18,
    'A projecting reef corner in the western Pacific. This game line has a demanding current and a patrolling shark beyond the drop-off.',
    'https://www.padi.com/dive-site/palau/blue-corner-2/',
    { feature: 'shark', aliases: 'Micronesia' },
  ],
  [
    'Cabo Pulmo',
    'Baja California Sur, Mexico',
    'reef',
    30,
    25,
    24,
    0.105,
    'The desert coast of Baja meets the reefs of the Gulf of California. A shoal of jacks circles the upper line in the simulation.',
    'https://www.gob.mx/conanp/documentos/parque-nacional-cabo-pulmo',
    { feature: 'jacks', aliases: 'Baja Sea of Cortez Gulf of California' },
  ],
]
export const shortcuts = ['Dahab', 'Bahamas', 'Ibiza', 'Maui', 'Florida', 'San Diego', 'Tulum', 'Cancún', 'Night']
export function searchKey(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f'‘’ʻ]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}
export function matchesSite(site, query) {
  const all = searchKey(
    [
      site.name,
      site.place,
      site.aliases,
      site.indoor ? 'indoor deep pools diving pool shaft' : site.pool ? 'competition pool' : '',
      site.launch ? 'latest openings new pools ' + site.launch : '',
      site.water === 'cenote' && site.place.includes('Mexico') ? 'cenotes Mexico' : '',
      site.place.endsWith('USA') ? 'United States America' : '',
      site.id === 2 ? 'Quintana Roo Riviera Maya' : '',
    ].join(' '),
  )
  return searchKey(query)
    .split(' ')
    .every((part) => all.includes(part) || (part.length > 2 && all.replaceAll(' ', '').includes(part)))
}
export function tileIndex(id) {
  // The final cell of the original three contact sheets was unused.
  return id < 4 ? id : id < 30 ? id - 4 : id - 3
}

export function previewTarget(s) {
  if (s.pool) return 75
  const depth = {
    lighthouse: 40,
    wreck: 25,
    bells: 30,
    kinha: 20,
    belize: 40,
    forest: 15,
    canyon: 10,
    shark: 20,
    manta: 15,
    sardines: 15,
    jacks: 15,
    turtle: 15,
    vedra: 40,
  }
  return Math.min(range('CWTB', s.limit)[1], depth[s.feature] ?? (s.id === 1 ? 60 : 30))
}
