import * as React from 'react'
import { useId } from 'react'

interface Props {
  value: string
  disabled: boolean
  placeholder: string
  /** A correction question edits its own stem, so the label names that job. */
  label?: string
  onChange: (value: string) => void
  onCheck: () => void
}

/** Typed answer for fill, translation, correction and dictation questions. */
export function WrongQuestionInput({
  value,
  disabled,
  placeholder,
  label = '你的答案',
  onChange,
  onCheck,
}: Props) {
  const id = useId()
  return (
    <div className="el-learn-answer">
      <label className="el-field__label" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        className="el-textarea el-learn-answer__input"
        rows={2}
        value={value}
        disabled={disabled}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
            event.preventDefault()
            onCheck()
          }
        }}
      />
      <p className="el-hint el-learn-answer__hint">⌘/Ctrl + Enter 检查</p>
    </div>
  )
}
