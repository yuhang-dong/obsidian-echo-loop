/**
 * Turn Whisper's word chunks into practice-sized sentences.
 *
 * The model returns one chunk per word with `[start, end]` seconds. A lesson
 * item should be a sentence, not a 30-second window, so words are grouped at
 * sentence punctuation, long pauses, and a hard duration cap.
 *
 * Times are padded slightly on both sides so the first consonant and the final
 * stop are audible. Adjacent sentences may overlap by a few dozen milliseconds,
 * which is harmless for range playback and better than clipping words.
 */
import type { AsrSegment, AsrWord } from './types'

/** A Whisper chunk before normalization. */
export interface TimedChunk {
  text?: string
  timestamp?: Array<number | null | undefined> | null
}

const PAD = 0.09
const PAUSE_BREAK = 0.7
const MAX_SEGMENT = 12
const SOFT_BREAK = 7
const MIN_SEGMENT = 0.65
const MERGE_GAP = 0.35

function endsSentence(text: string): boolean {
  return /[.!?。！？]["')\]]?\s*$/.test(text)
}

/** Join word tokens, keeping punctuation attached to the previous word. */
function joinWords(words: readonly AsrWord[]): string {
  let out = ''
  for (const word of words) {
    const text = word.text.trim()
    if (text === '') continue
    const glue = out === '' || /^[.,!?;:)\]}%]/.test(text) ? '' : ' '
    out += glue + text
  }
  return out.trim()
}

function toWord(chunk: TimedChunk): AsrWord | undefined {
  const text = typeof chunk.text === 'string' ? chunk.text.replace(/\s+/g, ' ').trim() : ''
  if (text === '') return undefined

  const tuple = Array.isArray(chunk.timestamp) ? chunk.timestamp : []
  const start = tuple[0]
  const end = tuple[1]
  if (typeof start !== 'number' || typeof end !== 'number') return undefined
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return undefined

  return {
    text,
    start: Math.max(0, start),
    end: Math.max(start, end),
  }
}

export function groupWords(chunks: readonly TimedChunk[], duration: number): AsrSegment[] {
  const words: AsrWord[] = []
  for (const chunk of chunks) {
    const word = toWord(chunk)
    if (word !== undefined) words.push(word)
  }
  words.sort((left, right) => left.start - right.start)
  if (words.length === 0) return []

  const groups: AsrWord[][] = []
  let current: AsrWord[] = []
  const flush = (): void => {
    if (current.length > 0) groups.push(current)
    current = []
  }

  for (const word of words) {
    const last = current[current.length - 1]
    if (last !== undefined) {
      const pause = word.start - last.end
      const span = word.end - current[0].start
      const softBreak = span > SOFT_BREAK && /[,;:]$/.test(last.text)
      if (pause > PAUSE_BREAK || span > MAX_SEGMENT || endsSentence(last.text) || softBreak) {
        flush()
      }
    }
    current.push(word)
  }
  flush()

  // A two-word 400 ms "sentence" is a cut, not a practice item; merge it into
  // its neighbour when there is no real pause between them.
  const merged: AsrWord[][] = []
  for (const group of groups) {
    const previous = merged[merged.length - 1]
    if (previous !== undefined) {
      const previousEnd = previous[previous.length - 1].end
      const groupStart = group[0].start
      const groupSpan = group[group.length - 1].end - groupStart
      const previousEndsSentence = endsSentence(previous[previous.length - 1].text)
      if (
        groupSpan < MIN_SEGMENT &&
        groupStart - previousEnd < MERGE_GAP &&
        !previousEndsSentence
      ) {
        previous.push(...group)
        continue
      }
    }
    merged.push([...group])
  }

  const limit = Math.max(duration, 0)
  const segments: AsrSegment[] = []
  for (const group of merged) {
    const text = joinWords(group)
    if (text === '') continue
    const start = Math.max(0, group[0].start - PAD)
    const lastEnd = group[group.length - 1].end + PAD
    const end = limit > 0 ? Math.min(limit, lastEnd) : lastEnd
    if (end <= start) continue
    const index = segments.length
    segments.push({
      id: `seg-${index}`,
      index,
      text,
      start,
      end,
      words: group,
    })
  }
  return segments
}
