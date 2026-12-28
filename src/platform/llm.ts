import { requestUrl } from 'obsidian'
import type { Config } from '../types'
import type { ChatFn, ChatMessage, ChatOptions, ChatTextFn } from '../core/llm'
import { parseJson } from '../core/llm'

interface ChatResponse {
  choices?: Array<{ message?: { content?: string } }>
  error?: { message?: string }
}

/**
 * One chat call against an OpenAI-compatible endpoint. `requestUrl` goes
 * through the app's native HTTP stack, so there is no CORS and no
 * mixed-content surprise on mobile.
 */
async function complete(
  apiKey: string,
  config: Config,
  messages: ChatMessage[],
  options: ChatOptions,
  json: boolean,
): Promise<string> {
  const key = apiKey.trim()
  if (key === '') throw new Error('还没有配置 API key：打开 Settings 填一个')

  const response = await requestUrl({
    url: `${config.baseUrl.replace(/\/$/, '')}/chat/completions`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages,
      temperature: options.temperature ?? 0.2,
      ...(options.maxTokens === undefined ? {} : { max_tokens: options.maxTokens }),
      ...(json ? { response_format: { type: 'json_object' } } : {}),
    }),
    throw: false,
  })

  if (response.status < 200 || response.status >= 300) {
    const detail = (response.json as ChatResponse | undefined)?.error?.message ?? ''
    throw new Error(`模型请求失败（${response.status}）${detail}`)
  }

  return (response.json as ChatResponse).choices?.[0]?.message?.content ?? ''
}

/** One JSON-mode chat call; most lesson logic consumes this. */
export function makeChat(apiKey: string, config: Config): ChatFn {
  return async function chat<T>(
    messages: ChatMessage[],
    options: ChatOptions = {},
  ): Promise<T> {
    const content = await complete(apiKey, config, messages, options, options.json !== false)
    return parseJson<T>(content)
  }
}

/** Free-form text for a conversation partner; sidecar grading still uses JSON. */
export function makeTextChat(apiKey: string, config: Config): ChatTextFn {
  return async function chat(messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
    return complete(apiKey, config, messages, options, false)
  }
}
