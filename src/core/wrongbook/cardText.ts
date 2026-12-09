import type { TranslateFeedback } from '../practice/translate'

export interface TranslateCardInput {
  /** The Chinese prompt the learner translated from. */
  zh: string
  /** The answer key, shown as one reference wording. */
  en: string
  /** What the learner actually wrote; the feedback belongs to this text. */
  answer: string
  feedback: TranslateFeedback
}

const LABEL = { grammar: '语法', meaning: '意思' } as const

/**
 * One 中译英 mistake as a whiteboard card: the Chinese, the attempt, one
 * reference, the smallest fix and the problems. Written as markdown because
 * the board never parses it — a later exercise prompt can read this as-is.
 */
export function translateCardText({ zh, en, answer, feedback }: TranslateCardInput): string {
  // Lines inside one markdown paragraph would reflow into a single line, so
  // the attempt and the problems are lists, not bare lines.
  const lines = ['**中译英**', '', zh, '', `- 我写：${answer}`, `- 参考：${en}`]

  const corrected = feedback.corrected.trim()
  const written = answer.trim()
  if (corrected !== '' && corrected !== written) lines.push(`- 最小修改：${corrected}`)

  if (feedback.issues.length > 0) {
    lines.push('', '**问题**')
    for (const issue of feedback.issues) {
      const quote = issue.quote === '' ? '' : `「${issue.quote}」`
      const fix = issue.fix === '' ? '' : ` → ${issue.fix}`
      lines.push(`- ${LABEL[issue.type]}：${quote}${issue.problem}${fix}`)
    }
  }

  if (feedback.summary !== '') lines.push('', feedback.summary)
  return lines.join('\n')
}
