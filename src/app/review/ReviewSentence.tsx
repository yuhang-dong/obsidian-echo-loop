import * as React from 'react'
import type { Sentence } from '../../types'
import type { Waveform } from '../../core/audio/waveform'
import { TimeField } from './TimeField'
import { WaveformTrim } from './WaveformTrim'
import { isTimeValid } from './timeValid'

interface Props {
  index: number
  sentence: Sentence
  duration: number
  waveform: Waveform
  playing: boolean
  active: boolean
  getPlayhead: () => number
  onChange: (patch: Partial<Sentence>) => void
  onPlay: () => void
  onToggleActive: () => void
}

export function ReviewSentence({
  index,
  sentence,
  duration,
  waveform,
  playing,
  active,
  getPlayhead,
  onChange,
  onPlay,
  onToggleActive,
}: Props) {
  const valid = isTimeValid(sentence, duration)
  const badge =
    sentence.speaker !== undefined && sentence.speaker !== ''
      ? sentence.voice !== undefined
        ? `${sentence.speaker} · ${sentence.voice}`
        : sentence.speaker
      : sentence.voice

  return (
    <li className="el-card el-review__sentence">
      <div className="el-review__head">
        <span className="el-review__index">第 {index + 1} 句</span>
        {badge !== undefined && badge !== '' && <span className="el-badge">{badge}</span>}
      </div>

      <div className="el-review__actions-row">
        <button
          type="button"
          className="el-play el-play--small"
          disabled={!valid && !playing}
          aria-pressed={playing}
          aria-label={`第 ${index + 1} 句${playing ? '暂停' : '播放'}`}
          onClick={onPlay}
        >
          {playing ? '暂停' : '▶ 播放'}
        </button>
        <span className="el-review__range">
          {sentence.start.toFixed(2)}–{sentence.end.toFixed(2)} 秒
        </span>
        <button
          type="button"
          className="el-btn el-btn--ghost"
          aria-expanded={active}
          onClick={onToggleActive}
        >
          {active ? '收起调整' : '调整时间'}
        </button>
      </div>

      {active && (
        <>
          <WaveformTrim
            index={index}
            waveform={waveform}
            duration={duration}
            start={sentence.start}
            end={sentence.end}
            playing={playing}
            getPlayhead={getPlayhead}
            onChange={onChange}
          />
          <details className="el-trim__precise">
            <summary>精确值（秒）</summary>
            <div className="el-time-row">
              <TimeField
                label="起点"
                value={sentence.start}
                max={duration}
                onCommit={(value) => onChange({ start: value })}
              />
              <TimeField
                label="终点"
                value={sentence.end}
                max={duration}
                onCommit={(value) => onChange({ end: value })}
              />
            </div>
          </details>
        </>
      )}

      <label className="el-field">
        <span className="el-field__label">英文</span>
        <textarea
          className="el-textarea"
          rows={2}
          value={sentence.en}
          aria-label={`第 ${index + 1} 句英文`}
          onChange={(event) => onChange({ en: event.target.value })}
        />
      </label>

      <label className="el-field">
        <span className="el-field__label">中文翻译</span>
        <textarea
          className="el-textarea"
          rows={2}
          value={sentence.zh}
          placeholder="补充或修改中文翻译"
          aria-label={`第 ${index + 1} 句中文`}
          onChange={(event) => onChange({ zh: event.target.value })}
        />
      </label>

      {!valid && (
        <p className="el-error" role="alert">
          时间戳无效：终点需要大于起点，且不超过音频时长。
        </p>
      )}
    </li>
  )
}
