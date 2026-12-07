import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Lesson } from '../../types'
import type { Store } from '../../platform/store'
import { timecode } from '../../core/format'
import { LessonSentence } from './LessonSentence'
import { sourceLabel } from './sourceLabel'

interface Props {
  store: Store
  lesson: Lesson
  saved?: 'created' | 'updated'
  onBack: () => void
  onEdit: () => void
  onStart: () => void
}

type Playing = number | 'all' | null

/**
 * Study/familiarization page shown before dictation. It deliberately shows the
 * full text and translation so the learner can recognize the material before
 * the practice page asks them to recall it.
 */
export function LessonDetail({ store, lesson, saved, onBack, onEdit, onStart }: Props) {
  const audioPath = lesson.audio
  const hasAudio = audioPath !== undefined && lesson.duration > 0
  const audioUrl = hasAudio && audioPath !== undefined ? store.resourceUrl(audioPath) : ''
  const [playing, setPlaying] = useState<Playing>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)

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
          {saved === 'updated' ? '课程已更新。' : '课程已保存。'}先熟悉内容，再开始听写。
        </p>
      )}

      <section className="el-card el-study__guide">
        <p className="el-study__guide-title">先熟悉，再听写</p>
        <ol className="el-study__steps">
          <li>点每句的播放按钮，听一遍并看中文。</li>
          <li>准备好后点「开始听写」：英文会隐藏，只给中文或音频。</li>
          <li>提交后查看正确率和差异，再进入下一句。</li>
        </ol>
        {!hasAudio && <p className="el-hint">本课没有音频，听写时会用中文提示。</p>}
      </section>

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

      <div className="el-lesson-detail__actions">
        <button
          className="el-btn el-btn--primary"
          disabled={lesson.sentences.length === 0}
          onClick={onStart}
        >
          开始听写
        </button>
        <span className="el-meta">
          共 {lesson.sentences.length} 句；提交后会显示正确率和差异。
        </span>
      </div>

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
