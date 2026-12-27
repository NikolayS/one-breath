// Runs inline before the stylesheet. The HTML preload scanner can't tell
// which dive the fragment names. On a shared link wait for the router
// before letting the browser choose background images for the main menu.
if (location.hash) {
  document.documentElement.classList.add('openingLink')
  // The deferred game module normally removes the splash before this event.
  // Preserve the whole address if the download fails on a mobile connection.
  document.addEventListener('DOMContentLoaded', () => {
    if (!document.documentElement.classList.contains('openingLink')) return
    const retry = document.createElement('button')
    retry.id = 'retryLink'
    retry.textContent = 'Game couldn’t load. Try again'
    retry.onclick = () => location.reload()
    document.body.append(retry)
  }, { once: true })
} else if (location.protocol !== 'file:') {
  const first = document.createElement('link')
  first.rel = 'preload'
  first.as = 'image'
  first.href = 'assets/deans.webp'
  document.head.append(first)
}
