import type { ChatMessage } from '../llm'
import type { Lesson } from '../../types'

export interface ListeningQuestion {
  /** Chinese question; the options test understanding, not grammar. */
  prompt: string
  options: string[]
  /** Zero-based index into `options`. */
  answer: number
  /** Chinese explanation, shown after the answer is checked. */
  explanation: string
}

export interface ListeningSegment {
  /** Inclusive sentence indexes covered by this cut. */
  from: number
  to: number
  /** One-sentence Chinese gist, revealed after checking. */
  summary: string
  question: ListeningQuestion
}

export interface ListeningPlan {
  segments: ListeningSegment[]
}

export const LISTENING_MAX_TOKENS = 1600

/** A short lesson gets fewer cuts so no segment is one word long. */
export function listeningTarget(sentenceCount: number): number {
  if (sentenceCount <= 1) return 1
  return Math.min(6, Math.max(2, Math.round(sentenceCount / 4)))
}

function system(count: number): string {
  return [
    '你是 Echo Loop 的听力理解老师。用户刚学完一篇英语课文，请你把全文按句子顺序随机切成连续片段，并给每个片段出 1 道理解题。',
    `必须恰好切成 ${count} 段；覆盖所有句子，不重不漏；每段在原文里是连续的一段，长度可以有变化。`,
    '题目用来判断学习者是否听懂了这一段：',
    '- question 的 prompt 和 options 用英文，3–4 个选项，只有一个正确答案；answer 是正确选项下标（从 0 开始）。',
    '- 考生只听到音频，看不到原文；不要出只靠背单词、主谓一致、拼写就能答的题，也不要直接问“下面哪句是原文”。',
    '- 可以问这一段在讲什么、某个细节说明了什么、说话者的态度或下一步会发生什么。',
    '- summary 用一句中文概括这一段的大意；explanation 用中文说明为什么选这个答案。',
    '- 每段只给 1 道题，question 里包含 prompt / options / answer / explanation。',
    '只输出 JSON，不要代码块或解释：',
    '{"segments":[{"from":0,"to":2,"summary":"这一段讲……","question":{"prompt":"Why does the speaker mention the wet streets?","options":["It rained earlier.","Someone washed the street.","A street sweeper just passed.","The text does not say."],"answer":2,"explanation":"录音提到……"}}]}',
  ].join('\n')
}

/** The model sees sentence indexes and text; audio ranges come from the lesson. */
export function listeningMessages(
  lesson: Pick<Lesson, 'title' | 'sentences'>,
  count: number = listeningTarget(lesson.sentences.length),
): ChatMessage[] {
  const lines = lesson.sentences.map(
    (sentence, index) => `${index}. ${sentence.en}`,
  )
  return [
    { role: 'system', content: system(count) },
    {
      role: 'user',
      content: [
        `课程：${lesson.title}`,
        `共 ${lesson.sentences.length} 句：`,
        ...lines,
        '',
        `请切成 ${count} 段并为每段出一道题。`,
      ].join('\n'),
    },
  ]
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readAnswer(value: unknown, optionCount: number): number | null {
  let index: number | null = null
  if (typeof value === 'number' && Number.isInteger(value)) index = value
  if (typeof value === 'string') {
    const raw = value.trim()
    if (/^\d+$/.test(raw)) index = Number.parseInt(raw, 10)
    else {
      const letter = raw.match(/^([A-Za-z])[.)]?$/)
      if (letter !== null) index = letter[1].toUpperCase().charCodeAt(0) - 65
    }
  }
  return index !== null && index >= 0 && index < optionCount ? index : null
}

function readQuestion(value: unknown): ListeningQuestion | null {
  if (!isRecord(value)) return null
  const prompt = text(value.prompt)
  const options = Array.isArray(value.options)
    ? value.options.map(text).filter((option) => option !== '')
    : []
  const answer = readAnswer(value.answer, options.length)
  if (prompt === '' || options.length < 2 || options.length > 4 || answer === null) return null
  return {
    prompt,
    options,
    answer,
    explanation: text(value.explanation),
  }
}

interface Candidate {
  from: number
  to: number
  summary: string
  question: ListeningQuestion
}

function readCandidate(value: unknown, sentenceCount: number): Candidate | null {
  if (!isRecord(value)) return null
  const { from, to } = value
  if (typeof from !== 'number' || typeof to !== 'number') return null
  if (!Number.isInteger(from) || !Number.isInteger(to)) return null
  if (from < 0 || to >= sentenceCount || from > to) return null
  const rawQuestions = Array.isArray(value.questions) ? value.questions : [value.question]
  const question = readQuestion(rawQuestions[0])
  if (question === null) return null
  return { from, to, summary: text(value.summary), question }
}

/**
 * Fixes the shapes a model actually returns: unsorted or slightly overlapping
 * cuts are clamped so every sentence belongs to exactly one segment, and
 * leading/trailing gaps are folded into their nearest segment. Questions are
 * never invented; a segment without a usable question is dropped.
 */
export function parseListeningPlan(raw: unknown, sentenceCount: number): ListeningPlan {
  if (sentenceCount <= 0) throw new Error('课程还没有句子')
  const list = Array.isArray(raw)
    ? raw
    : isRecord(raw) && Array.isArray(raw.segments)
      ? raw.segments
      : []
  const candidates = list
    .slice(0, 12)
    .map((entry) => readCandidate(entry, sentenceCount))
    .filter((entry): entry is Candidate => entry !== null)
    .sort((a, b) => a.from - b.from || a.to - b.to)

  const segments: ListeningSegment[] = []
  for (const candidate of candidates) {
    const previous = segments[segments.length - 1]
    // An overlapping candidate is dropped: its question was written for a
    // larger span than the one that remains. Gaps and the lesson tail are
    // folded into the adjacent segment so no audio is left unheard.
    if (previous !== undefined && candidate.from <= previous.to) continue
    const from = previous === undefined ? 0 : previous.to + 1
    if (candidate.to < from) continue
    segments.push({
      from,
      to: candidate.to,
      summary: candidate.summary,
      question: candidate.question,
    })
  }
  if (segments.length === 0) throw new Error('模型这次没有给出可用的听力片段，再试一次。')
  const last = segments[segments.length - 1]
  if (last !== undefined) last.to = sentenceCount - 1
  return { segments }
}
