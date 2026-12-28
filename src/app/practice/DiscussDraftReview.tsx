import * as React from 'react'
import { DiscussCheckIcon } from './DiscussCheckIcon'
import { DiscussReviewCard } from './DiscussReviewCard'
import type { DraftCheck } from './discussionTypes'

interface Props {
  check: DraftCheck
  draft: string
}

/**
 * The sidecar's answer sits between the log and the input. The draft has not
 * entered the conversation yet; only a clean check of the current text sends.
 */
export function DiscussDraftReview({ check, draft }: Props) {
  if (check.phase === 'idle') return null
  const stale = draft.trim() !== check.text
  return (
    <section className="el-chat__draft" aria-live="polite">
      <p className="el-chat__draft-label">发送前检查</p>
      {check.phase === 'checking' && (
        <p className="el-chat__draft-checking" role="status">
          正在检查这条回复…
        </p>
      )}
      {check.phase === 'error' && (
        <p className="el-chat__draft-error" role="alert">
          检查失败：{check.error}
        </p>
      )}
      {check.phase === 'ready' && check.review.verdict === 'needs_work' && (
        <DiscussReviewCard review={check.review} original={check.text} />
      )}
      {check.phase === 'ready' && check.review.verdict === 'ok' && !stale && (
        <p className="el-chat__draft-ok">
          <span className="el-chat__check" aria-hidden="true">
            <DiscussCheckIcon />
          </span>
          没有发现问题，可以发送。
        </p>
      )}
      {stale && check.phase !== 'checking' && (
        <p className="el-chat__draft-stale">内容已修改，发送前会重新检查。</p>
      )}
      {stale && check.phase === 'checking' && (
        <p className="el-chat__draft-stale">内容已修改，这次检查的结果不会发送。</p>
      )}
    </section>
  )
}
