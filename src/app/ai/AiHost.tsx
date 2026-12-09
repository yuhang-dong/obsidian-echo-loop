import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Config } from '../../types'
import { useHasApiKey } from '../setup/useHasApiKey'
import { AiBubble } from './AiBubble'
import { AiPanel } from './AiPanel'
import { clampOffset } from './bubbleDrag'
import type { BubbleOffset } from './bubbleDrag'
import { readBubbleFrame, readBubbleViewport } from './bubbleDom'

interface Props {
  getConfig: () => Config
  getApiKey: () => string
  subscribeApiKey: (listener: () => void) => () => void
  openSettings: () => void
  /** The practice page has a sticky action row above the navbar. */
  raised?: boolean
}

/**
 * Owns the open state so the panel can stay mounted and keep the thread, and
 * owns the launcher offset so closing the panel does not move it. The offset
 * is intentionally session-only.
 */
export function AiHost({ getConfig, getApiKey, subscribeApiKey, openSettings, raised }: Props) {
  const [open, setOpen] = useState(false)
  const [offset, setOffset] = useState<BubbleOffset>({ x: 0, y: 0 })
  const bubbleRef = useRef<HTMLButtonElement | null>(null)
  const offsetRef = useRef(offset)
  const wasOpen = useRef(false)
  const hasKey = useHasApiKey(getApiKey, subscribeApiKey)

  useEffect(() => {
    offsetRef.current = offset
  }, [offset])

  useEffect(() => {
    if (open) {
      wasOpen.current = true
      return
    }
    if (!wasOpen.current) return
    wasOpen.current = false
    bubbleRef.current?.focus()
  }, [open])

  // A rotation or a resized leaf must not leave the launcher half off screen.
  useEffect(() => {
    const view = bubbleRef.current?.ownerDocument.defaultView ?? activeWindow
    const reclamp = (): void => {
      const bubble = bubbleRef.current
      if (bubble === null) return
      const current = offsetRef.current
      const next = clampOffset(
        current,
        readBubbleFrame(bubble, current),
        readBubbleViewport(bubble),
      )
      if (next.x === current.x && next.y === current.y) return
      offsetRef.current = next
      setOffset(next)
    }
    view.addEventListener('resize', reclamp)
    view.visualViewport?.addEventListener('resize', reclamp)
    return () => {
      view.removeEventListener('resize', reclamp)
      view.visualViewport?.removeEventListener('resize', reclamp)
    }
  }, [])

  // Obsidian's `.workspace-leaf { contain: strict }` makes fixed descendants
  // position against the leaf instead of the viewport; that leaf already ends
  // above the keyboard, so a bottom offset would apply the keyboard twice.
  return createPortal(
    <div className={`el-app el-ai-portal${raised ? ' is-raised' : ''}`} data-ignore-swipe="true">
      {!open && (
        <AiBubble
          buttonRef={bubbleRef}
          offset={offset}
          onOffsetChange={setOffset}
          onClick={() => setOpen(true)}
        />
      )}
      <AiPanel
        open={open}
        hasKey={hasKey}
        getConfig={getConfig}
        getApiKey={getApiKey}
        onClose={() => setOpen(false)}
        onOpenSettings={openSettings}
      />
    </div>,
    activeDocument.body,
  )
}
