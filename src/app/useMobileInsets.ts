import { useEffect } from 'react'
import { createInsetProbe, readInsets, resolveMobileInsets } from './mobileInsets'
import { observeViewportSignals } from './viewportSignals'

/**
 * Publishes the phone's bottom insets as CSS variables on the document root so
 * that the in-leaf content and the body-portaled 小EI share one measurement:
 * `--el-safe-bottom` (navbar or home indicator, 0 while the keyboard is up) and
 * `--el-keyboard-height`. `safe-area.css` only consumes them.
 */
export function useMobileInsets(): void {
  useEffect(() => {
    const style = document.documentElement.style
    const probe = createInsetProbe(document)
    // Writing the same value again would re-trigger our own MutationObserver.
    let writtenBottom = -1
    let writtenKeyboard = -1
    let frame = 0

    const apply = () => {
      const insets = resolveMobileInsets(readInsets(document, probe))
      if (insets.bottom !== writtenBottom) {
        style.setProperty('--el-safe-bottom', `${insets.bottom}px`)
        writtenBottom = insets.bottom
      }
      if (insets.keyboard !== writtenKeyboard) {
        style.setProperty('--el-keyboard-height', `${insets.keyboard}px`)
        writtenKeyboard = insets.keyboard
      }
    }

    const schedule = () => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(apply)
    }

    schedule()
    const stopObserving = observeViewportSignals(schedule)

    return () => {
      stopObserving()
      window.cancelAnimationFrame(frame)
      probe.remove()
      style.removeProperty('--el-safe-bottom')
      style.removeProperty('--el-keyboard-height')
    }
  }, [])
}
