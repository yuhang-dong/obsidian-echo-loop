import { DirectChatTransport, ToolLoopAgent, stepCountIs } from 'ai'
import type { ChatTransport, UIMessage } from 'ai'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import type { Config } from '../../types'
import type { AskFeedbackContext } from '../../core/practice/askContext'
import type { KnowledgePoint } from '../../core/wrongbook/knowledgeCard'
import { buildAskInstructions } from './prompt'
import { suggestKnowledgeCard } from './tools'

/**
 * The one tool 小EI has: a proposal card the learner may save. The tool only
 * returns `{ shown }`; the vault write happens on the learner's click.
 */
export type AskTools = {
  suggest_knowledge_card: { input: KnowledgePoint; output: { shown: boolean } }
}

export type AskMessage = UIMessage<unknown, never, AskTools>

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
        tools: { suggest_knowledge_card: suggestKnowledgeCard },
        // The card is rendered from the tool input; the learner, not another
        // model step, decides whether it is saved.
        stopWhen: stepCountIs(1),
      })
      return new DirectChatTransport({ agent }).sendMessages(options)
    },
    async reconnectToStream() {
      // The loop lives in this process; there is no server stream to resume.
      return null
    },
  }
}
