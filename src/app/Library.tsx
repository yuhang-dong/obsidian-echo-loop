import * as React from 'react'
import { useState } from 'react'
import type { Lesson } from '../types'
import { timecode } from '../core/format'

interface Props {
  lessons: Lesson[]
  loading: boolean
  onOpen: (lesson: Lesson) => void
  onCreate: () => void
  onDelete: (lesson: Lesson) => Promise<void>
}

export function Library({ lessons, loading, onOpen, onCreate, onDelete }: Props) {
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)

  return (
    <div className="el-page">
      <header className="el-topbar">
        <div>
          <h1 className="el-title">英语听写</h1>
          <p className="el-subtitle">{loading ? '加载中…' : `${lessons.length} 课`}</p>
        </div>
        <div className="el-actions">
          <button className="el-btn el-btn--primary" onClick={onCreate}>
            新建课程
          </button>
        </div>
      </header>

      {!loading && lessons.length === 0 && (
        <div className="el-empty">
          <p>还没有课程。粘贴文稿或上传 MP3 就能开始。</p>
          <button className="el-btn el-btn--primary" onClick={onCreate}>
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
                <span className="el-confirm__text">课程、音频和练习记录都会删除</span>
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
