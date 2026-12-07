import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import type { Attempt, DiffOp } from '../../types'
import { diff } from '../../core/diff'
import { PracticeLayout } from './PracticeLayout'
import { DictationResult } from './DictationResult'
import { usePracticeRun } from './usePracticeRun'
import type { PracticeRunnerProps } from './types'

/** Dictation: hear one sentence (or read its Chinese), type it, check. */
export function DictationRunner({ lesson, store, practice, resume, onBack }: PracticeRunnerProps) {
  const startAt = Math.max(0, Math.min(resume?.cursor ?? 0, lesson.sentences.length - 1))
  const [index, setIndex] = useState(startAt)
  const [input, setInput] = useState('')
  const [result, setResult] = useState<{ ops: DiffOp[]; accuracy: number } | null>(null)
  const [revealed, setRevealed] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const mounted = useRef(false)
  const finishing = useRef(false)
  const pending = useRef<Promise<void>>(Promise.resolve())
  const run = usePracticeRun({ store, lesson, kind: 'dictation', resume })
  const sentence = lesson.sentences[index]
  const hasAudio = lesson.audio !== undefined && sentence.end > sentence.start
  const locked = result !== null || revealed
  const isLast = index + 1 >= lesson.sentences.length

  useEffect(() => {
    setInput('')
    setResult(null)
    setRevealed(false)
    setSaveFailed(false)
  }, [index])

  // Focus the answer field when moving to a new sentence, but not on first mount:
  // on mobile an eager keyboard would cover the play button.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true
      return
    }
    inputRef.current?.focus()
  }, [index])

  const playRange = () => {
    const audio = audioRef.current
    if (audio === null) return
    audio.currentTime = sentence.start
    void audio.play()
  }

  const onTimeUpdate = () => {
    const audio = audioRef.current
    if (audio !== null && hasAudio && audio.currentTime >= sentence.end) audio.pause()
  }

  const record = (attempt: Attempt): Promise<void> => {
    // Queue the resume cursor first, so leaving during the attempt write cannot
    // lose the sentence boundary.
    run.advance(index + 1)
    const task = (async () => {
      setSaving(true)
      setSaveFailed(false)
      try {
        await store.appendAttempt(lesson.id, attempt)
      } catch {
        // The answer is already on screen; a failed write must not block practice.
        setSaveFailed(true)
      } finally {
        setSaving(false)
      }
    })()
    pending.current = task
    return task
  }

  const check = async () => {
    if (input.trim() === '') return
    const outcome = diff(sentence.en, input)
    setResult(outcome)
    await record({
      kind: 'dictation',
      runId: run.runId,
      at: new Date().toISOString(),
      index,
      input,
      accuracy: outcome.accuracy,
      ops: outcome.ops,
    })
  }

  const reveal = async () => {
    setRevealed(true)
    await record({
      kind: 'dictation',
      runId: run.runId,
      at: new Date().toISOString(),
      index,
      input: '',
      accuracy: 0,
      ops: [],
      revealed: true,
    })
  }

  const next = () => {
    if (!isLast) {
      setIndex(index + 1)
      return
    }
    if (finishing.current) return
    finishing.current = true
    void Promise.all([pending.current, run.finish()]).then(onBack)
  }

  const leave = () => {
    void Promise.all([pending.current, run.flush()]).then(onBack)
  }

  return (
    <PracticeLayout
      practice={practice}
      status={`第 ${index + 1} / ${lesson.sentences.length} 句`}
      onBack={leave}
    >
      <section className="el-card el-practice">
        <p className="el-meta">{lesson.title}</p>

        {hasAudio ? (
          <button className="el-play" onClick={playRange}>
            ▶ 播放本句
          </button>
        ) : (
          <p className="el-prompt">{sentence.zh !== '' ? sentence.zh : '（本句没有中文提示）'}</p>
        )}

        <label className="el-field">
          <span className="el-field__label">输入你听到的句子</span>
          <textarea
            ref={inputRef}
            className="el-textarea el-answer"
            rows={3}
            placeholder="忽略大小写和标点"
            value={input}
            disabled={locked}
            onChange={(event) => setInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault()
                if (!locked) void check()
              }
            }}
          />
        </label>
        <p className="el-hint">
          {locked ? '已提交，点击下面的按钮继续。' : 'Enter 检查，Shift + Enter 换行；忽略大小写和标点。'}
        </p>

        <div className="el-actions">
          {locked ? (
            <button className="el-btn el-btn--primary" disabled={saving} onClick={next}>
              {isLast ? '完成' : '下一句'}
            </button>
          ) : (
            <>
              <button
                className="el-btn el-btn--primary"
                disabled={input.trim() === ''}
                onClick={() => void check()}
              >
                检查
              </button>
              <button className="el-btn el-btn--ghost" onClick={() => void reveal()}>
                看答案
              </button>
            </>
          )}
        </div>

        {(saveFailed || run.failed) && (
          <p className="el-hint">练习进度没有保存成功，本次仍可继续。</p>
        )}

        {locked && <DictationResult sentence={sentence} result={result} />}
      </section>

      {lesson.audio !== undefined && (
        <audio
          ref={audioRef}
          src={store.resourceUrl(lesson.audio)}
          preload="metadata"
          onTimeUpdate={onTimeUpdate}
        />
      )}
    </PracticeLayout>
  )
}
