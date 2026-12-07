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
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)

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
          <h1 className="el-title">英语听写</h1>
          <p className="el-subtitle">
            {loading ? '加载中…' : `${lessons.length} 课`}
          </p>
        </div>
        <div className="el-actions">
          <button className="el-btn" onClick={() => setCreating((value) => !value)}>
            {creating ? '取消' : '新建课程'}
          </button>
        </div>
      </header>

      {creating && (
        <section className="el-card">
          <label className="el-field">
            <span className="el-field__label">课程标题（可选）</span>
            <input
              className="el-input"
              placeholder="例如：The Quiet City"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label className="el-field">
            <span className="el-field__label">英文文稿</span>
            <textarea
              className="el-textarea"
              placeholder="粘贴一段英文稿…"
              rows={8}
              value={text}
              onChange={(event) => setText(event.target.value)}
            />
          </label>
          <p className="el-hint">模型会切句并补中文翻译。</p>
          {error !== '' && (
            <p className="el-error" role="alert">
              {error}
            </p>
          )}
          <div className="el-actions">
            <button className="el-btn el-btn--primary" disabled={busy} onClick={() => void submit()}>
              {busy ? '创建中…' : '创建'}
            </button>
          </div>
        </section>
      )}

      {!loading && lessons.length === 0 && !creating && (
        <div className="el-empty">
          <p>还没有课程。粘贴一段英文稿就能开始。</p>
          <button className="el-btn el-btn--primary" onClick={() => setCreating(true)}>
            新建第一课
          </button>
        </div>
      )}

      <ul className="el-list">
        {lessons.map((lesson) => (
          <li key={lesson.id} className="el-card el-lesson">
            <button className="el-lesson__main" onClick={() => onOpen(lesson)}>
              <span className="el-lesson__title">{lesson.title}</span>
              <span className="el-meta">
                {lesson.sentences.length} 句
                {lesson.audio !== undefined && lesson.duration > 0
                  ? ` · ${timecode(lesson.duration)}`
                  : ''}
                {' · '}
                {new Date(lesson.createdAt).toLocaleDateString('zh-CN')}
              </span>
            </button>
            {pendingDelete === lesson.id ? (
              <div className="el-confirm" role="group" aria-label="确认删除">
                <span className="el-confirm__text">课程和练习记录都会删除</span>
                <button className="el-btn el-btn--ghost" onClick={() => setPendingDelete(null)}>
                  取消
                </button>
                <button
                  className="el-btn el-btn--danger"
                  onClick={() => {
                    setPendingDelete(null)
                    void onDelete(lesson)
                  }}
                >
                  删除
                </button>
              </div>
            ) : (
              <button
                className="el-btn el-btn--ghost el-btn--danger"
                onClick={() => setPendingDelete(lesson.id)}
              >
                删除
              </button>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
