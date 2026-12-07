import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

/**
 * True once the element comes within `margin` of the viewport, then stays true.
 * Long review lists keep every waveform strip in the DOM; this lets them paint
 * only as they approach the screen instead of all at once.
 */
export function useNearViewport<T extends HTMLElement>(
  ref: RefObject<T | null>,
  margin = '600px 0px',
): boolean {
  const [near, setNear] = useState(false)

  useEffect(() => {
    const element = ref.current
    if (element === null) return
    if (typeof IntersectionObserver === 'undefined') {
      setNear(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setNear(true)
          observer.disconnect()
        }
      },
      { rootMargin: margin },
    )
    observer.observe(element)
    return () => observer.disconnect()
  }, [ref, margin])

  return near
}
