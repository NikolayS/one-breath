// Look from the water into air. eta is n_water / n_air, the inverse
// of the ratio for a viewer ABOVE the surface. Use a representative
// visible-light index for the surface layer, including in layered cenotes.
// https://www.oceanopticsbook.info/view/surfaces/level-2/fresnel-equations-for-polarization
export function surfaceIndex(site) {
  return site.fresh || site.pool ? 1.333 : 1.34
}

export const windowOptics = `
uniform float waterIndex, planeHeight;
// Loss of colour on the way down, per metre of display value.
uniform vec3 absorb;

#ifdef BASIN_REFLECTION
uniform sampler2D bankStone;
// At grazing incidence the view above the roots reflects the nearby
// limestone. Intersect the reflected ray with the shaft, without a
// second pass through the vegetation or the rest of the scene.
vec3 reflectedBank(vec3 p,vec3 ray,vec2 ripple,vec3 water){
  float along=dot(p.xz,ray.xz);
  float a=dot(ray.xz,ray.xz);
  float end=shoreRadius*shoreRadius-dot(p.xz,p.xz);
  if(a<.02 || end<0.)return water;
  float path=(sqrt(along*along+a*end)-along)/a;
  if(path>4.5)return water;
  vec3 hit=p+ray*path;
  vec2 tangent=vec2(-hit.z,hit.x)/shoreRadius;
  vec2 uv=vec2(dot(hit.xz,vec2(.67,.74)),hit.y);
  uv+=vec2(dot(tangent,ripple),dot(hit.xz/shoreRadius,ripple))*(.72+path*.49);
  vec3 stain=mix(vec3(.33,.57,.36),vec3(.26,.56,.54),smoothstep(.08,.94,-uv.y));
  vec3 stone=texture2D(bankStone,uv*.63).rgb*stain*(.77+.81*caustic(hit));
  float strength=(1.-smoothstep(1.,4.5,path))*(1.-smoothstep(.7,2.1,-hit.y));
  return mix(water,stone*(1.-dusk*.78),strength*.93);
}
#endif

#ifdef LONG_COURSE
// Total internal reflection in this shallow tank returns an image of
// the tiled floor or a wall. Intersect the reflected ray with that tank
// rather than buying another render of the scene for every surface view.
vec3 laneReflection(vec3 p,vec3 ray,vec3 water){
  vec2 room=vec2(10.5,25.)-sign(ray.xz)*(p.xz-vec2(1.25,.0));
  vec2 sides=room/max(abs(ray.xz),vec2(.0001));
  float floorAt=(2.5+p.y)/max(-ray.y,.0001);
  float distanceToTile=min(floorAt,min(sides.x,sides.y));
  vec3 tile=p+ray*distanceToTile;
  float line=abs(fract(.5+tile.x/2.5)-.5)*2.5;
  float end=25.-abs(tile.z);
  float width=.05+.013*distanceToTile;
  float stripe=1.-smoothstep(.125-width,.125+width,line);
  if(distanceToTile==floorAt){
    stripe*=smoothstep(1.85,2.15,end);
    float tee=max(line-.5,abs(end-2.)-.125);
    float split=max(line-.25,abs(end-15.)-.125);
    stripe=max(stripe,1.-smoothstep(-width,width,min(tee,split)));
  }else if(sides.x<sides.y){
    stripe=0.;
  }else{
    stripe=max(stripe,1.-smoothstep(-width,width,max(line-.25,abs(tile.y+.3)-.125)));
  }
  float energy=.78+.37*caustic(tile);
  vec3 image=mix(vec3(.36,.77,.89),vec3(.045,.23,.31),stripe)*energy;
  if(distanceToTile!=floorAt)image*=.66+.18*smoothstep(-2.5,0.,tile.y);
  float view=exp(-.067*distanceToTile)*smoothstep(.01,.29,-ray.y);
  return mix(water,image,.82*view);
}
#endif

// Unpolarized power transmission. No ray from the sky can enter
// beyond the critical angle, even where a wave tips away from the eye.
float interfaceLight(float ci, float ct){
  float a=waterIndex*ci;
  float b=waterIndex*ct;
  float rs=(a-ct)/max(.0001,a+ct);
  float rp=(ci-b)/max(.0001,ci+b);
  return 1.-.5*(rs*rs+rp*rp);
}

vec3 windowView(vec3 P,vec3 ray,float range,vec3 env){
  // The flat support mesh ends at 80 m. Fade into the volume before
  // its silhouette and suppress subpixel ripples in the distance.
  float visibility=1.-smoothstep(59.,78.,length(P.xz-cameraPosition.xz));
  if(visibility<=.001 || ray.y<=.025) return env;
  float path=max(0.,range-.4);
  // Particles scatter mostly forward and hold the image of the sky together
  // for a few metres. After that its contrast falls faster and faster. Light
  // still arrives from above long after the ripples, the shore and the hole
  // around them are gone, so it belongs to the water and not to this image.
  float clarity=exp(-pow(path*fog*.8,1.3));
  // The water below the surface is the water in every other direction.
  vec3 veil=env;
  vec3 scattered=vec3(.0);
  #ifdef FOREST_LIGHT
  // Leave out the beams behind the surface, as for a leaf that floats on it.
  veil=vec3(.0);
  scattered=forestHaze(openWater(ray),ray,range,1.-clarity);
  #endif
  if(isPool>.5){
    clarity=exp(-path*fog*.65);
    veil=deep(ray)*(1.-.81*dusk);
    scattered=tint*(1.-clarity)*.19*max(0.,ray.y)*(1.-fade)*(1.-dusk);
  }
  float weight=visibility*smoothstep(.025,.31,ray.y);
  #ifdef BASIN_REFLECTION
  float nearRim=smoothstep(shoreRadius-7.,shoreRadius-2.,length(cameraPosition.xz));
  weight=mix(weight,visibility*smoothstep(.025,.095,ray.y),nearRim);
  #endif
  #ifndef FOREST_LIGHT
  // A lamp also lights the water in front of a clear view of the surface.
  // The haze of the kelp forest already has it.
  if(dusk>.42)scattered+=scatterLight(ray,min(12.,range))*clarity;
  #endif
  // An almost opaque water path hides the coast, wave normals and
  // reflected light. Stop only below half a display step.
  if(weight*clarity<mix(.002,.00045,isPool))return mix(env,veil+scattered,weight);
  float detail=exp(-.062*max(0.,range-2.));
  vec3 wave=heightField(P.xz);
  mat2 wind=mat2(windAxis.x,windAxis.y,-windAxis.y,windAxis.x);
  vec2 fine=wind*windRipple(P.xz*wind)*swell;
  vec2 gradient=wave.yz*mix(.31,1.,detail)+fine*detail;
  vec3 n=normalize(vec3(-gradient.x,1.,-gradient.y));
  float ci=clamp(dot(n,ray),0.,1.);
  float k=1.-waterIndex*waterIndex*(1.-ci*ci);
  // The reflected direction stays in the water. Resolve it against the
  // underwater environment rather than continuing the sky past the rim.
  vec3 bounce=reflect(ray,n);
  #ifdef SHORES_LIGHT
  // Reflected rays point back down into a darker part of the column.
  vec3 reflected=mix(openWater(bounce),env,.47);
  #elif defined(FOREST_LIGHT)
  vec3 reflected=openWater(bounce);
  #else
  vec3 reflected=underwater(bounce);
  #endif
  float fleck=caustic(P);
  reflected=mix(reflected,openWater(ray),.18)+tint*(.073*fleck+.095*gradient.y);
  if(isPool>.5) reflected=mix(reflected,abyss+tint*(.22+.13*fleck+.23*gradient.y),.63);
  #ifdef BASIN_REFLECTION
  if(nearRim>0. && k<.05)
    reflected=mix(reflected,reflectedBank(P,bounce,gradient,reflected),nearRim);
  #endif
  #ifdef LONG_COURSE
    reflected=laneReflection(P,bounce,reflected);
  #endif
  vec3 light=reflected;
  if(k>0.){
    float ct=sqrt(k);
    vec3 exitRay=waterIndex*ray+(ct-waterIndex*ci)*n;
    // Share the shore, trusses, overhead canopy and sky with the
    // above-water camera. Use the air-side point for bank parallax.
    vec3 outside=panorama(forestRay(vec3(P.x,0.,P.z),exitRay));
    if(isPool>.5) outside=mix(outside,vec3(.44,.8,.96)*dot(outside,vec3(.33,.46,.21)),.45);
    float sun=max(.0,dot(exitRay,normalize(vec3(-.62,.49,-.62))));
    float direct=(1.-forest)*(1.-enclosed)*(1.-forecast.x)*(1.-dusk);
    // Particles turn the light of the sun by a few degrees at a time. The disc
    // spreads over the path and ends as part of the wide glow around it.
    float hazy=path*fog, disc=isPool>.5 ? 780. : 24.+756.*exp(-.35*hazy*hazy);
    outside+=direct*vec3(1.,.94,.81)*(.39*pow(sun,34.)+2.3*disc/780.*pow(sun,disc));
    // Clear water leaves the disc far brighter than anything a lens could
    // hold. It burns out to white inside a wide halo, tens of metres down.
    // Then it dissolves as well. Left to the haze alone, a patch of sun stood
    // in the water far beyond the last of the surface around it.
    outside+=direct*max(0.,-waterStain.x)*exp(.09*min(path,30.))*(1.-smoothstep(2.2,3.4,hazy))*(vec3(95.,8.,6.)*pow(sun,110.)+vec3(.5,.8,1.)*pow(sun,14.));
    // The whole sky is packed into this cone, so it is brighter than in the
    // air by the square of the index. The lens has settled on the light of
    // the water a few metres down, and from there the difference shows.
    // Settle while the window is still clear. Increasing exposure
    // beyond that point made the sky brighten as the diver descended.
    if(isPool<.5)outside*=1.+.28*smoothstep(1.8,9.,path);
    vec3 airLight=outside*vec3(.92,1.08,1.12)+tint*.062*(1.-dusk);
    // Smooth only inside the critical cone, preserving total reflection.
    light=mix(reflected,airLight,interfaceLight(ci,ct)*smoothstep(.0,.065,ct));
  }
  // Model loss of warm colors over the eye-to-interface water path.
  // Coefficients are artistic. Remove distant detail without losing
  // the distinction between looking up and out through the water.
  #ifdef SHORES_LIGHT
  // The same suspended material that lights the shelf softens blue
  // skylight as the distance to the surface increases.
  vec3 filterColor=exp(-path*vec3(.125,.027,.068));
  #else
  vec3 filterColor=exp(-path*absorb*(1.-.6*isPool));
  #endif
  vec3 color=mix(veil,light*filterColor,clarity);
  return mix(env,color+scattered,weight);
}

// Near the reef lip, trace the continuation of exactly the same sight
// line to the surface plane. Otherwise a second sky appears at the rim.
vec3 openRay(vec3 ray){
  vec3 env=underwater(ray);
  if(ray.y<=.001 || cameraPosition.y>=planeHeight) return env;
  float range=(planeHeight-cameraPosition.y)/ray.y;
  return windowView(cameraPosition+ray*range,ray,range,env);
}`

