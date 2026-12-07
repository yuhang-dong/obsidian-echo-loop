import * as React from 'react'
import type { CreateProgress } from './types'
import { stageLabel } from './types'

interface Props {
  progress: CreateProgress
}

/**
 * Long operations are named and quantified where possible. A determinate bar
 * is used for model downloads and synthesis counts; everything else stays
 * indeterminate so the page never pretends to know more than it does.
 */
export function ProcessingView({ progress }: Props) {
  const fromCount =
    progress.current !== undefined && progress.total !== undefined && progress.total > 0
      ? Math.round((progress.current / progress.total) * 100)
      : undefined
  const percent = progress.percent ?? fromCount
  const determinate = percent !== undefined

  return (
    <section className="el-card el-process" aria-live="polite">
      <p className="el-process__stage">{stageLabel(progress.stage)}</p>
      <p className="el-process__message">{progress.message}</p>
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
        首次使用需要下载语音模型，识别和合成可能需要几分钟；请保持此页面打开。
      </p>
    </section>
  )
}
