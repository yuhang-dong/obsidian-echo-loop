import { useEffect, useRef, useState } from 'react'
import type { Config } from '../../types'
import { makeChat } from '../../platform/llm'
import { PRELEARN_MAX_TOKENS, parsePrelearnLookup, prelearnMessages } from '../../core/practice/prelearn'
import type { PrelearnLookup } from '../../core/practice/prelearn'

export type PrelearnLookupState =
  | { phase: 'idle' }
  | { phase: 'loading'; sentenceIndex: number; term: string }
  | { phase: 'ready'; sentenceIndex: number; term: string; lookup: PrelearnLookup }
  | { phase: 'error'; sentenceIndex: number; term: string; error: string }

export interface PrelearnLookupControl {
  state: PrelearnLookupState
  lookup: (sentenceIndex: number, term: string, sentence: string) => void
  retry: () => void
  clear: () => void
}

interface Attempt {
  sentenceIndex: number
  term: string
  sentence: string
}

/**
 * One lookup per word or phrase, cached for this visit. Re-tapping a word that
 * was already looked up costs nothing; a failure is never retried on its own.
 */
export function usePrelearnLookup(
  getConfig: () => Config,
  getApiKey: () => string,
): PrelearnLookupControl {
  const [state, setState] = useState<PrelearnLookupState>({ phase: 'idle' })
  const cacheRef = useRef(new Map<string, PrelearnLookup>())
  const activeRef = useRef<string | null>(null)
  const lastRef = useRef<Attempt | null>(null)
  const aliveRef = useRef(true)
  const runRef = useRef(0)
  const getConfigRef = useRef(getConfig)
  getConfigRef.current = getConfig
  const getKeyRef = useRef(getApiKey)
  getKeyRef.current = getApiKey

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      runRef.current += 1
    }
  }, [])

  const request = (attempt: Attempt): void => {
    const run = ++runRef.current
    lastRef.current = attempt
    activeRef.current = cacheKey(attempt)
    setState({
      phase: 'loading',
      sentenceIndex: attempt.sentenceIndex,
      term: attempt.term,
    })
    void (async () => {
      try {
        const chat = makeChat(getKeyRef.current(), getConfigRef.current())
        const raw = await chat<unknown>(prelearnMessages(attempt.term, attempt.sentence), {
          maxTokens: PRELEARN_MAX_TOKENS,
        })
        const lookup = parsePrelearnLookup(raw, attempt.term)
        if (lookup === null) throw new Error('模型这次没有给出释义，再试一次。')
        if (!aliveRef.current || run !== runRef.current) return
        cacheRef.current.set(cacheKey(attempt), lookup)
        activeRef.current = null
        setState({
          phase: 'ready',
          sentenceIndex: attempt.sentenceIndex,
          term: attempt.term,
          lookup,
        })
      } catch (failure) {
        if (!aliveRef.current || run !== runRef.current) return
        activeRef.current = null
        setState({
          phase: 'error',
          sentenceIndex: attempt.sentenceIndex,
          term: attempt.term,
          error: failure instanceof Error ? failure.message : String(failure),
        })
      }
    })()
  }

  const lookup = (sentenceIndex: number, term: string, sentence: string): void => {
    const attempt = { sentenceIndex, term, sentence }
    const key = cacheKey(attempt)
    const cached = cacheRef.current.get(key)
    if (cached !== undefined) {
      lastRef.current = attempt
      activeRef.current = null
      runRef.current += 1
      setState({
        phase: 'ready',
        sentenceIndex,
        term,
        lookup: cached,
      })
      return
    }
    // A quick double tap must not send the same paid request twice.
    if (activeRef.current === key) return
    request(attempt)
  }

  const retry = (): void => {
    const attempt = lastRef.current
    if (attempt !== null) request(attempt)
  }

  const clear = (): void => {
    runRef.current += 1
    activeRef.current = null
    setState({ phase: 'idle' })
  }

  return { state, lookup, retry, clear }
}

function cacheKey(attempt: Attempt): string {
  return `${attempt.sentenceIndex}\u0000${attempt.term.toLowerCase()}`
}
