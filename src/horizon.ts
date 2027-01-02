import { waders, waderSlots } from './wading.ts'
import { waveOptics, domeOptics, lensHeight } from './wave-optics.ts'
import { surfaceIndex, windowOptics, windowMain } from './window-optics.ts'
import * as T from 'three'
import { sceneImage, shareImage } from './scene-image.ts'
import { coastalView, coveBearing, coveHorizon, pacificSky, pacificWaves } from './pacific.ts'
import { V, valueNoise, common, surfaceLight } from './ocean.ts'
import { bankRadius, forestSites, wakeCount } from './drift.ts'
import { shoresView } from './bathymetry.ts'
import { coastMatte, coastPlates } from './coast-depth.ts'
import { ShelfLight } from './shelf-light.ts'
import { ForestLight } from './forest-light.ts'
import { dahabShore } from './reef-light.ts'
import { islandBearing } from './littoral.ts'
import { avalonStation, avalonSky } from './avalon.ts'
import { islets, isletSky } from './islets.ts'
import { nightSea, openNight } from './nights.ts'
import { clearingLight, clearingSky, clearingWater } from './clearing.ts'

import { tubeRadii } from './float-fit.ts'
import { seaState, displacement } from './swell.ts'
import { drainCount } from './drainage.ts'
import { lensFilm } from './lens-film.ts'
import { diveGlow } from './dive-lights.ts'
export { displacement as pacificSwell }

// Position of each shoreline in its 4-row panoramic atlas. The four strips
// share a file request. Only the two active atlases are resident on the GPU.
const horizons = [
  0.833, 0.79, 0.796, 0.7, 0.796, 0.806, 0.72, 0.69, 0.735, 0.763, 0.711, 0.663, 0.896, 0.71, 0.775, 0.773,
  0.808, 0.72, 0.78, 0.74, 0.683, 0.78, 0.73, 0.681, 0.79, 0.715, 0.85, 0.8, 0.828, 0.763, 0.818, 0.731,
  0.827, 0.837, 0.711, 0.75, 0.855, 0.89, 0.818, 0.771, 0.763, 0.76, 0.579, 0.744, 0.838, 0.689, 0.664, 0.7,
  0.664, 0.8, 0.772, 0.69, 0.86, 0.805, 0.737, 0.68, 0.874, 0.813, 0.781, 0.74, 0.866, 0.817, 0.817, 0.827,
  0.782, 0.823, 0.78, 0.76, 0.798, 0.74,
]

// Looking away from the line should reveal the other side of the venue.
// Entries index the strips in coast0…29 (four strips per texture). Open
// water venues in the same region can share a seaward horizon.
const reverse = [
  70, 71, 84, 75, 91, 73, 75, 73, 74, 71, 74, 119, 82, 75, 74, 92, 93, 94, 95, 80, 81, 83, 73, 119, 71, 75,
  77, 119, 76, 74, 72, 72, 90, 89, 78, 85, 86, 87, 88, 72, 79, 79, 75, 76, 74, 71, 74, 118, 96, 97, 98, 99,
  100, 101, 102, 103, 104, 105, 106, 107, 108, 109, 110, 111, 112, 113, 114, 115, 116, 117,
]
const reverseHeight = [
  0.694, 0.694, 0.699, 0.766, 0.67, 0.622, 0.779, 0.766, 0.655, 0.67, 0.845, 0.689, 0.72, 0.777, 0.76, 0.8,
  0.752, 0.79, 0.77, 0.766, 0.801, 0.78, 0.856, 0.773, 0.742, 0.774, 0.76, 0.802, 0.794, 0.784, 0.811, 0.733,
  0.725, 0.773, 0.852, 0.846, 0.798, 0.782, 0.835, 0.786, 0.786, 0.799, 0.865, 0.852, 0.834, 0.835, 0.75,
  0.753, 0.655, 0.64,
]
const topMargin = {
  37: 0.089,
  38: 0.113,
  39: 0.072,
  61: 0.095,
  62: 0.1,
  63: 0.155,
  105: 0.113,
  106: 0.113,
  107: 0.133,
  113: 0.15,
  114: 0.15,
  115: 0.15,
}
function facing(row, level) {
  return {
    path: 'assets/coast' + Math.floor(row / 4) + '.webp',
    strip: row % 4,
    horizon: level,
    pad: topMargin[row] || 0.024,
  }
}
// These islets are computed instead of downloaded. That takes a few hundred
// milliseconds, so it is left to the warm-up, which has to wait for the driver
// anyway. Whoever draws one before that gets it finished on the spot.
function isletImage(id: number, low: boolean, layer: 'colour' | 'form') {
  const islet = islets[id], texture = new T.DataTexture()
  texture.image = { ...islet.size(low), get data() { return islet.picture(low)[layer] } }
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = texture.needsUpdate = true
  return texture
}
export function shoreViews(id) {
  if (islets[id]) return []
  if (id === 39) return [
    {path: 'assets/casino-point.webp', strip: 0, horizon: 620/724, pad: .012},
    {path: 'assets/avalon-bay.webp', strip: 0, horizon: 434/512, pad: .012},
  ]
  // The 3D platforms now occupy the foreground. Start the panorama
  // above the photographed blocks and the second strip's waterline.
  if (id === 4) return [facing(4, .647), facing(91, .763)]
  // The Cove and Shores each use a full near panorama. Casa Beach
  // occupies the bottom of the older three-view atlas.
  if (id === 30 || id === 31 || id === 70) {
    return [
      id === 30 ? { path: 'assets/la-jolla-cove.webp', strip: 0, horizon: coveHorizon, pad: 0.015 } :
      id === 31 ? { path: 'assets/kellogg-park.webp', strip: 0, horizon: 582/724, pad: 0.015 } :
        { path: 'assets/la-jolla.webp', strip: (4 * 614) / 887, horizon: (833 - 614) / 315, pad: 0.015 },
      {
        path:'assets/la-jolla-coast.webp',
        strip:id === 31 ? 0 : 2,
        horizon:(id === 31 ? 300 : 293)/362,
        pad:0.02
      },
    ]
  }
  const sinai = {9:[0,244], 1:[295,555], 24:[592,828]}[id]
  if (sinai) {
    const [top,base] = sinai
    return [
      {path:'assets/sinai.webp',strip:4*top/887,horizon:(base-top)/315,pad:0.015},
      // The far ridge meets the Gulf on row 945 of coast17. Account
      // for the .011 inset in shoreline() to match the near headland.
      facing(71,177/256+.011),
    ]
  }
  const back = reverse[id]
  return [facing(id, horizons[id]), facing(back, reverseHeight[back - 70])]
}

// Art direction distances in metres. The angular size of the near
// bank changes during a swim. Open water keeps a distant horizon.
// Pools, jungle basins and the San Diego shelf have their own geometry.
export function shoreRadius(site) {
  if (site.pool || site.indoor || forestSites.includes(site.id) || islets[site.id] || [30,31,70].includes(site.id)) return 0
  if (site.water === 'cenote') return 24
  return ({ 0: 43, 1: 66, 9: 95, 21: 51, 27: 88, 39: avalonStation(10).casino }[site.id] ??
    ({ reef: 135, blue: 160, lake: 320, med: 238, dahab: 130 }[site.water] || 280))
}

// Compass bearing of the middle of each shore photograph, as seen from the
// line. Approximate, but the sun sets behind the mountains at Dahab and over
// open water at Bonaire. Inland basins without a clear bearing are art.
const shoreBearing: Record<number, number> = {
  0: 240, 1: 280, 3: 110, 5: 65, 6: 75, 7: 5, 8: 45, 9: 260, 10: 10, 11: 290, 12: 290, 13: 90, 14: 285,
  19: 335, 20: 45, 21: 330, 22: 10, 23: 350, 24: 300, 25: 95, 26: 300, 27: 100, 28: 250, 29: 90, 32: 215,
  34: 315, 40: 180, 41: 60, 42: 145, 43: 40, 44: 95, 45: 320, 46: 45, 47: 280,
}
const nightAt = (id: number) => openNight(id, shoreBearing[id] ?? 180)
const sunsetAt = (id: number) => islets[id]?.sun ?? (270 - (shoreBearing[id] ?? 180)) * Math.PI / 180

// What the sky of each region usually carries on a fair day. Share of the
// sky under cumulus, size of the heaps, and strength and grain of the high
// sheet. Trade cumulus grow in small, even flocks below the inversion, the
// tropics of Asia pile them higher under cirrus, the desert has next to none.
const climates: [number[], number[]][] = [
  [[0, 3, 6, 13, 25, 34, 42], [.34, 2.1, .16, 1]],
  [[40, 41], [.38, 2.5, .10, 1]],
  [[8, 10, 14, 21, 28, 29, 32, 43, 44, 46], [.38, 1.6, .28, 1]],
  [[1, 9, 24, 45], [0, 1, .30, 1]],
  [[5, 7, 11, 22, 23, 26, 27, 71], [.18, 2.7, .28, 1]],
  [[12, 19, 20], [.36, 1.8, .22, 1]],
  [[47], [.13, 2.3, .34, 1]],
  // The broken sheet over a cool ocean.
  [[30, 31, 39, 70], [0, 1, .87, 0]],
]
// A tile of cloud noise, computed once. Sixteen cells across, with the finer
// octaves already summed: heaps, their frayed rims, and the high sheet.
let cloudTile: T.DataTexture | undefined
function cloudField() {
  if (cloudTile) return cloudTile
  const n = 128, sum = new Float32Array(3 * n * n)
  const octave = (channel: number, cells: number, weight: number) => {
    const salt = 31 * cells + 7 * channel, corner = (x: number, y: number) => {
      const h = Math.imul(x % cells + salt, 374761393) ^ Math.imul(y % cells + salt, 668265263), m = Math.imul(h ^ h >>> 13, 1274126177)
      return ((m ^ m >>> 16) >>> 0) / 4294967296
    }
    const grid = Float32Array.from({ length: (cells + 1) ** 2 }, (_, i) => corner(i % (cells + 1), i / (cells + 1) | 0))
    const at = Array.from({ length: n }, (_, i) => { const u = i * cells / n, f = u % 1; return [u | 0, f * f * (3 - 2 * f)] })
    for (let y = 0, i = channel; y < n; y++) {
      const [j, v] = at[y], row = j * (cells + 1), next = row + cells + 1
      for (let x = 0; x < n; x++, i += 3) {
        const [k, u] = at[x], a = grid[row + k], b = grid[next + k]
        sum[i] += weight * ((a + (grid[row + k + 1] - a) * u) * (1 - v) + (b + (grid[next + k + 1] - b) * u) * v)
      }
    }
  }
  for (const [channel, cells, weight] of [[0, 16, .64], [0, 43, .36], [1, 16, .52], [1, 35, .31], [1, 61, .17], [2, 16, .66], [2, 38, .34]]) octave(channel, cells, weight)
  const pixels = new Uint8Array(4 * n * n).fill(255)
  for (let i = 0; i < n * n; i++) for (let c = 0; c < 3; c++) pixels[4 * i + c] = 255 * sum[3 * i + c]
  cloudTile = new T.DataTexture(pixels, n, n)
  cloudTile.wrapS = cloudTile.wrapT = T.RepeatWrapping
  cloudTile.magFilter = T.LinearFilter
  cloudTile.minFilter = T.LinearMipmapLinearFilter
  cloudTile.generateMipmaps = true
  cloudTile.needsUpdate = true
  return cloudTile
}
export function fairSky(id: number) {
  const [, [heaps, size, sheet, grain]] = climates.find(([ids]) => ids.includes(id)) ?? climates[4]
  // No two neighbours in the list look at the same part of the clouds.
  const turn = id * 2.399963
  return {
    clouds: [heaps && heaps + .03 * Math.sin(5 * id), size, id === 30 ? 0 : 17.3 + 7.13 * id, sheet],
    grain: [Math.cos(turn), Math.sin(turn), grain],
  }
}

// Bearings of the evening sun and of a waxing moon at the California
// sites, in the coordinates of each panorama. Both agree with the sky.
const moonlight: Record<number, { sun: number, moon: [number, number] }> = {
  30: { sun: 1.785, moon: [.36, .31] },
  31: { sun: Math.PI, moon: [.42, .31] },
  39: { sun: 1.24, moon: [-.52, .36] },
  70: { sun: 2.54, moon: [.30, .33] },
  40: islets[40],
  71: islets[71],
}

// One light for the glitter on the water. Its strength passes through
// zero at the change from the sun to the moon.
export function keyOver(id: number, north: number, dusk: number, dir: T.Vector3, color: T.Vector3) {
  const place = moonlight[id]
  if (!place) return
  const aim = (lon: number, lat: number) => dir.set(
    Math.sin(lon + north) * Math.cos(lat), Math.sin(lat), -Math.cos(lon + north) * Math.cos(lat))
  if (dusk < .2) {
    dir.set(-.62, .49, -.62).normalize()
    color.set(1, .99, .95).multiplyScalar(1 - dusk / .2)
  } else if (dusk < .72) {
    aim(place.sun, .052)
    color.set(1, .70, .38).multiplyScalar(Math.min(1, (dusk - .2) / .2, (.72 - dusk) / .12))
  } else {
    aim(...place.moon)
    color.set(.66, .74, .82).multiplyScalar(Math.min(1, (dusk - .72) / .15))
  }
}

// On other coasts daylight already has its own glitter. Keep the path
// tied to the bearing in the panorama, including when we leave the buoy.
function grazingLight(id: number, north: number, dusk: number, dir: T.Vector3, color: T.Vector3) {
  const sun = dusk < .72
  const moon = sun ? null : nightAt(id).moon
  const lon = moon ? moon[0] : sunsetAt(id), lat = moon ? moon[1] : .052
  const up = Math.cos(lat)
  dir.set(Math.sin(lon + north) * up, Math.sin(lat), -Math.cos(lon + north) * up)
  if (sun) color.set(1, .715, .36).multiplyScalar(T.MathUtils.smoothstep(dusk,.26,.49)*(1-T.MathUtils.smoothstep(dusk,.58,.72)))
  else color.set(.66, .74, .82).multiplyScalar(T.MathUtils.clamp((dusk - .72) / .15, 0, 1))
}

