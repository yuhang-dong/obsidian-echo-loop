export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}

export interface ChatOptions {
  maxTokens?: number
  /** Defaults to true; the connection test asks for a plain JSON answer. */
  json?: boolean
  /** Defaults to the app's low-variance 0.2; a chat partner can ask for more. */
  temperature?: number
}

/**
 * A thin JSON chat function. The platform layer owns HTTP; core planning code
 * receives this function so it stays free of Obsidian imports.
 */
export type ChatFn = <T>(messages: ChatMessage[], options?: ChatOptions) => Promise<T>

/** A chat function that returns the assistant's text as-is. */
export type ChatTextFn = (messages: ChatMessage[], options?: ChatOptions) => Promise<string>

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
