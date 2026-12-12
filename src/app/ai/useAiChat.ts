import { useMemo } from 'react'
import { useChat } from '@ai-sdk/react'
import type { Config } from '../../types'
import type { AskFeedbackContext } from '../../core/practice/askContext'
import { createAskTransport } from '../../platform/ai/ask'
import type { AskMessage } from '../../platform/ai/ask'
import { askErrorText } from './errorText'

export interface AiChat {
  messages: AskMessage[]
  streaming: boolean
  error: string
  send: (text: string) => void
  stop: () => void
  retry: () => void
  /** Forget the whole thread, including an in-flight answer and its error. */
  reset: () => void
}

/**
 * One in-memory conversation per mounted panel. Nothing is persisted: closing
 * the leaf drops the messages, which matches "helper, not a chat product".
 */
export function useAiChat(
  getConfig: () => Config,
  getApiKey: () => string,
  getContext: () => AskFeedbackContext | null = () => null,
): AiChat {
  const transport = useMemo(
    () => createAskTransport(getConfig, getApiKey, getContext),
    [getConfig, getApiKey, getContext],
  )
  const chat = useChat<AskMessage>({ transport, throttle: 60 })

  return {
    messages: chat.messages,
    streaming: chat.status === 'streaming' || chat.status === 'submitted',
    error: chat.error === undefined ? '' : askErrorText(chat.error),
    send: (text) => {
      // The failure is already in `chat.error`; the rejection itself is noise.
      void chat.sendMessage({ text }).catch(() => undefined)
    },
    stop: () => {
      chat.stop()
    },
    retry: () => {
      void chat.regenerate().catch(() => undefined)
    },
    reset: () => {
      chat.stop()
      chat.setMessages([])
      chat.clearError()
    },
  }
}
