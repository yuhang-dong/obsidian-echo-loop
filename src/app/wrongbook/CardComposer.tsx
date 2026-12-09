import * as React from 'react'
import { useEffect, useRef, useState } from 'react'

interface Props {
  onSubmit: (content: string) => Promise<boolean>
  onCancel: () => void
}

/** The temporary way in: paste a sentence, get a card. Capture at the error
    site is a separate design; this keeps the board usable meanwhile. */
export function CardComposer({ onSubmit, onCancel }: Props) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLTextAreaElement>(null)
  const canSubmit = text.trim() !== '' && !busy

  useEffect(() => {
    input.current?.focus()
  }, [])

  const submit = async (): Promise<void> => {
    if (!canSubmit) return
    setBusy(true)
    try {
      if (await onSubmit(text)) setText('')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="el-wrongboard__composer"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <label className="el-field">
        <span className="el-field__label">贴一张</span>
        <textarea
          ref={input}
          className="el-textarea"
          rows={4}
          value={text}
          disabled={busy}
          placeholder="原句、我写的、错在哪，随便写；markdown 也行。"
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              void submit()
            }
          }}
        />
      </label>
      <p className="el-hint">⌘/Ctrl + Enter 贴上。写什么都不会被解析，正文原样留着。</p>
      <div className="el-actions">
        <button type="submit" className="el-btn el-btn--primary" disabled={!canSubmit}>
          贴到板上
        </button>
        <button type="button" className="el-btn el-btn--ghost" onClick={onCancel}>
          取消
        </button>
      </div>
    </form>
  )
}
