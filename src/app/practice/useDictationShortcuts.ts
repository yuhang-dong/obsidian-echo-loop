import { useEffect, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { registerPracticeShortcuts } from './shortcuts'

export interface DictationActions {
  replay: () => void
  previous: () => void
  next: () => void
}

/**
 * Desktop keys and Obsidian commands both route to the same actions. The
 * latest handlers live in a ref so a long-lived command registration and the
 * stage's keydown handler never call a stale sentence index.
 */
export function useDictationShortcuts(actions: DictationActions): {
  onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void
} {
  const latest = useRef(actions)

  useEffect(() => {
    latest.current = actions
  })

  useEffect(() => {
    return registerPracticeShortcuts({
      replay: () => latest.current.replay(),
      previous: () => latest.current.previous(),
      next: () => latest.current.next(),
    })
  }, [])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const target = event.target
    if (!(target instanceof HTMLElement)) return
    if (target.tagName === 'TEXTAREA' || target.tagName === 'INPUT' || target.isContentEditable) {
      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      latest.current.previous()
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      latest.current.next()
    } else if (event.key === 'r' || event.key === 'R') {
      event.preventDefault()
      latest.current.replay()
    }
  }

  return { onKeyDown }
}
