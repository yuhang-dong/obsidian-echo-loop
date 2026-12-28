import * as React from 'react'

interface Props {
  total: number
  correct: number
  onMore: () => void
  onBack: () => void
}

/** Completed pass: the score and the only two sane next actions. */
export function ListeningEnd({ total, correct, onMore, onBack }: Props) {
  const wrong = total - correct
  return (
    <article className="el-session">
      <header className="el-session__head">
        <div>
          <p className="el-session__eyebrow">听力理解</p>
          <h2 className="el-session__title">整课听完了</h2>
        </div>
        <span className="el-chip">答对 {correct} / {total}</span>
      </header>

      <div className="el-session__summary">
        <p className="el-session__summary-value">
          {wrong === 0 ? '每一段都听懂了。' : `还有 ${wrong} 段没听明白。`}
        </p>
      </div>

      <div className="el-session__actions">
        <button type="button" className="el-btn el-btn--primary" onClick={onMore}>
          换一组切法（调用模型）
        </button>
        <button type="button" className="el-btn" onClick={onBack}>
          完成
        </button>
      </div>
    </article>
  )
}
