import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Lesson, Sentence } from '../../types'
import type { Store } from '../../platform/store'
import { timecode } from '../../core/format'
import { sourceLabel } from '../lesson/sourceLabel'
import type { DraftLesson } from '../create/types'
import { useObjectUrl } from '../useObjectUrl'
import { DiscardConfirm } from './DiscardConfirm'
import { ReviewIntro } from './ReviewIntro'
import { ReviewSentence } from './ReviewSentence'
import { cleanSentences, saveDraft } from './saveDraft'
import { isTimeValid } from './timeValid'

interface Props {
  draft: DraftLesson
  store: Store
  /** Present when the confirmation page is editing an already saved lesson. */
  existing?: Lesson
  onSaved: (lesson: Lesson) => Promise<void> | void
  onCancel: () => void
}

export function ReviewLesson({ draft, store, existing, onSaved, onCancel }: Props) {
  const isEditing = existing !== undefined
  const [title, setTitle] = useState(draft.title)
  const [sentences, setSentences] = useState<Sentence[]>(() =>
    draft.sentences.map((sentence) => ({ ...sentence })),
  )
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const [error, setError] = useState('')
  const [playing, setPlaying] = useState<number | null>(null)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const url = useObjectUrl(draft.audio)

  useEffect(() => {
    return () => {
      audioRef.current?.pause()
    }
  }, [])

  const update = (index: number, patch: Partial<Sentence>): void => {
    setSentences((previous) =>
      previous.map((sentence, position) =>
        position === index ? { ...sentence, ...patch } : sentence,
      ),
    )
  }

  const play = (index: number): void => {
    const audio = audioRef.current
    const sentence = sentences[index]
    if (audio === null || sentence === undefined) return
    if (!isTimeValid(sentence, draft.duration)) return

    if (playing === index) {
      audio.pause()
      setPlaying(null)
      return
    }
    audio.currentTime = sentence.start
    setPlaying(index)
    void audio.play().catch(() => setPlaying(null))
  }

  const onTimeUpdate = (): void => {
    if (playing === null) return
    const audio = audioRef.current
    const sentence = sentences[playing]
    if (audio === null || sentence === undefined) return
    if (audio.currentTime >= sentence.end) {
      audio.pause()
      setPlaying(null)
    }
  }

  const save = async (): Promise<void> => {
    if (savingRef.current) return
    const clean = cleanSentences(sentences, draft.duration)
    if (clean.error !== null) {
      setError(clean.error)
      return
    }

    savingRef.current = true
    setSaving(true)
    setError('')
    setPlaying(null)
    audioRef.current?.pause()

    try {
      const lesson = await saveDraft({
        store,
        draft,
        title,
        sentences: clean.sentences,
        existing,
      })
      await onSaved(lesson)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure))
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  return (
    <div className="el-page el-review">
      <header className="el-topbar">
        <div>
          <h1 className="el-title">{isEditing ? '编辑课程' : '确认课程'}</h1>
          <p className="el-subtitle">
            {sentences.length} 句 · {timecode(draft.duration)} · {sourceLabel(draft.source)}
          </p>
        </div>
        <div className="el-actions">
          <button
            className="el-btn el-btn--ghost"
            onClick={() => {
              setConfirmDiscard(true)
            }}
          >
            {isEditing ? '← 课程内容' : '← 课程库'}
          </button>
        </div>
      </header>

      {confirmDiscard && (
        <DiscardConfirm
          message={
            isEditing
              ? '放弃后，这次修改不会保存。'
              : '放弃后，音频和所有修改都不会保存。'
          }
          onContinue={() => setConfirmDiscard(false)}
          onDiscard={onCancel}
        />
      )}

      <ReviewIntro
        draft={draft}
        title={title}
        saving={saving}
        onTitleChange={setTitle}
      />

      {error !== '' && (
        <p className="el-error" role="alert">
          {error}
        </p>
      )}

      <ol className="el-list el-review__list">
        {sentences.map((sentence, index) => (
          <ReviewSentence
            key={index}
            index={index}
            sentence={sentence}
            duration={draft.duration}
            waveform={draft.waveform}
            playing={playing === index}
            getPlayhead={() => audioRef.current?.currentTime ?? 0}
            onChange={(patch) => update(index, patch)}
            onPlay={() => play(index)}
          />
        ))}
      </ol>

      <div className="el-review__actions">
        <button className="el-btn el-btn--primary" disabled={saving} onClick={() => void save()}>
          {saving ? '保存中…' : isEditing ? '保存修改' : '保存课程'}
        </button>
        <span className="el-meta">
          {isEditing ? '保存后回到课程内容。' : '保存后可在课程库逐句练习。'}
        </span>
      </div>

      {url !== '' && (
        <audio
          ref={audioRef}
          className="el-audio"
          src={url}
          preload="metadata"
          onTimeUpdate={onTimeUpdate}
          onPause={() => setPlaying(null)}
          onEnded={() => setPlaying(null)}
        />
      )}
    </div>
  )
}
