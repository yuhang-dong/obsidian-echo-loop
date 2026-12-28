import * as React from 'react'
import { useEffect } from 'react'
import type { RefObject } from 'react'

interface Props {
  value: string
  checking: boolean
  busy: boolean
  inputRef: RefObject<HTMLTextAreaElement>
  onChange: (value: string) => void
  onSubmit: () => void
}

const MEASURING = 'is-measuring'

/** The chat input: Enter sends, Shift+Enter makes a new line, IME is respected. */
export function DiscussComposer({
  value,
  checking,
  busy,
  inputRef,
  onChange,
  onSubmit,
}: Props) {
  const canSend = !checking && !busy && value.trim() !== ''

  useEffect(() => {
    const input = inputRef.current
    if (input === null) return
    input.classList.add(MEASURING)
    const height = input.scrollHeight
    input.classList.remove(MEASURING)
    input.setCssProps({ '--el-chat-input-height': `${height}px` })
  }, [value, inputRef])

  const submit = () => {
    if (!canSend) return
    onSubmit()
    inputRef.current?.focus()
  }

  return (
    <div className="el-chat__composer">
      <textarea
        ref={inputRef}
        className="el-chat__input"
        rows={1}
        maxLength={1000}
        value={value}
        placeholder="用英文回一句…"
        aria-label="回复小EI"
        enterKeyHint="send"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
          event.preventDefault()
          submit()
        }}
      />
      <button type="button" className="el-chat__send" disabled={!canSend} onClick={submit}>
        {checking ? '检查中…' : busy ? '等待回复' : '发送'}
      </button>
    </div>
  )
}
