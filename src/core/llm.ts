import { requestUrl } from 'obsidian'
import type { Config } from '../types'

interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

interface ChatResponse {
  choices?: Array<{ message?: { content?: string } }>
  error?: { message?: string }
}

/**
 * One JSON-mode chat call against an OpenAI-compatible endpoint.
 * `requestUrl` goes through the app's native HTTP stack, so no CORS and no
 * mixed-content surprises on mobile.
 */
export interface ChatOptions {
  maxTokens?: number
  /** Defaults to true; the connection test asks for a plain JSON answer. */
  json?: boolean
}

export async function chatJson<T>(
  apiKey: string,
  config: Config,
  messages: ChatMessage[],
  options: ChatOptions = {},
): Promise<T> {
  if (apiKey.trim() === '') {
    throw new Error('还没有配置 API key：打开 Settings 填一个')
  }

  const response = await requestUrl({
    url: `${config.baseUrl.replace(/\/$/, '')}/chat/completions`,
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey.trim()}`,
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

/** Models sometimes wrap JSON in prose or a fenced block; take the object. */
export function parseJson<T>(content: string): T {
  const fenced = content.match(/```(?:json)?\s*([\s\S]*?)```/)
  const candidate = (fenced?.[1] ?? content).trim()
  try {
    return JSON.parse(candidate) as T
  } catch {
    const start = candidate.indexOf('{')
    const end = candidate.lastIndexOf('}')
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1)) as T
    }
    throw new Error('模型没有返回可解析的 JSON')
  }
}
