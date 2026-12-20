// Switching focus (including browser controls) can leave the game in full
// view. Only the page lifecycle tells us to suspend an untimed swim.
export function watchPlay({ signal, active, pause, releaseKeys, timed = () => false }, win: EventTarget & { document: EventTarget & { hidden: boolean } } = window) {
  const doc = win.document
  let resumeSwim = false
  function hide() {
    if (!active()) return
    resumeSwim = !timed()
    pause(true, resumeSwim)
  }
  function show() {
    if (doc.hidden || !resumeSwim) return
    resumeSwim = false
    pause(false, true)
  }
  win.addEventListener(
    'blur',
    () => {
      if (!active()) return
      if (doc.hidden || timed()) hide()
      else releaseKeys()
    },
    { signal },
  )
  doc.addEventListener('visibilitychange', () => (doc.hidden ? hide() : show()), { signal })
  win.addEventListener('pagehide', hide, { signal })
  win.addEventListener('pageshow', show, { signal })
  if (doc.hidden) hide()
}
