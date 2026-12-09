import type { ChatMessage } from '../llm'
import type { TranslateIssue, TranslateVerdict } from '../../types'

/** What the model is allowed to say back; everything else is dropped. */
export interface TranslateFeedback {
  verdict: TranslateVerdict
  summary: string
  issues: TranslateIssue[]
  /** The learner's own sentence with the smallest fix applied. */
  corrected: string
}

export const TRANSLATE_MAX_TOKENS = 900

/**
 * Grading is deliberately narrow: grammar plus coverage, compared against the
 * Chinese prompt rather than the English key. Style differences are not
 * mistakes, so the learner is never asked to reproduce one particular wording.
 */
const SYSTEM = [
  '你是英语回译练习的批改老师。学生先看到一句中文，再写下自己认为的英文。',
  '只检查两件事：',
  '1. 语法：时态、主谓一致、冠词、单复数、介词、搭配、拼写、语序。',
  '2. 意思：中文里的信息点有没有漏译、错译、或含糊。',
  '不要求和参考答案逐字一致：句式、用词、语序不同都不算错，只要语法正确、意思完整。',
  '参考写法只是其中一种写法，不是标准答案，不要因为它而扣分。',
  '问题要具体：指出学生原句里的哪一段，说明问题，再说怎么改。不要评价学生的水平。',
  'corrected 是学生句子上的最小修改，不要整句换成参考写法；没什么可改就原样返回。',
  '只输出 JSON，不要任何解释或代码块：',
  '{"verdict":"pass 或 needs_work","summary":"一句话总评","issues":[{"type":"grammar 或 meaning","quote":"学生原句里的片段","problem":"问题","fix":"怎么改"}],"corrected":"最小修改后的句子"}',
  'issues 为空且没有语法、意思问题时 verdict 才是 pass；只要有一条 issues，verdict 必须是 needs_work。',
].join('\n')

/** The user turn: the Chinese prompt, one reference wording, the attempt. */
export function reviewMessages(zh: string, en: string, input: string): ChatMessage[] {
  return [
    { role: 'system', content: SYSTEM },
    {
      role: 'user',
      content: [
        `中文：${zh}`,
        `一种参考写法（不是标准答案）：${en}`,
        `学生写的：${input}`,
      ].join('\n'),
    },
  ]
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function parseIssues(value: unknown): TranslateIssue[] {
  if (!Array.isArray(value)) return []
  const issues: TranslateIssue[] = []
  for (const entry of value.slice(0, 20)) {
    if (typeof entry !== 'object' || entry === null) continue
    const record = entry as Record<string, unknown>
    const problem = text(record.problem)
    const fix = text(record.fix)
    if (problem === '' && fix === '') continue
    issues.push({
      type: record.type === 'meaning' ? 'meaning' : 'grammar',
      quote: text(record.quote),
      problem,
      fix,
    })
  }
  return issues
}

/**
 * Tolerant parse of the model's JSON. A `pass` that still lists problems is
 * treated as needs_work: the verdict may never hide a correction.
 */
export function parseFeedback(raw: unknown): TranslateFeedback | null {
  if (typeof raw !== 'object' || raw === null) return null
  const data = raw as Record<string, unknown>

  const issues = parseIssues(data.issues)
  const verdict: TranslateVerdict =
    data.verdict === 'pass' && issues.length === 0 ? 'pass' : 'needs_work'
  const summary = text(data.summary)
  const corrected = text(data.corrected)

  if (verdict === 'needs_work' && summary === '' && issues.length === 0 && corrected === '') {
    return null
  }
  return { verdict, summary, issues, corrected }
}
