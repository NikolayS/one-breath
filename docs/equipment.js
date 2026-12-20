import { trainingProfile } from './training.js'
import { fitting, tuning } from './balance.js'
import { sites } from './world.js'
import { coreFloat } from './float-fit.js'
import { brands } from './brands.js'
import { clubGoggles, eyewear } from './eyewear.js'
export const slots = [
  ['Bifins', 'Training bifins', 'speed', 12, 'CWTB, DYNB and VWT'],
  ['Monofins', 'Club monofin', 'speed', 12, 'CWT, DYN and speed'],
  ['Masks & goggles', 'Low-volume mask', 'eq', 16, 'EQ bonus in depth events'],
  ['Wetsuits', 'Reef', 'eff', 12, 'All events'],
  ['Computers', 'Basic timer', 'pace', 20, 'All events'],
  ['Lanyards', 'Training lanyard', 'glide', 5, 'Depth events'],
  ['Nose clips', 'Standard clip', 'eff', 6, 'With goggles · Pool bonus'],
  ['Belts', 'Rubber belt', 'eff', 10, 'Depth, pool distance and speed'],
  ['Neck weights', 'Pool collar', 'glide', 10, 'Pool distance and speed'],
  ['Fin bags', 'Long blade sleeve', 'pace', 8, 'All events'],
  ['Buoys', 'Line float', 'pace', 10, 'Depth events'],
  ['Snorkels', 'Open tube', 'pace', 5, 'Surface kit for all events'],
]
export const bonus = {
  speed: 'propulsion',
  eq: 'EQ window',
  eff: 'efficiency',
  pace: 'credit bonus',
  glide: 'less drag',
}
// [credits, brand, model, reference?, note?]. Price belongs to the product.
// Row order is part of saved IDs and the bonus scale, independent of price.
const products = [
  [
    [190, 'SEAC', 'Motus',
      'https://www.seacsub.com/wp-content/uploads/2022/SEAC%202022%20Collection%20PL-EL-RU-ZH-AR_80dpi.pdf#page=168',
      'Interchangeable blades sit at 22° to the pockets. See the Motus spread in the SEAC catalog.'],
    [250, 'C4 Carbon', 'UP Black',
      'https://c4carbon.com/freediving/en/product/fins-umberto-pelizzari/',
      'The black Umberto Pelizzari model has technopolymer blades and MB foot pockets.'],
    [590, 'BlackTech', 'Ice'],
    [750, 'Breier', 'FD 820 C8'],
    [980, 'Pathos', 'Ultimate'],
    [1525, 'Molchanovs', 'PRO Bifins 3 Carbon',
      'https://www.molchanovs.com/products/pro-bifins-3-carbon',
      'Open heels and a 28° pocket angle. The carbon blades come in several lengths.'],
    [1575, 'Alchemy', 'V3-30'],
  ],
  [
    [455, 'FINIS', 'Competitor',
      'https://www.finisswim.com/documents/TechSheets/Competitor_TechSheet.pdf#page=1',
      'A hand-tapered fiberglass blade with rubber foot pockets. Pocket color varies with size.'],
    [665, 'GoldFin', 'Freediving Hyper',
      'https://www.freedivershop.com/monofins/goldfin-freediving-hyper-monofin',
      'This 71 cm wide fiberglass blade has a thick neoprene wing and cast rubber pockets.'],
    [2410, 'Double K', 'Delfit', 'https://divingkk.net/product/double-k-delfit-monofin/2480/'],
    [1200, 'WaterWay', 'Freediving Glide', 'https://www.waterwayfins.eu/product/waterway-freediving-glide-fin'],
    [505, 'Leaderfins', 'Hyper Carbon',
      'https://www.leaderfins.com/us/monofins/hyper-carbon-monofin-with-neoprene-socks.html',
      'Carbon skins over fiberglass. The game uses the XL configuration with neoprene socks, about 72 cm wide and 68 cm long with 22° pockets.'],
    [1645, 'CETMA Composites', 'TARAS',
      'https://cetmacomposites-canada.com/en/home/74-monofin-taras.html',
      'The carbon TARAS measures 70 cm across and 70 cm from heel to tip. The game shows the white pockets and rails.'],
    [
      2000, 'Molchanovs',
      'PRO Monofin 4X Carbon',
      'https://www.molchanovs.com/products/pro-monofin-4x-carbon',
      'Carbon · Regular. The 70 cm blade and 30° open-heel pockets follow the competition model. The game uses a 73 cm overall length.',
    ],
  ],
  [
    [90, 'OMER', 'Alien'],
    [95, 'Adreno', 'Poseidon'],
    [140, 'Cressi', 'Atom'],
    [180, 'GULL', 'Anelia'],
    [115, 'Epsealon', 'Freezone'],
    [195, 'Octopus Freediving', 'Fluid Goggles 2.0', 'https://www.octopusfreediving.com/products/clear-fluid-googles-1',
      'The Fluid Goggles use water-filled eye cups and leave the nose accessible for a clip.'],
    [350, 'Hektometer', '2.0', 'https://www.hektometer.com/faq',
      'An expanding and folding membrane sits behind each flat lens. The nose stays clear for a clip.'],
  ],
  [
    [390, 'Beuchat', 'Zento'],
    [560, 'Fourth Element', 'Surface'],
    [610, 'Apnea Greece', 'Spirit'],
    [690, 'Orca', 'Zen V2'],
    [855, 'BESTDIVE', 'Smooth-Skin Classic'],
    [995, 'Trudive', 'Glide Skin Classic'],
    [1450, 'Oceaner', 'Comp'],
  ],
  [
    [440, 'Mares', 'Smart Apnea'],
    [510, 'Cressi', 'Nepto'],
    [660, 'Suunto', 'D4f'],
    [780, 'ATMOS', 'Mission One'],
    [2285, 'Shearwater', 'Teric'],
    [1520, 'Oceanic', 'Oceanic+ • Apple Watch Ultra'],
    [2290, 'Garmin', 'Descent Mk3'],
  ],
  [
    [95, '2bFree', 'Open Water'],
    [120, '29/71', 'Series 2'],
    [150, 'Octopus Freediving', 'Competition 120 cm',
      'https://www.octopusfreediving.com/products/white-competition-lanyard-120cm-one-hundred-twenty-cm',
      'Coated stainless steel cable with a composite carabiner. The simulated tether adapts to the discipline.'],
  ],
  [
    [55, 'Equalization Academy', 'Freediving nose clip', 'https://www.equalizationacademy.com/shop',
      'The original clip came with an adjustable cord. The equipment catalog includes discontinued items.'],
    [85, 'Apneautic', 'Nose Clip Pro'],
  ],
  [
    [45, 'One Breath', 'Reef buckle'],
    [95, 'One Breath', 'Streamline belt'],
    [130, 'One Breath', 'Race belt'],
  ],
  [
    [220, 'Deep Dive Xtasy', 'DDX'],
    [415, 'Lobster', 'Original'],
  ],
  [
    [235, 'Cressi', 'Piovra Dry', 'https://store.cressi.com/products/piovra-dry-backpack'],
    [670, 'Flipper', 'Wheeled hard case'],
  ],
  [
    [240, 'Subea', 'FRD 500 Deep 20',
      'https://support.decathlon.fr/bouee-dapnee-frd-500-deep-20-pour-un-atelier-jusqua-20m',
      'The supplied line is for sessions down to 20 m. Longer lines in the game are simulated separately.'],
    [360, 'Molchanovs', 'CORE Buoy', coreFloat.source,
      'Orange 500D tarpaulin, eight handles and a mesh compartment. The game models a 70 cm outer diameter, 50 cm opening and 20 cm high cover. The real buoy stores up to 30 m of line. Longer game lines are fictional.'],
  ],
  [
    [80, 'Mares', 'Dual', 'https://www.mares.com/en_US/product/dual-12'],
    [65, 'Cressi', 'Corsica', 'https://store.cressi.com/en-fr/products/psn0004'],
  ],
]
// Preserve save IDs and the original upgrade scale as equipment is added.
// A few entries use a material or workshop description in place of a model name.
const alternatives = [
  [
    [660, 'Carbonio GFT', 'Apnea90'],
    [875, 'Deep Apnea', 'Euros'],
    [760, 'DiveR', 'Handmade carbon'],
    [550, 'Freediver Shop', 'Full rail blades'],
    [885, 'H. Dessault', 'Fast HD'],
    [310, 'HammerHead', 'Kaudal Complete Fins',
      'https://hammerheadwebstore.com/products/kaudal-fins-complete-black.html',
      'Removable plastic composite blades with a 20° angle.'],
    [960, 'Iceberg', 'Pure Carbon'],
    [295, 'IST', 'Fathom Blue'],
    [735, 'M Technic', 'Soft carbon'],
    [765, 'Moana Waterman', 'Multi-axis carbon'],
    [325, 'Neptonics', 'Plastic Freediving Fins',
      'https://www.neptonics.com/products/neptonics-freediving-fins',
      'Featherlite is the name of the foot pocket. This configuration uses plastic blades.'],
    [850, 'Penetrator Fins', 'Ghost'],
    [510, 'Prussian Blue', 'PB-50'],
    [365, 'Saekodive', '2950 Tattoo'],
    [235, 'Spetton', 'Anniversary HT50'],
    [755, 'UltraFins', 'Carbon'],
    [235, 'Wettie', 'Ultimate Freediving Fins',
      'https://www.wettie.co.nz/products/fins-and-pockets/freedive-fins/wettie-ultimate-freedive-fins/'],
  ],
  [
    [730, 'Bondarev', 'Carbon Monofin',
      'https://www.freedivershop.com/monofins/finswimming/carbon-monofins/bondarev-carbon-monofin',
      'Raised ribs run along the carbon blade. Of the two listed pocket angles, the game uses 24°.'],
    [1190, 'Powerfins', 'Carbon Performance',
      'https://powerfins.fr/en/product/monopalme-haute-performances-carbone',
      'The custom pockets meet a carbon blade offered in seven stiffness grades. The three in-game flex settings are simplified.'],
    [1730, 'SpecialFins', 'Carbon monofin',
      'https://www.nauticexpo.com/prod/specialfins-ltd/product-32773-281630.html',
      'A fiberglass strip protects the carbon blade. The game shows the open-heel option.'],
    [915, 'SpeedFins', 'Hyper Dive',
      'https://speedfins.net/freediving/freediving-monofins/monofin-hyper-dive',
      'The Hyper Dive uses a fiberglass composite blade. SpeedFins also makes a separate carbon version.'],
  ],
  [
    [105, 'Aropec', 'M2-HF16'],
    [85, 'EVO', 'Flex'],
    [130, 'Evolve', 'FREEQ Deep'],
    [80, 'Imersion', 'Freediving Spirit'],
    [125, 'JBL Spearguns', 'Seeker'],
    [110, 'MAKO', 'Competitor'],
    [105, 'Ocean Hunter', 'Chameleon 2.0'],
    [135, 'Picasso', 'Infima'],
    [80, 'Problue', 'MS-249'],
    [175, 'RIFFE', 'Mantis'],
    [165, 'Rob Allen', 'Cubera'],
    [105, 'Scorpena', 'Apnea F1'],
    [125, 'Seasub', 'Sniper'],
    [95, 'Sigalsub', 'Sauron'],
    [110, 'Speardiver', 'Stealth'],
    [65, 'SpearPro', 'Deep'],
    [120, 'Sporasub', 'Mystic'],
    [65, 'Subea', 'FRD 120'],
    [100, 'Tilos', 'Titanica'],
    [130, 'TUSA', 'Lapis'],
    [85, 'XS Scuba', 'Ethos'],
  ],
  [
    [635, 'Abysse', 'Lotte'],
    [520, 'Elios Sub', 'Custom pool suit'],
    [745, 'MolaMola', 'Custom apnea suit'],
    [870, 'Polosub', 'Smooth skin'],
    [625, 'Seaquel', 'Signature'],
    [785, 'Waihana', 'Tropicam Black'],
    [920, 'Yamamoto', 'Custom suit · #45 PRO foam'],
    [715, 'Yazbeck', 'Freedive Training'],
  ],
  [
    [480, 'Aeris', 'F10'],
    [820, 'Amazfit', 'T-Rex Dual Solar'],
    [570, 'Aqualung', 'i200C'],
    [525, 'CREST', 'CR-F'],
    [605, 'Deep6', 'Excursion'],
    [760, 'Deepblu', 'COSMIQ+ Gen 5'],
    [450, 'DiveBud', 'Audible computer'],
    [1375, 'Divesoft', 'Freedom+'],
    [1550, 'Huawei', 'Watch Ultimate'],
    [215, 'North Edge', 'Aqua'],
    [975, 'Ratio', 'iDive'],
    [385, 'Salvimar', 'One Plus SensorPro'],
    [965, 'Scubapro', 'A2'],
    [355, 'SEAC', 'Driver'],
  ],
  [],
  [],
  [
    [65, 'Cressi', 'Marseille', 'https://store.cressi.com/products/pdb0007'],
    [85, 'Molchanovs', 'CORE Silicone', 'https://us.molchanovs.com/products/core-silicone-weight-belt'],
  ],
]
const palette = [0x48e0e0, 0xf7c647, 0xf2704f, 0xebeff6, 0x6896fc, 0x96ff99, 0x94faff, 0xff8257]
export const gear = slots.flatMap(([slot, base, stat, top], s) =>
  [[0, 'One Breath', base], ...products[s], ...(alternatives[s] || [])].map(([price, brand, name, source, note], i) => {
    const alt = i > products[s].length,
      model = i === 0 ? 0 : 1 + ((i - 1) % 7)
    const r = alt ? (3 + ((i * 7 + s * 13) % 17)) / 20 : i / products[s].length
    const ref = source
      ? { source, note: note || 'See the manufacturer’s specifications for this item.' }
      : brands.find((x) => x.name === brand)
    // Alternative cuts trade a little specialization for an additional perk.
    const extra = !alt
      ? null
      : s === 4
        ? { stat: 'eff', val: 1 }
        : s === 0 || s === 1
          ? { stat: 'glide', val: 2 }
          : { stat: 'pace', val: 3 }
    return {
      id: s + '-' + i,
      s,
      brand,
      name,
      slot,
      stat,
      val: Math.round(top * r),
      price,
      model,
      art: s < 9 ? s : 3 * (s - 9) + i,
      extra,
      color: palette[model],
      ref,
    }
  }),
)
// A second free fit, without renumbering any previous product or changing its bonuses.
gear.push({ ...gear.find(g => g.id === '2-0'), id: clubGoggles, name: 'Club fluid goggles', color: 0x89cedc })

