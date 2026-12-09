/**
 * 小EI launcher placement. The button keeps its CSS corner (including the
 * safe-area and practice-row offsets) and only moves by an offset from it, so
 * a breakpoint change keeps it anchored instead of having to re-implement the
 * media queries in JavaScript. The offset lives in memory: a reload puts the
 * launcher back in its default corner by design.
 */

export interface BubbleOffset {
  x: number
  y: number
}

/** The un-offset launcher box, as CSS laid it out. */
export interface BubbleFrame {
  left: number
  top: number
  width: number
  height: number
}

export interface BubbleViewport {
  width: number
  height: number
  /** Clearance already claimed at the bottom (home indicator, keyboard). */
  bottomInset: number
}

/** Keep a finger-sized gap from every edge. */
export const BUBBLE_MARGIN = 8
/** One keyboard nudge, so dragging has a non-drag alternative (WCAG 2.5.7). */
export const BUBBLE_STEP = 16

const NUDGES: Partial<Record<string, BubbleOffset>> = {
  ArrowLeft: { x: -BUBBLE_STEP, y: 0 },
  ArrowRight: { x: BUBBLE_STEP, y: 0 },
  ArrowUp: { x: 0, y: -BUBBLE_STEP },
  ArrowDown: { x: 0, y: BUBBLE_STEP },
}

function clamp(value: number, min: number, max: number): number {
  // A viewport smaller than the launcher would invert the range; keep it on
  // the leading edge instead of producing NaN or a jump.
  if (max < min) return min
  return Math.min(Math.max(value, min), max)
}

/** Clamps to the visible area, so the launcher can never be dragged off screen. */
export function clampOffset(
  offset: BubbleOffset,
  frame: BubbleFrame,
  viewport: BubbleViewport,
): BubbleOffset {
  return {
    x: clamp(offset.x, BUBBLE_MARGIN - frame.left, viewport.width - BUBBLE_MARGIN - frame.width - frame.left),
    y: clamp(
      offset.y,
      BUBBLE_MARGIN - frame.top,
      viewport.height - viewport.bottomInset - BUBBLE_MARGIN - frame.height - frame.top,
    ),
  }
}

/** Arrow keys move the launcher the same way a drag would, one step at a time. */
export function nudgeOffset(
  offset: BubbleOffset,
  frame: BubbleFrame,
  viewport: BubbleViewport,
  key: string,
): BubbleOffset {
  const nudge = NUDGES[key]
  if (nudge === undefined) return offset
  return clampOffset({ x: offset.x + nudge.x, y: offset.y + nudge.y }, frame, viewport)
}
