import * as React from 'react'
import { useState } from 'react'
import type { Lesson } from '../types'
import { CourseTable } from './library/CourseTable'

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
          <h1 className="el-title">英语练习</h1>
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

      {lessons.length > 0 && (
        <CourseTable
          lessons={lessons}
          pendingId={pendingDelete}
          onOpen={onOpen}
          onAskDelete={setPendingDelete}
          onCancelDelete={() => setPendingDelete(null)}
          onConfirmDelete={(lesson) => {
            void onDelete(lesson)
          }}
        />
      )}
    </div>
  )
}
