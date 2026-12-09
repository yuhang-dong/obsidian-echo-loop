import type { Attempt, PracticeKind, TranslateVerdict } from '../../types'

export interface PracticeProgress {
  kind: PracticeKind
  /** Distinct sentences of this mode's list that have at least one attempt. */
  attempted: number
  /** Size of the mode's own list, which may skip untranslateable sentences. */
  total: number
  /** Latest non-revealed dictation accuracy. */
  lastAccuracy?: number
  /** Latest 中译英 verdict, and how many things the model asked to change. */
  lastVerdict?: TranslateVerdict
  lastIssueCount?: number
  lastAt?: string
}

/**
 * Progress is derived from the append-only attempt log, never stored twice.
 * Revealed answers count as practiced but never as the last score; attempts on
 * sentences the mode does not cover (or that were edited away) are ignored.
 */
export function summarizePractice(
  kind: PracticeKind,
  attempts: readonly Attempt[],
  indices: readonly number[],
): PracticeProgress {
  const covered = new Set(indices)
  const seen = new Set<number>()
  let last: Attempt | null = null
  let lastScored: Attempt | null = null

  for (const attempt of attempts) {
    if (attempt.kind !== kind) continue
    // An attempt on a sentence this mode no longer covers (edited away, or a
    // missing translation) says nothing about the current practice.
    if (!covered.has(attempt.index)) continue
    seen.add(attempt.index)
    if (last === null || attempt.at >= last.at) last = attempt
    if (
      attempt.kind === 'dictation' &&
      attempt.revealed !== true &&
      (lastScored === null || attempt.at >= lastScored.at)
    ) {
      lastScored = attempt
    }
  }

  const progress: PracticeProgress = { kind, attempted: seen.size, total: indices.length }
  if (last !== null) {
    progress.lastAt = last.at
    if (last.kind === 'translate') {
      progress.lastVerdict = last.verdict
      progress.lastIssueCount = last.issues.length
    }
  }
  if (lastScored !== null && lastScored.kind === 'dictation') {
    progress.lastAccuracy = lastScored.accuracy
  }
  return progress
}
