/** Playback speeds offered for a dictation sentence; 1 is the original. */
export const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25] as const

export const DEFAULT_PLAYBACK_RATE = 1
const MIN_PLAYBACK_RATE = 0.5
const MAX_PLAYBACK_RATE = 1.5

/** Stored config can be hand-edited or come from an older release. */
export function normalizePlaybackRate(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_PLAYBACK_RATE
  if (value < MIN_PLAYBACK_RATE || value > MAX_PLAYBACK_RATE) return DEFAULT_PLAYBACK_RATE
  return Math.round(value * 100) / 100
}

/**
 * Speaking an answer adds to what is already typed. Whisper may return the
 * whole sentence or only the missing half, and the learner keeps both parts:
 * replacing the box would throw away an answer they were still editing.
 */
export function appendTranscript(current: string, addition: string): string {
  const piece = addition.replace(/\s+/g, ' ').trim()
  if (piece === '') return current
  const base = current.replace(/\s+$/, '')
  return base === '' ? piece : `${base} ${piece}`
}

/** Move one sentence and stay inside the lesson. */
export function stepIndex(index: number, delta: number, total: number): number {
  if (total <= 0) return 0
  return Math.min(Math.max(index + delta, 0), total - 1)
}
