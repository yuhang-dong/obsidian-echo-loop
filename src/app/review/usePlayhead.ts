import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { WaveformView } from './waveformView'

/** Animate the playhead without re-rendering the whole sentence list. */
export function usePlayhead(
  lineRef: RefObject<HTMLDivElement | null>,
  playing: boolean,
  view: WaveformView,
  getPlayhead: () => number,
): void {
  const getterRef = useRef(getPlayhead)

  useEffect(() => {
    getterRef.current = getPlayhead
  })

  useEffect(() => {
    const line = lineRef.current
    if (line === null) return
    if (!playing) {
      line.style.display = 'none'
      return
    }

    let frame = 0
    const tick = (): void => {
      const time = getterRef.current()
      const span = Math.max(0.0001, view.end - view.start)
      if (time < view.start || time > view.end) {
        line.style.display = 'none'
      } else {
        line.style.display = 'block'
        line.style.left = `${((time - view.start) / span) * 100}%`
      }
      frame = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      cancelAnimationFrame(frame)
      line.style.display = 'none'
    }
  }, [lineRef, playing, view])
}
