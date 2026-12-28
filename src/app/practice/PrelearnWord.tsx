import * as React from 'react'
import { useEffect, useRef } from 'react'
import type { SentenceToken } from '../../core/practice/prelearn'

interface Props {
  token: SentenceToken
  sentenceIndex: number
  selected: boolean
  onSelect: (sentenceIndex: number, wordIndex: number, word: string, extend: boolean) => void
  onLongPress: (sentenceIndex: number, wordIndex: number) => void
}

const LONG_PRESS_MS = 450

/**
 * One clickable word. A normal click looks up the word; holding it (or
 * Shift+click / Shift+Enter) starts a phrase range that follows the next
 * clicks on adjacent words, matching touch selection without a native menu.
 */
export function PrelearnWord({ token, sentenceIndex, selected, onSelect, onLongPress }: Props) {
  const timer = useRef<number | null>(null)
  const fired = useRef(false)
  const wordIndex = token.wordIndex
  if (wordIndex === null) return null

  const clearTimer = (): void => {
    if (timer.current === null) return
    window.clearTimeout(timer.current)
    timer.current = null
  }

  useEffect(() => clearTimer, [])

  return (
    <button
      type="button"
      className={`el-prelearn__word${selected ? ' is-selected' : ''}`}
      aria-pressed={selected}
      onPointerDown={(event) => {
        if (event.pointerType === 'mouse' && event.button !== 0) return
        fired.current = false
        clearTimer()
        timer.current = window.setTimeout(() => {
          fired.current = true
          onLongPress(sentenceIndex, wordIndex)
        }, LONG_PRESS_MS)
      }}
      onPointerUp={clearTimer}
      onPointerCancel={clearTimer}
      onPointerLeave={clearTimer}
      onClick={(event) => {
        if (fired.current) {
          fired.current = false
          return
        }
        onSelect(sentenceIndex, wordIndex, token.text, event.shiftKey)
      }}
      onKeyDown={(event) => {
        if ((event.key !== 'Enter' && event.key !== ' ') || !event.shiftKey) return
        event.preventDefault()
        onSelect(sentenceIndex, wordIndex, token.text, true)
      }}
      onContextMenu={(event) => event.preventDefault()}
    >
      {token.text}
    </button>
  )
}
