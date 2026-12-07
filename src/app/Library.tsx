import * as React from 'react'
import { useState } from 'react'
import type { Config, Lesson } from '../types'
import { createLesson, timecode } from '../core/lesson'

interface Props {
  lessons: Lesson[]
  loading: boolean
  getConfig: () => Config
  getApiKey: () => string
  onOpen: (lesson: Lesson) => void
  onCreated: (lesson: Lesson) => Promise<void>
  onDelete: (lesson: Lesson) => Promise<void>
}

export function Library({
  lessons,
  loading,
  getConfig,
  getApiKey,
  onOpen,
  onCreated,
  onDelete,
}: Props) {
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
