import type { TranslateFeedback } from '../practice/translate'
import type { TranslateIssue } from '../../types'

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
 * One 中译英 mistake becomes one card per issue: a long sentence often has
 * several independent things to learn, and training one card should target one
 * of them. The shared prompt/attempt/reference stays as context; the issue
 * list in each card is deliberately reduced to the one thing it teaches.
 */
export function translateCardTexts({ zh, en, answer, feedback }: TranslateCardInput): string[] {
  if (feedback.issues.length === 0) {
    return [wholeCard({ zh, en, answer, feedback })]
  }
  return feedback.issues.map((issue) => issueCard({ zh, en, answer, feedback }, issue))
}

function wholeCard(input: TranslateCardInput): string {
  const lines = baseLines(input, '**中译英**')
  if (feedbackCorrected(input)) lines.push(`- 最小修改：${input.feedback.corrected.trim()}`)
  pushExplanation(lines, input.feedback)
  return lines.join('\n')
}

function issueCard(input: TranslateCardInput, issue: TranslateIssue): string {
  const lines = baseLines(input, `**中译英 · ${LABEL[issue.type]}**`)
  if (feedbackCorrected(input)) lines.push(`- 最小修改：${input.feedback.corrected.trim()}`)
  lines.push('', '**这一处**', `- ${issueLine(issue)}`)
  return lines.join('\n')
}

function baseLines(input: TranslateCardInput, title: string): string[] {
  // Lines inside one markdown paragraph would reflow into a single line, so
  // the attempt and the problems are lists, not bare lines.
  return [title, '', input.zh, '', `- 我写：${input.answer}`, `- 参考：${input.en}`]
}

function feedbackCorrected(input: TranslateCardInput): boolean {
  const corrected = input.feedback.corrected.trim()
  return corrected !== '' && corrected !== input.answer.trim()
}

function issueLine(issue: TranslateIssue): string {
  const quote = issue.quote === '' ? '' : `「${issue.quote}」`
  const fix = issue.fix === '' ? '' : ` → ${issue.fix}`
  return `${LABEL[issue.type]}：${quote}${issue.problem}${fix}`
}

function pushExplanation(lines: string[], feedback: TranslateFeedback): void {
  if (feedback.issues.length > 0) {
    lines.push('', '**问题**')
    for (const issue of feedback.issues) lines.push(`- ${issueLine(issue)}`)
  }
  if (feedback.summary !== '') lines.push('', feedback.summary)
}
