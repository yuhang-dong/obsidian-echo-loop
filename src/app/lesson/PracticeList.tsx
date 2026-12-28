import * as React from 'react'
import type { Lesson, PracticeKind, PracticeRun, PracticeState } from '../../types'
import { practiceOptions } from '../../core/practice/catalog'
import type { PracticeOption } from '../../core/practice/catalog'
import type { PracticeProgress } from '../../core/practice/progress'
import { resumableRun } from '../../core/practice/runs'

interface Props {
  lesson: Lesson
  summaries: PracticeProgress[] | null
  state: PracticeState | null
  failed: boolean
  onStart: (kind: PracticeKind, resume: PracticeRun | null) => void
}

interface Mode {
  option: PracticeOption
  summary: PracticeProgress | undefined
  resume: PracticeRun | null
  completed: number
  disabled: boolean
  ratio: number
  /** One-off model sessions hide a coverage bar that never advances. */
  tracked: boolean
}

/**
 * One card per practice mode, all the same shape: name, state, progress, what
 * it does, one action. The emphasised card is the one you can continue or the
 * one you have practised least — never the first mode in some hard-coded order.
 * Unavailable modes stay visible with the reason, so the learner knows what to
 * add rather than wondering why the option disappeared.
 */
export function PracticeList({ lesson, summaries, state, failed, onStart }: Props) {
  const loading = state === null && !failed

  const modes: Mode[] = practiceOptions(lesson).map((option) => {
    const tracked = option.definition.tracksProgress
    const summary = tracked
      ? summaries?.find((item) => item.kind === option.definition.kind)
      : undefined
    const total = summary?.total ?? 0
    const attempted = summary?.attempted ?? 0
    return {
      option,
      summary,
      resume:
        tracked && state !== null
          ? resumableRun(state.runs, option.definition.kind, lesson.sentences)
          : null,
      completed: tracked ? (state?.completed[option.definition.kind] ?? 0) : 0,
      disabled: option.blockedReason !== null,
      ratio: total === 0 ? 0 : attempted / total,
      tracked,
    }
  })

  // Emphasis follows state, not identity: a resumable run first, otherwise the
  // mode with the least coverage — and nobody when no mode has been practised
  // yet, so a fresh lesson gives no mode extra emphasis.
  const running = modes.find((mode) => !mode.disabled && mode.resume !== null)
  const practised = modes.filter(
    (mode) => mode.tracked && !mode.disabled && (mode.summary?.attempted ?? 0) > 0,
  )
  const weakest =
    running === undefined && practised.length > 0
      ? [...practised].sort((a, b) => a.ratio - b.ratio)[0]
      : undefined
  const primaryKind = running?.option.definition.kind ?? weakest?.option.definition.kind ?? null

  const statusOf = (mode: Mode): string | null => {
    if (mode.option.blockedReason !== null) return mode.option.blockedReason
    if (!mode.tracked) return null
    if (failed) return null
    if (mode.resume !== null) {
      return `继续上次：第 ${mode.resume.cursor + 1} / ${lesson.sentences.length} 句`
    }
    if ((mode.summary?.attempted ?? 0) > 0) {
      return `已练 ${mode.summary?.attempted} / ${mode.summary?.total} 句`
    }
    return '还没开始'
  }

  const metaOf = (mode: Mode): string | null => {
    if (!mode.tracked) return null
    const summary = mode.summary
    if (summary === undefined) return null
    if (summary.lastAccuracy !== undefined) {
      return `上次 ${Math.round(summary.lastAccuracy * 100)}%`
    }
    if (summary.lastVerdict !== undefined) {
      return summary.lastVerdict === 'pass' ? '上次通过' : '上次需修改'
    }
    return null
  }

  return (
    <section className="el-practices" aria-labelledby="el-practices-title">
      <h2 className="el-practices__title" id="el-practices-title">
        练习方式
      </h2>
      {failed && <p className="el-hint">练习进度暂时不可用，不影响开始练习。</p>}
      <ul className="el-practices__list">
        {modes.map((mode) => {
          const { definition } = mode.option
          const emphasised = definition.kind === primaryKind
          const practised = (mode.summary?.attempted ?? 0) > 0
          const action =
            !mode.tracked
              ? `开始${definition.label}`
              : mode.resume !== null
                ? `继续${definition.label}`
                : practised
                  ? '再练一次'
                  : `开始${definition.label}`
          const label =
            mode.resume !== null
              ? `继续${definition.label}练习，第 ${mode.resume.cursor + 1} 句`
              : `${practised ? '重新开始' : '开始'}${definition.label}练习`
          const status = statusOf(mode)
          const meta = metaOf(mode)
          const percent = Math.round(mode.ratio * 100)

          return (
            <li
              key={definition.kind}
              className={`el-card el-practices__item${emphasised ? ' is-active' : ''}${mode.disabled ? ' is-disabled' : ''}`}
            >
              <div className="el-practices__head">
                <span className="el-practices__name-row">
                  <span className="el-practices__name">{definition.label}</span>
                  {mode.completed > 0 && (
                    <span
                      className="el-practices__count"
                      title="走到最后一句即算一次；跳过的句子只影响「已练」句数"
                    >
                      完成 {mode.completed} 次
                    </span>
                  )}
                </span>
                {meta !== null && <span className="el-practices__meta">{meta}</span>}
              </div>

              {status !== null && <span className="el-practices__status">{status}</span>}

              {mode.tracked && (
                <span
                  className="el-practices__bar"
                  role="progressbar"
                  aria-label={`${definition.label}覆盖度`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={percent}
                >
                  <span className="el-practices__bar-fill" style={{ width: `${percent}%` }} />
                </span>
              )}

              <span className="el-practices__summary">{definition.summary}</span>

              <div className="el-practices__actions">
                <button
                  type="button"
                  className={emphasised ? 'el-btn el-btn--primary' : 'el-btn'}
                  disabled={mode.disabled || (loading && mode.tracked)}
                  aria-label={label}
                  onClick={() => onStart(definition.kind, mode.resume)}
                >
                  {action}
                </button>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
