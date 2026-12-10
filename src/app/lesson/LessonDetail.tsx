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
 * 练习 holds the practice list, 内容 holds the playable sentence list. The tab
 * bar is the page's navigation, so the practice entry never sits below a
 * 76-sentence list again.
 *
 * This page is visited every session, so it explains nothing and summarises
 * nothing: no how-to guide, no lesson-wide progress figure. The only state it
 * shows is each mode's own, and the emphasised card is the one you can
 * continue or have practised least — see PracticeList.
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
        <div className="el-lesson__head">
          <button
            type="button"
            className="el-iconbtn"
            onClick={onBack}
            aria-label="返回课程库"
            title="返回课程库"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" focusable="false">
              <path
                d="M15 5 8 12l7 7"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
          <div>
            <h1 className="el-title">{lesson.title}</h1>
            <p className="el-subtitle">
              {lesson.sentences.length} 句
              {lesson.duration > 0 ? ` · ${timecode(lesson.duration)}` : ''} ·{' '}
              {sourceLabel(lesson.source)}
            </p>
          </div>
        </div>
        <div className="el-actions">
          {hasAudio && (
            <button className="el-textbtn" aria-pressed={playing === 'all'} onClick={playAll}>
              {playing === 'all' ? '暂停整课' : '▶ 播放整课'}
            </button>
          )}
          <button className="el-textbtn el-textbtn--muted" onClick={onEdit}>
            编辑
          </button>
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
