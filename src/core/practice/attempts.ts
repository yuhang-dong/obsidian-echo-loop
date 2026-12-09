import type { Attempt, DiffOp, TranslateIssue, TranslateVerdict } from '../../types'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function optionalText(value: unknown): string | undefined {
  return typeof value === 'string' && value !== '' ? value : undefined
}

/** The sentence position every attempt carries; null when it is unusable. */
function base(value: Record<string, unknown>): { at: string; index: number } | null {
  const { at, index } = value
  if (typeof at !== 'string' || at === '') return null
  if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) return null
  return { at, index }
}

/**
 * Reads one dictation line. 0.4.x wrote attempts before `kind` existed, so a
 * missing kind means dictation.
 */
function parseDictation(value: Record<string, unknown>): Attempt | null {
  const { input, accuracy, ops, revealed, runId } = value
  const head = base(value)
  if (head === null) return null
  if (typeof input !== 'string') return null
  if (typeof accuracy !== 'number' || !Number.isFinite(accuracy) || accuracy < 0 || accuracy > 1) {
    return null
  }
  if (runId !== undefined && (typeof runId !== 'string' || runId === '')) return null

  return {
    kind: 'dictation',
    ...head,
    input,
    accuracy,
    ops: Array.isArray(ops) ? (ops as DiffOp[]) : [],
    ...(revealed === true ? { revealed: true } : {}),
    ...(typeof runId === 'string' ? { runId } : {}),
  }
}

function parseIssues(value: unknown): TranslateIssue[] {
  if (!Array.isArray(value)) return []
  const issues: TranslateIssue[] = []
  for (const entry of value.slice(0, 20)) {
    if (!isRecord(entry)) continue
    const problem = optionalText(entry.problem) ?? ''
    const fix = optionalText(entry.fix) ?? ''
    if (problem === '' && fix === '') continue
    issues.push({
      type: entry.type === 'meaning' ? 'meaning' : 'grammar',
      quote: optionalText(entry.quote) ?? '',
      problem,
      fix,
    })
  }
  return issues
}

function parseTranslate(value: Record<string, unknown>): Attempt | null {
  const { input, verdict, corrected, summary, runId } = value
  const head = base(value)
  if (head === null || typeof input !== 'string') return null
  if (verdict !== 'pass' && verdict !== 'needs_work') return null
  if (runId !== undefined && (typeof runId !== 'string' || runId === '')) return null

  const issues = parseIssues(value.issues)
  // A pass with problems attached is a contradiction; the problems win.
  const resolved: TranslateVerdict = issues.length === 0 ? verdict : 'needs_work'
  const correctedText = optionalText(corrected)
  const summaryText = optionalText(summary)

  return {
    kind: 'translate',
    ...head,
    input,
    verdict: resolved,
    issues,
    ...(correctedText === undefined ? {} : { corrected: correctedText }),
    ...(summaryText === undefined ? {} : { summary: summaryText }),
    ...(typeof runId === 'string' ? { runId } : {}),
  }
}

/**
 * One JSONL line. A line written by a newer version with an unknown kind is
 * skipped instead of being mislabelled as dictation.
 */
export function parseAttempt(value: unknown): Attempt | null {
  if (!isRecord(value)) return null

  const kind = value.kind === undefined ? 'dictation' : value.kind
  if (kind === 'dictation') return parseDictation(value)
  if (kind === 'translate') return parseTranslate(value)
  return null
}
