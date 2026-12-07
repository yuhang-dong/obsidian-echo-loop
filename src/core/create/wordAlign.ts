import type { AsrWord } from '../asr/types'
import { similarity, tokenize } from './tokenAlign'
import type { Timing } from './tokenAlign'

const WORD_PAD_START = 0.04
const WORD_PAD_END = 0.07
const WORD_MATCH = 1
const WORD_MATCH_MISS = 0.4
const WORD_SKIP_DOC = -1
const WORD_SKIP_WORD = -0.6

/**
 * Align script sentences to Whisper words, not grouped segments.
 *
 * Sentence grouping can put the first word of the next sentence into the
 * previous segment; choosing whole segments then pushes every boundary a word
 * or two late. Word timestamps let the script boundary fall between words, so
 * "handwriting?" ends before "Not" even when Whisper grouped them together.
 */
export function alignSentencesToWords(
  docSentences: readonly string[],
  words: readonly AsrWord[],
): Array<Timing | null> {
  if (docSentences.length === 0 || words.length === 0) {
    return docSentences.map(() => null)
  }

  const docTokens: Array<{ token: string; sentence: number }> = []
  docSentences.forEach((sentence, index) => {
    for (const token of tokenize(sentence)) docTokens.push({ token, sentence: index })
  })
  // A Whisper chunk can hold several words; split it into tokens with
  // proportional times so a script boundary can still fall inside the chunk.
  const asrTokens: Array<{ token: string; start: number; end: number }> = []
  for (const word of words) {
    const tokens = tokenize(word.text)
    if (tokens.length === 0) continue
    const span = Math.max(0, word.end - word.start)
    tokens.forEach((token, offset) => {
      asrTokens.push({
        token,
        start: word.start + (span * offset) / tokens.length,
        end: word.start + (span * (offset + 1)) / tokens.length,
      })
    })
  }
  const n = docTokens.length
  const m = asrTokens.length
  if (n === 0 || m === 0) return docSentences.map(() => null)

  const width = m + 1
  const dp = new Float64Array((n + 1) * width).fill(Number.NEGATIVE_INFINITY)
  const choice = new Int8Array((n + 1) * width)
  dp[0] = 0
  for (let j = 1; j <= m; j += 1) {
    dp[j] = dp[j - 1] + WORD_SKIP_WORD
    choice[j] = 3
  }
  for (let i = 1; i <= n; i += 1) {
    dp[i * width] = dp[(i - 1) * width] + WORD_SKIP_DOC
    choice[i * width] = 2
  }

  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const same = docTokens[i - 1].token === asrTokens[j - 1].token
      let best = dp[(i - 1) * width + (j - 1)] + (same ? WORD_MATCH : WORD_MATCH_MISS)
      let pick = 1
      const skipDoc = dp[(i - 1) * width + j] + WORD_SKIP_DOC
      if (skipDoc > best) {
        best = skipDoc
        pick = 2
      }
      const skipWord = dp[i * width + (j - 1)] + WORD_SKIP_WORD
      if (skipWord > best) {
        best = skipWord
        pick = 3
      }
      dp[i * width + j] = best
      choice[i * width + j] = pick
    }
  }

  const asrForToken = new Int32Array(n).fill(-1)
  let i = n
  let j = m
  while (i > 0 && j > 0) {
    const pick = choice[i * width + j]
    if (pick === 1) {
      asrForToken[i - 1] = j - 1
      i -= 1
      j -= 1
    } else if (pick === 2) {
      i -= 1
    } else {
      j -= 1
    }
  }

  const ranges: Array<{ from: number; to: number } | null> = docSentences.map(() => null)
  for (let token = 0; token < n; token += 1) {
    const index = asrForToken[token]
    if (index < 0) continue
    const sentence = docTokens[token].sentence
    const current = ranges[sentence]
    if (current === null) ranges[sentence] = { from: index, to: index }
    else {
      current.from = Math.min(current.from, index)
      current.to = Math.max(current.to, index)
    }
  }

  return ranges.map((range, index) => {
    if (range === null) return null
    const rangeTokens = asrTokens.slice(range.from, range.to + 1).map((token) => token.token)
    // Map is too weak to trust; leave it to the segment fallback/interpolation.
    if (similarity(tokenize(docSentences[index]), rangeTokens) < 0.12) return null
    return {
      start: Math.max(0, asrTokens[range.from].start - WORD_PAD_START),
      end: asrTokens[range.to].end + WORD_PAD_END,
    }
  })
}
