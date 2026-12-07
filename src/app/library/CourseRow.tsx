import * as React from 'react'
import { useEffect, useRef } from 'react'
import type { Lesson } from '../../types'
import { timecode } from '../../core/format'

interface Props {
  lesson: Lesson
  pending: boolean
  onOpen: () => void
  onAskDelete: () => void
  onCancelDelete: () => void
  onConfirmDelete: () => void
}

/**
 * One course row. The title is the open action and delete is a separate
 * target; asking to delete adds a confirmation row and moves focus to its
 * cancel button so the decision is announced instead of silently replacing it.
 */
export function CourseRow({
  lesson,
  pending,
  onOpen,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
}: Props) {
  const deleteRef = useRef<HTMLButtonElement | null>(null)
  const cancelRef = useRef<HTMLButtonElement | null>(null)
  const wasPending = useRef(false)

  useEffect(() => {
    if (pending) {
      cancelRef.current?.focus()
    } else if (wasPending.current) {
      deleteRef.current?.focus()
    }
    wasPending.current = pending
  }, [pending])

  const duration = lesson.duration > 0 ? timecode(lesson.duration) : '—'
  const created = new Date(lesson.createdAt).toLocaleDateString('zh-CN')

  return (
    <>
      <tr className="el-courses__row" role="row">
        <th className="el-courses__cell el-courses__cell--title" scope="row" role="rowheader">
          <button type="button" className="el-courses__open" onClick={onOpen}>
            {lesson.title}
          </button>
        </th>
        <td className="el-courses__cell el-courses__cell--count" role="cell">
          {lesson.sentences.length} 句
        </td>
        <td className="el-courses__cell el-courses__cell--duration" role="cell">
          {duration}
        </td>
        <td className="el-courses__cell el-courses__cell--date" role="cell">
          {created}
        </td>
        <td className="el-courses__cell el-courses__cell--action" role="cell">
          {!pending && (
            <button
              ref={deleteRef}
              type="button"
              className="el-courses__delete"
              aria-label={`删除课程「${lesson.title}」`}
              onClick={onAskDelete}
            >
              删除
            </button>
          )}
        </td>
      </tr>

      {pending && (
        <tr className="el-courses__confirm-row" role="row">
          <td className="el-courses__confirm" colSpan={5} aria-colspan={5} role="cell">
            <span className="el-courses__confirm-text">
              删除「{lesson.title}」？课程、音频和练习记录都会删除。
            </span>
            <span className="el-courses__confirm-actions">
              <button
                ref={cancelRef}
                type="button"
                className="el-btn el-btn--ghost"
                onClick={onCancelDelete}
              >
                取消
              </button>
              <button type="button" className="el-btn el-btn--danger" onClick={onConfirmDelete}>
                删除
              </button>
            </span>
          </td>
        </tr>
      )}
    </>
  )
}
