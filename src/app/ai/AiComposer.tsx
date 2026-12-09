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

/** Applied while the field is collapsed so it can shrink again. */
const MEASURING = 'is-measuring'

export function AiComposer({ hasKey, streaming, inputRef, onSend, onStop }: Props) {
  const [value, setValue] = useState('')
  const canSend = hasKey && !streaming && value.trim() !== ''

  useEffect(() => {
    const input = inputRef.current
    if (input === null) return
    // The height has to be measured, so it cannot live in styles.css. Collapse
    // through a class, then publish the result as a custom property with
    // Obsidian's setter: the review forbids writing inline declarations here.
    input.classList.add(MEASURING)
    const height = input.scrollHeight
    input.classList.remove(MEASURING)
    input.setCssProps({ '--el-ai-input-height': `${height}px` })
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
