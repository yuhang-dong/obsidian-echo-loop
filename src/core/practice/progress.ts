import type { Attempt, PracticeKind } from '../../types'

export interface PracticeProgress {
  kind: PracticeKind
  /** Distinct sentence indices that have at least one attempt. */
  attempted: number
  total: number
  /** Latest non-revealed accuracy, when the learner checked an answer. */
  lastAccuracy?: number
  lastAt?: string
}

/**
 * Progress is derived from the append-only attempt log, never stored twice.
 * Revealed answers count as practiced but never as the last score; indices
 * outside the current lesson are ignored after sentences were edited.
 */
export function summarizePractice(
  kind: PracticeKind,
  attempts: readonly Attempt[],
  total: number,
): PracticeProgress {
  const seen = new Set<number>()
  let last: Attempt | null = null
  let lastScored: Attempt | null = null

  for (const attempt of attempts) {
    if (attempt.kind !== kind) continue
    if (attempt.index < total) seen.add(attempt.index)
    if (last === null || attempt.at >= last.at) last = attempt
    if (
      attempt.revealed !== true &&
      (lastScored === null || attempt.at >= lastScored.at)
    ) {
      lastScored = attempt
    }
  }

  const progress: PracticeProgress = { kind, attempted: seen.size, total }
  if (last !== null) progress.lastAt = last.at
  if (lastScored !== null) progress.lastAccuracy = lastScored.accuracy
  return progress
}
