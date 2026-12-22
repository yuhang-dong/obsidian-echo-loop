/**
 * One thing the model offers to save for later review: a transferable rule, or
 * an unfamiliar word / phrase the learner asked about. It is not a mistake card:
 * the sentence the learner got wrong stays in the practice feedback, while this
 * card keeps only the part that will be useful next time.
 */
export interface KnowledgePoint {
  /** Short name, used as the card heading and the future search anchor. */
  title: string
  /** One sentence: meaning, when to use it, or why it works that way. */
  rule: string
  /** A short example, possibly the sentence that was just checked. */
  example: string
  /** Optional wrong → right contrast, or a confusable word. */
  contrast?: string
}

export interface KnowledgeSource {
  lessonTitle: string
  /** Zero-based; the card shows it one-based, as the lesson does. */
  sentenceIndex: number
}

/** Keep a runaway model answer from turning one card into a page. */
const LIMIT = { title: 40, rule: 160, example: 160, contrast: 160 } as const

/**
 * The exact body written to the wrong-answer board. The board only renders
 * markdown and never parses it, so this string is the single definition of a
 * knowledge card: the panel shows the same fields, and the file gets this.
 */
export function knowledgeCardText(
  point: KnowledgePoint,
  source?: KnowledgeSource | null,
): string {
  const title = clamp(point.title, LIMIT.title)
  const rule = clamp(point.rule, LIMIT.rule)
  if (title === '' || rule === '') return ''

  const example = clamp(point.example, LIMIT.example)
  const contrast = clamp(point.contrast ?? '', LIMIT.contrast)
  const lines = [`**知识点 · ${title}**`, '', rule]
  if (example !== '') lines.push('', `- 例：${example}`)
  if (contrast !== '') lines.push(`- 易错：${contrast}`)

  if (source !== undefined && source !== null) {
    const lesson = oneLine(source.lessonTitle)
    if (lesson !== '') {
      const raw = Number.isFinite(source.sentenceIndex) ? source.sentenceIndex : 0
      lines.push('', `> 出自《${lesson}》第 ${Math.max(0, Math.trunc(raw)) + 1} 句`)
    }
  }

  return lines.join('\n')
}

/** Markdown is line-based: a stray newline would break a heading or a list. */
function oneLine(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function clamp(text: string, max: number): string {
  const value = oneLine(text)
  return value.length <= max ? value : `${value.slice(0, max - 1)}…`
}
