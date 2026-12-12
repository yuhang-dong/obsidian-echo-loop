import * as React from 'react'
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import type { Config } from '../../types'
import { askScopeKey } from '../../core/practice/askContext'
import type { AskFeedbackContext } from '../../core/practice/askContext'
import { useHasApiKey } from '../setup/useHasApiKey'
import { AiBubble } from './AiBubble'
import { AiPanel } from './AiPanel'
import { clampOffset } from './bubbleDrag'
import type { BubbleOffset } from './bubbleDrag'
import { readBubbleFrame, readBubbleViewport } from './bubbleDom'
import { useAiChat } from './useAiChat'

interface Props {
  getConfig: () => Config
  /** Writes one knowledge card to the whiteboard; rejects on failure. */
  onAddKnowledgeCard: (content: string) => Promise<void>
  getApiKey: () => string
  subscribeApiKey: (listener: () => void) => () => void
  openSettings: () => void
  /** The practice page has a sticky action row above the navbar. */
  raised?: boolean
}

export interface AiHostHandle {
  /** Open the panel on one check, without sending anything. */
  askAbout: (context: AskFeedbackContext) => void
  /** Drop the check and the conversation; a new sentence starts here. */
  reset: () => void
}

/**
 * Owns the open state so the panel can stay mounted and keep the thread, and
 * owns the launcher offset so closing the panel does not move it. The offset
 * is intentionally session-only. The snapshot and the conversation live here
 * too: a page hands one over, and a different sentence (or another check on
 * the same sentence) starts a new thread instead of inheriting an answer that
 * was about something else.
 */
export const AiHost = forwardRef<AiHostHandle, Props>(function AiHost(
  { getConfig, getApiKey, subscribeApiKey, openSettings, onAddKnowledgeCard, raised },
  ref,
) {
  const [open, setOpen] = useState(false)
  const [context, setContext] = useState<AskFeedbackContext | null>(null)
  // Bumped on every new thread so the composer drops its draft too.
  const [thread, setThread] = useState(0)
  const contextRef = useRef<AskFeedbackContext | null>(null)
  const [offset, setOffset] = useState<BubbleOffset>({ x: 0, y: 0 })
  const bubbleRef = useRef<HTMLButtonElement | null>(null)
  const offsetRef = useRef(offset)
  const wasOpen = useRef(false)
  const hasKey = useHasApiKey(getApiKey, subscribeApiKey)
  const getContext = useCallback(() => contextRef.current, [])
  const chat = useAiChat(getConfig, getApiKey, getContext)

  const applyContext = (next: AskFeedbackContext | null): void => {
    contextRef.current = next
    setContext(next)
  }

  useImperativeHandle(ref, () => ({
    askAbout: (next) => {
      const current = contextRef.current
      if (current !== null && askScopeKey(current) !== askScopeKey(next)) {
        chat.reset()
        setThread((value) => value + 1)
      }
      applyContext(next)
      setOpen(true)
    },
    reset: () => {
      applyContext(null)
      chat.reset()
      setThread((value) => value + 1)
    },
  }))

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
        chat={chat}
        thread={thread}
        context={context}
        onAddKnowledgeCard={onAddKnowledgeCard}
        onClearContext={() => applyContext(null)}
        onClose={() => setOpen(false)}
        onOpenSettings={openSettings}
      />
    </div>,
    activeDocument.body,
  )
})