export const skyCode = `
uniform sampler2D coast,outlook;
uniform sampler2D leaves;
uniform vec3 grove;
#ifdef SITE_OPEN_SKY
const float forest=0.;
#else
uniform float forest;
#endif
uniform float shoreRadius;
// Project from the actual eye (or reflection point) onto a finite dome
// behind the near grove. The low bank moves faster than the distant
// crowns, so approaching a root doesn't enlarge the background with it.
vec3 forestRay(vec3 origin,vec3 ray){
 if(forest<.5) return ray;
 float radius=shoreRadius+23.;
 vec3 d=normalize(ray);
 float b=dot(origin,d);
 float tHit=sqrt(max(0.,b*b+radius*radius-dot(origin,origin)))-b;
 return normalize(origin+d*max(.0,tHit));
}
uniform vec2 forecast;
uniform float offshore,loaded,north;
uniform vec3 nearShore,farShore;
#ifdef SITE_PACIFIC
const float pacific=SITE_PACIFIC, sinai=SITE_SINAI, headland=SITE_HEADLAND;
const float enclosed=SITE_ENCLOSED, course=SITE_COURSE;
#else
uniform float pacific, sinai, headland, enclosed, course;
#endif
#ifdef SITE_BAHAMAS
${islandBearing}
#endif
// Cylindrical projection with denser sampling near the two main sightlines.
// The sampling window stays within one atlas row even at the zenith.
#ifdef SITE_CAVERN
const bool cavern=true;
#else
const bool cavern=false;
#endif
vec2 shoreline(vec3 row,float lon,float lat,float curve,float local){
 float u=.5+mix(.28717,.314,local)*lon+curve*sin(2.*lon);
 #ifdef SITE_BAHAMAS
 if(row.x<.1){
   u=limestoneU(lon);
   float cliff=smoothstep(.53,1.19,abs(lon));
   float cut=noise(vec2(lon*14.,6.))-.5;
   lat=lat*(1.+.12*cliff)+.006*cut*cliff*(1.-smoothstep(.0,.066,lat));
 }else{
   // Sample a wider span of the sky above the headland so the
   // very last column of the seaward strip never becomes a streak.
   u=.5+.233*lon+.016*sin(1.8*lon);
 }
 #endif
 if(course>.5){
   // Meet on the outer palm trunks instead of dissolving opposing
   // roofs, spectator stands and awnings through one another.
   bool stand=row.x>1.;
   // Trunk centres in the 1536 px strips. Pair 166 with 1446,
   // and 1470 with 23. The near roof ends before the left trunk.
   u=(stand?.4782:.53255)+(stand?.2949:.27023)*lon+.04*sin(2.*lon);
   if(!stand) lat-=.023*smoothstep(1.,1.52,lon);
   lat=max(.0,lat);
 }
 float h=row.y-.011-lat*mix(3.76,3.03,local)+mix(1.53,.65,local)*max(0.,lat-.056);
 if(course>.5||enclosed>.5&&!cavern){
   float shoulder=.26+row.z;
   if(h<shoulder)h=row.z+.26*exp((h-shoulder)/.26);
 }else{
   // The photograph ends below the tops of cliffs and palms. Fold it back
   // there. Drawing out its last rows left them combed into streaks.
   float top=row.z+.012;
   if(h<top)h=min(2.*top-h,row.y-.011);
 }
 return vec2(clamp(u,.004,.996),1.-(row.x+clamp(h,row.z,min(.975,row.y+.114))*mix(1.,315.*4./887.,local))*.25);
}
uniform float sunsetAt;
uniform vec4 clouds;
uniform vec3 grain;
uniform sampler2D cloudField;
// Fair-weather cumulus. The heaps stand on one level and are cut there, so
// from below a grey base shows first and the white flanks rise behind it.
// Three levels of one field stand in for their height.
vec3 heaps(vec3 ray,vec3 sky){
 vec2 way=ray.xz/(max(0.,ray.y)+.075)*clouds.y, at=vec2(clouds.z+.014*t,.61*clouds.z);
 float limit=.69-.40*clouds.x;
 vec3 tufts=texture2D(cloudField,(way*5.3+at)*.0625).rgb-.5;
 float curl=.29*tufts.g+.115*tufts.b;
 vec3 field;
 for(int i=0;i<3;i++){
   vec2 q=way*(1.+.13*float(i))+at;
   float f=texture2D(cloudField,q*.0625).r+curl;
   if(i==0)field.x=f-limit;else if(i==1)field.y=f-limit-.035;else field.z=f-limit-.10;
 }
 // Integrate the three slices. Thin outer wisps let blue through.
 // A long path through the base casts a cool shadow. One sample
 // towards the light keeps the opposite side of each billow in shade.
 float thickness=dot(max(field+.025,vec3(0.)),vec3(1.,.75,.52));
 float heap=1.-exp(-10.*thickness);
 vec2 sun=vec2(-.707);
 #if defined(MOON_PATH) || defined(OPEN_PACIFIC)
 if(dusk>.2)sun=vec2(sin(sunsetAt+north),-cos(sunsetAt+north));
 #endif
 float cover=texture2D(cloudField,(way+at+.34*sun)*.0625).r-limit;
 float shade=smoothstep(.01,.56,thickness+.75*cover+.09*tufts.r);
 float rim=1.-smoothstep(.04,.21,thickness);
 vec3 c=mix(vec3(1.,.984,.95),vec3(.52,.613,.748),shade);
 c+=vec3(.115,.103,.074)*(rim+.67*tufts.r);
 // Far heaps stand in the haze of the horizon.
 return mix(sky,mix(vec3(.74,.85,.95),c,smoothstep(.03,.30,ray.y)),heap*smoothstep(.02,.12,ray.y)*.96);
}
// Above the angular range of the shoreline, intersect a horizontal layer.
// Both the camera and the mirror lenses see the same patterns in world space.
vec3 overhead(vec3 ray,float lat){
 if(forest>.5){
   // A fisheye lens centred on the zenith. The ring stays closed when
   // the camera pans, even across the two waterline photos' joins.
   // Wide pond at Carwash, narrower light well at Zapote. Remap the
   // opening while keeping the low edge registered to the bank.
   float radius=(1.570796-lat)*.337;
   radius*=1.+grove.z*smoothstep(.17,1.,lat);
   vec2 axis=ray.xz/max(.00001,length(ray.xz));
   axis=mat2(grove.x,grove.y,-grove.y,grove.x)*axis;
   vec2 uv=vec2(.5)+axis*radius;
   vec3 foliage=texture2D(leaves,uv).rgb;
   float open=smoothstep(.108,.87,lat);
   return foliage*mix(vec3(.53,.57,.67),vec3(.91,.98,.99),open)*(.99-.42*grove.z);
 }
 vec2 p=ray.xz/max(.105,ray.y);
 #ifdef SITE_CAVERN
 // Overhanging limestone, viewed from inside the air dome. Reuse the
 // local stone from high on the cave wall for the broken rock edges.
 vec2 rock=p/(1.+.42*length(p));
 float seams=noise(rock*7.)+.5*noise(rock*23.);
 vec2 cell=rock*vec2(16.,36.)+seams*.9;
 float lobes=noise(cell)+.37*noise(3.2*cell);
 float fissure=smoothstep(.36,.58,abs(lobes-.63));
 vec2 uv=vec2(.273,.296)+vec2(.096,.075)*rock+.012*vec2(lobes,seams);
 vec3 stone=texture2D(coast,vec2(uv.x,1.-(nearShore.x+uv.y)*.25)).rgb;
 #ifdef SITE_KIN_HA
 float pool=min(length((p-vec2(-.09,-.58))*vec2(.81,1.))-.125,
                length((p-vec2(.79,.44))*vec2(1.1,.74))-.078);
 #else
 float pool=length((p-vec2(.08,-.33))*vec2(1.,.86))-.29;
 #endif
 float rim=pool+.068*(seams-.78)+.039*(lobes-.62);
 vec3 limestone=mix(vec3(.43,.337,.205),stone,.53);
 limestone*=(.58+.43*lobes-.41*fissure)*(.44+.64*exp(-3.*abs(rim)));
 float crown=smoothstep(-.065,.002,rim+.055*(noise(p*89.)-.55));
 vec3 day=mix(vec3(.935,.99,1.),vec3(.23,.345,.11),crown);
 return mix(day,limestone,smoothstep(-.006,.004,rim))+.122*vec3(.84,.89,1.)*exp(-12.*abs(rim));
 #endif
 if(enclosed>.5){
   vec2 tile=p*vec2(2.1,1.5);
   vec2 grid=abs(fract(tile)-.5);
   vec2 sub=abs(fract(tile*vec2(4.,1.))-.5);
   float bar=smoothstep(.468,.496,max(grid.x,grid.y));
   float ribs=smoothstep(.45,.49,sub.x);
   float arch=smoothstep(.472,.499,abs(fract(tile.y*.333)-.5));
   // Pick up the actual roof colour and brightness of this venue.
   float row=1.-(nearShore.x+nearShore.z+.063)*.25;
   vec3 ceiling=(texture2D(coast,vec2(.31,row)).rgb+texture2D(coast,vec2(.57,row)).rgb+texture2D(coast,vec2(.72,row)).rgb)/3.;
   vec3 roof=mix(vec3(.365,.551,.641),vec3(.8,.94,1.),.42+.31*hash(floor(tile))+.23*ray.y);
   roof=mix(ceiling*vec3(.93,.97,1.)*(.78+.27*ray.y),roof,smoothstep(.07,.73,ceiling.g)*.86);
   roof*=1.-max(.17*ribs,max(.68*bar,.78*arch));
   vec2 light=abs(fract(tile*vec2(.5,.3333))-.5);
   roof+=vec3(.83,.92,1.)*(1.-smoothstep(.72,1.,max(light.x*3.,light.y*19.)));
   return roof;
 }
 // Every coast has its own part of the clouds. The Cove keeps the old one.
 // Longer paths near the horizon pass through a warmer suspended
 // layer over Sinai and a cool marine layer over the Pacific.
 float solar=clamp(dot(normalize(ray),normalize(vec3(-.62,.49,-.62))),0.,1.);
 float blue=smoothstep(.016,1.19,lat);
 vec3 sky=mix(vec3(.408,.664,.913),vec3(.071,.288,.593),blue);
 vec3 veil=mix(vec3(.853,.907,.949),vec3(.997,.849,.687),.88*sinai);
 float lower=exp(-max(.0,lat)*(8.1-2.7*sinai));
 sky=mix(sky,veil,(.53+.044*sinai)*lower);
 // Broad scattering around the sun leaves the zenith saturated.
 float halo=1./(1.+19.*(1.-solar));
 sky=mix(sky,vec3(1.,.941,.823),(.11+.12*sinai)*halo);
 sky+=vec3(.162,.148,.093)*halo*halo;
 // The high sheet. Broken over a cool ocean, combed into fibres elsewhere.
 float shade, vapor;
 if(grain.z>.5){
   vec2 q=mat2(grain.x,grain.y,-grain.y,grain.x)*ray.xz/max(.16,ray.y);
   q=(q+.55*texture2D(cloudField,q*.05+clouds.z).rb)*vec2(.0387,.194)+vec2(.00075*t+clouds.z,.327);
   shade=.785*texture2D(cloudField,q).b+.215*texture2D(cloudField,q*5.73).b;
   vapor=2.*smoothstep(.44,.86,shade)*smoothstep(.14,.27,lat);
 }else{
   vec2 q=p*vec2(1.7,2.6)+vec2(2.23+.012*t+clouds.z,5.23);
   shade=.52*noise(q)+.265*noise(q*2.4)+.142*noise(q*5.73)+.073*noise(q*14.37);
   vapor=smoothstep(.53,.71,shade);
 }
 sky=mix(sky,mix(vec3(.85,.92,1.),vec3(.98,.99,1.),shade),clouds.w*vapor);
 if(clouds.x>0.&&ray.y>.02)sky=heaps(ray,sky);
 // Keep a small hot core inside the aureole. Thick cloud leaves the
 // diffuse glow, but the disk itself disappears behind it.
 float clear=1.-.95*smoothstep(.65,.93,sky.r-.18*halo);
 float aureole=1./(1.+1360.*(1.-solar));
 float core=1.-smoothstep(.000035,.00019,1.-solar);
 return sky+vec3(1.,.92,.716)*clear*(1.4*core+.68*aureole+.12*halo*halo);
}
${pacificSky}
${nightSea}
${avalonSky}
${isletSky}
#ifndef SITE_OPEN_SKY
${clearingSky}
#endif
// Blue air and white clouds in a photograph taken by day.
float openAir(vec3 c,float lat,float far){
 #ifdef SITE_BAHAMAS
 // The limestone of the near shore is as pale as a cloud. Only a clear blue
 // counts as sky there, or the evening shines through holes in the cliff.
 float tint=c.b-c.r-.16*(1.-far);
 float blue=smoothstep(.06,.16,tint)*smoothstep(.42,.58,c.b);
 #else
 // Distant mountains are as blue, but never as bright.
 float blue=smoothstep(.03,.11,c.b-c.r)*smoothstep(1.05,1.17,c.b+.6*c.g);
 #endif
 #ifdef SITE_SNOW
 lat-=.10;
 #endif
 float cloud=smoothstep(.50,.62,c.r)*smoothstep(.64,.76,c.b)*smoothstep(.02,.07,lat);
 #ifdef SITE_BAHAMAS
 cloud*=mix(smoothstep(-.1,-.03,tint),1.,far);
 #endif
 return max(blue,cloud);
}
// Later hours in the same photograph. The glow stays on the side of the sun.
// Land in front of it turns a cool, dark face to the diver. Across from it
// the last light still reaches the pale rock.
vec3 lateLight(vec3 day,float air,float lat,float lon){
 if(dusk<=0.)return day;
 float v=dot(day,vec3(.3,.59,.11)), n=nightfall();
 vec3 c=day;
 if(n<1.){
   #ifdef SITE_CAVERN
   c=mix(day,vec3(v),.6)*vec3(.43,.53,.66);
   #else
   float w=cos(lon-sunsetAt);
   float lit=smoothstep(.21,.67,v)*(1.-smoothstep(-.7,.1,w));
   c=mix(mix(day,vec3(v),.35)*vec3(.39,.41,.52),day*vec3(.97,.74,.58),lit);
   if(air>0.)c=mix(c,eveningSky(day,lat,w),air);
   #ifdef MOON_PATH
   // Light scattered along the line of sight softens high ridges. Leave
   // the dark waterline at the foot of a nearby cliff intact.
   float dust=exp(-5.8*(1.-w))*smoothstep(.015,.23,lat)*(1.-air);
   c=mix(c,vec3(.93,.59,.38),.17*dust*(1.-.55*forecast.x));
   #endif
   #endif
   c=mix(day,c,lowSun());
 }
 #ifdef MOON_PATH
 return n>0.?mix(c,mix(day*vec3(.086,.118,.172)+vec3(.005,.012,.030),seaNight(day,lat,lon),air),n):c;
 #else
 return n>0.?mix(c,day*vec3(.080,.140,.178)+vec3(.010,.026,.087),n):c;
 #endif
}
vec3 originalSky(vec3 ray){
 float longitude=atan(ray.x,-ray.z)-north;
 longitude=mod(longitude+3.14159265,6.2831853)-3.14159265;
 float lat=atan(ray.y,length(ray.xz));
 float angle=abs(longitude);
 #ifdef SITE_AVALON
 return islandSky(ray,lat,longitude);
 #elif defined(SITE_ISLET)
 return isletSky(ray,lat,longitude);
 #endif
 if(pacific>.5)return pacificSky(ray,longitude,lat);
 // Separate the near coast from the distant horizon. The image edges
 // correspond to the two tips of the headland, matched to sea level.
 if(sinai>.5 && loaded>.5){
   // Fit the water marks in the 1774 × 887 atlas, measured from each
   // strip's top. At Lighthouse the beach recedes across the entire
   // left half, while the breakwater ends abruptly on the right.
   bool lighthouse=nearShore.x<.1;
   bool hole=!lighthouse && nearShore.x<2.;
   // The line sits off centre at the Blue Hole. Shift the shelters
   // towards the buoy view, keeping both capes fixed at ±π/2.
   float x=.5+.3125*longitude+(hole?.148*(1.-longitude*longitude*.4053):.05*sin(2.*longitude));
   float beach;
   if(lighthouse){
     beach=223.+24.*smoothstep(.024,.48,x)-6.*smoothstep(.70,.935,x)
                -14.*smoothstep(.928,.962,x);
   }else if(hole){
     // The first blue water in the Blue Hole strip lies between
     // rows 549 and 558. Keep the photographic surf behind the reef.
     beach=253.+7.*smoothstep(.0,.4,x)+smoothstep(.4,.58,x)-8.*smoothstep(.72,.83,x);
     beach+=3.*(noise(vec2(x*58.,4.))-.5);
   }else{
     beach=230.+6.*smoothstep(.0,.42,x)-10.*smoothstep(.58,1.,x);
   }
   // Hold the skyline in place while levelling the small strip of
   // photographed surf where it meets the wave field.
   float seaLine=mix(beach/315.,nearShore.y,smoothstep(.05,.205,lat));
   float y=seaLine-lat*2.51;
   vec2 p=vec2(clamp(x,.002,.998),1.-.25*nearShore.x-clamp(y,.014,.89)*315./887.);
   vec3 coastPhoto=texture2D(coast,p).rgb;
   float back=longitude-sign(longitude)*3.14159265;
   vec2 b=shoreline(farShore,back,lat*.88,.035,0.);
   // The Gulf of Aqaba has mountains behind the horizon. Let them recede
   // behind the much closer cape and keep the end of the reef intact.
   b.x=.684+.178*back;
   vec3 waterView=texture2D(outlook,b).rgb;
   // Reveal the Gulf behind the cape, down to sea level. The Blue Hole
   // ridge is brown. The other two have a second blue ridge, darker
   // than the sky. Finish before the photo runs out at 1.61 radians.
   float blue=smoothstep(.03,.167,coastPhoto.b-coastPhoto.r);
   if(!hole)blue*=smoothstep(.786,.878,coastPhoto.b);
   float transition=mix(smoothstep(1.535,1.606,angle),smoothstep(1.09,1.48,angle),blue);
   vec3 c=mix(coastPhoto,waterView,transition*offshore);
   float skyFade=smoothstep(.245,.353,lat);
   float stone=1.-smoothstep(.018,.14,c.b-c.r);
   skyFade=mix(skyFade,smoothstep(.310,.326,lat+.009*noise(ray.xz*140.)),stone);
   // The photograph and the sky must share a continuous aureole.
   // Follow the actual edge of the ridge down to the haze over the
   // Gulf. A horizontal cut here used to leave a dark band below the sun.
   float air=smoothstep(.12,.26,c.b-c.r)*smoothstep(.61,.79,c.b);
   float desert=1.-smoothstep(.12,.45,dusk);
   skyFade=max(skyFade,air*desert*smoothstep(.002,.084,lat));
   float cape=1.-smoothstep(.012,.28,lat);
   float sunward=clamp(dot(ray,normalize(vec3(-.62,.49,-.62))),0.,1.);
   float dust=desert*(1.-air)*(.05+.19*cape*smoothstep(.41,1.33,angle)+.09*sunward*sunward*sunward);
   c=mix(c,vec3(.903,.797,.712),dust*smoothstep(.0001,.034,lat));
   c=mix(c,overhead(ray,lat),skyFade);
   return lateLight(c,max(smoothstep(.09,.15,coastPhoto.b-coastPhoto.r),max(skyFade,transition*offshore)),lat,longitude);
 }
 float curve=mix(.057,.025,enclosed);
 float blend=mix(.127,.046,enclosed);
 if(course>.5)blend=.011+.036*smoothstep(.13,.23,lat);
 // At open coasts the two exposures meet along a receding point of
 // land. A vertical crossfade turns the last buildings into ghosts.
 float side=smoothstep(1.570796-blend,1.570796+blend,angle);
 float height=lat;
 #ifdef SITE_BAHAMAS
 float cape=angle*1.167;
 float fringe=smoothstep(1.09,1.78,cape);
 float ridge=.344*(1.-fringe);
 float cut=(noise(ray.xz*39.)-.5)*.023+(noise(ray.xz*134.)-.5)*.008;
 float boundary=ridge+cut*fringe;
 // Let the point drop below the distant beach before the two exposures meet.
 float crag=.026*(noise(ray.xz*16.)-.5)+.008*sin(cape*27.);
 boundary+=(crag+.46*cut)*smoothstep(1.22,1.52,cape)*(1.-smoothstep(1.59,1.71,cape));
 boundary-=.041*smoothstep(1.53,1.75,cape);
 float profile=smoothstep(boundary-.003,boundary+.003,lat);
 side=mix(smoothstep(1.08,1.21,cape)*profile,1.,smoothstep(1.692,1.776,cape));
 #else
 if(headland>.5){
   // Recede to the waterline, keeping the shoreline level. Displace
   // the end of the cape with the rock profile in world space.
   float cut=(noise(ray.xz*22.)-.5)*.045+(noise(ray.xz*89.)-.5)*.017;
   float rim=1.-smoothstep(1.24,1.756,angle);
   float scale=.70+.30*rim;
   height=lat/scale;
   float end=smoothstep(1.621,1.744,angle+cut);
   float silhouette=.266*rim+.031+cut-.055*end;
   silhouette+=.032*(noise(ray.xy*49.)-.5)*smoothstep(1.29,1.58,angle);
   side=max(end*.24,smoothstep(silhouette-.009,silhouette+.014,lat)*smoothstep(1.27,1.53,angle));
   side=mix(side,1.,smoothstep(1.685,1.754,angle));
   #ifdef SITE_AMED
   side=max(side,smoothstep(.90,1.55,-longitude));
   #endif
 }else if(course<.5 && enclosed<.5 && angle>1.11 && angle<1.87){
   // Bend the join up a ridge instead of across a vertical strip.
   float trail=.039*(noise(ray.xy*41.)-.5)+.067*(noise(ray.zy*13.)-.5);
   float slope=(clamp(lat,.0,.34)-.105)*.57;
   side=smoothstep(1.481,1.676,angle+trail+slope);
   height+=lat*.52*smoothstep(1.19,1.62,angle);
 }
 #endif
 vec3 c;
 if(loaded<.5)c=mix(vec3(.64,.83,.93),vec3(.22,.56,.86),clamp(lat*3.,0.,1.));
 else if(side<1.||offshore<.5){
   c=texture2D(coast,shoreline(nearShore,longitude,height,curve,0.)).rgb;
   #ifndef SITE_BAHAMAS
   if(headland>.5 && angle>1.){
     float blue=smoothstep(.065,.22,c.b-c.r)*smoothstep(.57,.76,c.b);
     float clouds=smoothstep(.68,.91,min(c.r,c.g))*smoothstep(.036,.13,height);
     side=max(side,max(blue,clouds)*smoothstep(1.01,1.54,angle));
   }
   #endif
   #ifdef SITE_BAHAMAS
   float cliff=smoothstep(.46,.87,abs(longitude-.14))*(1.-smoothstep(.13,.26,lat));
   vec2 p=vec2(longitude,lat)*85.;
   // Warm flecks catch the light on the exposed rock. Use the
   // slope of the strata to keep detail attached to the face.
   float ridge=noise(p*.47+noise(p*1.84)*.37);
   float grain=noise(p*2.88+ridge);
   float flank=cliff*smoothstep(.0,.035,lat)*(1.-smoothstep(.06,.2,c.b-c.r));
   c*=1.+flank*(.28*(ridge-.5)+.39*(grain-.5));
   c+=flank*vec3(.055,.044,.024)*smoothstep(.46,.75,grain*ridge);
   #endif
 }
 else c=vec3(0.);
 if(offshore>.5&&side>0.) {
   float back=longitude-sign(longitude)*3.14159265;
   #ifndef SITE_BAHAMAS
   // Only the centre of the seaward photo is open water. Stop
   // before the second shore can project through the end of the cape.
   if(headland>.5)back*=.405;
   #endif
   vec2 seaUV=shoreline(farShore,back,lat,curve,0.);
   vec3 other=texture2D(outlook,seaUV).rgb;
   #ifdef SITE_AMED
   float sunset=lowSun()*smoothstep(.0,.60,back)*(1.-smoothstep(.0,.33,lat));
   other=mix(other,other*vec3(1.17,.76,.61)+vec3(.22,.064,.0),sunset);
   #endif
   c=mix(c,other,side);
 }
 #ifdef SITE_BAHAMAS
 // Above the outline of the cliff every pale patch is a cloud again.
 float brow=.08+.21*smoothstep(.3,.95,abs(longitude-.14));
 float air=openAir(c,lat,max(side,smoothstep(brow,brow+.04,lat)));
 #else
 float air=openAir(c,lat,side);
 #endif
 #ifdef SITE_AMED
 // These photographs were taken late. The red haze left of Agung is sky.
 air=max(air,smoothstep(.60,.75,c.r)*smoothstep(.02,.06,lat)*smoothstep(.25,.5,-longitude));
 // At noon the same haze and cloud are white over blue.
 float late=smoothstep(-.16,.03,c.r-c.b)*smoothstep(.34,.56,c.r)*max(side,smoothstep(.25,.5,-longitude));
 vec3 noon=mix(vec3(.38,.56,.76),vec3(.80,.88,.95),smoothstep(.45,.86,dot(c,vec3(.3,.59,.11))));
 c=mix(c,noon,late*(1.-lowSun()));
 #endif
 // The lowest strip sits back in the shade behind the sunlit bank.
 if(forest>.5)c*=mix(vec3(.46,.55,.58),vec3(1.),smoothstep(.015,.144,lat));
 if(forest>.5 && lat>.072){
   float slope=lat+.068*(noise(ray.xz*22.)-.5)+.047*(noise(ray.xz*129.)-.5);
   c=mix(c,overhead(ray,lat),smoothstep(.101,.221,slope));
 }else if(lat>.167){
   float high=mix(nearShore.y-nearShore.z,farShore.y-farShore.z,side);
   // Finish the transition before the atlas runs out of vertical detail.
   float edge=clamp(.088+.271*high,.221,.34);
   float line=edge-lat;
   float trees=(1.-smoothstep(.02,.19,c.b-c.g))*(1.-enclosed)*(1.-air);
   float ridge=.019*noise(ray.xz*58.)+.009*noise(ray.xz*172.), palms=.043;
   if(enclosed<.5 && course<.5){
     float peak=.049*(noise(ray.xz*11.)-.56)+.022*(noise(ray.xz*36.)-.59);
     line+=peak*trees;
     #ifdef SITE_AMED
     palms=.018;
     #endif
     // Crowns and crags against the sky, as fine across as they are high.
     vec2 q=vec2(longitude,.8*lat);
     ridge=.034*noise(q*34.)+.021*noise(q*83.+7.)+.011*noise(q*211.);
   }
   #ifdef SITE_CAVERN
   line+=.08*(noise(ray.xz*18.)-.5)+2.*(ridge-.015);
   #endif
   float blending=mix(1.-smoothstep(enclosed>.5?-.035:.0,.105,line),1.-smoothstep(enclosed>.5?.0:.010,enclosed>.5?.039:.018,line+ridge-(enclosed>.5?.005:palms)),trees);
   blending*=smoothstep(.167,.223,lat);
   // Start the transition lower in clear air. Clouds and the edge
   // of a promontory keep the photograph all the way to the skyline.
   float blue=smoothstep(.22,.38,c.b-c.r)*smoothstep(.68,.90,c.b);
   blending=max(blending,blue*air*smoothstep(.162,.28,lat)*(1.-enclosed)*(1.-course));
   c=mix(c,overhead(ray,lat),blending);
   air=mix(air,1.,blending);
 }
 #ifndef SITE_OPEN_SKY
 if(forest>.5)return groveLight(c,ray,lat);
 #endif
 return lateLight(c,air,lat,longitude);
}

// Distant lights are in angular space. Sample them in the same direction
// as the coast so they remain fixed when reflected in water or mask glass.
vec3 windows(vec2 p,float spacing,float probability,float spread){
 vec2 g=p/spacing;
 vec2 cell=floor(g);
 float kind=hash(cell);
 if(kind>=probability)return vec3(.0);
 vec2 bulb=vec2(hash(cell+7.),hash(cell+31.));
 vec2 v=(fract(g)-.5-.52*(bulb-.5))*vec2(1.,spread);
 float r2=dot(v,v);
 float power=.76*exp(-r2*235.)+.247*exp(-r2*49.)+.071*exp(-r2*12.);
 return mix(vec3(1.,.64,.29),vec3(.61,.85,1.),smoothstep(.76,.87,bulb.x))*power*(.29+bulb.y);
}
vec3 nightCoast(vec3 ray){
 if(dusk<.37 || ray.y<-.004 || enclosed>.5 || forest>.5)return vec3(.0);
 float lon=atan(ray.x,-ray.z)-north;
 lon=mod(lon+3.14159265,6.2831853)-3.14159265;
 float lat=asin(clamp(ray.y,-1.,1.));
 vec3 glow=vec3(.0);
 if(sinai>.5 && abs(lon)<1.33 && lat>.003 && lat<.095){
   float street=.028+.006*sin(lon*28.);
   float h=nearShore.x<.1?.038:nearShore.x<2.?.024:.059;
   float district=1.-smoothstep(.9,1.31,abs(lon));
   glow+=vec3(.121,.071,.042)*district*exp(-abs(lat-street)*27.);
   glow+=windows(vec2(lon,lat),.023,.64,.86)*district*(1.-smoothstep(h*.52,h,abs(lat-street)));
 }
 #ifdef MOON_PATH
 return glow*smoothstep(.38,.84,dusk)+shoreLamps(lat,lon);
 #endif
 float clear=pacific>.5?.17:.32;
 if(ray.y>clear && forecast.x<.6){
   vec2 g=ray.xz/(ray.y+.21)*49.;
   vec2 star=floor(g);
   float brightness=hash(star+3.56);
   if(brightness>.943){
     vec2 delta=fract(g)-.18-.64*vec2(hash(star+7.),hash(star+12.));
     glow+=vec3(.69,.83,.98)*exp(-dot(delta,delta)*219.)*smoothstep(.943,1.,brightness)
       *smoothstep(clear,clear+.22,ray.y)*smoothstep(.68,.95,dusk)*(1.-forecast.x);
   }
 }
 return glow*smoothstep(.38,.84,dusk);
}
// Project onto a finite cylindrical shore. The open side faces away
// from the coast, so its displacement tends smoothly to zero. Distance
// to land also changes the apparent height, keeping sea level fixed.
vec3 coastRay(vec3 ray){
 #ifdef SITE_AVALON
 return ray;
 #endif
 // The backdrop starts at the far edge of the apron. A higher
 // viewpoint should reveal more of it beyond the nearest wall.
 if(course>.5 && coastalEye.w>0. && ray.y<.28){
   float horizontal=length(ray.xz);
   vec2 plane=ray.xz/max(.0001,horizontal);
   vec2 wall=vec2(15.05,30.)-sign(plane)*(coastalEye.xy-vec2(1.25,0.));
   vec2 path=wall/max(abs(plane),vec2(.0001));
   float drop=coastalEye.w/max(1.,min(path.x,path.y));
   ray.y+=horizontal*drop*(1.-smoothstep(-.02,.28,ray.y));
   return normalize(ray);
 }
 if(pacific>.5||coastalEye.z<.5||ray.y>.42)return ray;
 vec2 d=normalize(ray.xz);
 float coast=dot(d,vec2(sin(north),-cos(north)));
 float depth=mix(coastalEye.w,1.,smoothstep(-.34,.58,coast));
 vec2 eye=coastalEye.xy*depth*(1.-smoothstep(.16,.42,ray.y));
 float along=dot(eye,d);
 float range=sqrt(1.-dot(eye,eye)+along*along)-along;
 // At a low camera angle the foot of a finite cliff is below the
 // open-water horizon. Taper the shift toward the tips of the cape.
 float lift=(coastalEye.z-1.)*smoothstep(.0,.46,coast)*(1.-smoothstep(.12,.42,ray.y));
 return normalize(vec3(eye.x,lift,eye.y)*length(ray.xz)+ray*range);
}
vec3 panorama(vec3 ray){
 vec3 view=coastRay(ray);
 vec3 c=originalSky(view)+nightCoast(view);
 if(forecast.x<=.01&&forecast.y<=.01)return c;
 float shadow=dot(c,vec3(.21,.72,.07));
 float high=smoothstep(.02,.31,ray.y);
 float blue=smoothstep(.006,.139,c.b-c.r)*smoothstep(.0,.32,max(c.b,c.g));
 float sky=blue*max(.17,high);
 // Preserve sharp leaves, cliffs and buildings. Only replace the bright
 // sky, with the same layer in the mask, water reflection and distance.
 float amount=max(forecast.x,forecast.y);
 vec3 haze=vec3(.72,.8,.84)*(.99-.31*high)*(1.-.75*dusk);
 c=mix(c,vec3(.73,.84,.92)*shadow,amount*.43);
 if(sky>.01){
   vec2 p=ray.xz/max(.12,ray.y)+vec2(.012*t,-.01*t);
   float cloud=.61*noise(p*2.1)+.28*noise(p*4.6)+.11*noise(p*11.3);
   float opacity=smoothstep(.03,.19,cloud+amount-.95);
   c=mix(c,haze*(.75+.49*cloud),sky*opacity);
 }
 return mix(c,haze,.17*forecast.y)*(1.-.12*amount);
}
`
const vert = `
varying vec2 at;
varying vec3 eyeRay;
uniform mat4 unproject;
void main(){
 at=uv;
 vec4 v=unproject*vec4(position.xy,1.,1.);
 eyeRay=v.xyz;
 gl_Position=vec4(position.xy,.99999,1.);
}`

