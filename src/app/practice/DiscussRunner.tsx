import * as React from 'react'
import { useEffect, useRef } from 'react'
import { DiscussBubble } from './DiscussBubble'
import { DiscussComposer } from './DiscussComposer'
import { DiscussDraftReview } from './DiscussDraftReview'
import { PracticeErrorCard } from './PracticeErrorCard'
import { PracticeLayout } from './PracticeLayout'
import { PracticeSetupCard } from './PracticeSetupCard'
import { useDiscussion } from './useDiscussion'
import type { PracticeRunnerProps } from './types'

/**
 * 文章讨论: 小EI opens and drives a WhatsApp-like English conversation about
 * the article. Each draft is checked before it enters the chat; a clean reply
 * is sent and the chat model answers, while warnings keep it editable.
 */
export function DiscussRunner({
  lesson,
  getConfig,
  getApiKey,
  hasApiKey,
  openSettings,
  practice,
  onBack,
}: PracticeRunnerProps) {
  const discussion = useDiscussion(lesson, getConfig, getApiKey, hasApiKey)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const logRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const log = logRef.current
    if (log !== null) log.scrollTop = log.scrollHeight
  }, [discussion.turns.length, discussion.busy])

  if (!hasApiKey) {
    return (
      <PracticeLayout practice={practice} onBack={onBack}>
        <PracticeSetupCard
          title="文章讨论需要模型"
          text="小EI 会先用英语开场，再和你聊这篇文章；每条回复发出前都会单独检查。先在设置里填一个 API key。"
          onOpenSettings={openSettings}
        />
      </PracticeLayout>
    )
  }

  if (discussion.starting && discussion.turns.length === 0) {
    return (
      <PracticeLayout practice={practice} status={lesson.title} onBack={onBack}>
        <article className="el-session" aria-busy="true">
          <header className="el-session__head">
            <div>
              <p className="el-session__eyebrow">文章讨论</p>
              <h2 className="el-session__title">小EI 正在想怎么开场…</h2>
            </div>
          </header>
          <div className="el-session__loading">
            <span className="el-session__dot" aria-hidden="true" />
            <span className="el-session__skeleton" />
            <span className="el-session__skeleton is-mid" />
          </div>
        </article>
      </PracticeLayout>
    )
  }

  if (discussion.error !== '' && discussion.turns.length === 0) {
    return (
      <PracticeLayout practice={practice} status={lesson.title} onBack={onBack}>
        <PracticeErrorCard
          eyebrow="文章讨论"
          title="这次没聊起来"
          message={discussion.error}
          hint="不会自动重试。"
          onRetry={discussion.retry}
        />
      </PracticeLayout>
    )
  }

  return (
    <PracticeLayout practice={practice} status={lesson.title} onBack={onBack}>
      <section className="el-chat" aria-label={`和小EI讨论《${lesson.title}》`}>
        <div className="el-chat__log" ref={logRef}>
          <ol className="el-chat__list">
            {discussion.turns.map((turn) => (
              <DiscussBubble key={turn.id} turn={turn} />
            ))}
            {discussion.busy && (
              <li className="el-chat__row el-chat__row--assistant" aria-label="小EI正在回复">
                <span className="el-chat__avatar" aria-hidden="true">EI</span>
                <div className="el-chat__typing" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
              </li>
            )}
          </ol>
          <p className="el-sr-only" role="status" aria-live="polite">
            {discussion.busy ? '小EI正在回复' : ''}
          </p>
        </div>

        {discussion.error !== '' && (
          <p className="el-chat__error" role="alert">
            <span>{discussion.error}</span>
            <button type="button" className="el-chat__retry" onClick={discussion.retry}>
              重试
            </button>
          </p>
        )}

        <DiscussDraftReview check={discussion.check} draft={discussion.draft} />
        <DiscussComposer
          value={discussion.draft}
          checking={discussion.check.phase === 'checking'}
          busy={discussion.busy}
          inputRef={inputRef}
          onChange={discussion.setDraft}
          onSubmit={discussion.submitDraft}
        />
      </section>
    </PracticeLayout>
  )
}
