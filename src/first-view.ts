// Keep the menu out of the first paint until the profile and fragment are
// known. In particular, don't flash the advanced controls before the lesson.
document.documentElement.classList.add('openingLink')
// The deferred game module removes the splash before this event. On a failed
// download keep the whole address, even on a first visit without a fragment.
document.addEventListener('DOMContentLoaded', () => {
  if (!document.documentElement.classList.contains('openingLink')) return
  const retry = document.createElement('button')
  retry.id = 'retryLink'
  retry.textContent = 'Game couldn’t load. Try again'
  retry.onclick = () => location.reload()
  document.body.append(retry)
}, { once: true })
if (!location.hash && location.protocol !== 'file:') {
  const first = document.createElement('link')
  first.rel = 'preload'
  first.as = 'image'
  first.href = 'assets/deans.webp'
  document.head.append(first)
}