// A filtered reflection needs the average radiance over a small cone.
// Mipmapping the source photos would pull neighbouring sites into one
// another. Instead resolve the complete horizon, including its joins,
// into a tiny wraparound sky once, then build the roughness levels there.
const reflectionSky =
  'uniform float dusk,t;\n' + valueNoise + skyCode +
  `
  varying vec2 at;
  void main(){
    float angle=(at.x-.5)*6.2831853;
    float lat=at.y*1.65-.0792;
    vec3 dir=vec3(sin(angle)*cos(lat),sin(lat),-cos(angle)*cos(lat));
    gl_FragColor=vec4(panorama(dir),1.);
  }`

const frag =
  'uniform float dusk,t;\n' +
  valueNoise +
  skyCode +
  `
uniform sampler2D colorImage,distances,reflection,lightField;
uniform sampler2D reflectionSky;
uniform float skyLevel;
uniform mat4 mirrorView,unproject;
uniform vec3 eye,tint,channel;
uniform vec2 escort;
uniform vec3 pilotAt;
uniform vec4 wash;
#ifdef SITE_BAHAMAS
uniform vec4 bankLight;
#endif
#ifdef SAND_SHELF
uniform vec4 beach;
#endif
uniform float beachPhase;
uniform vec3 handL,handR;
uniform float draining;
uniform vec4 drips[${drainCount}];
uniform vec4 swimming;
uniform vec4 wakes[${wakeCount}];
uniform float swimTime;
uniform vec4 contact;
uniform float burst;
uniform float buoy,bodyNear,escortNear;
uniform vec2 tube;
uniform vec3 fabric;
uniform float nearClip,farClip,mirrorOn,planeHeight;
varying vec3 eyeRay;
varying vec2 at;
#if defined(OPEN_PACIFIC) || defined(MOON_PATH)
uniform vec3 keyLight,keyColor;
#endif
${diveGlow}
${waveOptics}
${domeOptics}
#ifndef SITE_OPEN_SKY
${clearingLight}
#endif

vec3 waterSky(vec3 direction,float blur){
 float az=atan(direction.x,-direction.z);
 float lat=atan(direction.y,length(direction.xz));
 vec2 uv=vec2(.5+.15915494*az,(lat+.0792)/1.65);
 return textureLod(reflectionSky,uv,max(.0,skyLevel+blur)).rgb;
}

#ifdef OPEN_PACIFIC
// The same picture by bearing and elevation, for directions already known.
vec3 skyAt(vec2 aim,float blur){
 return textureLod(reflectionSky,vec2(.5+.15915494*aim.x,(aim.y+.0792)/1.65),max(.0,skyLevel+blur)).rgb;
}
#endif
#ifndef SITE_OPEN_SKY
${clearingWater}
#endif

float linearZ(vec2 uv){
 float d=texture2D(distances,uv).r;
 return nearClip*farClip/(farClip-d*(farClip-nearClip));
}
vec3 farAway(vec3 ray){
 vec3 far=panorama(forestRay(eye,ray));
 #ifndef SITE_OPEN_SKY
 // The same veil of lit air that the bank computes for each of its points.
 if(forest>.5)far=show(pow(far,vec3(2.2))+keyLight(4.)*vec3(.0011,.0016,.0009));
 #endif
 return far;
}
#if !defined(SITE_OPEN_SKY)&&!defined(THRIFTY)
// This view has no multisampling, and leaves and roots thinner than a pixel
// would crawl as the swimmer moves. Average the finished image along each
// edge on the bank. Alpha tells how much of a tap is open backdrop.
vec3 bankEdges(vec3 ray,float along,bool above,bool open){
 vec4 m=open?vec4(0.):texture2D(colorImage,at);
 vec3 spot=eye+ray*along;
 if(!open&&spot.y<1.3&&length(spot.xz)<shoreRadius-2.6)return m.rgb;
 const vec3 luma=vec3(.3,.59,.11);
 vec2 px=1./vec2(textureSize(colorImage,0));
 vec4 a=texture2D(colorImage,at-px), b=texture2D(colorImage,at+px),
  c=texture2D(colorImage,at+vec2(px.x,-px.y)), d=texture2D(colorImage,at+vec2(-px.x,px.y));
 vec3 far=above&&min(min(a.a,b.a),min(min(c.a,d.a),m.a))<1.?farAway(ray):m.rgb;
 vec3 mid=m.rgb+far*(1.-m.a);
 vec4 l=vec4(dot(a.rgb,luma),dot(b.rgb,luma),dot(c.rgb,luma),dot(d.rgb,luma))+dot(far,luma)*(1.-vec4(a.a,b.a,c.a,d.a));
 float own=dot(mid,luma);
 float low=min(own,min(min(l.x,l.y),min(l.z,l.w))), high=max(own,max(max(l.x,l.y),max(l.z,l.w)));
 if(high-low<max(.025,high*.10))return mid;
 vec2 way=vec2(l.w+l.y-l.x-l.z,l.x+l.w-l.z-l.y);
 way=clamp(way/(min(abs(way.x),abs(way.y))+max(.0078,.03125*(l.x+l.y+l.z+l.w))),-8.,8.)*px;
 vec4 near=.5*(texture2D(colorImage,at-way*.1667)+texture2D(colorImage,at+way*.1667));
 vec4 wide=.5*near+.25*(texture2D(colorImage,at-way*.5)+texture2D(colorImage,at+way*.5));
 float level=dot(wide.rgb+far*(1.-wide.a),luma);
 if(level<low||level>high)wide=near;
 return wide.rgb+far*(1.-wide.a);
}
#endif
vec3 air(vec2 uv,vec3 ray,float range){
 #if !defined(SITE_OPEN_SKY)&&!defined(THRIFTY)
 return bankEdges(ray,range*length(eyeRay),true,range>=farClip*.99);
 #endif
 return range<farClip*.99?texture2D(colorImage,uv).rgb:farAway(ray);
}
#ifdef SITE_BLUE_HOLE
// The reef flat round the hole, half a metre under the surface. It runs along
// the shore on both sides and ends in a straight front towards the Gulf. The
// inner edge follows the walls below, 20.5 m from the line, and the saddle
// leaves a deeper gap. Swimmers turn back at 15 m, so it needs no near view.
// With the eye a hand above the water all of this is a line thinner than a
// wave. Look at it from the height of a head held up high instead.
vec3 reefFlat(vec3 c,vec3 ray,vec2 slope,float dist){
 float raise=mix(2.7,1.,smoothstep(.3,1.5,eye.y)), reach=dist*raise;
 if(reach<10.||dist<4.)return c;
 vec2 gulf=vec2(-sin(north),cos(north)), heading=normalize(ray.xz);
 // What one pixel covers along the line of sight. Anything smaller would
 // turn into level stripes, or glitter as the waves pass.
 float blur=raise*dist*dist/max(.05,eye.y)*2.*length(unproject[1].xyz)/float(textureSize(colorImage,0).y);
 // Waves in bearing and in the logarithm of the distance, so that they keep
 // their shape on the screen. Whole turns of the map close behind the head.
 float lap=atan(ray.x,-ray.z)*.15915494, away=log2(reach);
 vec4 roll=textureLod(windField,vec2(31.*lap+.045*t,.47*away-.05*t),clamp(log2(65.*blur/reach),1.,4.))-.5;
 vec4 chop=textureLod(windField,vec2(83.*lap-.06*t,1.3*away+.07*t),clamp(log2(170.*blur/reach),1.,5.))-.5;
 // This low a sight line meets the back of a crest metres before the trough
 // behind it. The edge of the reef rises and falls with every wave.
 vec2 spot=eye.xz+ray.xz*reach*(1.+.46*roll.r+.26*chop.r);
 vec2 at=vec2(dot(spot,vec2(gulf.y,-gulf.x)),dot(spot,gulf));
 float r=length(at), turn=atan(at.x,at.y);
 vec2 way=at/r;
 float fine=1.-smoothstep(.5,2.2,blur);
 // Buttresses with gullies between them, and here and there one of these cuts
 // through the whole lip. A cut as wide as the noise that picks the place took
 // eight metres of the rim away. They only ever open away from the swimmers.
 float ragged=noise(way*7.+19.)-.5, groove=noise(way*17.+5.), crumb=(noise(at*vec2(.83,.71)+11.)-.5)*fine;
 float cut=smoothstep(.57,.74,noise(way*4.3+31.))*smoothstep(.55,.80,groove), broad=noise(at*.17+3.);
 float inner=19.3+1.1*sin(2.*turn+.6)+.7*sin(5.*turn+1.)+2.4*ragged+1.2*crumb+1.7*groove+2.*cut;
 float front=29.+2.4*sin(.09*at.x+1.)+3.*(noise(vec2(.37*at.x,7.))-.5)+1.7*crumb;
 float soft=.5+.5*blur, back=r-inner;
 float light=(1.-.58*lowSun())*(1.-.83*nightfall())*(1.-.25*forecast.x);
 // Metres of water over the stone. The rim shelves up from the drop, pools
 // and sand channels cut into the flat, and it sinks away towards the Gulf.
 float rise=smoothstep(-1.2-soft,3.4+soft,back),fall=1.-smoothstep(front-3.5-soft,front+1.5+soft,at.y);
 float saddle=1.-smoothstep(.10,.24,abs(turn+.55));
 float over=.26+1.3*smoothstep(.56,.82,broad)+.8*smoothstep(.45,.8,groove)*(1.-smoothstep(1.,5.,back))
  +2.6*cut*(1.-smoothstep(1.5,5.5,back))+2.1*(1.-rise)+2.2*(1.-fall)+4.*saddle+.5*crumb;
 float cover=smoothstep(.0,.55,rise)*smoothstep(.0,.42,fall);
 if(cover>.0){
   // Heads of coral, dull brown and olive, with rubble and a little sand
   // between them. So flat a view stacks them up into short upright patches.
   float heads=.34*noise(way*52.+.27*r)+.40*mix(.5,noise(at*vec2(.62,.41)),fine)+.26*broad;
   vec3 bed=mix(vec3(.45,.39,.25),vec3(.86,.78,.62),smoothstep(.29,.48,heads));
   bed=mix(bed,vec3(1.,.91,.77),.85*smoothstep(.52,.68,heads));
   // The ripples overhead gather the sun in a net on whatever lies shallow.
   float net=textureLod(lightField,at*.13+vec2(.021,-.017)*t,clamp(log2(33.*blur),0.,6.)).b;
   bed*=1.+.8*(net-.27)*exp(-.6*over);
   // Two ways through the water take the red first. What the water itself
   // sends back is a soft green, and in the deep places only the sea is left.
   vec3 seen=bed*exp(-over*vec3(.32,.13,.15))+vec3(.05,.32,.34)*(1.-exp(-.9*over));
   // The faces of the waves that turn to the eye let it look in. The others
   // mirror the sky, and so does the whole flat the lower the eye is.
   float tilt=.55*dot(slope,heading)+.42*roll.b+.34*chop.b;
   float facing=clamp(.25-ray.y+tilt,.02,1.), mirrored=.02+.98*pow(1.-facing,5.);
   c=mix(c,seen*light,(1.-mirrored)*(1.-.30*lowSun())*cover*(1.-smoothstep(1.9,4.4,over)));
   // What swell there is spills over the lip and the highest heads in short
   // torn lines, and leaves the rest of the edge alone.
   float spill=smoothstep(.05,.45,rise)*(1.-smoothstep(.55,1.,rise))*(1.-cut)*smoothstep(.50,.72,noise(way*11.+vec2(.05,-.04)*t));
   float lace=smoothstep(-.01,.11,chop.a+.5*roll.a);
   c=mix(c,vec3(.80,.86,.84)*light,.8*spill*lace*(1.-saddle)/(1.+.25*blur));
 }
 // Small waves trip over the outer edge. They stand up from the water, so
 // meet the sight line above the front, not where it reaches the surface.
 float across=dot(ray.xz,gulf);
 if(across>.12){
   float path=(front-dot(eye.xz,gulf))/across;
   float x=dot(eye.xz+ray.xz*path,vec2(gulf.y,-gulf.x));
   float high=eye.y*raise+ray.y*path, pixel=blur*max(.01,-ray.y)*path/(raise*dist);
   float set=smoothstep(.46,.80,noise(vec2(.17*x-.21*t,.09*t)));
   float crest1=.15*set*smoothstep(.30,.78,noise(vec2(1.3*x-.9*t,.8*t)))*(1.-smoothstep(45.,75.,abs(x)));
   float foam=smoothstep(-.03-pixel,.0,high)*(1.-smoothstep(crest1-.5*pixel,crest1+.5*pixel+.004,high))*step(.012,crest1);
   c=mix(c,vec3(.86,.93,.92)*light,foam*(.35+.5*noise(vec2(5.*x,30.*high+2.*t))));
 }
 return c;
}
#endif
// Short, dispersive ripples created by the actual moving hands.
vec2 wake(vec2 spot,vec3 hand){
 vec2 d=spot-hand.xz;
 float r=length(d);
 float sweep=sin(34.*d.x+22.*d.y+3.1*t);
 float band=cos(68.*r-9.2*t+.67*sweep)+.36*sin(111.*r-13.1*t);
 return d/(r+.018)*(.194*band*exp(-6.1*r-12.*abs(hand.y)));
}
// At water level the critical reflection is nearly horizontal. The
// submerged part of the colour buffer already holds the float and the
// diver. Fold their image into just the near, grazing strip of ceiling
// while the dome passes through it. Fully wet frames use windowView.
vec3 wetDome(vec3 ray){
 vec3 wet=texture2D(colorImage,at).rgb;
 if(ray.y<=.001||ray.y>=.32||lensPlane.w<=-.052)return wet;
 // Keep the reflected image behind the rubber tube and the hood.
 if(eye.y+eyeRay.y*linearZ(at)<planeHeight-.003)return wet;
 float depth=max(.001,-lensPlane.w);
 vec2 hit=eye.xz+ray.xz*(.042+depth)/(.054+ray.y);
 vec2 roll=textureLod(windField,hit*.61+vec2(.049,-.15)*t,1.55).gb-.5;
 vec2 slope=roll*swell*.18;
 vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 r=reflect(ray,n);
 r.y+=depth*.74;
 if(r.y>=-.001)return wet;
 vec3 x=unproject[0].xyz,y=unproject[1].xyz;
 float forward=dot(r,unproject[2].xyz+unproject[3].xyz);
 if(forward<=.035)return wet;
 vec2 uv=.5+.5*vec2(dot(r,x)/dot(x,x),dot(r,y)/dot(y,y))/forward;
 float edge=max(abs(uv.x-.5),abs(uv.y-.5));
 if(edge>.5)return wet;
 float range=linearZ(uv);
 float strength=smoothstep(.001,.017,ray.y)*(1.-smoothstep(.08,.32,ray.y));
 strength*=(1.-smoothstep(.40,.50,edge))*(1.-smoothstep(.008,.044,depth));
 strength*=1.-smoothstep(3.3,6.6,range);
 vec3 image=texture2D(colorImage,uv).rgb*vec3(.64,.80,.90);
 return mix(wet,image,strength*.68);
}
void main(){
 vec3 ray=normalize(eyeRay);
 float rim=0.;
 float lip=0.;
 vec3 boundary=vec3(0.);
 // In the wet half of the frame sample the scene directly. Only a thin
 // curved film on the housing bends the image. Its upper lip reflects
 // the actual shoreline and its underside lies in shadow.
 if(lensPlane.w<.5){
   float line=domeLine(ray);
   if(line<-.0028){
     gl_FragColor=vec4(wetDome(ray),1.);
     return;
   }
   if(line<.0033){
     // Look through the same curved film from both sides of the
     // contact line. Refraction follows the inclined wave as we roll.
     vec2 slope=vec2(dot(lensPlane.xyz,unproject[0].xyz),
                     dot(lensPlane.xyz,unproject[1].xyz));
     vec2 bend=slope*inversesqrt(max(.0001,dot(slope,slope)));
     float film=1.-smoothstep(.0,.0028,-line);
     vec2 uv=at-bend*(.005*film+2.8*max(0.,line));
     vec2 spread=bend*(.002*film);
     vec3 wet=texture2D(colorImage,clamp(uv,.001,.999)).rgb*.5;
     wet+=texture2D(colorImage,clamp(uv+spread,.001,.999)).rgb*.25;
     wet+=texture2D(colorImage,clamp(uv-spread,.001,.999)).rgb*.25;
     vec3 sky=waterSky(vec3(ray.x,.035+film*.095,ray.z),1.15);
     // The shifting edge catches an image of the sky in short arcs.
     float broken=.5+.5*sin(49.*ray.x+24.*ray.z+5.*t+2.*sin(ray.x*41.-3.*t));
     float glint=1.-smoothstep(.00004,.00049,abs(line-.00057));
     wet=mix(wet,mix(channel,tint,.5)*(1.-.71*dusk),.23*film);
     wet*=1.-film*.31;
     boundary=mix(wet,sky,.13*film+glint*(.065+.32*broken));
     if(line<0.){
       gl_FragColor=vec4(boundary,1.);
       return;
     }
     lip=1.-smoothstep(.0,.0033,line);
   }
   // The last film of water on the housing transmits the near swimmer.
   // Keep the torso legible across the lower lip of the reflection.
   rim=(1.-smoothstep(.0,.065,line))*smoothstep(-.006,.015,lensPlane.w);
 }
 float sceneZ=linearZ(at);
 float rayLength=length(eyeRay);
 float along=sceneZ*rayLength;
 // Suppress runaway magnification if the crest momentarily rises
 // above the camera's optical centre.
 float hor=max(.022,eye.y)/max(.0001,-ray.y);
 // A downward ray can hit the trees before it hits water. In that case
 // no water exists at the hypothetical intersection behind the shore.
 // Do not extend the water plane under the bleachers.
 vec2 deck=abs(eye.xz+ray.xz*hor-vec2(1.25,0.));
 bool beyondPool=course>.5 && (deck.x>11. || deck.y>25.5);
 #ifdef OPEN_PACIFIC
 // The picture of the coast ends in surf just below sea level. Everything
 // under it is this surface, out to where a crest is thinner than a pixel.
 bool sky=ray.y>-.0052;
 #else
 bool sky=ray.y>=-.0005||hor>96.;
 #endif
 if(sky||beyondPool||(forest>.5&&length(eye.xz+ray.xz*hor)>shoreRadius+2.7)){
   gl_FragColor=vec4(mix(air(at,ray,sceneZ),boundary,lip),1.);
   return;
 }
 vec2 xz=eye.xz+ray.xz*hor;
 float distant=pacific>.5?smoothstep(4.,28.,hor):smoothstep(2.,13.,hor);
 float height=0.;
 #ifdef OPEN_PACIFIC
 // A first guess at the distance. Past arm's length the long swell is enough.
 if(distant<1.)height=(1.-distant)*(hor<3.?heightField(xz).x:swellExposure*(
   swellA.w*sin(dot(xz,swellA.xy)-swellA.z*t)+swellB.w*sin(dot(xz,swellB.xy)-swellB.z*t)));
 #else
 if(distant<1.)height=heightField(xz).x*(1.-distant);
 #endif
 float dist=max(.063,(max(eye.y,.03)-height)/max(.00001,-ray.y));
 xz=eye.xz+ray.xz*dist;
 vec3 wave=heightField(xz);
 dist=mix(dist,max(.063,(max(eye.y,.03)-wave.x)/max(.00001,-ray.y)),.63*(1.-distant));
 // Resolve a small bow wave against the depth buffer. Moving only the
 // reflection normal left the waterline fixed to the swimmer's chest.
 if(swimming.z>.002 && dist<5.){
   vec2 rel=eye.xz+dist*ray.xz-origin;
   float aft=.64-dot(rel,swimming.xy);
   float side=abs(dot(rel,vec2(swimming.y,-swimming.x)));
   float line=side-.125-.24*aft;
   float push=.73-.27*cos(swimming.w+.39);
   float bank=exp(-abs(line)*14.)*smoothstep(-.13,.14,aft)*(1.-smoothstep(.37,1.5,aft));
   float lift=swimming.z*push*bank*.021*(1.-smoothstep(4.1,5.,dist));
   dist=max(.063,dist-lift/max(.12,-ray.y));
 }
 if(along<min(dist,farClip*.98)-.002) {
   #if !defined(SITE_OPEN_SKY)&&!defined(THRIFTY)
   gl_FragColor=vec4(mix(bankEdges(ray,along,false,false),boundary,lip),1.);
   #else
   gl_FragColor=vec4(mix(texture2D(colorImage,at).rgb,boundary,lip),1.);
   #endif
   return;
 }
 vec3 spot=eye+dist*ray;
 vec2 slope=wave.yz;
 mat2 windRot=mat2(windAxis.x,windAxis.y,-windAxis.y,windAxis.x);
 slope+=windRot*windRipple(spot.xz*windRot)*swell;
 // Short cross-ripples break up the bright bands on near facets. The
 // wind map's mip levels damp them as their footprint falls below a pixel.
 #ifndef OPEN_PACIFIC
 if(dist<3.8) {
   vec2 crosswind=texture2D(windField,spot.zx*1.43+vec2(.24,-.61)*t).gb-.5;
   slope+=crosswind*(.11+.16*swellExposure)*swell*(1.-smoothstep(.63,3.8,dist));
 }
 #endif
 if(forecast.y>.01 && dist<8.){
   // A field of short-lived capillary rings around raindrop impacts.
   vec2 grid=spot.xz*4.7;
   float clock=t*2.45+hash(floor(grid))*12.;
   vec2 center=vec2(hash(floor(grid)+floor(clock)),hash(-floor(grid)+floor(clock)));
   vec2 dx=fract(grid)-.5-(center-.5)*.28;
   float d=length(dx), life=fract(clock);
   float ring=exp(-abs(d-life*.35)*66.)*(1.-life);
   slope+=.21*forecast.y*ring*dx/(.001+d);
 }
 float occlusion=0., bleed=0., crest=0., contactWave=0.;
 if(dist<6.){
   vec2 here=spot.xz;
   float nearFade=1.-smoothstep(4.1,6.,dist);
   // Keep the water in the shade of each body cooler and darker.
   float a=length((here-origin-vec2(.026,.037))*vec2(.76,1.));
   float b=length(here-escort);
   occlusion=.40*bodyNear*(1.-smoothstep(.126,.391,a))+.28*escortNear*(1.-smoothstep(.121,.343,b));
   // A breathing swimmer displaces water even between strokes. Crests
   // spread out from each chest and break up its own reflection.
   vec2 body=here-origin, guard=here-escort;
   float chest=bodyNear*(1.-smoothstep(.13,.65,a));
   float second=escortNear*(1.-smoothstep(.14,.52,b));
   float wavelet=wave.x*48.;
   contactWave=max(chest,second)*nearFade;
   slope+=nearFade*(body/(a+.03)*chest*.046*sin(a*67.-4.6*t+wavelet)
     +guard/(b+.03)*second*.039*sin(b*58.-4.1*t+wavelet));
   occlusion+=.16*contactWave;
   if(pilotAt.z>.01) {
     vec2 r=here-pilotAt.xy;
     float span=length(r);
     occlusion+=.28*pilotAt.z*(1.-smoothstep(.12,.34,span));
     slope+=r/(span+.02)*pilotAt.z*.018*sin(44.*span-4.3*t)*exp(-3.5*span);
   }
   slope+=(wake(here,handL)+wake(here,handR))*nearFade;
   if(draining>.5 && a<.93){
     // A short capillary wave runs out from each impact. Displace
     // reflected features, without painting a white circle on the sea.
     for(int i=0;i<${drainCount};i++){
       vec2 delta=here-drips[i].xy;
       float r=length(delta), age=drips[i].z;
       float front=r-.012-age*.42;
       float energy=drips[i].w*(1.-smoothstep(.04,.38,age));
       float ripple=energy*exp(-72.*abs(front))*cos(front*245.);
       slope+=.176*nearFade*ripple*delta/(.004+r);
       crest+=.085*max(0.,ripple);
     }
   }
   if(swimming.z>.002){
     // Shoulder bow wave curls out on each side and decays behind the
     // fins. Travel in metres keeps the ripples in the water on a glide.
     vec2 axis=swimming.xy;
     vec2 across=vec2(axis.y,-axis.x);
     vec2 d=here-origin;
     float trail=.64-dot(d,axis);
     float x=dot(d,across);
     float gap=abs(x)-(.125+.24*trail);
     float width=.12+.09*max(trail,0.);
     float energy=swimming.z*nearFade*smoothstep(-.16,.2,trail)*(1.-smoothstep(.62,3.,trail));
     float band=exp(-abs(gap)/width);
     float rolls=sin(55.*gap-4.7*t+wave.x*45.);
     // A standing bow ridge, then two smaller diverging crests. Motion
     // through the water advances the hull wave even during a glide.
     vec2 outward=across*sign(x)+.24*axis;
     float ridge=gap-.013*sin(12.*trail+swimming.w)-.31*wave.x;
     float crestLine=exp(-abs(ridge)*18.);
     float train=exp(-abs(ridge-.11)*9.)*sin(43.*ridge+.42*rolls);
     slope+=energy*outward*(band*rolls*.135+.255*crestLine*clamp(ridge*69.,-1.,1.)+.091*train);
     float kick=exp(-abs(trail-1.81)*2.8-abs(x)*3.7)*(.67+.33*cos(13.*trail-swimming.w));
     if(energy*(band+kick)>.004)slope+=energy*capillary(here*1.53+vec2(t*.02))*(2.4*band+5.1*kick);
     if(energy>.002){
     // Fine bubbles on the breaking edge and behind each fin beat.
     // Advect the patches in world space, so they trail behind the suit.
     // Use a low frequency field to vary the density and retain glints
     // from unresolved bubbles when the screen footprint grows on a phone.
     vec4 air=texture2D(windField,here*1.73+t*.053);
     float bubbles=texture2D(windField,here*.83+axis*t*.073+air.rg*.082).a;
     float foam=smoothstep(.38,.74,bubbles+.32*(air.b-.5))*(.28+.65*air.r);
     float press=.73-.27*cos(swimming.w+.39);
     float breaking=crestLine*press*(.43+1.07*air.a);
     crest+=energy*(.61*breaking+kick*.61)*foam;
     crest+=energy*(band*.19+kick*.32)*smoothstep(.43,.72,air.b);
     crest+=energy*.13*crestLine*(1.-smoothstep(.8,1.53,trail));
     }
     occlusion+=.26*energy*exp(-abs(x)*5.)*smoothstep(.0,.38,trail);
   }
   if(swimTime>0.){
     // A stroke sheds two wave packets. As they spread, rippled reflection
     // outlasts the small patch of broken water at the centre of each one.
     vec2 grain=texture2D(windField,here*.98+vec2(.09,-.025)*t).ra;
     for(int i=0;i<${wakeCount};i++){
       float age=swimTime-wakes[i].z;
       vec2 v=here-wakes[i].xy;
       float r2=dot(v,v);
       if(age>=0. && age<2.16 && r2<1.){
         float r=sqrt(r2+.0001);
         float gap=r-.065-.33*age+.026*grain.r+.34*wave.x;
         float power=wakes[i].w*nearFade*smoothstep(0.,.12,age)*(1.-smoothstep(.17,2.16,age));
         float band=1.-smoothstep(.0,.135+.046*age,abs(gap));
         slope+=power*band*(v/r)*(.147*cos(54.*gap+grain.g*1.9)+.054*(grain.r-.34));
         float eddy=1.-smoothstep(.0,.26+.084*age,r);
         crest+=power*(.102*band+.59*eddy)*smoothstep(.392,.697,grain.g);
       }
     }
   }
   if(forest>.5)occlusion+=.62*smoothstep(shoreRadius-1.7,shoreRadius+.08,length(here));
   if(buoy>.5){
     vec2 radial=here+vec2(0.,.49);
     float r=length(radial);
     float edge=max(0.,abs(r-tube.x)-tube.y);
     bleed=exp(-edge*17.);
     occlusion+=.54*exp(-edge*7.2);
     slope+=radial/(r+.04)*(.061*cos(49.*edge-4.2*t)*exp(-edge*5.8))*nearFade;
   }
   if(contact.w>.0){
     vec2 d=here-contact.xy;
     float r=length(d);
     float band=r-.116-contact.z*.60;
     float strength=contact.w*exp(-5.5*abs(band));
     float ripple=sin(57.*band+wave.x*54.);
     slope+=strength*(d/(.03+r)*ripple*.32+capillary(here*2.6)*2.8);
     crest+=strength*smoothstep(.13,.62,texture2D(lightField,here*1.35+wave.y*.03).b)*(.57+.36*ripple);
   }else if(contact.w<0.){
     // Somebody came up here. The water they lifted falls back white and torn
     // around the neck. What runs out from it is no circle: every stretch has a
     // pace of its own, most are missing, and the waves soon swallow the rest.
     vec2 d=here-contact.xy;
     float r=length(d), age=contact.z, power=-contact.w;
     if(r<1.9){
       vec2 way=d/(.02+r);
       vec4 uneven=texture2D(windField,way*.11+vec2(.37,.71)*burst);
       vec4 fine=texture2D(windField,here*1.9+way*(.03-.12*age)+wave.xy*.05+burst);
       vec4 grain=texture2D(windField,here*5.3-way*.16*age+fine.rg*.09);
       float reach=.13+age*(.24+.44*uneven.g)+.16*(uneven.a-.5);
       float inside=reach-r+.10*(fine.g-.5)+.16*wave.x;
       float arc=smoothstep(.47,.60,uneven.b+.55*(fine.r-.5))*smoothstep(-.05,.05,inside)*exp(-5.*max(0.,inside));
       float ring=sin(27.*inside+5.*fine.b)*arc*power*(1.-smoothstep(.35,1.7,age))/(.75+1.3*r);
       slope+=way*ring*.42;
       // The churned patch: lumps of foam with dark water between them.
       float patchy=1.-smoothstep(.13,.36+.34*min(1.,age)+.40*(uneven.r-.5),r+.22*(fine.a-.5));
       float white=smoothstep(.0,.07,age)*(1.-smoothstep(.80,1.9,age));
       float clump=texture2D(windField,here*.83+way*.05*age+burst*.7).a;
       // Bubbles finer than the wind map, so that close up no square of it shows.
       float bubbly=.34*(noise(mat2(.8,.6,-.6,.8)*here*310.+9.*fine.rg)-.5)+.22*(noise(mat2(.5,.866,-.866,.5)*here*730.)-.5);
       float lace=smoothstep(.0,.20,.40*fine.a+.42*grain.a+.34*clump+.26*(grain.g-.5)+bubbly-.80+.29*patchy*white);
       slope+=(grain.gb-.5)*patchy*white*power*1.5;
       crest+=min(1.,power*1.5)*white*smoothstep(0.,.35,patchy)*lace*1.25;
       crest+=.5*power*max(0.,ring)*smoothstep(.5,.7,grain.a);
     }
   }
   occlusion=clamp(occlusion*nearFade,0.,.74);
   bleed*=nearFade;
 }
 #ifdef OPEN_PACIFIC
 // Metres of water behind one pixel, along the line of sight. Waves
 // shorter than that turn from shape into roughness.
 float pixelSize=2.*length(unproject[1].xyz)/float(textureSize(colorImage,0).y);
 float stretch=pixelSize*dist*dist/max(.10,eye.y);
 float lost=clamp(.143*log2(stretch)+1.,0.,1.);
 float sea01=clamp(.42+.62*swell*swellExposure,.4,1.15);
 float rough=mix(.0007,.0195*sea01,lost*lost);
 float rms=sqrt(rough);
 slope*=1.-.74*lost;
 // Only waves longer than a hand bend what is seen through them.
 vec2 bend=mix(wave.yz,slope,.25);
 vec2 ruffle=vec2(0.);
 if(dist<5.){
   // Centimetre ripples break the glare into needles close to the lens.
   vec2 fine=texture2D(windField,spot.xz*3.7+vec2(-.31,.52)*t+slope*.05).gb-.5;
   ruffle=fine*.42*(1.-smoothstep(1.8,5.,dist));
   if(dist<2.6){
     vec2 needles=texture2D(windField,spot.zx*6.7+vec2(.63,-.38)*t+slope.yx*.04).gb-.5;
     ruffle+=needles*.62*(1.-smoothstep(.9,2.6,dist));
   }
   ruffle*=swell;
   slope+=ruffle*.42;
 }
 // Metre-space samples converge to their average far out. Carry on with
 // crests in angular space, closed around the camera, whose spacing
 // recedes with distance. Bearing and range stay independent.
 float turn=0.;
 if(dist>3.5){
   float range=log2(dist);
   turn=atan(ray.x,-ray.z)*.15915494;
   float lod=.2+2.1*lost;
   vec2 crossSea=textureLod(windField,vec2(5.*turn+.024*t,.157*range-.028*t),lod).gb-.5;
   vec2 roll=textureLod(windField,vec2(19.*turn+.031*t,.339*range-.046*t)+crossSea*.052,lod+.3).gb-.5;
   vec2 chop=textureLod(windField,vec2(47.*turn-.043*t,.93*range-.083*t)+roll*.09,lod+.3).gb-.5;
   float strength=smoothstep(3.5,11.,dist)*swell;
   slope+=strength*(ray.xz*(.15*roll.y+.16*crossSea.y+.13*chop.y)+vec2(ray.z,-ray.x)*(.15*roll.x+.10*chop.x));
 }
 float sight=max(.004,-ray.y);
 // Crests hide the far side of every wave, so the faces in view lean
 // towards the eye, the more so the lower it is.
 float lean=.8*rough/(.8*rms+sight);
 vec2 tipped=slope+normalize(ray.xz)*lean;
 vec3 normal=normalize(vec3(-tipped.x,1.,-tipped.y));
 vec3 bounce=reflect(ray,normal);
 // A ray sent down meets the next wave, which passes on the sky.
 float second=smoothstep(.03,-.16,bounce.y);
 bounce.y=sqrt(bounce.y*bounce.y+.0030);
 // Where a wave sweeps the reflection over a wide angle within a pixel,
 // take the average, or every patch of sky gets a dark outline.
 float swept=log2(max(1.,78.*exp2(skyLevel)*length(vec2(dFdx(bounce.y),dFdy(bounce.y)))));
 // One sharp image for the coast, its lamps and the low sun. One wide
 // image for the sky over all the facets too small to see.
 vec2 aim=vec2(atan(bounce.x,-bounce.z),atan(bounce.y,length(bounce.xz)));
 vec3 image=skyAt(aim,max(mix(1.7,.5,min(1.,dusk*2.))+1.2*lost,swept+.6));
 vec3 glow=skyAt(aim+vec2(0.,.03+.9*rms),2.6+1.4*lost);
 vec3 reflected=mix(image,glow,.34+.22*lost)*(1.-.22*second);
 // Whatever outshines the sky behind it, a lamp, a lit wall or a pale
 // bluff, leaves a broken column. Some facet always finds it.
 vec3 beacon=vec3(0.);
 #if defined(SITE_AVALON)||defined(SITE_ISLET)
 const float daylit=.55;
 #else
 const float daylit=0.;
 #endif
 if(dusk+daylit>0.&&dist>3.5){
   float column=.062+.042*sin(11.*slope.x+17.*slope.y);
   float aside=dot(slope,vec2(-ray.z,ray.x));
   beacon=skyAt(vec2(6.2831853*turn+.55*aside,column),.25+.9*lost);
   // At night only lamplight counts, not the paler sky low over the sea.
   float warm=mix(1.,smoothstep(-.13,.0,beacon.r-beacon.b),nightfall());
   beacon=max(vec3(0.),beacon-glow)*warm*smoothstep(3.5,8.,dist);
   beacon=vec3(beacon.r,clamp(beacon.g,beacon.r*.73,beacon.r*.86),max(beacon.b,beacon.r*.40));
 }
 if(mirrorOn>0.){
   vec4 projected=mirrorView*vec4(spot,1.);
   vec2 uv=.5+.5*projected.xy/projected.w;
   uv+=slope*vec2(.31,.43)*min(1.,dist)*(.98+.28*contactWave);
   if(min(uv.x,uv.y)>0.&&max(uv.x,uv.y)<1.){
     vec4 creature=texture2D(reflection,uv);
     float coherence=.40+.49*max(contactWave,bleed)+.15*occlusion;
     if(wash.w>.001)coherence+=.39*smoothstep(.35,.96,dist/wash.x);
     reflected=mix(reflected,creature.rgb,creature.a*min(1.,coherence));
   }
 }
 // Fresnel averaged over the unresolved facets.
 float facing=clamp(dot(-ray,normal),0.,1.);
 float fresnel=.02+.98*pow(1.-facing,5.*exp(-2.69*rms))/(1.+13.*rough/sqrt(rms));
 float thickness=max(.0,along-dist);
 // Bend the image by the shorter of the two paths, where the ray leaves
 // and where it lands. Both sides of a silhouette then move together.
 vec2 lens=bend*vec2(.145,.170)/max(1.,dist*.7)*(1.-rim);
 float reachable=min(thickness,max(0.,linearZ(clamp(at+lens*.5,.001,.999))*rayLength-dist));
 vec2 rf=clamp(at+lens*clamp(reachable*2.2,.03,1.),.001,.999);
 float behind=linearZ(rf);
 if(behind*rayLength<dist){rf=at;behind=sceneZ;}
 float water=max(0.,behind*rayLength-dist);
 // Four metres of this water hide everything behind it.
 vec3 through=vec3(0.);
 if(water<4.5||rim>0.)through=texture2D(colorImage,rf).rgb;
 // Light scattered back out of the water. The Shores shelf is the
 // greenest, over sand. Catalina looks into clear blue depth.
 #ifdef SITE_AVALON
 vec3 sea=vec3(.022,.225,.325), sunlit=vec3(.045,.34,.41);
 #elif defined(SITE_ISLET)
 vec3 sea=vec3(.012,.150,.335), sunlit=vec3(.030,.285,.440);
 #else
 vec3 sea=atShores()?vec3(.092,.246,.240):vec3(.050,.212,.242);
 vec3 sunlit=atShores()?vec3(.150,.362,.318):vec3(.108,.335,.325);
 #endif
 // Thin crests and faces turned to the light let the green through.
 float thin=clamp(.42+6.5*wave.x*(1.-lost)+1.1*dot(slope,ray.xz),0.,1.);
 sea=mix(sea,sunlit,thin*.62);
 // Light spreads sideways in the water, so its colour follows the broad waves.
 // The ripples on them only blur the cosine to the low sun.
 vec2 leaning=wave.yz*(1.-.74*lost)+normalize(ray.xz)*lean;
 float upright=keyLight.y-dot(leaning,keyLight.xz);
 float facingSun=.5*(upright+sqrt(upright*upright+.64*(rough+.006)))*(1.-forecast.x);
 sea=mix(sea,lateWater(sea,facingSun),lowSun());
 sea=mix(sea,vec3(.032,.074,.106)+.12*sea,nightfall());
 sea*=1.-.25*forecast.x;
 float throughWater=water*mix(1.29,2.63,smoothstep(.0,1.,-ray.y));
 vec3 transmitted=mix(through*vec3(.70,.92,.97),sea,1.-exp(-throughWater));
 transmitted=mix(transmitted,sea,smoothstep(2.,10.,dist));
 transmitted*=1.-occlusion;
 reflected=mix(reflected,fabric*(1.-.61*dusk),bleed*.53);
 vec3 c=mix(transmitted,reflected,fresnel);
 c+=beacon*(1.-occlusion)*mix(mix(daylit,.42,min(1.,dusk*3.)),1.9,nightfall())*(.35+.65*lost);
 // Sun, evening sun or moon: the share of facets that send it to the eye.
 // Near by it is a few hard glints, far off the same light is a path.
 vec3 halfway=normalize(keyLight-ray);
 vec2 needed=-halfway.xz/max(.05,halfway.y)-slope-ruffle;
 float spread=rough+.0025;
 float share=exp(-dot(needed,needed)/(2.*spread))/(6.2832*spread);
 float glint=share*(.02+.98*pow(1.-max(0.,dot(keyLight,halfway)),5.))/max(.12,sight);
 float dazzle=(1.-exp(-glint*mix(.017,.05,min(1.,dusk*2.))))*(1.-occlusion)*(1.-forecast.x*.9);
 c=c*(1.-dazzle)+mix(keyColor,vec3(1.,.95,.84)*max(keyColor.r,keyColor.b),.6*dazzle*dazzle)*dazzle;
 vec3 seaGlare=glow;
 #else
 // Suppress the fine wind-ripple normals once a single pixel spans
 // more than one ripple. The larger waves still carry the reflection.
 // Looking through the mask puts the eye close to the surface,
 // so the same grazing footprint occurs much sooner.
 float filterRange=dist*sqrt(.48/clamp(eye.y,.13,.48));
 slope*=pacific>.5?1.-.79*smoothstep(3.5,21.,filterRange):1.-.83*smoothstep(3.,16.,dist);
 // On a long return across open water, metre-space samples converge
 // to their average and stretch the cliff into a featureless stripe.
 // Keep the broader crests in angular space with a receding wavelength.
 if(dist>4. && course<.5 && enclosed<.5 && forest<.5){
   float range=log2(dist);
   // An integral number of periods around the camera keeps the wrap
   // closed. Independent azimuth and range prevent the wave field from
   // collapsing onto a single diagonal at a particular viewing angle.
   float turn=atan(ray.x,-ray.z)*.15915494;
   vec2 patches=vec2(5.*turn+.024*t,.157*range-.028*t);
   float lod=pacific>.5?.4+2.7*smoothstep(5.,31.,filterRange):smoothstep(7.,39.,dist)*2.65;
   vec2 crossSea=textureLod(windField,patches,lod).gb-.5;
   vec2 bands=vec2(19.*turn+.031*t,.339*range-.046*t);
   vec2 roll=textureLod(windField,bands+crossSea*.052,lod+.57).gb-.5;
   float strength=smoothstep(4.,11.,dist)*(1.-smoothstep(26.,80.,dist));
   float curl=pacific>.5?.148*roll.y+.157*crossSea.y:.21*roll.y+.105*crossSea.y;
   slope+=strength*swell*(ray.xz*curl+vec2(ray.z,-ray.x)*roll.x*.13);
 }
 vec3 normal=normalize(vec3(-slope.x,1.,-slope.y));
 vec3 bounce=reflect(ray,normal);
 float returnAngle=bounce.y;
 bounce.y=max(.001,bounce.y);
 // At grazing angles many small facets contribute to a pixel. Filter
 // their radiance before resolving the Fresnel term. The direct view of
 // the shore above the waterline remains at full resolution.
 float rough=.27+.38*swell+.61*swellExposure;
 float footprint=smoothstep(1.3,9.,dist);
 vec3 seaGlare=atShores()?mix(vec3(.252,.436,.38),tint,.18):mix(vec3(.28,.431,.503),tint,.13);
 seaGlare*=1.-.78*dusk;
 vec3 reflected=seaGlare*vec3(.69,.82,.86);
 float blocked=0.;
 if(returnAngle>-.093){
   // Keep silhouettes on sheltered coasts. At this angle an extra
   // mip level can blur a whole row of beach houses into the sky.
   float sheltered=wash.w>.001 ? 1.-smoothstep(.16,.76,swellExposure) : 0.;
   float blur=mix(.87-.49*sinai,.19,sheltered);
   #ifndef SITE_OPEN_SKY
   // Trees shelter the pond. Their image stays dark and distinct out to the bank.
   vec3 sky=waterSky(forestRay(spot,bounce),.35*rough+.55*footprint);
   if(mirrorOn<.5)sky=bankImage(spot,bounce,sky);
   #else
   vec3 sky=waterSky(forestRay(spot,bounce),rough+blur*footprint);
   sky=mix(sky,seaGlare,(.39-.21*sheltered)*smoothstep(5.,26.,dist));
   #endif
   reflected=mix(reflected,sky,smoothstep(-.093,.044,returnAngle));
 }
 if(mirrorOn>0.){
   vec4 projected=mirrorView*vec4(spot,1.);
   vec2 uv=.5+.5*projected.xy/projected.w, calm=uv;
   uv+=slope*vec2(.31,.43)*min(1.,dist)*(.98+.28*contactWave);
   if(min(uv.x,uv.y)>0.&&max(uv.x,uv.y)<1.){
     vec4 creature=texture2D(reflection,uv);
     #ifndef SITE_OPEN_SKY
     // A ripple can push the lookup past the foot of the bank, where the
     // mirror is empty. Turn it back up the rock, or far leaves shine there.
     if(creature.a<1.)creature=mix(texture2D(reflection,2.*calm-uv),creature,creature.a);
     #endif
     // A planar reflection is sharp at contact. Farther across a wave
     // successive ripples show more of the sky between partial images.
     float coherence=.34+.49*max(contactWave,bleed)+.15*occlusion;
     if(wash.w>.001)coherence+=.39*smoothstep(.35,.96,dist/wash.x);
     #ifndef SITE_OPEN_SKY
     coherence+=.58*smoothstep(1.2,3.,dist);
     #endif
     reflected=mix(reflected,creature.rgb,creature.a*min(1.,coherence));
     blocked=creature.a;
   }
 }
 float facing=clamp(dot(-ray,normal),0.,1.);
 float fresnel=.019+.981*pow(1.-facing,5.);
 float thickness=max(.0,along-dist);
 // The first few centimetres of immersion bend the image only a
 // little. Let the distortion build down the arm towards the elbow.
 vec2 warp=slope*vec2(.155,.182)*clamp(thickness*2.4,.035,1.)/max(1.,dist*.7);
 vec2 rf=clamp(at+warp*(1.-rim),.001,.999);
 float behind=linearZ(rf);
 // A background ray starts with a full water column. If the tap
 // landed on a wrist just under the surface, that long displacement
 // projects a sharp duplicate of the sleeve into the clear water.
 // Refract along the shorter path at the silhouette instead.
 if(dist<1.45 && sceneZ>behind+.30 && behind*rayLength<dist+.41){
   float partial=clamp((behind*rayLength-dist)*2.4,.035,1.);
   rf=clamp(at+warp*(1.-rim)*partial,.001,.999);
   behind=linearZ(rf);
 }
 // At a silhouette the refracted tap can miss the arm completely. Do
 // not replace a short underwater path with the far clip plane.
 if(behind*rayLength<dist || (thickness<1.55 && behind>sceneZ+.6)){rf=at;behind=sceneZ;}
 float water=max(0.,behind*rayLength-dist);
 vec3 through=texture2D(colorImage,rf).rgb;
 vec3 transmitted=through;
 vec3 sea=mix(channel,tint,.53+.19*normal.z);
 // Scripps Pier view. The green return comes from within the water.
 // Keep the reflected sky and highlights on the wave faces.
 #ifdef SITE_AVALON
 sea=mix(sea*vec3(.68,.93,1.04),vec3(.047,.296,.344),.27);
 #elif defined(SITE_OPEN_SKY)
 if(atShores())sea=mix(sea*vec3(.72,.89,.92),vec3(.105,.26,.20),.33);
 else if(pacific>.5)sea=mix(sea*vec3(.82,.93,.75),vec3(.086,.24,.22),.38);
 else{
  // Light from every side feeds the colour that comes up from below. Only
  // far out does the water take on the shore that stands behind it. One
  // bearing for both drew the end of a cliff as a line down to the lens.
  vec3 around=.25*(waterSky(vec3(1.,-.023,.3),4.5)+waterSky(vec3(-.3,-.023,1.),4.5)
   +waterSky(vec3(-1.,-.023,-.3),4.5)+waterSky(vec3(.3,-.023,-1.),4.5));
  sea=mix(sea,mix(around,waterSky(vec3(ray.x,-.023,ray.z),1.12),smoothstep(12.,70.,dist)),.25);
 }
 #endif
 #ifdef SITE_OPEN_SKY
 sea*=1.-.71*dusk;
 #else
 // In a deep basin the transmitted colour comes from the sunlit water below.
 sea=basinWater(spot,ray,slope,dist);
 #endif
 // Resolve the close submerged body before veiling the deeper scene.
 // At grazing angles the straight camera ray overestimates water depth.
 float throughWater=water*mix(1.29,2.63,smoothstep(.0,1.,-ray.y));
 transmitted=mix(transmitted*vec3(.66,.91,.98),sea,1.-exp(-throughWater));
 transmitted=mix(transmitted,sea,smoothstep(2.,10.,dist));
 float opticalSun=clamp(dot(bounce,normalize(vec3(-.62,.49,-.62))),.0,1.);
 // Separate sun glitter from broad sky reflection. Break up the path
 // with the slope of finer ripples and limit glare as facets shrink.
 float sparkle=.0;
 if(opticalSun>.953 && enclosed<.5 && forest<.5){
   float gloss=texture2D(lightField,spot.xz*.83+vec2(-.032,.108)*t).g;
   float halo=pow(opticalSun,136.);
   float glint=pow(opticalSun,1250.-760.*footprint);
   sparkle=.092*halo+glint*(.17+.76*smoothstep(.14,.85,gloss))*(1.-.55*footprint);
 }
 transmitted*=1.-occlusion;
 reflected=mix(reflected,fabric*(1.-.61*dusk),bleed*.53);
 vec3 c=mix(transmitted,reflected,fresnel);
 #ifdef MOON_PATH
 // Facets that send a low sun or moon to the eye. Query the existing
 // reflection map at the disc itself. A landward sunset behind a ridge
 // lights the air above it, but cannot lay a bright path across the water.
 if(keyColor.b>0.){
   bool sunset=keyColor.r>keyColor.b;
   float direct=1.;
   if(sunset){
     vec3 disc=waterSky(keyLight,0.);
     direct=smoothstep(.58,.89,dot(disc,vec3(.55,.45,0.)));
   }
   vec3 halfway=normalize(keyLight-ray);
   vec2 needed=-halfway.xz/max(.05,halfway.y)-slope;
   if(dist<9.){
     // Finer ripples than the wave field holds break the light into needles.
     vec2 needles=texture2D(windField,spot.xz*2.3+vec2(-.31,.52)*t+slope*.05).gb+.8*texture2D(windField,spot.zx*5.3+vec2(.63,-.38)*t).gb-.9;
     needed-=needles*.40*swell*(1.-smoothstep(3.,9.,dist));
   }
   float spread=.0026+.0125*smoothstep(1.5,18.,dist);
   if(sunset)spread*=.58+.54*swellExposure;
   float glint=exp(-dot(needed,needed)/(2.*spread))/(6.2832*spread)*(.02+.98*pow(1.-max(0.,dot(keyLight,halfway)),5.))/max(.12,-ray.y);
   float dazzle=(1.-exp(-glint*(sunset?.068:.042)))*(1.-occlusion)*(1.-.9*forecast.x);
   dazzle*=direct*(1.-blocked);
   vec3 key=keyColor;
   if(sunset){
     float path=exp(-7.*(1.-dot(ray,keyLight)))*direct*(1.-forecast.x)*(1.-blocked);
     c+=key*path*vec3(.14,.085,.031)*smoothstep(.8,6.,dist);
     key=mix(key,vec3(1.,.95,.76)*key.r,.83*dazzle*dazzle);
   }
   c=mix(c,key,dazzle);
 }
 #endif
 #endif
 #ifdef DIVE_LIGHTS
 // Light from below leaves by the wave faces that turn towards the eye,
 // even where the sea as a whole mirrors the sky.
 c+=diveGlow(spot.xz,slope)*(1.-.60*fresnel);
 #endif
 // Pin a hairline of reflected sky to the actual depth intersection,
 // including the fingers and mask. Nothing glows in the open water.
 float contactDepth=thickness*max(.12,-ray.y);
 float film=1.-smoothstep(.0008,.0045,contactDepth);
 float ring=1.-smoothstep(.004,.018,contactDepth);
 c*=1.-.26*ring;
 #ifndef SITE_OPEN_SKY
 // Beside dark rock that hairline reflects the rock.
 float ashore=smoothstep(shoreRadius-3.,shoreRadius-1.8,length(spot.xz));
 seaGlare=mix(seaGlare,reflected*.8,ashore);
 #endif
 c+=film*(.17+.58*fresnel)*seaGlare*(.76+.24*sin(108.*spot.x+97.*spot.z+5.*t));
 // A foamy edge is part of the water surface. Integrate it over the
 // footprint of a pixel at grazing angles, without a second depth edge.
 if(wash.w>.001 && dist>6. && abs(length(spot.xz)-wash.x)<wash.x*.22+17.){
   float a=atan(spot.x,-spot.z)-wash.y;
   a=atan(sin(a),cos(a));
   float bank=wash.x*(.94+.046*sin(a*6.75+beachPhase)+.019*cos(a*26.3));
   #ifdef SITE_AVALON
   bank=wash.x/max(.44,cos(a));
   #endif
   float surge=.54+.46*sin(t*1.7-.59*spot.x+.29*spot.z);
   float span=.34+wash.w*(.6+.85*surge);
   float run=bank-length(spot.xz)-.48-surge*.46*wash.w;
   float pixel=max(.05,dist*dist/max(.01,eye.y)*.0018);
   float broken=.58+.42*sin(spot.x*.75-.6*spot.z+t*.74);
   float surf=(1.-smoothstep(.0,span+pixel,abs(run)))*span/(span+pixel);
   float coverage=surf*broken*wash.w*smoothstep(.0,.24,wash.z-abs(a));
   #ifdef SAND_SHELF
   // The submerged shelf returns more light through the gaps in the
   // reflected coast. Use the same bearings and edge as the 3D bank.
   float sand=smoothstep(beach.x-.121,beach.x+.087,a)*(1.-smoothstep(beach.y-.088,beach.y+.12,a));
   float spread=(bank-length(spot.xz))/beach.z;
   if(sand>0. && abs(spread)<1.22){
     float shoal=(1.-smoothstep(.19,1.16,abs(spread)))*sand;
     float facets=textureLod(windField,spot.xz*.036+vec2(.012,-.014)*t,2.).r;
     float glimmer=clamp(.52+3.*slope.y+.57*(facets-.5),0.,1.);
     vec3 shallows=mix(vec3(.075,.51,.58),vec3(.65,.91,.875),glimmer);
     #ifdef SITE_BAHAMAS
     // Gentle surge over the submerged lip at the sheltered beach.
     // At water level a pixel can cover metres, so filter the ripples.
     float lap=spot.x*.32+run*4.5+.71*sin(spot.z*.66)-.9*(t+bankLight.y);
     float bands=sin(lap+3.*facets)/(1.+pixel*pixel*4.);
     float gold=smoothstep(.12,.97,glimmer+.12*bands)*shoal;
     shallows=mix(shallows,vec3(.82,.92,.78),.34*gold);
     shallows*=.84+.19*bankLight.z+.08*bands;
     #endif
     shallows*=1.-.8*dusk-.19*forecast.x;
     c=mix(c,shallows,beach.w*shoal*(.67+.33*glimmer)*smoothstep(6.,12.,dist));
     coverage+=.17*shoal*surf*surge;
   }
   #endif
   c=mix(c,vec3(.78,.88,.89)*(1.-.8*dusk),coverage);
 }
 #ifdef SITE_BLUE_HOLE
 c=reefFlat(c,ray,slope,dist);
 #endif
 if(rim>0.)c=mix(c,through*vec3(.63,.85,.91),.68*rim*(1.-smoothstep(3.8,6.5,along)));
 #ifdef OPEN_PACIFIC
 if(swellExposure>.07&&dist>1.7&&dist<38.&&lost<.98){
   // The odd small crest breaks in a light wind. Mostly it is a thin
   // line of bubbles along the top.
   vec2 crestUV=spot.xz*windRot+t*vec2(-.148,1.596);
   vec4 foam=sampleWind(crestUV/13.25);
   float froth=smoothstep(2.0,2.9,.62*foam.a+.46*foam.r);
   if(froth>0.){
     vec4 spindrift=texture2D(windField,crestUV/1.21+vec2(.022,-.088)*t);
     froth*=.10+.9*smoothstep(.45,.72,spindrift.a+.6*(spindrift.r-.5));
   }
   crest+=smoothstep(1.7,4.,dist)*(1.-smoothstep(18.,38.,dist))*froth*swellExposure;
 }
 c=mix(c,vec3(.86,.93,.95)*mix(vec3(1.),vec3(.80,.66,.62),lowSun())*(1.-.78*nightfall()),min(1.,crest*.7));
 c+=.06*exp(-thickness*180.)*glow;
 // The surf and the horizon belong to the picture of the coast.
 if(ray.y>-.0125)c=mix(c,panorama(ray),smoothstep(-.0125,-.0054,ray.y));
 #else
 if(pacific>.5){
   // A low camera catches many reflected highlights in each pixel.
   float low=1.-smoothstep(.19,.42,eye.y);
   float glare=.14*smoothstep(5.,18.,dist)+.31*low*smoothstep(1.6,6.8,filterRange);
   c=mix(c,seaGlare,glare);
 }
 if(swellExposure>.07&&dist>1.7&&dist<38.) {
   vec2 crestUV=spot.xz*windRot+t*vec2(-.148,1.596);
   vec4 foam=sampleWind(crestUV/13.25);
   float cap=.58+.42*smoothstep(-.033,.073,wave.x/swellExposure);
   vec4 spindrift=texture2D(windField,crestUV/1.21+vec2(.022,-.088)*t);
   float bubbles=smoothstep(.31,.69,spindrift.a+.7*(spindrift.r-.5));
   float froth=smoothstep(1.28,2.28,.59*foam.a+.41*foam.r+.48*(bubbles-.5));
   froth*=.14+.97*bubbles;
   float fleck=texture2D(lightField,spot.xz*.65+vec2(-.035,.277)*t).b;
   crest+=smoothstep(1.7,4.,dist)*(1.-smoothstep(20.,38.,dist))
       *(.79+.95*fleck)*froth*cap*swellExposure;
 }
 c=mix(c,vec3(.8,.96,1.)*(1.-.65*dusk),min(1.,crest*.73));
 c+=vec3(1.,.94,.78)*sparkle*(1.-forecast.x*.9)*(1.-lowSun())*(1.-.4*course);
 #ifndef SITE_OPEN_SKY
 c+=.086*exp(-thickness*180.)*vec3(.56,.87,.93)*(1.-ashore);
 #else
 c+=.086*exp(-thickness*180.)*vec3(.56,.87,.93);
 #endif
 if(dist>17.)c=mix(c,panorama(forestRay(eye,ray)),smoothstep(17.,82.,dist));
 if(pacific>.5&&dist>6.){
   // Toward the shore the backs of the swells vanish and the faces tip
   // up to the bluff, its lamps and the low sky. Long upright streaks.
   float band=textureLod(windField,vec2(1.4323945*atan(ray.x,-ray.z),.31*log2(dist)-.03*t),1.).b-.5;
   vec3 up=waterSky(vec3(ray.x,.055+.09*band,ray.z),1.);
   float bright=dot(up,vec3(.30,.58,.12));
   float amount=smoothstep(6.,34.,dist)*(1.-smoothstep(48.,95.,dist))*(.17+.20*smoothstep(0.,.5,dusk)+.22*nightfall())*(1.-.5*forecast.x);
   c=mix(c,up*vec3(.86,.94,.95)*(1.+.8*nightfall()),amount*(.72+.9*band+.35*bright));
 }
 #endif
 gl_FragColor=vec4(mix(c,boundary,lip),1.);
}`

