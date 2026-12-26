// Nights over open water, away from the painted Californian and island skies.
// Bearings are in radians from the middle of each panorama, to the right.
// The moon is a few days from full, low enough to lay a path on the sea and
// clear of the land in the picture, where it really passes at that hour.
import { sites } from './world.ts'
import { outdoor } from './conditions.ts'
import { forestSites } from './drift.ts'

// Lamps on a shore: bearing of the middle, half width, height above the sea
// line, and the share of places that show a light.
type Lamps = [number, number, number, number]
const none: Lamps = [0, 0, 0, 0]
const known: Record<number, { moon: [number, number], lamps?: [Lamps, Lamps?] }> = {
  // The cove itself is empty. Clarence Town lies about 4 km to the east:
  // https://en.wikipedia.org/wiki/Dean%27s_Blue_Hole
  0: { moon: [-.20, .37], lamps: [[-2.44, .13, .003, .62]] },
  // Taupō town, across the lake from the volcanoes.
  20: { moon: [-.52, .40], lamps: [[2.95, .40, .006, .80]] },
  // Houses along the beach, and a few fishing boats that leave in the evening
  // and come home before sunrise: https://en.wikivoyage.org/wiki/Amed
  28: { moon: [-.30, .42], lamps: [[.62, .62, .017, .50], [2.75, .62, .002, .16]] },
  // Key Largo, 6 miles away: https://fla-keys.com/diving/spiegel-grove
  34: { moon: [-.55, .36], lamps: [[.12, .62, .002, .55]] },
  // Nobody lives beside the Great Blue Hole, so nothing burns there.
  42: { moon: [-.35, .36] },
}
// Elsewhere the moon stands to the west or the east, on the side of the coast.
type Night = { moon: [number, number], lamps: Lamps[] }
const made = new Map<number, Night | undefined>()
export function openNight(id: number, shore: number) {
  if (!made.has(id)) made.set(id, night(id, shore))
  return made.get(id)
}
function night(id: number, shore: number): Night | undefined {
  const site = sites[id]
  // Under trees and in the two caverns there is no open sky.
  if (!outdoor(site) || forestSites.includes(id) || id === 33 || id === 38) return
  const place = known[id] ?? { moon: [((shore < 180 ? 105 : 255) - shore) * Math.PI / 180, .43] as [number, number] }
  return { moon: place.moon, lamps: [place.lamps?.[0] ?? none, place.lamps?.[1] ?? none] }
}

export const nightSea = `
#ifdef MOON_PATH
uniform vec4 lamps[2];
// Sky without a city below it. Clouds in the photograph hide the stars.
vec3 seaNight(vec3 day,float lat,float lon){
 vec3 c=nightSky(day,lat,0.,lon)*vec3(.70,.72,.78);
 for(int i=0;i<2;i++){
   float away=2.*sin(.5*(lon-lamps[i].x))/max(.05,lamps[i].y);
   if(lamps[i].w>.3)c+=vec3(.070,.040,.017)*exp(-max(0.,lat)*13.-.9*away*away);
 }
 if(lat>.03){
   vec3 r=vec3(cos(lat)*sin(lon),sin(lat),cos(lat)*cos(lon));
   vec2 g=r.xz/(r.y+.62)*78., star=floor(g);
   float bright=hash(star+3.56);
   if(bright>.87){
     bright=(bright-.87)/.13;
     vec2 delta=fract(g)-.22-.56*vec2(hash(star+7.),hash(star+12.));
     vec2 disc=vec2(2.*sin(.5*(lon-moonAt.x))*cos(lat),lat-moonAt.y);
     float clear=smoothstep(.10,.30,day.b-day.r)*smoothstep(.03,.20,lat)*smoothstep(.012,.06,length(disc));
     vec3 tone=mix(vec3(1.,.86,.70),vec3(.74,.86,1.),hash(star+21.));
     c+=tone*(.16+.95*bright*bright*bright)*exp(-dot(delta,delta)*mix(190.,95.,bright*bright))*clear;
   }
 }
 return c;
}
// Points of light with a little glow, so that the water can return them.
vec3 shoreLamps(float lat,float lon){
 vec3 sum=vec3(0.);
 if(lat>.09||lat<-.03)return sum;
 for(int i=0;i<2;i++){
   vec4 l=lamps[i];
   float off=2.*sin(.5*(lon-l.x));
   if(l.w<=0.||abs(off)>l.y)continue;
   const float gap=.0125;
   float cell=floor(lon/gap);
   for(float k=-1.;k<=1.;k++){
     float id=cell+k, kind=hash(vec2(id,l.z*911.));
     if(kind>l.w*(1.-.6*abs(off)/l.y))continue;
     vec2 d=vec2(lon-(id+.2+.6*hash(vec2(id,4.)))*gap,lat-l.z*(.35+1.1*hash(vec2(id,9.))));
     float r=length(d), power=.45+.75*hash(vec2(id,15.));
     vec3 tone=mix(vec3(1.,.62,.28),vec3(.86,.93,1.),smoothstep(.80,.86,hash(vec2(id,27.))));
     sum+=tone*power*(exp(-r*r/(2.*.00105*.00105))+.10*exp(-r/.0055));
   }
 }
 return sum*smoothstep(.45,.84,dusk);
}
#endif
`
