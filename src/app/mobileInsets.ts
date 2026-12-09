/**
 * Bottom insets for the phone layout, measured once and shared by the page
 * content and the body-portaled 小EI.
 *
 * Obsidian's own `--navbar-height` / `--navbar-bottom-offset` describe the
 * bottom navbar, but the bar rides up with the keyboard, so reading them while
 * typing reports the keyboard height as clearance — the practice action row
 * was pushed a few hundred pixels up and covered the sentence card
 * (https://forum.obsidian.md/t/ios-mobile-take-advantage-of-empty-space-at-bottom/121784).
 * Measuring the bar against the workspace is the only stable answer.
 */

export interface MobileInsets {
  /** Keyboard height while it is open, 0 while it is closed. */
  keyboard: number
  /** Clearance to leave below the view's own content. */
  bottom: number
}

export interface InsetInput {
  /** `--keyboard-height`, as published by Obsidian's native layer. */
  keyboard: number
  /** Home-indicator inset, measured from `env(safe-area-inset-bottom)`. */
  safeArea: number
  /** How far the bottom navbar reaches over the workspace; 0 when absent. */
  navbar: number
}

/**
 * While typing, the keyboard already covers the bottom of the view and
 * Obsidian's leaf ends above it, so the keyboard height is not clearance —
 * only what the navbar still reaches above the keyboard is.
 */
export function resolveMobileInsets({ keyboard, safeArea, navbar }: InsetInput): MobileInsets {
  const open = Math.max(0, Math.round(keyboard))
  const bottom =
    open > 0
      ? Math.max(0, Math.round(navbar - open))
      : Math.max(0, Math.round(Math.max(safeArea, navbar)))
  return { keyboard: open, bottom }
}

/** Reads a length-valued custom property in px; `calc()` strings read as 0. */
export function cssPixels(element: Element, property: string): number {
  const view = element.ownerDocument.defaultView
  if (view === null) return 0
  const value = view.getComputedStyle(element).getPropertyValue(property).trim()
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : 0
}

/**
 * A zero-width element that takes `env(safe-area-inset-bottom)` as its height,
 * so the home indicator is measured by layout instead of guessed.
 */
export function createInsetProbe(doc: Document): HTMLElement {
  const probe = doc.createElement('div')
  probe.className = 'el-inset-probe'
  probe.setAttribute('aria-hidden', 'true')
  doc.body.appendChild(probe)
  return probe
}

function navbarOverlap(doc: Document, keyboard: number): number {
  const bar = doc.querySelector<HTMLElement>('.mobile-navbar')
  if (bar === null) return 0
  const view = doc.defaultView
  if (view === null) return 0
  const style = view.getComputedStyle(bar)
  if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') return 0

  const rect = bar.getBoundingClientRect()
  if (rect.height === 0) return 0
  // A bar parked behind the keyboard covers nothing worth reserving.
  if (keyboard > 0 && rect.top >= view.innerHeight - keyboard) return 0

  // The bar slides away when it auto-hides on scroll; measure where it rests.
  const shift = style.transform === 'none' ? 0 : new DOMMatrixReadOnly(style.transform).m42
  const restingTop = rect.top - shift
  const workspace = doc.querySelector<HTMLElement>('.workspace-split.mod-root')
  const workspaceBottom = workspace === null ? view.innerHeight : workspace.getBoundingClientRect().bottom
  return Math.max(0, Math.round(workspaceBottom - restingTop))
}

export function readInsets(doc: Document, probe: HTMLElement): InsetInput {
  // Obsidian writes it on :root today; read both roots like the panel does.
  const keyboard = Math.max(
    cssPixels(doc.documentElement, '--keyboard-height'),
    cssPixels(doc.body, '--keyboard-height'),
  )
  return {
    keyboard,
    safeArea: probe.offsetHeight,
    navbar: navbarOverlap(doc, keyboard),
  }
}
