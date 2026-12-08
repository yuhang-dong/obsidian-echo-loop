import * as React from 'react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type { Config } from '../../types'
import { useHasApiKey } from '../setup/useHasApiKey'
import { AiBubble } from './AiBubble'
import { AiPanel } from './AiPanel'

interface Props {
  getConfig: () => Config
  getApiKey: () => string
  subscribeApiKey: (listener: () => void) => () => void
  openSettings: () => void
  /** The practice page has a sticky action row above the navbar. */
  raised?: boolean
}

/** Owns the open state so the panel can stay mounted and keep the thread. */
export function AiHost({ getConfig, getApiKey, subscribeApiKey, openSettings, raised }: Props) {
  const [open, setOpen] = useState(false)
  const bubbleRef = useRef<HTMLButtonElement>(null)
  const wasOpen = useRef(false)
  const hasKey = useHasApiKey(getApiKey, subscribeApiKey)

  useEffect(() => {
    if (open) {
      wasOpen.current = true
      return
    }
    if (!wasOpen.current) return
    wasOpen.current = false
    bubbleRef.current?.focus()
  }, [open])

  // Obsidian's `.workspace-leaf { contain: strict }` makes fixed descendants
  // position against the leaf instead of the viewport; that leaf already ends
  // above the keyboard, so a bottom offset would apply the keyboard twice.
  return createPortal(
    <div className={`el-app el-ai-portal${raised ? ' is-raised' : ''}`} data-ignore-swipe="true">
      {!open && <AiBubble ref={bubbleRef} onClick={() => setOpen(true)} />}
      <AiPanel
        open={open}
        hasKey={hasKey}
        getConfig={getConfig}
        getApiKey={getApiKey}
        onClose={() => setOpen(false)}
        onOpenSettings={openSettings}
      />
    </div>,
    document.body,
  )
}
