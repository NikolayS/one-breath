// Observations, their in-game interpretation and the evidence behind them.
// Reused in site details, the standalone guide and the visual review sheet.
const ritter = 'https://archiv.ub.uni-heidelberg.de/volltextserver/27813/1/Ritter_2019_PhD_Hells_Bells.pdf#page='
const habitat = 'https://wildlife.ca.gov/Conservation/Marine/MPAs/San-Diego-Scripps-Coastal-Matlahuayl'
const y40 = 'https://www.y-40.com/en/y-40-studios-about/'
export const pierViz = 'https://coollab.ucsd.edu/pierviz/'
export const studies: Record<number, [string, string, string][]> = {
  0: [
    ['From sand to limestone',
      'The opening measures about 45 by 55 m. A much narrower oval forms between 10 and 15 m. The game uses these dimensions to place the slope, rocky ledges and thin streams of falling sand.',
      'https://verticalblue.net/deans-blue-hole'],
    ['Where the walls disappear',
      'Below the ledges the chamber spreads to at least 100 m across. The game lets the wall fade beyond visibility. The shape of the lower passages is unknown in the simulation.',
      'https://verticalblue.net/deans-blue-hole'],
  ],
  1: [
    ['Two openings in the reef',
      'Look up from the first few metres for the Saddle, a shallow dip in the seaward rim at about 6 m. Far below, the roof of the Arch begins around 55 m. The game reconstructs the rock between them.',
      'https://www.omneia.de/en/dive-sites/blue-hole?tab=routen'],
    ['Light on the lip',
      'The game concentrates warm coral colors near the sunlit rim. The inner wall is steeper and much barer. Individual coral heads and cracks are imagined.',
      'https://www.sinaidivers.com/en/backpackers-dahab/dive-sites/'],
  ],
  2: [
    ['A narrow entrance',
      'The trees around the roughly 30 m opening are close to the buoy. The shaft widens below. The shoreline and placement of roots are reconstructed.',
      ritter + '25'],
    ['Wood above the cloud',
      'Branches emerge from a mound of debris like an island. Watch the pale layer hide the base of the trunks as you approach.',
      'https://www.thisiscolossal.com/2013/07/underwater-river/'],
    ['Two overlapping layers',
      'One survey recorded peak turbidity at 30.4 m and a salinity transition from 29.5 to 33.5 m. These set the cloud and refraction in the game. Temperature is estimated separately.',
      ritter + '55'],
  ],
  9: [
    ['Which buoy?',
      'The sheltered training area has buoys at about 15, 30 and 40 m. One Breath uses the 40 m buoy. Changing the target shortens the line at that same spot.',
      'https://www.divessi.com/en/blog/5-reasons-why-you-need-to-go-freediving-in-dahab-1193'],
    ['Sand below the plate',
      'Look toward the cafés to see the bottom rise toward shore. The local dive map shows sand beside the reef. The slope under the buoy, scattered rocks and clearance below the plate are estimates.',
      'https://www.scubaplanetdahab.com/en/dive-sites/lighthouse/'],
  ],
  15: [
    ['A view through acrylic',
      'The spectator tunnel is 13 m long and 1.6 m wide. It sits between 2.5 and 5 m below the surface. The game uses this envelope and approximates the frame and window layout.',
      y40],
    ['The deep shaft',
      'Look for the transition at the 10 m level into a cylinder 6 m across. The pool floor is at 42.15 m. The game line stops at 40 m and the side caves are outside the playable route.',
      y40],
  ],
  30: [
    ['A pocket of sand',
      'Look for a small strip of beach between rock faces. The game uses overlapping headlands to keep the distant buildings behind the cliffs as you swim.',
      'https://www.sandiego.gov/lifeguards/beaches/cove'],
    ['Kelp over rock',
      'Kelp is clustered around rocky ground. Watch for small orange garibaldi holding their place among the fronds. The canopy changes in nature and the game fixes its extent.',
      habitat],
  ],
  31: [
    ['PierViz underwater camera',
      'Scripps films the pilings about 4 m below the surface. The farthest visible piling gives a rough estimate of clarity at the pier. The stream can go offline. Conditions at the canyon may be different.',
      pierViz],
    ['The pier as a ruler',
      'Compare a 10 m line with a 65 m line. The deeper station is farther offshore, so the beach recedes and the pier shifts against the bluffs. The game uses a 1,084 ft pier and approximates the shoreline.',
      'https://scripps.ucsd.edu/about/scripps-pier'],
    ['View from the line',
      'NOAA survey marks near the pier help set its bearing from each simulated station. The bluffs and buildings share a painted panorama.',
      'https://tidesandcurrents.noaa.gov/benchmarks/9410230.html'],
    ['A moving veil of sediment',
      'Internal waves can stir fine sediment near the canyon. The game adds drifting flecks and a band of green haze around its simulated temperature change. Its timing and thickness are estimates.',
      'https://scripps.ucsd.edu/news/delicate-detailed-and-chilling-dynamics-underwater-waves'],
  ],
  37: [
    ['Hells Bells',
      'Look for mineral formations that widen toward their open lower ends. The game approximates their spacing and scale.',
      'https://bg.copernicus.org/articles/16/2285/2019/'],
    ['Cloud before salt',
      'A survey found peak turbidity at 35.9 m. The wider salinity transition ran from 36.7 to 47 m. The cloud is just below the 35 m game line, so look down near the plate.',
      ritter + '55'],
  ],
  42: [
    ['One side of a vast ring',
      'The opening in Lighthouse Reef spans roughly 300 m. The game places the line close to one edge so only part of the wall is visible. Turn away from it to see open blue water.',
      'https://eol.jsc.nasa.gov/Collections/EarthObservatory/articles/LighthouseReefandtheGreatBlueHole.htm'],
    ['Stone from a dry cave',
      'Look for hanging stalactites where the wall overhangs the line. Their shapes and spacing in the game are reconstructed.',
      'https://www.travelbelize.org/attraction/blue-hole/'],
  ],
  70: [
    ['On the ocean side',
      'Look back at the curved wall and the sheltered beach. This fictional offshore line keeps the swimmer outside the pool. The seals use the sand as a resting place.',
      'https://www.sandiego.gov/lifeguards/beaches/pool'],
    ['Breaking water',
      'The foam should gather on the exposed side of the wall. The in-game waves are gentler than the swell in this aerial footage.',
      'https://www.youtube.com/watch?v=meQEvu1NZcA&t=65s'],
  ],
}

