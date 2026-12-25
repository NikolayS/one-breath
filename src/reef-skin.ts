// Daylight on the small animals of the reef, shared by their shaders.
// Surface light, a sun that drifts in patches, and the blue return from
// open water below. Thin fins pass part of the sun from their far side.
export const reefSkin = `
vec3 daylit(vec3 skin,vec3 n,float web,float cavity){
  vec3 sun=normalize(vec3(-.47,1.,-.26));
  float key=max(0.,dot(n,sun)),above=.5+.5*n.y,window=sunPatch(P),dapple=caustic(P);
  vec3 light=vec3(1.,.97,.93)*(.50+.40*above*above+key*cavity*(.34+.24*window+.46*dapple));
  light+=vec3(.70,.88,.96)*(1.-above)*(.36+.08*window);
  vec3 through=mix(skin,skin*skin*1.35,.6)*vec3(1.08,.96,.86);
  return skin*light*cavity+through*web*(.10+.62*max(0.,-dot(n,sun)))*(.62+.75*window+.30*dapple);
}
// Red goes first with depth. A video light brings it back. The corals of
// the upper reef keep their colour, so their neighbours do as well.
vec3 submerged(vec3 c){
  vec3 water=mix(vec3(1.,.96,.95),vec3(.54,.77,.93),smoothstep(4.,24.,-P.y));
  c*=mix(water*(1.-.40*fade),vec3(1.),smoothstep(0.,.71,lamp(P)))*(1.-.78*dusk);
  return fogMix(c,P);
}`
