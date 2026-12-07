import * as React from 'react'
import { useState, useEffect, useRef } from 'react'
import type { Lesson, DiffOp } from '../types'
import type { Store } from '../platform/store'
import { diff } from '../core/diff'

interface Props {
  store: Store
  lesson: Lesson
  onBack: () => void
}

export function Practice({ store, lesson, onBack }: Props) {
  const [index, setIndex] = useState(0)
  const [input, setInput] = useState('')
  const [result, setResult] = useState<{ ops: DiffOp[]; accuracy: number } | null>(null)
  const [revealed, setRevealed] = useState(false)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const inputRef = useRef<HTMLTextAreaElement | null>(null)
  const mounted = useRef(false)
  const sentence = lesson.sentences[index]
  const hasAudio = lesson.audio !== undefined && sentence.end > sentence.start
  const locked = result !== null || revealed
  const isLast = index + 1 >= lesson.sentences.length

  useEffect(() => {
    setInput('')
    setResult(null)
    setRevealed(false)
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

  const check = async () => {
    if (input.trim() === '') return
    const outcome = diff(sentence.en, input)
    setResult(outcome)
    await store.appendAttempt(lesson.id, {
      at: new Date().toISOString(),
      index,
      input,
      accuracy: outcome.accuracy,
      ops: outcome.ops,
    })
  }

  const reveal = async () => {
    setRevealed(true)
    await store.appendAttempt(lesson.id, {
      at: new Date().toISOString(),
      index,
      input: '',
      accuracy: 0,
      ops: [],
      revealed: true,
    })
  }

  const next = () => {
    if (!isLast) setIndex(index + 1)
    else onBack()
  }

  return (
    <div className="el-page">
      <header className="el-topbar">
        <button className="el-btn el-btn--ghost" onClick={onBack}>
          ← 课程内容
        </button>
        <div className="el-progress">
          第 {index + 1} / {lesson.sentences.length} 句
        </div>
      </header>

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
            <button className="el-btn el-btn--primary" onClick={next}>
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

        {locked && (
          <div className="el-result" role="status" aria-live="polite">
            {result !== null ? (
              <p className="el-score">{Math.round(result.accuracy * 100)}%</p>
            ) : (
              <p className="el-result__label">已显示答案</p>
            )}
            <p className="el-result__key">{sentence.en}</p>
            {sentence.zh !== '' && <p className="el-meta">{sentence.zh}</p>}
            {result !== null && (
              <p className="el-diff">
                {result.ops.map((op, i) => (
                  <span key={`${op.type}-${i}`} className={`el-op el-op--${op.type}`}>
                    {op.type === 'equal'
                      ? op.text
                      : op.type === 'missing'
                        ? `[${op.text}]`
                        : `~${op.text}~`}
                  </span>
                ))}
              </p>
            )}
          </div>
        )}
      </section>

      {lesson.audio !== undefined && (
        <audio
          ref={audioRef}
          src={store.resourceUrl(lesson.audio)}
          preload="metadata"
          onTimeUpdate={onTimeUpdate}
        />
      )}
    </div>
  )
}
