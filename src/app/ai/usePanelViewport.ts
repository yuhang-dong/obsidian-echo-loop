import { useEffect, useState } from 'react'

export interface PanelViewport {
  /** Distance from the layout-viewport bottom to the panel's bottom edge. */
  bottom: number
  /** Height of the area above the keyboard that is actually visible. */
  visible: number
}

const GAP = 8

function px(element: Element, property: string): number {
  const value = globalThis.getComputedStyle(element).getPropertyValue(property).trim()
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * Obsidian's mobile WebView keeps the layout viewport at full height and
 * overlays the keyboard; it publishes the inset as `--keyboard-height`
 * (`body.is-mobile .app-container { max-height: calc(100vh - …) }`). Trusting
 * `100dvh` or `visualViewport` alone leaves the sheet too tall and the keyboard
 * covers the composer, so combine both signals.
 */
export function usePanelViewport(active: boolean): PanelViewport {
  const [viewport, setViewport] = useState<PanelViewport>(() => ({
    bottom: GAP,
    visible: window.innerHeight,
  }))

  useEffect(() => {
    if (!active) return

    let frame = 0
    const update = () => {
      // Obsidian publishes it on :root today; read both roots so an inline
      // value on body or html is picked up either way.
      const keyboard = Math.max(
        px(document.documentElement, '--keyboard-height'),
        px(document.body, '--keyboard-height'),
      )
      const safeBottom = Math.max(
        px(document.documentElement, '--safe-area-inset-bottom'),
        px(document.body, '--safe-area-inset-bottom'),
      )
      // `--el-nav-clearance` is a calc() string, so read its parts instead of
      // parseFloat-ing the unresolved custom property.
      const floatingNav =
        document.body.classList.contains('is-floating-nav') ||
        document.body.classList.contains('auto-full-screen')
      const navbar = Math.max(
        px(document.documentElement, '--navbar-height'),
        px(document.body, '--navbar-height'),
      )
      const navbarOffset = Math.max(
        px(document.documentElement, '--navbar-bottom-offset'),
        px(document.body, '--navbar-bottom-offset'),
      )
      const navClearance = floatingNav ? navbar + Math.max(navbarOffset, safeBottom, 12) : 0
      const visual = window.visualViewport
      const offsetTop = visual?.offsetTop ?? 0
      const visible = Math.min(visual?.height ?? window.innerHeight, window.innerHeight - keyboard)
      const closedClearance = Math.max(safeBottom, navClearance)
      const bottom =
        Math.max(0, window.innerHeight - offsetTop - visible) + GAP + (keyboard > 0 ? 0 : closedClearance)

      setViewport((previous) =>
        previous.bottom === bottom && previous.visible === visible
          ? previous
          : { bottom, visible },
      )
    }

    const schedule = () => {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(update)
    }

    schedule()
    const observer = new MutationObserver(schedule)
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['style', 'class'] })
    observer.observe(document.body, { attributes: true, attributeFilter: ['style', 'class'] })
    window.addEventListener('resize', schedule)
    // Obsidian's native layer dispatches these before it updates the variable.
    window.addEventListener('keyboardWillShow', schedule)
    window.addEventListener('keyboardWillHide', schedule)
    window.visualViewport?.addEventListener('resize', schedule)
    window.visualViewport?.addEventListener('scroll', schedule)
    // The native keyboard animation changes the variable without a DOM event.
    const timer = window.setInterval(schedule, 250)

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      window.removeEventListener('resize', schedule)
      window.removeEventListener('keyboardWillShow', schedule)
      window.removeEventListener('keyboardWillHide', schedule)
      window.visualViewport?.removeEventListener('resize', schedule)
      window.visualViewport?.removeEventListener('scroll', schedule)
      window.clearInterval(timer)
    }
  }, [active])

  return viewport
}
