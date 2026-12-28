import type { DiscussReview, DiscussTurn } from '../../core/practice/discussion'

export interface DiscussTurnView extends DiscussTurn {
  id: string
  /** User turns only: the clean review that allowed this message to be sent. */
  review?: DiscussReview
}

/** The pre-send inspection of the draft: only a clean result enters the chat. */
export type DraftCheck =
  | { phase: 'idle' }
  | { phase: 'checking'; text: string }
  | { phase: 'ready'; text: string; review: DiscussReview }
  | { phase: 'error'; text: string; error: string }

export interface Discussion {
  turns: DiscussTurnView[]
  /** Generating the opening message or retrying it. */
  starting: boolean
  /** Waiting for the next chat reply after a message was accepted. */
  busy: boolean
  /** A chat-model failure, either at the opening or while replying. */
  error: string
  /** The message being edited; it has not entered the chat yet. */
  draft: string
  /** The latest sidecar inspection of the draft. */
  check: DraftCheck
  setDraft: (value: string) => void
  /** Check the draft, or send it when the current text passed the check. */
  submitDraft: () => void
  retry: () => void
}
