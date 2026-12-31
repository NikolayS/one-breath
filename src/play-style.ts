// Styles for the guidance added around a dive: the danger line in setup and
// at the buoy, the first tips, readable keys and areas a thumb can find.
// Loaded after style.css, with the same colours.
export const playStyle = `
.targetNote.danger, .riskLine { background:#5a1f1ccc; border:1px solid #ff9a86 }
.targetNote.danger b, .targetNote.danger span small, .riskLine b, .riskLine small { color:#ffd9cf }
.targetNote.danger button, #planGoal.danger button, .riskLine button { background:#ffda80; border-color:#fff0bc; color:#281b02; flex:none; height:44px }
.targetNote.danger button:hover, #planGoal.danger button:hover, .riskLine button:hover { background:#ffe7a6 }
#trainer .riskLine { display:inline-flex; align-items:center; justify-content:space-between; gap:14px; margin-top:8px;
  width:min(100%,554px); padding:8px 8px 8px 14px; border-radius:14px; text-align:left; pointer-events:auto }
#trainer .riskLine b { font-size:16px; letter-spacing:0 }
#trainer .riskLine small { color:#ffd9cf; font-size:14px; margin-top:2px }
#trainer .riskLine button { padding:0 14px; border-radius:11px; font-size:15px; font-weight:750; white-space:nowrap }
#trainer .lessonSkip { position:relative; display:inline; pointer-events:auto; height:auto; padding:2px 4px; margin-left:4px;
  border:0; background:none; box-shadow:none; color:#9ff3ea; font-size:14px; font-weight:650; text-decoration:underline; text-underline-offset:3px }
#trainer .lessonSkip::after { content:''; position:absolute; inset:-13px -10px }
.howTo { gap:9px }
.howTo h3 { margin:10px 0 0; font-size:17px }
.howTo .keyline { grid-template-columns:92px 1fr; gap:12px; align-items:center }
.howTo .keyline p { font-size:15px; line-height:1.4 }
.howTo .keyline kbd { padding:5px 6px; font-size:12px }
.howTo details { display:grid; gap:9px }
.howTo details .keyline { margin-top:9px }
.howTo summary { cursor:pointer; padding:12px 0; font-weight:700; color:var(--aqua) }
.diveMoment { text-wrap:balance }
/* One row for a whole dive. Three columns that never change, the first one as
   wide as Take one breath, so a thumb can stay where it is. */
#hud { --deck:min(690px, 100vw - 24px); --kick:236px; --deckTop:calc(5.75vh + 56px) }
#game #hud#hud:not(.drifting) .command { width:var(--deck); max-width:none; left:50%; justify-content:flex-start }
#game #hud#hud:not(.drifting) .command button { min-width:0; padding-inline:8px; white-space:nowrap }
#game #hud#hud.ready:not(.drifting) #thrust { flex:0 0 var(--kick) }
#game #hud#hud.ready:not(.drifting) .command button:not(#thrust) { flex:1 1 auto }
#game #hud#hud:not(.ready, .drifting) .command { display:grid; grid-template-columns:var(--kick) 1fr 1fr }
#hud:not(.ready, .drifting) #thrust { grid-column:1 }
#hud:not(.ready, .drifting) #eq { grid-column:2 }
#hud:not(.ready, .drifting) #turn { grid-column:3 }
#hud .command #thrust.off { opacity:.5; box-shadow:none }
#game #hud#hud.protocol #surfaceSignals { bottom:calc(var(--deckTop) + 18px) }
#game #hud#hud.protocol #trainer { bottom:calc(var(--deckTop) + 145px) }
/* On a phone the mouthfill has its own line above the row, near the thumb. The
   hands of a diver on the way down reach almost to that line, so the prompt
   of a deep dive stands beside them, in the column over Kick. */
@media (max-width:600px) and (orientation:portrait) {
  #game #hud#hud.filling #mouthfill { top:auto; bottom:calc(var(--deckTop) + 8px); right:12px; left:calc(19px + var(--kick)); width:auto; min-height:48px; font-size:14px }
  #game #hud#hud.filling:not(.ready, .count, .protocol) #trainer { left:12px; bottom:calc(var(--deckTop) + 10px); width:var(--kick); padding:0; transform:none; text-align:left; text-wrap:balance;
    text-shadow:0 1px 3px #001420, 0 0 9px #001420 }
  #game #hud#hud.filling:not(.ready, .count, .protocol) #trainer b { font-size:16px; line-height:1.2; letter-spacing:-.01em }
  #game #hud#hud.filling:not(.ready, .count, .protocol) #trainer small { font-size:13px; line-height:1.3 }
  /* Through the diver's own eyes the hand crosses the left side in the turn. The
     charge is over by then, so the prompt takes its place on the right. */
  #game #hud#hud.filling.ownEyes:not(.ready, .count, .protocol):has(#mouthfill[hidden]) #trainer { left:calc(19px + var(--kick)); right:12px; width:auto; max-width:none }
  #game #hud#hud.filling #ruler { top:max(34%, calc(12% + 160px)) }
}
@media (max-width:600px) and (max-height:600px) and (orientation:portrait) {
  #game #hud#hud.filling #mouthfill { bottom:calc(var(--deckTop) + 6px); min-height:44px }
}
/* The deep-dive control occupies the normal glide slot. Keep the FIM
   timing cue just under the pulse and clear of the ruler. Portrait phones
   already move Mouthfill down to the thumb, so keep the usual gauge. */
#hud #mouthfill:not([hidden]) + #glideMeter.pullCue:not([hidden]) { display:block }
@media (orientation:landscape), (min-width:601px) {
  #hud #mouthfill:not([hidden]) + #glideMeter.pullCue {
    left:auto; right:calc(var(--g) + 58px); top:calc(4vh + 106px); bottom:auto;
    width:max-content; max-width:180px; padding:5px 10px; border-radius:12px; background:#021b2dda;
  }
  #mouthfill:not([hidden]) + #glideMeter.pullCue .glideBars { display:none }
  #mouthfill:not([hidden]) + #glideMeter.pullCue #glideValue:not(:empty) { margin-left:6px }
}
@media (max-height:580px) and (orientation:landscape) {
  #hud #mouthfill:not([hidden]) + #glideMeter.pullCue { top:calc(3vh + 90px) }
  /* The row starts at 27vw on the shortest landscape phones. */
  #hud.filling #mouthfill { width:min(140px, calc(27vw - var(--g) - 7px)) }
}
/* On a phone a hand, the line and the sun all pass behind the readouts. Each
   group has a plate, darker while the lens looks through the diver's eyes or
   up at the light. It reaches over the pulse above and the glide marks below. */
@media (max-width:600px) and (orientation:portrait) {
  .instruments, .resource { isolation:isolate }
  #vitals { z-index:1 }
  .instruments::before, #hud .resource::before { content:''; position:absolute; z-index:-1; inset:-9px 2px -9px -10px; border-radius:14px;
    background:#031a2b; opacity:.52; transition:opacity .22s }
  /* On a narrow phone the left plate ends where the other one begins. */
  .instruments::before { max-width:calc(100vw - 2*var(--g) - 143px) }
  #hud .resource::before { inset:-34px -10px -10px -8px }
  #hud:has(#mouthfill[hidden] + #glideMeter:not([hidden]), #glideMeter.pullCue:not([hidden])) .resource::before { bottom:-50px }
  #hud.facingLight :is(.instruments, .resource)::before { opacity:.76 }
  #hud.inAir :is(.instruments, .resource)::before { opacity:0 }
  #ruler span { text-shadow:0 0 3px #001422, 0 1px 5px #001422 }
}
@media (max-width:760px) { #hud { --kick:34vw } }
@media (max-width:600px) { #hud { --kick:124px } }
@media (max-width:760px) { #hud { --deckTop:calc(5.75vh + 52px) } }
@media (max-height:580px) and (orientation:landscape) {
  #hud { --deck:min(440px, 60vw); --kick:min(150px, 21vw); --deckTop:calc(4vh + 41px) }
  #game #hud#hud:not(.drifting) .command { left:57% }
  #game #hud#hud .command button { font-size:13px; padding-inline:5px }
  #game #hud#hud .command kbd { display:none }
}
#hud:has(.riskLine) #prepState { margin-bottom:46px }
.film #filmStat.gold, #filmMissed { color:#ffda80 }
/* Below the title. Changes here never move the header. */
.filmTrack { position:absolute; top:100%; left:0; padding-top:4px; white-space:nowrap; pointer-events:none }
/* The slider's thumb is 16 px wide, so its centre stops 8 px from each end. */
.timeMarks { position:relative; height:0; grid-column:1 / -1; pointer-events:none }
.timeMarks i { position:absolute; top:-9px; left:calc(8px + (100% - 16px) * var(--u, 0)); width:3px; height:7px; margin-left:-1.5px;
  border-radius:2px; background:#fff }
.timeMarks .warning { background:#ffda80 }
.profileChart .markWarning, .profileChart .markTurn { stroke:#ffffff8c; stroke-width:1.5; stroke-dasharray:4 4; vector-effect:non-scaling-stroke }
.profileChart .markWarning { stroke:#ffda80 }
#hud.turnWarning #turn:disabled { color:#cef6f2; background:#082539da; border-color:#ffffff2e; box-shadow:none }
#hud.turnWarning #eq.alert { color:#281b02; border-color:#fff0bc; background:#ffda80; box-shadow:0 0 15px #ffcb5e42 }
#hud.turnWarning #eq.alert kbd { color:#281b02; background:#281b0214; border-color:#281b0280 }
#hud.turnWarning #turn kbd { color:#281b02; background:#281b0214; border-color:#281b0280 }
#hud.turnWarning #turn:disabled kbd { color:#cef6f2; background:#86cdee14; border-color:#ffffff59 }
#hud.turnWarning #thrust kbd { color:#cef6f2; background:#86cdee14; border-color:#ffffff59 }
/* Out of the water the figures of a dive lie over sky, cloud and trees. */
#hud::before { content:''; position:absolute; inset:0 auto 0 0; width:min(46vw, 620px); pointer-events:none; opacity:0; transition:opacity .22s;
  background:linear-gradient(90deg, #031a2ba6 58%, #031a2b00) }
#hud.inAir::before { opacity:1 }
@media (max-width:600px) and (orientation:portrait) {
  #hud::before { inset:0 0 auto; width:auto; height:max(42vh, 340px); background:linear-gradient(#031a2ba6 80%, #031a2b00) }
}
.entryNote p a { position:relative }
.entryNote p a::after { content:''; position:absolute; inset:-16px -10px -10px }
[data-do=restSwim] { margin-top:12px }
/* Far too tired: the rest is the bright button and the breath the quiet one. */
#hud.tired #thrust { background:#0c2b41e6; color:#e9f7fb; border:1px solid #ffffff59; box-shadow:none }
#hud.tired #thrust kbd { color:#cef6f2; background:#86cdee14; border-color:#ffffff59 }
#hud.tired #rest, #hud.tired #rest[aria-pressed=true] { background:var(--aqua); color:#03222e; border-color:var(--aqua); font-weight:700 }
#hud .diveHead .icon { position:relative }
#hud .diveHead .icon::after { content:''; position:absolute; height:44px; top:50%; left:-4px; right:-4px; transform:translateY(-50%) }
#hud .diveHead .tools .icon:last-child::after { right:-11px }
/* A finger needs 44 px. What does not fit on a phone is on the pause screen. */
@media (max-width:760px), (pointer:coarse) {
  #hud .diveHead .tools { gap:4px }
  #hud .diveHead .tools .icon { width:44px; height:44px }
}
@media (max-width:600px) {
  /* Keep the same cycle button on air. The separate Broadcast shortcut
     returns to the previous view and is available in Pause. */
  #hud:not(.survey) .diveHead [data-do="audioGame"]:not(.audioWaiting), #hud .diveHead .broadcastSwitch { display:none }
  .above #vitals { translate:0 7px }
}
@media (max-width:380px) {
  #hud.ready:not(.survey) .diveHead:has(.audioWaiting) [data-do="rate"] { display:none }
}
@media (max-width:340px) {
  #hud:not(.survey) .diveHead:has(.audioWaiting) { left:10px; right:10px }
}
@media (max-width:720px) and (orientation:portrait) {
  #destinations .thumb:nth-child(3) { display:none }
  #destinations .thumb:nth-child(5) { display:flex }
}
#target, #lineLength { display:block; position:relative; height:44px }
#target { margin:-6px 0 }
#lineLength { padding-bottom:8px; margin:0 0 -8px }
@media (max-height:570px) and (min-width:650px) { #lineLength { height:44px; padding-bottom:18px; margin-bottom:-18px } }
@media (max-width:600px) { #hud:has(.riskLine) #prepState { margin-bottom:62px } }
.cardBadge.abandoned{color:#b9d3dc}
.cardBadge.abandoned::before{background:none;border:1.5px dashed #b9d3dc}
#intervention{place-items:end center;padding:0 24px max(11vh,64px);background:radial-gradient(ellipse at 50% 46%,#02101a00 24%,#010b13d9 92%),linear-gradient(#0000 55%,#010b13c9);animation:rescue 6.4s both}
#intervention div{text-shadow:0 1px 10px #000c;animation:rescueText 6.4s both}
#intervention span{color:#dcf1f6;font-size:17px}
@keyframes rescue{0%{box-shadow:inset 0 0 0 100vmax #01070ce6}16%,84%{box-shadow:inset 0 0 0 100vmax #01070c00}100%{box-shadow:inset 0 0 0 100vmax #01070c}}
@keyframes rescueText{0%,9%{opacity:0}20%,90%{opacity:1}100%{opacity:0}}
@media (prefers-reduced-motion:reduce){#intervention{animation:rescue 6.4s both}#intervention div{animation:none}}
.nightCard{display:grid;grid-template-columns:minmax(150px,.62fr) 1fr 1.9fr;gap:22px;align-items:stretch;padding:0;overflow:hidden;margin:0 0 20px}
.nightCard .surveyPhoto{display:block;width:100%;height:100%;min-height:150px}
@media (max-width:980px){ .nightCard .surveyPhoto{height:176px} }
.nightCard .stack{padding:20px 0;align-content:center;gap:9px}
.nightCard h3,.nightCard p{margin:0}
.nightCard .nightPlaces{grid-template-columns:1fr 1fr;padding:16px 20px 16px 0;align-content:center}
@media (max-width:980px){
  .nightCard{grid-template-columns:1fr;gap:0}
  .nightCard .stack{padding:18px 20px 14px}
  .nightCard .nightPlaces{padding:0 20px 20px}
}
@media (max-width:600px){ .nightCard .nightPlaces{grid-template-columns:1fr} }
.nightPlaces{display:grid;gap:8px}
.nightPlaces button{display:flex;justify-content:space-between;align-items:center;gap:12px;height:auto;min-height:52px;padding:9px 14px;text-align:left;white-space:normal}
.nightPlaces span{display:grid;gap:2px}
.nightPlaces small{color:#c6e1e8;font-weight:500;font-size:13px;line-height:1.35}
.nextLine { color:var(--aqua); font-weight:700; text-wrap:balance }
.nextLine:empty { display:none }
/* The points of a dive, line by line. */
.scoreTable { display:grid; gap:3px; margin:0; font-size:14px; color:#c0dce5; font-variant-numeric:tabular-nums }
.scoreTable div { display:flex; justify-content:space-between; gap:12px }
.scoreTable dd { margin:0; font-weight:700; color:#fff }
.scoreTable div:last-child:not(:only-child) { border-top:1px solid #ffffff2e; padding-top:4px; color:#fff; font-weight:700 }
/* What a photo of an animal still needs for its third star. */
#sMoment { display:flex; justify-content:center; gap:6px; margin:2px 0 7px }
#sMoment[hidden] { display:none }
#sMoment i { font-style:normal; font-size:12px; font-weight:700; line-height:1; padding:6px 10px; border-radius:20px; color:#d6e8ee;
  background:linear-gradient(90deg, #1f7f7a var(--trust, 0%), #001827c4 var(--trust, 0%)) }
#sMoment i.met { color:#03262c; background:var(--aqua) }
/* Centre the single start action. Keep the familiar three controls underwater. */
#game #hud#hud.guided.ready:not(.drifting) .command { left:50%; justify-content:center }
#game #hud#hud.guided.ready:not(.drifting) #thrust { flex:1; max-width:250px }
#hud.guided #eq.alert { color:#281b02; background:#ffda80; border-color:#fff0bc }
#hud.guided #eq.alert kbd { color:inherit; background:#281b0214; border-color:#281b0280 }
#game #hud#hud.guided .resource::before { inset:-10px }
`
export function addPlayStyle(page: Document) {
  const style = page.createElement('style')
  style.textContent = playStyle
  page.head.append(style)
}
