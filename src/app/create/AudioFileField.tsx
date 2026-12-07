import * as React from 'react'
import { useId, useRef } from 'react'

interface Props {
  file: File | null
  busy: boolean
  label: string
  /** The already stored audio, shown until a replacement is picked. */
  current?: React.ReactNode
  onChange: (file: File | null) => void
}

function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/** File picker plus the selected file, used for new and replacement audio. */
export function AudioFileField({ file, busy, label, current, onChange }: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const inputId = useId()

  return (
    <div className="el-field">
      <label className="el-field__label" htmlFor={inputId}>
        {label}
      </label>
      {file === null && current}
      <input
        ref={inputRef}
        id={inputId}
        className="el-input el-input--file"
        type="file"
        accept="audio/*,.mp3,.m4a,.wav,.ogg"
        disabled={busy}
        onChange={(event) => {
          onChange(event.target.files?.[0] ?? null)
        }}
      />
      {file !== null && (
        <div className="el-file">
          <span className="el-file__name">{file.name}</span>
          <span className="el-file__meta">{fileSize(file.size)}</span>
          <button
            type="button"
            className="el-btn el-btn--ghost"
            disabled={busy}
            onClick={() => {
              onChange(null)
              if (inputRef.current !== null) inputRef.current.value = ''
            }}
          >
            移除
          </button>
        </div>
      )}
    </div>
  )
}
