import { cssPixels } from '../mobileInsets'
import type { BubbleFrame, BubbleOffset, BubbleViewport } from './bubbleDrag'

/**
 * Visible area, minus the bottom clearance the app already reserves. Reads the
 * launcher's own window so a popout leaf measures itself, not the main window.
 */
export function readBubbleViewport(element: HTMLElement): BubbleViewport {
  const doc = element.ownerDocument
  const view = doc.defaultView
  const visual = view?.visualViewport
  return {
    width: visual?.width ?? view?.innerWidth ?? 0,
    height: visual?.height ?? view?.innerHeight ?? 0,
    bottomInset: cssPixels(doc.documentElement, '--el-safe-bottom'),
  }
}

/** The CSS-anchored box: what the launcher looks like at offset zero. */
export function readBubbleFrame(element: HTMLElement, offset: BubbleOffset): BubbleFrame {
  const rect = element.getBoundingClientRect()
  return {
    left: rect.left - offset.x,
    top: rect.top - offset.y,
    width: rect.width,
    height: rect.height,
  }
}
