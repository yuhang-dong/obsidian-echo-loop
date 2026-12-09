import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Lesson, PracticeKind, PracticeRun } from '../../types'
import type { Store } from '../../platform/store'
import { timecode } from '../../core/format'
import { DetailTabs, detailPanelId, detailTabId } from './DetailTabs'
import type { DetailTab } from './DetailTabs'
import { LessonSentence } from './LessonSentence'
import { sourceLabel } from './sourceLabel'
import { PracticeList } from './PracticeList'
import { usePracticeProgress } from './usePracticeProgress'

interface Props {
  store: Store
  lesson: Lesson
  saved?: 'created' | 'updated'
  onBack: () => void
  onEdit: () => void
  onStart: (kind: PracticeKind, resume: PracticeRun | null) => void
}

type Playing = number | 'all' | null

/**
 * Two tabs, because reading the lesson and practising it are different jobs:
 * 练习 holds the familiarization guide and the practice list, 内容 holds the
 * playable sentence list. The tab bar is the page's navigation, so the
 * practice entry never sits below a 76-sentence list again.
 */
export function LessonDetail({ store, lesson, saved, onBack, onEdit, onStart }: Props) {
  const audioPath = lesson.audio
  const hasAudio = audioPath !== undefined && lesson.duration > 0
  const audioUrl = hasAudio && audioPath !== undefined ? store.resourceUrl(audioPath) : ''
  const [tab, setTab] = useState<DetailTab>('practice')
  const [playing, setPlaying] = useState<Playing>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const { summaries, state, failed } = usePracticeProgress(store, lesson)

  useEffect(() => {
    return () => {
      audioRef.current?.pause()
    }
  }, [])

  const playSentence = (index: number): void => {
    if (!hasAudio) return
    const audio = audioRef.current
    const sentence = lesson.sentences[index]
    if (audio === null || sentence === undefined || sentence.end <= sentence.start) return
    if (playing === index) {
      audio.pause()
      setPlaying(null)
      return
    }
    audio.currentTime = sentence.start
    setPlaying(index)
    void audio.play().catch(() => setPlaying(null))
  }

  const playAll = (): void => {
    if (!hasAudio) return
    const audio = audioRef.current
    if (audio === null) return
    if (playing === 'all') {
      audio.pause()
      setPlaying(null)
      return
    }
    audio.currentTime = 0
    setPlaying('all')
    void audio.play().catch(() => setPlaying(null))
  }

  const onTimeUpdate = (): void => {
    if (typeof playing !== 'number') return
    const audio = audioRef.current
    const sentence = lesson.sentences[playing]
    if (audio !== null && sentence !== undefined && audio.currentTime >= sentence.end) {
      audio.pause()
      setPlaying(null)
    }
  }

  return (
    <div className="el-page el-lesson-detail">
      <header className="el-topbar">
        <div>
          <h1 className="el-title">{lesson.title}</h1>
          <p className="el-subtitle">
            {lesson.sentences.length} 句
            {lesson.duration > 0 ? ` · ${timecode(lesson.duration)}` : ''} ·{' '}
            {sourceLabel(lesson.source)}
          </p>
        </div>
        <div className="el-actions">
          <button className="el-btn el-btn--ghost" onClick={onBack}>
            ← 课程库
          </button>
          <button className="el-btn el-btn--ghost" onClick={onEdit}>
            编辑
          </button>
          {hasAudio && (
            <button className="el-btn" aria-pressed={playing === 'all'} onClick={playAll}>
              {playing === 'all' ? '暂停整课' : '▶ 播放整课'}
            </button>
          )}
        </div>
      </header>

      {saved !== undefined && (
        <p className="el-saved" role="status">
          {saved === 'updated' ? '课程已更新。' : '课程已保存。'}先熟悉内容，再选择练习。
        </p>
      )}

      <DetailTabs active={tab} sentences={lesson.sentences.length} onChange={setTab} />

      <section
        className="el-detail-panel"
        role="tabpanel"
        id={detailPanelId('practice')}
        aria-labelledby={detailTabId('practice')}
        hidden={tab !== 'practice'}
      >
        <section className="el-card el-study__guide">
          <p className="el-study__guide-title">先熟悉，再练习</p>
          <ol className="el-study__steps">
            <li>到「内容」里逐句听、看中文，先建立上下文。</li>
            <li>准备好后在「练习方式」里开始：听写只给音频或中文，中译英只给中文。</li>
            <li>提交后看反馈——听写给正确率和差异，中译英给语法和漏译的批注。</li>
          </ol>
          {!hasAudio && <p className="el-hint">本课没有音频，听写时会用中文提示。</p>}
        </section>

        <PracticeList
          lesson={lesson}
          summaries={summaries}
          state={state}
          failed={failed}
          onStart={onStart}
        />
      </section>

      <section
        className="el-detail-panel"
        role="tabpanel"
        id={detailPanelId('content')}
        aria-labelledby={detailTabId('content')}
        hidden={tab !== 'content'}
      >
        {lesson.sentences.length === 0 ? (
          <div className="el-empty">
            <p>这节课还没有句子。</p>
          </div>
        ) : (
          <ol className="el-list el-study__list">
            {lesson.sentences.map((sentence, index) => (
              <LessonSentence
                key={index}
                index={index}
                sentence={sentence}
                hasAudio={hasAudio}
                playing={playing === index}
                onPlay={() => playSentence(index)}
              />
            ))}
          </ol>
        )}
      </section>

      {hasAudio && (
        <audio
          ref={audioRef}
          className="el-audio"
          src={audioUrl}
          preload="metadata"
          onTimeUpdate={onTimeUpdate}
          onPause={() => setPlaying(null)}
          onEnded={() => setPlaying(null)}
        />
      )}
    </div>
  )
}
