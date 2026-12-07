import * as React from 'react'
import type { Sentence } from '../../types'

interface Props {
  index: number
  sentence: Sentence
  hasAudio: boolean
  playing: boolean
  onPlay: () => void
}

/** Read-only lesson row: text is content, play is a separate secondary action. */
export function LessonSentence({ index, sentence, hasAudio, playing, onPlay }: Props) {
  const badge =
    sentence.speaker !== undefined && sentence.speaker !== ''
      ? sentence.voice !== undefined
        ? `${sentence.speaker} · ${sentence.voice}`
        : sentence.speaker
      : sentence.voice

  return (
    <li className={`el-card el-study__row${playing ? ' is-playing' : ''}`}>
      <div className="el-study__head">
        <span className="el-study__index">{index + 1}</span>
        {hasAudio && (
          <button
            type="button"
            className="el-play el-play--small"
            aria-pressed={playing}
            aria-label={`第 ${index + 1} 句${playing ? '暂停' : '播放'}`}
            onClick={onPlay}
          >
            {playing ? '暂停' : '▶ 播放'}
          </button>
        )}
        {hasAudio && (
          <span className="el-meta">
            {sentence.start.toFixed(2)}–{sentence.end.toFixed(2)} 秒
          </span>
        )}
        {badge !== undefined && badge !== '' && <span className="el-badge">{badge}</span>}
      </div>

      <p className="el-study__en">{sentence.en}</p>
      {sentence.zh !== '' && <p className="el-study__zh">{sentence.zh}</p>}
    </li>
  )
}
