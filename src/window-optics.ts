// Look from the water into air. eta is n_water / n_air, the inverse
// of the ratio for a viewer ABOVE the surface. Use a representative
// visible-light index for the surface layer, including in layered cenotes.
// https://www.oceanopticsbook.info/view/surfaces/level-2/fresnel-equations-for-polarization
export function surfaceIndex(site) {
  return site.fresh || site.pool ? 1.333 : 1.34
}

export const windowOptics = `
uniform float waterIndex, planeHeight;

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
  float visibility=(1.-smoothstep(59.,78.,length(P.xz-cameraPosition.xz)))
                 *(1.-smoothstep(52.,74.,depth));
  if(visibility<=.001 || ray.y<=.025) return env;
  float path=max(0.,range-.4);
  float clarity=exp(-path*fog*.65);
  #ifdef SHORES_LIGHT
  vec3 veil=env;
  vec3 scattered=vec3(.0);
  #else
  vec3 veil=deep(ray)*(1.-.81*dusk);
  vec3 scattered=tint*(1.-clarity)*.19*max(0.,ray.y)*(1.-fade)*(1.-dusk);
  if(dusk>.42)scattered+=scatterLight(ray,range);
  #endif
  float weight=visibility*smoothstep(.025,.31,ray.y);
  #ifdef BASIN_REFLECTION
  float nearRim=smoothstep(shoreRadius-7.,shoreRadius-2.,length(cameraPosition.xz));
  weight=mix(weight,visibility*smoothstep(.025,.095,ray.y),nearRim);
  #endif
  // An almost opaque water path hides the coast, wave normals and
  // reflected light. Stop only below half a display step.
  if(weight*clarity<.00045)return mix(env,veil+scattered,weight);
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
  vec3 reflected=mix(deep(bounce)*(1.-.81*dusk),env,.47);
  #else
  vec3 reflected=underwater(bounce);
  #endif
  float fleck=caustic(P);
  reflected=mix(reflected,deep(ray),.18)+tint*(.073*fleck+.095*gradient.y);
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
    outside+=direct*vec3(1.,.94,.81)*(.39*pow(sun,34.)+2.3*pow(sun,780.));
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
  vec3 filterColor=exp(-path*vec3(.125,.027,.009)*(1.-.6*isPool));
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
void main(){
  vec3 path=P-cameraPosition;
  vec3 ray=normalize(path);
  if(lensPlane.w>-.5 && domeLine(ray)>=0.)discard;
  // At the distant, grazing edge of the support plane, adjacent helper
  // rays can straddle infinity and select the coarsest backdrop mip.
  // Let the background sphere supply the same water with stable UVs.
  if(ray.y<=.025 && dot(path,path)>225.)discard;
  gl_FragColor=vec4(windowView(P,ray,length(path),underwater(ray)),1.);
}`
