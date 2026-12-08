/**
 * Obsidian publishes the on-screen keyboard as a CSS variable, fires no event
 * for every frame of its open animation, and toggles layout classes when the
 * bottom navbar changes mode. Nothing emits a single reliable signal, so watch
 * the cheap ones and poll on top of them.
 */
const POLL_MS = 250

/** Runs `schedule` on anything that can move the bottom of the view. */
export function observeViewportSignals(schedule: () => void): () => void {
  const observer = new MutationObserver(schedule)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['style', 'class'],
  })
  observer.observe(document.body, { attributes: true, attributeFilter: ['style', 'class'] })

  window.addEventListener('resize', schedule)
  // Dispatched by Obsidian's native layer before it updates the variable.
  window.addEventListener('keyboardWillShow', schedule)
  window.addEventListener('keyboardWillHide', schedule)
  window.visualViewport?.addEventListener('resize', schedule)
  window.visualViewport?.addEventListener('scroll', schedule)
  const timer = window.setInterval(schedule, POLL_MS)

  return () => {
    observer.disconnect()
    window.removeEventListener('resize', schedule)
    window.removeEventListener('keyboardWillShow', schedule)
    window.removeEventListener('keyboardWillHide', schedule)
    window.visualViewport?.removeEventListener('resize', schedule)
    window.visualViewport?.removeEventListener('scroll', schedule)
    window.clearInterval(timer)
  }
}
