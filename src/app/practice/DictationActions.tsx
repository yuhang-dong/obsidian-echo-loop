import * as React from 'react'
import { useRef } from 'react'
import type { RefObject } from 'react'

interface Props {
  inputRef: RefObject<HTMLTextAreaElement>
  hasAudio: boolean
  canPrev: boolean
  canCheck: boolean
  isLast: boolean
  checks: number
  onPlay: () => void
  onPrev: () => void
  onCheck: () => void
  onNext: () => void
}

/**
 * The sentence card's action row: replay, previous, check and next, docked
 * above the keyboard on a phone so they stay reachable while typing.
 *
 * A tap would normally move focus to the button, which closes the keyboard and
 * drops the caret mid-answer
 * (https://www.npmjs.com/package/react-ios-keyboard-pin#bug-2--the-buttons-in-your-pinned-bar-dont-work).
 * So refuse the focus change on pointerdown, restore focus for the cases WebKit
 * still moves it, and never raise the keyboard on a page the learner opened by
 * tapping a control while the answer was not being edited.
 */
export function DictationActions({
  inputRef,
  hasAudio,
  canPrev,
  canCheck,
  isLast,
  checks,
  onPlay,
  onPrev,
  onCheck,
  onNext,
}: Props) {
  const hadFocus = useRef(false)

  const guard = {
    onPointerDown: (event: React.PointerEvent<HTMLButtonElement>): void => {
      hadFocus.current = document.activeElement === inputRef.current
      event.preventDefault()
    },
  }

  const activate = (action: () => void): void => {
    action()
    // Keyboard users reach these without a pointerdown; never reuse a stale tap.
    const restore = hadFocus.current
    hadFocus.current = false
    if (restore) inputRef.current?.focus({ preventScroll: true })
  }

  return (
    <div className="el-sentence-card__actions">
      {hasAudio && (
        <button
          type="button"
          className="el-btn el-btn--ghost el-sentence-card__replay"
          aria-label="重播本句"
          title="重播本句"
          {...guard}
          onClick={() => activate(onPlay)}
        >
          <span aria-hidden="true">↻</span>
        </button>
      )}
      <button
        type="button"
        className="el-btn el-btn--ghost el-sentence-card__prev"
        disabled={!canPrev}
        {...guard}
        onClick={() => activate(onPrev)}
      >
        ← 上一句
      </button>
      <div className="el-sentence-card__primary">
        <button
          type="button"
          className={checks > 0 ? 'el-btn' : 'el-btn el-btn--primary'}
          disabled={!canCheck}
          {...guard}
          onClick={() => activate(onCheck)}
        >
          {checks > 0 ? '再检查' : '检查'}
        </button>
        <button
          type="button"
          className={checks > 0 ? 'el-btn el-btn--primary' : 'el-btn'}
          {...guard}
          onClick={() => activate(onNext)}
        >
          {isLast ? '完成' : '下一句 →'}
        </button>
      </div>
    </div>
  )
}
