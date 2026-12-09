import * as React from 'react'
import { Markdown } from '../Markdown'
import { healStreamingMarkdown } from './streamingMarkdown'

interface Props {
  text: string
  /** The streaming caret rides on the last block; see ai-thread.css. */
  streaming: boolean
}

/** Assistant answers are markdown, healed while the stream is still open. */
export function AiMarkdown({ text, streaming }: Props) {
  return (
    <Markdown
      text={healStreamingMarkdown(text, streaming)}
      className={`el-ai__text${streaming ? ' is-streaming' : ''}`}
    />
  )
}
