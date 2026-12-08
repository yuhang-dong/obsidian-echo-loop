import * as React from 'react'
import { useEffect, useState } from 'react'
import type { RefObject } from 'react'

interface Props {
  hasKey: boolean
  streaming: boolean
  inputRef: RefObject<HTMLTextAreaElement>
  onSend: (text: string) => void
  onStop: () => void
}

/** Grows with the text up to five lines, then scrolls. */
const MAX_INPUT_HEIGHT = 120

export function AiComposer({ hasKey, streaming, inputRef, onSend, onStop }: Props) {
  const [value, setValue] = useState('')
  const canSend = hasKey && !streaming && value.trim() !== ''

  useEffect(() => {
    const input = inputRef.current
    if (input === null) return
    input.style.height = 'auto'
    input.style.height = `${Math.min(input.scrollHeight, MAX_INPUT_HEIGHT)}px`
  }, [value, inputRef])

  const submit = () => {
    if (!canSend) return
    onSend(value.trim())
    setValue('')
    inputRef.current?.focus()
  }

  return (
    <div className="el-ai__composer">
      <textarea
        ref={inputRef}
        className="el-ai__input"
        rows={1}
        value={value}
        disabled={!hasKey}
        placeholder={hasKey ? '问点什么…' : '先在设置里填 API key'}
        aria-label="给小EI发消息"
        enterKeyHint="send"
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
          event.preventDefault()
          submit()
        }}
      />
      {streaming ? (
        <button type="button" className="el-ai__send" onClick={onStop}>
          停止
        </button>
      ) : (
        <button type="button" className="el-ai__send" disabled={!canSend} onClick={submit}>
          发送
        </button>
      )}
    </div>
  )
}
