import type { AskMessage } from '../../platform/ai/ask'
import { messageText } from './messageText'

export interface StreamState {
  /** The assistant reply has not produced text yet: show the typing dots. */
  waiting: boolean
  /** Only this message may render the caret. */
  streamingId: string | undefined
}

/**
 * A new question appends a user message after the previous answer, so the last
 * assistant message is no longer the one being streamed. Only the final
 * message of the thread can own the caret.
 */
export function streamState(messages: AskMessage[], streaming: boolean): StreamState {
  if (!streaming) return { waiting: false, streamingId: undefined }

  const last = messages[messages.length - 1]
  if (last === undefined || last.role === 'user' || messageText(last) === '') {
    return { waiting: true, streamingId: undefined }
  }
  return { waiting: false, streamingId: last.id }
}
