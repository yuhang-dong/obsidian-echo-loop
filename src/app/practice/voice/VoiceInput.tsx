import * as React from 'react'
import type { Config } from '../../../types'
import { MAX_RECORDING_SECONDS, formatSeconds } from './recorder'
import { useVoiceDictation } from './useVoiceDictation'
import { AlertIcon, CheckIcon, MicIcon, StopIcon } from './VoiceIcons'

interface Props {
  getConfig: () => Config
  disabled: boolean
  onTranscript: (text: string) => void
  onRecordStart?: () => void
}

const LEVEL_BARS = [0.45, 0.75, 1, 0.85, 0.6, 0.9, 0.5]

/**
 * Spoken answers as a compact, optional input mode. The transcript is appended
 * to the normal textarea; this component owns only recording/transcribing feedback.
 */
export function VoiceInput({ getConfig, disabled, onTranscript, onRecordStart }: Props) {
  const voice = useVoiceDictation({ getConfig, onTranscript, disabled, onRecordStart })
  if (!voice.supported) return null

  const error = voice.error !== ''
  const idle = voice.phase === 'idle' && !error && !voice.filled

  return (
    <div className="el-voice">
      {idle && (
        <div className="el-voice__idle">
          <button
            type="button"
            className="el-btn el-btn--ghost el-voice__trigger"
            disabled={disabled}
            onClick={voice.start}
          >
            <MicIcon />
            语音输入
          </button>
          <span className="el-voice__privacy" title="录音只在本机用 Whisper 转写，不会上传">
            本机转写
          </span>
          {voice.notice !== '' && (
            <span className="el-voice__notice" role="status">
              {voice.notice}
            </span>
          )}
        </div>
      )}

      {voice.phase === 'requesting' && (
        <div className="el-voice__panel">
          <div className="el-voice__head">
            <span className="el-voice__spinner" aria-hidden="true" />
            <span className="el-voice__title" role="status">
              等待麦克风权限…
            </span>
          </div>
          <p className="el-voice__foot">允许后自动开始录音；也可以直接用键盘输入。</p>
        </div>
      )}

      {voice.phase === 'recording' && (
        <div className="el-voice__panel el-voice__panel--recording">
          <div className="el-voice__head">
            <span className="el-voice__live" aria-hidden="true" />
            <span className="el-voice__title" role="status">
              正在听…
            </span>
            <span className="el-voice__timer" aria-hidden="true">
              {formatSeconds(voice.seconds)} / {formatSeconds(MAX_RECORDING_SECONDS)}
            </span>
            <button type="button" className="el-btn el-voice__stop" onClick={voice.stop}>
              <StopIcon />
              停止
            </button>
          </div>
          <div className="el-voice__levels" aria-hidden="true">
            {LEVEL_BARS.map((factor, index) => (
              <span
                key={index}
                className="el-voice__level"
                style={{ height: `${3 + voice.level * 20 * factor}px` }}
              />
            ))}
          </div>
          <p className="el-voice__foot">只在本机转写，不会上传</p>
        </div>
      )}

      {voice.phase === 'transcribing' && (
        <div className="el-voice__panel">
          <div className="el-voice__head">
            <span className="el-voice__spinner" aria-hidden="true" />
            <span className="el-voice__title" role="status">
              {voice.stage === 'transcribing' ? '正在转写…' : '正在加载 Whisper 模型…'}
            </span>
            <button type="button" className="el-btn el-btn--ghost" onClick={voice.cancel}>
              取消
            </button>
          </div>
          {voice.progress !== null && (
            <div
              className="el-voice__bar"
              role="progressbar"
              aria-label="Whisper 模型下载进度"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(voice.progress)}
            >
              <span style={{ width: `${voice.progress}%` }} />
            </div>
          )}
          <p className="el-voice__foot">
            {voice.progress !== null
              ? `首次使用，正在下载模型 ${Math.round(voice.progress)}%`
              : '只在本机转写，不会上传'}
          </p>
        </div>
      )}

      {voice.filled && voice.phase === 'idle' && !error && (
        <div className="el-voice__done" role="status">
          <CheckIcon />
          <span>已写入答案，可修改后检查</span>
          <button type="button" className="el-btn el-btn--ghost" onClick={voice.start}>
            再录一段
          </button>
        </div>
      )}

      {error && (
        <div className="el-voice__panel el-voice__panel--error" role="alert">
          <div className="el-voice__head">
            <AlertIcon />
            <span className="el-voice__title">语音输入没有完成</span>
            <button type="button" className="el-btn" onClick={voice.start}>
              重试
            </button>
          </div>
          <p className="el-voice__error">{voice.error}</p>
        </div>
      )}
    </div>
  )
}
