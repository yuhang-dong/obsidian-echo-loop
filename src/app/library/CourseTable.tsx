import * as React from 'react'
import type { Lesson } from '../../types'
import { CourseRow } from './CourseRow'

interface Props {
  lessons: Lesson[]
  pendingId: string | null
  onOpen: (lesson: Lesson) => void
  onAskDelete: (id: string) => void
  onCancelDelete: () => void
  onConfirmDelete: (lesson: Lesson) => void
}

/**
 * Course library as a table so titles, size and dates line up and can be
 * compared at a glance. Narrow panes stack each row into title + meta in CSS;
 * the explicit roles keep the table relationships intact after that change.
 */
export function CourseTable({
  lessons,
  pendingId,
  onOpen,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
}: Props) {
  return (
    <table className="el-courses" role="table">
      <caption className="el-sr-only">
        课程列表：课程名称、句数、时长、创建时间和删除操作。
      </caption>
      <thead className="el-courses__head" role="rowgroup">
        <tr role="row">
          <th className="el-courses__th el-courses__th--title" scope="col" role="columnheader">
            课程
          </th>
          <th className="el-courses__th el-courses__th--count" scope="col" role="columnheader">
            句数
          </th>
          <th className="el-courses__th el-courses__th--duration" scope="col" role="columnheader">
            时长
          </th>
          <th className="el-courses__th el-courses__th--date" scope="col" role="columnheader">
            创建时间
          </th>
          <th className="el-courses__th el-courses__th--action" scope="col" role="columnheader">
            操作
          </th>
        </tr>
      </thead>
      <tbody className="el-courses__body" role="rowgroup">
        {lessons.map((lesson) => (
          <CourseRow
            key={lesson.id}
            lesson={lesson}
            pending={pendingId === lesson.id}
            onOpen={() => onOpen(lesson)}
            onAskDelete={() => onAskDelete(lesson.id)}
            onCancelDelete={onCancelDelete}
            onConfirmDelete={() => onConfirmDelete(lesson)}
          />
        ))}
      </tbody>
    </table>
  )
}
