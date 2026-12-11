import * as React from 'react'
import { askQuote } from '../../core/practice/askContext'
import type { AskFeedbackContext } from '../../core/practice/askContext'

interface Props {
  context: AskFeedbackContext
  onClear: () => void
}

/**
 * One line that says what the learner is asking about. It is a snapshot, not a
 * live view: the panel never silently switches to a newer check, and 移除 drops
 * it and turns the thread back into a plain chat.
 */
export function AiQuote({ context, onClear }: Props) {
  const text = askQuote(context)
  return (
    <div className="el-ai__quote">
      <p className="el-ai__quote-text" title={text}>
        {text}
      </p>
      <button
        type="button"
        className="el-ai__quote-clear"
        aria-label="移除这次检查的引用"
        onClick={onClear}
      >
        移除
      </button>
    </div>
  )
}
