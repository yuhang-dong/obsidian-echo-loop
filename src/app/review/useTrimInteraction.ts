import { useRef, useState } from 'react'
import type {
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
  MutableRefObject,
  RefObject,
} from 'react'
import { COARSE_STEP, FINE_STEP, MIN_GAP } from './waveformView'
import type { TrimHandleKind, WaveformView } from './waveformView'

interface Options {
  plotRef: RefObject<HTMLDivElement>
  startHandleRef: RefObject<HTMLDivElement>
  endHandleRef: RefObject<HTMLDivElement>
  viewRef: MutableRefObject<WaveformView>
  view: WaveformView
  start: number
  end: number
  total: number
  timeFromClientX: (clientX: number) => number
  updateHandle: (handle: TrimHandleKind, time: number) => void
}

export interface TrimInteraction {
  dragging: TrimHandleKind | null
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerMove: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerUp: (event: ReactPointerEvent<HTMLDivElement>) => void
  onPointerCancel: (event: ReactPointerEvent<HTMLDivElement>) => void
  onLostPointerCapture: () => void
  keyDown: (handle: TrimHandleKind) => (event: ReactKeyboardEvent<HTMLDivElement>) => void
}

/** Pointer, tap, and keyboard behavior for the two waveform sliders. */
export function useTrimInteraction({
  plotRef,
  startHandleRef,
  endHandleRef,
  viewRef,
  view,
  start,
  end,
  total,
  timeFromClientX,
  updateHandle,
}: Options): TrimInteraction {
  const dragRef = useRef<TrimHandleKind | null>(null)
  const [dragging, setDragging] = useState<TrimHandleKind | null>(null)

  const onPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.pointerType === 'mouse' && event.button !== 0) return
    const plot = plotRef.current
    if (plot === null) return
    const time = timeFromClientX(event.clientX)
    const handle: TrimHandleKind =
      Math.abs(time - start) <= Math.abs(time - end) ? 'start' : 'end'
    viewRef.current = view
    dragRef.current = handle
    setDragging(handle)
    updateHandle(handle, time)
    const target = handle === 'start' ? startHandleRef.current : endHandleRef.current
    target?.focus()
    plot.setPointerCapture(event.pointerId)
    event.preventDefault()
  }

  const onPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    const handle = dragRef.current
    if (handle === null) return
    updateHandle(handle, timeFromClientX(event.clientX))
  }

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (dragRef.current === null) return
    dragRef.current = null
    setDragging(null)
    const plot = plotRef.current
    if (plot !== null && plot.hasPointerCapture(event.pointerId)) {
      plot.releasePointerCapture(event.pointerId)
    }
  }

  const lostCapture = (): void => {
    dragRef.current = null
    setDragging(null)
  }

  const keyDown =
    (handle: TrimHandleKind) =>
    (event: ReactKeyboardEvent<HTMLDivElement>): void => {
      let delta: number | null = null
      if (event.key === 'ArrowLeft') delta = event.shiftKey ? -FINE_STEP : -COARSE_STEP
      else if (event.key === 'ArrowRight') delta = event.shiftKey ? FINE_STEP : COARSE_STEP
      else if (event.key === 'PageDown') delta = -0.5
      else if (event.key === 'PageUp') delta = 0.5
      else if (event.key === 'Home') {
        event.preventDefault()
        updateHandle(handle, handle === 'start' ? 0 : start + MIN_GAP)
        return
      } else if (event.key === 'End') {
        event.preventDefault()
        updateHandle(handle, handle === 'start' ? end - MIN_GAP : total)
        return
      }

      if (delta === null) return
      event.preventDefault()
      const current = handle === 'start' ? start : end
      updateHandle(handle, current + delta)
    }

  return {
    dragging,
    onPointerDown,
    onPointerMove,
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
    onLostPointerCapture: lostCapture,
    keyDown,
  }
}
