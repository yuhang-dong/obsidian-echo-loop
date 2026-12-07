import * as React from 'react'
import type { TrimHandleKind } from './waveformView'

interface Props {
  kind: TrimHandleKind
  label: string
  value: number
  min: number
  max: number
  left: number
  active: boolean
  handleRef: React.RefObject<HTMLDivElement | null>
  onKeyDown: (event: React.KeyboardEvent<HTMLDivElement>) => void
}

/** One focusable slider thumb drawn over the waveform. */
export function TrimHandle({
  kind,
  label,
  value,
  min,
  max,
  left,
  active,
  handleRef,
  onKeyDown,
}: Props) {
  return (
    <div
      ref={handleRef}
      className={`el-trim__handle el-trim__handle--${kind}${active ? ' is-active' : ''}`}
      style={{ left: `${left}%` }}
      role="slider"
      tabIndex={0}
      aria-orientation="horizontal"
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={`${value.toFixed(2)} 秒`}
      onKeyDown={onKeyDown}
    >
      <span className="el-trim__grip" aria-hidden="true" />
    </div>
  )
}
