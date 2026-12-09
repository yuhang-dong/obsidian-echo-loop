import * as React from 'react'
import { useState } from 'react'
import type { Lesson } from '../types'
import { CourseTable } from './library/CourseTable'
import { SetupNotice } from './setup/SetupNotice'

interface Props {
  lessons: Lesson[]
  loading: boolean
  error: string
  hasApiKey: boolean
  wrongCount: number
  onOpenSettings: () => void
  onRetry: () => void
  onOpen: (lesson: Lesson) => void
  onCreate: () => void
  onOpenWrongBook: () => void
  onDelete: (lesson: Lesson) => Promise<void>
}

export function Library({
  lessons,
  loading,
  error,
  hasApiKey,
  wrongCount,
  onOpenSettings,
  onRetry,
  onOpen,
  onCreate,
  onOpenWrongBook,
  onDelete,
}: Props) {
  const [pendingDelete, setPendingDelete] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState('')

  return (
    <div className="el-page">
      <header className="el-topbar">
        <div>
          <h1 className="el-title">英语练习</h1>
          <p className="el-subtitle">
            {loading ? '加载中…' : error !== '' ? '加载失败' : `${lessons.length} 课`}
          </p>
        </div>
        <div className="el-actions">
          <button className="el-btn el-btn--ghost" onClick={onOpenWrongBook}>
            错题本{wrongCount === 0 ? '' : ` · ${wrongCount}`}
          </button>
          <button className="el-btn el-btn--primary" onClick={onCreate}>
            新建课程
          </button>
        </div>
      </header>

      {!hasApiKey && (
        <SetupNotice
          variant="library"
          hasLessons={lessons.length > 0}
          onOpenSettings={onOpenSettings}
        />
      )}

      {error !== '' && (
        <div className="el-empty" role="alert">
          <p>课程列表加载失败：{error}</p>
          <button className="el-btn" onClick={onRetry}>
            重试
          </button>
        </div>
      )}

      {!loading && error === '' && lessons.length === 0 && hasApiKey && (
        <div className="el-empty">
          <p>还没有课程。粘贴文稿或上传 MP3 就能开始。</p>
          <button className="el-btn el-btn--primary" onClick={onCreate}>
            新建第一课
          </button>
        </div>
      )}

      {deleteError !== '' && (
        <p className="el-error" role="alert">
          删除失败：{deleteError}
        </p>
      )}

      {lessons.length > 0 && (
        <CourseTable
          lessons={lessons}
          pendingId={pendingDelete}
          onOpen={onOpen}
          onAskDelete={setPendingDelete}
          onCancelDelete={() => setPendingDelete(null)}
          onConfirmDelete={(lesson) => {
            setDeleteError('')
            void onDelete(lesson)
              .then(() => setPendingDelete(null))
              .catch((failure: unknown) =>
                setDeleteError(failure instanceof Error ? failure.message : String(failure)),
              )
          }}
        />
      )}
    </div>
  )
}