// Keep the same colour target across the waterline on slower devices.
// Blend along diagonal edges only. Straight lines and low contrast detail
// (plankton, seams, caustics) should keep their original pixel values.
const edgeResolve = `
  uniform sampler2D image;
  float luma(vec3 c) { return dot(c,vec3(.25,.625,.125)); }
  void main(){
    vec2 d=1./vec2(textureSize(image,0));
    vec2 p=gl_FragCoord.xy*d;
    vec3 c=texture(image,p).rgb;
    float y=luma(c);
    float l=luma(texture(image,p-vec2(d.x,0.)).rgb);
    float r=luma(texture(image,p+vec2(d.x,0.)).rgb);
    float b=luma(texture(image,p-vec2(0.,d.y)).rgb);
    float t=luma(texture(image,p+vec2(0.,d.y)).rgb);
    vec2 along=vec2(t-b,l-r);
    float strength=min(abs(along.x),abs(along.y));
    if(strength>max(.026,y*.1)){
      vec2 offset=.72*d*normalize(along);
      vec3 pair=textureLod(image,p-offset,0.).rgb+textureLod(image,p+offset,0.).rgb;
      c=mix(c,.5*pair,.82*smoothstep(.026,.10,strength));
    }
    gl_FragColor=vec4(c,1.);
  }
`

