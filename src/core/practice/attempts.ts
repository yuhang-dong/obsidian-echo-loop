import type { Attempt, DiffOp } from '../../types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/**
 * Reads one JSONL line. 0.4.x wrote attempts before `kind` existed, so a
 * missing kind means dictation; an unknown kind belongs to a newer version and
 * is skipped instead of being mislabelled.
 */
export function parseAttempt(value: unknown): Attempt | null {
  if (!isRecord(value)) return null

  const { at, index, input, accuracy, ops, revealed, runId } = value
  if (typeof at !== 'string' || at === '') return null
  if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) return null
  if (typeof input !== 'string') return null
  if (typeof accuracy !== 'number' || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 1) {
    return null
  }

  const kind = value.kind === undefined ? 'dictation' : value.kind
  if (kind !== 'dictation') return null
  if (runId !== undefined && (typeof runId !== 'string' || runId === '')) return null

  return {
    kind,
    at,
    index,
    input,
    accuracy,
    ops: Array.isArray(ops) ? (ops as DiffOp[]) : [],
    ...(revealed === true ? { revealed: true } : {}),
    ...(typeof runId === 'string' ? { runId } : {}),
  }
}
