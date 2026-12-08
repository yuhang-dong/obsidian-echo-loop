import * as React from 'react'
import type { Config } from '../../types'
import { VoiceInput } from './voice/VoiceInput'

interface Props {
  value: string
  /** A checked or revealed answer stays editable; only Enter changes meaning. */
  checked: boolean
  inputRef: React.RefObject<HTMLTextAreaElement>
  index: number
  getConfig: () => Config
  onChange: (value: string) => void
  onCheck: () => void
  onReveal: () => void
  onTranscript: (text: string) => void
  onRecordStart?: () => void
}

/** The answer box plus its optional local Whisper input. */
export function DictationAnswer({
  value,
  checked,
  inputRef,
  index,
  getConfig,
  onChange,
  onCheck,
  onReveal,
  onTranscript,
  onRecordStart,
}: Props) {
  return (
    <>
      <div className="el-field">
        <div className="el-answer__head">
          <label className="el-field__label" htmlFor={`el-answer-${index}`}>
            输入你听到的句子
          </label>
          {!checked && (
            <button
              type="button"
              className="el-btn el-btn--ghost el-answer__reveal"
              onClick={onReveal}
            >
              看答案
            </button>
          )}
        </div>
        <textarea
          ref={inputRef}
          id={`el-answer-${index}`}
          className="el-textarea el-answer"
          rows={3}
          placeholder="忽略大小写和标点"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault()
              onCheck()
            }
          }}
        />
      </div>

      <VoiceInput
        key={index}
        getConfig={getConfig}
        disabled={false}
        onTranscript={onTranscript}
        onRecordStart={onRecordStart}
      />

      <p className="el-hint">
        {checked
          ? '可以继续修改，再检查一次；Enter 直接检查。'
          : 'Enter 检查，Shift + Enter 换行；检查后仍可修改重试。'}
      </p>
    </>
  )
}
