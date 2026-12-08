import * as React from 'react'
import { PLAYBACK_RATES } from '../../core/practice/dictation'

interface Props {
  value: number
  onChange: (rate: number) => void
}

function label(rate: number): string {
  return `${rate}×`
}

/** Sentence speed is a practice preference, so it is shared and persisted. */
export function SpeedControl({ value, onChange }: Props) {
  return (
    <div className="el-speed" role="group" aria-label="本句播放速度">
      <span className="el-speed__label">语速</span>
      {PLAYBACK_RATES.map((rate) => (
        <button
          key={rate}
          type="button"
          className={`el-speed__option${rate === value ? ' is-active' : ''}`}
          aria-pressed={rate === value}
          onClick={() => onChange(rate)}
        >
          {label(rate)}
        </button>
      ))}
    </div>
  )
}
