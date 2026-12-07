import { requestUrl } from 'obsidian'
import type { Config } from '../types'
import type { ChatFn, ChatMessage, ChatOptions } from '../core/llm'
import { parseJson } from '../core/llm'

interface ChatResponse {
  choices?: Array<{ message?: { content?: string } }>
  error?: { message?: string }
}

/**
 * One JSON-mode chat call against an OpenAI-compatible endpoint.
 * `requestUrl` goes through the app's native HTTP stack, so there is no CORS
 * and no mixed-content surprise on mobile.
 */
export function makeChat(apiKey: string, config: Config): ChatFn {
  const key = apiKey.trim()
  return async function chat<T>(
    messages: ChatMessage[],
    options: ChatOptions = {},
  ): Promise<T> {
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
        temperature: 0.2,
        ...(options.maxTokens === undefined ? {} : { max_tokens: options.maxTokens }),
        ...(options.json === false ? {} : { response_format: { type: 'json_object' } }),
      }),
      throw: false,
    })

    if (response.status < 200 || response.status >= 300) {
      const detail = (response.json as ChatResponse | undefined)?.error?.message ?? ''
      throw new Error(`模型请求失败（${response.status}）${detail}`)
    }

    const content = (response.json as ChatResponse).choices?.[0]?.message?.content ?? ''
    return parseJson<T>(content)
  }
}
