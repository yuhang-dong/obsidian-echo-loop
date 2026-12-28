import * as React from 'react'

interface Props {
  eyebrow: string
  title: string
  message: string
  hint?: string
  retryLabel?: string
  onRetry: () => void
}

/** A failed model step: the request is not retried until the learner asks. */
export function PracticeErrorCard({
  eyebrow,
  title,
  message,
  hint,
  retryLabel = '重试',
  onRetry,
}: Props) {
  return (
    <article className="el-session" role="alert">
      <header className="el-session__head">
        <div>
          <p className="el-session__eyebrow">{eyebrow}</p>
          <h2 className="el-session__title">{title}</h2>
        </div>
      </header>
      <p className="el-error">{message}</p>
      {hint !== undefined && <p className="el-hint">{hint}</p>}
      <div className="el-session__actions">
        <button type="button" className="el-btn el-btn--primary" onClick={onRetry}>
          {retryLabel}
        </button>
      </div>
    </article>
  )
}
