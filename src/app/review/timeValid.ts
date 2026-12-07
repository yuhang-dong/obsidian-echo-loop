import type { Sentence } from '../../types'

/** True when a sentence range can be played and saved. */
export function isTimeValid(sentence: Sentence, duration: number): boolean {
  return (
    Number.isFinite(sentence.start) &&
    Number.isFinite(sentence.end) &&
    sentence.start >= 0 &&
    sentence.end > sentence.start &&
    (duration <= 0 || sentence.end <= duration + 0.05)
  )
}
