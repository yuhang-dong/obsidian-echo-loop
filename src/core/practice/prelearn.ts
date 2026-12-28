import type { ChatMessage } from '../llm'

/** What the model says about a tapped word or selected phrase. */
export interface PrelearnLookup {
  /** The dictionary form (or the selected phrase, unchanged). */
  term: string
  /** IPA when available, otherwise empty. */
  pronunciation: string
  /** e.g. noun / verb / phrase; empty when not useful. */
  partOfSpeech: string
  /** Short Chinese meaning, prioritising the sense used in the sentence. */
  meaning: string
  /** One Chinese sentence about usage, collocation or a confusable. */
  usage: string
  /** A short English example sentence. */
  example: string
  /** Chinese translation of the example. */
  exampleZh: string
}

/** One rendered piece: selectable words carry a word index, separators do not. */
export interface SentenceToken {
  text: string
  word: boolean
  /** Zero-based position among the words of this sentence; null for spacing/punctuation. */
  wordIndex: number | null
}

export const PRELEARN_MAX_TOKENS = 500

/** Words keep internal apostrophes and hyphens; everything else is a separator. */
export function tokenizeSentence(text: string): SentenceToken[] {
  const pieces = text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*|[^\p{L}\p{N}]+/gu) ?? []
  let wordIndex = 0
  return pieces.map((piece) => {
    const word = /^[\p{L}\p{N}]/u.test(piece)
    const token: SentenceToken = { text: piece, word, wordIndex: word ? wordIndex : null }
    if (word) wordIndex += 1
    return token
  })
}

/**
 * Rebuild the phrase between two word indexes, including the spacing and
 * punctuation between them. Text outside the range is never selected.
 */
export function selectedPhrase(
  tokens: readonly SentenceToken[],
  fromWord: number,
  toWord: number,
): string {
  if (!Number.isFinite(fromWord) || !Number.isFinite(toWord)) return ''
  const firstWord = Math.min(fromWord, toWord)
  const lastWord = Math.max(fromWord, toWord)
  let fromToken = -1
  let toToken = -1
  tokens.forEach((token, index) => {
    if (token.wordIndex === null) return
    if (token.wordIndex === firstWord && fromToken === -1) fromToken = index
    if (token.wordIndex === lastWord) toToken = index
  })
  if (fromToken === -1 || toToken === -1 || toToken < fromToken) return ''
  return tokens
    .slice(fromToken, toToken + 1)
    .map((token) => token.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim()
}

const SYSTEM = [
  '你是 Echo Loop 的预学老师。学生在课文里选中了一个英文单词或词组，请结合所在句子给出最相关的中文释义。',
  '只输出 JSON，不要代码块或解释：',
  '{"term":"for that","pronunciation":"/fɔːr ðæt/","partOfSpeech":"phrase","meaning":"为此；针对那件事","usage":"说明目的或对象时用 for that，不要生造 about these aspects。","example":"There are lots of apps for that.","exampleZh":"有很多应用可以做到这一点。"}',
  '规则：',
  '- term 用学生选中的原词；若明显是屈折形式，可以写原形，但要在 usage 里指出原词。',
  '- meaning 是精简中文，多个义项时优先选句中语境义。',
  '- usage 用一句中文说明搭配、语域或易混点；没必要时留空。',
  '- example 用一句新的简短英文例句，exampleZh 是它的中文翻译。',
  '- pronunciation 用 IPA，不确定就留空；partOfSpeech 用 noun / verb / adjective / adverb / phrase 等。',
].join('\n')

/** The target and the sentence around it are both sent, so meaning is contextual. */
export function prelearnMessages(term: string, sentence: string): ChatMessage[] {
  return [
    { role: 'system', content: SYSTEM },
    { role: 'user', content: `所在句：${sentence}\n选中的词或词组：${term}` },
  ]
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

/** Missing optional fields stay empty; a lookup without a meaning is unusable. */
export function parsePrelearnLookup(raw: unknown, term: string): PrelearnLookup | null {
  if (typeof raw !== 'object' || raw === null) return null
  const data = raw as Record<string, unknown>
  const meaning = text(data.meaning)
  if (meaning === '') return null
  return {
    term: text(data.term) || term,
    pronunciation: text(data.pronunciation),
    partOfSpeech: text(data.partOfSpeech),
    meaning,
    usage: text(data.usage),
    example: text(data.example),
    exampleZh: text(data.exampleZh),
  }
}