// Studio contact sheet, four tiles across. Never use price order or a shared
// performance tier here. Each preview must point to its own saved product.
export const studioTiles = [
  '1-0', '1-1', '1-2', '1-3',
  '1-4', '1-5', '1-6', '1-7',
  '1-8', '1-9', '1-10', '1-11',
  '2-0', '2-6', '2-7', clubGoggles,
  '6-0', '6-1', '6-2', '10-2',
]
export function applies(s, ev) {
  return [
    ev.style === 'bi',
    ev.style === 'mono',
    !ev.pool,
    true,
    true,
    !ev.pool,
    ev.pool,
    ev.style !== 'static',
    ev.pool && ev.style !== 'static',
    true,
    !ev.pool,
    true,
  ][s]
}
export function extendKit(state) {
  if (!state.owned.includes(clubGoggles)) state.owned.push(clubGoggles)
  for (let i = 0; i < slots.length; i++) {
    const id = i + '-0'
    if (!state.owned.includes(id)) state.owned.push(id)
    if (!gear.find((g) => g.id === state.equipped[i] && g.s === i && state.owned.includes(g.id)))
      state.equipped[i] = id
  }
  return state
}
export function loadout(state, ev, site = sites[state.site] || sites[0]) {
  const set = slots.map(
    (_, i) =>
      gear.find((g) => g.s === i && g.id === state.equipped[i] && state.owned.includes(g.id)) ||
      gear.find((g) => g.s === i),
  )
  const tune = tuning(state.tune)
  const fit = fitting(tune, ev, site)
  const perks = {
    ...fit,
    eff: Math.min(0.1, state.completed.length * 0.01),
    suitModel: set[3].model,
    finModel: set[+(ev.style === 'mono')].model,
    finVariant: ev.style === 'mono' ? Number(set[1].id.split('-')[1]) : null,
    buoy: [0xff5527, 0xffdf12, 0xff651c][set[10].model],
    buoyModel: set[10].model,
    suit: set[3].color,
    watch: set[4].price ? set[4].color : 0xffc435,
    ...eyewear(set[2], set[6], ev.pool),
    fin: set[+(ev.style === 'mono')].color,
    strap: set[5].color,
    collar: fit.neckKg ? (set[8].price ? set[8].color : 0x26333c) : null,
    belt: set[7].price ? set[7].color : 0x070d12,
  }
  for (const g of set) {
    if (!applies(g.s, ev) || (g.s === 7 && !fit.beltKg) || (g.s === 8 && !fit.neckKg)) continue
    for (const perk of [g, g.extra]) if (perk) perks[perk.stat] = (perks[perk.stat] || 0) + perk.val / 100
  }
  if (tune.color) {
    const c = [0, 0x52f5e7, 0xff774a, 0xf6da56, 0xa8a6ff, 0xfefefe][tune.color]
    if (c) perks.suit = perks.fin = perks.mask = perks.livery = c
  }
  const blade = ev.style === 'bi' || ev.style === 'mono'
  perks.flex = blade ? tune.flex || 0 : 0
  if (perks.flex) {
    perks.speed = (perks.speed || 0) + 0.052 * perks.flex
    perks.eff -= 0.042 * perks.flex
  }
  return { set, perks }
}
export function fresh() {
  const kit = slots.map((_, i) => i + '-0')
  return {
    credits: 1250,
    owned: [...kit, clubGoggles],
    equipped: kit,
    site: 0,
    code: 'CWTB',
    target: 10,
    training: trainingProfile(),
    mode: 'Training',
    system: 'AIDA',
    tour: -1,
    completed: [],
    logs: [],
    sound: true,
    audioMix: {},
    rate: 1,
    quality: 'Auto',
    showFPS: true,
    assist: false,
    lighting: 'Daylight',
    contrast: false,
    view: 0,
    motion: true,
  }
}
export function buy(state, id) {
  const g = gear.find((x) => x.id === id)
  if (!g) return false
  if (!state.owned.includes(id)) {
    if (state.credits < g.price) return false
    state.credits -= g.price
    state.owned.push(id)
  }
  state.equipped[g.s] = id
  return true
}
