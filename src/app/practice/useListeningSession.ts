import { useEffect, useRef, useState } from 'react'
import type { Config, Lesson } from '../../types'
import { makeChat } from '../../platform/llm'
import {
  LISTENING_MAX_TOKENS,
  listeningMessages,
  listeningTarget,
  parseListeningPlan,
} from '../../core/practice/listening'
import type { ListeningPlan, ListeningSegment } from '../../core/practice/listening'

export type ListeningPhase = 'loading' | 'error' | 'ready' | 'done'

interface SessionState {
  phase: ListeningPhase
  plan: ListeningPlan | null
  index: number
  selected: number | null
  checked: boolean
  results: boolean[]
  error: string
}

const LOADING: SessionState = {
  phase: 'loading',
  plan: null,
  index: 0,
  selected: null,
  checked: false,
  results: [],
  error: '',
}

export interface ListeningSession {
  phase: ListeningPhase
  total: number
  index: number
  segment: ListeningSegment | null
  selected: number | null
  checked: boolean
  results: boolean[]
  correctCount: number
  error: string
  select: (index: number) => void
  check: () => void
  next: () => void
  retry: () => void
  more: () => void
}

/**
 * One generated listening plan per entry. A plan stays in memory; asking for
 * another set of cuts is an explicit, separately billed model call.
 */
export function useListeningSession(
  lesson: Pick<Lesson, 'id' | 'title' | 'sentences'>,
  getConfig: () => Config,
  getApiKey: () => string,
  enabled: boolean,
): ListeningSession {
  const [state, setState] = useState<SessionState>(LOADING)
  const getConfigRef = useRef(getConfig)
  getConfigRef.current = getConfig
  const getKeyRef = useRef(getApiKey)
  getKeyRef.current = getApiKey
  const lessonRef = useRef(lesson)
  lessonRef.current = lesson
  const enabledRef = useRef(enabled)
  enabledRef.current = enabled
  const aliveRef = useRef(true)
  const runRef = useRef(0)
  const busyRef = useRef(false)

  const generate = (): void => {
    if (!enabledRef.current || busyRef.current) return
    busyRef.current = true
    const run = ++runRef.current
    setState(LOADING)
    void (async () => {
      try {
        const current = lessonRef.current
        const count = listeningTarget(current.sentences.length)
        const chat = makeChat(getKeyRef.current(), getConfigRef.current())
        const raw = await chat<unknown>(listeningMessages(current, count), {
          maxTokens: LISTENING_MAX_TOKENS,
          temperature: 0.8,
        })
        const plan = parseListeningPlan(raw, current.sentences.length)
        if (!aliveRef.current || run !== runRef.current) return
        setState({
          phase: 'ready',
          plan,
          index: 0,
          selected: null,
          checked: false,
          results: plan.segments.map(() => false),
          error: '',
        })
      } catch (failure) {
        if (!aliveRef.current || run !== runRef.current) return
        setState({
          ...LOADING,
          phase: 'error',
          error: failure instanceof Error ? failure.message : String(failure),
        })
      } finally {
        if (run === runRef.current) busyRef.current = false
      }
    })()
  }

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      runRef.current += 1
    }
  }, [])

  useEffect(() => {
    if (!enabled) return
    // A lesson or key change gets a fresh plan, even if the old request is
    // still in flight; the run token makes its late answer harmless.
    busyRef.current = false
    generate()
    // A new plan belongs to this mounted session; retries call generate.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- generate reads the latest refs and must run when the key or lesson changes.
  }, [enabled, lesson.id])

  const select = (index: number): void => {
    setState((previous) => {
      if (previous.phase !== 'ready' || previous.checked) return previous
      const segment = previous.plan?.segments[previous.index]
      if (segment === undefined) return previous
      if (index < 0 || index >= segment.question.options.length) return previous
      return { ...previous, selected: index }
    })
  }

  const check = (): void => {
    setState((previous) => {
      if (previous.phase !== 'ready' || previous.checked || previous.selected === null) {
        return previous
      }
      const segment = previous.plan?.segments[previous.index]
      if (segment === undefined) return previous
      const results = [...previous.results]
      results[previous.index] = previous.selected === segment.question.answer
      return { ...previous, checked: true, results }
    })
  }

  const next = (): void => {
    setState((previous) => {
      if (previous.phase !== 'ready' || !previous.checked) return previous
      const total = previous.plan?.segments.length ?? 0
      if (previous.index + 1 < total) {
        return { ...previous, index: previous.index + 1, selected: null, checked: false }
      }
      return { ...previous, phase: 'done' }
    })
  }

  return {
    phase: state.phase,
    total: state.plan?.segments.length ?? 0,
    index: state.index,
    segment: state.phase === 'ready' ? (state.plan?.segments[state.index] ?? null) : null,
    selected: state.selected,
    checked: state.checked,
    results: state.results,
    correctCount: state.results.filter(Boolean).length,
    error: state.error,
    select,
    check,
    next,
    retry: generate,
    more: generate,
  }
}
