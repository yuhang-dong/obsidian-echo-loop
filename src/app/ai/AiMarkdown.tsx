import * as React from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Components } from 'react-markdown'
import { healStreamingMarkdown } from './streamingMarkdown'

interface Props {
  text: string
  streaming: boolean
}

/** A link must open outside the Obsidian WebView instead of navigating the app. */
const components: Components = {
  a({ href, children }) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={(event) => {
          event.preventDefault()
          if (href !== undefined) window.open(href, '_blank', 'noopener,noreferrer')
        }}
      >
        {children}
      </a>
    )
  },
}

/** Assistant answers are markdown; the streaming caret rides on the last block. */
export function AiMarkdown({ text, streaming }: Props) {
  return (
    <div className={`el-ai__text el-ai__text--md${streaming ? ' is-streaming' : ''}`}>
      <Markdown remarkPlugins={[remarkGfm]} components={components}>
        {healStreamingMarkdown(text, streaming)}
      </Markdown>
    </div>
  )
}
