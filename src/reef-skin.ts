// Daylight on the small animals of the reef, shared by their shaders.
// Sky light that has turned blue-green on its way down, a warmer sun that
// drifts in patches, and the blue return from open water below. Thin fins
// pass part of the sun from their far side.
// Pale stone and sand on the Saddle of the Blue Hole throw the light back up.
export const glare = (w): Record<string, number> => w.zone == null && w.dive.site.id === 1 ? { PALE_GROUND: 1 } : {}
export const reefSkin = `
vec3 daylit(vec3 skin,vec3 n,float web,float cavity){
  vec3 sun=normalize(vec3(-.47,1.,-.26));
  float key=max(0.,dot(n,sun)),above=.5+.5*n.y,window=sunPatch(P),dapple=caustic(P);
  vec3 sky=mix(vec3(.90,.97,.98),vec3(.64,.85,.89),smoothstep(.5,13.,-P.y));
  vec3 light=sky*(.44+.46*above*above)+vec3(1.08,.99,.88)*key*cavity*(.38+.30*window+.56*dapple);
  light+=vec3(.50,.76,.88)*(1.-above)*(.32+.08*window);
  light*=mix(1.18,1.,smoothstep(1.,7.,-P.y));
  #ifdef PALE_GROUND
  light=light*1.34+vec3(.52,.60,.58)*(1.-.62*above)*(1.-smoothstep(6.,17.,-P.y));
  #endif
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
