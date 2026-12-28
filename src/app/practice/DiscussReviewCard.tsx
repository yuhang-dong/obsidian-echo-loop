import * as React from 'react'
import type { DiscussIssueType, DiscussReview } from '../../core/practice/discussion'

interface Props {
  review: DiscussReview
  /** The user's original message, so an unchanged suggestion is not repeated. */
  original: string
}

const LABEL: Record<DiscussIssueType, string> = {
  grammar: '语法',
  word: '用词',
  meaning: '意思',
  natural: '不自然',
}

/** The sidecar's feedback, shown under one user message only when needed. */
export function DiscussReviewCard({ review, original }: Props) {
  const corrected = review.corrected.trim()
  const changed = corrected !== '' && corrected !== original.trim()

  return (
    <div className="el-chat__review" role="status">
      <p className="el-chat__review-title">建议修改</p>
      {changed && <p className="el-chat__corrected">{corrected}</p>}
      {review.issues.length > 0 && (
        <ul className="el-chat__issues">
          {review.issues.map((issue, index) => (
            <li key={`${issue.type}-${index}`} className="el-chat__issue">
              <span className="el-chat__issue-type">{LABEL[issue.type]}</span>
              <span className="el-chat__issue-text">
                {issue.quote !== '' && `「${issue.quote}」`}
                {issue.problem}
                {issue.fix !== '' && ` → ${issue.fix}`}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
