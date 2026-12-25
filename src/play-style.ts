// Styles for the guidance added around a dive: the danger line in setup and
// at the buoy, the first tips, readable keys and areas a thumb can find.
// Loaded after style.css, with the same colours.
export const playStyle = `
.targetNote.danger, .riskLine { background:#5a1f1ccc; border:1px solid #ff9a86 }
.targetNote.danger b, .targetNote.danger span small, .riskLine b, .riskLine small { color:#ffd9cf }
.targetNote.danger button, .riskLine button { background:#ffda80; border-color:#fff0bc; color:#281b02; flex:none; height:44px }
.targetNote.danger button:hover, .riskLine button:hover { background:#ffe7a6 }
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
#hud:has(.riskLine) #prepState { margin-bottom:46px }
#hud:not(.ready, .count, .protocol) .command :is(#thrust, #eq, #turn)[hidden]:not(.unused) { display:flex !important; visibility:hidden }
#hud.turnWarning #turn kbd { color:#281b02; background:#281b0214; border-color:#281b0280 }
#hud.turnWarning #thrust kbd { color:#cef6f2; background:#86cdee14; border-color:#ffffff59 }
#hud .diveHead .icon { position:relative }
#hud .diveHead .icon::after { content:''; position:absolute; height:44px; top:50%; left:-4px; right:-4px; transform:translateY(-50%) }
#hud .diveHead .tools .icon:last-child::after { right:-11px }
#target, #lineLength { display:block; position:relative; height:44px }
#target { margin:-6px 0 }
#lineLength { padding-bottom:8px; margin:0 0 -8px }
@media (max-height:570px) and (min-width:650px) { #lineLength { height:44px; padding-bottom:18px; margin-bottom:-18px } }
@media (max-width:600px) { #hud:has(.riskLine) #prepState { margin-bottom:62px } }
`
export function addPlayStyle(page: Document) {
  const style = page.createElement('style')
  style.textContent = playStyle
  page.head.append(style)
}
