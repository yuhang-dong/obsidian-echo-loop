import * as React from 'react'
import type { Config } from '../../types'
import { useQuestionAudio } from './useQuestionAudio'

interface Props {
  /** The English sentence the model chose for this listening question. */
  text: string
  getConfig: () => Config
}

const BAR_COUNT = 18

/** Local Kokoro playback for one listening question; retry stays in place. */
export function WrongAudioPlayer({ text, getConfig }: Props) {
  const audio = useQuestionAudio(text, getConfig)
  return (
    <div className="el-learn-audio">
      <div className="el-learn-audio__row">
        <button
          type="button"
          className="el-learn-audio__play"
          aria-label="播放听力"
          disabled={audio.loading}
          onClick={audio.play}
        >
          <span aria-hidden="true">{audio.loading ? '…' : '▶'}</span>
        </button>
        <span className="el-learn-audio__wave" aria-hidden="true">
          {Array.from({ length: BAR_COUNT }, (_, index) => (
            <span key={index} className="el-learn-audio__bar" />
          ))}
        </span>
        <span className="el-learn-audio__label">
          <strong>{audio.loading ? '正在准备音频…' : '点击播放'}</strong>
          <span>可重复播放</span>
        </span>
      </div>
      {audio.error !== '' && (
        <p className="el-error el-learn-audio__error" role="alert">
          <span>音频没播出来：{audio.error}</span>
          <button type="button" className="el-btn el-btn--ghost" onClick={audio.play}>
            重试
          </button>
        </p>
      )}
      <audio ref={audio.audioRef} src={audio.url === '' ? undefined : audio.url} preload="auto" />
    </div>
  )
}
