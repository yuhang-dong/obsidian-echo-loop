import type { ChatMessage } from '../llm'
import type { Lesson } from '../../types'

/** The sidecar's labels; the UI shows Chinese names for them. */
export type DiscussIssueType = 'grammar' | 'word' | 'meaning' | 'natural'

export interface DiscussIssue {
  type: DiscussIssueType
  /** The fragment of the learner's reply the note is about; may be empty. */
  quote: string
  /** Chinese explanation of the problem. */
  problem: string
  /** The English wording to use instead; may be empty. */
  fix: string
}

export interface DiscussReview {
  verdict: 'ok' | 'needs_work'
  /** The learner's reply with the smallest fixes applied. */
  corrected: string
  issues: DiscussIssue[]
}

export interface DiscussTurn {
  role: 'assistant' | 'user'
  text: string
}

export const DISCUSSION_MAX_TOKENS = 260
export const DISCUSSION_REVIEW_MAX_TOKENS = 700

function article(lesson: Pick<Lesson, 'title' | 'sentences'>): string[] {
  return [
    `《${lesson.title}》`,
    ...lesson.sentences.map((sentence, index) => `${index + 1}. ${sentence.en}`),
  ]
}

/**
 * The visible conversation partner. It stays in English, keeps messages short,
 * and leaves all correction to the sidecar so the chat never feels like a test.
 */
export function discussionMessages(
  lesson: Pick<Lesson, 'title' | 'sentences'>,
  history: readonly DiscussTurn[],
): ChatMessage[] {
  const instructions = [
    '你是小EI，正在用英语和学习者像微信 / WhatsApp 一样聊天，讨论他刚学过的这篇文章。',
    '这是一场自然的聊天，不是考试：每次只发一条 1–3 句的消息，用口语化的简单英语，多问开放问题，让学习者愿意继续说。',
    '不要用列表、标题、markdown 或长段落；不要主动纠正语法和用词——另一个检查器负责这件事。',
    '除非学习者明确要求，否则一直用英语；始终围绕文章和它引出的话题。不要虚构文章中不存在的信息。',
    '如果没有上一轮消息，直接发出你的第一条消息，不要解释你正在做什么。',
    '',
    '【文章】',
    ...article(lesson),
  ].join('\n')

  const recent = history.slice(-16)
  const messages: ChatMessage[] = [{ role: 'system', content: instructions }]
  if (recent.length === 0) {
    messages.push({ role: 'user', content: '请开始这场讨论。' })
    return messages
  }
  for (const turn of recent) messages.push({ role: turn.role, content: turn.text })
  return messages
}

/**
 * The sidecar has one job: check the one reply the learner just sent against
 * the conversation and the article. It never writes the next chat message, so
 * the chat model's voice and the correction are independent.
 */
export function discussReviewMessages(
  lesson: Pick<Lesson, 'title' | 'sentences'>,
  history: readonly DiscussTurn[],
  reply: string,
): ChatMessage[] {
  const system = [
    '你是英语学习应用的回复检查器（sidecar）。学习者正在用英语和小EI讨论一篇文章；你只检查学习者刚发的这一条回复，不生成下一轮对话。',
    '检查三件事：是否回应了上下文、意思是否清楚、语法和用词是否自然。口语允许宽松，不要求书面语；只是风格偏好、不影响交流的表达不要挑错。',
    '如果没有需要改的地方：verdict 为 ok，issues 为空，corrected 原样返回学生这句。',
    '如果有错：verdict 为 needs_work，issues 列出最必要的 1–3 条；corrected 是学生原句上的最小修改，保留原意和口吻，不要整句重写。',
    '问题用中文说明，fix 写英文替换；quote 必须是学生原句里的片段，找不到具体片段可留空。',
    'type 只能是 grammar / word / meaning / natural。',
    '只输出 JSON，不要代码块或解释：',
    '{"verdict":"ok 或 needs_work","corrected":"学生这句的最小修改","issues":[{"type":"grammar","quote":"学生原句片段","problem":"中文问题","fix":"英文改法"}]}',
    '只要 issues 非空，verdict 必须是 needs_work；verdict 为 ok 时 issues 必须为空。',
    '',
    '【文章】',
    ...article(lesson),
  ].join('\n')

  const recent = history.slice(-6)
  const lines: string[] = []
  if (recent.length > 0) {
    lines.push('【最近对话】')
    for (const turn of recent) {
      lines.push(`${turn.role === 'assistant' ? '小EI' : '学生'}：${turn.text}`)
    }
    lines.push('')
  }
  lines.push('【学生刚发的回复】', reply)

  return [
    { role: 'system', content: system },
    { role: 'user', content: lines.join('\n') },
  ]
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function issueType(value: unknown): DiscussIssueType {
  switch (value) {
    case 'grammar':
    case 'word':
    case 'meaning':
    case 'natural':
      return value
    default:
      return 'natural'
  }
}

function parseIssues(value: unknown): DiscussIssue[] {
  if (!Array.isArray(value)) return []
  const issues: DiscussIssue[] = []
  for (const entry of value.slice(0, 5)) {
    if (typeof entry !== 'object' || entry === null) continue
    const record = entry as Record<string, unknown>
    const problem = text(record.problem)
    const fix = text(record.fix)
    if (problem === '' && fix === '') continue
    issues.push({
      type: issueType(record.type),
      quote: text(record.quote),
      problem,
      fix,
    })
  }
  return issues
}

/**
 * A sidecar answer that says "ok" while listing an issue is not trusted. A
 * correction without a verdict still counts, because it is useful feedback.
 */
export function parseDiscussReview(raw: unknown, reply: string): DiscussReview | null {
  if (typeof raw !== 'object' || raw === null) return null
  const data = raw as Record<string, unknown>
  const issues = parseIssues(data.issues)
  const corrected = text(data.corrected) || reply.trim()
  const changed = corrected !== reply.trim()
  const claimedOk = data.verdict === 'ok' || data.verdict === 'pass'
  const verdict = claimedOk && issues.length === 0 && !changed ? 'ok' : 'needs_work'
  if (verdict === 'ok') {
    return { verdict, corrected: reply.trim(), issues: [] }
  }
  if (issues.length === 0 && !changed) return null
  return { verdict, corrected, issues }
}


/**
 * A checked reply may enter the conversation only when the sidecar found no
 * errors and the learner has not changed the text since that check.
 */
export function canSendReviewedReply(
  review: DiscussReview,
  checkedText: string,
  draft: string,
): boolean {
  const text = draft.trim()
  return text !== '' && review.verdict === 'ok' && checkedText.trim() === text
}
