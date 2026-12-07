import * as React from 'react'
import type { Config } from '../../types'
import { VoiceInput } from './voice/VoiceInput'

interface Props {
  value: string
  locked: boolean
  inputRef: React.RefObject<HTMLTextAreaElement | null>
  index: number
  getConfig: () => Config
  onChange: (value: string) => void
  onCheck: () => void
  onTranscript: (text: string) => void
  onRecordStart?: () => void
}

/** The answer box plus its optional local Whisper input. */
export function DictationAnswer({
  value,
  locked,
  inputRef,
  index,
  getConfig,
  onChange,
  onCheck,
  onTranscript,
  onRecordStart,
}: Props) {
  return (
    <>
      <label className="el-field">
        <span className="el-field__label">输入你听到的句子</span>
        <textarea
          ref={inputRef}
          className="el-textarea el-answer"
          rows={3}
          placeholder="忽略大小写和标点"
          value={value}
          disabled={locked}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              if (!locked) onCheck()
            }
          }}
        />
      </label>

      {!locked && (
        <VoiceInput
          key={index}
          getConfig={getConfig}
          disabled={locked}
          onTranscript={onTranscript}
          onRecordStart={onRecordStart}
        />
      )}

      <p className="el-hint">
        {locked ? '已提交，点击下面的按钮继续。' : 'Enter 检查，Shift + Enter 换行；忽略大小写和标点。'}
      </p>
    </>
  )
}