export const windowMain = `
varying vec3 P;
uniform float buoy;
uniform vec2 tube;
uniform vec3 fabric,shoulder,ankles,hips;
float silhouette(vec3 ray,vec3 a,vec3 b,float radius) {
  // Closest point along the reflected body segment in the plane
  // perpendicular to the viewer's ray.
  vec3 span=b-a;
  vec3 normal=span-dot(span,ray)*ray;
  float u=clamp(-dot(a,normal)/max(.0001,dot(normal,normal)),0.,1.);
  vec3 c=a+u*span;
  float along=clamp(dot(c,ray),0.,3.);
  vec3 gap=c-along*ray;
  float r=radius*(1.-.32*u);
  return (1.-smoothstep(.34,1.06,dot(gap,gap)/(r*r)))*(1.-smoothstep(.69,2.16,along));
}

// Total internal reflection near the line. Trace a rippled sightline
// against the tube and two tapered sections of neoprene. This needs no
// extra colour pass or subdivisions of the distant water surface.
vec3 buoyImage(vec3 p,vec3 ray,vec3 water) {
  vec2 delta=p.xz+vec2(0.,.49);
  float dist=length(delta);
  if(dist>4.1 || ray.y>.72 || ray.y<.008)return water;
  vec2 grain=texture2D(windField,p.xz*.38+t*vec2(-.05,.081)).gb-.5;
  vec2 roll=texture2D(windField,p.xz*1.13+t*vec2(.045,-.18)).ga-.5;
  vec2 axis=normalize(ray.xz+.093*(grain+roll));
  float slope=ray.y/length(ray.xz)+dot(axis,grain*.57+roll*.32);
  float off=abs(dot(delta,vec2(axis.y,-axis.x)));
  // Nearest point on the centre ring along the reflected ray.
  float chord=sqrt(max(0.,tube.x*tube.x-off*off));
  float along=dot(delta,axis);
  float hit=max(0.,-along-chord);
  if (dist<tube.x)hit=max(0.,chord-along);
  float radius=length(delta+hit*axis);
  float h=abs(hit*slope-.018);
  float gap=length(vec2(radius-tube.x,h));
  float weight=1.-smoothstep(tube.y-.018,tube.y+.026,gap);
  weight*=1.-smoothstep(.91,4.1,dist);
  weight*=1.-smoothstep(.43,.72,ray.y);
  weight*=smoothstep(.008,.045,ray.y)*(1.-smoothstep(3.,7.,-cameraPosition.y));
  float fade=exp(-.07*length(p-cameraPosition));
  vec3 cover=fabric*vec3(.78,.74,.66)+tint*.11;
  // Only the training float has four bands around the cover.
  if(tube.x>.44){
    float width=tube.x+tube.y;
    float face=sqrt(max(0.,width*width-off*off));
    vec2 band=delta+axis*max(0.,-along-face);
    band+=vec2(.008,-.006)*sin(t*.84)+.13*grain+.04*roll;
    float strap=1.-smoothstep(.014,.037,min(abs(band.x),abs(band.y)));
    cover*=1.-.83*strap;
  }
  float broken=clamp(.72+1.1*grain.x+.82*roll.y,.1,1.);
  vec3 echo=mix(water,cover*(1.-.67*dusk),weight*fade*broken);
  if(cameraPosition.y>-3.){
    vec2 scatter=axis+(grain-roll)*.072;
    vec3 path=normalize(vec3(scatter.x,-slope,scatter.y));
    float contact=max(silhouette(path,shoulder-p,hips-p,.213),
                      silhouette(path,hips-p,ankles-p,.164));
    contact*=smoothstep(.045,.13,-cameraPosition.y)*(1.-smoothstep(1.3,3.,-cameraPosition.y));
    contact*=smoothstep(.009,.062,ray.y)*(1.-smoothstep(.39,.68,ray.y));
    vec3 neoprene=mix(tint,vec3(.18,.37,.49),.72)*max(0.,.8+grain.y*2.4+roll.y*1.5);
    return mix(echo,neoprene*(1.-.84*dusk),contact*fade*broken);
  }
  return echo;
}
// Whoever else is upright in the surface. Total reflection doubles the
// shoulders and chest over the waterline, and the water climbs a little
// where the suit goes through it. Beyond the arms there is nothing to do.
uniform vec4 waders[4];
uniform vec3 waderSuit[4];
vec3 waderImage(vec3 p,vec3 ray,vec3 water){
  float near=0.;
  for(int i=0;i<4;i++)near=max(near,waders[i].w*step(length(p.xz-waders[i].xy),2.6));
  if(near<=0.)return water;
  vec2 grain=texture2D(windField,p.xz*.9+t*vec2(.041,-.13)).gb-.5;
  vec2 roll=texture2D(windField,p.xz*.31+t*vec2(-.05,.07)).ga-.5;
  vec3 path=normalize(vec3(ray.x+.10*(grain.x+roll.x),-ray.y-.16*grain.y-.10*roll.y,ray.z+.10*(grain.y-roll.x)));
  float fade=exp(-.07*length(p-cameraPosition))*(1.-smoothstep(3.,7.,-cameraPosition.y));
  for(int i=0;i<4;i++){
    if(waders[i].w<=0.)continue;
    vec3 neck=vec3(waders[i].x,0.,waders[i].y)-p;
    float body=max(silhouette(path,neck+vec3(0.,-.01,0.),neck+vec3(0.,-.16,0.),.125),
                   silhouette(path,neck+vec3(0.,-.16,0.),neck+vec3(0.,-.85,0.),.31));
    body*=waders[i].w*fade*clamp(.78+1.1*grain.x+.9*roll.y,.18,.94);
    vec3 suit=(waderSuit[i]*max(.35,.95+1.7*grain.y+1.3*roll.x)+tint*.17)*(1.-.8*dusk);
    water=mix(water,suit,body);
    float rim=(length(neck.xz)-.098-.014*(grain.x+roll.y))/.016;
    float trough=.73*rim-2.05;
    float ring=exp(-rim*rim)-.45*exp(-trough*trough);
    water+=ring*waders[i].w*fade*(tint*.42+.10)*(1.-.8*dusk);
  }
  return water;
}
void main(){
  vec3 path=P-cameraPosition;
  vec3 ray=normalize(path);
  if(lensPlane.w>-.5 && domeLine(ray)>=0.)discard;
  // At the distant, grazing edge of the support plane, adjacent helper
  // rays can straddle infinity and select the coarsest backdrop mip.
  // Let the background sphere supply the same water with stable UVs.
  if(ray.y<=.025 && dot(path,path)>225.)discard;
  // It also takes over where the surface is out of sight, half a display
  // step from nothing. Only the backdrop knows the sea beyond an opening.
  float range=length(path);
  if(isPool<.5 && range*fog*.8>4.1)discard;
  vec3 color=windowView(P,ray,range,underwater(ray));
  if(buoy>.5 && cameraPosition.y>-7.)color=buoyImage(P,ray,color);
  if(cameraPosition.y>-7.)color=waderImage(P,ray,color);
  gl_FragColor=vec4(color,1.);
}`
