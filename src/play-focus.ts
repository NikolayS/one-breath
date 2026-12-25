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
  // pageshow can arrive before the document is visible. If focus is
  // the only later event, recover the auto-paused scene and its mixer.
  // show() ignores early focus, manual pauses and timed dives.
  win.addEventListener('focus', show, { signal })
  // If none of them arrive, the first touch brings the swim back.
  win.addEventListener('pointerdown', show, { signal, capture: true, passive: true })
  if (doc.hidden) hide()
}

// Fatigue belongs to the player, not to one page. Keep it as soon as the
// page is hidden, since a phone may close it without another event. Read
// it again when a different tab saves, or when this one comes back. `gone`
// says that it cannot: a closed tab takes its own storage with it.
export function watchRest({ key, keep, read }: { key: string, keep: (gone: boolean) => void, read: () => void },
  win: EventTarget & { document: EventTarget & { hidden: boolean } } = window) {
  const doc = win.document
  doc.addEventListener('visibilitychange', () => (doc.hidden ? keep(false) : read()))
  win.addEventListener('pagehide', e => keep((e as PageTransitionEvent).persisted === false))
  win.addEventListener('pageshow', e => { if ((e as PageTransitionEvent).persisted) read() })
  win.addEventListener('storage', e => { if ((e as StorageEvent).key === key) read() })
}
