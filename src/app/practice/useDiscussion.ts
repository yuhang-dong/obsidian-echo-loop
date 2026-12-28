import { useEffect, useRef, useState } from 'react'
import type { Config, Lesson } from '../../types'
import type { DiscussReview, DiscussTurn } from '../../core/practice/discussion'
import type { Discussion, DiscussTurnView } from './discussionTypes'
import { requestDiscussionTurn } from './discussRequests'
import { useDiscussDraft } from './useDiscussDraft'

type Article = Pick<Lesson, 'title' | 'sentences'>

function historyOf(turns: readonly DiscussTurnView[]): DiscussTurn[] {
  return turns.map((turn) => ({ role: turn.role, text: turn.text }))
}

function messageOf(failure: unknown): string {
  return failure instanceof Error ? failure.message : String(failure)
}

/**
 * The chat model, the opening and the retry state. Every draft goes through
 * `useDiscussDraft`'s sidecar gate before `acceptReply` appends it here.
 * Everything lives in this component and disappears when the learner leaves.
 */
export function useDiscussion(
  lesson: Article,
  getConfig: () => Config,
  getApiKey: () => string,
  enabled: boolean,
): Discussion {
  const [turns, setTurns] = useState<DiscussTurnView[]>([])
  const [starting, setStarting] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const turnsRef = useRef<DiscussTurnView[]>([])
  const aliveRef = useRef(true)
  const busyRef = useRef(false)
  const startingRef = useRef(false)
  const startedRef = useRef(false)
  const idRef = useRef(0)
  const getConfigRef = useRef(getConfig)
  getConfigRef.current = getConfig
  const getKeyRef = useRef(getApiKey)
  getKeyRef.current = getApiKey
  const lessonRef = useRef(lesson)
  lessonRef.current = lesson
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled

  const replace = (next: DiscussTurnView[]): void => {
    turnsRef.current = next
    if (aliveRef.current) setTurns(next)
  }

  const appendTurn = (role: DiscussTurn['role'], text: string, review?: DiscussReview): void => {
    idRef.current += 1
    const turn: DiscussTurnView = { id: `${role}-${idRef.current}`, role, text }
    if (review !== undefined) turn.review = review
    replace([...turnsRef.current, turn])
  }

  const chatReply = (history: DiscussTurn[]): Promise<string> =>
    requestDiscussionTurn(lessonRef.current, history, getConfigRef.current, getKeyRef.current)

  const start = (): void => {
    if (!enabledRef.current || startingRef.current) return
    startingRef.current = true
    startedRef.current = true
    setStarting(true)
    setError('')
    void (async () => {
      try {
        const text = await chatReply([])
        if (!aliveRef.current) return
        appendTurn('assistant', text)
      } catch (failure) {
        if (!aliveRef.current) return
        setError(messageOf(failure))
      } finally {
        startingRef.current = false
        if (aliveRef.current) setStarting(false)
      }
    })()
  }

  const fetchReply = (history: DiscussTurn[]): void => {
    if (busyRef.current || !aliveRef.current) return
    busyRef.current = true
    setBusy(true)
    setError('')
    void (async () => {
      try {
        const text = await chatReply(history)
        if (!aliveRef.current) return
        appendTurn('assistant', text)
      } catch (failure) {
        if (!aliveRef.current) return
        setError(messageOf(failure))
      } finally {
        busyRef.current = false
        if (aliveRef.current) setBusy(false)
      }
    })()
  }

  const acceptReply = (text: string, review: DiscussReview): void => {
    const prior = historyOf(turnsRef.current)
    appendTurn('user', text, review)
    setError('')
    fetchReply([...prior, { role: 'user', text }])
  }

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
    }
  }, [])

  useEffect(() => {
    if (enabled && turnsRef.current.length === 0 && !startedRef.current) start()
    // The opening runs once per mounted session; retries call start directly.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- start reads the latest refs.
  }, [enabled])

  const draft = useDiscussDraft({
    lesson,
    getConfig,
    getApiKey,
    getHistory: () => historyOf(turnsRef.current),
    canCheck: () =>
      enabledRef.current &&
      !startingRef.current &&
      !busyRef.current &&
      turnsRef.current.length > 0,
    onAccepted: acceptReply,
  })

  const retry = (): void => {
    if (startingRef.current || busyRef.current) return
    setError('')
    if (turnsRef.current.length === 0) {
      start()
      return
    }
    const last = turnsRef.current[turnsRef.current.length - 1]
    if (last === undefined || last.role !== 'user') return
    fetchReply(historyOf(turnsRef.current))
  }

  return {
    turns,
    starting,
    busy,
    error,
    draft: draft.draft,
    check: draft.check,
    setDraft: draft.setDraft,
    submitDraft: draft.submitDraft,
    retry,
  }
}
