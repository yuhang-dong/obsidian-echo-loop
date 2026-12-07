import * as React from 'react'
import { useState, useEffect, useRef, useCallback } from 'react'
import type { Config, Lesson, DiffOp } from '../types'
import type { Store } from '../core/store'
import { diff } from '../core/diff'
import { createLesson, timecode } from '../core/lesson'

interface Props {
  store: Store
  getConfig: () => Config
  getApiKey: () => string
}

type Page = { name: 'library' } | { name: 'practice'; lesson: Lesson }

export function App({ store, getConfig, getApiKey }: Props) {
  const [page, setPage] = useState<Page>({ name: 'library' })
  const [lessons, setLessons] = useState<Lesson[]>([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      setLessons(await store.listLessons())
    } finally {
      setLoading(false)
    }
  }, [store])

  useEffect(() => {
    void refresh()
  }, [refresh])

  return (
    <div className="el-app">
      {page.name === 'library' && (
        <Library
          lessons={lessons}
          loading={loading}
          getConfig={getConfig}
          getApiKey={getApiKey}
          onOpen={(lesson) => setPage({ name: 'practice', lesson })}
          onCreated={async (lesson) => {
            await store.saveLesson(lesson)
            await refresh()
            setPage({ name: 'practice', lesson })
          }}
          onDelete={async (lesson) => {
            await store.deleteLesson(lesson.id)
            await refresh()
          }}
        />
      )}
      {page.name === 'practice' && (
        <Practice
          store={store}
          lesson={page.lesson}
          onBack={() => {
            void refresh()
            setPage({ name: 'library' })
          }}
        />
      )}
    </div>
  )
}

function Library({
  lessons,
  loading,
  getConfig,
  getApiKey,
  onOpen,
  onCreated,
  onDelete,
}: {
  lessons: Lesson[]
  loading: boolean
  getConfig: () => Config
  getApiKey: () => string
  onOpen: (lesson: Lesson) => void
  onCreated: (lesson: Lesson) => Promise<void>
  onDelete: (lesson: Lesson) => Promise<void>
}) {
  const [creating, setCreating] = useState(false)
  const [title, setTitle] = useState('')
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async () => {
    if (text.trim() === '') return
    const apiKey = getApiKey().trim()
    if (apiKey === '') {
      setError('先在 Obsidian 设置 → English Learning 里填 API key：纯文本建课需要模型切句和翻译')
      return
    }
    setBusy(true)
    setError('')
    try {
      const lesson = await createLesson(apiKey, getConfig(), {
        title: title === '' ? text.trim().slice(0, 40) : title,
        text,
        source: 'text',
      })
      await onCreated(lesson)
      setCreating(false)
      setTitle('')
      setText('')
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="el-page">
      <header className="el-topbar">
        <div>
          <h1 className="el-title">English Learning</h1>
          <p className="el-subtitle">
            {loading ? 'Loading…' : `${lessons.length} lesson${lessons.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <div className="el-actions">
          <button className="el-btn" onClick={() => setCreating((value) => !value)}>
            {creating ? 'Cancel' : 'New lesson'}
          </button>
        </div>
      </header>

      {creating && (
        <section className="el-card">
          <input
            className="el-input"
            placeholder="Lesson title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
          <textarea
            className="el-textarea"
            placeholder="Paste an English transcript. The model splits it into sentences and adds Chinese."
            rows={8}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          {error !== '' && <p className="el-error">{error}</p>}
          <div className="el-actions">
            <button className="el-btn el-btn--primary" disabled={busy} onClick={() => void submit()}>
              {busy ? 'Creating…' : 'Create'}
            </button>
          </div>
        </section>
      )}

      {!loading && lessons.length === 0 && !creating && (
        <p className="el-empty">No lessons yet. Create one from a transcript to start.</p>
      )}

      <ul className="el-list">
        {lessons.map((lesson) => (
          <li key={lesson.id} className="el-card el-lesson">
            <button className="el-lesson__main" onClick={() => onOpen(lesson)}>
              <span className="el-lesson__title">{lesson.title}</span>
              <span className="el-meta">
                {lesson.sentences.length} sentences
                {lesson.audio !== undefined && lesson.duration > 0
                  ? ` · ${timecode(lesson.duration)}`
                  : ''}
                {' · '}
                {lesson.createdAt.slice(0, 10)}
              </span>
            </button>
            <button
              className="el-btn el-btn--ghost el-btn--danger"
              onClick={() => {
                if (window.confirm(`Delete “${lesson.title}”?`)) void onDelete(lesson)
              }}
            >
              Delete
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Practice({
  store,
  lesson,
  onBack,
}: {
  store: Store
  lesson: Lesson
  onBack: () => void
}) {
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
