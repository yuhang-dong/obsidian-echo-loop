import * as React from 'react'
import type { AskMessage } from '../../platform/ai/ask'
import { AiMarkdown } from './AiMarkdown'
import { messageText } from './messageText'

interface Props {
  message: AskMessage
  /** The last assistant message owns the caret while the stream is open. */
  streaming: boolean
}

export function AiMessage({ message, streaming }: Props) {
  const text = messageText(message)
  if (text === '') return null

  return (
    <li className={`el-ai__msg el-ai__msg--${message.role}`}>
      {message.role === 'assistant' ? (
        <AiMarkdown text={text} streaming={streaming} />
      ) : (
        <p className="el-ai__text">{text}</p>
      )}
    </li>
  )
}
