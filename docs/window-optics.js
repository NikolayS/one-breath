// Look from the water into air. eta is n_water / n_air, the inverse
// of the ratio for a viewer ABOVE the surface. Use a representative
// visible-light index for the surface layer, including in layered cenotes.
// https://www.oceanopticsbook.info/view/surfaces/level-2/fresnel-equations-for-polarization
export function surfaceIndex(site) {
  return site.fresh || site.pool ? 1.333 : 1.34
}

export const windowOptics = `
uniform float waterIndex, planeHeight;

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
  if(visibility<=.001 || ray.y<.001) return env;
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
  vec3 reflected=underwater(bounce);
  float fleck=caustic(P);
  reflected=mix(reflected,deep(ray),.18)+tint*(.073*fleck+.095*gradient.y);
  if(isPool>.5) reflected=mix(reflected,abyss+tint*(.22+.13*fleck+.23*gradient.y),.63);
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
  float path=max(0.,range-.4);
  vec3 filterColor=exp(-path*vec3(.125,.027,.009)*(1.-.6*isPool));
  float clarity=exp(-path*fog*.65);
  vec3 veil=deep(ray)*(1.-.81*dusk);
  vec3 color=mix(veil,light*filterColor,clarity);
  color+=tint*(1.-clarity)*.19*max(0.,ray.y)*(1.-fade)*(1.-dusk);
  color+=scatterLight(ray,range);
  return mix(env,color,visibility*smoothstep(.025,.31,ray.y));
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
uniform float lensCrest, domeWidth;
void main(){
  vec3 path=P-cameraPosition;
  vec3 ray=normalize(path);
  if(lensCrest<.5){
    vec3 wave;
    if(domeLine(cameraPosition,ray,gl_FragCoord.x/domeWidth,wave)>=.0016) discard;
  }
  gl_FragColor=vec4(windowView(P,ray,length(path),underwater(ray)),1.);
}`
