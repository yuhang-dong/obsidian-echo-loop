import * as React from 'react'
import { useState, useEffect, useRef } from 'react'
import type { Lesson, DiffOp } from '../types'
import type { Store } from '../core/store'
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
  const [attempts, setAttempts] = useState(0)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const sentence = lesson.sentences[index]
  const hasAudio = lesson.audio !== undefined && sentence.end > sentence.start

  useEffect(() => {
    void store.loadAttempts(lesson.id).then((all) => setAttempts(all.length))
  }, [store, lesson.id])

  useEffect(() => {
    setInput('')
    setResult(null)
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
    const outcome = diff(sentence.en, input)
    setResult(outcome)
    await store.appendAttempt(lesson.id, {
      at: new Date().toISOString(),
      index,
      input,
      accuracy: outcome.accuracy,
      ops: outcome.ops,
    })
    setAttempts((value) => value + 1)
  }

  const next = () => {
    if (index + 1 < lesson.sentences.length) setIndex(index + 1)
    else onBack()
  }

  return (
    <div className="el-page">
      <header className="el-topbar">
        <button className="el-btn el-btn--ghost" onClick={onBack}>
          ← Library
        </button>
        <div className="el-progress">
          {index + 1} / {lesson.sentences.length} · {attempts} attempts
        </div>
      </header>

      <section className="el-card el-practice">
        <p className="el-meta">{lesson.title}</p>

        {hasAudio ? (
          <button className="el-play" onClick={playRange}>
            ▶ Play sentence
          </button>
        ) : (
          <p className="el-prompt">{sentence.zh !== '' ? sentence.zh : '（没有中文提示，先听音频）'}</p>
        )}

        <textarea
          className="el-textarea el-answer"
          rows={3}
          placeholder="Type the sentence you heard"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) void check()
          }}
        />

        <div className="el-actions">
          {result === null ? (
            <button
              className="el-btn el-btn--primary"
              disabled={input.trim() === ''}
              onClick={() => void check()}
            >
              Check
            </button>
          ) : (
            <button className="el-btn el-btn--primary" onClick={next}>
              {index + 1 < lesson.sentences.length ? 'Next' : 'Finish'}
            </button>
          )}
        </div>

        {result !== null && (
          <div className="el-result">
            <p className="el-score">{Math.round(result.accuracy * 100)}%</p>
            <p className="el-result__key">{sentence.en}</p>
            {sentence.zh !== '' && <p className="el-meta">{sentence.zh}</p>}
            <p className="el-diff">
              {result.ops.map((op, i) => (
                <span key={`${op.type}-${i}`} className={`el-op el-op--${op.type}`}>
                  {op.type === 'equal' ? op.text : op.type === 'missing' ? `[${op.text}]` : `~${op.text}~`}
                </span>
              ))}
            </p>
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
