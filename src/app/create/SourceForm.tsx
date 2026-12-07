import * as React from 'react'

interface Props {
  title: string
  text: string
  textHint?: string
  error: string
  busy: boolean
  submitLabel: string
  canSubmit: boolean
  onTitleChange: (value: string) => void
  onTextChange: (value: string) => void
  onSubmit: () => void
  onCancel: () => void
  /** The audio field: create uses a bare picker, edit adds the current file. */
  children: React.ReactNode
}

/**
 * Shared source form for creating and re-generating a lesson: title, script,
 * audio slot, the three input modes, and the submit/cancel row.
 */
export function SourceForm({
  title,
  text,
  textHint,
  error,
  busy,
  submitLabel,
  canSubmit,
  onTitleChange,
  onTextChange,
  onSubmit,
  onCancel,
  children,
}: Props) {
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

      {textHint !== undefined && <p className="el-hint el-create__hint">{textHint}</p>}

      {children}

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
          {busy ? '准备中…' : submitLabel}
        </button>
        <button type="button" className="el-btn el-btn--ghost" disabled={busy} onClick={onCancel}>
          取消
        </button>
      </div>
    </form>
  )
}
