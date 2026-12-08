import type { DiffOp } from '../../types'

export interface DictationOutcome {
  ops: DiffOp[]
  accuracy: number
}

/**
 * Everything the learner did on one sentence. A sentence can be checked many
 * times, so the latest outcome stays visible while the draft input and the
 * previous good score are kept.
 */
export interface DictationDraft {
  input: string
  result: DictationOutcome | null
  /** Input that produced `result`; a later edit makes the result stale. */
  checkedInput: string
  revealed: boolean
  checks: number
  best: number | null
}

export const EMPTY_DRAFT: DictationDraft = {
  input: '',
  result: null,
  checkedInput: '',
  revealed: false,
  checks: 0,
  best: null,
}

/** One more check on the same sentence never erases the earlier best score. */
export function applyCheck(draft: DictationDraft, outcome: DictationOutcome): DictationDraft {
  return {
    ...draft,
    result: outcome,
    checkedInput: draft.input,
    checks: draft.checks + 1,
    best: Math.max(draft.best ?? 0, outcome.accuracy),
  }
}
