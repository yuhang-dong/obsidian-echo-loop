import type { Sentence } from '../types'

/** Deterministic fallback, so the app still works without an API key. */
export function naiveSplit(text: string): Sentence[] {
  return text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((en) => ({ en, zh: '', start: 0, end: 0 }))
}
