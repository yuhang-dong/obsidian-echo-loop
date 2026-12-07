import { useEffect, useRef } from 'react'
import type { RefObject } from 'react'
import type { WaveformView } from './waveformView'

/** Animate the playhead without re-rendering the whole sentence list. */
export function usePlayhead(
  lineRef: RefObject<HTMLDivElement>,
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
      line.classList.remove('is-visible')
      return
    }

    let frame = 0
    const tick = (): void => {
      const time = getterRef.current()
      const span = Math.max(0.0001, view.end - view.start)
      if (time < view.start || time > view.end) {
        line.classList.remove('is-visible')
      } else {
        line.classList.add('is-visible')
        line.setCssProps({ '--el-playhead-left': `${((time - view.start) / span) * 100}%` })
      }
      frame = window.requestAnimationFrame(tick)
    }
    tick()
    return () => {
      window.cancelAnimationFrame(frame)
      line.classList.remove('is-visible')
    }
  }, [lineRef, playing, view])
}
