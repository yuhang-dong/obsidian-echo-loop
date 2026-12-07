import * as React from 'react'
import { useId, useRef } from 'react'

interface Props {
  title: string
  text: string
  file: File | null
  error: string
  busy: boolean
  onTitleChange: (value: string) => void
  onTextChange: (value: string) => void
  onFileChange: (file: File | null) => void
  onSubmit: () => void
  onCancel: () => void
}

function fileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function CreateForm({
  title,
  text,
  file,
  error,
  busy,
  onTitleChange,
  onTextChange,
  onFileChange,
  onSubmit,
  onCancel,
}: Props) {
  const inputRef = useRef<HTMLInputElement | null>(null)
  const fileInputId = useId()
  const canSubmit = !busy && (text.trim() !== '' || file !== null)

  return (
    <form
      className="el-card el-create"
      onSubmit={(event) => {
        event.preventDefault()
        if (canSubmit) onSubmit()
      }}
    >
      <label className="el-field">
        <span className="el-field__label">课程标题（可选）</span>
        <input
          className="el-input"
          placeholder="留空时由模型根据内容起名"
          value={title}
          disabled={busy}
          onChange={(event) => onTitleChange(event.target.value)}
        />
      </label>

      <label className="el-field">
        <span className="el-field__label">英文文稿（可选）</span>
        <textarea
          className="el-textarea"
          placeholder="粘贴一段英文稿，或只上传音频让 Whisper 识别…"
          rows={8}
          value={text}
          disabled={busy}
          onChange={(event) => onTextChange(event.target.value)}
        />
      </label>

      <div className="el-field">
        <label className="el-field__label" htmlFor={fileInputId}>
          音频 MP3（可选）
        </label>
        <input
          ref={inputRef}
          id={fileInputId}
          className="el-input el-input--file"
          type="file"
          accept="audio/*,.mp3,.m4a,.wav,.ogg"
          disabled={busy}
          onChange={(event) => {
            onFileChange(event.target.files?.[0] ?? null)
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
                onFileChange(null)
                if (inputRef.current !== null) inputRef.current.value = ''
              }}
            >
              移除
            </button>
          </div>
        )}
      </div>

      <ul className="el-hintlist">
        <li>只有文稿：模型判断单人还是多人，再用 Kokoro 合成语音。</li>
        <li>只有音频：Whisper 识别后，模型整理句子并翻译。</li>
        <li>音频和文稿都有：以文稿为准，模型把句子对齐到音频时间戳。</li>
      </ul>

      {error !== '' && (
        <p className="el-error" role="alert">
          {error}
        </p>
      )}

      <div className="el-actions">
        <button type="submit" className="el-btn el-btn--primary" disabled={!canSubmit}>
          {busy ? '准备中…' : '开始准备课程'}
        </button>
        <button type="button" className="el-btn el-btn--ghost" disabled={busy} onClick={onCancel}>
          取消
        </button>
      </div>
    </form>
  )
}