// Regional field guides inform the shape and behaviour of a school.
// The site profile remains the reference for the location itself.
const grunt = 'https://www.nps.gov/viis/learn/kidsyouth/french_grunts.htm'
const anthias = 'https://divernet.com/photography/be-the-champ-anthias/'
const fusilier = 'https://australian.museum/learn/animals/fishes/yellow-and-blueback-fusilier-caesio-teres-seale-1906/'
const salema = 'https://www.institut-paul-ricard.org/?especes_aquarium=salema&lang=en'
const cenotes = 'https://www.scielo.org.mx/j/rmbiodiv/a/fQbfkczncrdgmn9c77nqGDb/?lang=en'
const pelagic = 'https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/bar-jack/'
const tang = 'https://www.waikikiaquarium.org/experience/animal-guide/fishes/surgeonfishes/yellow-tang/'
const sightings: Record<number,[string,string,string]> = {
  0: ['A crescent of sand', 'The shoreline curves between low limestone points. Watch the wash at the base of the outcrops and the bright sand falling into the blue bowl below.', 'https://www.deansbluehole.com/'],
  1: ['A visitor to the Saddle', 'Underwater photographs from this site include a hawksbill turtle. In the game one crosses near the upper reef. Look for the narrow beak and patterned shell.', 'https://www.underwaterphotography.com/dive-sites/Dive-Site.aspx?ID=1549'],
  2: ['Stay in the light', 'Fish communities vary considerably between Yucatán cenotes. Here the game keeps a few tiny silver fish near the roots, far above the cloud.', cenotes],
  3: ['Gold stripes', 'French grunts on Caribbean reefs inspired the yellow stripes on the silver fish. A spotted eagle ray crosses the game line farther down.', grunt],
  5: ['On the shelf', 'Look for the gold stripes of a Mediterranean salema as the school banks in front of the rock. Blades of grass move at the edge of the shelf.', salema],
  6: ['Out from the island', 'The game keeps the drop clear under the line. Two small groups of silvery baitfish pass in the upper water. Watch the long gaps between them.', pelagic],
  7: ['Grass in the light', 'The gold lines along the flanks of salema are easiest to see when a school turns. The game pairs these fish with darker barred bream above limestone shelves.', salema],
  8: ['Blue backs', 'Watch a group of blue and yellow fish turn above the deeper channel. The model takes its colours from the yellow and blueback fusilier.', fusilier],
  9: ['Orange above the drop', 'Small orange anthias inspired the compact schools on the shallow side of the game line. Look past them to see the sandy slope.', anthias],
  10: ['Open water', 'There is room between the two upper schools and the deeper pass of fusiliers. Their yellow tails are easiest to see broadside.', fusilier],
  11: ['Along the rock', 'Gold-striped salema hold the shallow levels here. Smaller silver fish in the game extend farther out into the blue.', salema],
  12: ['Crater lake fish', 'Apoyo has several species of cichlids. The game uses a barred, deep-bodied silhouette against the darker volcanic wall.', 'https://evolution.unibas.ch/salzburger/pub/063_Hydrobiologia_2012.pdf#page=2'],
  13: ['Beyond the reef', 'From the game line you can see staggered coral terraces across a blue channel. Two schools of silver baitfish pass at different depths. The terraces are an interpretation of the Seaflower reef system.', 'https://www.unesco.org/es/mab/mangres-colombia'],
  14: ['Flash of yellow', 'Look for the yellow area on the back running all the way to the tail. The game alternates these fusiliers with slender silver fish.', fusilier],
  19: ['Lake perch', 'Watch for bars across the olive backs of the perch. Flat ledges and cooler green light distinguish the lake from the Mediterranean scenes.', 'https://www.visitgarda.com/it/Pesca-Lago-di-Garda/'],
  20: ['Smelt', 'Smelt form shoals in Lake Taupō. Here the moving flashes above the volcanic blocks come from two groups of slender fish.', 'https://www.doc.govt.nz/parks-and-recreation/places-to-go/central-north-island/places/taupo-trout-fishery/where-to-fish/lake-taupo/'],
  21: ['Fluted rock', 'Look along the steep ridges rather than straight down. The game makes the vertical grooves and changes in water colour more conspicuous than the few passing fish.', 'https://www.puertoparrot.com/dive-sites/busuanga-coron/3636'],
  22: ['A moving stripe', 'The school banks together. Gold lines on the salema follow the length of each fish, unlike the dark bars on their neighbours.', salema],
  23: ['A blue backdrop', 'Off the competition platform the game leaves the lower water empty. A few bream and small silver fish pass above the deeper line.', 'https://www.deeperblue.com/aida-2026-depth-world-championships-day-8-alexey-molchanov-sets-new-mens-cwt-world-record-crowned-overall-champion/'],
  24: ['Feeding over the reef', 'Look for orange anthias in compact groups near the upper ledges. The turtle follows a wider arc behind them.', anthias],
  25: ['A wing beat', 'Rays visit the island’s shallows. Look for a white-spotted back and a wave travelling out toward each wingtip on the game’s eagle ray.', 'https://bonaireisland.com/bonaire-ultimate-diving-guide/'],
  26: ['Dark headlands', 'The game puts low volcanic outcrops against the sky. Turn out to sea to see silver fish cross the open Atlantic water.', 'https://www.deeperblue.com/new-freediving-center-in-tenerife-apneacanarias/'],
  27: ['Stepped limestone', 'Look across the edge of the shelf to see broken layers of limestone behind two groups of Mediterranean fish. This is a simplified open line scene.', 'https://gozoaquasports.com/dive-site/blue-hole/'],
  28: ['A reef on dark stone', 'Yellow-tailed fusiliers pass the plate corals. Turn toward the wall to see stacked growth above the darker volcanic rock.', fusilier],
  29: ['Small groups', 'Blue fusiliers sweep into view between loose groups of barred fish. Each group has a different turning radius in the game.', fusilier],
  30: ['A fish with two wardrobes', 'California sheephead change colour as they mature. Look for a large fish with a dark head and tail and a reddish middle beside smaller, differently marked fish.', 'https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/california-sheephead'],
  31: ['Look at the sand', 'Tiny feeding structures are easy to miss in the haze. In the game the shallow line has sand dollars and the deeper canyon benches have tube anemones.', 'https://californiadiver.com/taking-a-closer-look-at-la-jolla-shores/'],
  32: ['Freshwater residents', 'Blue Grotto describes the tilapia in its spring. The game uses a compact group of barred fish high above the platform.', 'https://divebluegrotto.com/tilapia/'],
  33: ['A patch of daylight', 'The open roof puts a small pool of light inside the cavern. In the game a few freshwater fish move across it beneath the skylight.', 'https://devilsden.com/about'],
  34: ['Life on the wreck', 'Use the edge of the deck for scale. The game puts longer jacks near the upper structure and smaller fish in the open water above it.', 'https://floridakeys.com/key-largo/spiegel-grove/'],
  35: ['By the opening', 'Small fish stay high in the shaft where the beam is wide. Their colouring uses regional freshwater references. Individual species at El Pit are unconfirmed.', cenotes],
  36: ['Under the leaves', 'The game gives the vegetated shallows the busiest fish groups of its Mexican cenotes. Look for darker, rounder fish among the smaller silver ones.', cenotes],
  37: ['Above the bells', 'In this reconstruction tiny fish stay in the upper few metres. Leave the light behind and the bells take over the wall.', cenotes],
  38: ['The cave edge', 'The fish follow short loops in the upper light. The game uses a regional freshwater silhouette and leaves the deep shaft clear.', cenotes],
  39: ['Territorial orange', 'Garibaldi defend patches of reef. In the game each fish makes short circuits of its own section of kelp.', 'https://www.montereybayaquarium.org/animals-the-ocean/animals-a-to-z/garibaldi'],
  40: ['The crater rim', 'Dark blocks rise on the submerged volcanic slope. A reef shark passes in the game, inspired by predator surveys at Molokini.', 'https://dlnr.hawaii.gov/dar/files/2016/06/Molokini_MLCD_Pred_Reef_Fishes.pdf#page=14'],
  41: ['A yellow disc', 'Yellow tang inspired the bright grazing fish. Their bodies nearly disappear when they face the camera, then turn into broad yellow discs as they bank.', tang],
  42: ['Patrol below the rim', 'Reef sharks have been photographed inside the Great Blue Hole. The game sends one past the wall above the stalactites.', 'https://canadiangeographic.ca/articles/diving-the-great-blue-hole-is-belizes-most-famous-dive-worth-it/'],
  43: ['Two scales', 'The small yellow-tailed fish draw on Indo-Pacific fusiliers. Their tight turns give the much wider manta a sense of scale.', fusilier],
  44: ['Behind the sardines', 'Watch for the slow strokes of a turtle above the fast turns of the sardines. The game uses a small fraction of the fish in a real bait ball.', 'https://www.padi.com/dive-center/philippines/savedra-dive-center/'],
  45: ['Over the drop', 'Watch the orange fish on the shallow reef, then look beyond the drop for the shark’s slower pass.', anthias],
  46: ['Facing the current', 'Blue Corner projects out from the reef. The game stages schools above the ledges and gives the shark room beyond the wall.', 'https://www.padi.com/dive-site/palau/blue-corner-2/'],
  47: ['A spinning wall of jacks', 'The circling fish are much larger than the sardines at Moalboal. Watch the school compress and split as the diver approaches.', 'https://ocean.si.edu/ecosystems/coral-reefs/cabo-pulmo-giving-optimism-coral-reefs'],
  64: ['A living tank', 'TODI combines a dive pool with a freshwater aquarium. The game uses a small set of cichlid shapes to suggest the variety in the tank.', 'https://todi.be/en/academy/ecology-specialties/fish-identification/'],
}
for (const [key, note] of Object.entries(sightings)) (studies[Number(key)] ??= []).push(note)
