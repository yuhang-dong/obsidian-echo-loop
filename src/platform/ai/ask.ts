import { DirectChatTransport, ToolLoopAgent } from 'ai'
import type { ChatTransport, UIMessage } from 'ai'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import type { Config } from '../../types'
import type { AskFeedbackContext } from '../../core/practice/askContext'
import { buildAskInstructions } from './prompt'

/**
 * Text-only UI messages: this version renders no data or tool parts, and the
 * narrow type is what `DirectChatTransport` produces by default.
 */
export type AskMessage = UIMessage<unknown, never, {}>

/**
 * Ask 小EI without a server: `DirectChatTransport` runs the agent loop inside
 * the WebView. The agent is rebuilt for every request so a key or model saved
 * in settings applies to the next question; the transport itself stays stable
 * for `useChat`.
 */
export function createAskTransport(
  getConfig: () => Config,
  getApiKey: () => string,
  getContext: () => AskFeedbackContext | null = () => null,
): ChatTransport<AskMessage> {
  return {
    async sendMessages(options) {
      const config = getConfig()
      const provider = createOpenAICompatible({
        name: 'echo-loop',
        baseURL: config.baseUrl.trim().replace(/\/+$/, ''),
        apiKey: getApiKey().trim(),
      })
      const agent = new ToolLoopAgent({
        model: provider(config.model),
        instructions: buildAskInstructions(getContext()),
      })
      return new DirectChatTransport({ agent }).sendMessages(options)
    },
    async reconnectToStream() {
      // The loop lives in this process; there is no server stream to resume.
      return null
    },
  }
}