// How far the rays of the picture that go down reach along a direction above
// the horizon. They reach furthest at the edge of what is left of the picture
// under the horizon, and along a straight edge there is only one such place.
function lowerRays(m: ArrayLike<number>, x: number, y: number, z: number) {
  let best = -Infinity
  const edge = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) =>
    [0, 1, 2].map(k => m[8 + k] + m[12 + k] + i * m[k] + j * m[4 + k]))
  const under = edge.flatMap((from, i) => {
    const to = edge[(i + 1) % 4], kept = from[1] <= 0 ? [from] : []
    if (from[1] <= 0 === to[1] <= 0) return kept
    const cut = from[1] / (from[1] - to[1])
    return [...kept, from.map((v, k) => k === 1 ? 0 : v + (to[k] - v) * cut)]
  })
  const dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2], way = [x, y, z]
  under.forEach((from, i) => {
    const along = under[(i + 1) % under.length].map((v, k) => v - from[k])
    const a = dot(way, from), b = dot(way, along), c = dot(from, along)
    const at = (b * dot(from, from) - a * c) / (a * dot(along, along) - b * c)
    for (const t of at > 0 && at < 1 ? [0, at] : [0]) {
      const ray = from.map((v, k) => v + t * along[k])
      best = Math.max(best, dot(way, ray) / Math.sqrt(dot(ray, ray)))
    }
  })
  return best
}

