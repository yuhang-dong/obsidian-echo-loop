import type { TranslateFeedback } from '../../core/practice/translate'

/**
 * What the learner has done on one sentence. The feedback stays on screen
 * while they edit again, so `checkedInput` marks which answer it belongs to.
 */
export interface TranslateDraft {
  input: string
  feedback: TranslateFeedback | null
  checkedInput: string
  checks: number
  /** This exact result is already on the whiteboard; a new check clears it. */
  added: boolean
}

export const EMPTY_TRANSLATE_DRAFT: TranslateDraft = {
  input: '',
  feedback: null,
  checkedInput: '',
  checks: 0,
  added: false,
}

export function applyFeedback(
  draft: TranslateDraft,
  feedback: TranslateFeedback,
): TranslateDraft {
  return {
    ...draft,
    feedback,
    checkedInput: draft.input,
    checks: draft.checks + 1,
    added: false,
  }
}

/** The answer changed after the feedback was produced. */
export function isStale(draft: TranslateDraft): boolean {
  return draft.feedback !== null && draft.input !== draft.checkedInput
}
