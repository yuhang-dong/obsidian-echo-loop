import { useRef, useState } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent as ReactMouseEvent,
  MutableRefObject,
  PointerEvent as ReactPointerEvent,
} from 'react'
import { clampOffset, nudgeOffset } from './bubbleDrag'
import type { BubbleFrame, BubbleOffset } from './bubbleDrag'
import { readBubbleFrame, readBubbleViewport } from './bubbleDom'

/** A pointer that travels this far is a drag, not a tap on the launcher. */
const DRAG_THRESHOLD = 4

interface Options {
  offset: BubbleOffset
  onOffsetChange: (offset: BubbleOffset) => void
  onActivate: () => void
}

interface DragState {
  pointerId: number
  startX: number
  startY: number
  /** The launcher box with the current offset removed. */
  frame: BubbleFrame
  origin: BubbleOffset
  moved: boolean
}

export interface BubbleDragHandlers {
  onPointerDown: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onPointerMove: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onPointerUp: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onPointerCancel: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onLostPointerCapture: (event: ReactPointerEvent<HTMLButtonElement>) => void
  onClick: (event: ReactMouseEvent<HTMLButtonElement>) => void
  onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => void
}

/**
 * Pointer and keyboard movement for the 小EI launcher. Position is state, not
 * storage: a reload returns the launcher to its corner (the product decided
 * not to persist it), while moving it must never fire the open action.
 */
export function useBubbleDrag(
  buttonRef: MutableRefObject<HTMLButtonElement | null>,
  { offset, onOffsetChange, onActivate }: Options,
): { dragging: boolean; handlers: BubbleDragHandlers } {
  const drag = useRef<DragState | null>(null)
  /** Set after a drag so the click the browser still emits does not open. */
  const suppressClick = useRef(false)
  const [dragging, setDragging] = useState(false)

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    const element = buttonRef.current
    if (element === null) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    drag.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      frame: readBubbleFrame(element, offset),
      origin: offset,
      moved: false,
    }
    suppressClick.current = false
    element.setPointerCapture(event.pointerId)
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    const state = drag.current
    if (state === null || state.pointerId !== event.pointerId) return
    const self = buttonRef.current
    if (self === null) return

    const dx = event.clientX - state.startX
    const dy = event.clientY - state.startY
    if (!state.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return

    state.moved = true
    setDragging(true)
    // Stop the page from scrolling under the finger while the launcher moves.
    event.preventDefault()
    const next = clampOffset(
      { x: state.origin.x + dx, y: state.origin.y + dy },
      state.frame,
      readBubbleViewport(self),
    )
    onOffsetChange(next)
  }

  const endDrag = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    const element = buttonRef.current
    const state = drag.current
    if (state === null || state.pointerId !== event.pointerId) return
    drag.current = null
    setDragging(false)
    if (state.moved) suppressClick.current = true
    if (element !== null && element.hasPointerCapture(event.pointerId)) {
      element.releasePointerCapture(event.pointerId)
    }
  }

  const onClick = (event: ReactMouseEvent<HTMLButtonElement>): void => {
    if (suppressClick.current) {
      suppressClick.current = false
      event.preventDefault()
      return
    }
    onActivate()
  }

  const onKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    // Shift + arrows is the single-pointer-free alternative WCAG 2.5.7 asks
    // for; plain arrows stay with the page scroll.
    if (!event.shiftKey) return
    const element = buttonRef.current
    if (element === null) return
    const next = nudgeOffset(
      offset,
      readBubbleFrame(element, offset),
      readBubbleViewport(element),
      event.key,
    )
    if (next.x === offset.x && next.y === offset.y) return
    event.preventDefault()
    onOffsetChange(next)
  }

  return {
    dragging,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endDrag,
      onPointerCancel: endDrag,
      onLostPointerCapture: endDrag,
      onClick,
      onKeyDown,
    },
  }
}
