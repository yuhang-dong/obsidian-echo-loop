import * as React from 'react'
import type { Sentence } from '../../types'
import type { TranslateFeedback } from '../../core/practice/translate'
import { isStale } from './translateState'
import type { TranslateDraft } from './translateState'

interface Props {
  sentence: Sentence
  draft: TranslateDraft
  feedback: TranslateFeedback
  adding: boolean
  addError: string
  onAdd: () => void
  /** Hand this check to 小EI; the answer is typed there. */
  onAsk: () => void
}

/**
 * After a check: what is wrong with *their* sentence, the smallest fix, and
 * one reference wording. Nothing here is a graded score, because the model is
 * judging grammar and coverage rather than a word-by-word match.
 */
export function TranslateResult({
  sentence,
  draft,
  feedback,
  adding,
  addError,
  onAdd,
  onAsk,
}: Props) {
  const stale = isStale(draft)
  const corrected = feedback.corrected
  const showCorrected = corrected !== '' && corrected !== draft.checkedInput.trim()

  return (
    <div className="el-result el-translate" role="status" aria-live="polite">
      <p
        className={`el-translate__verdict el-translate__verdict--${
          feedback.verdict === 'pass' ? 'pass' : 'work'
        }`}
      >
        {feedback.verdict === 'pass' ? '意思完整，没有语法硬伤' : '还需要改一改'}
        <span className="el-translate__checks"> · 第 {draft.checks} 次检查</span>
        {stale ? <span className="el-translate__stale"> · 改过了，再检查一次</span> : null}
      </p>

      {feedback.summary !== '' && <p className="el-translate__summary">{feedback.summary}</p>}

      {feedback.issues.length > 0 && (
        <ul className="el-translate__issues">
          {feedback.issues.map((issue, position) => (
            <li key={`${issue.type}-${issue.quote}-${position}`} className="el-translate__issue">
              <span className={`el-translate__tag el-translate__tag--${issue.type}`}>
                {issue.type === 'grammar' ? '语法' : '意思'}
              </span>
              <span className="el-translate__issue-text">
                {issue.quote !== '' && <q className="el-translate__quote">{issue.quote}</q>}
                {issue.problem}
                {issue.fix !== '' && (
                  <span className="el-translate__fix"> → {issue.fix}</span>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {showCorrected && (
        <p className="el-translate__corrected">
          <span className="el-translate__label">最小修改后</span>
          {corrected}
        </p>
      )}

      <p className="el-translate__key">
        <span className="el-translate__label">参考写法</span>
        {sentence.en}
      </p>

      <div className="el-translate__actions">
        {feedback.verdict === 'needs_work' && (
          <button
            type="button"
            className="el-btn el-btn--ghost"
            disabled={adding || draft.added > 0}
            onClick={onAdd}
          >
            {draft.added > 0
              ? draft.added > 1
                ? `已加入 ${draft.added} 张错题卡`
                : '已加入错题本'
              : adding
                ? '加入中…'
                : '加入错题本'}
          </button>
        )}
        {draft.added > 0 && <span className="el-hint">在课程库顶栏的「错题本」里</span>}
        {addError !== '' && (
          <span className="el-error" role="alert">
            {addError}
          </span>
        )}
        <button type="button" className="el-btn el-translate__ask" onClick={onAsk}>
          追问
        </button>
      </div>
    </div>
  )
}
