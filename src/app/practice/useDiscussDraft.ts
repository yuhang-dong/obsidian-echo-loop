import { useEffect, useRef, useState } from 'react'
import type { Config, Lesson } from '../../types'
import type { DiscussReview, DiscussTurn } from '../../core/practice/discussion'
import { canSendReviewedReply } from '../../core/practice/discussion'
import type { DraftCheck } from './discussionTypes'
import { requestReplyReview } from './discussRequests'

type Article = Pick<Lesson, 'title' | 'sentences'>

export interface DiscussDraftControl {
  draft: string
  check: DraftCheck
  setDraft: (value: string) => void
  /** Check the draft; a clean result accepts it instead of asking again. */
  submitDraft: () => void
}

interface Options {
  lesson: Article
  getConfig: () => Config
  getApiKey: () => string
  /** The conversation so far, before this draft. */
  getHistory: () => DiscussTurn[]
  /** False while the opening or a chat reply is running, or before the chat starts. */
  canCheck: () => boolean
  /** Called only for a clean check of the text that is still in the draft. */
  onAccepted: (text: string, review: DiscussReview) => void
}

const IDLE_CHECK: DraftCheck = { phase: 'idle' }

function messageOf(failure: unknown): string {
  return failure instanceof Error ? failure.message : String(failure)
}

/**
 * The gate in front of the chat: a draft is checked by the sidecar first, and
 * only an error-free, unchanged draft is handed to the conversation.
 */
export function useDiscussDraft({
  lesson,
  getConfig,
  getApiKey,
  getHistory,
  canCheck,
  onAccepted,
}: Options): DiscussDraftControl {
  const [draft, setDraftState] = useState('')
  const [check, setCheck] = useState<DraftCheck>(IDLE_CHECK)
  const draftRef = useRef('')
  const checkRef = useRef<DraftCheck>(IDLE_CHECK)
  const checkingRef = useRef(false)
  const aliveRef = useRef(true)
  const getConfigRef = useRef(getConfig)
  getConfigRef.current = getConfig
  const getKeyRef = useRef(getApiKey)
  getKeyRef.current = getApiKey
  const historyRef = useRef(getHistory)
  historyRef.current = getHistory
  const canCheckRef = useRef(canCheck)
  canCheckRef.current = canCheck
  const acceptedRef = useRef(onAccepted)
  acceptedRef.current = onAccepted
  const lessonRef = useRef(lesson)
  lessonRef.current = lesson

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  const putCheck = (next: DraftCheck): void => {
    checkRef.current = next
    if (aliveRef.current) setCheck(next)
  }

  const putDraft = (value: string): void => {
    draftRef.current = value
    if (aliveRef.current) setDraftState(value)
  }

  const accept = (text: string, review: DiscussReview): void => {
    putCheck(IDLE_CHECK)
    putDraft('')
    acceptedRef.current(text, review)
  }

  const runCheck = (text: string): void => {
    if (checkingRef.current || !canCheckRef.current()) return
    checkingRef.current = true
    const prior = historyRef.current()
    putCheck({ phase: 'checking', text })
    void (async () => {
      try {
        const review = await requestReplyReview(
          lessonRef.current,
          prior,
          text,
          getConfigRef.current,
          getKeyRef.current,
        )
        if (!aliveRef.current) return
        // An edit while the check was in flight makes this review describe an
        // older text; keep the new draft for its own check instead.
        if (draftRef.current.trim() !== text) {
          putCheck(IDLE_CHECK)
          return
        }
        if (canSendReviewedReply(review, text, draftRef.current)) {
          accept(text, review)
          return
        }
        putCheck({ phase: 'ready', text, review })
      } catch (failure) {
        if (!aliveRef.current) return
        if (draftRef.current.trim() === text) {
          putCheck({ phase: 'error', text, error: messageOf(failure) })
        } else {
          putCheck(IDLE_CHECK)
        }
      } finally {
        checkingRef.current = false
      }
    })()
  }

  const setDraft = (value: string): void => {
    putDraft(value)
    if (value.trim() === '' && checkRef.current.phase !== 'checking') {
      putCheck(IDLE_CHECK)
    }
  }

  const submitDraft = (): void => {
    const text = draftRef.current.trim()
    if (text === '' || checkingRef.current || !canCheckRef.current()) return
    const current = checkRef.current
    if (
      current.phase === 'ready' &&
      canSendReviewedReply(current.review, current.text, text)
    ) {
      accept(text, current.review)
      return
    }
    runCheck(text)
  }

  return { draft, check, setDraft, submitDraft }
}
