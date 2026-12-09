import { useEffect, useState } from 'react'
import { cssPixels } from '../mobileInsets'
import { observeViewportSignals } from '../viewportSignals'

export interface PanelViewport {
  /** Distance from the layout-viewport bottom to the panel's bottom edge. */
  bottom: number
  /** Height of the area above the keyboard that is actually visible. */
  visible: number
}

const GAP = 8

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
        cssPixels(document.documentElement, '--keyboard-height'),
        cssPixels(document.body, '--keyboard-height'),
      )
      const safeBottom = Math.max(
        cssPixels(document.documentElement, '--safe-area-inset-bottom'),
        cssPixels(document.body, '--safe-area-inset-bottom'),
      )
      // `--el-nav-clearance` is a calc() string, so read its parts instead of
      // parseFloat-ing the unresolved custom property.
      const floatingNav =
        document.body.classList.contains('is-floating-nav') ||
        document.body.classList.contains('auto-full-screen')
      const navbar = Math.max(
        cssPixels(document.documentElement, '--navbar-height'),
        cssPixels(document.body, '--navbar-height'),
      )
      const navbarOffset = Math.max(
        cssPixels(document.documentElement, '--navbar-bottom-offset'),
        cssPixels(document.body, '--navbar-bottom-offset'),
      )
      const navClearance = floatingNav ? navbar + Math.max(navbarOffset, safeBottom, 12) : 0
      const visual = window.visualViewport
      const offsetTop = visual?.offsetTop ?? 0
      const visible = Math.min(visual?.height ?? window.innerHeight, window.innerHeight - keyboard)
      // `useMobileInsets` measures the navbar instead of guessing from the
      // variables the bar rides up with; prefer its number when it is there.
      const measured = cssPixels(document.documentElement, '--el-safe-bottom')
      const closedClearance = Math.max(safeBottom, navClearance, measured)
      const bottom =
        Math.max(0, window.innerHeight - offsetTop - visible) +
        GAP +
        (keyboard > 0 ? 0 : closedClearance)

      setViewport((previous) =>
        previous.bottom === bottom && previous.visible === visible
          ? previous
          : { bottom, visible },
      )
    }

    const schedule = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(update)
    }

    schedule()
    const stopObserving = observeViewportSignals(schedule)

    return () => {
      stopObserving()
      window.cancelAnimationFrame(frame)
    }
  }, [active])

  return viewport
}
