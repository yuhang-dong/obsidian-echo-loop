import * as React from 'react'
import type { Lesson, PracticeKind, PracticeRun, PracticeState } from '../../types'
import { practiceOptions } from '../../core/practice/catalog'
import type { PracticeProgress } from '../../core/practice/progress'
import { resumableRun } from '../../core/practice/runs'

interface Props {
  lesson: Lesson
  summaries: PracticeProgress[] | null
  state: PracticeState | null
  failed: boolean
  onStart: (kind: PracticeKind, resume: PracticeRun | null) => void
}

function statusText(summary: PracticeProgress | undefined): string {
  if (summary === undefined) return '进度统计中…'
  if (summary.attempted === 0) return '尚未练习'
  const parts = [`已练 ${summary.attempted}/${summary.total} 句`]
  if (summary.lastAccuracy !== undefined) {
    parts.push(`上次 ${Math.round(summary.lastAccuracy * 100)}%`)
  } else if (summary.lastVerdict !== undefined) {
    parts.push(summary.lastVerdict === 'pass' ? '上次通过' : '上次需修改')
  }
  return parts.join(' · ')
}

/**
 * One row per practice mode. Unavailable modes stay visible with the reason,
 * so the learner knows what to add (audio, translation) instead of wondering
 * why the option disappeared.
 */
export function PracticeList({ lesson, summaries, state, failed, onStart }: Props) {
  const options = practiceOptions(lesson)
  const primaryKind = options.find((option) => option.blockedReason === null)?.definition.kind
  // Starting before runs load could overwrite a resume point with a new run.
  const loading = state === null && !failed

  return (
    <section className="el-practices" aria-labelledby="el-practices-title">
      <h2 className="el-practices__title" id="el-practices-title">
        练习方式
      </h2>
      {failed && <p className="el-hint">练习进度暂时不可用，不影响开始练习。</p>}
      <ul className="el-practices__list">
        {options.map(({ definition, blockedReason }) => {
          const summary = summaries?.find((item) => item.kind === definition.kind)
          const disabled = blockedReason !== null
          const practiced = summary !== undefined && summary.attempted > 0
          const resume = state === null ? null : resumableRun(state.runs, definition.kind, lesson.sentences)
          const completed = state?.completed[definition.kind] ?? 0
          const action = resume !== null ? '继续' : practiced ? '再练一次' : '开始'
          const label =
            resume !== null
              ? `继续${definition.label}练习，第 ${resume.cursor + 1} 句`
              : `${practiced ? '重新开始' : '开始'}${definition.label}练习`
          const status =
            blockedReason ??
            (failed
              ? null
              : resume !== null
                ? `进行中 · 第 ${resume.cursor + 1}/${lesson.sentences.length} 句`
                : statusText(summary))
          return (
            <li
              key={definition.kind}
              className={`el-card el-practices__item${disabled ? ' is-disabled' : ''}`}
            >
              <div className="el-practices__text">
                <span className="el-practices__head">
                  <span className="el-practices__name">{definition.label}</span>
                  {completed > 0 && (
                    <span
                      className="el-practices__count"
                      title="走到最后一句即算一次；跳过的句子只影响「已练」句数"
                    >
                      完成 {completed} 次
                    </span>
                  )}
                </span>
                <span className="el-practices__summary">{definition.summary}</span>
                {status !== null && <span className="el-practices__status">{status}</span>}
              </div>
              <button
                type="button"
                className={definition.kind === primaryKind ? 'el-btn el-btn--primary' : 'el-btn'}
                disabled={disabled || loading}
                aria-label={label}
                onClick={() => onStart(definition.kind, resume)}
              >
                {action}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
