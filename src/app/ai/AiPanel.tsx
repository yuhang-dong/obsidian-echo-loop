import * as React from 'react'
import { useEffect, useRef } from 'react'
import type { CSSProperties } from 'react'
import type { AskFeedbackContext } from '../../core/practice/askContext'
import { AiComposer } from './AiComposer'
import { AiMessage } from './AiMessage'
import { AiQuote } from './AiQuote'
import { streamState } from './streamingState'
import type { AiChat } from './useAiChat'
import { usePanelViewport } from './usePanelViewport'

interface Props {
  open: boolean
  hasKey: boolean
  /** The thread lives in the host so a sentence change can clear it. */
  chat: AiChat
  /** Changes with the thread so the composer drops a draft from the old one. */
  thread: number
  /** The check this thread is about; null means a plain English question. */
  context: AskFeedbackContext | null
  onAddKnowledgeCard: (content: string) => Promise<void>
  onClearContext: () => void
  onClose: () => void
  onOpenSettings: () => void
}

/**
 * Non-modal on desktop (the lesson stays readable behind it), bottom sheet on
 * phones. It stays mounted while closed so the conversation survives a
 * close/open, but never leaves memory.
 */
export function AiPanel({
  open,
  hasKey,
  chat,
  thread,
  context,
  onAddKnowledgeCard,
  onClearContext,
  onClose,
  onOpenSettings,
}: Props) {
  const viewport = usePanelViewport(open)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const logRef = useRef<HTMLOListElement>(null)
  const stickToBottom = useRef(true)

  useEffect(() => {
    if (!open) return
    // On a phone the keyboard should open when the learner taps the field:
    // focusing on open expands the half sheet before it can be seen.
    if (window.matchMedia('(max-width: 600px)').matches) return
    inputRef.current?.focus({ preventScroll: true })
  }, [open])

  useEffect(() => {
    const log = logRef.current
    if (!open || log === null || !stickToBottom.current) return
    log.scrollTop = log.scrollHeight
  }, [open, chat.messages, chat.streaming])

  const stream = streamState(chat.messages, chat.streaming)

  return (
    <section
      className={open ? 'el-ai__panel' : 'el-ai__panel is-hidden'}
      role="dialog"
      aria-label="小EI"
      style={
        {
          '--el-ai-bottom': `${viewport.bottom}px`,
          '--el-ai-vh': `${viewport.visible}px`,
        } as CSSProperties
      }
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
    >
      <header className="el-ai__head">
        <div>
          <p className="el-ai__title">小EI</p>
          <p className="el-ai__sub">
            {context === null ? '英语学习助手' : `关于这次检查 · 第 ${context.checkNo} 次`}
          </p>
        </div>
        <button type="button" className="el-ai__close" aria-label="关闭小EI" onClick={onClose}>
          ✕
        </button>
      </header>

      {context !== null && <AiQuote context={context} onClear={onClearContext} />}

      {!hasKey && (
        <div className="el-ai__notice">
          <span>还没有 API key，填一个就能问。</span>
          <button type="button" className="el-btn el-btn--primary" onClick={onOpenSettings}>
            打开设置
          </button>
        </div>
      )}

      <ol
        className="el-ai__log"
        ref={logRef}
        aria-busy={chat.streaming}
        onScroll={() => {
          const log = logRef.current
          if (log === null) return
          stickToBottom.current = log.scrollHeight - log.scrollTop - log.clientHeight < 80
        }}
      >
        {chat.messages.length === 0 && hasKey && (
          <li className="el-ai__empty">
            {context === null ? (
              <>
                <p>关于英语，随便问。</p>
                <p>也可以把课上的句子贴进来。</p>
              </>
            ) : (
              <>
                <p>这条反馈里，哪一块没看懂？</p>
                <p>直接问就行，只解释这次检查。</p>
              </>
            )}
          </li>
        )}
        {chat.messages.map((message) => (
          <AiMessage
            key={message.id}
            message={message}
            streaming={message.id === stream.streamingId}
            context={context}
            onAddKnowledgeCard={onAddKnowledgeCard}
          />
        ))}
        {stream.waiting && (
          <li className="el-ai__msg el-ai__msg--assistant">
            <span className="el-ai__dots" aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
          </li>
        )}
      </ol>

      {chat.error !== '' && (
        <p className="el-ai__error" role="alert">
          <span>{chat.error}</span>
          {hasKey && (
            <button type="button" className="el-ai__retry" onClick={chat.retry}>
              重试
            </button>
          )}
        </p>
      )}

      <p className="el-sr-only" role="status" aria-live="polite">
        {chat.streaming
          ? '小EI正在回答'
          : chat.error !== ''
            ? '回答失败'
            : chat.messages.length === 0
              ? ''
              : '回答完成'}
      </p>

      <AiComposer
        key={thread}
        hasKey={hasKey}
        streaming={chat.streaming}
        inputRef={inputRef}
        onSend={chat.send}
        onStop={chat.stop}
      />
    </section>
  )
}
