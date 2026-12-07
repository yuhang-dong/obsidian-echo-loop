import * as React from 'react'
import { useEffect, useState } from 'react'
import type { CreateProgress } from './types'
import { stageLabel } from './types'

interface Props {
  progress: CreateProgress
  onCancel?: () => void
}

/**
 * Long operations are named and quantified where possible. A determinate bar
 * is used for model downloads and synthesis counts; everything else stays
 * indeterminate so the page never pretends to know more than it does. The
 * elapsed clock is the only feedback during a single long inference, and
 * cancellation terminates the worker instead of waiting it out.
 */
export function ProcessingView({ progress, onCancel }: Props) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const started = Date.now()
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  const fromCount =
    progress.current !== undefined && progress.total !== undefined && progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : undefined
  const percent = progress.percent ?? fromCount
  const determinate = percent !== undefined
  const clock = `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`

  return (
    <section className="el-card el-process" aria-live="polite">
      <p className="el-process__stage">
        {stageLabel(progress.stage)}
        <span className="el-process__elapsed" aria-hidden="true">
          {' · 已用 '}
          {clock}
        </span>
      </p>
      <p className="el-process__message">{progress.message}</p>
      {progress.notice !== undefined && (
        <p className="el-process__notice">{progress.notice}</p>
      )}
      <div
        className="el-progressbar"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={determinate ? Math.round(percent) : undefined}
        aria-label={stageLabel(progress.stage)}
      >
        <div
          className={
            determinate ? 'el-progressbar__fill' : 'el-progressbar__fill is-indeterminate'
          }
          style={determinate ? { width: `${Math.max(0, Math.min(100, percent))}%` } : undefined}
        />
      </div>
      <p className="el-hint">
        首次使用需要下载语音模型；Medium / Large 在 CPU 上处理长音频可能要数十分钟。请保持页面打开，或取消后换小模型。
      </p>
      {onCancel !== undefined && (
        <div className="el-process__actions">
          <button type="button" className="el-btn el-btn--ghost" onClick={onCancel}>
            取消处理
          </button>
        </div>
      )}
    </section>
  )
}
