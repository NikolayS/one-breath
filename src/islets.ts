import { canvas, foot, size, split, type Brush, type Islet, type Picture } from './islet-paint.ts'
import { molokini } from './molokini.ts'
import { esVedra } from './vedra.ts'

const plans: Record<number, Islet> = { 40: molokini, 71: esVedra }
// `picture` is there at once and paints whatever is still missing. `work`
// paints for so many milliseconds and tells whether the picture is done.
type Painted = { size: typeof size, work: (low: boolean, ms?: number) => boolean, picture: (low: boolean) => Picture, defines: Record<string, string | boolean> }
export const islets: Record<number, Islet & Painted> = {}
const f = (x: number) => x.toFixed(5), v = (...x: readonly number[]) => 'vec'+x.length+'('+x.map(f).join()+')'
for (const [id, plan] of Object.entries(plans)) {
  const { front, back, sun, evening: [near, far], lamps, range } = plan, begun = new Map<boolean, Brush>(), drawn = new Map<boolean, Picture>()
  islets[id] = {
    ...plan,
    size,
    work(low, ms) {
      if (drawn.has(low)) return true
      let brush = begun.get(low)
      if (!brush) {
        begun.set(low,brush = canvas(low,[front,back]))
        plan.draw(brush,low)
      }
      if (!brush.work(ms)) return false
      const { width, height, colour, form } = brush
      drawn.set(low,{ width, height, colour, form })
      return begun.delete(low)
    },
    picture(low) {
      this.work(low)
      return drawn.get(low)
    },
    defines: {
      SITE_ISLET: true, ISLET_SUN: f(sun), ISLET_LAMPS: v(...lamps),
      // Bearings that run through north or south without a jump.
      ISLET_SEAM: f(back.to > Math.PI ? 0 : -4), ISLET_TOP: f(Math.max(front.lift,back.lift)),
      ...(range && { ISLET_RANGE: f(range) }),
      ISLET_FRONT: v(front.from,front.to-front.from,front.lift), ISLET_BACK: v(back.from,back.to-back.from,back.lift),
      ISLET_NEAR: v(...near.from), ISLET_NEAR_TINT: v(...near.tint), ISLET_FAR: v(...far.from), ISLET_FAR_TINT: v(...far.tint),
    },
  }
}
export const isletSky = `
#ifdef SITE_ISLET
vec3 isletLand(vec3 sky,float lat,float rise,float lon,float at,vec2 pixel,vec3 view,vec2 rows,vec3 lowSide,vec3 lowTint,vec2 lamps){
  if(rise>view.z-.009||at<view.x||at>view.x+view.y)return sky;
  float tall=(max(rise,-.0025)+${f(foot)})/(view.z+${f(foot)});
  vec2 uv=vec2((at-view.x)/view.y,rows.x+tall*rows.y);
  vec2 gx=vec2(pixel.x/view.y,0.),gy=vec2(0.,pixel.y*(1.+rise*rise)*rows.y/(view.z+${f(foot)}));
  vec4 paint=textureGrad(coast,uv,gx,gy);
  // Reach nothing before the edges, where a texture gradient is undefined.
  float cover=paint.a*smoothstep(-.0012,.0002,lat)*(1.-smoothstep(view.z-.013,view.z-.0105,rise));
  cover*=smoothstep(.0,.006,uv.x)*(1.-smoothstep(.994,1.,uv.x));
  if(cover<.004)return sky;
  vec4 shape=textureGrad(outlook,uv,gx,gy)/paint.a;
  vec3 stone=paint.rgb/paint.a;
  #ifdef ISLET_RANGE
  if(view.z>.3){
    // On the damp foot the pale paint marks the reach of the wash.
    // A crest runs along the shore, leaving a thinner wash as it drains.
    // Change its strength in place so the rock never moves with the surge.
    if(rise<.045){
      float run=sin(1.48*t+19.*at+3.*noise(vec2(7.*at,.33*t)));
      float crest=smoothstep(-.60,.90,run+.63*(noise(vec2(49.*at,.84*t))-.5));
      float froth=noise(vec2(242.*at-.85*t,370.*rise+2.*t));
      float wet=smoothstep(.24,.56,stone.b)*smoothstep(-.13,-.015,stone.b-stone.r);
      wet*=1.-smoothstep(.022,.045,rise);
      float drain=smoothstep(.0,.009,rise+.004*(froth-.5));
      // The wash faces the sky even when the ledge above it faces down.
      shape.xyz=mix(shape.xyz,vec3(.50,.71,1.),.62*wet);
      stone*=1.-wet*(1.-crest)*(.08+.60*drain);
      stone=mix(stone,vec3(.66,.69,.72),wet*crest*(.23+.57*froth));
    }
    // A hundred metres off the ash shows its grain, finer than the picture.
    vec2 grit=vec2(at,rise)*vec2(190.,260.);
    float near=1.-smoothstep(.0012,.006,pixel.y);
    stone*=1.+near*(.34*(noise(grit)-.5)+.30*(noise(grit*2.7+9.)-.5));
  }
  #endif
  stone*=stone*1.12;
  vec3 n=vec3(2.*shape.xy-1.,0.);
  n.z=sqrt(max(.02,1.-dot(n.xy,n.xy)));
  float open=shape.z;
  // By day the sun stands over the left shoulder.
  float sun=max(0.,dot(n,vec3(-.72,.53,.45)))*smoothstep(.25,.80,open);
  vec3 c=stone*(vec3(.47,.56,.70)*(.55+.45*n.y+.30*n.z)*open+vec3(1.72,1.55,1.28)*sun);
  if(dusk>0.){
    float low=max(0.,dot(n,lowSide))*open;
    c=mix(c,stone*(vec3(.105,.090,.150)*open+lowTint*low),lowSun());
    float moon=max(0.,dot(n,vec3(-.62,.60,.30)))*open;
    c=mix(c,stone*(vec3(.018,.026,.046)*open+vec3(.050,.066,.092)*moon),nightfall());
    if(at>lamps.x&&at<lamps.y)c+=windows(vec2(at,lat),.0105,.42,1.)*smoothstep(.40,.84,dusk)*(1.-smoothstep(.012,.026,lat));
  }
  c=sqrt(max(c,vec3(0.)));
  // The low sun fills the air between the diver and the rock with light.
  float air=shape.w*(1.+1.3*lowSun()*(1.-nightfall())*exp(-3.*abs(lon-ISLET_SUN)));
  return mix(sky,mix(c,sky,clamp(air,0.,.7)),cover);
}
vec3 isletSky(vec3 ray,float lat,float lon){
  vec3 sky=coastalAir(ray,lat,lon);
  vec2 pixel=min(fwidth(vec2(abs(lon),lat)),vec2(.02));
  float rise=tan(min(lat,1.));
  if(loaded<.5||rise>ISLET_TOP||lat<-.0025)return sky;
  sky=isletLand(sky,lat,rise,lon,lon<ISLET_SEAM?lon+6.2831853:lon,pixel,ISLET_BACK,vec2(${f(split)},${f(1-split)}),ISLET_FAR,ISLET_FAR_TINT,ISLET_LAMPS);
  vec2 near=vec2(lon,rise);
  #ifdef ISLET_RANGE
  // Swimming towards the cliff raises it, and swimming along it turns it.
  near=coastPlane(normalize(ray.xz),rise,lon,coastalEye.xy/ISLET_RANGE);
  #endif
  return isletLand(sky,lat,near.y,lon,near.x,pixel,ISLET_FRONT,vec2(0.,${f(split)}),ISLET_NEAR,ISLET_NEAR_TINT,vec2(9.));
}
#endif
`
