import * as React from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Components } from 'react-markdown'

interface Props {
  /** The markdown source; it is never rewritten. */
  text: string
  /** Extra block classes, e.g. the surrounding surface's own typography. */
  className?: string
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

/** Shared markdown surface: assistant answers, wrong-answer cards. */
export function Markdown({ text, className }: Props) {
  return (
    <div className={className === undefined ? 'el-md' : `el-md ${className}`}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {text}
      </ReactMarkdown>
    </div>
  )
}
