import type { TranslateIssue, TranslateVerdict } from '../../types'
import type { TranslateFeedback } from './translate'

/**
 * A frozen snapshot of one check, carried into 小EI so the learner never has
 * to paste the feedback again. It is the only page data the model may see, and
 * it never changes after the learner pressed 追问: a later check is a new
 * snapshot, not an edit of this one.
 */
export interface AskFeedbackContext {
  lessonTitle: string
  /** Zero-based index of the sentence in the lesson. */
  sentenceIndex: number
  /** Which check on that sentence this snapshot belongs to, starting at 1. */
  checkNo: number
  zh: string
  /** The learner's own sentence, as it was when this check ran. */
  answer: string
  reference: string
  verdict: TranslateVerdict
  summary: string
  issues: TranslateIssue[]
  corrected: string
}

export interface AskContextInput {
  lessonTitle: string
  sentenceIndex: number
  checkNo: number
  zh: string
  reference: string
  answer: string
  feedback: TranslateFeedback
}

/** Long enough for one issue, short enough to stay on one line. */
const QUOTE_MAX = 44

export function buildAskContext(input: AskContextInput): AskFeedbackContext {
  return {
    lessonTitle: input.lessonTitle,
    sentenceIndex: input.sentenceIndex,
    checkNo: input.checkNo,
    zh: input.zh,
    reference: input.reference,
    answer: input.answer.trim(),
    verdict: input.feedback.verdict,
    summary: input.feedback.summary,
    issues: input.feedback.issues.map((issue) => ({ ...issue })),
    corrected: input.feedback.corrected,
  }
}

/**
 * One conversation belongs to one check. Two snapshots with the same key talk
 * about the same sentence and the same attempt, so the thread can continue;
 * any other pair starts a new thread instead of mixing two sentences.
 */
export function askScopeKey(context: AskFeedbackContext): string {
  return `${context.lessonTitle}\u0000${context.sentenceIndex}\u0000${context.checkNo}`
}

/**
 * The one line the panel shows. The full context still goes to the model; this
 * is only the anchor the learner needs while typing their own question.
 */
export function askQuote(context: AskFeedbackContext): string {
  const issue = context.issues[0]
  if (issue !== undefined) {
    const quote = issue.quote.trim()
    const problem = issue.problem.trim()
    const fix = issue.fix.trim()
    const head = quote === '' ? problem : `「${quote}」${problem}`
    const text = fix === '' ? head : `${head} → ${fix}`
    if (text !== '') return truncate(text)
  }
  const summary = context.summary.trim()
  if (summary !== '') return truncate(summary)
  return context.verdict === 'pass' ? '这次没有发现问题' : '还需要改一改'
}

function truncate(text: string): string {
  return text.length <= QUOTE_MAX ? text : `${text.slice(0, QUOTE_MAX - 1)}…`
}