// At the waterline read opaque depth for refraction, and reflect just
// the swimmers, rig and float into a smaller target.
export class Horizon {
  private readonly elbow = V()
  declare onLoad?: () => void
  declare image: T.Texture
  declare outlook: T.Texture
  // Paints the land for so many milliseconds. True once it is all there.
  declare paint?: (ms?: number) => boolean
  declare canopy: T.Texture
  declare windField: T.DataTexture
  declare shoreDistance: number
  declare texture: Record<string, T.IUniform>
  declare cols: T.WebGLRenderTarget<T.Texture>
  declare mirror: T.WebGLRenderTarget<T.Texture>
  declare sky: T.WebGLRenderTarget<T.Texture>
  declare cam: T.PerspectiveCamera
  declare scene: T.Scene
  declare ortho: T.OrthographicCamera
  declare uniforms: Record<string, T.IUniform>
  declare shelf: ShelfLight | ForestLight
  declare sheet: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  declare skySheet: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  declare resolve?: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  readonly glass?: ReturnType<typeof lensFilm>
  readonly cords: { tube: T.Mesh, solid: T.ShaderMaterial, fine: T.ShaderMaterial }[] = []
  private readonly frameHeight = { value: 1 }
  declare skyEye: T.Vector4
  declare skyTravel: T.Vector4
  declare dry: boolean
  declare reflect: boolean
  declare skySources: number
  declare skyDusk: number
  declare skyTime: number
  declare disposed: boolean

