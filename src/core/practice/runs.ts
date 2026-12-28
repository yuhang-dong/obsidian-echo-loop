import type { PracticeKind, PracticeRun, PracticeRuns, PracticeState, Sentence } from '../../types'

/**
 * FNV-1a over the sentence text only. Timings and translations can change
 * without moving the cursor, but edited English invalidates the run.
 */
export function scriptSignature(sentences: readonly Sentence[]): string {
  const text = sentences.map((sentence) => sentence.en.trim()).join('\n')
  let hash = 2166136261
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return `${sentences.length}:${(hash >>> 0).toString(36)}`
}

export function createRunId(now: Date = new Date()): string {
  return `${now.toISOString()}-${Math.random().toString(36).slice(2, 8)}`
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function text(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

function parseRun(value: unknown, kind: PracticeKind): PracticeRun | null {
  if (!isRecord(value)) return null
  const id = text(value.id)
  const lessonId = text(value.lessonId)
  const script = text(value.script)
  const startedAt = text(value.startedAt)
  const updatedAt = text(value.updatedAt)
  if (id === null || lessonId === null || script === null) return null
  if (startedAt === null || updatedAt === null) return null
  if (value.kind !== kind) return null
  if (typeof value.cursor !== 'number' || !Number.isInteger(value.cursor) || value.cursor < 0) {
    return null
  }

  const run: PracticeRun = {
    id,
    lessonId,
    kind,
    script,
    cursor: value.cursor,
    startedAt,
    updatedAt,
  }
  const completedAt = text(value.completedAt)
  if (completedAt !== null) run.completedAt = completedAt
  return run
}

/** Every kind the app can read back; anything else in the file is ignored. */
const KINDS: readonly PracticeKind[] = [
  'dictation',
  'translate',
  'prelearn',
  'listen',
  'discuss',
]

function parseRuns(value: unknown): PracticeRuns {
  if (!isRecord(value)) return {}
  const runs: PracticeRuns = {}
  for (const kind of KINDS) {
    const run = parseRun(value[kind], kind)
    if (run !== null) runs[kind] = run
  }
  return runs
}

function parseCompleted(value: unknown): PracticeState['completed'] {
  if (!isRecord(value)) return {}
  const completed: PracticeState['completed'] = {}
  for (const kind of KINDS) {
    const count = value[kind]
    if (typeof count === 'number' && Number.isInteger(count) && count >= 0) {
      completed[kind] = count
    }
  }
  return completed
}

/**
 * Missing or corrupt files degrade to "no practice state", never to a failed
 * detail page. 0.4.x wrote the run map directly; that format is read as one
 * completed pass when the stored run was completed.
 */
export function parsePracticeState(value: unknown): PracticeState {
  if (!isRecord(value)) return { runs: {}, completed: {} }

  if (isRecord(value.runs)) {
    const runs = parseRuns(value.runs)
    const completed = parseCompleted(value.completed)
    if (completed.dictation === undefined && runs.dictation?.completedAt !== undefined) {
      completed.dictation = 1
    }
    return { runs, completed }
  }

  const runs = parseRuns(value)
  const completed: PracticeState['completed'] = {}
  if (runs.dictation?.completedAt !== undefined) completed.dictation = 1
  return { runs, completed }
}

/**
 * Stores a finished run and counts the pass once. Repeating the same run id
 * (a retried finish) must not inflate the total.
 */
export function recordCompletion(state: PracticeState, run: PracticeRun): PracticeState {
  const previous = state.runs[run.kind]
  const alreadyCounted = previous?.id === run.id && previous.completedAt !== undefined
  const runs: PracticeRuns = { ...state.runs }
  runs[run.kind] = run
  const completed: PracticeState['completed'] = { ...state.completed }
  if (!alreadyCounted) completed[run.kind] = (state.completed[run.kind] ?? 0) + 1
  return { runs, completed }
}

/**
 * A run is resumable only when it is unfinished, points inside the lesson, and
 * was started against the same sentence text. A stale cursor is dropped rather
 * than continuing into different content.
 */
export function resumableRun(
  runs: PracticeRuns,
  kind: PracticeKind,
  sentences: readonly Sentence[],
): PracticeRun | null {
  const run = runs[kind]
  if (run === undefined || run.completedAt !== undefined) return null
  if (run.cursor < 0 || run.cursor >= sentences.length) return null
  if (run.script !== scriptSignature(sentences)) return null
  return run
}
