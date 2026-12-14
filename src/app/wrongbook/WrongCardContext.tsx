import * as React from 'react'
import { useState } from 'react'
import { Markdown } from '../Markdown'

interface Props {
  /** Opaque markdown from the whiteboard; shown only when asked for. */
  content: string
}

/** The original card stays one click away, without parsing its body. */
export function WrongCardContext({ content }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <div className="el-learn-context">
      <button
        type="button"
        className="el-learn-context__toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <span>原错题</span>
        <span className="el-learn-context__action">{open ? '收起' : '查看'}</span>
      </button>
      {open && (
        <div className="el-learn-context__body">
          <Markdown text={content} />
        </div>
      )}
    </div>
  )
}