  constructor(world, previous?) {
    const id = world.dive.site.id
    // A painted islet has no strips to line up with the horizon.
    const blank = { path: '', strip: 0, horizon: .7, pad: .024 }
    const [front = blank, back = blank] = shoreViews(id)
    const painted = !!islets[id]
    // Refitting at this site keeps the decoded shoreline. The new
    // material owns its texture handles even after the old scene closes.
    const ready = flag => previous?.texture[flag].value || 0
    const loadStrip = (row, flag, channel) => {
      if (ready(flag)) return shareImage(previous[channel])
      // The distant pier can occupy fewer than 100 pixels. Filter its
      // pilings and the houses above the beach as the camera orbits.
      const distant = row.path === 'assets/la-jolla-coast.webp' || row.path === 'assets/la-jolla-cove.webp' ||
        row.path === 'assets/kellogg-park.webp' || id === 39 || flag === 'forest'
      return sceneImage(row.path, {
        minFilter: distant ? T.LinearMipmapLinearFilter : T.LinearFilter,
        generateMipmaps: distant,
        ...(id === 30 && flag === 'offshore' && { anisotropy: Math.min(4, world.renderer.capabilities.getMaxAnisotropy()) }),
      }, () => {
        if (this.disposed) return
        this.texture[flag].value = 1
        this.onLoad?.()
      })
    }
    this.image = painted ? isletImage(id, world.low, 'colour') : loadStrip(front, 'loaded', 'image')
    this.outlook = painted ? isletImage(id, world.low, 'form') : loadStrip(back, 'offshore', 'outlook')
    if (painted) this.paint = ms => islets[id].work(world.low, ms)
    if (forestSites.includes(id)) {
      this.canopy = loadStrip({ path: 'assets/canopy.webp' }, 'forest', 'canopy')
    }
    // Outdoor sites leave the canopy slot free. Here it holds the depths.
    if (coastPlates[id]) this.canopy = coastMatte(id)
    this.windField = pacificWaves()
    // Keep the shape of the ripples along a grazing line of sight.
    if (moonlight[id]) this.windField.anisotropy = world.low ? 1 : 2
    const u = world.sea.u
    const site = world.dive.site
    const night = moonlight[id] ? undefined : nightAt(id)
    const pier = id === 31 ? shoresView(world.dive.target || 10) : null
    const avalon = id === 39 ? avalonStation(world.dive.target) : undefined
    this.shoreDistance = avalon?.casino ?? pier?.shore ?? shoreRadius(site)
    const wx = seaState(site)
    const row = ({ strip, horizon, pad }) => ({ value: new T.Vector3(strip, horizon, pad) })
    const sky = fairSky(id)
    this.texture = {
      coast: { value: this.image },
      casinoScale: { value: avalon?.scale ?? 0 },
      course: { value: site.pool ? 1 : 0 },
      outlook: { value: this.outlook },
      leaves: { value: this.canopy || this.image },
      forest: { value: ready('forest') },
      grove: { value: new T.Vector3(Math.cos(id*1.73), Math.sin(id*1.73),
        ({2:0,35:.16,36:-.47,37:.27})[id] ?? 0) },
      shoreRadius: { value: bankRadius(id) },
      forecast: { value: new T.Vector2(wx.cover, wx.rain) },
      loaded: { value: painted ? 1 : ready('loaded') },
      offshore: { value: painted ? 1 : ready('offshore') },
      pacific: { value: back.path === 'assets/la-jolla-coast.webp' ? 1 : 0 },
      coastalEye: { value: new T.Vector4(0, 0, 0, 0) },
      pierView: { value: pier ? new T.Vector4(pier.end,pier.base,pier.shore/pier.range,pier.shore) : new T.Vector4(0,0,0,0) },
      pierAt: { value: pier ? new T.Vector4(...pier.line) : new T.Vector4(0,0,0,0) },
      moonAt: { value: new T.Vector2(...((moonlight[id] ?? night)?.moon ?? [0, 0])) },
      ...(night && { lamps: { value: night.lamps.map(l => new T.Vector4(...l)) } }),
      sunsetAt: { value: moonlight[id]?.sun ?? sunsetAt(id) },
      clouds: { value: new T.Vector4(...sky.clouds as [number, number, number, number]) },
      cloudField: { value: cloudField() },
      grain: { value: new T.Vector3(...sky.grain as [number, number, number]) },
      north: { value: world.swimmer && !avalon ? -Math.PI / 2 : { 1: dahabShore, 30: coveBearing, 70: -0.083 }[id] || 0 },
      enclosed: { value: (site.indoor && id !== 55) || id === 38 || id === 33 ? 1 : 0 },
      sinai: { value: front.path === 'assets/sinai.webp' ? 1 : 0 },
      headland: { value: [70,71,73,74,75,76,77,78,79,81,118,119].includes(reverse[id]) || id===39 ? 1 : 0 },
      nearShore: row(front),
      farShore: row(back),
    }
    if (id === 0 && world.coastline) {
      const { coast, loaded, nearShore } = this.texture
      Object.assign(world.coastline.material.uniforms, { coast, loaded, nearShore })
    }
    // These flags never change at a site. Let the driver remove the
    // unrelated coasts from every copy of the sky, including the reef
    // and the mask. Light, weather and texture readiness stay live.
    const coast = {
      SITE_OPEN_SKY: !forestSites.includes(id),
      SITE_BAHAMAS: id === 0,
      SITE_AVALON: id === 39,
      ...islets[id]?.defines,
      SITE_AMED: id === 28,
      SITE_BLUE_HOLE: id === 1 && !world.swimmer,
      SITE_SNOW: id === 20,
      OPEN_PACIFIC: !!moonlight[id],
      // The hour stays for the whole scene. By day nobody pays for the night.
      MOON_PATH: !!night && world.sea.u.dusk.value > 0,
      SITE_CAVERN: id === 33 || id === 38,
      SITE_KIN_HA: id === 38,
      SITE_PACIFIC: this.texture.pacific.value.toFixed(1),
      SITE_SINAI: this.texture.sinai.value.toFixed(1),
      SITE_HEADLAND: this.texture.headland.value.toFixed(1),
      SITE_ENCLOSED: this.texture.enclosed.value.toFixed(1),
      SITE_COURSE: this.texture.course.value.toFixed(1),
    }
    // The composite and the divers’ mirrored lenses sample the same sky.
    this.cols = new T.WebGLRenderTarget(1, 1, { depthTexture: new T.DepthTexture(1, 1) })
    this.mirror = new T.WebGLRenderTarget(1, 1)
    const skyWidth = world.low ? 256 : 512
    this.sky = new T.WebGLRenderTarget(skyWidth, skyWidth / 4, {
      depthBuffer: false,
      generateMipmaps: true,
      minFilter: T.LinearMipmapLinearFilter,
      wrapS: T.RepeatWrapping,
    })
    this.cam = new T.PerspectiveCamera()
    this.cam.layers.set(1)
    this.scene = new T.Scene()
    this.ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
    for (const root of [world.player?.root, world.safety?.root, world.deepSafety?.diver.root, world.rival?.root, world.buoy]) {
      root?.traverse((o) => {
        o.layers.enable(1)
        if (o.material?.userData?.optical) {
          Object.assign(o.material.uniforms, this.texture)
          Object.assign(o.material.defines, coast)
        }
      })
    }
    // Their glass shows the same sky, with the shader of the other masks.
    for (const { root } of world.officials?.team ?? []) root.traverse(({ material }: any) => {
      if (!material?.userData.optical) return
      Object.assign(material.uniforms, this.texture)
      Object.assign(material.defines, coast)
    })
    const unis: Record<string, T.IUniform> = (this.uniforms = {
      ...this.texture,
      t: u.t,
      dusk: u.dusk,
      tint: u.tint,
      channel: u.abyss,
      lensPlane: u.lensPlane,
      lightField: u.lightField,
      keyLight: { value: V(0, 1, 0) },
      keyColor: { value: V() },
      nearClip: { value: world.camera.near },
      farClip: { value: world.camera.far },
      colorImage: { value: this.cols.texture },
      distances: { value: this.cols.depthTexture },
      reflection: { value: this.mirror.texture },
      reflectionSky: { value: this.sky.texture },
      skyLevel: { value: Math.log2(skyWidth / 512) },
      unproject: { value: new T.Matrix4() },
      mirrorView: { value: new T.Matrix4() },
      eye: { value: world.camera.position },
      origin: { value: new T.Vector2() },
      escort: { value: new T.Vector2() },
      pilotAt: { value: V() },
      wash: { value: world.coastline?.userData.wash ?? new T.Vector4(0,0,0,0) },
      bankLight: world.sea.u.visit,
      beach: { value: world.coastline?.userData.beach },
      bankLine: world.bank?.material.uniforms.bankLine ?? { value: null },
      beachPhase: { value: world.coastline?.userData.phase ?? 0 },
      handL: { value: V() },
      handR: { value: V() },
      draining: { value: 0 },
      drips: { value: Array.from({length:drainCount},()=>new T.Vector4(0,0,0,0)) },
      swimming: { value: new T.Vector4() },
      wakes: { value: new Float32Array(wakeCount * 4) },
      swimTime: { value: 0 },
      buoy: { value: 0 },
      tube: { value: new T.Vector2(...tubeRadii(world.dive.gear)) },
      bodyNear: { value: 0 },
      escortNear: { value: 0 },
      contact: { value: new T.Vector4(0, 0, 0, 0) },
      burst: { value: 0 },
      swellExposure: { value: wx.strength },
      swellA: { value: new T.Vector4(...wx.trains[0]) },
      swellB: { value: new T.Vector4(...wx.trains[1]) },
      chopA: { value: new T.Vector4(...wx.chop[0]) },
      chopB: { value: new T.Vector4(...wx.chop[1]) },
      windAxis: { value: new T.Vector2(Math.cos(wx.direction),Math.sin(wx.direction)) },
      windField: { value: this.windField },
      fabric: { value: new T.Color(world.dive.gear?.buoy || 0xff5527).convertLinearToSRGB() },
      swell: {
        value:
          site.pool || site.indoor
            ? 0.43
            : site.water === 'cenote'
              ? 0.54
              : wx.breeze * (site.water === 'open' ? 1.17 : 0.92),
      },
      mirrorOn: { value: world.low ? 0 : 1 },
    })
    const dome = world.sea.top.material
    // One view of the location from both sides of the moving surface.
    // Reuse the existing wave field and atlases without another camera pass.
    const windowCode = skyCode + waveOptics +
      (site.pool ? '\n#define LONG_COURSE\n' : '') + windowOptics
    const throughWater = { ...this.texture, waterIndex: {value: surfaceIndex(site)},
      planeHeight: {value: .065} }
    unis.planeHeight = throughWater.planeHeight
    for (const key of ['origin','windAxis','swellExposure','swell','swellA','swellB','chopA','chopB','windField'])
      throughWater[key] = unis[key]
    dome.fragmentShader = common + windowCode + domeOptics + windowMain
    dome.uniforms = { ...dome.uniforms, ...throughWater }
    for (const key of ['fabric','tube','buoy']) dome.uniforms[key] = unis[key]
    dome.uniforms.shoulder = { value: V(0,-10,0) }
    dome.uniforms.ankles = { value: V(0,-10,0) }
    dome.uniforms.hips = { value: V(0,-10,0) }
    dome.uniforms.waders = { value: Array.from({ length: waderSlots }, () => new T.Vector4()) }
    dome.uniforms.waderSuit = { value: Array.from({ length: waderSlots }, () => new T.Color()) }
    Object.assign(dome.defines, coast)
    if (world.bank) {
      dome.defines.BASIN_REFLECTION = 1
      dome.uniforms.bankStone = world.bank.material.uniforms.stone
    }
    if (id === 31 && world.sea.back.material)
      this.shelf = new ShelfLight(world, this.texture.forecast, this.texture.north)
    if (world.canopyShade && world.sea.back.material)
      this.shelf = new ForestLight(world, world.canopyShade)
    for (const material of world.sea.rimMaterials) {
      material.fragmentShader = material.fragmentShader.replace(surfaceLight, windowCode)
      Object.assign(material.uniforms, throughWater)
      Object.assign(material.defines, coast)
    }
    const offset = this.texture.coastalEye.value
    if (this.texture.pacific.value) world.sea.updateShore = pos =>
      coastalView(offset, id, pos, this.shoreDistance)
    else if (islets[id]?.range) world.sea.updateShore = ({ x, z }) => {
      // Metres, for a cliff close enough to move. Bounded for wide cameras.
      const near = 1/Math.sqrt(1 + (x*x + z*z)/2500)
      offset.set(x*near, z*near, 0, 0)
    }
    else if (site.pool) world.sea.updateShore = ({ x, y, z }) => offset.set(x, z, 0, Math.max(0, y - .35))
    else if (this.shoreDistance) {
      const radius = this.shoreDistance
      const back = site.water === 'cenote' ? 1 : this.texture.headland.value ? 0 : .45
      world.sea.updateShore = ({ x, y, z }) => {
        // Bound the correction for broadcast cameras outside the swim area.
        const inv = 1 / Math.sqrt(radius * radius + 4 * (x*x + z*z))
        // z=0 disables projection. Store elevation above that flag so
        // the same correction also reaches the mask and reflection pass.
        const lift = id === 0 || id === 1 || id === 39 ? Math.min(6, Math.max(0, y)) * inv : 0
        offset.set(x * inv, z * inv, 1 + lift, back)
      }
    }
    this.sheet = new T.Mesh(
      new T.PlaneGeometry(2, 2),
      new T.ShaderMaterial({
        uniforms: unis,
        defines: { ...coast, SAND_SHELF: !!world.coastline?.userData.beach, THRIFTY: !!world.low },
        vertexShader: vert,
        fragmentShader: frag,
        depthTest: false,
        depthWrite: false,
      }),
    )
    this.sheet.frustumCulled = false
    this.scene.add(this.sheet)
    if (world.player?.heldMask) {
      this.glass = lensFilm(world.player.heldMask, unis.distances)
      if (this.glass) this.scene.add(this.glass.film)
    }
    if (world.state?.quality && world.state.quality !== 'High' && !world.swimmer) {
      this.resolve = new T.Mesh(this.sheet.geometry, new T.ShaderMaterial({
        uniforms: { image: { value: this.cols.texture } },
        vertexShader: 'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
        fragmentShader: edgeResolve,
        depthTest: false, depthWrite: false,
      }))
      this.resolve.frustumCulled = false
      // The pod's solid material is also shared by its housing. Only
      // the thin wires need coverage on the single-sample target.
      for (const tube of [world.cord, world.drone?.cord, world.diveLine?.rope]) {
        if (!tube) continue
        const solid = tube.material
        const fine = new T.ShaderMaterial({
          uniforms: { ...solid.uniforms, frameHeight: this.frameHeight,
            cordRadius: { value: tube.geometry.parameters.radiusTop } },
          defines: { ...solid.defines, FINE_CORD: 1 },
          vertexShader: solid.vertexShader, fragmentShader: solid.fragmentShader,
          transparent: true, depthWrite: false,
        })
        this.cords.push({tube, solid, fine})
      }
    }
    this.skySheet = new T.Mesh(this.sheet.geometry, new T.ShaderMaterial({
      defines: { ...coast },
      uniforms: { ...this.texture, t: u.t, dusk: u.dusk },
      vertexShader: 'varying vec2 at; void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: reflectionSky,
      depthTest: false,
      depthWrite: false,
    }))
    this.skySheet.frustumCulled = false
    this.skyEye = new T.Vector4()
    this.skyTravel = new T.Vector4()
  }
  // What it draws outside the scene of the dive.
  get materials(): T.ShaderMaterial[] {
    const { sheet, skySheet, glass, cords } = this
    return [sheet, skySheet, ...glass ? [glass.film] : []].map(o => o.material).concat(cords.map(cord => cord.fine))
  }
  // Some drivers defer native pipeline creation until the first draw,
  // even after WebGL program linking. Exercise both the antialiased
  // canvas and the split view's still 1×1 target during scene setup.
  // The first real surface frame clears both before presentation.
  primeWater(world) {
    const { renderer: r, scene, camera } = world
    const eye = camera.clone()
    // The first-person up vector follows the athlete and can roll the
    // warm-up frustum away from the line. Use the same upright, downward
    // view for every camera. Include the tags and deep cenote bank.
    const origin = world.player.root.position
    eye.position.set(origin.x, -.65, origin.z + 3.6)
    eye.up.set(0, 1, 0)
    eye.zoom = 1
    eye.lookAt(origin.x, -3.4, origin.z)
    eye.fov = 116
    eye.aspect = 1.4
    eye.updateProjectionMatrix()
    const viewport = r.getViewport(new T.Vector4())
    const target = r.getRenderTarget()
    try {
      // Ask for every shader before the first draw stops to wait for one, in
      // the order of the draws. Drivers compile several at a time. The plate
      // and its tags stay out of view until the last metres and would
      // otherwise compile there.
      if (this.shelf) r.compile(this.shelf.quad, this.ortho)
      r.compile(scene, eye)
      for (const pass of [this.resolve, this.scene, this.skySheet])
        if (pass) r.compile(pass, this.ortho)
      world.strata?.request(world)
      this.shelf?.render(world, false)
      r.setRenderTarget(null)
      r.setViewport(0, 0, 3, 3)
      if (!this.resolve || world.state.quality === 'Auto') r.render(scene, eye)
      this.renderColor(world, eye)
      if (this.resolve) {
        r.setRenderTarget(null)
        r.render(this.resolve, this.ortho)
      }
      // The film first shows when the athlete lifts the mask after the
      // dive. Its shader used to compile then, in the judged protocol.
      if (this.glass) {
        this.glass.film.visible = true
        r.setRenderTarget(null)
        r.render(this.scene, this.ortho)
      }
    } finally {
      if (this.glass) this.glass.film.visible = false
      r.setViewport(viewport)
      r.setRenderTarget(target)
    }
  }
  // Surface tracking runs before the sea update. Sample this instant,
  // including the local ripples, even on a seek from a distant depth.
  lensLevel(site, anchor: T.Vector3, eye: T.Vector3, time: number) {
    const u = this.uniforms
    u.t.value = time
    u.origin.value.set(anchor.x, anchor.z)
    return lensHeight(site, u, eye.x, eye.z)
  }
  expose(world) {
    const surface = this.prepareLens(world)
    this.uniforms.buoy.value = world.buoy?.visible && world.lineGroup.visible ? 1 : 0
    if (this.uniforms.buoy.value && world.camera.position.y > -3 && !this.dry) {
      // Update both sides of the waterline, including on a submerged
      // replay seek that never visited the above-water render pass.
      const { shoulder, ankles, hips } = world.sea.top.material.uniforms
      const athlete = world.player
      hips.value.copy(athlete.root.position)
      athlete.head.getWorldPosition(shoulder.value).lerp(athlete.root.position,.31)
      athlete.legs[0].end.getWorldPosition(ankles.value)
      ankles.value.lerp(athlete.legs[1].end.getWorldPosition(this.elbow),.5)
    }
    const { waders: places, waderSuit } = world.sea.top.material.uniforms
    if (places && !this.dry) {
      const list = world.camera.position.y > -7 ? waders(world) : []
      places.value.forEach((slot, i) => {
        const one = list[i]
        slot.set(one?.x || 0, one?.z || 0, 0, one?.width || 0)
        if (one) waderSuit.value[i].copy(one.colour)
      })
    }
    this.shelf?.render(world, this.dry, surface && this.uniforms.unproject.value)
    return surface
  }
  // Bound the signed distance of all rays on the lens. The raw corner
  // rays have length >= 1. Dividing a negative minimum or positive
  // maximum by their length can only bring it closer to zero.
  prepareLens(world) {
    const c = world.camera
    const { x, y, z } = c.position
    const u = this.uniforms
    const plane = u.lensPlane.value
    plane.set(0, .115, 0, -1)
    this.dry = this.reflect = false
    // Includes the maximum long swell, wind field and housing radius.
    if (y < -.5) return false
    c.updateMatrixWorld()
    const m = u.unproject.value.copy(c.matrixWorld).setPosition(0, 0, 0).multiply(c.projectionMatrixInverse).elements
    this.reflect = !world.low
    u.origin.value.set(world.player.root.position.x, world.player.root.position.z)
    if (y > .5) {
      this.dry = true
      plane.w = 1
      return true
    }
    const site = world.dive.site
    const h = lensHeight(site, u, x, z)
    const dx = lensHeight(site, u, x + .09, z) - lensHeight(site, u, x - .09, z)
    const dz = lensHeight(site, u, x, z + .09) - lensHeight(site, u, x, z - .09)
    const scale = -.115 / Math.max(.18, Math.hypot(dx, dz) / .36)
    const a = dx * scale, b = dz * scale
    const dot = i => a * m[i] + .115 * m[i + 1] + b * m[i + 2]
    const axis = dot(8) + dot(12), extent = Math.abs(dot(0)) + Math.abs(dot(4))
    const w = y - h
    if (w + Math.max(0, axis + extent) < -.0065) {
      this.reflect = false
      return false
    }
    this.dry = w + Math.min(0, axis - extent) > .0015
    plane.set(a, .115, b, this.dry ? 1 : w)
    // Only downward rays can sample the reflected actors. On the way out the
    // water may lean up in front of the lens. Then none in the picture is dry.
    if (w < 0 && w + lowerRays(m, a, .115, b) < -.0015) this.reflect = false
    return true
  }
  useResolve(world) {
    return !!this.resolve && !world.capturing &&
      (world.state.quality !== 'Auto' || world.budget.scale < 1)
  }
  private renderColor(world, eye: T.Camera) {
    const { renderer: r, scene } = world
    const target = r.getRenderTarget()
    this.frameHeight.value = r.domElement.height
    try {
      for (const cord of this.cords) {
        if (cord.tube === world.diveLine?.rope) {
          // At the float the solid tube belongs inside the hand. From
          // across the water it can miss whole rows on this target.
          // Keep it solid while it spans more than 4/3 pixels side on.
          const { x, z } = world.lineGroup.position
          const span = this.frameHeight.value * eye.projectionMatrix.elements[5] * cord.fine.uniforms.cordRadius.value
          if (Math.hypot(eye.position.x - x, eye.position.z - z) < .75 * span) continue
        }
        cord.tube.material = cord.fine
      }
      r.setRenderTarget(this.cols)
      r.render(scene, eye)
    } finally {
      for (const cord of this.cords) cord.tube.material = cord.solid
      r.setRenderTarget(target)
    }
  }
  submerged(world) {
    const { renderer: r, camera } = world
    const { width, height } = r.domElement
    this.cols.setSize(width, height)
    this.renderColor(world, camera)
    r.render(this.resolve, this.ortho)
  }
  render(world) {
    const { renderer: r, scene, camera: c, sea, player } = world
    const u = this.uniforms
    const w = r.domElement.width,
      h = r.domElement.height
    this.cols.setSize(w, h)
    this.mirror.setSize(Math.max(1, Math.floor(w * 0.45)), Math.max(1, Math.floor(h * 0.45)))
    const nearby = (actor) => {
      if (!actor?.root.visible) return 0
      const y = actor.root.position.y
      const near = T.MathUtils.smoothstep(y, -.93, -.49)
      // During a block start the hands cut the water first. Keep the
      // breathing ripples off the surface until the torso follows.
      const jump = actor === player ? world.dive.blockStart : actor === world.rival && world.dive.race?.ghost.blockStart
      return jump ? near * (1 - T.MathUtils.smoothstep(y, .04, .32)) : near
    }
    const [lead, second] = world.officials?.team || []
    const escort = world.safety || (lead?.root.visible ? lead : world.rival)
    if (escort) u.escort.value.set(escort.root.position.x, escort.root.position.z)
    u.bodyNear.value = nearby(player)
    const swim = world.dive.drift
    u.swimTime.value = swim && swim.age - swim.lastWake < 2.16 ? swim.age : 0
    if (u.swimTime.value) u.wakes.value = swim.wakes
    if (swim) u.swimming.value.set(Math.sin(swim.heading), Math.cos(swim.heading),
      swim.speed * swim.away, 2 * Math.PI * swim.cycle)
    else u.swimming.value.z = 0
    u.escortNear.value = nearby(escort)
    // Through the athlete's eyes the judge is in view and the scooter pilot
    // waits behind them, so the ripples go to the judge.
    const other = world.safety ? lead : second
    const pilot = other?.root.visible ? other : world.deepSafety?.diver
    if (pilot) u.pilotAt.value.set(pilot.root.position.x,pilot.root.position.z,nearby(pilot))
    u.draining.value = u.drips.value.some((ring:T.Vector4)=>ring.w>0) ? 1 : 0
    const water = player.suit.uniforms.waterY.value
    for (let i=0; i<2; i++) {
      const arm = player.arms[i]
      const hand = i ? u.handR.value : u.handL.value
      arm.end.getWorldPosition(hand)
      // A raised hand leaves the forearm cutting the surface. Follow
      // the submerged section on the way up and back down.
      if (hand.y>water) {
        const elbow = this.elbow.copy(arm.mid.pos).applyMatrix4(player.root.matrixWorld)
        const crossing = (hand.y-water)/Math.max(.001,hand.y-elbow.y)
        hand.lerp(elbow,Math.min(1,crossing)*T.MathUtils.smoothstep(hand.y-water,0,.04))
      }
      hand.y -= water
    }
    const id = world.dive.site.id
    if (moonlight[id]) keyOver(id, u.north.value, u.dusk.value, u.keyLight.value, u.keyColor.value)
    else if (nightAt(id)) grazingLight(id, u.north.value, u.dusk.value, u.keyLight.value, u.keyColor.value)
    if (world.impact) {
      u.contact.value.copy(world.impact)
      u.burst.value = world.burst || 0
    }
    // During a split-level shot the submerged part of the dome still
    // needs a water ceiling. Otherwise the whole float and the safety
    // diver's uncovered face appear underwater until the camera cuts.
    const height = u.lensPlane.value.w
    const ceiling = sea.top.position.y
    sea.top.visible = height < 0
    // While the lip crosses the float, let its silhouette continue up
    // to the wet film. A rigid ceiling at 65 mm cuts out a horizontal
    // strip between the submerged tube and the projecting handle.
    const contact = 1 - T.MathUtils.smoothstep(-height, .004, .022)
    sea.top.position.y = Math.max(ceiling, c.position.y - height + .025) + contact * .135
    sea.top.material.uniforms.planeHeight.value = sea.top.position.y
    sea.back.visible = !this.dry
    u.mirrorOn.value = this.reflect ? 1 : 0
    // Only redraw when the reflected environment changes appreciably.
    // The player, float, moving crests and their reflections stay live.
    const sources = u.loaded.value + 2 * u.offshore.value + 4 * u.forest.value
    if (this.skySources !== sources || this.skyDusk !== u.dusk.value ||
        Math.abs(this.skyTime - u.t.value) > 1.6 ||
        ((u.pacific.value || this.shoreDistance) && this.skyTravel.subVectors(this.skyEye, u.coastalEye.value).lengthSq() > .0001) ||
        (islets[world.dive.site.id]?.range && this.skyTravel.subVectors(this.skyEye, u.coastalEye.value).lengthSq() > 1)) {
      r.setRenderTarget(this.sky)
      r.render(this.skySheet, this.ortho)
      this.skySources = sources
      this.skyDusk = u.dusk.value
      this.skyTime = u.t.value
      this.skyEye.copy(u.coastalEye.value)
    }
    // Keep the colour pass first on both sides of the waterline. Moving
    // the reflection in front of it changes the render state just as the
    // ceiling and the submerged effects first appear. Only the composite
    // samples the reflection, so we can render it immediately afterwards.
    r.setRenderTarget(this.cols)
    this.glass?.prepare(c)
    // In the jungle basins alpha marks what only the backdrop fills.
    const jungle = forestSites.includes(world.dive.site.id)
    if (jungle) r.setClearColor(0, 0)
    try {
      r.render(scene, c)
    } finally {
      if (jungle) r.setClearColor(0, 1)
      this.glass?.restore()
    }
    if (u.mirrorOn.value) {
      const m = this.cam
      m.position.copy(c.position)
      m.position.y *= -1
      const axis = c.getWorldDirection(V())
      axis.y *= -1
      m.up.set(0, 1, 0).applyQuaternion(c.quaternion)
      m.up.y *= -1
      m.lookAt(axis.add(m.position))
      m.projectionMatrix.copy(c.projectionMatrix)
      m.updateMatrixWorld()
      u.mirrorView.value.multiplyMatrices(m.projectionMatrix, m.matrixWorldInverse)
      r.setRenderTarget(this.mirror)
      sea.u.mirrorPass.value = 1
      r.setClearColor(0, 0)
      try {
        r.render(scene, m)
      } finally {
        sea.u.mirrorPass.value = 0
        r.setClearColor(0, 1)
      }
    }
    r.setRenderTarget(null)
    r.render(this.scene, this.ortho)
    u.lensPlane.value.w = -1
    sea.top.position.y = sea.top.material.uniforms.planeHeight.value = ceiling
    sea.top.visible = sea.back.visible = true
  }
  dispose() {
    this.disposed = true
    this.shelf?.dispose()
    this.image.dispose()
    this.outlook?.dispose()
    this.canopy?.dispose()
    this.windField?.dispose()
    this.skySheet.material.dispose()
    this.glass?.dispose()
    this.resolve?.material.dispose()
    for (const cord of this.cords) cord.fine.dispose()
    this.sky.dispose()
    this.mirror.dispose()
    this.cols.dispose()
    this.sheet.material.dispose()
    this.sheet.geometry.dispose()
  }
}
