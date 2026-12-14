import type { ChatMessage } from '../llm'

/** One generated training question. It lives only in the learning page. */
export type WrongQuestionKind = 'choice' | 'listening'

export interface WrongQuestion {
  kind: WrongQuestionKind
  /** Short instruction shown above the options. */
  prompt: string
  /** Optional main text; listening questions usually leave it empty. */
  stem: string
  options: string[]
  /** Zero-based index into `options`. */
  answer: number
  explanation: string
  /** English sentence to synthesize for a listening question; empty otherwise. */
  audioText: string
}

export const QUESTIONS_PER_BATCH = 3
export const QUESTIONS_MAX_TOKENS = 1600

/** A single JSON-mode request; no batch is requested before the click. */
export function questionMessages(
  cardContent: string,
  count: number = QUESTIONS_PER_BATCH,
): ChatMessage[] {
  const system = [
    '你是 Echo Loop 错题本里的出题老师。用户会给你一张错题卡（自由 markdown）。',
    `只根据这张卡里的错误、规则和参考，出 ${count} 道训练题，用来检验他是否真的掌握了。`,
    '题型自己分配，只用下面两种：',
    '- choice：单选题。prompt 是中文指令；stem 是题干（可为空）；options 是 3–4 个英文选项；answer 是正确选项的下标，从 0 开始；explanation 用中文一句话解释为什么。',
    '- listening：听力单选题。audioText 是要朗读的一句短英文（尽量 8–16 词）；prompt 是中文指令；options 是 3–4 个英文选项，其中一个是 audioText；answer 是正确选项下标；explanation 用中文一句话。',
    '规则：每题只能有一个正确答案；干扰项要可信；题目必须围绕这张卡，不要偏到别的语法点。',
    `只输出 JSON：{"questions":[{"kind":"choice","prompt":"...","stem":"...","options":["..."],"answer":1,"explanation":"..."},{"kind":"listening","prompt":"...","audioText":"...","options":["..."],"answer":0,"explanation":"..."}]}`,
    `必须恰好 ${count} 道题。`,
  ].join('\n')
  return [
    { role: 'system', content: system },
    { role: 'user', content: `【错题卡】\n${cardContent}` },
  ]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function readOptions(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const options = value.map(asText).filter((option) => option !== '')
  return options.length >= 2 && options.length <= 4 ? options : []
}

/** Accepts a zero-based index or a letter ("A", "B."); anything else is junk. */
function readAnswer(value: unknown, optionCount: number): number | null {
  let index: number | null = null
  if (typeof value === 'number' && Number.isInteger(value)) {
    index = value
  } else if (typeof value === 'string') {
    const text = value.trim()
    if (/^\d+$/.test(text)) {
      index = Number.parseInt(text, 10)
    } else {
      const letter = text.match(/^([A-Za-z])[.)]?$/)
      if (letter !== null) index = letter[1].toUpperCase().charCodeAt(0) - 65
    }
  }
  return index !== null && index >= 0 && index < optionCount ? index : null
}

/**
 * Takes at most one batch of valid questions. A broken question is dropped,
 * not allowed to fail the whole batch; no usable question at all throws so the
 * page can show a retry instead of an empty quiz.
 */
export function parseQuestions(raw: unknown): WrongQuestion[] {
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.questions)
      ? raw.questions
      : null
  if (list === null) throw new Error('模型没有返回题目列表')

  const questions: WrongQuestion[] = []
  for (const item of list) {
    if (questions.length >= QUESTIONS_PER_BATCH) break
    if (!isRecord(item)) continue
    const kind = item.kind === 'listening' ? 'listening' : item.kind === 'choice' ? 'choice' : null
    if (kind === null) continue

    const options = readOptions(item.options)
    if (options.length === 0) continue
    const answer = readAnswer(item.answer, options.length)
    if (answer === null) continue

    let audioText = kind === 'listening' ? asText(item.audioText) : ''
    if (kind === 'listening' && audioText === '') audioText = options[answer] ?? ''
    if (kind === 'listening' && audioText === '') continue

    const prompt = asText(item.prompt) || (kind === 'listening' ? '听录音，选出你听到的英文' : '选出正确答案')
    questions.push({
      kind,
      prompt,
      stem: asText(item.stem),
      options,
      answer,
      explanation: asText(item.explanation),
      audioText,
    })
  }

  if (questions.length === 0) throw new Error('模型这次没有给出可做的题，再试一次。')
  return questions
}
