import * as React from 'react'
import { useEffect } from 'react'
import type { MutableRefObject } from 'react'
import { useBubbleDrag } from './useBubbleDrag'
import type { BubbleOffset } from './bubbleDrag'

interface Props {
  buttonRef: MutableRefObject<HTMLButtonElement | null>
  /** Move away from the CSS corner; kept by the host for this session only. */
  offset: BubbleOffset
  onOffsetChange: (offset: BubbleOffset) => void
  onClick: () => void
}

/**
 * The launcher reuses the app mark (a speech bubble with three sound bars) as
 * a filled, juicy button: gradient body, echo rings, and bars that bounce on
 * hover. The name lives in the tooltip and the panel header, not on the button.
 *
 * It can be dragged out of the way of the lesson text. The offset is written
 * as two custom properties on the element itself, which keeps the CSS corner
 * (safe area, practice row) in charge of the default position.
 */
export function AiBubble({ buttonRef, offset, onOffsetChange, onClick }: Props) {
  const { dragging, handlers } = useBubbleDrag(buttonRef, {
    offset,
    onOffsetChange,
    onActivate: onClick,
  })

  useEffect(() => {
    const element = buttonRef.current
    if (element === null) return
    element.setCssProps({
      '--el-ai-dx': `${offset.x}px`,
      '--el-ai-dy': `${offset.y}px`,
    })
  }, [buttonRef, offset.x, offset.y])

  return (
    <button
      ref={buttonRef}
      type="button"
      className={`el-ai__bubble${dragging ? ' is-dragging' : ''}`}
      aria-label="打开小EI"
      title="小EI · 拖动可移动，Shift + 方向键微调"
      {...handlers}
    >
      <svg className="el-ai__mark" viewBox="10 12 80 74" width="30" height="28" aria-hidden="true" focusable="false">
        <path
          d="M50 14c-21 0-38 13-38 29 0 11 7 20 18 25l-4 15 16-9c2 .3 5 .5 8 .5 21 0 38-13 38-29S71 14 50 14z"
          fill="currentColor"
        />
        <g fill="none" stroke="var(--interactive-accent)" strokeWidth="8.33" strokeLinecap="round">
          <path className="el-ai__bar el-ai__bar--1" d="M36 42v12" />
          <path className="el-ai__bar el-ai__bar--2" d="M50 34v28" />
          <path className="el-ai__bar el-ai__bar--3" d="M64 40v16" />
        </g>
      </svg>
    </button>
  )
}
