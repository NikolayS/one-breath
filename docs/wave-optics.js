// The air and water passes must cut the dome at the same crest.
// Sampling only the long swell on one side exposed a straight green band.
export const waveOptics = `
uniform vec2 origin,windAxis;
uniform float swellExposure,swell;
uniform vec4 swellA,swellB;

uniform sampler2D windField;
vec4 sampleWind(vec2 p){
  return (texture2D(windField,p)-.5)*vec4(8.,402.124,402.124,8.);
}
vec3 windSea(vec2 p) {
  mat2 turn=mat2(.8415,.5403,-.5403,.8415);
  vec3 broad=sampleWind((p+t*vec2(-.148,1.596))/13.25).rgb;
  vec3 shortWave=sampleWind((turn*p+t*vec2(.092,.918))/4.69).rgb;
  broad.yz/=13.25;
  shortWave.yz=shortWave.yz*turn/4.69;
  float wind=.59+.46*swellExposure;
  return (.023*broad+.0058*shortWave)*wind;
}
vec2 windRipple(vec2 p) {
  mat2 wind=mat2(.693,-.721,.721,.693);
  vec4 fine=sampleWind((wind*p+t*vec2(-.065,.51))/1.51);
  return (fine.yz*wind)*.00172*(.73+.37*swellExposure);
}
// At a grazing angle the texture footprint becomes so long that the waves
// would dissolve into a flat stripe. Keep the colouring of the last few
// crests by evaluating broader, advected packets in angular space.
vec3 offshoreWave(vec3 c,vec3 ray,float range){
  float fadeIn=smoothstep(8.,19.,range);
  float fadeOut=1.-smoothstep(48.,96.,range);
  vec2 p=ray.xz*(10.+32.*(1.-exp(-range*.028)));
  vec4 band=texture2D(windField,(p+vec2(.17,1.81)*t)/22.,-.85);
  vec4 crossSea=texture2D(windField,(p.yx+vec2(.73,-.16)*t)/17.,-.65);
  float lift=(band.r-.5)*1.47+(crossSea.r-.5)*.54;
  float spray=smoothstep(.246,.392,lift)*(.21+.49*crossSea.a);
  float shade=(band.b-.5)*1.51+(crossSea.g-.5)*.64;
  vec3 sea=vec3(.195,.348,.401)*(1.+shade);
  sea=mix(sea,vec3(.824,.912,.96),spray*swellExposure);
  return mix(c,sea*(1.-.74*dusk),fadeIn*fadeOut*.77);
}
// Analytic directional waves and slope derivatives. Their summed displacement
// sets the contact line against the athlete, the lane lines and the float.
vec3 component(vec2 p,vec2 k,float phase,float h){
 float x=dot(p,k)+phase;
 return vec3(h*sin(x),h*cos(x)*k);
}
vec3 heightField(vec2 p){
 mat2 axis=mat2(windAxis.x,windAxis.y,-windAxis.y,windAxis.x);
 vec3 wave=windSea(p*axis);
 wave.yz=axis*wave.yz;
 vec2 d=p-origin;
 float r=length(d);
 float rp=31.*r-4.9*t;
 wave+=vec3(sin(rp),cos(rp)*31.*d/(.02+r))*.0036*exp(-r*1.54);
 wave*=swell;
 if(swellExposure>0.)wave+=swellExposure*(
   component(p,swellA.xy,-swellA.z*t,swellA.w)+
   component(p,swellB.xy,-swellB.z*t,swellB.w)
 );
 return wave;
}
vec2 capillary(vec2 p){
 vec2 a=texture2D(lightField,p*.22+vec2(.047,.014)*t).rg;
 vec2 b=texture2D(lightField,p*vec2(.63,.85)-t*vec2(.019,.066)+a*.021).rg;
 return (a-.18)*.12+(b-.18)*.063;
}

float domeLine(vec3 eye, vec3 ray, float screenX, out vec3 atLens){
  atLens=heightField(eye.xz+.116*ray.xz);
  float ripple=sin(screenX*14.+t*3.2)*.0024+sin(screenX*66.-t*7.)*.00037;
  return eye.y+.115*ray.y-atLens.x+ripple;
}
`
