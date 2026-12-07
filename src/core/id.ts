import { splitSentences } from './split'

/** Stable, readable vault filename; the suffix makes same-day titles unique. */
export function createLessonId(title: string, now: Date = new Date()): string {
  const date = now.toISOString().slice(0, 10)
  const base = title
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40)
  const suffix = Math.random().toString(36).slice(2, 6)
  return `${date}-${base === '' ? 'lesson' : base}-${suffix}`
}

/** A deterministic title when the model returns none. */
export function fallbackTitle(text: string): string {
  const first = splitSentences(text)[0] ?? text
  const cleaned = first
    .replace(/^[\s"'“”‘’\-–—*#]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (cleaned === '') return 'Untitled lesson'
  return cleaned.length > 60 ? `${cleaned.slice(0, 57).trimEnd()}…` : cleaned
}
