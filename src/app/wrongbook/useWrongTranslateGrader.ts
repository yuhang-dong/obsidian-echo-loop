import { useCallback, useEffect, useRef, useState } from 'react'
import type { Config } from '../../types'
import { makeChat } from '../../platform/llm'
import { parseFeedback } from '../../core/practice/translate'
import type { TranslateFeedback } from '../../core/practice/translate'
import {
  TRANSLATE_GRADE_MAX_TOKENS,
  translateGradeMessages,
} from '../../core/wrongbook/translateGrade'
import type { TranslateQuestion } from '../../core/wrongbook/questionTypes'

export interface WrongTranslateGrader {
  busy: boolean
  /** Last failure, already worded for the learner. */
  error: string
  /** Returns null when the request failed; the error is in `error`. */
  check: (question: TranslateQuestion, answer: string) => Promise<TranslateFeedback | null>
  clearError: () => void
}

/**
 * One model call per translate check. It is never retried automatically: a
 * retry is a paid request, and the learner can press 检查 again.
 */
export function useWrongTranslateGrader(
  getConfig: () => Config,
  getApiKey: () => string,
): WrongTranslateGrader {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const getConfigRef = useRef(getConfig)
  getConfigRef.current = getConfig
  const getKeyRef = useRef(getApiKey)
  getKeyRef.current = getApiKey
  const runningRef = useRef(false)
  const aliveRef = useRef(true)
  const runRef = useRef(0)

  useEffect(() => {
    aliveRef.current = true
    return () => {
      aliveRef.current = false
      runRef.current += 1
      runningRef.current = false
    }
  }, [])

  const clearError = useCallback(() => setError(''), [])

  const check = useCallback(
    async (question: TranslateQuestion, answer: string): Promise<TranslateFeedback | null> => {
      if (runningRef.current) return null
      runningRef.current = true
      const run = ++runRef.current
      setBusy(true)
      setError('')
      try {
        const chat = makeChat(getKeyRef.current(), getConfigRef.current())
        const raw = await chat<unknown>(translateGradeMessages(question, answer), {
          maxTokens: TRANSLATE_GRADE_MAX_TOKENS,
        })
        const feedback = parseFeedback(raw)
        if (feedback === null) throw new Error('模型这次没有给出可读的批改，再检查一次。')
        if (!aliveRef.current || run !== runRef.current) return null
        return feedback
      } catch (failure) {
        if (!aliveRef.current || run !== runRef.current) return null
        setError(failure instanceof Error ? failure.message : String(failure))
        return null
      } finally {
        if (run === runRef.current) {
          runningRef.current = false
          if (aliveRef.current) setBusy(false)
        }
      }
    },
    [],
  )

  return { busy, error, check, clearError }
}
