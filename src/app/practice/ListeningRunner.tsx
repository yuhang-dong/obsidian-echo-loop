import * as React from 'react'
import { useState } from 'react'
import { timecode } from '../../core/format'
import { ListeningEnd } from './ListeningEnd'
import { ListeningSegmentCard } from './ListeningSegmentCard'
import { PracticeErrorCard } from './PracticeErrorCard'
import { PracticeLayout } from './PracticeLayout'
import { PracticeSetupCard } from './PracticeSetupCard'
import { useListeningSession } from './useListeningSession'
import { useSentencePlayer } from './useSentencePlayer'
import type { PracticeRunnerProps } from './types'

/**
 * 听力理解: the model cuts the whole lesson into random contiguous pieces and
 * writes one comprehension question per piece. Only audio is the prompt; the
 * transcript stays hidden.
 */
export function ListeningRunner({
  lesson,
  store,
  getConfig,
  getApiKey,
  hasApiKey,
  openSettings,
  practice,
  onBack,
}: PracticeRunnerProps) {
  const session = useListeningSession(lesson, getConfig, getApiKey, hasApiKey)
  const player = useSentencePlayer(lesson, 1)
  const [playing, setPlaying] = useState(false)

  const segment = session.segment
  const first = segment === null ? undefined : lesson.sentences[segment.from]
  const last = segment === null ? undefined : lesson.sentences[segment.to]
  const canPlay =
    lesson.audio !== undefined &&
    first !== undefined &&
    last !== undefined &&
    last.end > first.start
  const durationLabel =
    first === undefined || last === undefined ? '—' : timecode(last.end - first.start)

  const stop = (): void => {
    player.stop()
    setPlaying(false)
  }

  const status =
    session.phase === 'ready'
      ? `第 ${session.index + 1} / ${session.total} 段`
      : session.phase === 'done'
        ? '已听完'
        : undefined

  if (!hasApiKey) {
    return (
      <PracticeLayout practice={practice} onBack={onBack}>
        <PracticeSetupCard
          title="听力理解需要模型切段出题"
          text="模型会把全文随机切成几段，每段出一道理解题。先在设置里填一个 API key。"
          onOpenSettings={openSettings}
        />
      </PracticeLayout>
    )
  }

  return (
    <PracticeLayout practice={practice} status={status} onBack={onBack}>
      {session.phase === 'loading' && (
        <article className="el-session" aria-busy="true">
          <header className="el-session__head">
            <div>
              <p className="el-session__eyebrow">听力理解</p>
              <h2 className="el-session__title">正在把全文切成几段并出题…</h2>
            </div>
          </header>
          <div className="el-session__loading">
            <span className="el-session__dot" aria-hidden="true" />
            <span className="el-session__skeleton" />
            <span className="el-session__skeleton is-short" />
            <span className="el-session__skeleton is-mid" />
          </div>
        </article>
      )}

      {session.phase === 'error' && (
        <PracticeErrorCard
          eyebrow="听力理解"
          title="这次没切出来"
          message={session.error}
          hint="不会自动重试。"
          onRetry={() => {
            stop()
            session.retry()
          }}
        />
      )}

      {session.phase === 'ready' && segment !== null && (
        <ListeningSegmentCard
          segment={segment}
          index={session.index}
          total={session.total}
          isLast={session.index + 1 >= session.total}
          playing={playing}
          canPlay={canPlay}
          durationLabel={durationLabel}
          selected={session.selected}
          checked={session.checked}
          correct={session.results[session.index] === true}
          onSelect={session.select}
          onCheck={() => {
            stop()
            session.check()
          }}
          onNext={() => {
            stop()
            session.next()
          }}
          onPlay={() => {
            if (first === undefined || last === undefined) return
            player.playRange(first.start, last.end)
          }}
          onStop={stop}
        />
      )}

      {session.phase === 'done' && (
        <ListeningEnd
          total={session.total}
          correct={session.correctCount}
          onMore={() => {
            stop()
            session.more()
          }}
          onBack={onBack}
        />
      )}

      {lesson.audio !== undefined && (
        <audio
          ref={player.audioRef}
          src={store.resourceUrl(lesson.audio)}
          preload="metadata"
          onTimeUpdate={player.onTimeUpdate}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setPlaying(false)}
        />
      )}
    </PracticeLayout>
  )
}
